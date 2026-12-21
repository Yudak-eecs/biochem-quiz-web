import React from 'react';
import {
  ArrowRight,
  BookOpen,
  ListChecks,
  Timer,
  WarningCircle,
  CheckCircle,
  Target,
  Lightbulb,
} from '@phosphor-icons/react';
import type { Question, TabId, UserProgress } from '../types';
import { CHAPTER_SHORT_NAMES } from '../types';

interface HomeViewProps {
  questions: Question[];
  progress: UserProgress;
  onNavigate: (tab: TabId) => void;
  onStartQuickPractice: (opts?: { chapter?: number | 'all'; source?: 'all' | 'bm114' | 'mock_prof' | 'high_risk'; studySubTab?: string }) => void;
  onStartExamPreset: (presetId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  questions,
  progress,
  onNavigate,
  onStartQuickPractice,
  onStartExamPreset,
}) => {
  const totalQ = questions.length;
  const attemptedIds = Object.keys(progress.attempts).filter((id) =>
    questions.some((q) => q.id === id)
  );
  const attemptedCount = attemptedIds.length;
  const correctNowCount = attemptedIds.filter((id) => progress.attempts[id]?.lastCorrect).length;
  const wrongActiveCount = Object.values(progress.wrongbook).filter((w) => !w.mastered).length;
  const overallAccuracy =
    attemptedCount > 0 ? Math.round((correctNowCount / attemptedCount) * 100) : 0;

  const bm114Count = questions.filter((q) => q.source === 'bm114').length;
  const mockProfCount = questions.filter((q) => q.source === 'mock_prof').length;
  const highRiskCount = questions.filter((q) => q.source === 'high_risk').length;

  const chapterStats = [1, 2, 3, 4, 5, 6, 7].map((ch) => {
    const chQs = questions.filter((q) => q.chapter === ch);
    const done = chQs.filter((q) => Boolean(progress.attempts[q.id])).length;
    const correct = chQs.filter((q) => progress.attempts[q.id]?.lastCorrect).length;
    const pctDone = chQs.length > 0 ? Math.round((done / chQs.length) * 100) : 0;
    const pctAcc = done > 0 ? Math.round((correct / done) * 100) : 0;
    return { ch, total: chQs.length, done, correct, pctDone, pctAcc };
  });

  const lastExam = progress.examHistory[0];

  return (
    <div className="space-y-6">
      {/* Compact Exam Banner */}
      <section className="card-surface overflow-hidden rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
              <Lightbulb size={14} weight="fill" aria-hidden="true" />
              考訊提醒・陳冠儒老師期末考
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              高醫生化期末考｜學習兼刷題系統
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              涵蓋 Ch.1–Ch.7 共 <strong className="font-semibold text-[var(--text-primary)]">{totalQ} 題</strong>
              （BM114 真題 {bm114Count} 題中英雙軌 ＋ 仿老師風格英文模擬 {mockProfCount} 題 ＋ 47 項未出高危新題 {highRiskCount} 題）。
              全模式採嚴格「全對給分」，刷題區純文字極速切換，138 張精選 PPT 原圖收錄於學習中心。
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onStartQuickPractice({ chapter: 'all', source: 'all' })}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--brand-solid)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-solid-hover)]"
            >
              <ListChecks size={18} weight="bold" aria-hidden="true" />
              開始極速刷題
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onStartExamPreset('standard_50')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              <Timer size={18} aria-hidden="true" />
              50 題仿真考
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Target size={15} className="text-[var(--brand-primary)]" aria-hidden="true" />
              總刷題進度
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
              {attemptedCount}
              <span className="text-sm font-normal text-[var(--text-secondary)]"> / {totalQ}</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <CheckCircle size={15} className="text-[var(--status-success)]" aria-hidden="true" />
              目前全對率
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--status-success)]">
              {attemptedCount > 0 ? `${overallAccuracy}%` : '—'}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <WarningCircle size={15} className="text-[var(--status-danger)]" aria-hidden="true" />
              待消滅錯題
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--status-danger)]">
              {wrongActiveCount}
              <span className="text-sm font-normal text-[var(--text-secondary)]"> 題</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Timer size={15} className="text-[var(--brand-primary)]" aria-hidden="true" />
              最近模考
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
              {lastExam ? `${lastExam.scorePercent}%` : '尚未考'}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Action Grid */}
      <section aria-label="快捷入口" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onStartQuickPractice({ source: 'bm114' })}
          className="card-surface group flex flex-col justify-between rounded-xl p-4 text-left transition-colors hover:border-[var(--brand-primary)]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)]">
              <ListChecks size={20} weight="bold" aria-hidden="true" />
            </span>
            <ArrowRight size={16} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-primary)]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">BM114 真題雙軌</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              全 {bm114Count} 題，可隨時切換中文原卷／英文單多選升級
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onStartQuickPractice({ source: 'high_risk' })}
          className="card-surface group flex flex-col justify-between rounded-xl p-4 text-left transition-colors hover:border-[var(--brand-primary)]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
              <Target size={20} weight="bold" aria-hidden="true" />
            </span>
            <ArrowRight size={16} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-primary)]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">47 項未出高危新題</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              精編 {highRiskCount} 題老師口頭強調卻未出現的陷阱題
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('study')}
          className="card-surface group flex flex-col justify-between rounded-xl p-4 text-left transition-colors hover:border-[var(--brand-primary)]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)]">
              <BookOpen size={20} weight="bold" aria-hidden="true" />
            </span>
            <ArrowRight size={16} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--brand-primary)]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">學習中心與 PPT 圖鑑</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              4 大原核/真核表、76 陷阱卡、138 張精選 PPT
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('wrongbook')}
          className="card-surface group flex flex-col justify-between rounded-xl p-4 text-left transition-colors hover:border-[var(--status-danger)]"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
              <WarningCircle size={20} weight="bold" aria-hidden="true" />
            </span>
            <ArrowRight size={16} className="text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--status-danger)]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">自動錯題本</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              目前累積 {wrongActiveCount} 題待複習，一鍵重練清零
            </p>
          </div>
        </button>
      </section>

      {/* Chapter Progress Breakdown */}
      <section className="card-surface rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">各章節掌握度（Ch.1–Ch.7）</h2>
            <p className="text-xs text-[var(--text-secondary)]">點擊任一章節即可直接進入純文字分章刷題</p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {chapterStats.map(({ ch, total, done, correct, pctDone, pctAcc }) => (
            <button
              key={ch}
              type="button"
              onClick={() => onStartQuickPractice({ chapter: ch, source: 'all' })}
              className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-left transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-hover)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {CHAPTER_SHORT_NAMES[ch]}
                </span>
                <span className="shrink-0 font-mono text-xs text-[var(--text-secondary)]">
                  {done}/{total} 題
                  {done > 0 && (
                    <span className="ml-2 font-semibold text-[var(--status-success)]">
                      {pctAcc}%
                    </span>
                  )}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                <div
                  className="h-full rounded-full bg-[var(--brand-solid)] transition-all duration-300"
                  style={{ width: `${pctDone}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>完成度 {pctDone}%</span>
                <span>目前答對 {correct} 題</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
