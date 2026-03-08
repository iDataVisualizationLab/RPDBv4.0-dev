import { API_BASE, handleResponse, authFetch } from "@/lib/api";
import { LookupItem } from "@/lib/api/types";


/**
 * Fetch lookup values
 */
export async function getLookupList(tableName: string): Promise<any[]> {
  const res = await authFetch(`${API_BASE}/db/lookup/${tableName}`);
  return handleResponse(res);
}

/**
 * Create lookup value
 */
export async function createLookup(
  tableName: string,
  resourceId: number,
  data: {
    strName: string;
    strDescription?: string;
    intDistrictId?: number;
    strRemark?: string;
  }
) {

  const res = await authFetch(
    `${API_BASE}/db/lookup/${tableName}?resource_id=${resourceId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json", // Ensure Content-Type is set to JSON
      },
      body: JSON.stringify(data)
    }
  );

  return handleResponse(res);
}

/**
 * Update lookup value
 */
export async function updateLookup(
  tableName: string,
  resourceId: number,
  data: {
    intId: number;
    strName: string;
    strDescription?: string;
    intDistrictId?: number;
    strRemark?: string;
  }
) {
  const res = await authFetch(
    `${API_BASE}/db/lookup/${tableName}?resource_id=${resourceId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json", // Ensure Content-Type is set to JSON
      },
      body: JSON.stringify(data),
    }
  );

  return handleResponse(res);
}

/**
 * Delete lookup value
 */
export async function deleteLookup(
  tableName: string,
  id: number,
  resourceId: number
) {
  const res = await authFetch(
    `${API_BASE}/db/lookup/${tableName}/${id}?resource_id=${resourceId}`,
    {
      method: "DELETE",
    }
  );

  return handleResponse(res);
}