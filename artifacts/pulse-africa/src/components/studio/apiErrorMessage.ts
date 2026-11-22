export function apiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error !== "object" || error === null || !("data" in error)) return fallback;
  const data = (error as { data?: unknown }).data;
  if (typeof data !== "object" || data === null || !("error" in data)) return fallback;
  const message = (data as { error?: unknown }).error;
  return typeof message === "string" && message.trim() ? message : fallback;
}
