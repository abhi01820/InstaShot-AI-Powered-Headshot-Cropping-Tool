import { describe, expect, it } from "vitest";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_IMAGE_DIMENSION_PX,
  formatFileSize,
  getMultipleFilesError,
  validateImageDimensions,
  validateImageFile,
} from "@/lib/fileValidation";

describe("validateImageFile", () => {
  it("accepts JPEG, PNG, and WebP within 10 MB", () => {
    expect(
      validateImageFile({
        name: "portrait.jpg",
        type: "image/jpeg",
        size: 1024 * 500,
      }),
    ).toEqual({ valid: true, mimeType: "image/jpeg" });

    expect(
      validateImageFile({
        name: "portrait.png",
        type: "image/png",
        size: MAX_FILE_SIZE_BYTES,
      }),
    ).toEqual({ valid: true, mimeType: "image/png" });

    expect(
      validateImageFile({
        name: "portrait.webp",
        type: "image/webp",
        size: 2048,
      }),
    ).toEqual({ valid: true, mimeType: "image/webp" });
  });

  it("rejects unsupported MIME types with a clear error", () => {
    const res = validateImageFile({
      name: "animation.gif",
      type: "image/gif",
      size: 1024,
    });
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toContain("JPEG, PNG, or WebP");
    }
  });

  it("rejects files over 10 MB", () => {
    const res = validateImageFile({
      name: "huge.jpg",
      type: "image/jpeg",
      size: MAX_FILE_SIZE_BYTES + 1,
    });
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toContain("10 MB");
    }
  });

  it("rejects empty files", () => {
    const res = validateImageFile({
      name: "empty.png",
      type: "image/png",
      size: 0,
    });
    expect(res.valid).toBe(false);
  });

  it("formats file sizes cleanly", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2.50 MB");
  });
});

describe("validateImageDimensions", () => {
  it("accepts standard and high-resolution images within limits", () => {
    expect(validateImageDimensions(1200, 1500)).toEqual({ valid: true });
    expect(validateImageDimensions(6000, 4000)).toEqual({ valid: true });
  });

  it("rejects images exceeding max side dimension", () => {
    const res = validateImageDimensions(MAX_IMAGE_DIMENSION_PX + 1, 2000);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toContain(String(MAX_IMAGE_DIMENSION_PX));
    }
  });

  it("rejects images exceeding total megapixel cap even when each side is allowed", () => {
    // 8000 x 8000 = 64 MP (> 40 MP cap), though each side <= 8192
    const res = validateImageDimensions(8000, 8000);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toContain("40 MP");
    }
  });

  it("rejects non-positive dimensions", () => {
    expect(validateImageDimensions(0, 1000).valid).toBe(false);
    expect(validateImageDimensions(1000, -5).valid).toBe(false);
  });
});

describe("getMultipleFilesError", () => {
  it("includes the dropped file count in the message", () => {
    expect(getMultipleFilesError(2)).toContain("one photo at a time");
    expect(getMultipleFilesError(2)).toContain("2 files");
  });
});
