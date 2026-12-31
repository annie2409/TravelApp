'use client';

import { useLayoutEffect, useRef } from 'react';
import { clampCrop, drawCrop, loadPhoto, type Crop } from '@/lib/profilePhoto';
import Avatar from './Avatar';

type Props = {
  name: string;
  avatar?: string | null;
  photo?: Crop | null;
  disabled: boolean;
  onChange: (photo: Crop | null | undefined) => void;
  onBusy: (busy: boolean) => void;
  onError: (message: string) => void;
};

export default function ProfilePhotoEditor({ name, avatar, photo: crop, disabled, onChange, onBusy, onError }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; start: Crop } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hasPhoto = crop === undefined ? Boolean(avatar) : Boolean(crop);

  useLayoutEffect(() => {
    if (canvas.current && crop) drawCrop(canvas.current, crop);
  }, [crop]);

  function apply(next: Crop) {
    onChange(clampCrop(next));
  }

  async function choose(file: File) {
    onBusy(true);
    try {
      apply(await loadPhoto(file));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not open that image.');
    } finally {
      onBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {crop ? (
        <>
          <canvas
            ref={canvas} width={320} height={320}
            className="h-40 w-40 cursor-grab touch-none select-none rounded-full focus-visible:rounded-full focus-visible:outline-offset-4 active:cursor-grabbing"
            role="img"
            aria-label="Profile photo preview"
            aria-describedby="photo-move"
            tabIndex={disabled ? -1 : 0}
            onPointerDown={e => {
              if (disabled || !e.isPrimary) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, start: crop };
            }}
            onPointerMove={e => {
              if (disabled || !drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const { x, y, start } = drag.current;
              const size = e.currentTarget.clientWidth;
              apply({ ...start, x: start.x + (e.clientX - x) / size, y: start.y + (e.clientY - y) / size });
            }}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={e => {
              if (disabled || !e.key.startsWith('Arrow')) return;
              e.preventDefault();
              const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
              const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
              apply({ ...crop, x: crop.x + dx * 0.05, y: crop.y + dy * 0.05 });
            }}
          />
          <p id="photo-move" className="text-xs text-[var(--text-muted)]">Drag or use arrow keys to reposition</p>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            Zoom
            <input type="range" min={1} max={3} step={0.05} value={crop.zoom} disabled={disabled}
              onChange={e => {
                const zoom = Number(e.target.value);
                apply({ ...crop, zoom, x: crop.x * zoom / crop.zoom, y: crop.y * zoom / crop.zoom });
              }} />
          </label>
        </>
      ) : <Avatar name={name} avatar={hasPhoto ? avatar : null} size="profile" />}

      <input type="file" ref={input} hidden aria-label="Profile photo" accept="image/jpeg,image/png,image/webp"
        disabled={disabled} onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void choose(file);
        }} />
      <div className="flex flex-wrap justify-center gap-1">
        <button type="button" className="btn-soft min-h-11" disabled={disabled} onClick={() => input.current?.click()}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          {hasPhoto ? 'Change photo' : 'Upload photo'}
        </button>
        {crop !== undefined ? (
          <button type="button" className="btn-ghost min-h-11" disabled={disabled} onClick={() => onChange(undefined)}>Undo</button>
        ) : avatar ? (
          <button type="button" className="btn-ghost min-h-11" disabled={disabled} onClick={() => onChange(null)}>Remove photo</button>
        ) : null}
      </div>
      <p className="text-xs text-[var(--text-muted)]">
        {crop === null ? 'Your photo will be removed when you save.' : 'JPG, PNG or WebP up to 10 MB'}
      </p>
    </div>
  );
}
