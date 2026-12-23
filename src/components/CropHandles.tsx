"use client";

import type { ResizeHandle } from "@/types/crop";

interface HandleConfig {
  handle: ResizeHandle;
  label: string;
  cursorClass: string;
  positionClass: string;
  visualClass: string;
}

const HANDLE_CONFIGS: readonly HandleConfig[] = [
  {
    handle: "nw",
    label: "Resize top-left corner",
    cursorClass: "cursor-nwse-resize",
    positionClass: "-top-3.5 -left-3.5 h-7 w-7",
    visualClass:
      "h-3.5 w-3.5 rounded-full border-2 border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-110 group-focus-visible:scale-125 group-focus-visible:border-indigo-400",
  },
  {
    handle: "n",
    label: "Resize top edge",
    cursorClass: "cursor-ns-resize",
    positionClass: "-top-3.5 left-1/2 h-7 w-11 -translate-x-1/2",
    visualClass:
      "h-2 w-7 rounded-full border border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-105 group-focus-visible:scale-110 group-focus-visible:border-indigo-400",
  },
  {
    handle: "ne",
    label: "Resize top-right corner",
    cursorClass: "cursor-nesw-resize",
    positionClass: "-top-3.5 -right-3.5 h-7 w-7",
    visualClass:
      "h-3.5 w-3.5 rounded-full border-2 border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-110 group-focus-visible:scale-125 group-focus-visible:border-indigo-400",
  },
  {
    handle: "w",
    label: "Resize left edge",
    cursorClass: "cursor-ew-resize",
    positionClass: "top-1/2 -left-3.5 h-11 w-7 -translate-y-1/2",
    visualClass:
      "h-7 w-2 rounded-full border border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-105 group-focus-visible:scale-110 group-focus-visible:border-indigo-400",
  },
  {
    handle: "e",
    label: "Resize right edge",
    cursorClass: "cursor-ew-resize",
    positionClass: "top-1/2 -right-3.5 h-11 w-7 -translate-y-1/2",
    visualClass:
      "h-7 w-2 rounded-full border border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-105 group-focus-visible:scale-110 group-focus-visible:border-indigo-400",
  },
  {
    handle: "sw",
    label: "Resize bottom-left corner",
    cursorClass: "cursor-nesw-resize",
    positionClass: "-bottom-3.5 -left-3.5 h-7 w-7",
    visualClass:
      "h-3.5 w-3.5 rounded-full border-2 border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-110 group-focus-visible:scale-125 group-focus-visible:border-indigo-400",
  },
  {
    handle: "s",
    label: "Resize bottom edge",
    cursorClass: "cursor-ns-resize",
    positionClass: "-bottom-3.5 left-1/2 h-7 w-11 -translate-x-1/2",
    visualClass:
      "h-2 w-7 rounded-full border border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-105 group-focus-visible:scale-110 group-focus-visible:border-indigo-400",
  },
  {
    handle: "se",
    label: "Resize bottom-right corner",
    cursorClass: "cursor-nwse-resize",
    positionClass: "-bottom-3.5 -right-3.5 h-7 w-7",
    visualClass:
      "h-3.5 w-3.5 rounded-full border-2 border-indigo-600 bg-white shadow-md transition-transform group-hover:scale-110 group-focus-visible:scale-125 group-focus-visible:border-indigo-400",
  },
];

interface CropHandlesProps {
  onPointerDown: (event: React.PointerEvent<HTMLElement>, handle: ResizeHandle) => void;
  onPointerMove: (event: React.PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLElement>, handle: ResizeHandle) => void;
}

export function CropHandles({
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onKeyDown,
}: CropHandlesProps) {
  return (
    <>
      {HANDLE_CONFIGS.map((cfg) => (
        <div
          key={cfg.handle}
          role="button"
          tabIndex={0}
          data-handle={cfg.handle}
          aria-label={`${cfg.label}. Use arrow keys to resize, hold Alt for 1 pixel steps.`}
          onPointerDown={(event) => onPointerDown(event, cfg.handle)}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={(event) => onKeyDown(event, cfg.handle)}
          style={{ touchAction: "none" }}
          className={`group pointer-events-auto absolute z-10 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-900 ${cfg.positionClass} ${cfg.cursorClass}`}
        >
          <span className={cfg.visualClass} />
        </div>
      ))}
    </>
  );
}
