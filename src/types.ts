export type TabId = 'home' | 'study' | 'practice' | 'exam' | 'wrongbook';

export type QuestionType = 'Single' | 'Multiple';

export type QuestionSource = 'bm114' | 'mock_prof' | 'high_risk';

export type BM114Lang = 'zh' | 'en';

export interface OptionAnalysisItem {
  label?: string;
  option?: string;
  verdict?: string;
  reason?: string;
  text?: string;
}

export interface QuestionVariant {
  type: QuestionType;
  stem: string;
  options: string[];
  answer: string[];
  explanation: string;
  optionAnalysis?: string[];
  textbookDeepDive?: string[];
  englishExamRadar?: string[];
}

export interface Question {
  id: string;
  chapter: number;
  chid: string;
  source: QuestionSource;
  bm114Q?: string;
  topicTag?: string;
  trapPattern?: string;
  ref?: string;
  slideRefs: string[];
  // For mock_prof & high_risk questions:
  type: QuestionType;
  stem: string;
  options: string[];
  answer: string[];
  explanation: string;
  // For bm114 dual-track questions:
  zhVariant?: QuestionVariant;
  enVariant?: QuestionVariant;
}

export interface DataTableBlock {
  title: string;
  headers: string[];
  rows: string[][];
  traps?: string[];
}

export interface TrapItem {
  id: string;
  category: 'exam_trap' | 'oral_trap';
  chapterLabel: string;
  falseStmt: string;
  correction: string;
  ref: string;
}

export interface UntestedItem {
  chapter: string;
  ref: string;
  content: string;
  tag: string;
}

export interface SkipItem {
  chapter: string;
  ref: string;
  content: string;
  reason: string;
}

export interface ChapterTopic {
  title: string;
  bullets: string[];
}

export interface StudyChapter {
  chid: string;
  chapterNum: number;
  title: string;
  durationMin?: number;
  bm114Range?: string;
  examIntelBox?: string[];
  teacherMustKnow: string[];
  topics: ChapterTopic[];
  quickTable?: {
    title?: string;
    headers: string[];
    rows: string[][];
  };
  tier1MustKnow?: {
    ref: string;
    title: string;
    detail: string;
    tag?: string;
  }[];
  tier2Extensions?: string[];
}

export interface StudyData {
  prokEukTables: DataTableBlock[];
  crossTables: DataTableBlock[];
  untestedRadar: UntestedItem[];
  traps: TrapItem[];
  skipItems: SkipItem[];
  chapters: StudyChapter[];
}

export interface SlideItem {
  id: string;
  chid: string;
  chapterNum: number;
  page: number;
  file: string;
  role: string;
  caption: string;
  notes: string[];
  linkedQuestions: string[];
}

export type OptionGradeStatus =
  | 'correct_selected'
  | 'wrong_selected'
  | 'missed'
  | 'neutral';

export interface GradeResult {
  isCorrect: boolean;
  selected: string[];
  correct: string[];
  missed: string[];
  wrongSelected: string[];
  optionStatuses: Record<string, OptionGradeStatus>;
}

export interface AttemptRecord {
  lastCorrect: boolean;
  attemptCount: number;
  correctCount: number;
  lastAttemptAt: string;
  lastSelected: string[];
  lastLang?: BM114Lang;
}

export interface WrongRecord {
  qId: string;
  missCount: number;
  lastMissedAt: string;
  mastered: boolean;
}

export interface ExamChapterScore {
  chapter: number;
  total: number;
  correct: number;
}

export interface ExamRecord {
  id: string;
  presetName: string;
  total: number;
  correct: number;
  scorePercent: number;
  durationSec: number;
  finishedAt: string;
  chapterScores: ExamChapterScore[];
}

export interface UserProgress {
  version: number;
  attempts: Record<string, AttemptRecord>;
  wrongbook: Record<string, WrongRecord>;
  examHistory: ExamRecord[];
  autoRemoveFromWrongbook: boolean;
}

export const CHAPTER_SHORT_NAMES: Record<number, string> = {
  1: 'Ch.1 核苷酸與核酸',
  2: 'Ch.2 核苷酸代謝',
  3: 'Ch.3 基因與染色體',
  4: 'Ch.4 DNA 複製與修復',
  5: 'Ch.5 轉錄與 RNA 加工',
  6: 'Ch.6 轉譯與蛋白摺疊',
  7: 'Ch.7 基因調控與分生技術',
};

export const CHAPTER_TINY_NAMES: Record<number, string> = {
  1: 'Ch.1 核酸',
  2: 'Ch.2 代謝',
  3: 'Ch.3 染色體',
  4: 'Ch.4 複製修復',
  5: 'Ch.5 轉錄',
  6: 'Ch.6 轉譯',
  7: 'Ch.7 調控/分生',
};
