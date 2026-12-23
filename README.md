# InstaShot — AI-Powered Headshot Cropping Tool

- **Live Demo:** `[ADD_LIVE_DEMO_URL]`
- **Screen Recording (upload → suggestion → move → resize → live preview → export):** `[ADD_SCREEN_RECORDING_URL]`

> **Before submitting:** replace the two placeholders above with your deployed app URL and a short recording showing upload, AI suggestion, moving, resizing, live preview, and export.

A focused, single-page Next.js (App Router) application where users upload a portrait photo, receive an AI-suggested headshot crop, fine-tune the framing with mouse/touch/keyboard while watching a live preview, and export the exact cropped image client-side via the HTML Canvas API.

---

## How to Run

### Tested Environment
- Node.js `v22.18.0`
- npm `11.21.0`

### Commands
```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification Commands
```bash
npm test          # Vitest unit tests (cropMath, fileValidation, cropKeyboard, exportImage)
npm run typecheck # TypeScript strict check
npm run lint      # ESLint
npm run build     # Production Next.js build
```

---

## Architecture & File Structure

```text
src/
├── app/
│   ├── globals.css            # Tailwind v4 base styles
│   ├── layout.tsx             # Root HTML shell & page metadata (Tailwind default font-sans)
│   └── page.tsx               # Single-page orchestration, window drop overlay, suggestions & export
├── components/
│   ├── AspectRatioToggle.tsx  # Accessible WAI-ARIA radiogroup (Free, 1:1, 3:4, 4:5)
│   ├── CropEditor.tsx         # Responsive editor stage + live preview & controls panel
│   ├── CropHandles.tsx        # 8 focusable corner/edge resize handles (pointer + keyboard)
│   ├── CropOverlay.tsx        # Thin overlay combining scrim, suggestion outline, box & handles
│   ├── CropPreview.tsx        # Live rectangular export preview + circular avatar preview
│   ├── ExportButton.tsx       # JPEG/PNG format selector + Canvas export trigger
│   ├── Toast.tsx              # aria-live status/alert notifications
│   └── UploadZone.tsx         # File picker, thumbnail summary, replace/clear, inline errors
├── hooks/
│   ├── useCropDrag.ts         # Pointer Events (setPointerCapture) + rAF-batched drag logic
│   ├── useElementSize.ts      # ResizeObserver for accurate display-to-natural scaling
│   ├── useImageLoader.ts      # File & dimension validation, object URL lifecycle, decode errors
│   └── useWindowFileDrop.ts   # Page-wide drag-and-drop & multi-file drop rejection
├── lib/
│   ├── cropKeyboard.ts        # Pure keyboard logic for crop box and all 8 resize handles
│   ├── cropMath.ts            # Pure shape-aware suggestion, face-box framing & crop geometry
│   ├── exportImage.ts         # HTML Canvas cropping in natural pixels + toBlob download
│   ├── faceDetection.ts       # Optional browser FaceDetector API with heuristic fallback
│   ├── fileValidation.ts      # MIME type, 10 MB size, 8192 px / 40 MP limits & drop messages
│   └── __tests__/
│       ├── cropKeyboard.test.ts
│       ├── cropMath.test.ts
│       ├── exportImage.test.ts
│       └── fileValidation.test.ts
└── types/
    └── crop.ts                # Strict TypeScript definitions (no `any`)
```

---

## Key Design Decisions

### 1. Custom Pointer Events Crop Overlay (Split Into Small Modules)
Instead of wrapping a third-party cropping library, the overlay uses **Pointer Events (`setPointerCapture`)** and **`requestAnimationFrame`** batching with GPU-composited `translate3d` positioning. Logic is split into:
- `useCropDrag.ts` — pointer session state and `requestAnimationFrame` update scheduling.
- `cropKeyboard.ts` — pure, unit-tested keyboard math for moving/resizing the crop box and individually focused resize handles.
- `CropHandles.tsx` — 8 keyboard-focusable handles rendered **outside** the `overflow-hidden` scrim layer so handles remain fully visible and grabbable even when the box touches any photo edge.
- `CropOverlay.tsx` — thin declarative wrapper connecting the layers.

### 2. Shape-Aware Suggestion + Optional Local Face Detection
`suggestHeadshotCrop()` first attempts local face detection using the browser's built-in Shape Detection API (`window.FaceDetector`) when supported (zero external dependencies, no uploads). When a face bounding box is detected, `computeCropFromFaceBox()` scales the crop so the face height fills ~44% of the crop height and sits centered horizontally with its center ~38% from the top.

If `FaceDetector` is unavailable, finds no face, or throws, it falls back deterministically to `getSuggestedCrop(imageWidth, imageHeight, 3 / 4)`:
1. Computes the largest `3:4` rectangle fitting inside the image.
2. Classifies the image orientation from `width / height` and applies a tighter headshot `fillFactor` and upper `verticalBias`:
   - **Very tall portrait** (`ratio < 0.65`): `fillFactor = 0.60`, `verticalBias = 0.14`
   - **Portrait** (`ratio < 0.90`): `fillFactor = 0.65`, `verticalBias = 0.18`
   - **Square** (`0.90 ≤ ratio ≤ 1.15`): `fillFactor = 0.72`, `verticalBias = 0.22`
   - **Landscape** (`ratio > 1.15`): `fillFactor = 0.78`, `verticalBias = 0.20`
3. Centers horizontally and places the vertical slack using `verticalBias` so the subject's head stays in the upper region.

Sample fallback outputs verified in `cropMath.test.ts` (all `3:4`):

| Photo Size | Orientation | Suggested Crop (W × H) | Position (X, Y) |
| --- | --- | --- | --- |
| `1200 × 1500` | Portrait | `731 × 975` | `(234, 95)` |
| `1000 × 2000` | Portrait (tall) | `600 × 800` | `(200, 168)` |
| `1000 × 1000` | Square | `540 × 720` | `(230, 62)` |
| `1920 × 1080` | Landscape | `632 × 842` | `(644, 48)` |

### 3. Exact Coordinate Mapping (Display ↔ Natural Pixels)
Canonical crop state is always stored in **natural image pixels** (`img.naturalWidth × img.naturalHeight`), never CSS display pixels:
- `useElementSize` observes the rendered `<img>` with `ResizeObserver` to compute `scale = displayedWidth / naturalWidth`.
- Pointer deltas are converted back to natural pixels relative to the `pointerdown` snapshot (`deltaNatural = deltaClient / scale`), avoiding clamping drift near edges.
- Display coordinates are derived on render via `naturalToDisplayRect(crop, scale)`.
- `CropPreview` uses the same natural coordinates to show a real-time rectangular export preview and circular avatar preview.
- On export, `ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)` reads directly from natural pixels, so the exported image matches the selection regardless of viewport size.

### 4. Validation, Page-Wide Drop & Memory Safety
- **File & dimension checks:** Accepts JPEG/PNG/WebP up to **10 MB**, and after decoding verifies max **8192 px** per side and **40 MP** total pixels to guard against small-file decompression bombs.
- **Page-wide drag-and-drop:** `useWindowFileDrop` listens on `window` so dropping a new photo anywhere on the page replaces the current one.
- **Multi-file drop message:** Dropping more than one file shows an inline alert and toast asking for one photo at a time.
- **Object URL cleanup:** `useImageLoader` revokes superseded or failed object URLs immediately and on unmount; `exportImage` revokes download blob URLs after download initiation.

---

## Trade-offs & Future Improvements

- **Browser `FaceDetector` availability:** The built-in Shape Detection API keeps bundle size at zero and runs fully locally, but it is only supported in select browsers/platforms; elsewhere the shape-aware heuristic fallback is used automatically. Adding an optional client-side model (e.g., MediaPipe) would improve off-center framing across all browsers at the cost of bundle/download size.
- **Unit vs. E2E testing:** Unit tests cover crop math, suggestion sizing across orientations, file/dimension validation, keyboard controls, and Canvas export (with mocked browser APIs). Adding Playwright E2E tests would additionally verify real browser drag-and-drop and visual handle rendering.
