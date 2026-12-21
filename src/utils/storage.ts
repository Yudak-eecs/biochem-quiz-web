import type { BM114Lang, ExamRecord, UserProgress } from '../types';

const STORAGE_KEY = 'kmu_biochem_v1_progress';

export function createEmptyProgress(): UserProgress {
  return {
    version: 1,
    attempts: {},
    wrongbook: {},
    examHistory: [],
    autoRemoveFromWrongbook: false,
  };
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      version: 1,
      attempts: parsed.attempts && typeof parsed.attempts === 'object' ? parsed.attempts : {},
      wrongbook: parsed.wrongbook && typeof parsed.wrongbook === 'object' ? parsed.wrongbook : {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
      autoRemoveFromWrongbook: Boolean(parsed.autoRemoveFromWrongbook),
    };
  } catch {
    return createEmptyProgress();
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function recordAttempt(
  prev: UserProgress,
  qId: string,
  isCorrect: boolean,
  selected: string[],
  lang?: BM114Lang
): UserProgress {
  const now = new Date().toISOString();
  const existing = prev.attempts[qId];

  const nextAttempts = {
    ...prev.attempts,
    [qId]: {
      lastCorrect: isCorrect,
      attemptCount: (existing?.attemptCount ?? 0) + 1,
      correctCount: (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0),
      lastAttemptAt: now,
      lastSelected: selected,
      lastLang: lang ?? existing?.lastLang,
    },
  };

  const nextWrongbook = { ...prev.wrongbook };
  if (!isCorrect) {
    const prevWrong = nextWrongbook[qId];
    nextWrongbook[qId] = {
      qId,
      missCount: (prevWrong?.missCount ?? 0) + 1,
      lastMissedAt: now,
      mastered: false,
    };
  } else if (prev.autoRemoveFromWrongbook && nextWrongbook[qId]) {
    nextWrongbook[qId] = {
      ...nextWrongbook[qId],
      mastered: true,
    };
  }

  return {
    ...prev,
    attempts: nextAttempts,
    wrongbook: nextWrongbook,
  };
}

export function recordExamResult(
  prev: UserProgress,
  record: ExamRecord,
  itemResults: { qId: string; isCorrect: boolean; selected: string[] }[]
): UserProgress {
  let next = prev;
  for (const item of itemResults) {
    next = recordAttempt(next, item.qId, item.isCorrect, item.selected, 'en');
  }
  return {
    ...next,
    examHistory: [record, ...next.examHistory].slice(0, 30),
  };
}

export function exportProgressJson(progress: UserProgress): void {
  const blob = new Blob([JSON.stringify(progress, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `kmu-biochem-progress-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedProgress(rawText: string): UserProgress | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<UserProgress>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.attempts !== 'object' || typeof parsed.wrongbook !== 'object') {
      return null;
    }
    return {
      version: 1,
      attempts: parsed.attempts ?? {},
      wrongbook: parsed.wrongbook ?? {},
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
      autoRemoveFromWrongbook: Boolean(parsed.autoRemoveFromWrongbook),
    };
  } catch {
    return null;
  }
}
