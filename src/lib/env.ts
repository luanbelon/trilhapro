export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function isDemoMode(): boolean {
  if (isProduction()) return false;
  return process.env.DEMO_MODE !== "false";
}

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
}

export function noticeMaxBytes(): number {
  const mb = Number(process.env.NOTICE_MAX_MB || "20");
  const safe = Number.isFinite(mb) && mb > 0 ? mb : 20;
  return Math.round(safe * 1024 * 1024);
}

export function defaultTimezone(): string {
  return process.env.DEFAULT_TIMEZONE?.trim() || "America/Sao_Paulo";
}

export function storageDriver(): "local" | "s3" | "vercel-blob" {
  const driver = process.env.STORAGE_DRIVER?.trim();
  if (driver === "s3" || driver === "vercel-blob") return driver;
  return "local";
}

export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET precisa ter pelo menos 16 caracteres.");
  }
  return secret;
}
