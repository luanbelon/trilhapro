import { PDFDocument } from "pdf-lib";

export type PdfChunk = {
  bytes: Uint8Array;
  startPage: number;
  endPage: number;
};

export async function splitPdfPreservingPages(bytes: Uint8Array, chunkSize: number): Promise<PdfChunk[]> {
  const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageCount = source.getPageCount();
  if (pageCount <= chunkSize) {
    return [{ bytes, startPage: 1, endPage: pageCount }];
  }

  const chunks: PdfChunk[] = [];
  for (let start = 0; start < pageCount; start += chunkSize) {
    const end = Math.min(start + chunkSize, pageCount);
    const chunkDoc = await PDFDocument.create();
    const pages = await chunkDoc.copyPages(
      source,
      Array.from({ length: end - start }, (_, index) => start + index),
    );
    for (const page of pages) chunkDoc.addPage(page);
    chunks.push({
      bytes: await chunkDoc.save(),
      startPage: start + 1,
      endPage: end,
    });
  }
  return chunks;
}

export function remapSourcePage(page: number | null, startPage: number, endPage: number): number | null {
  if (page === null) return null;
  if (page >= startPage && page <= endPage) return page;
  const chunkLength = endPage - startPage + 1;
  if (page >= 1 && page <= chunkLength) return startPage + page - 1;
  return page;
}
