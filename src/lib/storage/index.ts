import { createHash, randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { get, put } from "@vercel/blob";
import { hasBlobCredentials, hasS3Credentials, storageDriver } from "@/lib/env";

export type StorageDriver = "local" | "s3" | "vercel-blob";

export type StoredObject = {
  key: string;
  driver: StorageDriver;
};

function localDir(): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "uploads");
}

function objectKey(userId: string, originalName: string): string {
  return `${userId}/${randomUUID()}-${originalName.replace(/[^\w.\-]+/g, "_")}`;
}

function s3Client(): S3Client {
  return new S3Client({
    region: process.env.S3_REGION,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    },
  });
}

async function streamToBuffer(stream: ReadableStream<Uint8Array> | NodeJS.ReadableStream): Promise<Buffer> {
  if ("getReader" in stream) {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
    return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  }
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function savePrivatePdf(userId: string, bytes: Uint8Array, originalName: string): Promise<StoredObject> {
  const driver = storageDriver();
  const key = objectKey(userId, originalName);

  if (driver === "s3") {
    if (!hasS3Credentials()) {
      throw new Error("As credenciais do S3 não estão configuradas.");
    }
    await s3Client().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: Buffer.from(bytes),
        ContentType: "application/pdf",
        ServerSideEncryption: "AES256",
      }),
    );
    return { key, driver };
  }

  if (driver === "vercel-blob") {
    if (!hasBlobCredentials()) {
      throw new Error("BLOB_READ_WRITE_TOKEN não está configurado.");
    }
    const stored = await put(key, Buffer.from(bytes), {
      access: "private",
      contentType: "application/pdf",
      addRandomSuffix: false,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return { key: stored.pathname || key, driver };
  }

  const full = path.join(localDir(), key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
  return { key, driver: "local" };
}

export async function readPrivatePdf(key: string, driver: string = "local"): Promise<Buffer> {
  if (driver === "s3") {
    if (!hasS3Credentials()) {
      throw new Error("As credenciais do S3 não estão configuradas.");
    }
    const result = await s3Client().send(
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
      }),
    );
    if (!result.Body) throw new Error("O arquivo não foi encontrado no armazenamento S3.");
    return streamToBuffer(result.Body as ReadableStream<Uint8Array>);
  }

  if (driver === "vercel-blob") {
    if (!hasBlobCredentials()) {
      throw new Error("BLOB_READ_WRITE_TOKEN não está configurado.");
    }
    const result = await get(key, {
      access: "private",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    if (!result?.stream) throw new Error("O arquivo não foi encontrado no Vercel Blob.");
    return streamToBuffer(result.stream);
  }

  return readFile(path.join(/* turbopackIgnore: true */ localDir(), key));
}
