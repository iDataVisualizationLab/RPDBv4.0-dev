import GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import PopupTemplate from "@arcgis/core/PopupTemplate";
import { routePublic } from "@/config";

/**
 * PMIS latest lines GeoJSON with standardized renderer and popup.
 */
export function createPMISLayer(): __esri.GeoJSONLayer {
  const popupTemplate = new PopupTemplate({
    title: "<span style='color:rgb(11, 12, 12);'>PMIS Feature Info</span>",
    content: `
      <b>Highway:</b> {TX_SIGNED_HIGHWAY_RDBD_ID}<br>
      <b>County:</b> {COUNTY}<br>
      <b>Year:</b> {EFF_YEAR}<br>
      <b>Begin RM:</b> {TX_BEG_REF_MARKER_NBR} + {TX_BEG_REF_MRKR_DISP}<br>
      <b>End RM:</b> {TX_END_REF_MARKER_NBR} + {TX_END_REF_MRKR_DISP}<br>
      <b>Length:</b> {TX_LENGTH} miles<br>
      <b>AADT:</b> {TX_AADT_CURRENT}<br>
      <b>Distress:</b> {TX_DISTRESS_SCORE}<br>
      <b>Condition:</b> {TX_CONDITION_SCORE}<br>
      <b>Ride:</b> {TX_RIDE_SCORE}
    `,
  });

  return new GeoJSONLayer({
    url: `${routePublic}/files/pmis_lines_latest.geojson`,
    title: "PMIS Data",
    outFields: ["*"],
    popupTemplate,
    renderer: {
      type: "unique-value",
      valueExpression: `
        var s = $feature.TX_CONDITION_SCORE;
        if (s < 1) return 'Invalid';
        if (s >= 90) return 'Very Good';
        if (s >= 70) return 'Good';
        if (s >= 50) return 'Fair';
        if (s >= 35) return 'Poor';
        return 'Very Poor';
      `,
      valueExpressionTitle: "Condition Category",
      uniqueValueInfos: [
        { value: "Very Good", symbol: { type: "simple-line", color: [21,128,61,1], width: 4 }, label: "Very Good" },
        { value: "Good",      symbol: { type: "simple-line", color: [34,197,94,1], width: 4 }, label: "Good" },
        { value: "Fair",      symbol: { type: "simple-line", color: [234,179,8,1], width: 4 }, label: "Fair" },
        { value: "Poor",      symbol: { type: "simple-line", color: [249,115,22,1], width: 4 }, label: "Poor" },
        { value: "Very Poor", symbol: { type: "simple-line", color: [239,68,68,1], width: 4 }, label: "Very Poor" },
        { value: "Invalid",   symbol: { type: "simple-line", color: [200,200,200,1], width: 4 }, label: "Invalid" }
      ]
    } as any
  });
}

/** Reference markers feature layer with labeling and popup */
export function createRefLayer(): __esri.FeatureLayer {
  return new FeatureLayer({
    url: "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Reference_Markers/FeatureServer/0",
    title: "Reference Markers",
    outFields: ["*"],
    popupTemplate: {
      title: "Reference Marker Information",
      content: `
        <b>Route Name:</b> {RTE_NM}<br>
        <b>Reference Marker:</b> {MRKR_NBR}<br>
        <b>Marker Suffix:</b> {MRKR_SFX}<br>
        <b>DFO:</b> {DFO}
      `
    } as any,
    labelingInfo: [{
      symbol: { type: "text", color: "#000", haloColor: "#FFF", haloSize: "1px", font: { size: "12px", family: "Arial", weight: "bold" } } as any,
      labelPlacement: "above-center",
      labelExpressionInfo: { expression: "$feature.MRKR_NBR" }
    }],
    renderer: {
      type: "simple",
      symbol: { type: "simple-marker", color: "rgba(0,0,0,1)", size: 5, outline: { color: "rgba(255,255,255,0.4)", width: 1 } }
    } as any,
    // Initial expression for default zoom level 6: 2^(12-6) = 64
    definitionExpression: "MOD(MRKR_NBR, 64) = 0"
  });
}

/**
 * Simplified highways line layer suitable for search context.
 * Default filter shows Interstates + US Routes (IH + US).
 * Filter can be changed via dropdown in map legend.
 */
export function createHighwayLayer(): __esri.FeatureLayer {
  return new FeatureLayer({
    url: "https://services.arcgis.com/KTcxiTD9dsQw4r7Z/arcgis/rest/services/TxDOT_Roadways_Search/FeatureServer/0",
    outFields: ["*"],
    title: "Highways",
    popupTemplate: {
      title: "<span style='color:rgb(13,13,14);'>Highway: <b>{RTE_CNTY}</b></span>",
      content: [{
        type: "fields",
        fieldInfos: [
          { fieldName: "RTE_NM", label: "Route Name" },
          { fieldName: "RTE_ID", label: "Route ID" },
          { fieldName: "CNTY_NM", label: "County" },
          { fieldName: "Shape__Length", label: "Length", format: { digitSeparator: true, places: 2 } }
        ]
      }] as any
    } as any,
    renderer: { type: "simple", symbol: { type: "simple-line", color: "rgba(0,0,0,0.4)", width: 1 } } as any,
    // Default: show Interstates + US Routes (user can change via dropdown)
    definitionExpression: "(SUBSTRING(RTE_NM,1,2)='IH' or SUBSTRING(RTE_NM,1,2)='US')"
  });
}
