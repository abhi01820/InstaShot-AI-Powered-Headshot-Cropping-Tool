"use client";

import { useCallback, useEffect, useRef } from "react";
import { moveCrop, resizeCrop } from "@/lib/cropMath";
import type { CropRect, ImageDimensions, ResizeHandle } from "@/types/crop";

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

interface UseCropDragOptions {
  crop: CropRect;
  imageBounds: ImageDimensions;
  scale: number;
  aspectRatio: number | null;
  minNaturalSize: number;
  onCropChange: (nextCrop: CropRect) => void;
}

export function useCropDrag({
  crop,
  imageBounds,
  scale,
  aspectRatio,
  minNaturalSize,
  onCropChange,
}: UseCropDragOptions) {
  const dragSessionRef = useRef<DragSession | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingCropRef = useRef<CropRect | null>(null);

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
    (event: React.PointerEvent<HTMLElement>) => {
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
    (event: React.PointerEvent<HTMLElement>, handle: ResizeHandle) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.focus({ preventScroll: true });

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
    (event: React.PointerEvent<HTMLElement>) => {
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
    (event: React.PointerEvent<HTMLElement>) => {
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

  return {
    startMove,
    startResize,
    handlePointerMove,
    endPointerSession,
  };
}
