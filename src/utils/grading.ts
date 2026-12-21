import type { GradeResult, OptionGradeStatus, Question, BM114Lang, QuestionVariant } from '../types';

export function extractOptionLetter(optionText: string, index: number): string {
  const match = optionText.trim().match(/^\(?([A-E])\)?/i);
  if (match) return match[1].toUpperCase();
  return String.fromCharCode(65 + index);
}

export function stripOptionPrefix(optionText: string): string {
  return optionText.trim().replace(/^\([A-E]\)\s*/i, '');
}

export function getActiveVariant(q: Question, lang: BM114Lang): QuestionVariant {
  if (q.source === 'bm114') {
    if (lang === 'zh' && q.zhVariant) return q.zhVariant;
    if (q.enVariant) return q.enVariant;
    if (q.zhVariant) return q.zhVariant;
  }
  return {
    type: q.type,
    stem: q.stem,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
  };
}

export function gradeQuestion(
  selectedLetters: string[],
  correctLetters: string[],
  allLetters: string[]
): GradeResult {
  const selectedSet = new Set(selectedLetters.map((s) => s.toUpperCase()));
  const correctSet = new Set(correctLetters.map((s) => s.toUpperCase()));

  const missed: string[] = [];
  const wrongSelected: string[] = [];
  const optionStatuses: Record<string, OptionGradeStatus> = {};

  for (const letter of allLetters) {
    const key = letter.toUpperCase();
    const inSel = selectedSet.has(key);
    const inCor = correctSet.has(key);

    if (inSel && inCor) {
      optionStatuses[key] = 'correct_selected';
    } else if (inSel && !inCor) {
      optionStatuses[key] = 'wrong_selected';
      wrongSelected.push(key);
    } else if (!inSel && inCor) {
      optionStatuses[key] = 'missed';
      missed.push(key);
    } else {
      optionStatuses[key] = 'neutral';
    }
  }

  const isCorrect =
    selectedSet.size === correctSet.size &&
    missed.length === 0 &&
    wrongSelected.length === 0;

  return {
    isCorrect,
    selected: [...selectedSet].sort(),
    correct: [...correctSet].sort(),
    missed: missed.sort(),
    wrongSelected: wrongSelected.sort(),
    optionStatuses,
  };
}
