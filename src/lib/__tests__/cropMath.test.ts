import { describe, expect, it } from "vitest";
import {
  applyAspectRatio,
  areCropsEqual,
  getSuggestedCrop,
  moveCrop,
  resizeCrop,
} from "@/lib/cropMath";

describe("getSuggestedCrop", () => {
  it("places a 3:4 crop in the upper-center third for tall portrait images", () => {
    const crop = getSuggestedCrop(1000, 2000, 3 / 4);
    expect(crop.width).toBeCloseTo(1000, 5);
    expect(crop.height).toBeCloseTo(1333.3333, 3);
    expect(crop.x).toBeCloseTo(0, 5);
    // (2000 - 1333.3333) / 3 = 222.2222
    expect(crop.y).toBeCloseTo(222.2222, 3);
  });

  it("centers a 3:4 crop horizontally for landscape images", () => {
    const crop = getSuggestedCrop(1920, 1080, 3 / 4);
    expect(crop.height).toBeCloseTo(1080, 5);
    expect(crop.width).toBeCloseTo(810, 5);
    expect(crop.x).toBeCloseTo(555, 5);
    expect(crop.y).toBeCloseTo(0, 5);
  });

  it("centers a 3:4 crop horizontally for square images", () => {
    const crop = getSuggestedCrop(1000, 1000, 3 / 4);
    expect(crop.height).toBeCloseTo(1000, 5);
    expect(crop.width).toBeCloseTo(750, 5);
    expect(crop.x).toBeCloseTo(125, 5);
    expect(crop.y).toBeCloseTo(0, 5);
  });

  it("handles very small images without overflowing bounds", () => {
    const crop = getSuggestedCrop(12, 24, 3 / 4);
    expect(crop.width).toBeCloseTo(12, 5);
    expect(crop.height).toBeCloseTo(16, 5);
    expect(crop.x).toBe(0);
    expect(crop.y).toBeCloseTo((24 - 16) / 3, 5);
    expect(crop.x + crop.width).toBeLessThanOrEqual(12);
    expect(crop.y + crop.height).toBeLessThanOrEqual(24);
  });

  it("throws on non-positive dimensions or ratio", () => {
    expect(() => getSuggestedCrop(0, 100, 3 / 4)).toThrow(RangeError);
    expect(() => getSuggestedCrop(100, -10, 3 / 4)).toThrow(RangeError);
    expect(() => getSuggestedCrop(100, 100, 0)).toThrow(RangeError);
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
