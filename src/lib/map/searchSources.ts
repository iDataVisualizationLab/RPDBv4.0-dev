import FeatureLayer from '@arcgis/core/layers/FeatureLayer';

export type SearchBuilderOptions = {
  name?: string;
  placeholder?: string;
  resultSymbol?: any;
  maxSuggestions?: number;
  highwayUrl?: string;
  refMarkerUrl?: string;
};

export const DEFAULT_HIGHWAY_URL = "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Roadways_Search/FeatureServer/0";
export const DEFAULT_REFMARKER_URL = "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Reference_Markers/FeatureServer/0";

export function normalizeRoute(term: string): string {
  const t = (term || "").toUpperCase().replace(/\s+/g, "");
  const m = t.match(/^([A-Z]+)(\d{1,4})$/);
  return m ? `${m[1]}${m[2].padStart(4, "0")}` : t;
}

export function sanitizeInput(term: string): string | null {
  const raw = (term || "").toUpperCase().replace(/\s+/g, "");
  const cleaned = raw.replace(/[^A-Z0-9]/g, "");
  const m = cleaned.match(/^([A-Z]{1,3})(\d{0,4})$/);
  if (!m) return null;
  const letters = m[1];
  const digits = m[2] || "";
  // Allow once there are at least two digits (including zeros), e.g., IH00
  if (digits.length < 2) return null;
  return letters + digits;
}

function escapeSql(value: string): string {
  return String(value).replace(/'/g, "''");
}

function splitLettersDigits(s: string): { letters: string; digits: string } {
  const m = s.match(/^([A-Z]{1,3})(\d{0,4})$/);
  return { letters: m?.[1] ?? '', digits: m?.[2] ?? '' };
}

export function buildHighwaySearchSource(opts: SearchBuilderOptions = {}): __esri.LayerSearchSource {
  const name = opts.name ?? 'Highways';
  const placeholder = opts.placeholder ?? 'Search Highway...';
  const max = opts.maxSuggestions ?? 10;
  const resultSymbol = opts.resultSymbol ?? { type: 'simple-line', color: 'cyan', width: '6px' };
  const url = opts.highwayUrl ?? DEFAULT_HIGHWAY_URL;
  const cache: Map<string, any> = new (globalThis as any).Map();

  return {
    layer: new FeatureLayer({ url }),
    searchFields: ['RTE_CNTY'],
    displayField: 'RTE_CNTY',
    exactMatch: false,
    outFields: ['RTE_CNTY', '*'],
    name,
    placeholder,
    autoNavigate: true,
    filter: null as any,
    definitionExpression: '',
    resultSymbol,
    getSuggestions: async function (params: any) {
      const raw = params.suggestTerm || params.searchTerm || '';
      if(raw.length<3) return [];
      const safe = sanitizeInput(raw);
      if (!safe) return [];
      // For suggestions: pad digits to 4 only if there is at least one non-zero digit
      const { letters, digits } = splitLettersDigits(safe);
      const paddedDigits = /[1-9]/.test(digits) ? digits.padStart(4, '0') : digits;
      const q = `${letters}${paddedDigits}`;
      if (cache.has(q)) return cache.get(q);

      const layer = (this as any).layer as __esri.FeatureLayer;
      const fs = await layer.queryFeatures({
        where: `UPPER(RTE_CNTY) LIKE '${escapeSql(q)}%'`,
        outFields: ['RTE_CNTY'],
        returnGeometry: false,
      });
      const items = fs.features.slice(0, max).map((f: any, i: number) => ({
        key: String(f.attributes.OBJECTID ?? i),
        text: f.attributes['RTE_CNTY'],
        sourceIndex: params.sourceIndex,
      }));
      cache.set(q, items);
      return items;
    },
    getResults: async function (params: any) {
      const fromSuggestion = !!params.suggestResult;
      const raw = fromSuggestion ? (params.suggestResult.text || '') : (params.searchTerm || '');
      if(raw.length<3) return [];
      const base = fromSuggestion ? String(raw).toUpperCase() : sanitizeInput(raw);
      if (!base) return [];
      const q = fromSuggestion ? base : normalizeRoute(base);

      const layer = (this as any).layer as __esri.FeatureLayer;
      const fs = await layer.queryFeatures({
        where: `UPPER(RTE_CNTY) LIKE '${escapeSql(q)}%'`,
        outFields: ['RTE_CNTY', '*'],
        returnGeometry: true,
      });
      return fs.features.map((feature: __esri.Graphic) => ({
        feature,
        name: feature.attributes['RTE_CNTY'],
        extent: feature.geometry?.extent,
        sourceIndex: params.sourceIndex,
      }));
    },
  } as unknown as __esri.LayerSearchSource;
}

export function buildRefMarkerSearchSource(opts: SearchBuilderOptions = {}): __esri.LayerSearchSource {
  const name = opts.name ?? 'Reference Markers';
  const placeholder = opts.placeholder ?? 'Search Reference Marker...';
  const max = opts.maxSuggestions ?? 10;
  const url = opts.refMarkerUrl ?? DEFAULT_REFMARKER_URL;
  const resultSymbol = opts.resultSymbol ?? { type: 'simple-marker', color: 'blue', size: 8 };
  const cache: Map<string, any> = new (globalThis as any).Map();

  return {
    layer: new FeatureLayer({ url }),
    searchFields: ['RTE_NM', 'MRKR_NBR'],
    suggestionTemplate: '{RTE_NM} - {MRKR_NBR}',
    displayField: 'RTE_NM',
    exactMatch: false,
    outFields: ['*'],
    name,
    placeholder,
    autoNavigate: true,
    filter: null as any,
    definitionExpression: '',
    resultSymbol,
    getSuggestions: async function (params: any) {
      const raw = params.suggestTerm || params.searchTerm || '';
      const safe = sanitizeInput(raw);
      if (!safe) return [];
      const { letters, digits } = splitLettersDigits(safe);
      const paddedDigits = /[1-9]/.test(digits) ? digits.padStart(4, '0') : digits;
      const q = `${letters}${paddedDigits}`;
      if (cache.has(q)) return cache.get(q);

      const layer = (this as any).layer as __esri.FeatureLayer;
      const like = escapeSql(q);
      const fs = await layer.queryFeatures({
        where: `UPPER(RTE_NM) LIKE '${like}%' OR UPPER(RTE_NM) LIKE '${like}-%'`,
        outFields: ['RTE_NM', 'MRKR_NBR'],
        returnGeometry: false,
      });
      const items = fs.features.slice(0, max).map((f: any, i: number) => ({
        key: String(f.attributes.OBJECTID ?? i),
        text: `${f.attributes['RTE_NM']}${f.attributes['MRKR_NBR'] !== undefined ? ` - ${f.attributes['MRKR_NBR']}` : ''}`,
        sourceIndex: params.sourceIndex,
      }));
      cache.set(q, items);
      return items;
    },
    getResults: async function (params: any) {
      const fromSuggestion = !!params.suggestResult;
      const raw = fromSuggestion ? (params.suggestResult.text || '') : (params.searchTerm || '');
      const base = fromSuggestion
        ? String(raw).toUpperCase().split(/\s*-\s*/)[0]
        : sanitizeInput(raw);
      if (!base) return [];
      const routeKey = fromSuggestion ? base : normalizeRoute(base);

      const layer = (this as any).layer as __esri.FeatureLayer;
      const fs = await layer.queryFeatures({
        where: `UPPER(RTE_NM) LIKE '${escapeSql(routeKey)}%'`,
        outFields: ['*'],
        returnGeometry: true,
      });
      return fs.features.map((feature: __esri.Graphic) => ({
        feature,
        name: `${feature.attributes['RTE_NM']}${feature.attributes['MRKR_NBR'] !== undefined ? ` - ${feature.attributes['MRKR_NBR']}` : ''}`,
        extent: feature.geometry?.extent,
        sourceIndex: params.sourceIndex,
      }));
    },
  } as unknown as __esri.LayerSearchSource;
}
