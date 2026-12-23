import { describe, expect, it } from "vitest";
import {
  applyBoxKeyAction,
  applyHandleKeyAction,
  getKeyboardStep,
} from "@/lib/cropKeyboard";

const bounds = { width: 1000, height: 1000 };
const initialCrop = { x: 200, y: 200, width: 300, height: 400 };

describe("getKeyboardStep", () => {
  it("uses 1 px precision when Alt is held", () => {
    expect(getKeyboardStep(bounds, true)).toBe(1);
  });

  it("scales proportionally to image dimensions without dropping below 4 px", () => {
    expect(getKeyboardStep({ width: 1000, height: 1000 }, false)).toBe(15);
    expect(getKeyboardStep({ width: 100, height: 100 }, false)).toBe(4);
  });
});

describe("applyBoxKeyAction", () => {
  it("toggles mode when pressing R or r", () => {
    expect(
      applyBoxKeyAction({
        key: "r",
        mode: "move",
        crop: initialCrop,
        bounds,
        aspectRatio: null,
        minSize: 40,
      }),
    ).toEqual({ kind: "toggle-mode" });

    expect(
      applyBoxKeyAction({
        key: "R",
        mode: "resize",
        crop: initialCrop,
        bounds,
        aspectRatio: null,
        minSize: 40,
      }),
    ).toEqual({ kind: "toggle-mode" });
  });

  it("ignores non-arrow keys", () => {
    expect(
      applyBoxKeyAction({
        key: "Enter",
        mode: "move",
        crop: initialCrop,
        bounds,
        aspectRatio: null,
        minSize: 40,
      }),
    ).toEqual({ kind: "none" });
  });

  it("moves crop box in move mode and supports Alt 1 px steps", () => {
    const moved = applyBoxKeyAction({
      key: "ArrowRight",
      mode: "move",
      crop: initialCrop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(moved).toEqual({
      kind: "update",
      crop: { x: 215, y: 200, width: 300, height: 400 },
    });

    const nudged = applyBoxKeyAction({
      key: "ArrowUp",
      altKey: true,
      mode: "move",
      crop: initialCrop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(nudged).toEqual({
      kind: "update",
      crop: { x: 200, y: 199, width: 300, height: 400 },
    });
  });

  it("resizes crop box when Shift is held or mode is resize", () => {
    const resizedShift = applyBoxKeyAction({
      key: "ArrowRight",
      shiftKey: true,
      mode: "move",
      crop: initialCrop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(resizedShift).toEqual({
      kind: "update",
      crop: { x: 200, y: 200, width: 315, height: 400 },
    });

    const resizedMode = applyBoxKeyAction({
      key: "ArrowDown",
      mode: "resize",
      crop: initialCrop,
      bounds,
      aspectRatio: 3 / 4,
      minSize: 40,
    });
    expect(resizedMode.kind).toBe("update");
    if (resizedMode.kind === "update") {
      expect(resizedMode.crop.height).toBeCloseTo(415, 5);
      expect(resizedMode.crop.width / resizedMode.crop.height).toBeCloseTo(
        3 / 4,
        5,
      );
    }
  });
});

describe("applyHandleKeyAction", () => {
  it("moves top (n) edge upward on ArrowUp and ignores horizontal keys", () => {
    const expanded = applyHandleKeyAction({
      handle: "n",
      key: "ArrowUp",
      crop: initialCrop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(expanded).toEqual({ x: 200, y: 185, width: 300, height: 415 });

    const ignored = applyHandleKeyAction({
      handle: "n",
      key: "ArrowLeft",
      crop: initialCrop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(ignored).toBeNull();
  });

  it("moves left (w) edge with Alt 1 px precision", () => {
    const updated = applyHandleKeyAction({
      handle: "w",
      key: "ArrowLeft",
      altKey: true,
      crop: initialCrop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(updated).toEqual({ x: 199, y: 200, width: 301, height: 400 });
  });

  it("resizes corner handles while locking aspect ratio", () => {
    const updated = applyHandleKeyAction({
      handle: "nw",
      key: "ArrowUp",
      crop: initialCrop,
      bounds,
      aspectRatio: 3 / 4,
      minSize: 40,
    });
    expect(updated).not.toBeNull();
    if (updated) {
      expect(updated.width / updated.height).toBeCloseTo(3 / 4, 5);
      // Bottom-right corner remains anchored at (500, 600)
      expect(updated.x + updated.width).toBeCloseTo(500, 5);
      expect(updated.y + updated.height).toBeCloseTo(600, 5);
      expect(updated.height).toBeGreaterThan(initialCrop.height);
    }
  });

  it("clamps handle resize to image bounds", () => {
    const atTop = { x: 100, y: 0, width: 300, height: 400 };
    const updated = applyHandleKeyAction({
      handle: "n",
      key: "ArrowUp",
      crop: atTop,
      bounds,
      aspectRatio: null,
      minSize: 40,
    });
    expect(updated).toEqual(atTop);
  });

  it("returns null for non-arrow keys on a handle", () => {
    expect(
      applyHandleKeyAction({
        handle: "se",
        key: "Tab",
        crop: initialCrop,
        bounds,
        aspectRatio: null,
        minSize: 40,
      }),
    ).toBeNull();
  });
});
