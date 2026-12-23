"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { AlertCircle, Camera, ShieldCheck, UploadCloud } from "lucide-react";
import { CropEditor } from "@/components/CropEditor";
import { Toast } from "@/components/Toast";
import { UploadZone } from "@/components/UploadZone";
import { useImageLoader } from "@/hooks/useImageLoader";
import { useWindowFileDrop } from "@/hooks/useWindowFileDrop";
import {
  DEFAULT_ASPECT_RATIO_ID,
  DEFAULT_SUGGESTION_ASPECT_RATIO,
  applyAspectRatio,
  getAspectRatioValue,
} from "@/lib/cropMath";
import { exportCroppedImage } from "@/lib/exportImage";
import { suggestHeadshotCrop } from "@/lib/faceDetection";
import { formatFileSize, getMultipleFilesError } from "@/lib/fileValidation";
import type {
  AspectRatioId,
  CropRect,
  CropSuggestion,
  ExportFormat,
  ToastMessage,
} from "@/types/crop";

export default function HomePage() {
  const {
    image,
    isLoading,
    error: uploadError,
    loadFile,
    clearImage,
    clearError,
  } = useImageLoader();

  const [crop, setCrop] = useState<CropRect | null>(null);
  const [suggestion, setSuggestion] = useState<CropSuggestion | null>(null);
  const [aspectRatioId, setAspectRatioId] = useState<AspectRatioId>(
    DEFAULT_ASPECT_RATIO_ID,
  );
  const [exportFormat, setExportFormat] = useState<ExportFormat>("image/jpeg");
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const suggestionRequestIdRef = useRef(0);

  const aspectRatioValue = useMemo(
    () => getAspectRatioValue(aspectRatioId),
    [aspectRatioId],
  );

  const handleFileSelect = useCallback(
    async (file: File) => {
      clearError();
      setDropError(null);
      setExportError(null);
      const requestId = ++suggestionRequestIdRef.current;

      const loaded = await loadFile(file);
      if (!loaded || requestId !== suggestionRequestIdRef.current) {
        return;
      }

      const initialSuggestion = await suggestHeadshotCrop(
        loaded.objectUrl,
        loaded.naturalWidth,
        loaded.naturalHeight,
        DEFAULT_SUGGESTION_ASPECT_RATIO,
      );

      if (requestId !== suggestionRequestIdRef.current) {
        return;
      }

      setSuggestion(initialSuggestion);
      setCrop(initialSuggestion.crop);
      setAspectRatioId(DEFAULT_ASPECT_RATIO_ID);
    },
    [clearError, loadFile],
  );

  const handleMultipleFiles = useCallback((count: number) => {
    const message = getMultipleFilesError(count);
    setDropError(message);
    setToast({
      id: String(Date.now()),
      variant: "error",
      title: "One photo at a time",
      description: message,
    });
  }, []);

  const isDraggingOverWindow = useWindowFileDrop({
    onFileDrop: (file) => {
      void handleFileSelect(file);
    },
    onMultipleFiles: handleMultipleFiles,
  });

  const handleClear = useCallback(() => {
    suggestionRequestIdRef.current += 1;
    clearImage();
    setCrop(null);
    setSuggestion(null);
    setAspectRatioId(DEFAULT_ASPECT_RATIO_ID);
    setExportError(null);
    setDropError(null);
  }, [clearImage]);

  const handleAspectRatioChange = useCallback(
    (nextId: AspectRatioId) => {
      setAspectRatioId(nextId);
      if (!image || !crop) {
        return;
      }
      const ratio = getAspectRatioValue(nextId);
      setCrop((prev) =>
        prev
          ? applyAspectRatio(
              prev,
              ratio,
              { width: image.naturalWidth, height: image.naturalHeight },
              24,
            )
          : prev,
      );
    },
    [crop, image],
  );

  const handleResetToSuggestion = useCallback(() => {
    if (!suggestion) {
      return;
    }
    setAspectRatioId(DEFAULT_ASPECT_RATIO_ID);
    setCrop(suggestion.crop);
    setExportError(null);
  }, [suggestion]);

  const handleExport = useCallback(async () => {
    if (!image || !crop) {
      return;
    }

    setIsExporting(true);
    setExportError(null);

    try {
      const result = await exportCroppedImage({
        objectUrl: image.objectUrl,
        crop,
        format: exportFormat,
        fileName: image.fileName,
        jpegQuality: 0.92,
      });

      setToast({
        id: String(Date.now()),
        variant: "success",
        title: "Headshot exported",
        description: `Downloaded ${result.outputFileName} (${result.width} × ${result.height} px, ${formatFileSize(result.byteSize)}).`,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Export failed due to an unexpected Canvas error.";
      setExportError(message);
      setToast({
        id: String(Date.now()),
        variant: "error",
        title: "Export failed",
        description: message,
      });
    } finally {
      setIsExporting(false);
    }
  }, [crop, exportFormat, image]);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const displayedUploadError = dropError ?? uploadError;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Full-viewport visual feedback while dragging a file anywhere over the page */}
      {isDraggingOverWindow ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-indigo-950/35 p-6 backdrop-blur-[2px]"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-indigo-400 bg-white/95 px-10 py-8 text-center shadow-2xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <UploadCloud className="h-7 w-7" />
            </div>
            <p className="text-base font-semibold text-slate-900">
              {image
                ? "Drop a photo anywhere to replace"
                : "Drop your portrait photo anywhere"}
            </p>
            <p className="text-xs text-slate-500">
              One JPEG, PNG, or WebP file at a time
            </p>
          </div>
        </div>
      ) : null}

      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                InstaShot Headshot Cropper
              </h1>
              <p className="text-xs text-slate-500">
                AI-suggested portrait framing with exact client-side Canvas
                export
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Processed locally in browser</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <UploadZone
          image={image}
          isLoading={isLoading}
          isDragActive={isDraggingOverWindow}
          error={displayedUploadError}
          onFileSelect={(file) => {
            void handleFileSelect(file);
          }}
          onMultipleFiles={handleMultipleFiles}
          onClear={handleClear}
        />

        {exportError ? (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>{exportError}</span>
          </div>
        ) : null}

        {image && crop && suggestion ? (
          <CropEditor
            image={image}
            crop={crop}
            suggestion={suggestion}
            aspectRatioId={aspectRatioId}
            aspectRatioValue={aspectRatioValue}
            exportFormat={exportFormat}
            isExporting={isExporting}
            onCropChange={setCrop}
            onAspectRatioChange={handleAspectRatioChange}
            onResetToSuggestion={handleResetToSuggestion}
            onExportFormatChange={setExportFormat}
            onExport={() => {
              void handleExport();
            }}
          />
        ) : null}
      </main>

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
