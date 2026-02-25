import { API_BASE, handleResponse, authFetch } from "@/lib/api";

/**
 * Get section type hierarchy (nested tree)
 */
export async function getResourceHierarchy(): Promise<any[]> {
  const res = await authFetch(`${API_BASE}/db/section-types/hierarchy`);
  return handleResponse(res);
}

/**
 * Get selected resource + all its child resources
 */
export async function getResourceChildren(
  resourceId: number | null
): Promise<any[]> {
  const res = await authFetch(
    `${API_BASE}/db/resources/${resourceId}`
  );
  return handleResponse(res);
}