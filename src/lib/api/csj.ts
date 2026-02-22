import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";

/* ============================================================
   CSJ TYPES
============================================================ */

export interface CSJ {
  intId?: number;

  strName: string;

  intHighwayId?: number | null;
  strHighwayName?: string | null;

  intCountyId?: number | null;
  strCountyName?: string | null;

  strControlSection?: string | null;
  strCCSJ?: string | null;

  intReferenceMarkerStart?: number | null;
  fltDisplacementStart?: number | null;

  intReferenceMarkerEnd?: number | null;
  fltDisplacementEnd?: number | null;

  fltMilePointStart?: number | null;
  fltMilePointEnd?: number | null;

  blnIsConstructed?: boolean | null;
  geoShape?: string | null; // WKB or GeoJSON (future)

  strRemark?: string | null;
  blnIsActive?: boolean;

  dtmCreatedAt?: string;
  dtmUpdatedAt?: string;
  strUpdatedBy?: string | null;
}


/* ============================================================
   CSJ ↔ PLANSET TYPES
============================================================ */

export interface CSJPlanSetLinkParams {
  resourceId: number;
  planSetId: number;
  csjId: number;
}



/* ============================================================
   CSJ – READ (Single)
============================================================ */

export async function getCSJ(
  csjId: number,
  resourceId: number,
  includeInactive: boolean = false
): Promise<CSJ> {
  const res = await authFetch(
    `${API_BASE}/db/csjs/${csjId}?resource_id=${resourceId}&include_inactive=${includeInactive}`
  );

  return handleResponse(res);
}

/* ============================================================
   CSJ – READ (List / Search)
============================================================ */

export async function getCSJs(params: {
  resourceId: number;
  includeInactive?: boolean;

  highwayId?: number | null;
  countyId?: number | null;
  nameLike?: string | null;
  rmStart?: number | null;
  rmEnd?: number | null;
}): Promise<CSJ[]> {

  const q = new URLSearchParams();

  q.append("resource_id", String(params.resourceId));
  q.append("include_inactive", String(params.includeInactive ?? false));

  if (params.highwayId != null) q.append("highway_id", String(params.highwayId));
  if (params.countyId != null) q.append("county_id", String(params.countyId));
  if (params.nameLike) q.append("name_like", params.nameLike);
  if (params.rmStart != null) q.append("rm_start", String(params.rmStart));
  if (params.rmEnd != null) q.append("rm_end", String(params.rmEnd));

  const res = await authFetch(`${API_BASE}/db/csjs?${q.toString()}`);
  return handleResponse(res);
}

/* ============================================================
   CSJ – CREATE
============================================================ */

export async function addCSJ(params: {
  resourceId: number;

  strName: string;

  intHighwayId?: number | null;
  intCountyId?: number | null;

  strControlSection?: string | null;
  strCCSJ?: string | null;

  intReferenceMarkerStart?: number | null;
  fltDisplacementStart?: number | null;

  intReferenceMarkerEnd?: number | null;
  fltDisplacementEnd?: number | null;

  fltMilePointStart?: number | null;
  fltMilePointEnd?: number | null;

  blnIsConstructed?: boolean;
  geoShape?: string | null;
}): Promise<{ intCSJId: number }> {

  const res = await authFetch(
    `${API_BASE}/db/csjs?resource_id=${params.resourceId}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        strName: params.strName,

        intHighwayId: params.intHighwayId ?? null,
        intCountyId: params.intCountyId ?? null,

        strControlSection: params.strControlSection ?? null,
        strCCSJ: params.strCCSJ ?? null,

        intReferenceMarkerStart: params.intReferenceMarkerStart ?? null,
        fltDisplacementStart: params.fltDisplacementStart ?? null,

        intReferenceMarkerEnd: params.intReferenceMarkerEnd ?? null,
        fltDisplacementEnd: params.fltDisplacementEnd ?? null,

        fltMilePointStart: params.fltMilePointStart ?? null,
        fltMilePointEnd: params.fltMilePointEnd ?? null,

        blnIsConstructed: params.blnIsConstructed ?? false,
        geoShape: params.geoShape ?? null,
      }),
    }
  );

  return handleResponse(res);
}

/* ============================================================
   CSJ – UPDATE
============================================================ */

export async function updateCSJ(params: {
  csjId: number;
  resourceId: number;

  strName: string;

  intHighwayId?: number | null;
  intCountyId?: number | null;

  strControlSection?: string | null;
  strCCSJ?: string | null;

  intReferenceMarkerStart?: number | null;
  fltDisplacementStart?: number | null;

  intReferenceMarkerEnd?: number | null;
  fltDisplacementEnd?: number | null;

  fltMilePointStart?: number | null;
  fltMilePointEnd?: number | null;

  blnIsConstructed?: boolean | false;
  geoShape?: string | null;
}): Promise<void> {

  const res = await authFetch(
    `${API_BASE}/db/csjs/${params.csjId}?resource_id=${params.resourceId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        strName: params.strName,

        intHighwayId: params.intHighwayId ?? null,
        intCountyId: params.intCountyId ?? null,

        strControlSection: params.strControlSection ?? null,
        strCCSJ: params.strCCSJ ?? null,

        intReferenceMarkerStart: params.intReferenceMarkerStart ?? null,
        fltDisplacementStart: params.fltDisplacementStart ?? null,

        intReferenceMarkerEnd: params.intReferenceMarkerEnd ?? null,
        fltDisplacementEnd: params.fltDisplacementEnd ?? null,

        fltMilePointStart: params.fltMilePointStart ?? null,
        fltMilePointEnd: params.fltMilePointEnd ?? null,

        blnIsConstructed: params.blnIsConstructed ?? false,
        geoShape: params.geoShape ?? null,
      }),
    }
  );

  await handleResponse(res);
}

/* ============================================================
   CSJ – DELETE
============================================================ */

export async function deleteCSJ(
  csjId: number,
  resourceId: number
): Promise<void> {

  const res = await authFetch(
    `${API_BASE}/db/csjs/${csjId}?resource_id=${resourceId}`,
    { method: "DELETE" }
  );

  await handleResponse(res);
}

/* ============================================================
   CSJ – READ (By PlanSet / Asset)
============================================================ */

export async function getCSJsByPlanSet(params: {
  planSetId: number | null;   // == assetId
  resourceId: number;
  blnOnlyActive?: boolean;
}): Promise<CSJ[]> {

  const q = new URLSearchParams();

  // Ensure blnOnlyActive defaults to true if not provided
  const activeStatus = params.blnOnlyActive !== undefined ? params.blnOnlyActive : true;
  q.append("resource_id", String(params.resourceId));
  q.append("blnOnlyActive", String(activeStatus));

  // Fetch the data
  const res = await authFetch(
    `${API_BASE}/db/plansets/${params.planSetId}/csjs?${q.toString()}`
  );

  // Handle and parse the response
  return handleResponse(res);
}
