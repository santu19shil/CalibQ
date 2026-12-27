
export function apiUrl(path: string): string {
  const pathStr = path.startsWith("/") ? path : `/${path}`;
  const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

  if (!baseUrl || import.meta.env.DEV) {
    return pathStr;
  }

  return `${baseUrl}${pathStr}`;
}
