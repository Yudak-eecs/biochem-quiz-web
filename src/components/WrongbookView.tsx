import React, { useState } from 'react';
import {
  WarningCircle,
  CheckCircle,
  Trash,
  ArrowCounterClockwise,
  Check,
  XCircle,
} from '@phosphor-icons/react';
import type { Question, UserProgress } from '../types';
import { CHAPTER_TINY_NAMES } from '../types';
import { getActiveVariant } from '../utils/grading';
import { cleanLeadingEmoji, renderRichText } from '../utils/richText';

interface WrongbookViewProps {
  questions: Question[];
  progress: UserProgress;
  onStartWrongPractice: () => void;
  onToggleMastered: (qId: string, mastered: boolean) => void;
  onRemoveWrong: (qId: string) => void;
  onToggleAutoRemove: (next: boolean) => void;
}

export const WrongbookView: React.FC<WrongbookViewProps> = ({
  questions,
  progress,
  onStartWrongPractice,
  onToggleMastered,
  onRemoveWrong,
  onToggleAutoRemove,
}) => {
  const [chapterFilter, setChapterFilter] = useState<number | 'all'>('all');
  const [showMastered, setShowMastered] = useState(false);
  const [sortBy, setSortBy] = useState<'miss' | 'recent'>('miss');

  const qMap = new Map(questions.map((q) => [q.id, q]));

  const entries = Object.values(progress.wrongbook)
    .filter((w) => {
      if (!showMastered && w.mastered) return false;
      const q = qMap.get(w.qId);
      if (!q) return false;
      if (chapterFilter !== 'all' && q.chapter !== chapterFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'miss') return b.missCount - a.missCount;
      return b.lastMissedAt.localeCompare(a.lastMissedAt);
    });

  const activeTotal = Object.values(progress.wrongbook).filter((w) => !w.mastered).length;
  const masteredTotal = Object.values(progress.wrongbook).filter((w) => w.mastered).length;

  return (
    <div className="space-y-5">
      <section className="card-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              <WarningCircle size={24} weight="fill" className="text-[var(--status-danger)]" aria-hidden="true" />
              自動錯題本
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              待複習 <strong className="font-mono text-[var(--status-danger)]">{activeTotal}</strong> 題・已標記掌握{' '}
              <strong className="font-mono text-[var(--status-success)]">{masteredTotal}</strong> 題（全模式答錯自動收錄，免手動貼標籤）
            </p>
          </div>

          <button
            type="button"
            disabled={activeTotal === 0}
            onClick={onStartWrongPractice}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowCounterClockwise size={17} weight="bold" aria-hidden="true" />
            開始錯題純文字重練
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="篩選錯題章節"
              value={chapterFilter}
              onChange={(e) =>
                setChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--text-primary)]"
            >
              <option value="all">全 7 章</option>
              {[1, 2, 3, 4, 5, 6, 7].map((c) => (
                <option key={c} value={c}>
                  {CHAPTER_TINY_NAMES[c]}
                </option>
              ))}
            </select>

            <select
              aria-label="排序方式"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'miss' | 'recent')}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--text-primary)]"
            >
              <option value="miss">依錯誤次數排序</option>
              <option value="recent">依最近答錯排序</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={showMastered}
                onChange={(e) => setShowMastered(e.target.checked)}
                className="accent-[var(--brand-solid)]"
              />
              顯示已掌握
            </label>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={progress.autoRemoveFromWrongbook}
              onChange={(e) => onToggleAutoRemove(e.target.checked)}
              className="accent-[var(--brand-solid)]"
            />
            重練全對自動標記已掌握
          </label>
        </div>
      </section>

      {entries.length === 0 ? (
        <div className="card-surface rounded-2xl p-10 text-center space-y-2">
          <CheckCircle size={36} weight="fill" className="mx-auto text-[var(--status-success)]" aria-hidden="true" />
          <p className="text-base font-semibold text-[var(--text-primary)]">
            {activeTotal === 0 ? '目前沒有待消滅的錯題，繼續保持！' : '此篩選條件下無錯題'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((record) => {
            const q = qMap.get(record.qId);
            if (!q) return null;
            const v = getActiveVariant(q, 'en');
            return (
              <article
                key={record.qId}
                className={`card-surface rounded-xl p-4 sm:p-5 space-y-3 ${
                  record.mastered ? 'opacity-70' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                      {CHAPTER_TINY_NAMES[q.chapter]}
                    </span>
                    <span className="rounded bg-[var(--status-danger-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--status-danger)]">
                      錯 {record.missCount} 次
                    </span>
                    <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                      {v.type === 'Multiple' ? '多選' : '單選'}
                    </span>
                    {q.bm114Q && (
                      <span className="font-mono text-xs text-[var(--text-muted)]">{q.bm114Q}</span>
                    )}
                    {record.mastered && (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--status-success-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--status-success)]">
                        <Check size={12} weight="bold" aria-hidden="true" />
                        已掌握
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleMastered(record.qId, !record.mastered)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                    >
                      {record.mastered ? (
                        <>
                          <XCircle size={14} aria-hidden="true" />
                          退回待複習
                        </>
                      ) : (
                        <>
                          <CheckCircle size={14} className="text-[var(--status-success)]" aria-hidden="true" />
                          標記已掌握
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="從錯題本移除"
                      onClick={() => onRemoveWrong(record.qId)}
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                    >
                      <Trash size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <h2 className="text-sm font-semibold leading-relaxed text-[var(--text-primary)] sm:text-base">
                  {v.stem}
                </h2>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm space-y-1">
                  <div className="font-mono font-semibold text-[var(--status-success)]">
                    正解：{v.answer.map((l) => `(${l})`).join(' ')}
                  </div>
                  <p>{renderRichText(cleanLeadingEmoji(v.explanation))}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
