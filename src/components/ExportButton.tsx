"use client";

import { Download, Loader2 } from "lucide-react";
import type { CropRect, ExportFormat } from "@/types/crop";

interface ExportButtonProps {
  crop: CropRect;
  format: ExportFormat;
  onFormatChange: (format: ExportFormat) => void;
  onExport: () => void;
  isExporting: boolean;
  disabled?: boolean;
}

const FORMAT_OPTIONS: readonly {
  id: ExportFormat;
  label: string;
  detail: string;
}[] = [
  { id: "image/jpeg", label: "JPEG", detail: "92% quality" },
  { id: "image/png", label: "PNG", detail: "Lossless" },
];

export function ExportButton({
  crop,
  format,
  onFormatChange,
  onExport,
  isExporting,
  disabled = false,
}: ExportButtonProps) {
  const outputWidth = Math.max(1, Math.round(crop.width));
  const outputHeight = Math.max(1, Math.round(crop.height));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span
            id="export-format-label"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Export Format
          </span>
          <span className="font-mono text-xs text-slate-500">
            {outputWidth} × {outputHeight} px
          </span>
        </div>

        <div
          role="radiogroup"
          aria-labelledby="export-format-label"
          className="grid grid-cols-2 gap-2"
        >
          {FORMAT_OPTIONS.map((opt) => {
            const selected = format === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onFormatChange(opt.id)}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-1 ${
                  selected
                    ? "border-indigo-600 bg-indigo-50/70 text-indigo-950"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span className="text-xs font-semibold">{opt.label}</span>
                <span className="text-[11px] text-slate-500">{opt.detail}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onExport}
        disabled={disabled || isExporting}
        aria-label={`Export cropped headshot as ${format === "image/jpeg" ? "JPEG" : "PNG"} (${outputWidth} by ${outputHeight} pixels)`}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isExporting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Exporting Headshot...
          </>
        ) : (
          <>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export Cropped Image
          </>
        )}
      </button>
    </div>
  );
}
