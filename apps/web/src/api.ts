
export function apiUrl(path: string): string {
  const pathStr = path.startsWith("/") ? path : `/${path}`;
  const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

  if (!baseUrl || import.meta.env.DEV) {
    return pathStr;
  }

  return `${baseUrl}${pathStr}`;
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function hasAccessToken(): boolean {
  return accessToken !== null;
}

async function refreshAccessToken(): Promise<string | null> {
  const response = await fetch(apiUrl("/api/auth/refresh"), {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) {
    setAccessToken(null);
    return null;
  }
  const data = (await response.json()) as { accessToken?: string };
  setAccessToken(data.accessToken ?? null);
  return accessToken;
}

export async function authenticatedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let response = await fetch(apiUrl(path), { ...init, headers, credentials: "include" });
  if (response.status === 401 && !path.endsWith("/auth/refresh")) {
    const token = await refreshAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
      response = await fetch(apiUrl(path), { ...init, headers, credentials: "include" });
    }
  }
  return response;
}

export async function login(email: string, password: string): Promise<void> {
  const response = await fetch(apiUrl("/api/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
  const data = (await response.json()) as { accessToken?: string; message?: string };
  if (!response.ok || !data.accessToken) throw new Error(data.message ?? "Login failed.");
  setAccessToken(data.accessToken);
}

export async function register(name: string, email: string, password: string): Promise<void> {
  const response = await fetch(apiUrl("/api/auth/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name, email, password }),
  });
  const data = (await response.json()) as { accessToken?: string; message?: string };
  if (!response.ok || !data.accessToken) throw new Error(data.message ?? "Registration failed.");
  setAccessToken(data.accessToken);
}

export async function logout(): Promise<void> {
  await authenticatedFetch("/api/auth/logout", { method: "POST" });
  setAccessToken(null);
}

export async function bootstrapAuth(): Promise<boolean> {
  return (await refreshAccessToken()) !== null;
}
