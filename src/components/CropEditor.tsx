"use client";

import { useState } from "react";
import { Keyboard, Move, RotateCcw, Scaling, Sparkles } from "lucide-react";
import { CropOverlay, type KeyboardInteractionMode } from "@/components/CropOverlay";
import { CropPreview } from "@/components/CropPreview";
import { AspectRatioToggle } from "@/components/AspectRatioToggle";
import { ExportButton } from "@/components/ExportButton";
import { useElementSize } from "@/hooks/useElementSize";
import { areCropsEqual } from "@/lib/cropMath";
import type {
  AspectRatioId,
  CropRect,
  CropSuggestion,
  ExportFormat,
  LoadedImage,
} from "@/types/crop";

interface CropEditorProps {
  image: LoadedImage;
  crop: CropRect;
  suggestion: CropSuggestion;
  aspectRatioId: AspectRatioId;
  aspectRatioValue: number | null;
  exportFormat: ExportFormat;
  isExporting: boolean;
  onCropChange: (nextCrop: CropRect) => void;
  onAspectRatioChange: (nextId: AspectRatioId) => void;
  onResetToSuggestion: () => void;
  onExportFormatChange: (format: ExportFormat) => void;
  onExport: () => void;
}

export function CropEditor({
  image,
  crop,
  suggestion,
  aspectRatioId,
  aspectRatioValue,
  exportFormat,
  isExporting,
  onCropChange,
  onAspectRatioChange,
  onResetToSuggestion,
  onExportFormatChange,
  onExport,
}: CropEditorProps) {
  const { ref: imgRef, size: displaySize } = useElementSize<HTMLImageElement>();
  const [keyboardMode, setKeyboardMode] =
    useState<KeyboardInteractionMode>("move");

  const isModified = !areCropsEqual(crop, suggestion.crop, 2);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left/Primary: Image & Interactive Crop Stage */}
      <section
        aria-label="Interactive headshot crop canvas"
        className="space-y-3 lg:col-span-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 shadow-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            <span>
              {isModified
                ? "Custom crop active — dashed outline marks AI recommendation"
                : `AI suggestion (3:4): ${suggestion.reason}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Keyboard className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="text-slate-500">Arrows:</span>
            <button
              type="button"
              onClick={() =>
                setKeyboardMode((prev) => (prev === "move" ? "resize" : "move"))
              }
              aria-pressed={keyboardMode === "resize"}
              aria-label={`Toggle keyboard arrow key mode (currently ${keyboardMode})`}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            >
              {keyboardMode === "move" ? (
                <>
                  <Move className="h-3 w-3 text-indigo-600" aria-hidden="true" />
                  Move
                </>
              ) : (
                <>
                  <Scaling className="h-3 w-3 text-indigo-600" aria-hidden="true" />
                  Resize
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-900 p-6 shadow-sm sm:p-8">
          <div className="relative inline-block max-w-full leading-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={image.objectUrl}
              alt={`Uploaded portrait: ${image.fileName}`}
              draggable={false}
              className="block max-h-[65vh] w-auto max-w-full rounded-sm object-contain select-none"
            />
            <CropOverlay
              crop={crop}
              suggestedCrop={suggestion.crop}
              suggestionSource={suggestion.source}
              imageBounds={{
                width: image.naturalWidth,
                height: image.naturalHeight,
              }}
              displaySize={displaySize}
              aspectRatio={aspectRatioValue}
              keyboardMode={keyboardMode}
              onKeyboardModeToggle={() =>
                setKeyboardMode((prev) => (prev === "move" ? "resize" : "move"))
              }
              onCropChange={onCropChange}
            />
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          Drag inside the box to move, drag any corner or edge handle to resize,
          or drop a new photo anywhere on the page. With keyboard: focus the box
          or press{" "}
          <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[11px] text-slate-700">
            Tab
          </kbd>{" "}
          to reach any handle, use Arrow keys (hold{" "}
          <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[11px] text-slate-700">
            Shift
          </kbd>{" "}
          to resize the box,{" "}
          <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[11px] text-slate-700">
            Alt
          </kbd>{" "}
          for 1 px precision).
        </p>
      </section>

      {/* Right / Stacked Below on Tablet & Mobile: Controls Panel */}
      <aside
        aria-label="Crop and export controls"
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4"
      >
        <div className="space-y-1 border-b border-slate-100 pb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Crop Settings
          </h2>
          <p className="text-xs text-slate-500">
            Fine-tune framing or lock a standard headshot ratio before export.
          </p>
        </div>

        <CropPreview image={image} crop={crop} />

        <AspectRatioToggle
          value={aspectRatioId}
          onChange={onAspectRatioChange}
        />

        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Crop Coordinates (Natural px)
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-2 font-mono text-xs text-slate-700">
            <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
              <dt className="text-[10px] text-slate-400">X / Y</dt>
              <dd className="font-medium">
                {Math.round(crop.x)}, {Math.round(crop.y)}
              </dd>
            </div>
            <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
              <dt className="text-[10px] text-slate-400">W × H</dt>
              <dd className="font-medium">
                {Math.round(crop.width)} × {Math.round(crop.height)}
              </dd>
            </div>
          </dl>
        </div>

        <button
          type="button"
          onClick={onResetToSuggestion}
          disabled={!isModified && aspectRatioId === "3:4"}
          aria-label="Reset crop rectangle to AI suggestion"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset to AI Suggestion
        </button>

        <div className="border-t border-slate-100 pt-4">
          <ExportButton
            crop={crop}
            format={exportFormat}
            onFormatChange={onExportFormatChange}
            onExport={onExport}
            isExporting={isExporting}
          />
        </div>
      </aside>
    </div>
  );
}
