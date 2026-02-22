import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";

/* ============================================================
   DEFLECTION TYPES
============================================================ */

export interface DeflectionSurvey {
  intId?: number;

  intYear: number;
  strSeason: string;
  datMeasuredAt?: string | null;

  // DMI values (0–1000 ft)
  values: Record<string, number | null>; // "0", "50", ..., "1000"

  strRemark?: string | null;
}


export type DeflectionSaveError = {
    action: 'add' | 'update' | 'delete';
    year?: number;
    season?: string;
    id?: number;
    message: string;
};
/* ============================================================
   DEFLECTION – READ
============================================================ */

export async function getDeflectionSurveysBySectionDataId(
  sectionDataId: number | null,
  resourceId: number | null,
): Promise<DeflectionSurvey[]> {
  const res = await authFetch(
    `${API_BASE}/db/sections/${sectionDataId}/deflection?resource_id=${resourceId}`
  );

  const rows = await handleResponse(res);
  
  return rows.map((r: any) => {
    const values: Record<string, number | null> = {};

    Object.keys(r).forEach(k => {
      if (k.startsWith("fltDmi") && k.endsWith("Value")) {
        const dmi = k
          .replace("fltDmi", "")
          .replace("Value", "");
        values[dmi] = r[k];
      }
    });

    return {
      intId: r.intId,
      intYear: r.intYear,
      strSeason: r.strSeason,
      datMeasuredAt: r.datMeasuredAt ?? null,
      values,
      strRemark: r.strRemark ?? null,
    };
  });
}

/* ============================================================
   DEFLECTION – ADD / UPDATE
============================================================ */

export async function saveDeflectionSurvey(params: {
  sectionDataId: number;
  resourceId: number;

  deflectionId?: number; // undefined → create, defined → update

  intYear: number;
  strSeason: string;
  datMeasuredAt?: string | null;

  values: Record<string, number | null>;
  strRemark?: string | null;
}): Promise<void> {
  const isUpdate = !!params.deflectionId;

  const url = isUpdate
    ? `${API_BASE}/db/deflection/${params.deflectionId}?resource_id=${params.resourceId}`
    : `${API_BASE}/db/sections/${params.sectionDataId}/deflection?resource_id=${params.resourceId}`;

  const res = await authFetch(url, {
    method: isUpdate ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intYear: params.intYear,
      strSeason: params.strSeason,
      values: {
        ...params.values,
        datMeasuredAt: params.datMeasuredAt ?? null,
      },
      strRemark: params.strRemark ?? null,
    }),
  });

  await handleResponse(res);
}

/* ============================================================
   DEFLECTION – DELETE
============================================================ */

export async function deleteDeflectionSurvey(params: {
  deflectionId: number;
  resourceId: number;
}): Promise<void> {
  const res = await authFetch(
    `${API_BASE}/db/deflection/${params.deflectionId}?resource_id=${params.resourceId}`,
    {
      method: "DELETE",
    }
  );

  await handleResponse(res);
}
