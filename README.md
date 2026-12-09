# InstaShot — AI-Powered Headshot Cropping Tool

A focused, single-page Next.js (App Router) application where users upload a portrait photo, receive a deterministic AI-suggested headshot crop, fine-tune the framing at 60 fps, and export the exact cropped image client-side via the HTML Canvas API.

---

## How to Run

### Prerequisites
- Node.js 18+ (tested on Node 22)
- npm 9+

### Commands
```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification Commands
```bash
npm test        # Run Vitest unit tests (cropMath + fileValidation)
npm run typecheck
npm run lint
npm run build
```

---

## Architecture & File Structure

```text
src/
├── app/
│   ├── globals.css          # Tailwind v4 base styles
│   ├── layout.tsx           # Root font & page metadata
│   └── page.tsx             # Single-page studio orchestration
├── components/
│   ├── AspectRatioToggle.tsx # Accessible WAI-ARIA radiogroup (Free, 1:1, 3:4, 4:5)
│   ├── CropEditor.tsx        # Responsive editor stage + side/stacked control panel
│   ├── CropOverlay.tsx       # Custom 60 fps Pointer Events + keyboard crop overlay
│   ├── ExportButton.tsx      # JPEG/PNG format selector + Canvas export trigger
│   ├── Toast.tsx             # aria-live status/alert notifications
│   └── UploadZone.tsx        # Drag-and-drop + picker + thumbnail preview + inline errors
├── hooks/
│   ├── useElementSize.ts     # ResizeObserver for accurate display-to-natural scaling
│   └── useImageLoader.ts     # File validation, object URL lifecycle, decode error handling
├── lib/
│   ├── cropMath.ts           # Pure deterministic AI suggestion & geometry math (no React)
│   ├── exportImage.ts        # HTML Canvas cropping in natural pixels + toBlob download
│   ├── fileValidation.ts     # MIME type (JPEG/PNG/WebP) & 10 MB size checks
│   └── __tests__/            # Vitest unit tests
└── types/
    └── crop.ts               # Strict TypeScript definitions (no `any`)
```

---

## Key Design Decisions

### 1. Custom Pointer Events Crop Overlay vs. Third-Party Library
I built a custom crop overlay using **Pointer Events (`setPointerCapture`)** and **`requestAnimationFrame`** instead of wrapping `react-image-crop` or `Cropper.js`, because it eliminates extra bundle overhead, prevents stale-closure scaling drift, and gives full control over keyboard accessibility and GPU-composited `translate3d` positioning.

### 2. Deterministic AI Crop Heuristic (`src/lib/cropMath.ts`)
`getSuggestedCrop(imageWidth, imageHeight, aspectRatio = 3 / 4)` is a pure, framework-agnostic function:
1. Computes the largest rectangle matching `aspectRatio` (default `3:4`) that fits inside `(imageWidth, imageHeight)`.
2. Centers it horizontally: `x = (imageWidth - width) / 2`.
3. Positions it in the upper-center third vertically where a subject's head and shoulders typically sit:
   `y = clamp((imageHeight - height) / 3, 0, imageHeight - height)`.

When the user edits the crop, a dashed ghost outline remains over the original AI suggestion so the recommendation stays visible, and **Reset to AI Suggestion** snaps both the rectangle and the aspect ratio (`3:4`) back to the recommendation.

### 3. Exact Coordinate Mapping (Display ↔ Natural Pixels)
Canonical crop state is always stored in **natural image pixels** (`img.naturalWidth × img.naturalHeight`), never CSS display pixels:
- `useElementSize` observes the rendered `<img>` element with `ResizeObserver` to compute `scale = displayedWidth / naturalWidth`.
- Pointer deltas are divided by `scale` (`deltaNatural = deltaClient / scale`) relative to the `pointerdown` snapshot, preventing cumulative clamping drift when dragging near image boundaries.
- Display coordinates are derived on render via `naturalToDisplayRect(crop, scale)` and positioned with `transform: translate3d(...)`.
- On export, `ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)` reads directly from natural pixel coordinates, guaranteeing pixel-exact exports regardless of viewport size.

### 4. Memory & Error Handling
- `useImageLoader` creates `URL.createObjectURL(file)`, verifies image decoding via `img.onload` + `img.decode()`, and immediately revokes superseded or failed object URLs (and cleans up on unmount).
- Invalid MIME types, empty files, files over 10 MB, decode failures, and Canvas export errors all surface explicit, `aria-live` inline alerts and/or toasts without failing silently.

---

## Trade-offs & Future Improvements

- **Heuristic vs. On-Device Face Detection:** The deterministic upper-center third heuristic is instant, zero-dependency, and predictable, though an off-center portrait requires manual dragging. With more time, I would layer an optional WebAssembly/WebGPU face-bounding-box detector (e.g., MediaPipe Face Detection) with the current deterministic function as an instant fallback.
- **Fine-Grained Drag Re-renders:** Pointer moves are throttled with `requestAnimationFrame` (60 fps) and sibling components are memoized; for ultra-high-refresh-rate displays, intermediate frames could bypass React state entirely and update DOM transforms directly until `pointerup`.
- **Additional Polish with More Time:** Zoom/pan inside the stage for high-resolution photos, live circular avatar preview alongside the rectangular crop, and EXIF orientation inspection if needed on older browsers.
