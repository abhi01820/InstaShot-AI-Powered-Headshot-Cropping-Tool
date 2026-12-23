import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportCroppedImage } from "@/lib/exportImage";

interface MockContext {
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: string;
  fillStyle: string;
  fillRect: ReturnType<typeof vi.fn>;
  drawImage: ReturnType<typeof vi.fn>;
}

function setupBrowserMocks(options?: {
  naturalWidth?: number;
  naturalHeight?: number;
  imageFails?: boolean;
  contextIsNull?: boolean;
  blobIsNull?: boolean;
  blobSize?: number;
}) {
  const {
    naturalWidth = 1200,
    naturalHeight = 1500,
    imageFails = false,
    contextIsNull = false,
    blobIsNull = false,
    blobSize = 12345,
  } = options ?? {};

  const ctx: MockContext = {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low",
    fillStyle: "",
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  };

  const toBlob = vi.fn(
    (
      callback: (blob: Blob | null) => void,
      type?: string,
    ) => {
      if (blobIsNull) {
        callback(null);
      } else {
        callback(new Blob([new Uint8Array(blobSize)], { type }));
      }
    },
  );

  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => (contextIsNull ? null : ctx)),
    toBlob,
  };

  const anchor = {
    href: "",
    download: "",
    style: { display: "" },
    click: vi.fn(),
  };

  const body = {
    appendChild: vi.fn(),
    removeChild: vi.fn(),
  };

  const createElement = vi.fn((tag: string) => {
    if (tag === "canvas") {
      return canvas;
    }
    if (tag === "a") {
      return anchor;
    }
    throw new Error(`Unexpected tag: ${tag}`);
  });

  const createObjectURL = vi.fn(() => "blob:download-url");
  const revokeObjectURL = vi.fn();

  class MockImage {
    naturalWidth = naturalWidth;
    naturalHeight = naturalHeight;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => {
        if (imageFails) {
          this.onerror?.();
        } else {
          this.onload?.();
        }
      });
    }
  }

  vi.stubGlobal("Image", MockImage);
  vi.stubGlobal("document", { createElement, body });
  vi.stubGlobal("window", { setTimeout: globalThis.setTimeout.bind(globalThis) });
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

  return {
    canvas,
    ctx,
    toBlob,
    anchor,
    body,
    createObjectURL,
    revokeObjectURL,
  };
}

describe("exportCroppedImage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("exports rounded and clamped natural pixel coordinates as JPEG with white background", async () => {
    const mocks = setupBrowserMocks({
      naturalWidth: 1200,
      naturalHeight: 1500,
      blobSize: 4096,
    });

    const result = await exportCroppedImage({
      objectUrl: "blob:source",
      crop: { x: 234.4, y: 94.6, width: 731.2, height: 975.1 },
      format: "image/jpeg",
      fileName: "portrait.png",
      jpegQuality: 0.9,
    });

    expect(mocks.canvas.width).toBe(731);
    expect(mocks.canvas.height).toBe(975);
    expect(mocks.ctx.fillStyle).toBe("#ffffff");
    expect(mocks.ctx.fillRect).toHaveBeenCalledWith(0, 0, 731, 975);
    expect(mocks.ctx.drawImage).toHaveBeenCalledWith(
      expect.anything(),
      234,
      95,
      731,
      975,
      0,
      0,
      731,
      975,
    );
    expect(mocks.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/jpeg",
      0.9,
    );
    expect(mocks.anchor.download).toBe("portrait-headshot.jpg");
    expect(mocks.anchor.click).toHaveBeenCalledTimes(1);
    expect(mocks.body.appendChild).toHaveBeenCalledWith(mocks.anchor);
    expect(mocks.body.removeChild).toHaveBeenCalledWith(mocks.anchor);
    expect(result).toEqual({
      width: 731,
      height: 975,
      byteSize: 4096,
      outputFileName: "portrait-headshot.jpg",
    });

    // Download URL is revoked after the timeout
    expect(mocks.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(mocks.revokeObjectURL).toHaveBeenCalledWith("blob:download-url");
  });

  it("exports PNG without filling white background or passing JPEG quality", async () => {
    const mocks = setupBrowserMocks({
      naturalWidth: 1000,
      naturalHeight: 1000,
      blobSize: 2048,
    });

    const result = await exportCroppedImage({
      objectUrl: "blob:source",
      crop: { x: -20, y: 10, width: 2000, height: 2000 },
      format: "image/png",
      fileName: ".png",
    });

    expect(mocks.ctx.fillRect).not.toHaveBeenCalled();
    expect(mocks.canvas.width).toBe(1000);
    expect(mocks.canvas.height).toBe(990);
    expect(mocks.ctx.drawImage).toHaveBeenCalledWith(
      expect.anything(),
      0,
      10,
      1000,
      990,
      0,
      0,
      1000,
      990,
    );
    expect(mocks.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/png",
      undefined,
    );
    expect(result.outputFileName).toBe("headshot-headshot.png");
  });

  it("throws when source image fails to load", async () => {
    setupBrowserMocks({ imageFails: true });
    await expect(
      exportCroppedImage({
        objectUrl: "blob:broken",
        crop: { x: 0, y: 0, width: 100, height: 100 },
        format: "image/jpeg",
        fileName: "broken.jpg",
      }),
    ).rejects.toThrow("Failed to read source image for export.");
  });

  it("throws when Canvas 2D context cannot be initialized", async () => {
    setupBrowserMocks({ contextIsNull: true });
    await expect(
      exportCroppedImage({
        objectUrl: "blob:source",
        crop: { x: 0, y: 0, width: 100, height: 100 },
        format: "image/jpeg",
        fileName: "photo.jpg",
      }),
    ).rejects.toThrow("Canvas 2D context");
  });

  it("throws when canvas.toBlob fails to produce a Blob", async () => {
    setupBrowserMocks({ blobIsNull: true });
    await expect(
      exportCroppedImage({
        objectUrl: "blob:source",
        crop: { x: 0, y: 0, width: 100, height: 100 },
        format: "image/png",
        fileName: "photo.png",
      }),
    ).rejects.toThrow("Canvas failed to encode");
  });
});
