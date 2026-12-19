import { createHash, randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { storageDriver } from "@/lib/env";

export type StoredObject = {
  key: string;
  driver: string;
};

function localDir(): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "uploads");
}

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function savePrivatePdf(userId: string, bytes: Uint8Array, originalName: string): Promise<StoredObject> {
  const driver = storageDriver();
  if (driver !== "local") {
    throw new Error(
      "O armazenamento remoto ainda não está configurado neste ambiente. Use STORAGE_DRIVER=local ou configure as credenciais.",
    );
  }
  const key = `${userId}/${randomUUID()}-${originalName.replace(/[^\w.\-]+/g, "_")}`;
  const full = path.join(localDir(), key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
  return { key, driver: "local" };
}

export async function readPrivatePdf(key: string): Promise<Buffer> {
  const driver = storageDriver();
  if (driver !== "local") {
    throw new Error("Leitura remota do edital não está configurada.");
  }
  return readFile(path.join(/* turbopackIgnore: true */ localDir(), key));
}
