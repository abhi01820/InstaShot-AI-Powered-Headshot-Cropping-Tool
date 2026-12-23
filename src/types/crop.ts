export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface LoadedImage {
  objectUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
}

export type AspectRatioId = "free" | "1:1" | "3:4" | "4:5";

export interface AspectRatioOption {
  id: AspectRatioId;
  label: string;
  ratio: number | null;
  description: string;
}

export type ResizeHandle = "n" | "s" | "e" | "w" | "nw" | "ne" | "sw" | "se";

export type ExportFormat = "image/jpeg" | "image/png";

export type ToastVariant = "success" | "error" | "info";

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export type ImageOrientation = "portrait" | "square" | "landscape";

export type SuggestionSource = "face-detection" | "heuristic";

export interface CropSuggestion {
  crop: CropRect;
  orientation: ImageOrientation;
  source: SuggestionSource;
  /** Human-readable explanation of how the suggestion was computed. */
  reason: string;
}
