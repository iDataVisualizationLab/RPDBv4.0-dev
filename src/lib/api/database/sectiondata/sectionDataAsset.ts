import { API_BASE, handleResponse, authFetch } from "@/lib/api";
import { CSJ } from "@/lib/api";

/* ============================================================
   TYPES
============================================================ */

export interface SectionDataAsset {
  intId?: number | null;
  strAssetTypeCode: string;
  strName: string;
  strUrlPath?: string | null;
  strFilePath?: string | null;
  strRemark?: string | null;
  blnIsActive?: boolean;
  CSJs?: CSJ[];
}
// export type PlanSetWithCSJs = SectionDataAsset & {
//   CSJs?: CSJ[];
// };
/* ============================================================
   READ – Assets by SectionData
============================================================ */

/**
 * Get assets linked to a SectionData.
 * Use strAssetTypeCode = "PLANSET" to get PlanSets.
 */
export async function getAssetsBySectionDataId(
  sectionDataId: number,
  resourceId: number,
  strAssetTypeCode: string | null = null,
  includeInactive: boolean = false
): Promise<SectionDataAsset[]> {

  const q = new URLSearchParams();
  q.append("resource_id", String(resourceId));
  q.append("include_inactive", String(includeInactive));

  if (strAssetTypeCode) {
    q.append("asset_type_code", strAssetTypeCode);
  }

  const res = await authFetch(
    `${API_BASE}/db/section-data/${sectionDataId}/assets?${q.toString()}`
  );

  return handleResponse(res);
}

/**
 * Link asset (PLANSET) to SectionData.
 * Backend: dbo.AddSectionDataAsset
 */
export async function addSectionDataAsset(
  assetId: number,
  sectionDataId: number,
  resourceId: number
): Promise<void> {

  const res = await authFetch(
    `${API_BASE}/db/section-data-asset?resource_id=${resourceId}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intAssetId: assetId,
        intSectionDataId: sectionDataId,
      }),
    }
  );

  await handleResponse(res);
}

/**
 * Unlink asset (PLANSET) from SectionData (soft delete).
 * Backend: dbo.DeleteSectionDataAsset
 */
export async function deleteSectionDataAsset(
  assetId: number | null | undefined,
  sectionDataId: number,
  resourceId: number
): Promise<void> {

  const res = await authFetch(
    `${API_BASE}/db/section-data-asset?resource_id=${resourceId}`,
    {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intAssetId: assetId,
        intSectionDataId: sectionDataId,
      }),
    }
  );

  await handleResponse(res);
}

/**
 * Reactivate asset ↔ SectionData link.
 * Backend: dbo.ReactivateSectionDataAsset
 */
export async function reactivateSectionDataAsset(
  assetId: number,
  sectionDataId: number,
  resourceId: number
): Promise<void> {

  const res = await authFetch(
    `${API_BASE}/db/section-data-asset/reactivate?resource_id=${resourceId}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        intAssetId: assetId,
        intSectionDataId: sectionDataId,
      }),
    }
  );

  await handleResponse(res);
}
