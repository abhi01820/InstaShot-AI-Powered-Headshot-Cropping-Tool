import type { CropRect, ExportFormat } from "@/types/crop";
import { clamp } from "@/lib/cropMath";

export interface ExportCropOptions {
  objectUrl: string;
  crop: CropRect;
  format: ExportFormat;
  fileName: string;
  jpegQuality?: number;
}

export interface ExportCropResult {
  width: number;
  height: number;
  byteSize: number;
  outputFileName: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Failed to read source image for export."));
    img.src = src;
  });
}

function buildOutputFileName(originalName: string, format: ExportFormat): string {
  const base = originalName.replace(/\.[^/.]+$/, "").trim() || "headshot";
  const ext = format === "image/png" ? "png" : "jpg";
  return `${base}-headshot.${ext}`;
}

export async function exportCroppedImage({
  objectUrl,
  crop,
  format,
  fileName,
  jpegQuality = 0.92,
}: ExportCropOptions): Promise<ExportCropResult> {
  const img = await loadImageElement(objectUrl);

  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    throw new Error("Source image has invalid dimensions.");
  }

  const sx = clamp(Math.round(crop.x), 0, img.naturalWidth - 1);
  const sy = clamp(Math.round(crop.y), 0, img.naturalHeight - 1);
  const sw = clamp(Math.round(crop.width), 1, img.naturalWidth - sx);
  const sh = clamp(Math.round(crop.height), 1, img.naturalHeight - sy);

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(
      "Could not initialize HTML Canvas 2D context for image export.",
    );
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // JPEG has no alpha channel; fill white so transparent PNG/WebP crops don't turn black.
  if (format === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sw, sh);
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const quality = format === "image/jpeg" ? jpegQuality : undefined;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error("Canvas failed to encode the cropped image."));
        }
      },
      format,
      quality,
    );
  });

  const outputFileName = buildOutputFileName(fileName, format);
  const downloadUrl = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = outputFileName;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    // Allow browser download manager to start reading the blob before revoking.
    window.setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
    }, 1000);
  }

  return {
    width: sw,
    height: sh,
    byteSize: blob.size,
    outputFileName,
  };
}
