"use client";

import { memo, useCallback } from "react";
import { Sparkles } from "lucide-react";
import { CropHandles } from "@/components/CropHandles";
import { useCropDrag } from "@/hooks/useCropDrag";
import {
  applyBoxKeyAction,
  applyHandleKeyAction,
  type KeyboardInteractionMode,
} from "@/lib/cropKeyboard";
import { areCropsEqual, naturalToDisplayRect } from "@/lib/cropMath";
import type {
  CropRect,
  ImageDimensions,
  ResizeHandle,
  SuggestionSource,
} from "@/types/crop";

export type { KeyboardInteractionMode };

interface CropOverlayProps {
  crop: CropRect;
  suggestedCrop: CropRect;
  suggestionSource?: SuggestionSource;
  imageBounds: ImageDimensions;
  displaySize: ImageDimensions;
  aspectRatio: number | null;
  keyboardMode: KeyboardInteractionMode;
  onKeyboardModeToggle: () => void;
  onCropChange: (nextCrop: CropRect) => void;
}

export const CropOverlay = memo(function CropOverlay({
  crop,
  suggestedCrop,
  suggestionSource = "heuristic",
  imageBounds,
  displaySize,
  aspectRatio,
  keyboardMode,
  onKeyboardModeToggle,
  onCropChange,
}: CropOverlayProps) {
  const scale =
    imageBounds.width > 0 && displaySize.width > 0
      ? displaySize.width / imageBounds.width
      : 1;

  // Enforce a minimum crop size of ~44 CSS pixels on screen (clamped if image is tiny).
  const minNaturalSize = Math.max(16, Math.round(44 / Math.max(scale, 0.05)));

  const { startMove, startResize, handlePointerMove, endPointerSession } =
    useCropDrag({
      crop,
      imageBounds,
      scale,
      aspectRatio,
      minNaturalSize,
      onCropChange,
    });

  const handleBoxKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const action = applyBoxKeyAction({
        key: event.key,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
        mode: keyboardMode,
        crop,
        bounds: imageBounds,
        aspectRatio,
        minSize: minNaturalSize,
      });

      if (action.kind === "none") {
        return;
      }

      event.preventDefault();
      if (action.kind === "toggle-mode") {
        onKeyboardModeToggle();
      } else {
        onCropChange(action.crop);
      }
    },
    [
      aspectRatio,
      crop,
      imageBounds,
      keyboardMode,
      minNaturalSize,
      onCropChange,
      onKeyboardModeToggle,
    ],
  );

  const handleResizeHandleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>, handle: ResizeHandle) => {
      const nextCrop = applyHandleKeyAction({
        handle,
        key: event.key,
        altKey: event.altKey,
        crop,
        bounds: imageBounds,
        aspectRatio,
        minSize: minNaturalSize,
      });

      if (!nextCrop) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      onCropChange(nextCrop);
    },
    [aspectRatio, crop, imageBounds, minNaturalSize, onCropChange],
  );

  if (displaySize.width <= 0 || displaySize.height <= 0) {
    return null;
  }

  const displayCrop = naturalToDisplayRect(crop, scale);
  const displaySuggestion = naturalToDisplayRect(suggestedCrop, scale);
  const isAtSuggestion = areCropsEqual(crop, suggestedCrop, 2);
  const badgeLabel =
    suggestionSource === "face-detection" ? "AI · Face Detected" : "AI Suggested";

  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      {/* Clipped visual layer: dimmed outer scrim + dashed AI ghost outline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-sm"
      >
        <div
          style={{
            width: `${displayCrop.width}px`,
            height: `${displayCrop.height}px`,
            transform: `translate3d(${displayCrop.x}px, ${displayCrop.y}px, 0)`,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.58)",
          }}
          className="absolute top-0 left-0"
        />

        {!isAtSuggestion ? (
          <div
            style={{
              width: `${displaySuggestion.width}px`,
              height: `${displaySuggestion.height}px`,
              transform: `translate3d(${displaySuggestion.x}px, ${displaySuggestion.y}px, 0)`,
            }}
            className="absolute top-0 left-0 border-2 border-dashed border-cyan-300/80"
          >
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-cyan-200 backdrop-blur-xs">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              AI Suggestion
            </span>
          </div>
        ) : null}
      </div>

      {/* Unclipped interactive layer so edge & corner handles are never cut off */}
      <div
        role="region"
        tabIndex={0}
        aria-roledescription="interactive crop box"
        aria-label={`Crop selection: ${Math.round(crop.width)} by ${Math.round(crop.height)} pixels at x ${Math.round(crop.x)}, y ${Math.round(crop.y)}. Arrow keys ${keyboardMode === "move" ? "move" : "resize"} the selection. Hold Shift with arrow keys to resize, press R to switch mode, or Tab to focus individual resize handles.`}
        onPointerDown={startMove}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointerSession}
        onPointerCancel={endPointerSession}
        onKeyDown={handleBoxKeyDown}
        style={{
          width: `${displayCrop.width}px`,
          height: `${displayCrop.height}px`,
          transform: `translate3d(${displayCrop.x}px, ${displayCrop.y}px, 0)`,
          touchAction: "none",
        }}
        className="pointer-events-auto absolute top-0 left-0 cursor-move border-2 border-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
      >
        {isAtSuggestion ? (
          <div className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-indigo-600/90 px-2 py-0.5 text-[11px] font-medium text-white shadow-xs backdrop-blur-xs">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {badgeLabel}
          </div>
        ) : null}

        {/* Rule-of-thirds composition guides */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
        >
          <div className="border-r border-b border-white/25" />
          <div className="border-r border-b border-white/25" />
          <div className="border-b border-white/25" />
          <div className="border-r border-b border-white/25" />
          <div className="border-r border-b border-white/25" />
          <div className="border-b border-white/25" />
          <div className="border-r border-white/25" />
          <div className="border-r border-white/25" />
          <div />
        </div>

        <CropHandles
          onPointerDown={startResize}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointerSession}
          onKeyDown={handleResizeHandleKeyDown}
        />
      </div>
    </div>
  );
});
