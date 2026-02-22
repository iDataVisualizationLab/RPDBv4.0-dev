// API Configuration for mobile app

export const API_BASE = 'https://txrpdb-backend-file-based.azurewebsites.net';

export type LoginResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  email: string;
  username: string;
  role: string;
};

export async function handleResponse<T = any>(res: Response): Promise<T> {
  const json = await res.json();

  if (!res.ok) {
    const error = new Error(json?.detail || 'Request failed');
    (error as any).detail = json?.detail || json;
    throw error;
  }

  return json.data || json;
}

export async function loginUser(
  username: string,
  password: string
): Promise<LoginResponse> {
  // Build form data string manually for React Native compatibility
  const body = `username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`;

  const res = await fetch(`${API_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  return handleResponse(res);
}

export async function resendActivationEmail(
  identifier: string,
  frontendBaseUrl: string
): Promise<{ msg: string }> {
  const res = await fetch(`${API_BASE}/resend-activation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, frontend_base_url: frontendBaseUrl }),
  });

  return handleResponse(res);
}

export async function fetchMe(token: string): Promise<any> {
  const res = await fetch(`${API_BASE}/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  return handleResponse(res);
}
