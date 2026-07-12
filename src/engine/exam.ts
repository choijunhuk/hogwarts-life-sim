// ============================================================
// 학기말 시험 — 점수 = 과목스탯 + 지력 보정 + 랜덤, O.W.L. 등급 컷
// ============================================================
import balance from '../data/balance.json';
import type { ExamGrade, Stats, SubjectKey } from '../types';

export const SUBJECTS: SubjectKey[] = ['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology'];

export interface SubjectScore {
  subject: SubjectKey;
  score: number;
  grade: ExamGrade;
}

const CUTS = balance.exam.gradeCuts as Record<Exclude<ExamGrade, 'T'>, number>;

export function toGrade(score: number): ExamGrade {
  // 높은 컷부터 검사 — O > E > A > P > D, 전부 미달이면 T
  if (score >= CUTS.O) return 'O';
  if (score >= CUTS.E) return 'E';
  if (score >= CUTS.A) return 'A';
  if (score >= CUTS.P) return 'P';
  if (score >= CUTS.D) return 'D';
  return 'T';
}

export function runExam(stats: Stats, rng: () => number = Math.random): SubjectScore[] {
  return SUBJECTS.map(subject => {
    const random = (rng() * 2 - 1) * balance.exam.randomSpan; // ±randomSpan
    const score = Math.round(stats[subject] + stats.intellect * balance.exam.intellectWeight + random);
    return { subject, score, grade: toGrade(score) };
  });
}

/** 라이벌의 이번 학기 예상 점수 — 학기가 갈수록 강해진다. 경쟁도 판정용 */
export function rivalExamScore(term: number, rng: () => number = Math.random): number {
  return Math.round(balance.rivalry.rivalExamBase + term * balance.rivalry.rivalExamPerTerm + (rng() * 2 - 1) * 5);
}
