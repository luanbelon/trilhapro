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

export function pdfChunkPages(): number {
  const value = Number(process.env.PDF_CHUNK_PAGES || "8");
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 8;
}

export function defaultTimezone(): string {
  return process.env.DEFAULT_TIMEZONE?.trim() || "America/Sao_Paulo";
}

export function hasS3Credentials(): boolean {
  return Boolean(
    process.env.S3_BUCKET?.trim() &&
      process.env.S3_REGION?.trim() &&
      process.env.S3_ACCESS_KEY_ID?.trim() &&
      process.env.S3_SECRET_ACCESS_KEY?.trim(),
  );
}

export function hasBlobCredentials(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function requestedStorageDriver(): "local" | "s3" | "vercel-blob" {
  const driver = process.env.STORAGE_DRIVER?.trim();
  if (driver === "s3" || driver === "vercel-blob") return driver;
  return "local";
}

export function storageDriver(): "local" | "s3" | "vercel-blob" {
  const requested = requestedStorageDriver();
  if (requested === "s3" && hasS3Credentials()) return "s3";
  if (requested === "vercel-blob" && hasBlobCredentials()) return "vercel-blob";
  return "local";
}

export function authSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET precisa ter pelo menos 16 caracteres.");
  }
  return secret;
}
