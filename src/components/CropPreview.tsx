"use client";

import { Eye } from "lucide-react";
import type { CropRect, LoadedImage } from "@/types/crop";

interface CropPreviewProps {
  image: LoadedImage;
  crop: CropRect;
}

const MAX_PREVIEW_WIDTH = 136;
const MAX_PREVIEW_HEIGHT = 136;
const AVATAR_SIZE = 68;

export function CropPreview({ image, crop }: CropPreviewProps) {
  const safeWidth = Math.max(1, crop.width);
  const safeHeight = Math.max(1, crop.height);

  // Rectangular preview preserves exact crop aspect ratio.
  const rectScale = Math.min(
    MAX_PREVIEW_WIDTH / safeWidth,
    MAX_PREVIEW_HEIGHT / safeHeight,
  );
  const rectFrameWidth = safeWidth * rectScale;
  const rectFrameHeight = safeHeight * rectScale;

  // Circular avatar preview covers the circle with the centered portion of the crop.
  const avatarScale = Math.max(AVATAR_SIZE / safeWidth, AVATAR_SIZE / safeHeight);
  const cropCenterX = crop.x + safeWidth / 2;
  const cropCenterY = crop.y + safeHeight / 2;
  const avatarOffsetX = AVATAR_SIZE / 2 - cropCenterX * avatarScale;
  const avatarOffsetY = AVATAR_SIZE / 2 - cropCenterY * avatarScale;

  return (
    <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Eye className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          Live Preview
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          {Math.round(safeWidth)} × {Math.round(safeHeight)} px
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        {/* Exact rectangular export preview */}
        <div className="flex flex-1 flex-col items-center gap-1.5">
          <div className="flex h-[144px] w-full items-center justify-center rounded-lg border border-slate-200/80 bg-white p-1.5">
            <div
              aria-label="Live rectangular crop preview"
              style={{
                width: `${rectFrameWidth}px`,
                height: `${rectFrameHeight}px`,
              }}
              className="relative overflow-hidden rounded-sm bg-slate-200 shadow-xs"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.objectUrl}
                alt={`Cropped preview of ${image.fileName}`}
                draggable={false}
                style={{
                  width: `${image.naturalWidth * rectScale}px`,
                  height: `${image.naturalHeight * rectScale}px`,
                  maxWidth: "none",
                  transform: `translate3d(${-crop.x * rectScale}px, ${-crop.y * rectScale}px, 0)`,
                  transformOrigin: "top left",
                }}
                className="pointer-events-none block select-none"
              />
            </div>
          </div>
          <span className="text-[11px] font-medium text-slate-500">Export</span>
        </div>

        {/* Circular profile avatar preview */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex h-[144px] items-center justify-center">
            <div
              aria-label="Live circular avatar preview"
              style={{
                width: `${AVATAR_SIZE}px`,
                height: `${AVATAR_SIZE}px`,
              }}
              className="relative overflow-hidden rounded-full border-2 border-white bg-slate-200 shadow-sm ring-1 ring-slate-200"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.objectUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{
                  width: `${image.naturalWidth * avatarScale}px`,
                  height: `${image.naturalHeight * avatarScale}px`,
                  maxWidth: "none",
                  transform: `translate3d(${avatarOffsetX}px, ${avatarOffsetY}px, 0)`,
                  transformOrigin: "top left",
                }}
                className="pointer-events-none block select-none"
              />
            </div>
          </div>
          <span className="text-[11px] font-medium text-slate-500">Avatar</span>
        </div>
      </div>
    </div>
  );
}
