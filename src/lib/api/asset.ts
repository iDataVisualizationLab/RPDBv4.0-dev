import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";


export async function getAssetByResource(
  resourceId: number,
  strAssetTypeCode: string | null = 'REPORT',
  onlyActive: boolean = true
): Promise<any[]> {
  const params = new URLSearchParams();

  if (strAssetTypeCode) {  // Update: passing strAssetTypeCode instead of relationType
    params.append("asset_type_code", strAssetTypeCode);  // Updated query key
  }

  params.append("only_active", String(onlyActive));

  const url = `${API_BASE}/db/assets/by-resource/${encodeURIComponent(resourceId)}?${params.toString()}`;

  const res = await authFetch(url);
  return handleResponse(res);
}

export async function getAssets(
  resourceId: number,
  strAssetTypeCode: string | null = null,
  onlyActive: boolean = true
): Promise<any[]> {

  const params = new URLSearchParams();

  if (strAssetTypeCode) {
    params.append("asset_type_code", strAssetTypeCode);
  }

  params.append("only_active", String(onlyActive));

  const url =
    `${API_BASE}/db/assets/${encodeURIComponent(resourceId)}?${params.toString()}`;

  const res = await authFetch(url);
  return handleResponse(res);
}

/* ============================================================
   COMMON TYPES
============================================================ */

export interface Asset {
  intId: number;
  strAssetTypeCode: string;
  strName: string;
  strUrlPath?: string;
  strFilePath?: string;
  strImgPath?: string;
  strContentHash?: string;
  strResearchProject?: string;
  strAuthors?: string;
  strOrganization?: string;
  datAssetDate?: string;
  chrAssetDatePrecision?: "Y" | "M" | "D";
}

/* ============================================================
   REPORT / ASSET
============================================================ */

/**
 * Upload PDF or URL → returns paths + SHA256 hash
 */
export async function uploadReport(
  file: File | null,
  link: string | null,
  basePath: string = 'reports',
  resourceId: number,
): Promise<{
  pdfPath: string | null;
  imagePath: string | null;
  contentHash: string | null;
}> {
  const form = new FormData();

  if (file) form.append("file", file);
  if (link) form.append("link", link);
  form.append("basePath", basePath);

  const res = await authFetch(`${API_BASE}/db/upload-report?resource_id=${encodeURIComponent(resourceId)}`, {
    method: "POST",
    body: form,
  });
  const data = await handleResponse(res);
  return data;
}

export async function uploadPlanset(
  file: File | null, basePath: string = 'plan_sets', resourceId: number,

): Promise<{
  zipPath: string | null;
  originalFilename: string | null;
  contentHash: string | null;
  fileSize: number | null;
}> {
  const form = new FormData();

  if (file) form.append("file", file);
  form.append("basePath", basePath);

  const res = await authFetch(`${API_BASE}/db/upload-planset?resource_id=${encodeURIComponent(resourceId)}`, {
    method: "POST",
    body: form,
  });
  const data = await handleResponse(res);
  return data;
}


/**
 * Create or reuse asset (dbo.AddAsset)
 */
export async function addAsset(
  resourceId: number,
  params: {
    resourceId: number,
    strAssetTypeCode: string;
    strName: string;
    strUrlPath: string | null;
    strFilePath: string | null;
    strImgPath?: string | null;
    strContentHash?: string | null;

    strResearchProject: string | null;
    strAuthors: string | null;
    strOrganization: string | null;

    datAssetDate: string | null;
    chrAssetDatePrecision: "Y" | "M" | "D" | null;

    strDescription?: string | null;
    strRemark?: string | null;

    csjs?: number[] | null;   // <-- NEW (CSJ IDs)
  }
): Promise<number> {

  const payload = {
    ...params,

    // IMPORTANT:
    // - undefined → not sent → CSJs untouched
    // - [] → replace with empty → deactivate all CSJs
    jsonCSJs:
      params.csjs === undefined || params.csjs === null
        ? null
        : JSON.stringify(
          params.csjs.map((id) => ({ intCSJId: id }))
        ),
  };

  const res = await authFetch(
    `${API_BASE}/db/assets?resource_id=${encodeURIComponent(resourceId)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  const data = await handleResponse(res);
  return data.intAssetId;
}

/**
 * Update asset (dbo.UpdateAsset)
 */
/**
 * Update asset (dbo.UpdateAsset)
 */
export async function updateAsset(
  resourceId: number,
  params: {
    intId: number;

    strName: string;
    strUrlPath: string | null;
    strFilePath: string | null;
    strImgPath?: string | null;
    strContentHash?: string | null;

    strResearchProject: string | null;
    strAuthors: string | null;
    strOrganization: string | null;

    datAssetDate: string | null;
    chrAssetDatePrecision: "Y" | "M" | "D" | null;

    strDescription?: string | null;
    strRemark?: string | null;

    csjs?: number[] | null;
  }
): Promise<void> {

  const payload = {
    ...params,

    // IMPORTANT: CSJ replace semantics
    jsonCSJs:
      params.csjs === undefined || params.csjs === null
        ? null
        : JSON.stringify(
            params.csjs.map((id) => ({ intCSJId: id }))
          ),
  };

  const res = await authFetch(
    `${API_BASE}/db/assets?resource_id=${encodeURIComponent(resourceId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  await handleResponse(res);
}


export async function deleteAsset(params: {
  assetId: number;
  resourceId: number;
}): Promise<{
  resourceAsset: any;
}> {
  const res = await authFetch(`${API_BASE}/db/assets?resource_id=${encodeURIComponent(params.resourceId)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      assetId: params.assetId,
      resourceId: params.resourceId,
    }),
  });

  return handleResponse(res);
}


export async function linkAssetToResource(params: {
  resourceId: number;
  assetId: number | null;
}): Promise<void> {

  const res = await authFetch(`${API_BASE}/db/assets/link?resource_id=${encodeURIComponent(params.resourceId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  await handleResponse(res);
}
