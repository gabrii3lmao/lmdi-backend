import { fromBuffer } from "pdf2pic";
import gm from "gm";
import { readFileSync, unlinkSync, mkdirSync, existsSync } from "fs";
import path from "path";
import { tmpdir } from "os";
import type { SheetLayout } from "../layout/sheetSpec.js";
import { renderSheetPdf } from "./pdf.generator.js";

const TMP_DIR = path.join(tmpdir(), "sheet-images");

function ensureTmpDir(): void {
  if (!existsSync(TMP_DIR)) {
    mkdirSync(TMP_DIR, { recursive: true });
  }
}

function cleanupFiles(files: string[]): void {
  for (const f of files) {
    try { unlinkSync(f); } catch {}
  }
}

function combinePages(filePaths: string[]): Promise<Buffer> {
  if (filePaths.length === 1) {
    return Promise.resolve(readFileSync(filePaths[0]));
  }

  return new Promise((resolve, reject) => {
    gm(filePaths[0])
      .append(filePaths.slice(1))
      .toBuffer("PNG", (err: Error | null, buffer: Buffer) => {
        if (err) reject(err);
        else resolve(buffer);
      });
  });
}

export async function renderSheetImage(
  layout: SheetLayout,
): Promise<Buffer> {
  ensureTmpDir();

  const pdfBuffer = await renderSheetPdf(layout);

  const converter = fromBuffer(pdfBuffer, {
    format: "png",
    width: 1240,
    height: 1754,
    density: 300,
    savePath: TMP_DIR,
    saveFilename: `sheet-${Date.now()}`,
  });

  const tmpFiles: string[] = [];

  try {
    for (let p = 1; p <= layout.pagesCount; p++) {
      const result = await converter(p);
      if (result.path) {
        tmpFiles.push(result.path);
      }
    }

    if (tmpFiles.length === 0) {
      throw new Error("pdf2pic não gerou nenhuma imagem");
    }

    return await combinePages(tmpFiles);
  } finally {
    cleanupFiles(tmpFiles);
  }
}
