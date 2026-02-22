// lib/api/planset.ts
import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";

/* ============================================================
   Types
============================================================ */

export type PlanSetCreatePayload = {
  strName: string;

  strUrlPath?: string | null;
  strFilePath?: string | null;
  strImgPath?: string | null;
  strContentHash?: string | null;

  strResearchProject?: string | null;
  strAuthors?: string | null;
  strOrganization?: string | null;

  datAssetDate?: string | null;                 // YYYY-MM-DD
  chrAssetDatePrecision: "Y" | "M" | "D";

  strDescription?: string | null;
  strRemark?: string | null;
};

export type PlanSetUpdatePayload = Partial<PlanSetCreatePayload>;

/* ============================================================
   PlanSet (Asset type = PLANSET)
============================================================ */

/**
 * Create PlanSet by creating an Asset with strAssetTypeCode = "PLANSET"
 * and linking it to a resource (resource_id).
 *
 * Backend should call dbo.AddAsset internally.
 *
 * Returns created assetId.
 */
export async function createPlanSet(
  resourceId: number,
  payload: PlanSetCreatePayload
): Promise<number> {
  const res = await authFetch(`${API_BASE}/db/assets?resource_id=${resourceId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      strAssetTypeCode: "PLANSET",
    }),
  });

  const data = await handleResponse<{ intAssetId: number }>(res);
  return data.intAssetId;
}

/**
 * Update PlanSet (partial update) by updating the Asset.
 * Backend should call dbo.UpdateAsset internally.
 */
export async function updatePlanSet(
  assetId: number,
  resourceId: number,
  payload: PlanSetUpdatePayload
): Promise<void> {
  const res = await authFetch(`${API_BASE}/db/assets/${assetId}?resource_id=${resourceId}`, {
    method: "PUT", // use PATCH if your backend supports it; PUT matches your Section example
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  await handleResponse(res);
}

/**
 * Link PlanSet(asset) to CSJ.
 * Backend should call dbo.AddAssetCSJ.
 */
export async function addPlanSetCSJ(
  assetId: number,
  resourceId: number,
   csjId: number): Promise<void> {
  const res = await authFetch(`${API_BASE}/db/asset-csj?resource_id=${resourceId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intAssetId: assetId,
      intCSJId: csjId,
    }),
  });

  await handleResponse(res);
}

/**
 * Unlink (soft delete) PlanSet(asset) from CSJ.
 * Backend should call dbo.DeleteAssetCSJ.
 */
export async function deletePlanSetCSJ(
  assetId: number,
  resourceId: number,
  csjId: number
): Promise<void> {
  const res = await authFetch(`${API_BASE}/db/asset-csj?resource_id=${resourceId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intAssetId: assetId,
      intCSJId: csjId,
    }),
  });

  await handleResponse(res);
}


/**
 * Link PlanSet(asset) to SectionData.
 * Backend should call dbo.AddSectionDataAsset.
 */
export async function linkPlanSetToSectionData(
  assetId: number,
  resourceId: number,
  sectionDataId: number
): Promise<void> {
  const res = await authFetch(`${API_BASE}/db/section-data-asset?resource_id=${resourceId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intAssetId: assetId,
      intSectionDataId: sectionDataId,
    }),
  });

  await handleResponse(res);
}

/**
 * Unlink (soft delete) PlanSet(asset) from SectionData.
 * Backend should call dbo.DeleteSectionDataAsset.
 */
export async function unlinkPlanSetFromSectionData(
  assetId: number,
  resourceId: number,
  sectionDataId: number
): Promise<void> {
  const res = await authFetch(`${API_BASE}/db/section-data-asset?resource_id=${resourceId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intAssetId: assetId,
      intSectionDataId: sectionDataId,
    }),
  });

  await handleResponse(res);
}
