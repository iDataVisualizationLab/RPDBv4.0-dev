'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  SECTION_LAYOUT,
  FIELD_LABELS,
  DATE_PRECISION_FIELDS,
  SectionField,
  getEditValue,
  getDisplayValue
} from '@/components/section/info/sectionLayout';

import DatePrecisionInput from '@/components/section/info/DatePrecisionInput';
import SearchSelect from '@/components/ui/SearchSelect';
import HighwaySearchSelect from '@/components/ui/HighwaySearchSelect';
import { getLookupList } from '@/lib/api';

/* ===== Pavement ===== */
import PavementVisualization from '@/components/pavement/PavementVisualization';
import PavementControls from '@/components/pavement/PavementControls';
import { PavementLayer } from '@/components/pavement/types';
import { mapSectionToPavement } from '@/components/section/info/sectionToPavement';

import { updateSection, createSection } from '@/lib/api';
import { SectionSavePayload, SectionSaveError } from '@/lib/api/types';
import { useDialog } from '@/context/ModalContext';

function toNullableInt(v: any) {
  if (v === null || v === '' || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function toNullableFloat(v: any) {
  if (v === null || v === '' || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}


/* =========================
   Types
========================= */
interface LookupItem {
  intDistrictId?: number;
  intId: number;
  strName: string;
}

interface InfoEditModalProps {
  open: boolean;
  sectionData: Record<string, any>;
  name?: string;
  onClose: () => void;
  onSaved: () => void;
  defaultTab?: TabKey;
  highlightFields?: string[]; // keys to highlight (e.g. after create, highlight newly created fields)
}

type TabKey =
  | 'location'
  | 'construction'
  | 'condition'
  | 'forensic'
  | 'pavement';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'location', label: 'Location' },
  { key: 'construction', label: 'Construction' },
  { key: 'condition', label: 'Condition & Materials' },
  { key: 'forensic', label: 'Forensic' },
  { key: 'pavement', label: 'Pavement' }
];

const TAB_SECTION_TITLES: Record<TabKey, string[]> = {
  location: ['Location Information'],
  construction: ['Construction Information'],
  condition: ['Condition & Materials'],
  forensic: ['Forensic Evaluation'],
  pavement: []
};

/* =========================================================
   Helpers
========================================================= */
function normalizeLookupMulti(value: any): number[] {
  if (!Array.isArray(value)) return [];
  return value.map(v => v?.intId).filter(Boolean);
}
function buildEmptyForm() {
  const obj: Record<string, any> = {};

  SECTION_LAYOUT.forEach(section => {
    section.fields.forEach(field => {
      const key = field.editKey ?? field.key;

      switch (field.type) {
        case 'lookup-multi':
          obj[key] = [];
          break;

        default:
          obj[key] = null;
      }

      // handle date precision
      if (DATE_PRECISION_FIELDS[field.key]) {
        obj[DATE_PRECISION_FIELDS[field.key]] = 'Y';
      }
    });
  });

  return obj;
}

/* Flatten sublayers → TVP rows */
function flattenSubLayers(
  layerId: 'surface' | 'base' | 'subbase' | 'subgrade',
  layers: PavementLayer[],
  idKey:
    | 'intSurfaceTextureId'
    | 'intBaseTypeId'
    | 'intSubbaseTypeId'
    | 'intSubgradeTreatId'
) {
  const layer = layers.find(l => l.id === layerId);
  if (!layer) return [];

  const rows: any[] = [];
  let order = 1;

  layer.subLayers.forEach(sub => {
    sub.types.forEach(t => {
      rows.push({
        [idKey]: t.value,
        intOrder: order++,
        fltThickness: toNullableFloat(sub.actualThickness)
      });
    });
  });

  return rows;
}

/* =========================
   Component
========================= */
const InfoEditModal: React.FC<InfoEditModalProps> = ({
  open,
  sectionData,
  name,
  onClose,
  onSaved,
  defaultTab = 'location',
  highlightFields
}) => {
  const [form, setForm] = useState<Record<string, any>>({});
  const [activeTab, setActiveTab] = useState<TabKey>(defaultTab);
  const [saving, setSaving] = useState(false);

  const [lookupData, setLookupData] = useState<Record<string, LookupItem[]>>(
    {}
  );
  const isAddMode = !sectionData?.intId;
  const dialog = useDialog();
  /* Pavement */
  const [layers, setLayers] = useState<PavementLayer[]>([]);
  const [pavementTypes, setPavementTypes] = useState<
    { value: number; label: string }[]
  >([]);
  const [pavementThickness, setPavementThickness] =
    useState<number>(0);

  /* =========================
     INIT
  ========================= */
  useEffect(() => {
    if (!open) return;
    setActiveTab(defaultTab);
    const normalized = {
      ...buildEmptyForm(),
      ...sectionData
    };


    SECTION_LAYOUT.forEach(section => {
      section.fields.forEach(field => {
        if (field.type === 'lookup-multi') {
          const key = field.editKey ?? field.key;
          normalized[key] = normalizeLookupMulti(sectionData[key]);
        }
      });
    });
    Object.values(DATE_PRECISION_FIELDS).forEach(precisionKey => {
      if (sectionData[precisionKey] != null) {
        normalized[precisionKey] = sectionData[precisionKey];
      }
    });
    setForm(normalized);

    const pavement = mapSectionToPavement(sectionData);
    setLayers(pavement.layers);
    setPavementTypes(pavement.pavementTypes);
    setPavementThickness(pavement.pavementThickness);

    const tables = Array.from(
      new Set(
        SECTION_LAYOUT.flatMap(s =>
          s.fields
            .filter(f => (f.type === 'lookup' || f.type === 'lookup-multi' || f.type === 'lookup-readonly') && f.table)
            .map(f => f.table!)
        )
      )
    );

    Promise.all(
      tables.map(t => getLookupList(t).then(list => [t, list] as const))
    ).then(results => {
      const map: Record<string, LookupItem[]> = {};
      results.forEach(([t, list]) => (map[t] = list));
      setLookupData(map);
    });
  }, [open, sectionData]);

  if (!open) return null;

  function setField(key: string, value: any) {
    setForm(prev => ({ ...prev, [key]: value }));
  }
  function buildGeoWKT(
    start: GPSValue,
    end: GPSValue
  ): string | null {
    const startGPS = parseGPS(start);
    const endGPS = parseGPS(end);

    // No GPS at all
    if (!startGPS && !endGPS) return null;

    // Only one point → POINT
    if (startGPS && !endGPS) {
      return `POINT(${startGPS.lon} ${startGPS.lat})`;
    }

    if (!startGPS && endGPS) {
      return `POINT(${endGPS.lon} ${endGPS.lat})`;
    }

    // Both exist → LINESTRING
    return `LINESTRING(${startGPS!.lon} ${startGPS!.lat}, ${endGPS!.lon} ${endGPS!.lat})`;
  }

  /* =========================
     BUILD PAYLOAD
  ========================= */
  function buildPayload() {
    return {
      strName: form.strName,
      intResourceId: form.ResourceId,

      intHighwayId: form.HighwayId ?? null,
      intCountyId: form.CountyId ?? null,
      intDirectionId: form.DirectionId ?? null,

      intReferenceMarkerStart: toNullableInt(form.intReferenceMarkerStart),
      fltDisplacementStart: toNullableFloat(form.fltDisplacementStart),
      intReferenceMarkerEnd: toNullableInt(form.intReferenceMarkerEnd),
      fltDisplacementEnd: toNullableFloat(form.fltDisplacementEnd),

      fltMilePointStart: toNullableFloat(form.fltMilePointStart),
      fltMilePointEnd: toNullableFloat(form.fltMilePointEnd),

      GeoWKT: buildGeoWKT(
        form.GPSStart ?? null,
        form.GPSEnd ?? null
      ),

      datConstructionDate: form.datConstructionDate ?? null,
      chrConstructionDatePrecision: form.chrConstructionDatePrecision ?? null,

      strVerticalAlignment: form.strVerticalAlignment ?? null,
      strHorizontalAlignment: form.strHorizontalAlignment ?? null,


      strSummary: form.strSummary ?? null,
      strStudyNumber: form.strStudyNumber ?? null,
      strConductedAgency: form.strConductedAgency ?? null,
      datStart: form.datStart ?? null,
      datEnd: form.datEnd ?? null,
      datConductedDate: form.datConductedDate ?? null,
      chrConductedDatePrecision: form.chrConductedDatePrecision ?? null,
      intNoOfLanes: form.intNoOfLanes ?? null,
      strSurveyedLane: form.strSurveyedLane ?? null,

      intShoulderTypeId: form.ShoulderTypeId ?? null,
      intTiningDirectionId: form.TiningDirectionId ?? null,

      PavementTypes: pavementTypes.map((p, i) => ({
        intPavementTypeId: p.value,
        intOrder: i + 1,
        fltThickness: toNullableFloat(pavementThickness)
      })),

      SurfaceTextures: flattenSubLayers(
        'surface',
        layers,
        'intSurfaceTextureId'
      ),
      BaseTypes: flattenSubLayers('base', layers, 'intBaseTypeId'),
      SubbaseTypes: flattenSubLayers(
        'subbase',
        layers,
        'intSubbaseTypeId'
      ),
      SubgradeTreat: flattenSubLayers(
        'subgrade',
        layers,
        'intSubgradeTreatId'
      ),

      AggregateTypes: (form.AggregateTypes ?? []).map((id: number) => ({
        intAggregateTypeId: id
      })),

      DistressTypes: (form.DistressTypes ?? []).map((id: number) => ({
        intDistressTypeId: id
      }))
    };
  }

  /* =========================
     SAVE
  ========================= */
  async function handleSave() {
    if (hasValidationErrors()) return;

    setSaving(true);

    try {
      const payload = buildPayload();

      if (form.intId) {
        // UPDATE
        await updateSection(
          form.intId,
          Number(sectionData.ResourceId),
          payload as SectionSavePayload
        );
      } else {
        // CREATE
        await createSection(
          payload as SectionSavePayload,
          Number(sectionData.ResourceId)
        );
      }

      // success only
      await onSaved();
      onClose();

    } catch (err) {
      // throw structured error to parent
      throw {
        action: form.intId ? 'update' : 'create',
        message: err instanceof Error ? err.message : 'Unknown error',
      } satisfies SectionSaveError;

    } finally {
      setSaving(false);
    }
  }

  async function onClickSave() {
    try {
      await handleSave();
    } catch (err) {
      const e = err as SectionSaveError;

      await dialog.alert(
        'Save Failed',
        <>
          <strong>{e.action === 'create' ? 'Create' : 'Update'} failed</strong>
          <div className="text-sm">{e.message}</div>
        </>,
        'error'
      );
    }
  }

  function syncDistrictFromCounty(countyId: number | null) {
    if (!countyId) {
      setForm(prev => ({
        ...prev,
        DistrictId: null,
        DistrictName: null
      }));
      return;
    }

    const counties = lookupData['lkCounty'] ?? [];
    const county = counties.find(c => c.intId === countyId);

    if (!county) return;
    console.log('found county', lookupData);

    const districts = lookupData['lkDistrict'] ?? [];
    console.log('found county', county, districts);
    const district = districts.find(
      d => d.intId === county?.intDistrictId
    );

    setForm(prev => ({
      ...prev,
      DistrictId: county.intDistrictId,
      DistrictName: district?.strName ?? null
    }));
  }
  type ValidationResult = {
    valid: boolean;
    message?: string;
  };

  function validateField(field: SectionField, value: any): ValidationResult {
    // Required check
    if ((field as any).required) {
      if (value === null || value === undefined || value === '') {
        return { valid: false, message: 'Required field' };
      }
    }

    // Empty but not required → OK
    if (value === null || value === undefined || value === '') {
      return { valid: true };
    }

    switch (field.type) {
      case 'gps': {
        if (!isValidGPS(value)) {
          return {
            valid: false,
            message: 'Invalid GPS (lat: -90 to 90, lon: -180 to 180)'
          };
        }
        return { valid: true };
      }

      case 'number': {
        if (isNaN(Number(value))) {
          return { valid: false, message: 'Must be a number' };
        }
        return { valid: true };
      }

      case 'precision-date': {
        const precisionKey = DATE_PRECISION_FIELDS[field.key];
        const precision = precisionKey ? (form[precisionKey] ?? 'Y') : 'Y';

        if (precision === 'Y') {
          // value could be "1978" (typing) or "1978-01-01" (normalized)
          const yearStr = String(value).slice(0, 4);
          const year = parseInt(yearStr, 10);
          const currentYear = new Date().getFullYear();

          // still typing (less than 4 digits) → don't show error yet
          // if (yearStr.length < 4) return { valid: true };

          if (isNaN(year) || year < 1800) {
            return { valid: false, message: 'Enter a valid year (e.g. 1978)' };
          }
          if (year > currentYear) {
            return { valid: false, message: `Year cannot exceed ${currentYear}` };
          }
          return { valid: true };
        }

        if (isNaN(Date.parse(value))) {
          return { valid: false, message: 'Invalid date' };
        }
        return { valid: true };
      }

      case 'date': {
        if (isNaN(Date.parse(value))) {
          return { valid: false, message: 'Invalid date' };
        }
        return { valid: true };
      }

      case 'lookup':
      case 'lookup-multi': {
        if ((field as any).required && !value) {
          return { valid: false, message: 'Selection required' };
        }
        return { valid: true };
      }

      default:
        return { valid: true };
    }
  }

  /* ======================================================
     GPS Helpers
  ====================================================== */

  type GPSValue =
    | { lat: number; lon: number }
    | string
    | null;

  function parseGPS(value: GPSValue) {
    if (!value) return null;

    if (typeof value === 'string') {
      const parts = value.split(',').map(v => Number(v.trim()));
      if (parts.length !== 2 || parts.some(isNaN)) return null;
      return { lat: parts[0], lon: parts[1] };
    }

    if (typeof value === 'object' && 'lat' in value && 'lon' in value) {
      return value;
    }

    return null;
  }

  function isValidGPS(value: GPSValue): boolean {
    const gps = parseGPS(value);
    if (!gps) return false;

    return (
      gps.lat >= -90 &&
      gps.lat <= 90 &&
      gps.lon >= -180 &&
      gps.lon <= 180
    );
  }
  function hasValidationErrors(): boolean {
    for (const section of SECTION_LAYOUT) {
      for (const field of section.fields) {
        const key = field.editKey ?? field.key;

        // field not in form → skip
        if (!(key in form)) continue;

        const value = getEditValue(form, field);
        const result = validateField(field, value);

        if (!result.valid) {
          return true;
        }
      }
    }
    return false;
  }

  /* =========================
     Render Field
  ========================= */
  function renderField(field: SectionField) {
    const editKey = field.editKey ?? field.key;
    const value = getEditValue(form, field);
    const precisionKey = DATE_PRECISION_FIELDS[field.key];
    // setField(precisionKey, precisionKey)

    const validation = validateField(field, value);
    const invalidClass = !validation.valid
      ? 'border-red-500 bg-red-50'
      : 'border-gray-300';

    const errorText = !validation.valid ? (
      <div className="text-xs text-red-600 mt-1">
        {validation.message}
      </div>
    ) : null;

    switch (field.type) {
      /* =========================
         READONLY / LOOKUP-READONLY
      ========================= */
      case 'readonly':
      case 'lookup-readonly': {
        let display = getDisplayValue(form, field);

        if (!display && field.key === 'District' && editKey) {
          const districts = lookupData['lkDistrict'] ?? [];
          const district = districts.find(d => d.intId === form[editKey]);
          display = district?.strName ?? null;
        }

        return (
          <div
            className={`px-2 py-1 rounded border ${invalidClass} text-gray-700`}
          >
            {display ?? '—'}
            {errorText}
          </div>
        );
      }

      /* =========================
         LOOKUP
      ========================= */
      case 'lookup': {
        if (field.key === 'County') {
          return (
            <>
              <div className={invalidClass}>
                <SearchSelect
                  options={lookupData[field.table!] ?? []}
                  value={value}
                  onChange={v => {
                    setField(editKey, v);
                    syncDistrictFromCounty(v as number | null);
                  }}
                />
              </div>
              {errorText}
            </>
          );
        }

        if (field.key === 'Highway') {
          return (
            <>
              <div className={invalidClass}>
                <HighwaySearchSelect
                  value={value ?? null}
                  label={getDisplayValue(form, field) ?? null}
                  onChange={v => setField(editKey, v)}
                />
              </div>
              {errorText}
            </>
          );
        }

        return (
          <>
            <div className={invalidClass}>
              <SearchSelect
                options={lookupData[field.table!] ?? []}
                value={value}
                onChange={v => setField(editKey, v)}
              />
            </div>
            {errorText}
          </>
        );
      }

      /* =========================
         LOOKUP MULTI
      ========================= */
      case 'lookup-multi':
        return (
          <>
            <div className={invalidClass}>
              <SearchSelect
                options={lookupData[field.table!] ?? []}
                value={value ?? []}
                isMulti
                onChange={v => setField(editKey, v)}
              />
            </div>
            {errorText}
          </>
        );

      /* =========================
         DATE
      ========================= */
      case 'precision-date':
        return (
          <>
            <DatePrecisionInput
              dateValue={value ?? null}
              precision={(precisionKey ? form[precisionKey] : null) ?? 'Y'}
              onDateChange={v => setField(editKey, v)}
              onPrecisionChange={p => precisionKey && setField(precisionKey, p)}
              invalid={!validation.valid}
            />
            {errorText}
          </>
        );
      case 'date':
        return (
          <>
            <div className={invalidClass}>

              <input
                type="date"
                value={value ?? null}
                onChange={e => setField(editKey, e.target.value)}
                className="flex-1 border rounded px-2 py-1"
              />

            </div>
            {errorText}
          </>
        );
      case 'textarea':
        return (
          <>
            <textarea
              className={`w-full px-2 py-1 rounded border ${invalidClass} resize-y min-h-[100px]`}
              value={value ?? ''}
              onChange={e => setField(editKey, e.target.value)}
            />
            {errorText}
          </>
        );
      /* =========================
         DEFAULT (text / number / gps)
      ========================= */
      default:
        return (
          <>
            <input
              className={`w-full px-2 py-1 rounded border ${invalidClass}`}
              value={value ?? ''}
              onChange={e => setField(editKey, e.target.value)}
            />
            {errorText}
          </>
        );
    }
  }


  function renderFormSections(tab: TabKey) {
    const allowed = TAB_SECTION_TITLES[tab];
    return SECTION_LAYOUT.filter(s => allowed.includes(s.title)).map(
      section => (
        <div key={section.title} className="mb-6">
          <h4 className="font-semibold mb-3">{section.title}</h4>
          <div className="grid md:grid-cols-2 gap-3">
            {section.fields.map(field => {
              const k = field.editKey ?? field.key;
              if (!(k in form)) return null;
              const isHighlighted = highlightFields?.includes(field.key) ?? false;
              return (
                <div
                  key={field.key}
                  className={[
                    field.type === 'textarea' ? 'md:col-span-2' : '',
                    isHighlighted ? 'ring-2 ring-blue-400 rounded-lg p-2 bg-blue-50' : ''
                  ].filter(Boolean).join(' ')}
                >
                  <label className={`text-sm font-medium ${isHighlighted ? 'text-blue-700' : 'text-gray-500'}`}>
                    {FIELD_LABELS[field.key] ?? field.key}
                  </label>
                  {renderField(field)}
                </div>
              );
            })}
          </div>
        </div>
      )
    );
  }

  /* =========================
     Render
  ========================= */
  return createPortal(
    <div className="fixed inset-0 z-[10050] bg-black/40 flex items-center justify-center">
      <div className="bg-white rounded-lg w-[95vw] max-w-7xl max-h-[95vh] flex flex-col">

        <div className="px-5 py-4 border-b flex justify-between">
          <h3 className="text-xl font-semibold">{isAddMode ? 'Add' : 'Edit'} Section</h3>
          <button onClick={onClose}>✕</button>
        </div>

        <div className="flex gap-2 px-5 border-b">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`px-4 py-2 border-b-2 ${activeTab === t.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent'
                }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeTab !== 'pavement' && renderFormSections(activeTab)}

          {activeTab === 'pavement' && (
            <div className="flex gap-6">
              <PavementVisualization
                layers={layers}
                pavementTypes={pavementTypes}
                pavementThickness={pavementThickness}
              />
              <PavementControls
                layers={layers}
                setLayers={setLayers}
                pavementTypes={pavementTypes}
                setPavementTypes={setPavementTypes}
                pavementThickness={pavementThickness}
                setPavementThickness={setPavementThickness}
              />
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t flex justify-end gap-3">
          <button onClick={onClose} className="border px-4 py-2 rounded">
            Cancel
          </button>
          <button
            onClick={onClickSave}
            disabled={saving || hasValidationErrors()}
            className={`px-5 py-2 rounded text-white ${saving || hasValidationErrors()
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600'
              }`}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default InfoEditModal;
