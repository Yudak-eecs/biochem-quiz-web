import React, { useEffect, useId, useRef } from 'react';
import { X, CaretLeft, CaretRight, PushPin } from '@phosphor-icons/react';
import type { SlideItem } from '../types';
import { cleanLeadingEmoji, renderRichText } from '../utils/richText';

interface SlideLightboxProps {
  slides: SlideItem[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export const SlideLightbox: React.FC<SlideLightboxProps> = ({
  slides,
  activeIndex,
  onClose,
  onNavigate,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const slide = activeIndex !== null ? slides[activeIndex] ?? null : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeIndex !== null && slide) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeIndex, slide]);

  // Safari fallback for closedby="any" light-dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    const hasClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    if (!hasClosedBy) {
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!hasClosedBy) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
    };
  }, [onClose]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onNavigate(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && activeIndex < slides.length - 1) {
        onNavigate(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, slides.length, onNavigate]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="w-[min(94vw,68rem)]"
    >
      {slide && activeIndex !== null && (
        <div className="flex flex-col">
          {/* Header */}
          <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center whitespace-nowrap rounded-md bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                  Ch.{slide.chapterNum} Slide {slide.page}
                </span>
                {slide.role && (
                  <span className="inline-flex items-center whitespace-nowrap rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                    {slide.role}
                  </span>
                )}
                {slide.linkedQuestions.map((qId) => (
                  <span
                    key={qId}
                    className="inline-flex items-center whitespace-nowrap rounded-md border border-[var(--border-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--text-secondary)]"
                  >
                    {qId}
                  </span>
                ))}
              </div>
              <h2
                id={titleId}
                className="text-sm font-semibold leading-snug text-[var(--text-primary)] sm:text-base"
              >
                {cleanLeadingEmoji(slide.caption)}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="關閉投影片預覽"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <X size={18} weight="bold" aria-hidden="true" />
            </button>
          </div>

          {/* Image Stage */}
          <div className="relative bg-[var(--bg-canvas)] p-3 sm:p-5">
            <img
              src={`./slides/${slide.file}`}
              alt={cleanLeadingEmoji(slide.caption)}
              width={1280}
              height={720}
              className="mx-auto max-h-[62dvh] w-auto rounded-lg border border-[var(--border-subtle)] object-contain shadow-sm"
            />

            <div className="mt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => onNavigate(activeIndex - 1)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                上一張
              </button>
              <span className="font-mono text-xs text-[var(--text-secondary)]">
                {activeIndex + 1} / {slides.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= slides.length - 1}
                onClick={() => onNavigate(activeIndex + 1)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                下一張
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Teacher Notes */}
          {slide.notes.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5 sm:px-5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
                <PushPin size={14} weight="fill" aria-hidden="true" />
                考點與老師強調筆記
              </div>
              <ul className="space-y-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {slide.notes.map((note, idx) => (
                  <li key={idx} className="pl-3 relative before:absolute before:left-0 before:top-[0.65em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-[var(--brand-primary)]">
                    {renderRichText(cleanLeadingEmoji(note))}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
};
