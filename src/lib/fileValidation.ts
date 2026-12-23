export const ACCEPTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AcceptedMimeType = (typeof ACCEPTED_MIME_TYPES)[number];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_DIMENSION_PX = 8192;
export const MAX_IMAGE_PIXELS = 40_000_000; // 40 MP cap to prevent memory spikes

export function getMultipleFilesError(fileCount: number): string {
  return `Please upload only one photo at a time (you dropped ${fileCount} files).`;
}

const EXTENSION_TO_MIME: Record<string, AcceptedMimeType> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export type FileValidationResult =
  | { valid: true; mimeType: AcceptedMimeType }
  | { valid: false; error: string };

export type DimensionValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export function validateImageDimensions(
  width: number,
  height: number,
): DimensionValidationResult {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return {
      valid: false,
      error: "The selected file has invalid dimensions and could not be decoded.",
    };
  }

  if (width > MAX_IMAGE_DIMENSION_PX || height > MAX_IMAGE_DIMENSION_PX) {
    return {
      valid: false,
      error: `Image dimensions (${width} × ${height} px) exceed the ${MAX_IMAGE_DIMENSION_PX} px maximum per side. Please resize the photo and try again.`,
    };
  }

  const totalPixels = width * height;
  if (totalPixels > MAX_IMAGE_PIXELS) {
    const megapixels = (totalPixels / 1_000_000).toFixed(1);
    const maxMegapixels = (MAX_IMAGE_PIXELS / 1_000_000).toFixed(0);
    return {
      valid: false,
      error: `Image resolution (${width} × ${height} px, ${megapixels} MP) exceeds the ${maxMegapixels} MP limit. Please choose a smaller photo.`,
    };
  }

  return { valid: true };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveMimeType(file: Pick<File, "type" | "name">): AcceptedMimeType | null {
  const normalizedType = file.type.trim().toLowerCase();
  if ((ACCEPTED_MIME_TYPES as readonly string[]).includes(normalizedType)) {
    return normalizedType as AcceptedMimeType;
  }

  // Some browsers/OS drag sources omit MIME type; fall back to extension only when type is empty.
  if (normalizedType === "") {
    const lowerName = file.name.toLowerCase();
    const dotIndex = lowerName.lastIndexOf(".");
    if (dotIndex !== -1) {
      const ext = lowerName.slice(dotIndex);
      if (ext in EXTENSION_TO_MIME) {
        return EXTENSION_TO_MIME[ext] ?? null;
      }
    }
  }

  return null;
}

export function validateImageFile(
  file: Pick<File, "type" | "size" | "name">,
): FileValidationResult {
  const resolvedMime = resolveMimeType(file);
  if (!resolvedMime) {
    const shownType = file.type || file.name.split(".").pop() || "unknown";
    return {
      valid: false,
      error: `Unsupported file format (${shownType}). Please upload a JPEG, PNG, or WebP image.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected file is empty (0 bytes). Please choose a valid image.",
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the 10 MB limit. Please choose a smaller image.`,
    };
  }

  return { valid: true, mimeType: resolvedMime };
}
