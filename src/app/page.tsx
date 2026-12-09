"use client";

import { useCallback, useMemo, useState } from "react";
import { AlertCircle, Camera, ShieldCheck } from "lucide-react";
import { CropEditor } from "@/components/CropEditor";
import { Toast } from "@/components/Toast";
import { UploadZone } from "@/components/UploadZone";
import { useImageLoader } from "@/hooks/useImageLoader";
import {
  DEFAULT_ASPECT_RATIO_ID,
  DEFAULT_SUGGESTION_ASPECT_RATIO,
  applyAspectRatio,
  getAspectRatioValue,
  getSuggestedCrop,
} from "@/lib/cropMath";
import { exportCroppedImage } from "@/lib/exportImage";
import { formatFileSize } from "@/lib/fileValidation";
import type {
  AspectRatioId,
  CropRect,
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
  const [suggestedCrop, setSuggestedCrop] = useState<CropRect | null>(null);
  const [aspectRatioId, setAspectRatioId] = useState<AspectRatioId>(
    DEFAULT_ASPECT_RATIO_ID,
  );
  const [exportFormat, setExportFormat] = useState<ExportFormat>("image/jpeg");
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const aspectRatioValue = useMemo(
    () => getAspectRatioValue(aspectRatioId),
    [aspectRatioId],
  );

  const handleFileSelect = useCallback(
    async (file: File) => {
      setExportError(null);
      const loaded = await loadFile(file);
      if (!loaded) {
        return;
      }

      const initialSuggestion = getSuggestedCrop(
        loaded.naturalWidth,
        loaded.naturalHeight,
        DEFAULT_SUGGESTION_ASPECT_RATIO,
      );

      setSuggestedCrop(initialSuggestion);
      setCrop(initialSuggestion);
      setAspectRatioId(DEFAULT_ASPECT_RATIO_ID);
    },
    [loadFile],
  );

  const handleClear = useCallback(() => {
    clearImage();
    setCrop(null);
    setSuggestedCrop(null);
    setAspectRatioId(DEFAULT_ASPECT_RATIO_ID);
    setExportError(null);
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
    if (!suggestedCrop) {
      return;
    }
    setAspectRatioId(DEFAULT_ASPECT_RATIO_ID);
    setCrop(suggestedCrop);
    setExportError(null);
  }, [suggestedCrop]);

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

  return (
    <div className="min-h-screen bg-slate-50">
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
          error={uploadError}
          onFileSelect={(file) => {
            clearError();
            void handleFileSelect(file);
          }}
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

        {image && crop && suggestedCrop ? (
          <CropEditor
            image={image}
            crop={crop}
            suggestedCrop={suggestedCrop}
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
