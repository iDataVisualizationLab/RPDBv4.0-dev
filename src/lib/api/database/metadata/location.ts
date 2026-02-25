import { API_BASE, handleResponse, authFetch } from "@/lib/api";
import { District, County, Highway } from "@/lib/api/types";



// /**
//  * Fetch list of all districts
//  */
// export async function listDistricts(): Promise<District[]> {
//   const res = await fetch(`${API_BASE}/sql/districts`);
//   return handleResponse(res);
// }

// /**
//  * Fetch list of all counties
//  */
// export async function listCounties(): Promise<County[]> {
//   const res = await fetch(`${API_BASE}/sql/counties`);
//   return handleResponse(res);
// }

// /**
//  * Fetch highways for a specific county
//  */
// export async function getHighwaysByCounty(county: string): Promise<Highway[]> {
//   const res = await fetch(`${API_BASE}/sql/highways/by-county/${encodeURIComponent(county)}`);
//   return handleResponse(res);
// }

// /**
//  * Fetch district for a specific county
//  */
// export async function getDistrictByCounty(county: string): Promise<District> {
//   const res = await fetch(`${API_BASE}/sql/district/by-county/${encodeURIComponent(county)}`);
//   return handleResponse(res);
// }

// /**
//  * Fetch counties by a given highway name
//  */
// export async function getCountiesByHighway(highway: string): Promise<County[]> {
//   const res = await fetch(`${API_BASE}/sql/counties/by-highway/${encodeURIComponent(highway)}`);
//   return handleResponse(res);
// }

// /**
//  * Fetch counties by a given district name
//  */
// export async function getCountiesByDistrict(district: string): Promise<County[]> {
//   const res = await fetch(`${API_BASE}/sql/counties/by-district/${encodeURIComponent(district)}`);
//   return handleResponse(res);
// }


/**
 * Search highways by keyword
 */
export async function searchHighways(keyword: string): Promise<Highway[]> {
  const res = await authFetch(`${API_BASE}/highways/search/${encodeURIComponent(keyword)}`);
  return handleResponse(res);
}
