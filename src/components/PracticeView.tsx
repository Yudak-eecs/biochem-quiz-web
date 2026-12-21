import React, { useEffect, useMemo, useState } from 'react';
import {
  CaretLeft,
  CaretRight,
  CheckCircle,
  XCircle,
  Warning,
  Shuffle,
  Translate,
  ArrowCounterClockwise,
  CheckSquare,
  Square,
  RadioButton,
  Circle,
  BookBookmark,
  FileText,
} from '@phosphor-icons/react';
import type {
  BM114Lang,
  GradeResult,
  Question,
  QuestionSource,
  QuestionType,
  UserProgress,
} from '../types';
import { CHAPTER_TINY_NAMES } from '../types';
import {
  extractOptionLetter,
  getActiveVariant,
  gradeQuestion,
  stripOptionPrefix,
} from '../utils/grading';
import { cleanLeadingEmoji, renderRichText } from '../utils/richText';

export interface PracticeInitialFilter {
  chapter?: number | 'all';
  source?: QuestionSource | 'all';
  type?: QuestionType | 'all';
}

interface PracticeViewProps {
  questions: Question[];
  progress: UserProgress;
  initialFilter?: PracticeInitialFilter;
  onAttempt: (qId: string, isCorrect: boolean, selected: string[], lang?: BM114Lang) => void;
}

const SOURCE_LABELS: Record<QuestionSource, string> = {
  bm114: 'BM114 真題',
  mock_prof: '仿陳老師模擬',
  high_risk: '47 高危新題',
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  questions,
  progress,
  initialFilter,
  onAttempt,
}) => {
  const [chapter, setChapter] = useState<number | 'all'>(initialFilter?.chapter ?? 'all');
  const [source, setSource] = useState<QuestionSource | 'all'>(initialFilter?.source ?? 'all');
  const [qType, setQType] = useState<QuestionType | 'all'>(initialFilter?.type ?? 'all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unseen' | 'wrong'>('all');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [bmLang, setBmLang] = useState<BM114Lang>('en');

  const [cursor, setCursor] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [showDeepDive, setShowDeepDive] = useState(false);

  // Sync external initialFilter changes
  useEffect(() => {
    if (initialFilter) {
      if (initialFilter.chapter !== undefined) setChapter(initialFilter.chapter);
      if (initialFilter.source !== undefined) setSource(initialFilter.source);
      if (initialFilter.type !== undefined) setQType(initialFilter.type);
      setCursor(0);
      setSelected([]);
      setGrade(null);
    }
  }, [initialFilter]);

  const deck = useMemo(() => {
    const filtered = questions.filter((q) => {
      if (chapter !== 'all' && q.chapter !== chapter) return false;
      if (source !== 'all' && q.source !== source) return false;
      const variant = getActiveVariant(q, bmLang);
      if (qType !== 'all' && variant.type !== qType) return false;
      if (statusFilter === 'unseen' && progress.attempts[q.id]) return false;
      if (statusFilter === 'wrong') {
        const w = progress.wrongbook[q.id];
        if (!w || w.mastered) return false;
      }
      return true;
    });
    return shuffleSeed > 0 ? shuffleArray(filtered) : filtered;
    // Intentionally omit progress.attempts from shuffling mid-session so the deck stays stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, chapter, source, qType, statusFilter, shuffleSeed, bmLang]);

  const safeCursor = deck.length > 0 ? Math.min(cursor, deck.length - 1) : 0;
  const currentQ = deck[safeCursor] ?? null;
  const activeVariant = currentQ ? getActiveVariant(currentQ, bmLang) : null;

  const optionItems = activeVariant
    ? activeVariant.options.map((text, idx) => ({
        letter: extractOptionLetter(text, idx),
        body: stripOptionPrefix(text),
      }))
    : [];

  const resetCardState = () => {
    setSelected([]);
    setGrade(null);
    setShowDeepDive(false);
  };

  const handleToggleOption = (letter: string) => {
    if (!activeVariant || grade) return;
    if (activeVariant.type === 'Single') {
      setSelected([letter]);
    } else {
      setSelected((prev) =>
        prev.includes(letter) ? prev.filter((l) => l !== letter) : [...prev, letter].sort()
      );
    }
  };

  const handleSubmit = () => {
    if (!currentQ || !activeVariant || grade || selected.length === 0) return;
    const allLetters = optionItems.map((o) => o.letter);
    const result = gradeQuestion(selected, activeVariant.answer, allLetters);
    setGrade(result);
    onAttempt(currentQ.id, result.isCorrect, selected, currentQ.source === 'bm114' ? bmLang : undefined);
  };

  const handleMove = (delta: number) => {
    if (deck.length === 0) return;
    const nextIdx = Math.max(0, Math.min(deck.length - 1, safeCursor + delta));
    if (nextIdx !== safeCursor) {
      setCursor(nextIdx);
      resetCardState();
    }
  };

  // Keyboard shortcuts for ultra-fast pure-text drilling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.closest('dialog'))
      ) {
        return;
      }
      if (!currentQ || !activeVariant) return;

      const upper = e.key.toUpperCase();
      const idxMap: Record<string, number> = {
        A: 0, B: 1, C: 2, D: 3, E: 4,
        '1': 0, '2': 1, '3': 2, '4': 3, '5': 4,
      };
      if (upper in idxMap && !grade) {
        const opt = optionItems[idxMap[upper]];
        if (opt) {
          e.preventDefault();
          handleToggleOption(opt.letter);
        }
        return;
      }
      if (e.key === 'Enter') {
        if (!grade && selected.length > 0) {
          e.preventDefault();
          handleSubmit();
        } else if (grade && safeCursor < deck.length - 1) {
          e.preventDefault();
          handleMove(1);
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleMove(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleMove(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const applyFilterReset = (fn: () => void) => {
    fn();
    setCursor(0);
    resetCardState();
  };

  return (
    <div className="space-y-4">
      {/* Compact Pure-Text Filter Bar */}
      <section className="card-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="篩選章節"
              value={chapter}
              onChange={(e) =>
                applyFilterReset(() =>
                  setChapter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                )
              }
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <option value="all">全 7 章</option>
              {[1, 2, 3, 4, 5, 6, 7].map((c) => (
                <option key={c} value={c}>
                  {CHAPTER_TINY_NAMES[c]}
                </option>
              ))}
            </select>

            <select
              aria-label="篩選來源"
              value={source}
              onChange={(e) =>
                applyFilterReset(() => setSource(e.target.value as QuestionSource | 'all'))
              }
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <option value="all">全部來源</option>
              <option value="bm114">BM114 真題 (50)</option>
              <option value="mock_prof">仿陳老師模擬 (80)</option>
              <option value="high_risk">47 高危新題 (40)</option>
            </select>

            <select
              aria-label="篩選題型"
              value={qType}
              onChange={(e) =>
                applyFilterReset(() => setQType(e.target.value as QuestionType | 'all'))
              }
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <option value="all">單選＋多選</option>
              <option value="Single">僅單選</option>
              <option value="Multiple">僅多選</option>
            </select>

            <select
              aria-label="篩選狀態"
              value={statusFilter}
              onChange={(e) =>
                applyFilterReset(() =>
                  setStatusFilter(e.target.value as 'all' | 'unseen' | 'wrong')
                )
              }
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <option value="all">全部狀態</option>
              <option value="unseen">僅未作答</option>
              <option value="wrong">僅待消錯題</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyFilterReset(() => setShuffleSeed((s) => s + 1))}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <Shuffle size={15} aria-hidden="true" />
              洗牌
            </button>
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              {deck.length > 0 ? `${safeCursor + 1} / ${deck.length}` : '0 題'}
            </span>
          </div>
        </div>
      </section>

      {/* Main Question Card (100% Pure-Text for rapid drilling) */}
      {!currentQ || !activeVariant ? (
        <div className="card-surface rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[var(--text-primary)]">
            沒有符合目前篩選條件的題目
          </p>
          <button
            type="button"
            onClick={() =>
              applyFilterReset(() => {
                setChapter('all');
                setSource('all');
                setQType('all');
                setStatusFilter('all');
              })
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
          >
            重設篩選條件
          </button>
        </div>
      ) : (
        <article className="card-surface rounded-2xl p-5 sm:p-7 space-y-5">
          {/* Meta Chips + BM114 Dual-Track Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                {CHAPTER_TINY_NAMES[currentQ.chapter]}
              </span>
              <span
                className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                  activeVariant.type === 'Multiple'
                    ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                    : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {activeVariant.type === 'Multiple' ? '多選題（全對給分）' : '單選題'}
              </span>
              <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                {currentQ.bm114Q ? currentQ.bm114Q : SOURCE_LABELS[currentQ.source]}
              </span>
              {currentQ.trapPattern && (
                <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-muted)]">
                  {currentQ.trapPattern}
                </span>
              )}
            </div>

            {currentQ.source === 'bm114' && currentQ.zhVariant && currentQ.enVariant && (
              <div
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-0.5"
                role="group"
                aria-label="切換 BM114 題目語言版本"
              >
                <button
                  type="button"
                  onClick={() => {
                    setBmLang('en');
                    resetCardState();
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    bmLang === 'en'
                      ? 'bg-[var(--bg-card)] text-[var(--brand-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Translate size={13} aria-hidden="true" />
                  英文單多選升級
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBmLang('zh');
                    resetCardState();
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    bmLang === 'zh'
                      ? 'bg-[var(--bg-card)] text-[var(--brand-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  中文原卷單選
                </button>
              </div>
            )}
          </div>

          {/* Stem */}
          <div className="space-y-1.5">
            {currentQ.topicTag && (
              <div className="text-xs font-medium text-[var(--text-muted)]">{currentQ.topicTag}</div>
            )}
            <h2 className="text-base font-semibold leading-relaxed text-[var(--text-primary)] sm:text-lg">
              {activeVariant.stem}
            </h2>
          </div>

          {/* Options */}
          <div className="space-y-2.5">
            {optionItems.map(({ letter, body }) => {
              const isSel = selected.includes(letter);
              const status = grade?.optionStatuses[letter] ?? 'neutral';

              let rowClass =
                'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]';
              let badge: React.ReactNode = null;

              if (!grade && isSel) {
                rowClass =
                  'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]';
              } else if (grade) {
                if (status === 'correct_selected') {
                  rowClass =
                    'border-[var(--status-success-border)] bg-[var(--status-success-bg)]';
                  badge = (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-[var(--status-success)] px-2 py-0.5 text-[11px] font-semibold text-white">
                      <CheckCircle size={12} weight="fill" aria-hidden="true" />
                      應選已選
                    </span>
                  );
                } else if (status === 'wrong_selected') {
                  rowClass =
                    'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]';
                  badge = (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-[var(--status-danger)] px-2 py-0.5 text-[11px] font-semibold text-white">
                      <XCircle size={12} weight="fill" aria-hidden="true" />
                      誤選
                    </span>
                  );
                } else if (status === 'missed') {
                  rowClass =
                    'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]';
                  badge = (
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-[var(--status-warning)] px-2 py-0.5 text-[11px] font-semibold text-white">
                      <Warning size={12} weight="fill" aria-hidden="true" />
                      漏選
                    </span>
                  );
                } else {
                  rowClass = 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] opacity-75';
                }
              }

              const SelectIcon =
                activeVariant.type === 'Multiple'
                  ? isSel
                    ? CheckSquare
                    : Square
                  : isSel
                    ? RadioButton
                    : Circle;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={Boolean(grade)}
                  onClick={() => handleToggleOption(letter)}
                  aria-pressed={isSel}
                  className={`flex min-h-[52px] w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors disabled:cursor-default ${rowClass}`}
                >
                  <SelectIcon
                    size={20}
                    weight={isSel ? 'fill' : 'regular'}
                    className={`mt-0.5 shrink-0 ${
                      !grade && isSel
                        ? 'text-[var(--brand-primary)]'
                        : status === 'correct_selected'
                          ? 'text-[var(--status-success)]'
                          : status === 'wrong_selected'
                            ? 'text-[var(--status-danger)]'
                            : status === 'missed'
                              ? 'text-[var(--status-warning)]'
                              : 'text-[var(--text-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 text-sm leading-relaxed text-[var(--text-primary)] sm:text-[0.95rem]">
                    <span className="mr-1.5 font-mono font-semibold text-[var(--brand-primary)]">
                      ({letter})
                    </span>
                    {body}
                  </span>
                  {badge}
                </button>
              );
            })}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeCursor <= 0}
                onClick={() => handleMove(-1)}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                上一題
              </button>
              <button
                type="button"
                disabled={safeCursor >= deck.length - 1}
                onClick={() => handleMove(1)}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                下一題
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!grade ? (
                <button
                  type="button"
                  disabled={selected.length === 0}
                  onClick={handleSubmit}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  提交答案
                  <kbd className="hidden rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                    Enter
                  </kbd>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={resetCardState}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  >
                    <ArrowCounterClockwise size={16} aria-hidden="true" />
                    重做本題
                  </button>
                  {safeCursor < deck.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleMove(1)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
                    >
                      下一題
                      <CaretRight size={16} weight="bold" aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Grading Banner & Pure-Text Explanation */}
          {grade && (
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 ${
                  grade.isCorrect
                    ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)]'
                    : 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  {grade.isCorrect ? (
                    <>
                      <CheckCircle size={20} weight="fill" aria-hidden="true" />
                      回答完全正確！
                    </>
                  ) : (
                    <>
                      <XCircle size={20} weight="fill" aria-hidden="true" />
                      未全對（已自動收入錯題本）
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--text-primary)]">
                  <span>正解：{grade.correct.map((l) => `(${l})`).join(' ')}</span>
                  {grade.missed.length > 0 && (
                    <span className="font-semibold text-[var(--status-warning)]">
                      漏選：{grade.missed.join(', ')}
                    </span>
                  )}
                  {grade.wrongSelected.length > 0 && (
                    <span className="font-semibold text-[var(--status-danger)]">
                      誤選：{grade.wrongSelected.join(', ')}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)]">
                    <BookBookmark size={15} weight="fill" aria-hidden="true" />
                    逐項解析
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentQ.ref && (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                        <FileText size={11} aria-hidden="true" />
                        {currentQ.ref}
                      </span>
                    )}
                    {currentQ.slideRefs.slice(0, 3).map((sr) => (
                      <span
                        key={sr}
                        className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]"
                      >
                        {sr}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-primary)]">
                  {renderRichText(cleanLeadingEmoji(activeVariant.explanation))}
                </p>

                {/* Optional BM114 Deep Dive */}
                {currentQ.zhVariant?.textbookDeepDive &&
                  currentQ.zhVariant.textbookDeepDive.length > 0 && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setShowDeepDive((v) => !v)}
                        className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        {showDeepDive ? '收合 Lehninger 深入精讀' : '展開 Lehninger 深入精讀與英文考點雷達'}
                      </button>
                      {showDeepDive && (
                        <div className="mt-2 space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {currentQ.zhVariant.textbookDeepDive.map((line, i) => (
                            <p key={i}>• {renderRichText(cleanLeadingEmoji(line))}</p>
                          ))}
                          {currentQ.zhVariant.englishExamRadar &&
                            currentQ.zhVariant.englishExamRadar.length > 0 && (
                              <div className="border-t border-[var(--border-subtle)] pt-2 space-y-1">
                                <div className="font-semibold text-[var(--text-primary)]">
                                  英文出題高頻語句：
                                </div>
                                {currentQ.zhVariant.englishExamRadar.map((r, i) => (
                                  <p key={i} className="font-mono text-[11px]">
                                    – {r}
                                  </p>
                                ))}
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  )}
              </div>
            </div>
          )}

          {/* Keyboard Hints (Desktop only) */}
          <div className="hidden items-center justify-end gap-3 text-[11px] text-[var(--text-muted)] sm:flex">
            <span>
              <kbd className="kbd-chip">A–E</kbd> 選取
            </span>
            <span>
              <kbd className="kbd-chip">Enter</kbd> 提交 / 下一題
            </span>
            <span>
              <kbd className="kbd-chip">←</kbd> <kbd className="kbd-chip">→</kbd> 切換題目
            </span>
          </div>
        </article>
      )}
    </div>
  );
};
