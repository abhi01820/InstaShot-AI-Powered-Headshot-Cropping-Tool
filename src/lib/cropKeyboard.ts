import { moveCrop, resizeCrop } from "@/lib/cropMath";
import type { CropRect, ImageDimensions, ResizeHandle } from "@/types/crop";

export type KeyboardInteractionMode = "move" | "resize";

export interface BoxKeyInput {
  key: string;
  shiftKey?: boolean;
  altKey?: boolean;
  mode: KeyboardInteractionMode;
  crop: CropRect;
  bounds: ImageDimensions;
  aspectRatio: number | null;
  minSize: number;
}

export type BoxKeyResult =
  | { kind: "none" }
  | { kind: "toggle-mode" }
  | { kind: "update"; crop: CropRect };

export interface HandleKeyInput {
  handle: ResizeHandle;
  key: string;
  altKey?: boolean;
  crop: CropRect;
  bounds: ImageDimensions;
  aspectRatio: number | null;
  minSize: number;
}

export function isArrowKey(key: string): boolean {
  return (
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "ArrowLeft" ||
    key === "ArrowRight"
  );
}

/**
 * Returns the pixel step for keyboard adjustments: 1 px when Alt is held,
 * otherwise ~1.5% of the shorter image dimension (minimum 4 px).
 */
export function getKeyboardStep(
  bounds: ImageDimensions,
  altKey: boolean = false,
): number {
  if (altKey) {
    return 1;
  }
  return Math.max(4, Math.round(Math.min(bounds.width, bounds.height) * 0.015));
}

/**
 * Computes the effect of a key press when the crop box itself has focus.
 * - `R` toggles between move and resize modes.
 * - Arrow keys move the box (or resize from east/south when `Shift` is held or mode is `"resize"`).
 * - `Alt` switches to 1 px precision steps.
 */
export function applyBoxKeyAction({
  key,
  shiftKey = false,
  altKey = false,
  mode,
  crop,
  bounds,
  aspectRatio,
  minSize,
}: BoxKeyInput): BoxKeyResult {
  if (key === "r" || key === "R") {
    return { kind: "toggle-mode" };
  }

  if (!isArrowKey(key)) {
    return { kind: "none" };
  }

  const step = getKeyboardStep(bounds, altKey);
  const shouldResize = shiftKey || mode === "resize";

  if (!shouldResize) {
    const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
    const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
    return { kind: "update", crop: moveCrop(crop, dx, dy, bounds) };
  }

  if (key === "ArrowLeft" || key === "ArrowRight") {
    const dx = key === "ArrowRight" ? step : -step;
    return {
      kind: "update",
      crop: resizeCrop(crop, "e", dx, 0, bounds, aspectRatio, minSize),
    };
  }

  const dy = key === "ArrowDown" ? step : -step;
  return {
    kind: "update",
    crop: resizeCrop(crop, "s", 0, dy, bounds, aspectRatio, minSize),
  };
}

/**
 * Computes the updated crop when a specific resize handle has focus and an arrow
 * key is pressed. Moves that handle in the pressed direction (e.g. pressing
 * ArrowUp on the top `n` handle expands upward).
 * Returns `null` if the key does not affect that handle.
 */
export function applyHandleKeyAction({
  handle,
  key,
  altKey = false,
  crop,
  bounds,
  aspectRatio,
  minSize,
}: HandleKeyInput): CropRect | null {
  if (!isArrowKey(key)) {
    return null;
  }

  const step = getKeyboardStep(bounds, altKey);
  const affectsHorizontal = handle.includes("e") || handle.includes("w");
  const affectsVertical = handle.includes("n") || handle.includes("s");

  let dx = 0;
  let dy = 0;

  if ((key === "ArrowLeft" || key === "ArrowRight") && affectsHorizontal) {
    dx = key === "ArrowRight" ? step : -step;
  } else if ((key === "ArrowUp" || key === "ArrowDown") && affectsVertical) {
    dy = key === "ArrowDown" ? step : -step;
  } else {
    return null;
  }

  return resizeCrop(crop, handle, dx, dy, bounds, aspectRatio, minSize);
}
