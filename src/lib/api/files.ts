import { API_BASE, handleResponse } from "./index";
import { authFetch } from "./auth";


export async function fetchProxy<T = any>(
  path: string,
  resourceId: number | null
): Promise<T> {
  const res = await authFetch(
    `${API_BASE}/proxy?path=${encodeURIComponent(path)}&resource_id=${resourceId}`,
    { next: { revalidate: 60 } }
  );
  return handleResponse(res);
}

export async function downloadProxy<T = any>(
  path: string,
  resourceId: number | null
): Promise<T> {
  const res = await authFetch(
    `${API_BASE}/proxy/download?path=${encodeURIComponent(path)}&resource_id=${resourceId}`,
    { next: { revalidate: 60 } }
  );
  return handleResponse(res);
}


export async function uploadProxy(
  path: string,
  file: File,
  resourceId: number | null): Promise<void> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("path", path);

  const res = await authFetch(`${API_BASE}/proxy?resource_id=${resourceId}`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(res);
}

export async function updateProxy(
  path: string, 
  payload: unknown,
  resourceId: number | null): Promise<void> {
  const url = `${API_BASE}/proxy?path=${encodeURIComponent(path)}&resource_id=${resourceId}`;
  const res = await authFetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}


export async function deleteFromBackend(
  path: string,
  resourceId: number | null
): Promise<void> {
  const url = `${API_BASE}/proxy?path=${encodeURIComponent(path)}&resource_id=${resourceId}`;
  const res = await authFetch(url, { method: 'DELETE' });
  return handleResponse(res);
}