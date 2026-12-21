import React, { useEffect, useState } from 'react';
import questionsData from './data/questions.json';
import studyData from './data/study.json';
import slidesData from './data/slides.json';
import type {
  BM114Lang,
  ExamRecord,
  Question,
  SlideItem,
  StudyData,
  TabId,
  UserProgress,
} from './types';
import {
  createEmptyProgress,
  loadProgress,
  recordAttempt,
  recordExamResult,
  saveProgress,
} from './utils/storage';
import { subscribeThemeStorage } from './utils/theme';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { StudyView } from './components/StudyView';
import { PracticeView, type PracticeInitialFilter } from './components/PracticeView';
import { ExamView } from './components/ExamView';
import { WrongbookView } from './components/WrongbookView';
import { BackupModal } from './components/BackupModal';

const questions = questionsData as Question[];
const study = studyData as StudyData;
const slides = slidesData as SlideItem[];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [practiceFilter, setPracticeFilter] = useState<PracticeInitialFilter | undefined>(undefined);
  const [examAutoPreset, setExamAutoPreset] = useState<string | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    return subscribeThemeStorage();
  }, []);

  const wrongActiveCount = Object.values(progress.wrongbook).filter((w) => !w.mastered).length;

  const handleAttempt = (
    qId: string,
    isCorrect: boolean,
    selected: string[],
    lang?: BM114Lang
  ) => {
    setProgress((prev) => recordAttempt(prev, qId, isCorrect, selected, lang));
  };

  const handleFinishExam = (
    record: ExamRecord,
    itemResults: { qId: string; isCorrect: boolean; selected: string[] }[]
  ) => {
    setProgress((prev) => recordExamResult(prev, record, itemResults));
  };

  const handleToggleMastered = (qId: string, mastered: boolean) => {
    setProgress((prev) => {
      const existing = prev.wrongbook[qId];
      if (!existing) return prev;
      return {
        ...prev,
        wrongbook: {
          ...prev.wrongbook,
          [qId]: { ...existing, mastered },
        },
      };
    });
  };

  const handleRemoveWrong = (qId: string) => {
    setProgress((prev) => {
      const next = { ...prev.wrongbook };
      delete next[qId];
      return { ...prev, wrongbook: next };
    });
  };

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        wrongCount={wrongActiveCount}
        onOpenBackup={() => setBackupOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 md:pb-12">
        {activeTab === 'home' && (
          <HomeView
            questions={questions}
            progress={progress}
            onNavigate={handleSelectTab}
            onStartQuickPractice={(opts) => {
              setPracticeFilter({
                chapter: opts?.chapter ?? 'all',
                source: opts?.source ?? 'all',
                type: 'all',
              });
              handleSelectTab('practice');
            }}
            onStartExamPreset={(presetId) => {
              setExamAutoPreset(presetId);
              handleSelectTab('exam');
            }}
          />
        )}

        {activeTab === 'study' && <StudyView study={study} slides={slides} />}

        {activeTab === 'practice' && (
          <PracticeView
            questions={questions}
            progress={progress}
            initialFilter={practiceFilter}
            onAttempt={handleAttempt}
          />
        )}

        {activeTab === 'exam' && (
          <ExamView
            questions={questions}
            progress={progress}
            autoStartPresetId={examAutoPreset}
            onClearAutoStart={() => setExamAutoPreset(null)}
            onFinishExam={handleFinishExam}
          />
        )}

        {activeTab === 'wrongbook' && (
          <WrongbookView
            questions={questions}
            progress={progress}
            onStartWrongPractice={() => {
              setPracticeFilter({ chapter: 'all', source: 'all', type: 'all' });
              handleSelectTab('practice');
            }}
            onToggleMastered={handleToggleMastered}
            onRemoveWrong={handleRemoveWrong}
            onToggleAutoRemove={(next) =>
              setProgress((prev) => ({ ...prev, autoRemoveFromWrongbook: next }))
            }
          />
        )}
      </main>

      <BackupModal
        open={backupOpen}
        progress={progress}
        onClose={() => setBackupOpen(false)}
        onImport={(next) => setProgress(next)}
        onReset={() => setProgress(createEmptyProgress())}
      />
    </div>
  );
};

export default App;
