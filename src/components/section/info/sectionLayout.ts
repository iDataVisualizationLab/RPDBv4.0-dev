/* ============================================================
   Section Layout (Display + Edit unified)
   ============================================================ */

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'precision-date'
  | 'gps'
  | 'lookup'
  | 'lookup-multi'
  | 'json'
  | 'lookup-readonly'
  | 'readonly';

export interface SectionField {
  /** Semantic field key used by layout */
  key: string;

  /** Human-friendly label (optional) */
  label?: string;

  /** Field used for DISPLAY (e.g. HighwayName) */
  valueKey?: string;

  /** Field used for EDIT / SAVE (e.g. HighwayId) */
  editKey?: string;

  /** Rendering type */
  type?: FieldType;

  /** Lookup table name (for dropdowns) */
  table?: string;

  /** Apply Title Case in display */
  titleCase?: boolean;

  hideInDisplay?: boolean;
}

export interface SectionGroup {
  title: string;
  fields: SectionField[];
}

/* ============================================================
   Layout definition (ORDER = UI ORDER)
   ============================================================ */

export const SECTION_LAYOUT: SectionGroup[] = [
  {
    title: 'Location Information',
    fields: [
      {
        key: 'Name',
        valueKey: 'Name',
        editKey: 'strName',
        type: 'text',
        titleCase: true
      },
      {
        key: 'County',
        valueKey: 'CountyName',
        editKey: 'CountyId',
        type: 'lookup',
        table: 'lkCounty',
        titleCase: true
      },           
      {
        key: 'District',
        valueKey: 'DistrictName',
        editKey: 'DistrictId',
        type: 'lookup-readonly',
        table: 'lkDistrict',
        titleCase: true
      },
      {
        key: 'Highway',
        valueKey: 'HighwayName',
        editKey: 'HighwayId',
        type: 'lookup',
        table: 'lkHighway'
      },
      {
        key: 'Direction',
        valueKey: 'DirectionName',
        editKey: 'DirectionId',
        type: 'lookup',
        table: 'lkDirection'
      },

      { key: 'GPS_Start', type: 'gps' },
      { key: 'GPS_End', type: 'gps' },

      { key: 'intReferenceMarkerStart', type: 'number' },
      { key: 'fltDisplacementStart', type: 'number' },
      { key: 'intReferenceMarkerEnd', type: 'number' },
      { key: 'fltDisplacementEnd', type: 'number' },
      { key: 'fltMilePointStart', type: 'number' },
      { key: 'fltMilePointEnd', type: 'number' }
    ]
  },

  {
    title: 'Construction Information',
    fields: [
      {
        key: 'datConstructionDate',
        type: 'precision-date',
        valueKey: 'datConstructionDate',
        editKey: 'datConstructionDate'
      },
      { key: 'intNoOfLanes', type: 'number' },
      { key: 'strSurveyedLane', type: 'text' },
      {
        key: 'ShoulderType',
        valueKey: 'ShoulderTypeName',
        editKey: 'ShoulderTypeId',
        type: 'lookup',
        table: 'lkShoulderType',
        titleCase: true
      },
      {
        key: 'TiningDirection',
        valueKey: 'TiningDirectionName',
        editKey: 'TiningDirectionId',
        type: 'lookup',
        table: 'lkTiningDirection',
        titleCase: true
      },
      { key: 'strVerticalAlignment', type: 'text' },
      { key: 'strHorizontalAlignment', type: 'text' }
    ]
  },

  {
    title: 'Forensic Evaluation',
    fields: [
      { key: 'strConductedAgency', type: 'text' },
      {
        key: 'datConductedDate',
        type: 'precision-date',
        valueKey: 'datConductedDate',
        editKey: 'datConductedDate'
      },
      { key: 'datStart', type: 'date' },
      { key: 'datEnd', type: 'date' },
      { key: 'strStudyNumber', type: 'text' },
      { key: 'strSummary', type: 'textarea', hideInDisplay: true }

    ]
  },

  {
    title: 'Condition & Materials',
    fields: [
      {
        key: 'AggregateTypes',
        type: 'lookup-multi',
        table: 'lkAggregateType'
      },
      {
        key: 'DistressTypes',
        type: 'lookup-multi',
        table: 'lkDistressType'
      }
    ]
  }
];

/* ============================================================
   Labels (used by display + edit)
   ============================================================ */

export const FIELD_LABELS: Record<string, string> = {
  Name: 'Name',
  Resource: 'Type',

  District: 'District',
  County: 'County',
  Highway: 'Highway',
  Direction: 'Direction',

  GPS_Start: 'GPS (Start)',
  GPS_End: 'GPS (End)',

  intReferenceMarkerStart: 'Reference Marker (Start)',
  fltDisplacementStart: 'Displacement (Start)',
  intReferenceMarkerEnd: 'Reference Marker (End)',
  fltDisplacementEnd: 'Displacement (End)',
  fltMilePointStart: 'Mile Point (Start)',
  fltMilePointEnd: 'Mile Point (End)',

  datConstructionDate: 'Construction Date',
  intNoOfLanes: 'Number of Lanes',
  strSurveyedLane: 'Surveyed Lane',
  ShoulderType: 'Shoulder Type',
  TiningDirection: 'Tining Direction',
  strVerticalAlignment: 'Vertical Alignment',
  strHorizontalAlignment: 'Horizontal Alignment',

  PavementTypes: 'Pavement Type',
  SurfaceTextures: 'Surface',
  BaseTypes: 'Base',
  SubbaseTypes: 'Subbase',
  SubgradeTreat: 'Subgrade',

  strConductedAgency: 'Conducted Agency',
  datConductedDate: 'Conducted Date',
  datStart: 'Start',
  datEnd: 'End',
  strStudyNumber: 'Study Number',
  strSummary: 'Summary',

  AggregateTypes: 'Aggregate Type',
  DistressTypes: 'Distress Type'
};

/* ============================================================
   Date → Precision mapping
   ============================================================ */

export const DATE_PRECISION_FIELDS: Record<string, string> = {
  datConstructionDate: 'chrConstructionDatePrecision',
  datConductedDate: 'chrConductedDatePrecision'
};

/* ============================================================
   Helper resolvers (OPTIONAL but recommended)
   ============================================================ */

export function getDisplayValue(row: any, field: SectionField) {
  const key = field.valueKey ?? field.key;
  return row?.[key];
}

export function getEditValue(form: any, field: SectionField) {
  const key = field.editKey ?? field.key;
  return form?.[key];
}
