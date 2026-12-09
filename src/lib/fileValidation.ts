export const ACCEPTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AcceptedMimeType = (typeof ACCEPTED_MIME_TYPES)[number];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const EXTENSION_TO_MIME: Record<string, AcceptedMimeType> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export type FileValidationResult =
  | { valid: true; mimeType: AcceptedMimeType }
  | { valid: false; error: string };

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
