import { fromBuffer } from "pdf2pic";
import gm from "gm";
import { writeFileSync, unlinkSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import type { SheetLayout } from "../layout/sheetSpec.js";
import { renderSheetPdf } from "./pdf.generator.js";

function combinePagesVertically(pages: Buffer[]): Promise<Buffer> {
  if (pages.length === 1) {
    return Promise.resolve(pages[0]);
  }

  const tmpFiles: string[] = [];

  try {
    for (let i = 0; i < pages.length; i++) {
      const tmpPath = path.join(tmpdir(), `sheet_page_${i}.png`);
      writeFileSync(tmpPath, pages[i]);
      tmpFiles.push(tmpPath);
    }

    return new Promise((resolve, reject) => {
      gm(tmpFiles[0])
        .append(tmpFiles.slice(1))
        .toBuffer("PNG", (err: Error | null, buffer: Buffer) => {
          tmpFiles.forEach((f) => {
            try { unlinkSync(f); } catch {}
          });
          if (err) reject(err);
          else resolve(buffer);
        });
    });
  } catch (error) {
    tmpFiles.forEach((f) => {
      try { unlinkSync(f); } catch {}
    });
    return Promise.reject(error);
  }
}

export async function renderSheetImage(
  layout: SheetLayout,
): Promise<Buffer> {
  const pdfBuffer = await renderSheetPdf(layout);

  const converter = fromBuffer(pdfBuffer, {
    format: "png",
    width: 1240,
    height: 1754,
    density: 300,
    savePath: "/tmp",
    saveFilename: "sheet",
  });

  const pages: Buffer[] = [];

  for (let p = 1; p <= layout.pagesCount; p++) {
    const result = await converter(p, { responseType: "buffer" });
    if (result.buffer) {
      pages.push(result.buffer);
    }
  }

  return combinePagesVertically(pages);
}
