import { pdfToPng } from "pdf-to-png-converter";
import { Jimp } from "jimp";
import type { SheetLayout } from "../layout/sheetSpec.js";
import { renderSheetPdf } from "./pdf.generator.js";

export async function renderSheetImage(
  layout: SheetLayout,
): Promise<Buffer> {
  const pdfBuffer = await renderSheetPdf(layout);

  const pages = await pdfToPng(pdfBuffer, {
    viewportScale: 2.0,
    returnPageContent: true,
    disableFontFace: true,
  });

  if (pages.length === 0) {
    throw new Error("pdf-to-png-converter não gerou nenhuma imagem");
  }

  if (pages.length === 1 && pages[0].content) {
    return pages[0].content;
  }

  const images = await Promise.all(
    pages
      .filter((p) => p.content)
      .map((p) => Jimp.read(p.content!)),
  );

  const maxWidth = Math.max(...images.map((img) => img.width));
  const totalHeight = images.reduce((sum, img) => sum + img.height, 0);

  const combined = new Jimp({
    width: maxWidth,
    height: totalHeight,
    color: 0xffffffff,
  });

  let yOffset = 0;
  for (const img of images) {
    combined.composite(img, 0, yOffset);
    yOffset += img.height;
  }

  return combined.getBuffer("image/png");
}
