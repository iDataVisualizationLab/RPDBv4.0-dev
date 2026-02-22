// app/special/categories.ts
import { route } from '@/config';

export const CATEGORY_CONFIG: Record<
  string,
  { title: string; modalTitle: string; geojsonPath: string|number; jsonReportPath: string }
> = {
  "test": {
    title: "Test",
    geojsonPath: "Test",
    jsonReportPath: `special_sections/test/reports/reports_info.json`,
    modalTitle: "Test"
  },

  "active_crack_control_sections": {
    title: "Active Crack Control Sections",
    geojsonPath: "Active Crack Control",
    jsonReportPath: `/special_sections/active_crack_control_sections/reports/reports_info.json`,
    modalTitle: "Active Crack Control Sections"
  },

  "bonded_concrete_overlay": {
    title: "Bonded Concrete Overlay Sections",
    geojsonPath: "Bonded Concrete Overlay",
    jsonReportPath: `/special_sections/bonded_concrete_overlay/reports/reports_info.json`,
    modalTitle: "(BCO) Bonded Concrete Overlay"
  },

  "cast-in-place_prestressed_pavement": {
    title: "CPPP",
    geojsonPath: "Cast-in-Place Prestressed Pavement",
    jsonReportPath: `/special_sections/cast-in-place_prestressed_pavement/reports/reports_info.json`,
    modalTitle: "Cast-in-Place Prestressed Pavement"
  },

  "fast_track_CRCP": {
    title: "Fast Track CRCP Sections",
    geojsonPath: "Fast Track CRCP",
    jsonReportPath: `/special_sections/fast_track_CRCP/reports/reports_info.json`,
    modalTitle: "Fast Track CRCP"
  },

  "LTPP_sections": {
    title: "LTPP Sections",
    geojsonPath: "LTPP Sections",
    jsonReportPath: `/special_sections/LTPP_sections/reports/reports_info.json`,
    modalTitle: "LTPP"
  },

  "next_generation_concrete_surfacing": {
    title: "NGCS",
    geojsonPath: "Next Generation Concrete Surfacing",
    jsonReportPath: `/special_sections/next_generation_concrete_surfacing/reports/reports_info.json`,
    modalTitle: "Next Generation Concrete Surfacing Sections"
  },

  "precast_pavement": {
    title: "PCP",
    geojsonPath: "Precast Concrete Pavement",
    jsonReportPath: `/special_sections/precast_pavement/reports/reports_info.json`,
    modalTitle: "(PCP) Precast Concrete Pavement"
  },

  "recycled_concrete_aggregate_pavement": {
    title: "RCA",
    geojsonPath: "Recycled Concrete Aggregates",
    jsonReportPath: `/special_sections/recycled_concrete_aggregate_pavement/reports/reports_info.json`,
    modalTitle: "(RCA) Recycled Concrete Aggregate"
  },

  "roller_compacted_concrete_pavement": {
    title: "RCCP",
    geojsonPath: "Roller Compacted Concrete Pavement",
    jsonReportPath: `/special_sections/roller_compacted_concrete_pavement/reports/reports_info.json`,
    modalTitle: "(RCCP) Roller-Compacted Concrete Pavement"
  },

  "two_lift_CRCP": {
    title: "Two-Lift CRCP Sections",
    geojsonPath: "Two-Lift CRCP",
    jsonReportPath: `/special_sections/two_lift_CRCP/reports/reports_info.json`,
    modalTitle: "Two-Lift CRCP"
  },

  "unbonded_concrete_overlay": {
    title: "UBCO",
    geojsonPath: "Unbonded Concrete Overlay",
    // geojsonPath: `/special_sections/unbonded_concrete_overlay/excel_files/unbonded_overlay_info.geojson`,
    jsonReportPath: `/special_sections/unbonded_concrete_overlay/reports/reports_info.json`,
    modalTitle: "UBCO (Unbonded Concrete Overlay)"
  },

  "whitetopping": {
    title: "Whitetopping Sections",
    geojsonPath: "Whitetopping",
    jsonReportPath: `/special_sections/whitetopping/reports/reports_info.json`,
    modalTitle: "Whitetopping"
  }
};
