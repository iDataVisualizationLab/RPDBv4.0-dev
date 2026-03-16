// lib/api/auth.ts
import { API_BASE, handleResponse } from "@/lib/api";


export async function getAnonymousPermissions(): Promise<Record<string, number[]>> {
  const res = await fetch(`${API_BASE}/auth/permissions/anonymous`);
  return handleResponse(res);
}