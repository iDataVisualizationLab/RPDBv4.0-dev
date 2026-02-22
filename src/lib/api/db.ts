import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";
/**
 * Common types
 */
export interface District {
  DistrictId: number;
  DistrictName: string;
}

export interface County {
  CountyId: number;
  CountyName: string;
  DistrictName?: string;
}

export interface Highway {
  intId: number;
  strName: number;
  HighwayId: number;
  HighwayName: string;
  CountyName?: string;
}

export interface LookupItem {
  intId: number;
  strName: string;
  strRemark?: string;
  blnIsActive: boolean;
  dtmCreatedAt: string;
  dtmUpdatedAt?: string;
  strUpdatedBy?: string;
}


/**
 * Fetch list of all districts
 */
export async function listDistricts(): Promise<District[]> {
  const res = await fetch(`${API_BASE}/sql/districts`);
  return handleResponse(res);
}

/**
 * Fetch list of all counties
 */
export async function listCounties(): Promise<County[]> {
  const res = await fetch(`${API_BASE}/sql/counties`);
  return handleResponse(res);
}

/**
 * Fetch highways for a specific county
 */
export async function getHighwaysByCounty(county: string): Promise<Highway[]> {
  const res = await fetch(`${API_BASE}/sql/highways/by-county/${encodeURIComponent(county)}`);
  return handleResponse(res);
}

/**
 * Fetch district for a specific county
 */
export async function getDistrictByCounty(county: string): Promise<District> {
  const res = await fetch(`${API_BASE}/sql/district/by-county/${encodeURIComponent(county)}`);
  return handleResponse(res);
}

/**
 * Fetch counties by a given highway name
 */
export async function getCountiesByHighway(highway: string): Promise<County[]> {
  const res = await fetch(`${API_BASE}/sql/counties/by-highway/${encodeURIComponent(highway)}`);
  return handleResponse(res);
}

/**
 * Fetch counties by a given district name
 */
export async function getCountiesByDistrict(district: string): Promise<County[]> {
  const res = await fetch(`${API_BASE}/sql/counties/by-district/${encodeURIComponent(district)}`);
  return handleResponse(res);
}

/**
 * Search highways by keyword
 */
export async function searchHighways(keyword: string): Promise<Highway[]> {
  const res = await fetch(`${API_BASE}/sql/highways/search/${encodeURIComponent(keyword)}`);
  return handleResponse(res);
}



// /**
//  * Fetch section data by section type (numeric ID or text name).
//  */
// export async function getSectionDataById(search: string | number): Promise<SectionData[]> {
//   const res = await fetch(
//     `${API_BASE}/sql/section/${encodeURIComponent(search)}`
//   );
//   return handleResponse(res);
// }



export async function getLookupList(tableName: string): Promise<LookupItem[]> {
  const res = await fetch(`${API_BASE}/sql/lookup/${encodeURIComponent(tableName)}`);
  return handleResponse(res);
}

