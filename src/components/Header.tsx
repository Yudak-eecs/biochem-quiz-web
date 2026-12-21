import React from 'react';
import {
  House,
  BookOpen,
  ListChecks,
  Timer,
  WarningCircle,
  Sun,
  Moon,
  FloppyDisk,
  Dna,
} from '@phosphor-icons/react';
import type { TabId } from '../types';
import { toggleTheme } from '../utils/theme';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  wrongCount: number;
  onOpenBackup: () => void;
}

const NAV_ITEMS: { id: TabId; label: string; shortLabel: string; Icon: React.ComponentType<any> }[] = [
  { id: 'home', label: '總覽', shortLabel: '總覽', Icon: House },
  { id: 'study', label: '學習中心', shortLabel: '學習', Icon: BookOpen },
  { id: 'practice', label: '分章刷題', shortLabel: '刷題', Icon: ListChecks },
  { id: 'exam', label: '模擬考', shortLabel: '模考', Icon: Timer },
  { id: 'wrongbook', label: '錯題本', shortLabel: '錯題', Icon: WarningCircle },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  wrongCount,
  onOpenBackup,
}) => {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex min-w-0 items-center gap-2.5 rounded-lg py-1.5 text-left transition-opacity hover:opacity-85"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-solid)] text-white">
              <Dna size={20} weight="bold" aria-hidden="true" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-[var(--font-heading)] text-sm font-bold text-[var(--text-primary)] sm:text-base">
                高醫生化期末考
              </span>
              <span className="hidden truncate text-xs text-[var(--text-secondary)] sm:block">
                D114 學習中心・170 題中英雙軌刷題
              </span>
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="主導覽" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    size={18}
                    weight={active ? 'fill' : 'regular'}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  {id === 'wrongbook' && wrongCount > 0 && (
                    <span className="ml-0.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[var(--status-danger)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                      {wrongCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenBackup}
              aria-label="備份與匯入讀書進度"
              title="備份 / 匯入進度"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <FloppyDisk size={19} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => toggleTheme()}
              aria-label="切換深色或淺色護眼模式"
              title="切換深色 / 淺色模式"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <span className="theme-icon-light items-center justify-center">
                <Sun size={19} aria-hidden="true" />
              </span>
              <span className="theme-icon-dark items-center justify-center">
                <Moon size={19} aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="行動版導覽"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 backdrop-blur-sm md:hidden"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <span className="relative inline-flex">
                  <Icon
                    size={20}
                    weight={active ? 'fill' : 'regular'}
                    aria-hidden="true"
                  />
                  {id === 'wrongbook' && wrongCount > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[1.05rem] items-center justify-center rounded-full bg-[var(--status-danger)] px-1 py-0.5 text-[9px] font-bold leading-none text-white">
                      {wrongCount > 99 ? '99+' : wrongCount}
                    </span>
                  )}
                </span>
                <span className="whitespace-nowrap">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
