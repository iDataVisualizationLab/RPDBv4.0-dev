import type MapView from "@arcgis/core/views/MapView";
import type GraphicsLayer from "@arcgis/core/layers/GraphicsLayer";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";

type Options = {
  view: MapView;
  layer: GraphicsLayer;
  onSelect: (attrs: any) => void;
};


export function registerGraphicClick({ view, layer, onSelect }: Options) {
  const handle = view.on("click", async (event) => {
    const response = await view.hitTest(event);
    const hit = response.results.find(r => r.type === "graphic" && "graphic" in r);
    // const hit = response.results.find(r => r.type === "graphic" && "graphic" in r && r.graphic?.layer === layer);
    if (!hit) {
      return;
    }
    const graphicHit = hit as __esri.GraphicHit;
    const attrs = graphicHit.graphic.attributes;
    if (!attrs) return;
    if (attrs && attrs.intId) {
      onSelect(attrs);
    }
  });

  // important: return cleanup
  return () => handle.remove();
}

export function retrieveFeatureLayer(map: __esri.Map, name: string): __esri.Layer | undefined {
  if (!map) return;
  let layer = map.layers.find((lyr: __esri.Layer) => lyr.title === name);
  return layer;
}

export async function displayFeatOnZoom(layerView: __esri.LayerView, zoom: number) {
  {
    let displayFeatZoom = [
      "PMIS Data",
      "AADT",
      "Functional Classification & Urban Areas",
      "Reference Markers",
      "Control Sections",
      "Speed Limits",
      "Future Traffic & Percent Truck",
      "Cemeteries",
      "Texas Roadways Unsegmented",
      "Highways"
    ];
    if (layerView.layer.title && displayFeatZoom.includes(layerView.layer.title)) {
      const featureLayer = layerView.layer as FeatureLayer;
      let getItem: { [key: string]: () => void } = {
        "PMIS Data Points": () => {
          featureLayer.definitionExpression = '1=1';
        },
        "Highways": () => {
          // Highway filter is now controlled by user dropdown, not zoom level
          // The definitionExpression is set via the highway filter dropdown
        },
        "Texas Roadways Unsegmented": () => {
          switch (zoom) {
            case 6:
            case 7:
              featureLayer.definitionExpression = "RTE_PRFX = 'IH' AND RDBD_TYPE = 'Single Roadbed'";
              break;
            case 8:
              featureLayer.definitionExpression = "RTE_PRFX IN ('IH', 'US') AND RDBD_TYPE = 'Single Roadbed'";
              break;
            case 9:
            case 10:
            case 11:
              featureLayer.definitionExpression = "RTE_PRFX NOT IN ('CS', 'PR') AND RDBD_TYPE = 'Single Roadbed'";
              break;
            case 12:
            case 13:
            default:
              featureLayer.definitionExpression = '';
              break;
          }
        },
        "AADT": () => {
          if (zoom < 6) {
            featureLayer.definitionExpression = `ZLEVEL < 7`;
          } else if (zoom >= 6 && zoom <= 13) {
            featureLayer.definitionExpression = `ZLEVEL < ${zoom + 1}`;
          } else {
            featureLayer.definitionExpression = `ZLEVEL <= 13`;
          }
        },
        "Functional Classification & Urban Areas": () => {
          switch (zoom) {
            case 6:
            case 7:
            case 8:
              featureLayer.title === "TxDOT Functional Classification" ? featureLayer.definitionExpression = "RTE_PRFX ='IH' AND RDBD_TYPE = 'KG'" : null;
              break;
            case 9:
            case 10:
              featureLayer.title === "TxDOT Functional Classification" ? featureLayer.definitionExpression = "(RTE_PRFX IN ('IH', 'US') OR F_SYSTEM IN (1,2,3)) AND RDBD_TYPE = 'KG'" : null;
              break;
            case 11:
            case 12:
            case 13:
            default:
              featureLayer.title === "TxDOT Functional Classification" ? featureLayer.definitionExpression = "" : null;
              break;
          }
        },
        "Reference Markers": () => {
          // Use Math.floor to handle decimal zoom levels smoothly
          const zoomLevel = Math.floor(zoom);

          // At zoom >= 12: show all markers
          // Each zoom level down: show half (exponential: 2^(12-zoom))
          if (zoomLevel >= 12) {
            featureLayer.definitionExpression = "1=1"; // Show all markers
          } else {
            // Calculate divisor: 2^(12 - zoomLevel)
            // Zoom 11: 2^1 = 2 (every 2nd marker)
            // Zoom 10: 2^2 = 4 (every 4th marker)
            // Zoom 9: 2^3 = 8 (every 8th marker)
            // Zoom 8: 2^4 = 16 (every 16th marker)
            // etc.
            const divisor = Math.pow(2, 12 - zoomLevel);
            featureLayer.definitionExpression = `MOD(MRKR_NBR, ${divisor}) = 0`;
            console.log(`Reference Markers - Zoom ${zoomLevel}: Showing 1/${divisor} markers (MOD ${divisor})`);
          }
        },
        "Control Sections": () => {
          switch (zoom) {
            case 5:
            case 6:
            case 7:
              featureLayer.definitionExpression = "RTE_PRFX='IH'";
              break;
            case 8:
            case 9:
              featureLayer.definitionExpression = "(RTE_PRFX='IH' or RTE_PRFX='US')";
              break;
            case 10:
              featureLayer.definitionExpression = "(RTE_PRFX='IH' or RTE_PRFX='SH' or RTE_PRFX='US' or RTE_PRFX='SL')";
              break;
            case 11:
            case 12:
              featureLayer.definitionExpression = "RTE_PRFX NOT IN ('CS', 'FC', 'CR', 'FD', 'PR')";
              break;
            case 13:
            default:
              featureLayer.definitionExpression = "RTE_PRFX <> 'CS'";
              break;
          }
        },
        "Speed Limits": () => {
          switch (zoom) {
            case 6:
            case 7:
            case 8:
              featureLayer.definitionExpression = "RTE_PRFX ='IH' AND RDBD_TYPE = 'KG'";
              break;
            case 9:
            case 10:
              featureLayer.definitionExpression = "RTE_PRFX IN ('IH','US') AND RDBD_TYPE = 'KG'";
              break;
            case 11:
            case 12:
              featureLayer.definitionExpression = "RTE_PRFX IN ('IH','SH','US','SL') AND RDBD_TYPE = 'KG'";
              break;
            case 13:
            default:
              featureLayer.definitionExpression = '';
              break;
          }
        },
        "Future Traffic & Percent Truck": () => {
          switch (zoom) {
            case 6:
            case 7:
            case 8:
              featureLayer.definitionExpression = "SUBSTRING(RIA_RTE_ID,1,2)='IH'";
              break;
            case 9:
            case 10:
              featureLayer.definitionExpression = "(SUBSTRING(RIA_RTE_ID,1,2)='IH' or SUBSTRING(RIA_RTE_ID,1,2)='US')";
              break;
            case 11:
              featureLayer.definitionExpression = "(SUBSTRING(RIA_RTE_ID,1,2)='IH' or SUBSTRING(RIA_RTE_ID,1,2)='US' or SUBSTRING(RIA_RTE_ID,1,2)='SH' or SUBSTRING(RIA_RTE_ID,1,2)='SL' or SUBSTRING(RIA_RTE_ID,1,2)='TL')";
              break;
            case 12:
            case 13:
            default:
              featureLayer.definitionExpression = "(SUBSTRING(RIA_RTE_ID,1,2)='IH' or SUBSTRING(RIA_RTE_ID,1,2)='US' or SUBSTRING(RIA_RTE_ID,1,2)='SH' or SUBSTRING(RIA_RTE_ID,1,2)='SL' or SUBSTRING(RIA_RTE_ID,1,2)='TL')";
              break;
          }
        },
        "Cemeteries": () => {
          switch (zoom) {
            case 6:
            case 7:
            case 8:
            case 9:
              featureLayer.definitionExpression = "RTE_PRFX='IH'";
              break;
            case 10:
            case 11:
            case 12:
            case 13:
            default:
              featureLayer.definitionExpression = "";
              break;
          }
        }
      };

      // Execute the appropriate function based on the layer name
      if (featureLayer.title && getItem[featureLayer.title]) {
        getItem[featureLayer.title]();
      }
    }
  }
}