/**
 * TxDOT ArcGIS Feature Service URLs and search helper functions
 * Same logic as the web app's searchSources.ts
 */

// TxDOT ArcGIS Feature Service URLs
export const TXDOT_HIGHWAY_URL = "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Roadways_Search/FeatureServer/0";
export const TXDOT_REFMARKER_URL = "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Reference_Markers/FeatureServer/0";

/**
 * Sanitize and validate search input
 * Returns null if input is invalid
 */
export const sanitizeInput = (term: string): string | null => {
  const raw = (term || "").toUpperCase().replace(/\s+/g, "");
  const cleaned = raw.replace(/[^A-Z0-9]/g, "");
  const m = cleaned.match(/^([A-Z]{1,3})(\d{0,4})$/);
  if (!m) return null;
  const letters = m[1];
  const digits = m[2] || "";
  // Allow once there are at least two digits
  if (digits.length < 2) return null;
  return letters + digits;
};

/**
 * Normalize route format (e.g., "ih27" -> "IH0027")
 */
export const normalizeRoute = (term: string): string => {
  const t = (term || "").toUpperCase().replace(/\s+/g, "");
  const m = t.match(/^([A-Z]+)(\d{1,4})$/);
  return m ? `${m[1]}${m[2].padStart(4, "0")}` : t;
};

/**
 * Escape SQL special characters for ArcGIS queries
 */
export const escapeSql = (value: string): string => {
  return String(value).replace(/'/g, "''");
};

export interface HighwayResult {
  highway: string;
  county: string;
}

export interface RefMarkerResult {
  marker: string;
  highway: string;
  lat?: number;
  lng?: number;
}

/**
 * Search highways from TxDOT API
 */
export const searchHighways = async (searchQuery: string): Promise<HighwayResult[]> => {
  const safe = sanitizeInput(searchQuery);
  if (!safe) return [];

  // Build query string - pad digits to 4 if there's at least one non-zero digit
  const match = safe.match(/^([A-Z]{1,3})(\d{0,4})$/);
  if (!match) return [];
  
  const letters = match[1];
  const digits = match[2] || "";
  const paddedDigits = /[1-9]/.test(digits) ? digits.padStart(4, '0') : digits;
  const q = `${letters}${paddedDigits}`;

  try {
    const url = `${TXDOT_HIGHWAY_URL}/query?where=${encodeURIComponent(`UPPER(RTE_CNTY) LIKE '${escapeSql(q)}%'`)}&outFields=RTE_CNTY&returnGeometry=false&f=json`;
    const res = await fetch(url);
    const data = await res.json();
    
    if (data.features) {
      return data.features.slice(0, 15).map((f: any) => {
        const rteCnty = f.attributes.RTE_CNTY || '';
        const parts = rteCnty.trim().split(/\s+/);
        const highway = parts[0] || '';
        const county = parts.slice(1).join(' ') || '';
        return { highway, county };
      });
    }
  } catch (error) {
    console.log('Highway search error:', error);
  }
  return [];
};

/**
 * Search reference markers from TxDOT API
 */
export const searchRefMarkers = async (searchQuery: string): Promise<RefMarkerResult[]> => {
  const safe = sanitizeInput(searchQuery);
  if (!safe) return [];

  // Build query string - pad digits to 4 if there's at least one non-zero digit
  const match = safe.match(/^([A-Z]{1,3})(\d{0,4})$/);
  if (!match) return [];
  
  const letters = match[1];
  const digits = match[2] || "";
  const paddedDigits = /[1-9]/.test(digits) ? digits.padStart(4, '0') : digits;
  const q = `${letters}${paddedDigits}`;

  try {
    const url = `${TXDOT_REFMARKER_URL}/query?where=${encodeURIComponent(`UPPER(RTE_NM) LIKE '${escapeSql(q)}%' OR UPPER(RTE_NM) LIKE '${escapeSql(q)}-%'`)}&outFields=RTE_NM,MRKR_NBR&returnGeometry=true&outSR=4326&f=json`;
    const res = await fetch(url);
    const data = await res.json();
    
    if (data.features) {
      return data.features.slice(0, 15).map((f: any) => {
        const rteNm = f.attributes.RTE_NM || '';
        const mrkrNbr = f.attributes.MRKR_NBR;
        const marker = mrkrNbr !== undefined ? `${rteNm} - ${mrkrNbr}` : rteNm;
        const lng = f.geometry?.x;
        const lat = f.geometry?.y;
        return { marker, highway: rteNm, lat, lng };
      });
    }
  } catch (error) {
    console.log('Ref marker search error:', error);
  }
  return [];
};
