"use client";

import { useCallback, useId, useRef, useState } from "react";
import { AlertCircle, ImagePlus, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { formatFileSize } from "@/lib/fileValidation";
import type { LoadedImage } from "@/types/crop";

interface UploadZoneProps {
  image: LoadedImage | null;
  isLoading: boolean;
  error: string | null;
  onFileSelect: (file: File) => void;
  onClear: () => void;
}

export function UploadZone({
  image,
  isLoading,
  error,
  onFileSelect,
  onClear,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const dragDepthRef = useRef(0);
  const errorId = useId();
  const helperId = useId();

  const openFilePicker = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        onFileSelect(file);
      }
      // Reset input value so selecting the same file again still triggers onChange.
      event.target.value = "";
    },
    [onFileSelect],
  );

  const handleDragEnter = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragActive(true);
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      dragDepthRef.current = 0;
      setIsDragActive(false);

      const file = event.dataTransfer.files?.[0];
      if (file) {
        onFileSelect(file);
      }
    },
    [onFileSelect],
  );

  const handleDropZoneKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openFilePicker();
      }
    },
    [openFilePicker],
  );

  return (
    <section aria-label="Portrait photo upload" className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Choose portrait image file"
        aria-describedby={error ? `${helperId} ${errorId}` : helperId}
      />

      {!image ? (
        <div
          role="button"
          tabIndex={0}
          onClick={openFilePicker}
          onKeyDown={handleDropZoneKeyDown}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="Upload portrait photo by dropping a file or pressing Enter to browse"
          aria-describedby={error ? `${helperId} ${errorId}` : helperId}
          className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 sm:py-16 ${
            isDragActive
              ? "border-indigo-500 bg-indigo-50/70"
              : "border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/80"
          }`}
        >
          <div
            className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border shadow-xs transition-colors ${
              isDragActive
                ? "border-indigo-200 bg-indigo-100 text-indigo-700"
                : "border-slate-200 bg-slate-50 text-slate-600 group-hover:border-indigo-200 group-hover:bg-indigo-50 group-hover:text-indigo-600"
            }`}
          >
            <UploadCloud className="h-7 w-7" aria-hidden="true" />
          </div>

          <h2 className="text-base font-semibold text-slate-900">
            {isLoading
              ? "Reading portrait image..."
              : isDragActive
                ? "Drop your portrait photo here"
                : "Drag and drop a portrait photo"}
          </h2>

          <p id={helperId} className="mt-1.5 max-w-md text-sm text-slate-500">
            Accepts JPEG, PNG, or WebP up to 10 MB. Runs 100% locally in your
            browser.
          </p>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openFilePicker();
            }}
            disabled={isLoading}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            Choose Photo
          </button>
        </div>
      ) : (
        <div
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-3 shadow-xs transition-colors ${
            isDragActive
              ? "border-indigo-500 bg-indigo-50/50"
              : "border-slate-200"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {/* Immediate thumbnail preview of the selected photo */}
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.objectUrl}
                alt={`Thumbnail preview of ${image.fileName}`}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {image.fileName}
              </p>
              <p id={helperId} className="mt-0.5 text-xs text-slate-500">
                {image.naturalWidth} × {image.naturalHeight} px ·{" "}
                {formatFileSize(image.fileSize)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openFilePicker}
              disabled={isLoading}
              aria-label="Replace current photo"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Replace
            </button>
            <button
              type="button"
              onClick={onClear}
              aria-label="Remove current photo"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>
      )}

      {error ? (
        <div
          id={errorId}
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      ) : null}
    </section>
  );
}
