"use client";

import { useCallback, useEffect, useState } from "react";
import type { ImageDimensions } from "@/types/crop";

export function useElementSize<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [size, setSize] = useState<ImageDimensions>({ width: 0, height: 0 });

  const ref = useCallback((node: T | null) => {
    setElement(node);
  }, []);

  useEffect(() => {
    if (!element) {
      setSize({ width: 0, height: 0 });
      return;
    }

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      setSize((prev) =>
        Math.abs(prev.width - rect.width) < 0.25 &&
        Math.abs(prev.height - rect.height) < 0.25
          ? prev
          : { width: rect.width, height: rect.height },
      );
    };

    updateSize();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateSize);
      return () => window.removeEventListener("resize", updateSize);
    }

    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [element]);

  return { ref, size };
}
