import { authFetch } from "./auth";
import { API_BASE, handleResponse } from "./index";

/* ============================================================
   LTE TYPES
============================================================ */

export interface LTESurvey {
  intId?: number;

  intYear: number;
  strSeason?: string | null;
  datMeasuredAt?: string | null;

  // LTE values
  values: {
    S?: number | null;
    M?: number | null;
    L?: number | null;
  };

  strRemark?: string | null;
}

export type LTESaveError = {
  action: 'add' | 'update' | 'delete';
  year?: number;
  season?: string;
  id?: number;
  message: string;
};

/* ============================================================
   LTE – READ
============================================================ */

export async function getLTESurveysBySectionDataId(
  sectionDataId: number | null,
  resourceId: number | null,
): Promise<LTESurvey[]> {
  const res = await authFetch(
    `${API_BASE}/db/sections/${sectionDataId}/lte?resource_id=${resourceId}`
  );

  const rows = await handleResponse(res);

  return rows.map((r: any) => ({
    intId: r.intLTESurveyId ?? r.intId, // defensive
    intYear: r.intYear,
    strSeason: r.strSeason ?? null,
    datMeasuredAt: r.datMeasuredAt ?? null,
    values: {
      S: r.fltSmall ?? null,
      M: r.fltMedium ?? null,
      L: r.fltLarge ?? null,
    },
    strRemark: r.strRemark ?? null,
  }));
}

/* ============================================================
   LTE – ADD / UPDATE
============================================================ */

export async function saveLTESurvey(params: {
  sectionDataId: number;
  resourceId: number;

  lteId?: number; // undefined → create, defined → update

  intYear: number;
  strSeason?: string | null;
  datMeasuredAt?: string | null;

  values: {
    S?: number | null;
    M?: number | null;
    L?: number | null;
  };

  strRemark?: string | null;
}): Promise<void> {
  const isUpdate = !!params.lteId;

  const url = isUpdate
    ? `${API_BASE}/db/lte/${params.lteId}?resource_id=${params.resourceId}`
    : `${API_BASE}/db/sections/${params.sectionDataId}/lte?resource_id=${params.resourceId}`;

  const res = await authFetch(url, {
    method: isUpdate ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      intYear: params.intYear,
      strSeason: params.strSeason ?? null,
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
   LTE – DELETE
============================================================ */

export async function deleteLTESurvey(params: {
  lteId: number;
  resourceId: number;
}): Promise<void> {
  const res = await authFetch(
    `${API_BASE}/db/lte/${params.lteId}?resource_id=${params.resourceId}`,
    {
      method: "DELETE",
    }
  );

  await handleResponse(res);
}
