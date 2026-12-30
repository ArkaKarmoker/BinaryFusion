"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { ResponsiveModal } from "@/components/ResponsiveModal";
import { Button } from "@/components/ui/button";

interface AvatarCropModalProps {
  file: File | null;
  onClose: () => void;
  onCropped: (croppedFile: File) => void;
}

const VIEWPORT_SIZE = 256;
const OUTPUT_SIZE = 400;

function AvatarCropEditor({
  file,
  onClose,
  onCropped,
}: {
  file: File;
  onClose: () => void;
  onCropped: (croppedFile: File) => void;
}) {
  const imgUrl = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(imgUrl), [imgUrl]);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const baseScale = naturalSize
    ? Math.max(VIEWPORT_SIZE / naturalSize.w, VIEWPORT_SIZE / naturalSize.h)
    : 1;
  const displayW = naturalSize ? naturalSize.w * baseScale * zoom : VIEWPORT_SIZE;
  const displayH = naturalSize ? naturalSize.h * baseScale * zoom : VIEWPORT_SIZE;

  const clampOffset = (nx: number, ny: number, z = zoom) => {
    if (!naturalSize) return { x: 0, y: 0 };
    const w = naturalSize.w * baseScale * z;
    const h = naturalSize.h * baseScale * z;
    const maxX = Math.max(0, (w - VIEWPORT_SIZE) / 2);
    const maxY = Math.max(0, (h - VIEWPORT_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nx)),
      y: Math.min(maxY, Math.max(-maxY, ny)),
    };
  };

  const handleZoomChange = (nextZoom: number) => {
    const z = Math.min(3, Math.max(1, nextZoom));
    setZoom(z);
    setOffset((prev) => clampOffset(prev.x, prev.y, z));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.ox + dx, dragStartRef.current.oy + dy));
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleApplyCrop = () => {
    const imgEl = imgRef.current;
    if (!imgEl || !naturalSize) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scaleToCanvas = OUTPUT_SIZE / VIEWPORT_SIZE;
    const drawW = displayW * scaleToCanvas;
    const drawH = displayH * scaleToCanvas;
    const drawX = (OUTPUT_SIZE - drawW) / 2 + offset.x * scaleToCanvas;
    const drawY = (OUTPUT_SIZE - drawH) / 2 + offset.y * scaleToCanvas;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imgEl, drawX, drawY, drawW, drawH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const baseName = file.name.replace(/\.[^.]+$/, "") || "avatar";
        const cropped = new File([blob], `${baseName}-cropped.jpg`, {
          type: "image/jpeg",
        });
        onCropped(cropped);
      },
      "image/jpeg",
      0.9
    );
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
        className="relative overflow-hidden rounded-2xl border border-foreground/25 bg-background select-none touch-none cursor-grab active:cursor-grabbing shadow-inner"
      >
        <img
          ref={imgRef}
          src={imgUrl}
          alt="Crop preview"
          draggable={false}
          onLoad={(e) => {
            const target = e.currentTarget;
            setNaturalSize({ w: target.naturalWidth, h: target.naturalHeight });
          }}
          style={{
            width: displayW,
            height: displayH,
            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
          }}
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
        >
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="border border-white/15" />
          ))}
        </div>
      </div>

      <div className="flex w-full items-center gap-2.5 px-1">
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => handleZoomChange(zoom - 0.15)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <input
          type="range"
          min={1}
          max={3}
          step={0.02}
          value={zoom}
          onChange={(e) => handleZoomChange(Number(e.target.value))}
          aria-label="Zoom level"
          className="flex-1 accent-foreground cursor-pointer"
        />
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => handleZoomChange(zoom + 0.15)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Reset crop"
          onClick={() => {
            setZoom(1);
            setOffset({ x: 0, y: 0 });
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid w-full grid-cols-2 gap-2.5">
        <Button type="button" variant="outline" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" size="md" disabled={!naturalSize} onClick={handleApplyCrop}>
          <Check className="h-4 w-4" />
          Apply Crop
        </Button>
      </div>
    </div>
  );
}

export function AvatarCropModal({ file, onClose, onCropped }: AvatarCropModalProps) {
  return (
    <ResponsiveModal
      open={Boolean(file)}
      onClose={onClose}
      title="Crop Profile Picture"
      subtitle="Drag to reposition and zoom to frame your 1:1 avatar"
      maxWidth="max-w-sm"
    >
      {file && (
        <AvatarCropEditor
          key={`${file.name}-${file.size}-${file.lastModified}`}
          file={file}
          onClose={onClose}
          onCropped={onCropped}
        />
      )}
    </ResponsiveModal>
  );
}
