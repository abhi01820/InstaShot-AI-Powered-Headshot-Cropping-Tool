"use client";

import { useEffect, useRef, useState } from "react";

interface UseWindowFileDropOptions {
  onFileDrop: (file: File) => void;
  onMultipleFiles: (count: number) => void;
}

function hasDraggedFiles(event: DragEvent): boolean {
  const types = event.dataTransfer?.types;
  if (!types) {
    return false;
  }
  return Array.from(types).includes("Files");
}

/**
 * Listens for file drag-and-drop across the entire browser window so users can
 * drop a replacement photo anywhere on the page (not just the upload card).
 */
export function useWindowFileDrop({
  onFileDrop,
  onMultipleFiles,
}: UseWindowFileDropOptions): boolean {
  const [isDraggingOverWindow, setIsDraggingOverWindow] = useState(false);
  const dragDepthRef = useRef(0);
  const onFileDropRef = useRef(onFileDrop);
  const onMultipleFilesRef = useRef(onMultipleFiles);

  useEffect(() => {
    onFileDropRef.current = onFileDrop;
  }, [onFileDrop]);

  useEffect(() => {
    onMultipleFilesRef.current = onMultipleFiles;
  }, [onMultipleFiles]);

  useEffect(() => {
    const resetDrag = () => {
      dragDepthRef.current = 0;
      setIsDraggingOverWindow(false);
    };

    const handleDragEnter = (event: DragEvent) => {
      if (!hasDraggedFiles(event)) {
        return;
      }
      event.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingOverWindow(true);
    };

    const handleDragOver = (event: DragEvent) => {
      if (!hasDraggedFiles(event)) {
        return;
      }
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!hasDraggedFiles(event)) {
        return;
      }
      event.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDraggingOverWindow(false);
      }
    };

    const handleDrop = (event: DragEvent) => {
      if (!hasDraggedFiles(event)) {
        return;
      }
      event.preventDefault();
      resetDrag();

      const files = event.dataTransfer?.files;
      if (!files || files.length === 0) {
        return;
      }
      if (files.length > 1) {
        onMultipleFilesRef.current(files.length);
        return;
      }

      const singleFile = files[0];
      if (singleFile) {
        onFileDropRef.current(singleFile);
      }
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);
    window.addEventListener("dragend", resetDrag);
    window.addEventListener("blur", resetDrag);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("dragend", resetDrag);
      window.removeEventListener("blur", resetDrag);
    };
  }, []);

  return isDraggingOverWindow;
}
