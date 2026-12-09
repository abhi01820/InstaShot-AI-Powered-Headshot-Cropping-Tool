"use client";

import { memo, useCallback, useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import {
  areCropsEqual,
  moveCrop,
  naturalToDisplayRect,
  resizeCrop,
} from "@/lib/cropMath";
import type {
  CropRect,
  ImageDimensions,
  ResizeHandle,
} from "@/types/crop";

export type KeyboardInteractionMode = "move" | "resize";

interface CropOverlayProps {
  crop: CropRect;
  suggestedCrop: CropRect;
  imageBounds: ImageDimensions;
  displaySize: ImageDimensions;
  aspectRatio: number | null;
  keyboardMode: KeyboardInteractionMode;
  onKeyboardModeToggle: () => void;
  onCropChange: (nextCrop: CropRect) => void;
}

type DragSession =
  | {
      type: "move";
      startClientX: number;
      startClientY: number;
      initialCrop: CropRect;
    }
  | {
      type: "resize";
      handle: ResizeHandle;
      startClientX: number;
      startClientY: number;
      initialCrop: CropRect;
    };

const HANDLE_CONFIGS: readonly {
  handle: ResizeHandle;
  label: string;
  cursorClass: string;
  positionClass: string;
  visualClass: string;
}[] = [
  {
    handle: "nw",
    label: "Resize top-left corner",
    cursorClass: "cursor-nwse-resize",
    positionClass: "-top-3 -left-3 h-6 w-6",
    visualClass: "h-3 w-3 rounded-full border-2 border-indigo-600 bg-white shadow-sm",
  },
  {
    handle: "ne",
    label: "Resize top-right corner",
    cursorClass: "cursor-nesw-resize",
    positionClass: "-top-3 -right-3 h-6 w-6",
    visualClass: "h-3 w-3 rounded-full border-2 border-indigo-600 bg-white shadow-sm",
  },
  {
    handle: "sw",
    label: "Resize bottom-left corner",
    cursorClass: "cursor-nesw-resize",
    positionClass: "-bottom-3 -left-3 h-6 w-6",
    visualClass: "h-3 w-3 rounded-full border-2 border-indigo-600 bg-white shadow-sm",
  },
  {
    handle: "se",
    label: "Resize bottom-right corner",
    cursorClass: "cursor-nwse-resize",
    positionClass: "-bottom-3 -right-3 h-6 w-6",
    visualClass: "h-3 w-3 rounded-full border-2 border-indigo-600 bg-white shadow-sm",
  },
  {
    handle: "n",
    label: "Resize top edge",
    cursorClass: "cursor-ns-resize",
    positionClass: "-top-3 left-1/2 h-6 w-10 -translate-x-1/2",
    visualClass: "h-1.5 w-6 rounded-full border border-indigo-600 bg-white shadow-xs",
  },
  {
    handle: "s",
    label: "Resize bottom edge",
    cursorClass: "cursor-ns-resize",
    positionClass: "-bottom-3 left-1/2 h-6 w-10 -translate-x-1/2",
    visualClass: "h-1.5 w-6 rounded-full border border-indigo-600 bg-white shadow-xs",
  },
  {
    handle: "w",
    label: "Resize left edge",
    cursorClass: "cursor-ew-resize",
    positionClass: "top-1/2 -left-3 h-10 w-6 -translate-y-1/2",
    visualClass: "h-6 w-1.5 rounded-full border border-indigo-600 bg-white shadow-xs",
  },
  {
    handle: "e",
    label: "Resize right edge",
    cursorClass: "cursor-ew-resize",
    positionClass: "top-1/2 -right-3 h-10 w-6 -translate-y-1/2",
    visualClass: "h-6 w-1.5 rounded-full border border-indigo-600 bg-white shadow-xs",
  },
];

export const CropOverlay = memo(function CropOverlay({
  crop,
  suggestedCrop,
  imageBounds,
  displaySize,
  aspectRatio,
  keyboardMode,
  onKeyboardModeToggle,
  onCropChange,
}: CropOverlayProps) {
  const dragSessionRef = useRef<DragSession | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingCropRef = useRef<CropRect | null>(null);

  const scale =
    imageBounds.width > 0 && displaySize.width > 0
      ? displaySize.width / imageBounds.width
      : 1;

  // Enforce a minimum crop size of ~44 CSS pixels on screen (clamped if image is tiny).
  const minNaturalSize = Math.max(16, Math.round(44 / Math.max(scale, 0.05)));

  const flushPendingCrop = useCallback(() => {
    rafIdRef.current = null;
    if (pendingCropRef.current) {
      onCropChange(pendingCropRef.current);
      pendingCropRef.current = null;
    }
  }, [onCropChange]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const scheduleCropUpdate = useCallback(
    (nextCrop: CropRect) => {
      pendingCropRef.current = nextCrop;
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(flushPendingCrop);
      }
    },
    [flushPendingCrop],
  );

  const startMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.focus({ preventScroll: true });

      dragSessionRef.current = {
        type: "move",
        startClientX: event.clientX,
        startClientY: event.clientY,
        initialCrop: crop,
      };
    },
    [crop],
  );

  const startResize = useCallback(
    (event: React.PointerEvent<HTMLDivElement>, handle: ResizeHandle) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);

      dragSessionRef.current = {
        type: "resize",
        handle,
        startClientX: event.clientX,
        startClientY: event.clientY,
        initialCrop: crop,
      };
    },
    [crop],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const session = dragSessionRef.current;
      if (!session || scale <= 0) {
        return;
      }
      event.preventDefault();

      const deltaX = (event.clientX - session.startClientX) / scale;
      const deltaY = (event.clientY - session.startClientY) / scale;

      const nextCrop =
        session.type === "move"
          ? moveCrop(session.initialCrop, deltaX, deltaY, imageBounds)
          : resizeCrop(
              session.initialCrop,
              session.handle,
              deltaX,
              deltaY,
              imageBounds,
              aspectRatio,
              minNaturalSize,
            );

      scheduleCropUpdate(nextCrop);
    },
    [aspectRatio, imageBounds, minNaturalSize, scale, scheduleCropUpdate],
  );

  const endPointerSession = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!dragSessionRef.current) {
        return;
      }
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      dragSessionRef.current = null;
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        flushPendingCrop();
      }
    },
    [flushPendingCrop],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "r" || event.key === "R") {
        event.preventDefault();
        onKeyboardModeToggle();
        return;
      }

      const isArrowKey =
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight";

      if (!isArrowKey) {
        return;
      }

      event.preventDefault();

      const step = event.altKey
        ? 1
        : Math.max(4, Math.round(Math.min(imageBounds.width, imageBounds.height) * 0.015));

      const shouldResize = event.shiftKey || keyboardMode === "resize";

      if (!shouldResize) {
        const dx =
          event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy =
          event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        onCropChange(moveCrop(crop, dx, dy, imageBounds));
        return;
      }

      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        const dx = event.key === "ArrowRight" ? step : -step;
        onCropChange(
          resizeCrop(
            crop,
            "e",
            dx,
            0,
            imageBounds,
            aspectRatio,
            minNaturalSize,
          ),
        );
      } else {
        const dy = event.key === "ArrowDown" ? step : -step;
        onCropChange(
          resizeCrop(
            crop,
            "s",
            0,
            dy,
            imageBounds,
            aspectRatio,
            minNaturalSize,
          ),
        );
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

  if (displaySize.width <= 0 || displaySize.height <= 0) {
    return null;
  }

  const displayCrop = naturalToDisplayRect(crop, scale);
  const displaySuggestion = naturalToDisplayRect(suggestedCrop, scale);
  const isAtSuggestion = areCropsEqual(crop, suggestedCrop, 2);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden={false}
    >
      {/* Subtle ghost outline of the AI suggestion once the user moves away from it */}
      {!isAtSuggestion ? (
        <div
          style={{
            width: `${displaySuggestion.width}px`,
            height: `${displaySuggestion.height}px`,
            transform: `translate3d(${displaySuggestion.x}px, ${displaySuggestion.y}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 border-2 border-dashed border-cyan-300/80"
        >
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-cyan-200 backdrop-blur-xs">
            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
            AI Suggestion
          </span>
        </div>
      ) : null}

      {/* Interactive crop rectangle with GPU-composited translate3d and outer scrim */}
      <div
        role="region"
        tabIndex={0}
        aria-roledescription="interactive crop box"
        aria-label={`Crop selection: ${Math.round(crop.width)} by ${Math.round(crop.height)} pixels at x ${Math.round(crop.x)}, y ${Math.round(crop.y)}. Arrow keys ${keyboardMode === "move" ? "move" : "resize"} the selection. Hold Shift with arrow keys to resize, or press R to switch mode.`}
        onPointerDown={startMove}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointerSession}
        onPointerCancel={endPointerSession}
        onKeyDown={handleKeyDown}
        style={{
          width: `${displayCrop.width}px`,
          height: `${displayCrop.height}px`,
          transform: `translate3d(${displayCrop.x}px, ${displayCrop.y}px, 0)`,
          boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.58)",
          touchAction: "none",
        }}
        className="pointer-events-auto absolute top-0 left-0 cursor-move border-2 border-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
      >
        {/* Active AI badge when aligned with the original recommendation */}
        {isAtSuggestion ? (
          <div className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-indigo-600/90 px-2 py-0.5 text-[11px] font-medium text-white shadow-xs backdrop-blur-xs">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            AI Suggested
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

        {/* 4 corner + 4 edge resize handles */}
        {HANDLE_CONFIGS.map((cfg) => (
          <div
            key={cfg.handle}
            role="presentation"
            aria-label={cfg.label}
            onPointerDown={(event) => startResize(event, cfg.handle)}
            onPointerMove={handlePointerMove}
            onPointerUp={endPointerSession}
            onPointerCancel={endPointerSession}
            style={{ touchAction: "none" }}
            className={`absolute flex items-center justify-center ${cfg.positionClass} ${cfg.cursorClass}`}
          >
            <span className={cfg.visualClass} />
          </div>
        ))}
      </div>
    </div>
  );
});
