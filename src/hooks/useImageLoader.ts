"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  validateImageDimensions,
  validateImageFile,
} from "@/lib/fileValidation";
import type { LoadedImage } from "@/types/crop";

interface UseImageLoaderResult {
  image: LoadedImage | null;
  isLoading: boolean;
  error: string | null;
  loadFile: (file: File) => Promise<LoadedImage | null>;
  clearImage: () => void;
  clearError: () => void;
}

function decodeImageDimensions(
  objectUrl: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();

    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        reject(
          new Error(
            "Unable to decode this image. The file may be corrupted or truncated.",
          ),
        );
        return;
      }

      const dimensionCheck = validateImageDimensions(
        img.naturalWidth,
        img.naturalHeight,
      );
      if (!dimensionCheck.valid) {
        reject(new Error(dimensionCheck.error));
        return;
      }

      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };

    img.onerror = () => {
      reject(
        new Error(
          "Could not decode this image. Please verify it is a valid JPEG, PNG, or WebP file.",
        ),
      );
    };

    img.src = objectUrl;
  });
}

export function useImageLoader(): UseImageLoaderResult {
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeActiveUrl();
    };
  }, [revokeActiveUrl]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearImage = useCallback(() => {
    requestIdRef.current += 1;
    revokeActiveUrl();
    setImage(null);
    setError(null);
    setIsLoading(false);
  }, [revokeActiveUrl]);

  const loadFile = useCallback(
    async (file: File): Promise<LoadedImage | null> => {
      const validation = validateImageFile(file);
      if (!validation.valid) {
        setError(validation.error);
        return null;
      }

      const currentRequestId = ++requestIdRef.current;
      setIsLoading(true);
      setError(null);

      const candidateUrl = URL.createObjectURL(file);

      try {
        const { width, height } = await decodeImageDimensions(candidateUrl);

        if (currentRequestId !== requestIdRef.current) {
          URL.revokeObjectURL(candidateUrl);
          return null;
        }

        revokeActiveUrl();
        activeUrlRef.current = candidateUrl;

        const loaded: LoadedImage = {
          objectUrl: candidateUrl,
          fileName: file.name,
          fileSize: file.size,
          mimeType: validation.mimeType,
          naturalWidth: width,
          naturalHeight: height,
        };

        setImage(loaded);
        setIsLoading(false);
        return loaded;
      } catch (err) {
        URL.revokeObjectURL(candidateUrl);
        if (currentRequestId === requestIdRef.current) {
          setError(
            err instanceof Error
              ? err.message
              : "An unexpected error occurred while reading the image.",
          );
          setIsLoading(false);
        }
        return null;
      }
    },
    [revokeActiveUrl],
  );

  return {
    image,
    isLoading,
    error,
    loadFile,
    clearImage,
    clearError,
  };
}
