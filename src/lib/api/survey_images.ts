import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";

/* ============================================================
   SURVEY IMAGE TYPES
============================================================ */

export interface SurveyImage {
  intId?: number;
  strName: string;
  strUrlPath: string;
  datDate: string;
  file?: File;
  previewUrl?: string;

  blnKeep: boolean;
}

export type SurveyImageSaveError = {
  action: 'add' | 'update' | 'delete';
  id?: number;
  message: string;
};
/*
  Payload rule:
  - intId + strName → DELETE
  - no intId        → ADD
*/
export type SurveyImageSyncItem = {
  intId?: number | null;
  strName: string;
  strUrlPath?: string;
  blnKeep: boolean;
  datDate?: string;
};
/* ============================================================
   SURVEY IMAGE – READ
============================================================ */

export async function getSurveyImagesBySectionDataId(
  sectionDataId: number | null,
  resourceId: number | null
): Promise<SurveyImage[]> {
  const res = await authFetch(
    `${API_BASE}/db/sections/${sectionDataId}/survey_images?resource_id=${resourceId}`
  );

  const rows = await handleResponse(res);

  return rows.map((r: any) => ({
    intId: r.intId,
    strName: r.strName,
    strUrlPath: r.strUrlPath,
    datDate: r.datDate,
    blnKeep: true,
  }));
}
/* ============================================================
   SURVEY IMAGE – SYNC (ADD / DELETE)
============================================================ */

export async function syncSurveyImages(params: {
  sectionDataId: number | null;
  resourceId: number | null | undefined;
  images: SurveyImage[];
}): Promise<void> {

  const payload: SurveyImageSyncItem[] = params.images.map(img => ({
    intId: img.intId ?? null,
    strName: img.strName,
    strUrlPath: img.strUrlPath,
    datDate: img.datDate,
    blnKeep: img.blnKeep,
  }));

  const res = await authFetch(
    `${API_BASE}/db/sections/${params.sectionDataId}/survey_images/sync?resource_id=${params.resourceId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  await handleResponse(res);
}
/* ============================================================
   SURVEY IMAGE – ADD / UPDATE
============================================================ */

export async function saveSurveyImage(params: {
  sectionDataId: number | null;
  resourceId: number | null | undefined;

  surveyImageId?: number; // undefined → create, defined → update

  strName: string;
  strUrlPath: string;
  datDate: string | null;
}): Promise<void> {
  const isUpdate = !!params.surveyImageId;

  const url = isUpdate
    ? `${API_BASE}/db/survey_images/${params.surveyImageId}?resource_id=${params.resourceId}`
    : `${API_BASE}/db/sections/${params.sectionDataId}/survey_images?resource_id=${params.resourceId}`;

  const res = await authFetch(url, {
    method: isUpdate ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      strName: params.strName,
      strUrlPath: params.strUrlPath,
      datDate: params.datDate ?? null,
    }),
  });

  await handleResponse(res);
}

/* ============================================================
   SURVEY IMAGE – DELETE
============================================================ */

export async function deleteSurveyImage(params: {
  surveyImageId: number | null;
  resourceId: number | null | undefined;
}): Promise<void> {
  const res = await authFetch(
    `${API_BASE}/db/survey_images/${params.surveyImageId}?resource_id=${params.resourceId}`,
    {
      method: "DELETE",
    }
  );

  await handleResponse(res);
}
