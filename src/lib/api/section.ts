import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";
import { SectionData, SectionDataSummary, SectionSavePayload, SectionDataDetail, Resource } from "./types/section";

/**
 * Fetch section data by section type (numeric ID or text name).
 */
export async function getSectionDataById(search: string | number): Promise<SectionData> {
  const res = await fetch(
    `${API_BASE}/db/sections/${encodeURIComponent(search)}`
  );
  return handleResponse(res);
}

/**
 * Fetch section data by section type (numeric ID or text name).
 */
export async function getSectionDataByResource(search: string | number): Promise<SectionDataSummary> {
  const res = await fetch(
    `${API_BASE}/db/geo_sections/by-section-type/${encodeURIComponent(search)}`
  );
  return handleResponse(res);
}


export async function createSection(
  payload: SectionSavePayload,
  resourceId: number
): Promise<void> {
  const res = await authFetch(`${API_BASE}/db/sections?resource_id=${resourceId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  await handleResponse(res);
}

export async function updateSection(
  sectionId: number,
  resourceId: number,
  payload: SectionSavePayload
): Promise<void> {
  const res = await authFetch(
    `${API_BASE}/db/sections/${sectionId}?resource_id=${resourceId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );
  await handleResponse(res);
}

export async function deleteSection(
  sectionId: number,
  resourceId: number
): Promise<void> {
  const res = await authFetch(
    `${API_BASE}/db/sections/${sectionId}?resource_id=${resourceId}`,
    { method: "DELETE" }
  );
  await handleResponse(res);
}
