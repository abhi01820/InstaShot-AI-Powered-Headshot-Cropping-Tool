import { describe, expect, it } from "vitest";
import {
  applyAspectRatio,
  areCropsEqual,
  classifyImageOrientation,
  computeCropFromFaceBox,
  getSuggestedCrop,
  moveCrop,
  resizeCrop,
} from "@/lib/cropMath";

describe("classifyImageOrientation", () => {
  it("classifies portrait, square, and landscape photos correctly", () => {
    expect(classifyImageOrientation(1200, 1500)).toBe("portrait");
    expect(classifyImageOrientation(1000, 2000)).toBe("portrait");
    expect(classifyImageOrientation(1000, 1000)).toBe("square");
    expect(classifyImageOrientation(1050, 1000)).toBe("square");
    expect(classifyImageOrientation(1920, 1080)).toBe("landscape");
  });
});

describe("getSuggestedCrop", () => {
  it("produces a genuine tighter upper-center headshot crop for 1200x1500 portrait", () => {
    const crop = getSuggestedCrop(1200, 1500, 3 / 4);
    const cropAreaFraction = (crop.width * crop.height) / (1200 * 1500);

    // Must not return nearly the full image (old bug returned 1125x1500 = 93.75% area)
    expect(crop.width / crop.height).toBeCloseTo(3 / 4, 5);
    expect(crop.width).toBeCloseTo(731.25, 2);
    expect(crop.height).toBeCloseTo(975, 2);
    expect(cropAreaFraction).toBeLessThan(0.5);
    expect(crop.x).toBeCloseTo((1200 - crop.width) / 2, 5);
    expect(crop.y).toBeCloseTo((1500 - crop.height) * 0.18, 5);
    expect(crop.y).toBeLessThan((1500 - crop.height) / 2);
  });

  it("produces a tighter upper-anchored crop for tall 1000x2000 portrait", () => {
    const crop = getSuggestedCrop(1000, 2000, 3 / 4);
    expect(crop.width / crop.height).toBeCloseTo(3 / 4, 5);
    expect(crop.width).toBeCloseTo(600, 2);
    expect(crop.height).toBeCloseTo(800, 2);
    expect(crop.x).toBeCloseTo(200, 2);
    // Very tall portraits use 0.14 vertical bias
    expect(crop.y).toBeCloseTo((2000 - 800) * 0.14, 2);
  });

  it("produces a tighter crop for 1000x1000 square photo", () => {
    const crop = getSuggestedCrop(1000, 1000, 3 / 4);
    expect(crop.width / crop.height).toBeCloseTo(3 / 4, 5);
    expect(crop.width).toBeCloseTo(540, 2);
    expect(crop.height).toBeCloseTo(720, 2);
    expect(crop.x).toBeCloseTo(230, 2);
    expect(crop.y).toBeCloseTo((1000 - 720) * 0.22, 2);
  });

  it("frames 1920x1080 landscape photo centered horizontally with upper bias", () => {
    const crop = getSuggestedCrop(1920, 1080, 3 / 4);
    expect(crop.width / crop.height).toBeCloseTo(3 / 4, 5);
    expect(crop.width).toBeCloseTo(631.8, 2);
    expect(crop.height).toBeCloseTo(842.4, 2);
    expect(crop.x).toBeCloseTo((1920 - crop.width) / 2, 2);
    expect(crop.y).toBeCloseTo((1080 - crop.height) * 0.2, 2);
  });

  it("handles very small images without overflowing bounds", () => {
    const crop = getSuggestedCrop(12, 24, 3 / 4);
    expect(crop.x).toBeGreaterThanOrEqual(0);
    expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.x + crop.width).toBeLessThanOrEqual(12 + 1e-6);
    expect(crop.y + crop.height).toBeLessThanOrEqual(24 + 1e-6);
    expect(crop.width).toBeGreaterThan(0);
    expect(crop.height).toBeGreaterThan(0);
  });

  it("throws on non-positive dimensions or ratio", () => {
    expect(() => getSuggestedCrop(0, 100, 3 / 4)).toThrow(RangeError);
    expect(() => getSuggestedCrop(100, -10, 3 / 4)).toThrow(RangeError);
    expect(() => getSuggestedCrop(100, 100, 0)).toThrow(RangeError);
  });
});

describe("computeCropFromFaceBox", () => {
  it("frames around an off-center detected face and preserves aspect ratio", () => {
    const bounds = { width: 1600, height: 1200 };
    const face = { x: 900, y: 200, width: 220, height: 240 };
    const crop = computeCropFromFaceBox(face, bounds, 3 / 4);

    expect(crop.width / crop.height).toBeCloseTo(3 / 4, 5);
    const faceCenterX = face.x + face.width / 2;
    const cropCenterX = crop.x + crop.width / 2;
    expect(cropCenterX).toBeCloseTo(faceCenterX, 2);
    expect(crop.x).toBeGreaterThanOrEqual(0);
    expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.x + crop.width).toBeLessThanOrEqual(bounds.width);
    expect(crop.y + crop.height).toBeLessThanOrEqual(bounds.height);
    // Face top should sit inside the upper half of the crop
    expect(face.y).toBeGreaterThanOrEqual(crop.y);
    expect(face.y - crop.y).toBeLessThan(crop.height * 0.35);
  });

  it("falls back to heuristic if face box has zero dimensions", () => {
    const bounds = { width: 1200, height: 1500 };
    expect(
      computeCropFromFaceBox({ x: 0, y: 0, width: 0, height: 0 }, bounds, 3 / 4),
    ).toEqual(getSuggestedCrop(1200, 1500, 3 / 4));
  });
});

describe("moveCrop & resizeCrop", () => {
  const bounds = { width: 1000, height: 1000 };

  it("clamps movement inside image bounds", () => {
    const initial = { x: 100, y: 100, width: 300, height: 400 };
    expect(moveCrop(initial, -500, -500, bounds)).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 400,
    });
    expect(moveCrop(initial, 900, 900, bounds)).toEqual({
      x: 700,
      y: 600,
      width: 300,
      height: 400,
    });
  });

  it("resizes from edges and corners in free mode while enforcing minSize", () => {
    const initial = { x: 200, y: 200, width: 400, height: 400 };
    const shrunk = resizeCrop(initial, "nw", 500, 500, bounds, null, 50);
    expect(shrunk.width).toBe(50);
    expect(shrunk.height).toBe(50);
    expect(shrunk.x).toBe(550);
    expect(shrunk.y).toBe(550);
  });

  it("preserves locked aspect ratio on corner and edge drags", () => {
    const initial = { x: 200, y: 100, width: 300, height: 400 };
    const resizedCorner = resizeCrop(initial, "se", 120, 40, bounds, 3 / 4, 40);
    expect(resizedCorner.width / resizedCorner.height).toBeCloseTo(3 / 4, 5);
    expect(resizedCorner.x).toBe(200);
    expect(resizedCorner.y).toBe(100);

    const resizedEdge = resizeCrop(initial, "e", 150, 0, bounds, 3 / 4, 40);
    expect(resizedEdge.width / resizedEdge.height).toBeCloseTo(3 / 4, 5);
    expect(resizedEdge.width).toBeCloseTo(450, 5);
    expect(resizedEdge.height).toBeCloseTo(600, 5);
  });

  it("re-shapes crop around center when switching aspect ratio", () => {
    const initial = { x: 200, y: 200, width: 300, height: 400 };
    const squared = applyAspectRatio(initial, 1, bounds, 40);
    expect(squared.width / squared.height).toBeCloseTo(1, 5);
    expect(areCropsEqual(initial, initial)).toBe(true);
  });
});
