import type {
  AspectRatioId,
  AspectRatioOption,
  CropRect,
  ImageDimensions,
  ImageOrientation,
  ResizeHandle,
} from "@/types/crop";

export const DEFAULT_SUGGESTION_ASPECT_RATIO = 3 / 4;
export const DEFAULT_ASPECT_RATIO_ID: AspectRatioId = "3:4";

export const ASPECT_RATIO_OPTIONS: readonly AspectRatioOption[] = [
  {
    id: "free",
    label: "Free",
    ratio: null,
    description: "Unconstrained freeform crop",
  },
  {
    id: "1:1",
    label: "1:1",
    ratio: 1,
    description: "Square avatar & profile ratio",
  },
  {
    id: "3:4",
    label: "3:4",
    ratio: 3 / 4,
    description: "Classic portrait headshot (AI default)",
  },
  {
    id: "4:5",
    label: "4:5",
    ratio: 4 / 5,
    description: "Editorial vertical portrait",
  },
] as const;

export function getAspectRatioValue(id: AspectRatioId): number | null {
  const found = ASPECT_RATIO_OPTIONS.find((opt) => opt.id === id);
  return found ? found.ratio : null;
}

export function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/**
 * Classifies an image by its natural width/height ratio so headshot framing
 * can adapt to portrait, square, and landscape compositions.
 */
export function classifyImageOrientation(
  imageWidth: number,
  imageHeight: number,
): ImageOrientation {
  const ratio = imageWidth / imageHeight;
  if (ratio < 0.9) {
    return "portrait";
  }
  if (ratio > 1.15) {
    return "landscape";
  }
  return "square";
}

interface OrientationFramingProfile {
  /** Fraction of the largest fitting crop rectangle to use (smaller = tighter headshot). */
  fillFactor: number;
  /** Vertical placement of remaining slack from top (0 = top edge, 0.5 = centered). */
  verticalBias: number;
}

function getFramingProfile(
  imageWidth: number,
  imageHeight: number,
): { orientation: ImageOrientation; profile: OrientationFramingProfile } {
  const imageAspect = imageWidth / imageHeight;
  const orientation = classifyImageOrientation(imageWidth, imageHeight);

  if (orientation === "portrait") {
    // Tall portraits (e.g. 9:16, 1:2) need a slightly tighter vertical crop and higher headroom anchor.
    const isVeryTall = imageAspect < 0.65;
    return {
      orientation,
      profile: {
        fillFactor: isVeryTall ? 0.6 : 0.65,
        verticalBias: isVeryTall ? 0.14 : 0.18,
      },
    };
  }

  if (orientation === "landscape") {
    return {
      orientation,
      profile: {
        fillFactor: 0.78,
        verticalBias: 0.2,
      },
    };
  }

  return {
    orientation,
    profile: {
      fillFactor: 0.72,
      verticalBias: 0.22,
    },
  };
}

/**
 * Deterministic shape-aware AI headshot crop heuristic.
 * 1. Computes the largest rectangle matching `aspectRatio` (default 3:4) that fits
 *    inside `(imageWidth, imageHeight)`.
 * 2. Scales it down using an orientation-aware `fillFactor` (portrait / very tall
 *    portrait / square / landscape) so the suggestion is a genuine headshot crop
 *    rather than nearly the full image.
 * 3. Centers horizontally and biases vertically toward the upper portion where the
 *    subject's head sits, leaving headroom above and shoulders below.
 */
export function getSuggestedCrop(
  imageWidth: number,
  imageHeight: number,
  aspectRatio: number = DEFAULT_SUGGESTION_ASPECT_RATIO,
): CropRect {
  if (
    !Number.isFinite(imageWidth) ||
    !Number.isFinite(imageHeight) ||
    imageWidth <= 0 ||
    imageHeight <= 0
  ) {
    throw new RangeError(
      `Image dimensions must be positive finite numbers (received ${imageWidth}x${imageHeight}).`,
    );
  }
  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    throw new RangeError(
      `Aspect ratio must be a positive finite number (received ${aspectRatio}).`,
    );
  }

  let maxFitWidth = imageWidth;
  let maxFitHeight = maxFitWidth / aspectRatio;

  if (maxFitHeight > imageHeight) {
    maxFitHeight = imageHeight;
    maxFitWidth = maxFitHeight * aspectRatio;
  }

  const { profile } = getFramingProfile(imageWidth, imageHeight);

  // Never shrink below 1 px on tiny synthetic images while staying inside maxFit.
  const scale = clamp(profile.fillFactor, 0.2, 1);
  const width = clamp(maxFitWidth * scale, Math.min(1, imageWidth), maxFitWidth);
  const height = clamp(width / aspectRatio, Math.min(1, imageHeight), maxFitHeight);
  const finalWidth = height * aspectRatio;

  const maxX = Math.max(0, imageWidth - finalWidth);
  const maxY = Math.max(0, imageHeight - height);

  const x = clamp((imageWidth - finalWidth) / 2, 0, maxX);
  const y = clamp((imageHeight - height) * profile.verticalBias, 0, maxY);

  return { x, y, width: finalWidth, height };
}

/**
 * Computes a headshot crop centered on a detected face bounding box.
 * Places the face height at ~44% of the crop height and the face center at ~38%
 * from the top edge for balanced headroom and shoulders framing.
 */
export function computeCropFromFaceBox(
  faceBox: CropRect,
  bounds: ImageDimensions,
  aspectRatio: number = DEFAULT_SUGGESTION_ASPECT_RATIO,
): CropRect {
  if (
    !Number.isFinite(bounds.width) ||
    !Number.isFinite(bounds.height) ||
    bounds.width <= 0 ||
    bounds.height <= 0
  ) {
    throw new RangeError(
      `Image dimensions must be positive finite numbers (received ${bounds.width}x${bounds.height}).`,
    );
  }
  if (
    !Number.isFinite(faceBox.width) ||
    !Number.isFinite(faceBox.height) ||
    faceBox.width <= 0 ||
    faceBox.height <= 0
  ) {
    return getSuggestedCrop(bounds.width, bounds.height, aspectRatio);
  }

  const maxFitHeight = Math.min(bounds.height, bounds.width / aspectRatio);
  const desiredHeight = faceBox.height / 0.44;
  const height = clamp(
    desiredHeight,
    Math.min(maxFitHeight, Math.max(faceBox.height * 1.4, 1)),
    maxFitHeight,
  );
  const width = height * aspectRatio;

  const faceCenterX = faceBox.x + faceBox.width / 2;
  const faceCenterY = faceBox.y + faceBox.height / 2;

  const x = clamp(faceCenterX - width / 2, 0, Math.max(0, bounds.width - width));
  const y = clamp(faceCenterY - height * 0.38, 0, Math.max(0, bounds.height - height));

  return { x, y, width, height };
}

export function clampCropToBounds(
  crop: CropRect,
  bounds: ImageDimensions,
): CropRect {
  const width = clamp(crop.width, 0, bounds.width);
  const height = clamp(crop.height, 0, bounds.height);
  const x = clamp(crop.x, 0, Math.max(0, bounds.width - width));
  const y = clamp(crop.y, 0, Math.max(0, bounds.height - height));
  return { x, y, width, height };
}

export function moveCrop(
  crop: CropRect,
  deltaX: number,
  deltaY: number,
  bounds: ImageDimensions,
): CropRect {
  return {
    x: clamp(crop.x + deltaX, 0, Math.max(0, bounds.width - crop.width)),
    y: clamp(crop.y + deltaY, 0, Math.max(0, bounds.height - crop.height)),
    width: crop.width,
    height: crop.height,
  };
}

function getEffectiveMinSize(
  bounds: ImageDimensions,
  aspectRatio: number | null,
  minSize: number,
): { minWidth: number; minHeight: number } {
  if (aspectRatio === null) {
    return {
      minWidth: Math.min(minSize, bounds.width),
      minHeight: Math.min(minSize, bounds.height),
    };
  }

  if (aspectRatio >= 1) {
    const minHeight = Math.min(minSize, bounds.height, bounds.width / aspectRatio);
    return { minWidth: minHeight * aspectRatio, minHeight };
  }

  const minWidth = Math.min(minSize, bounds.width, bounds.height * aspectRatio);
  return { minWidth, minHeight: minWidth / aspectRatio };
}

function resizeFree(
  initial: CropRect,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  bounds: ImageDimensions,
  minWidth: number,
  minHeight: number,
): CropRect {
  let left = initial.x;
  let right = initial.x + initial.width;
  let top = initial.y;
  let bottom = initial.y + initial.height;

  if (handle.includes("w")) {
    left = clamp(initial.x + deltaX, 0, right - minWidth);
  } else if (handle.includes("e")) {
    right = clamp(initial.x + initial.width + deltaX, left + minWidth, bounds.width);
  }

  if (handle.includes("n")) {
    top = clamp(initial.y + deltaY, 0, bottom - minHeight);
  } else if (handle.includes("s")) {
    bottom = clamp(initial.y + initial.height + deltaY, top + minHeight, bounds.height);
  }

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
}

function resizeLocked(
  initial: CropRect,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  bounds: ImageDimensions,
  aspectRatio: number,
  minWidth: number,
): CropRect {
  const initialRight = initial.x + initial.width;
  const initialBottom = initial.y + initial.height;
  const centerX = initial.x + initial.width / 2;
  const centerY = initial.y + initial.height / 2;

  // Edge handles anchor the opposite edge and center along the perpendicular axis.
  if (handle === "e" || handle === "w") {
    const signedDx = handle === "e" ? deltaX : -deltaX;
    const maxW = handle === "e" ? bounds.width - initial.x : initialRight;
    const maxLockedW = Math.min(maxW, bounds.height * aspectRatio);
    const width = clamp(initial.width + signedDx, minWidth, maxLockedW);
    const height = width / aspectRatio;
    const x = handle === "e" ? initial.x : initialRight - width;
    const y = clamp(centerY - height / 2, 0, Math.max(0, bounds.height - height));
    return { x, y, width, height };
  }

  if (handle === "n" || handle === "s") {
    const signedDy = handle === "s" ? deltaY : -deltaY;
    const maxH = handle === "s" ? bounds.height - initial.y : initialBottom;
    const maxLockedW = Math.min(bounds.width, maxH * aspectRatio);
    const minH = minWidth / aspectRatio;
    const targetH = clamp(initial.height + signedDy, minH, maxLockedW / aspectRatio);
    const width = targetH * aspectRatio;
    const height = targetH;
    const x = clamp(centerX - width / 2, 0, Math.max(0, bounds.width - width));
    const y = handle === "s" ? initial.y : initialBottom - height;
    return { x, y, width, height };
  }

  // Corner handles anchor the diagonally opposite corner.
  const isWest = handle.includes("w");
  const isNorth = handle.includes("n");

  const signedDx = isWest ? -deltaX : deltaX;
  const signedDy = isNorth ? -deltaY : deltaY;

  const maxW = isWest ? initialRight : bounds.width - initial.x;
  const maxH = isNorth ? initialBottom : bounds.height - initial.y;
  const maxLockedW = Math.min(maxW, maxH * aspectRatio);

  // Use whichever pointer axis moved proportionally further for responsive feel.
  const targetWidth =
    Math.abs(signedDx) >= Math.abs(signedDy) * aspectRatio
      ? initial.width + signedDx
      : (initial.height + signedDy) * aspectRatio;

  const width = clamp(targetWidth, minWidth, maxLockedW);
  const height = width / aspectRatio;

  const x = isWest ? initialRight - width : initial.x;
  const y = isNorth ? initialBottom - height : initial.y;

  return { x, y, width, height };
}

/**
 * Computes a resized crop rectangle relative to `initial` (pointerdown state),
 * preventing cumulative drift when dragging against image boundaries.
 */
export function resizeCrop(
  initial: CropRect,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
  bounds: ImageDimensions,
  aspectRatio: number | null,
  minSize: number = 40,
): CropRect {
  const { minWidth, minHeight } = getEffectiveMinSize(bounds, aspectRatio, minSize);

  if (aspectRatio === null) {
    return resizeFree(initial, handle, deltaX, deltaY, bounds, minWidth, minHeight);
  }

  return resizeLocked(
    initial,
    handle,
    deltaX,
    deltaY,
    bounds,
    aspectRatio,
    minWidth,
  );
}

/**
 * Re-shapes an existing crop around its center to match a newly selected
 * aspect ratio while preserving position and staying clamped inside `bounds`.
 */
export function applyAspectRatio(
  crop: CropRect,
  aspectRatio: number | null,
  bounds: ImageDimensions,
  minSize: number = 40,
): CropRect {
  if (aspectRatio === null) {
    return clampCropToBounds(crop, bounds);
  }

  const { minWidth } = getEffectiveMinSize(bounds, aspectRatio, minSize);
  const centerX = crop.x + crop.width / 2;
  const centerY = crop.y + crop.height / 2;

  const maxLockedW = Math.min(bounds.width, bounds.height * aspectRatio);
  // Preserve approximate visual area while matching the new ratio.
  const currentArea = Math.max(1, crop.width * crop.height);
  const idealWidth = Math.sqrt(currentArea * aspectRatio);
  const width = clamp(idealWidth, minWidth, maxLockedW);
  const height = width / aspectRatio;

  const x = clamp(centerX - width / 2, 0, Math.max(0, bounds.width - width));
  const y = clamp(centerY - height / 2, 0, Math.max(0, bounds.height - height));

  return { x, y, width, height };
}

export function naturalToDisplayRect(crop: CropRect, scale: number): CropRect {
  return {
    x: crop.x * scale,
    y: crop.y * scale,
    width: crop.width * scale,
    height: crop.height * scale,
  };
}

export function areCropsEqual(
  a: CropRect,
  b: CropRect,
  tolerance: number = 1,
): boolean {
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.width - b.width) <= tolerance &&
    Math.abs(a.height - b.height) <= tolerance
  );
}
