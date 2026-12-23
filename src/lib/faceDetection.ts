import {
  DEFAULT_SUGGESTION_ASPECT_RATIO,
  classifyImageOrientation,
  computeCropFromFaceBox,
  getSuggestedCrop,
} from "@/lib/cropMath";
import type { CropRect, CropSuggestion } from "@/types/crop";

interface DetectedFaceLike {
  boundingBox: DOMRectReadOnly;
}

interface FaceDetectorInstance {
  detect(image: HTMLImageElement): Promise<DetectedFaceLike[]>;
}

interface FaceDetectorConstructor {
  new (options?: { fastMode?: boolean; maxDetectedFaces?: number }): FaceDetectorInstance;
}

function getFaceDetectorConstructor(): FaceDetectorConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const maybeCtor = (window as unknown as { FaceDetector?: unknown }).FaceDetector;
  if (typeof maybeCtor === "function") {
    return maybeCtor as FaceDetectorConstructor;
  }
  return null;
}

function loadImageForDetection(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image for face detection."));
    img.src = src;
  });
}

function pickPrimaryFace(faces: DetectedFaceLike[]): CropRect | null {
  if (faces.length === 0) {
    return null;
  }

  let best: CropRect | null = null;
  let bestArea = 0;

  for (const face of faces) {
    const { x, y, width, height } = face.boundingBox;
    const area = width * height;
    if (width > 0 && height > 0 && area > bestArea) {
      bestArea = area;
      best = { x, y, width, height };
    }
  }

  return best;
}

/**
 * Attempts on-device face detection using the browser's built-in Shape Detection
 * API (`FaceDetector`) when supported. Returns `null` if unavailable, no face is
 * found, or detection fails so the caller can fall back to the heuristic.
 */
export async function detectPrimaryFace(objectUrl: string): Promise<CropRect | null> {
  const FaceDetectorCtor = getFaceDetectorConstructor();
  if (!FaceDetectorCtor) {
    return null;
  }

  try {
    const img = await loadImageForDetection(objectUrl);
    const detector = new FaceDetectorCtor({
      fastMode: true,
      maxDetectedFaces: 3,
    });
    const faces = await detector.detect(img);
    return pickPrimaryFace(faces);
  } catch {
    return null;
  }
}

/**
 * Generates an initial headshot crop suggestion.
 * Uses on-device face detection when available and a face is found; otherwise
 * falls back to the deterministic, shape-aware heuristic.
 */
export async function suggestHeadshotCrop(
  objectUrl: string,
  imageWidth: number,
  imageHeight: number,
  aspectRatio: number = DEFAULT_SUGGESTION_ASPECT_RATIO,
): Promise<CropSuggestion> {
  const orientation = classifyImageOrientation(imageWidth, imageHeight);
  const detectedFace = await detectPrimaryFace(objectUrl);

  if (detectedFace) {
    return {
      crop: computeCropFromFaceBox(
        detectedFace,
        { width: imageWidth, height: imageHeight },
        aspectRatio,
      ),
      orientation,
      source: "face-detection",
      reason: "Face detected locally",
    };
  }

  const label =
    orientation === "portrait"
      ? "Portrait upper-center framing"
      : orientation === "landscape"
        ? "Landscape centered framing"
        : "Square tight framing";

  return {
    crop: getSuggestedCrop(imageWidth, imageHeight, aspectRatio),
    orientation,
    source: "heuristic",
    reason: label,
  };
}
