import { API_BASE, handleResponse, authFetch } from "@/lib/api";
import { LookupItem } from "@/lib/api/types";



export async function getLookupList(tableName: string): Promise<LookupItem[]> {
  const res = await authFetch(`${API_BASE}/sql/lookup/${encodeURIComponent(tableName)}`);
  return handleResponse(res);
}

