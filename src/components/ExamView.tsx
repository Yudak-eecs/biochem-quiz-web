import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Timer,
  Play,
  Flag,
  CaretLeft,
  CaretRight,
  CheckCircle,
  XCircle,
  Warning,
  ArrowCounterClockwise,
  CheckSquare,
  Square,
  RadioButton,
  Circle,
  PaperPlaneTilt,
  Clock,
} from '@phosphor-icons/react';
import type { ExamChapterScore, ExamRecord, Question, UserProgress } from '../types';
import { CHAPTER_SHORT_NAMES, CHAPTER_TINY_NAMES } from '../types';
import {
  extractOptionLetter,
  getActiveVariant,
  gradeQuestion,
  stripOptionPrefix,
} from '../utils/grading';
import { cleanLeadingEmoji, renderRichText } from '../utils/richText';

interface ExamPreset {
  id: string;
  title: string;
  subtitle: string;
  count: number;
  minutes: number;
}

export const EXAM_PRESETS: ExamPreset[] = [
  {
    id: 'standard_50',
    title: '正式考仿真（50 題 / 60 分鐘）',
    subtitle: 'Ch.1–Ch.7 均勻抽樣，英文單選＋五選多選混合，模擬明天實戰',
    count: 50,
    minutes: 60,
  },
  {
    id: 'bm114_en_50',
    title: 'BM114 英文升級全卷（50 題 / 60 分鐘）',
    subtitle: '完整收錄 BM114 Q1–Q50 的英文單／多選升級版',
    count: 50,
    minutes: 60,
  },
  {
    id: 'multi_30',
    title: '純多選魔鬼特訓（30 題 / 35 分鐘）',
    subtitle: '專攻全 7 章 Select ALL that apply 多選題，零容錯壓力練習',
    count: 30,
    minutes: 35,
  },
  {
    id: 'sprint_25',
    title: '考前極速小考（25 題 / 30 分鐘）',
    subtitle: '快速抽測全 7 章重點與高危新題，半小時驗收成效',
    count: 25,
    minutes: 30,
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildExamDeck(questions: Question[], presetId: string): Question[] {
  if (presetId === 'bm114_en_50') {
    return shuffle(questions.filter((q) => q.source === 'bm114'));
  }
  if (presetId === 'multi_30') {
    const multiples = questions.filter((q) => getActiveVariant(q, 'en').type === 'Multiple');
    return shuffle(multiples).slice(0, 30);
  }

  const targetCount = presetId === 'sprint_25' ? 25 : 50;
  // Stratified sampling across Ch.1-7
  const byCh = new Map<number, Question[]>();
  for (let c = 1; c <= 7; c++) {
    byCh.set(c, shuffle(questions.filter((q) => q.chapter === c)));
  }

  const picked: Question[] = [];
  const basePerCh = Math.floor(targetCount / 7);
  let remainder = targetCount % 7;

  for (let c = 1; c <= 7; c++) {
    const take = basePerCh + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    const pool = byCh.get(c) ?? [];
    picked.push(...pool.slice(0, take));
  }

  return shuffle(picked);
}

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

interface ExamViewProps {
  questions: Question[];
  progress: UserProgress;
  autoStartPresetId?: string | null;
  onClearAutoStart?: () => void;
  onFinishExam: (
    record: ExamRecord,
    itemResults: { qId: string; isCorrect: boolean; selected: string[] }[]
  ) => void;
}

type ExamPhase = 'setup' | 'running' | 'result';

export const ExamView: React.FC<ExamViewProps> = ({
  questions,
  progress,
  autoStartPresetId,
  onClearAutoStart,
  onFinishExam,
}) => {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [activePreset, setActivePreset] = useState<ExamPreset>(EXAM_PRESETS[0]);
  const [deck, setDeck] = useState<Question[]>([]);
  const [cursor, setCursor] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [reviewFilter, setReviewFilter] = useState<'wrong' | 'all'>('wrong');
  const [lastRecord, setLastRecord] = useState<ExamRecord | null>(null);

  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const confirmTitleId = useId();

  const startPreset = (preset: ExamPreset) => {
    const newDeck = buildExamDeck(questions, preset.id);
    setActivePreset(preset);
    setDeck(newDeck);
    setCursor(0);
    setAnswers({});
    setFlags({});
    setSecondsLeft(preset.minutes * 60);
    setElapsedSec(0);
    setLastRecord(null);
    setReviewFilter('wrong');
    setPhase('running');
  };

  useEffect(() => {
    if (autoStartPresetId) {
      const preset = EXAM_PRESETS.find((p) => p.id === autoStartPresetId);
      if (preset) startPreset(preset);
      onClearAutoStart?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartPresetId]);

  const submitExam = () => {
    if (confirmDialogRef.current?.open) {
      confirmDialogRef.current.close();
    }

    const chapterMap = new Map<number, { total: number; correct: number }>();
    for (let c = 1; c <= 7; c++) chapterMap.set(c, { total: 0, correct: 0 });

    const itemResults: { qId: string; isCorrect: boolean; selected: string[] }[] = [];
    let totalCorrect = 0;

    for (const q of deck) {
      const v = getActiveVariant(q, 'en');
      const allLetters = v.options.map((o, idx) => extractOptionLetter(o, idx));
      const sel = answers[q.id] ?? [];
      const res = gradeQuestion(sel, v.answer, allLetters);
      if (res.isCorrect) totalCorrect++;
      const chStat = chapterMap.get(q.chapter) ?? { total: 0, correct: 0 };
      chStat.total += 1;
      if (res.isCorrect) chStat.correct += 1;
      chapterMap.set(q.chapter, chStat);
      itemResults.push({ qId: q.id, isCorrect: res.isCorrect, selected: sel });
    }

    const chapterScores: ExamChapterScore[] = [1, 2, 3, 4, 5, 6, 7].map((c) => ({
      chapter: c,
      total: chapterMap.get(c)?.total ?? 0,
      correct: chapterMap.get(c)?.correct ?? 0,
    }));

    const scorePercent = deck.length > 0 ? Math.round((totalCorrect / deck.length) * 100) : 0;
    const record: ExamRecord = {
      id: `exam_${Date.now()}`,
      presetName: activePreset.title,
      total: deck.length,
      correct: totalCorrect,
      scorePercent,
      durationSec: elapsedSec,
      finishedAt: new Date().toISOString(),
      chapterScores,
    };

    setLastRecord(record);
    onFinishExam(record, itemResults);
    setPhase('result');
  };

  // Timer
  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (phase === 'running' && secondsLeft === 0 && deck.length > 0 && elapsedSec > 0) {
      submitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase]);

  // Safari fallback for confirm dialog backdrop click
  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    const hasClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdrop = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    if (!hasClosedBy) dialog.addEventListener('click', handleBackdrop);
    return () => {
      if (!hasClosedBy) dialog.removeEventListener('click', handleBackdrop);
    };
  }, [phase]);

  const answeredCount = deck.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;
  const unansweredCount = deck.length - answeredCount;

  const gradedItems = useMemo(() => {
    if (phase !== 'result') return [];
    return deck.map((q, idx) => {
      const v = getActiveVariant(q, 'en');
      const allLetters = v.options.map((o, i) => extractOptionLetter(o, i));
      const sel = answers[q.id] ?? [];
      return { idx, q, v, grade: gradeQuestion(sel, v.answer, allLetters) };
    });
  }, [phase, deck, answers]);

  // SETUP VIEW
  if (phase === 'setup') {
    return (
      <div className="space-y-6">
        <section className="card-surface rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-primary)]">
            <Timer size={16} weight="fill" aria-hidden="true" />
            仿真計時模擬考（純文字實戰模式）
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">選擇考試卷別</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            全部卷別皆採嚴格「全對給分」，交卷後自動產出 Ch.1–Ch.7 成績單，並將所有未全對題目收錄進錯題本。
          </p>

          <div className="mt-5 grid gap-3.5 md:grid-cols-2">
            {EXAM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => startPreset(preset)}
                className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-left transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-hover)]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-[var(--text-primary)]">{preset.title}</h2>
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-solid)] text-white transition-transform group-hover:scale-105">
                      <Play size={15} weight="fill" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {preset.subtitle}
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-3 font-mono text-xs text-[var(--text-muted)]">
                  <span>{preset.count} 題</span>
                  <span>{preset.minutes} 分鐘</span>
                  <span>英文單＋多選</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {progress.examHistory.length > 0 && (
          <section className="card-surface rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">歷史模擬考紀錄</h2>
            <div className="space-y-2">
              {progress.examHistory.slice(0, 8).map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{rec.presetName}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {new Date(rec.finishedAt).toLocaleString('zh-TW')}・耗時 {formatTime(rec.durationSec)}
                    </div>
                  </div>
                  <div className="font-mono text-base font-bold text-[var(--brand-primary)]">
                    {rec.correct}/{rec.total} ({rec.scorePercent}%)
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // RUNNING VIEW
  if (phase === 'running') {
    const q = deck[cursor];
    const v = getActiveVariant(q, 'en');
    const opts = v.options.map((text, idx) => ({
      letter: extractOptionLetter(text, idx),
      body: stripOptionPrefix(text),
    }));
    const sel = answers[q.id] ?? [];
    const isFlagged = Boolean(flags[q.id]);

    const toggleOpt = (letter: string) => {
      setAnswers((prev) => {
        const cur = prev[q.id] ?? [];
        if (v.type === 'Single') return { ...prev, [q.id]: [letter] };
        const next = cur.includes(letter) ? cur.filter((x) => x !== letter) : [...cur, letter].sort();
        return { ...prev, [q.id]: next };
      });
    };

    const lowTime = secondsLeft < 300;

    return (
      <div className="space-y-4">
        {/* Sticky Exam Status Strip */}
        <div className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-sm font-bold ${
                lowTime
                  ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                  : 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
              }`}
            >
              <Clock size={16} weight="bold" aria-hidden="true" />
              {formatTime(secondsLeft)}
            </span>
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              已作答 {answeredCount} / {deck.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => confirmDialogRef.current?.showModal()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
          >
            <PaperPlaneTilt size={15} weight="bold" aria-hidden="true" />
            交卷結算
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
          {/* Active Question Card */}
          <article className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-[var(--brand-primary)]">
                  Q{cursor + 1} / {deck.length}
                </span>
                <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                  {CHAPTER_TINY_NAMES[q.chapter]}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-xs font-semibold ${
                    v.type === 'Multiple'
                      ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                      : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  {v.type === 'Multiple' ? '多選題（全對給分）' : '單選題'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFlags((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                aria-pressed={isFlagged}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isFlagged
                    ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                }`}
              >
                <Flag size={13} weight={isFlagged ? 'fill' : 'regular'} aria-hidden="true" />
                {isFlagged ? '已標記' : '標記'}
              </button>
            </div>

            <h2 className="text-base font-semibold leading-relaxed text-[var(--text-primary)] sm:text-lg">
              {v.stem}
            </h2>

            <div className="space-y-2.5">
              {opts.map(({ letter, body }) => {
                const isSel = sel.includes(letter);
                const Icon =
                  v.type === 'Multiple'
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
                    aria-pressed={isSel}
                    onClick={() => toggleOpt(letter)}
                    className={`flex min-h-[50px] w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                      isSel
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] ring-1 ring-[var(--brand-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <Icon
                      size={19}
                      weight={isSel ? 'fill' : 'regular'}
                      className={`mt-0.5 shrink-0 ${
                        isSel ? 'text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-sm leading-relaxed text-[var(--text-primary)]">
                      <span className="mr-1.5 font-mono font-semibold text-[var(--brand-primary)]">
                        ({letter})
                      </span>
                      {body}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={cursor <= 0}
                onClick={() => setCursor((c) => Math.max(0, c - 1))}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-40"
              >
                <CaretLeft size={16} weight="bold" aria-hidden="true" />
                上一題
              </button>
              <button
                type="button"
                disabled={cursor >= deck.length - 1}
                onClick={() => setCursor((c) => Math.min(deck.length - 1, c + 1))}
                className="inline-flex min-h-[42px] items-center gap-1 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)] disabled:opacity-40"
              >
                下一題
                <CaretRight size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Question Matrix */}
          <aside className="card-surface rounded-2xl p-4 space-y-3 h-fit">
            <div className="text-xs font-bold text-[var(--text-secondary)]">題號導覽</div>
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
              {deck.map((item, idx) => {
                const done = (answers[item.id]?.length ?? 0) > 0;
                const flg = Boolean(flags[item.id]);
                const cur = idx === cursor;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCursor(idx)}
                    className={`relative flex h-9 items-center justify-center rounded-lg font-mono text-xs font-semibold transition-colors ${
                      cur
                        ? 'bg-[var(--brand-solid)] text-white'
                        : done
                          ? 'border border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {idx + 1}
                    {flg && (
                      <span
                        className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[var(--status-warning)]"
                        aria-label="已標記"
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[var(--text-muted)]">
              <span>• 淺青：已作答</span>
              <span>• 黃點：已標記</span>
            </div>
          </aside>
        </div>

        {/* Submit Confirmation Dialog */}
        <dialog
          ref={confirmDialogRef}
          {...({ closedby: 'any' } as Record<string, string>)}
          aria-labelledby={confirmTitleId}
          className="w-[min(90vw,26rem)]"
        >
          <div className="p-5 space-y-4">
            <h2 id={confirmTitleId} className="text-lg font-bold text-[var(--text-primary)]">
              確認交卷結算？
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              已完成 <strong className="font-semibold text-[var(--text-primary)]">{answeredCount}</strong> / {deck.length} 題
              {unansweredCount > 0 ? (
                <span className="font-semibold text-[var(--status-warning)]">
                  （尚有 {unansweredCount} 題未作答，將以答錯計算並收入錯題本）
                </span>
              ) : (
                '，全部題目皆已完成作答。'
              )}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => confirmDialogRef.current?.close()}
                className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                繼續作答
              </button>
              <button
                type="button"
                onClick={submitExam}
                className="min-h-[40px] rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
              >
                立即交卷
              </button>
            </div>
          </div>
        </dialog>
      </div>
    );
  }

  // RESULT VIEW
  const visibleReview =
    reviewFilter === 'wrong'
      ? gradedItems.filter((item) => !item.grade.isCorrect)
      : gradedItems;

  return (
    <div className="space-y-6">
      <section className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[var(--brand-primary)]">{lastRecord?.presetName}</div>
            <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
              模擬考成績：{lastRecord?.correct} / {lastRecord?.total}（{lastRecord?.scorePercent}%）
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              總耗時 {formatTime(lastRecord?.durationSec ?? 0)}・所有未全對題目已自動收入錯題本
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => startPreset(activePreset)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              <ArrowCounterClockwise size={16} aria-hidden="true" />
              再考一次
            </button>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[var(--brand-solid)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-solid-hover)]"
            >
              回卷別選單
            </button>
          </div>
        </div>

        {/* Chapter Accuracy Grid */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(lastRecord?.chapterScores ?? [])
            .filter((cs) => cs.total > 0)
            .map((cs) => {
              const pct = Math.round((cs.correct / cs.total) * 100);
              return (
                <div
                  key={cs.chapter}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                >
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    {CHAPTER_SHORT_NAMES[cs.chapter]}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between font-mono">
                    <span className="text-base font-bold text-[var(--text-primary)]">
                      {cs.correct}/{cs.total}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        pct >= 80
                          ? 'text-[var(--status-success)]'
                          : pct >= 60
                            ? 'text-[var(--status-warning)]'
                            : 'text-[var(--status-danger)]'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Detailed Review */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">逐題檢討</h2>
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-0.5">
            <button
              type="button"
              onClick={() => setReviewFilter('wrong')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                reviewFilter === 'wrong'
                  ? 'bg-[var(--bg-card)] text-[var(--status-danger)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              僅看錯題 ({gradedItems.filter((i) => !i.grade.isCorrect).length})
            </button>
            <button
              type="button"
              onClick={() => setReviewFilter('all')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                reviewFilter === 'all'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              全部題目 ({gradedItems.length})
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {visibleReview.map(({ idx, q, v, grade }) => (
            <article key={q.id} className="card-surface rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                    Q{idx + 1}
                  </span>
                  <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                    {CHAPTER_TINY_NAMES[q.chapter]}
                  </span>
                  {grade.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--status-success-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--status-success)]">
                      <CheckCircle size={13} weight="fill" aria-hidden="true" />
                      全對
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--status-danger-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--status-danger)]">
                      <XCircle size={13} weight="fill" aria-hidden="true" />
                      未全對
                    </span>
                  )}
                </div>
                <div className="font-mono text-xs text-[var(--text-secondary)]">
                  你的答案：{grade.selected.length > 0 ? grade.selected.join(', ') : '未作答'}｜正解：
                  {grade.correct.join(', ')}
                </div>
              </div>

              <p className="text-sm font-semibold leading-relaxed text-[var(--text-primary)]">{v.stem}</p>

              {(grade.missed.length > 0 || grade.wrongSelected.length > 0) && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {grade.missed.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--status-warning-bg)] px-2 py-0.5 font-semibold text-[var(--status-warning)]">
                      <Warning size={13} weight="fill" aria-hidden="true" />
                      漏選：{grade.missed.join(', ')}
                    </span>
                  )}
                  {grade.wrongSelected.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--status-danger-bg)] px-2 py-0.5 font-semibold text-[var(--status-danger)]">
                      <XCircle size={13} weight="fill" aria-hidden="true" />
                      誤選：{grade.wrongSelected.join(', ')}
                    </span>
                  )}
                </div>
              )}

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                {renderRichText(cleanLeadingEmoji(v.explanation))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
