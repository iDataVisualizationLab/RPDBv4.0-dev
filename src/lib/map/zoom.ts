import type MapView from "@arcgis/core/views/MapView";
import type GeoJSONLayer from "@arcgis/core/layers/GeoJSONLayer";
import { buildHighwayWhereClause } from "./highwayId";

/**
 * Zoom to the extent of a highway in a county using the PMIS GeoJSON layer.
 */
export async function zoomToHighwayCounty(
  view: MapView,
  layer: GeoJSONLayer,
  highway: string,
  county: string
) {
  if (!view || !layer || !highway) return;

  const q = layer.createQuery();
  q.where = buildHighwayWhereClause(highway, { county });
  q.returnGeometry = true;

  const { extent } = await layer.queryExtent(q);
  if (extent) {
    view.padding = { top: 20, right: 20, bottom: 20, left: 20 } as any;
    await view.goTo(extent);
  }
}
