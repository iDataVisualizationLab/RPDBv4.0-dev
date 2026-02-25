import { authFetch } from "../systems/auth";
import { API_BASE, handleResponse } from "../../index";

/* ============================================================
   Types
============================================================ */

export type PmisYear = number;

export interface PmisLaneMilesRow {
  intCountyId: number;
  strCounty: string;

  intDistrictId: number | null;
  strDistrict: string | null;

  intYear: number;

  intPavementTypeId: number | null;
  strPavement: string | null;

  fltLength: number;
}

/* ============================================================
   PMIS – FILTER LOOKUPS
============================================================ */

/**
 * Get available PMIS years.
 *
 * Backend:
 *   GET /db/pmis/years
 *   GET /db/pmis/years?district_id=5
 *   GET /db/pmis/years?county_id=12
 *
 * Returns:
 *   [1996, 1997, 1998, 2024]
 */
export async function getPmisYears(
  resourceId: number,
  districtIds?: number[],
  countyIds?: number[]
): Promise<number[]> {

  const params = new URLSearchParams({
    resource_id: String(resourceId),
  });

  districtIds?.forEach(id =>
    params.append("district_ids", String(id))
  );

  countyIds?.forEach(id =>
    params.append("county_ids", String(id))
  );

  const res = await authFetch(
    `${API_BASE}/db/pmis/years?${params.toString()}`
  );

  return handleResponse<number[]>(res);
}

/* ============================================================
   PMIS – Lane Miles Aggregation
============================================================ */

export async function getPmisLaneMiles(
  resourceId: number,
  years: number[] = [],
  districtIds: number[] = [],
  countyIds: number[] = [],
  pavementIds: number[] = []
): Promise<PmisLaneMilesRow[]> {

  const params = new URLSearchParams();

  params.append("resource_id", String(resourceId));

  years.forEach(y =>
    params.append("years", String(y))
  );

  districtIds.forEach(id =>
    params.append("district_ids", String(id))
  );

  countyIds.forEach(id =>
    params.append("county_ids", String(id))
  );

  pavementIds.forEach(id =>
    params.append("pavement_ids", String(id))
  );

  const res = await authFetch(
    `${API_BASE}/db/pmis/lane-miles?${params.toString()}`
  );

  return handleResponse<PmisLaneMilesRow[]>(res);
}
export async function getPmisLaneMilesSummary(
  resourceId: number,
): Promise<PmisLaneMilesRow[]> {

  const params = new URLSearchParams();

  params.append("resource_id", String(resourceId));

  const res = await authFetch(
    `${API_BASE}/db/pmis/lane-miles/summary?${params.toString()}`
  );

  return handleResponse<PmisLaneMilesRow[]>(res);
}
/* ============================================================
   PMIS – Segments with RM and Displacement
============================================================ */

export interface SegmentWithRMAndDisplacement {
  intSegmentId: number;
  intRMStart: number;
  chrRMStartSuffix: string;
  fltDispStart: number;
  intRMEnd: number;
  chrRMEndSuffix: string;
  fltDispEnd: number;
  fltLength: number;
}

/**
 * Get segments with reference markers and displacement.
 * 
 * Backend:
 *   GET /db/pmis/segments/rm-displacement?highway_id=1&roadbed_id=2&county_id=3
 *
 * Returns:
 *   List of segments with reference markers and displacement
 */
export async function getSegmentsWithRMAndDisplacement(
  highwayId: number,
  roadbedId: number,
  countyId: number,
  resourceId: number |  null,
): Promise<SegmentWithRMAndDisplacement[]> {

  const params = new URLSearchParams({
    highway_id: String(highwayId),
    roadbed_id: String(roadbedId),
    county_id: String(countyId),
    resource_id: String(resourceId)
  });

  const res = await authFetch(
    `${API_BASE}/db/pmis/segments/rm-displacement?${params.toString()}`
  );

  return handleResponse<SegmentWithRMAndDisplacement[]>(res);
}

/* ============================================================
   PMIS – Highways and Roadbeds
============================================================ */

export interface HighwayAndRoadbed {
  intHighwayId: number;
  strHighway: string;
  intRoadbedId: number;
  strRoadbed: string;
}

export async function getAllHighwaysAndRoadbeds(
  resourceId: number |  null,
): Promise<HighwayAndRoadbed[]> {

  const params = new URLSearchParams({
    resource_id: String(resourceId)
  })

  const res = await authFetch(
    `${API_BASE}/db/pmis/highways-roadbeds?${params}`
  )

  return handleResponse<HighwayAndRoadbed[]>(res)
}


/* ============================================================
   PMIS – Counties by Highway and Roadbed
============================================================ */

export interface CountyByHighwayRoadbed {
  intCountyId: number;
  strCounty: string;
}

/**
 * Get counties by highway and roadbed IDs.
 *
 * Backend:
 *   GET /db/pmis/counties-by-roadbed?highway_id=1&roadbed_id=2
 *
 * Returns:
 *   List of counties
 */
export async function getCountiesByHighwayAndRoadbed(
  highwayId: number,
  roadbedId: number,
  resourceId: number |  null,
): Promise<CountyByHighwayRoadbed[]> {

  const params = new URLSearchParams({
    highway_id: String(highwayId),
    roadbed_id: String(roadbedId),
    resource_id: String(resourceId)
  });

  const res = await authFetch(
    `${API_BASE}/db/pmis/counties-by-roadbed?${params.toString()}`
  );

  return handleResponse<CountyByHighwayRoadbed[]>(res);
}
/* ============================================================
   PMIS – Yearly Scores (Backend aggregated)
============================================================ */

export interface PmisYearlyScoresRow {
  effYear: number;  // The year of the survey

  TotalLength: number;  // Total length of segments for the year

  weightedDistressScore: number;  // Weighted distress score
  weightedConditionScore: number;  // Weighted condition score
  weightedRideScore: number;  // Weighted ride score

  // JCP-specific metrics
  JcpFailedJointsPerMile: number;
  JcpFailuresPerMile: number;
  JcpShatteredSlabsPerMile: number;
  JcpLongitudinalCracksPerMile: number;
  JcpConcretePatchesPerMile: number;
  JcpApparentJointSpacingPerMile: number;

  // CRCP-specific metrics
  CrcpSpalledCracksPerMile: number;
  CrcpPunchoutsPerMile: number;
  CrcpAsphaltPatchesPerMile: number;
  CrcpConcretePatchesPerMile: number;
  CrcpAvgCrackSpacingPerMile: number;
  CrcpPatchPunchSumPerMile: number;

  // ACP-specific metrics
  AcpPatchingPctPerMile: number;
  AcpAlligatorCrackingPctPerMile: number;
  AcpBlockCrackingPctPerMile: number;
  AcpFailuresPerMile: number;
  AcpLongitudinalCrackingPctPerMile: number;
  AcpTransverseCrackingPerMile: number;
}

export async function getPmisYearlyScores(
  resourceId: number | null,
  segmentIds: number[] = []
): Promise<PmisYearlyScoresRow[]> {

  const res = await authFetch(
    `${API_BASE}/db/pmis/scores_by_year?resource_id=${resourceId ?? ""}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        segmentIds
      }),
    }
  );

  return handleResponse<PmisYearlyScoresRow[]>(res);
}

/* ============================================================
   PMIS – Raw Table Rows (legacy CSV-style format)
============================================================ */

export interface PmisTableRow {
  EFF_YEAR: number;

  RESPONSIBLE_DISTRICT: string | null;
  COUNTY: string | null;

  TX_SIGNED_HIGHWAY_RDBD_ID: string;

  TX_BEG_REF_MARKER_NBR: string;
  TX_BEG_REF_MRKR_DISP: number;

  TX_END_REF_MARKER_NBR: string;
  TX_END_REF_MARKER_DISP: number;

  TX_LENGTH: number;

  TX_CONDITION_SCORE: number | null;
  TX_DISTRESS_SCORE: number | null;
  TX_RIDE_SCORE: number | null;

  TX_AADT_CURRENT: number | null;
  TX_MAINTENANCE_COST_AMT: number | null;

  DETAILED_PAV_TYPE: string | null;
}
/* ============================================================
   PMIS – Table Format (Backend formatted)
============================================================ */

export async function getPmisTableByYear(
  resourceId: number | null,
  year?: number | null
): Promise<PmisTableRow[]> {

  const params = new URLSearchParams({
    resource_id: String(resourceId),
  });

  if (year !== undefined && year !== null) {
    params.append("year", String(year));
  }

  const res = await authFetch(
    `${API_BASE}/db/pmis/pmis_by_year_table?${params.toString()}`
  );

  return handleResponse<PmisTableRow[]>(res);
}