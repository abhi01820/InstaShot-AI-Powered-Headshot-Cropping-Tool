"use client";

import { useCallback, useRef } from "react";
import { ASPECT_RATIO_OPTIONS } from "@/lib/cropMath";
import type { AspectRatioId } from "@/types/crop";

interface AspectRatioToggleProps {
  value: AspectRatioId;
  onChange: (next: AspectRatioId) => void;
}

export function AspectRatioToggle({ value, onChange }: AspectRatioToggleProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      const total = ASPECT_RATIO_OPTIONS.length;
      let nextIndex: number | null = null;

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = (index + 1) % total;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = (index - 1 + total) % total;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = total - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        const option = ASPECT_RATIO_OPTIONS[nextIndex];
        if (option) {
          onChange(option.id);
          buttonRefs.current[nextIndex]?.focus();
        }
      }
    },
    [onChange],
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span
          id="aspect-ratio-label"
          className="text-xs font-semibold uppercase tracking-wider text-slate-500"
        >
          Aspect Ratio
        </span>
        <span className="text-xs text-slate-400">
          {value === "free" ? "Unlocked" : "Locked"}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-labelledby="aspect-ratio-label"
        className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 p-1"
      >
        {ASPECT_RATIO_OPTIONS.map((option, index) => {
          const isSelected = option.id === value;
          return (
            <button
              key={option.id}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${option.label} — ${option.description}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onChange(option.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-1 ${
                isSelected
                  ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
