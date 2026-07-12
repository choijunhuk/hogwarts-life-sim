// ============================================================
// 기숙사 배정 로직 — 답변 가중치 합산, 1순위/2순위 산출
// ============================================================
import world from '../data/world.json';
import type { HouseKey } from '../types';

export interface SortingAnswer { text: string; weights: Partial<Record<HouseKey, number>> }
export interface SortingQuestion { q: string; answers: SortingAnswer[] }

export const SORTING_QUESTIONS: SortingQuestion[] = world.sortingQuestions as SortingQuestion[];

/**
 * 답변 인덱스 배열 → [1순위, 2순위] 기숙사.
 * 동점이면 질문 순서상 먼저 점수를 얻은 쪽... 대신 고정 우선순위 배열로 결정 —
 * 결정 사항: Object.entries 순서에 기대지 않고 명시적 타이브레이커를 둠 (재현 가능해야 테스트 가능)
 */
const TIEBREAK: HouseKey[] = ['gryffindor', 'ravenclaw', 'hufflepuff', 'slytherin'];

export function computeSorting(answerIndices: number[]): [HouseKey, HouseKey] {
  const score: Record<HouseKey, number> = { gryffindor: 0, hufflepuff: 0, ravenclaw: 0, slytherin: 0 };
  answerIndices.forEach((ai, qi) => {
    const answer = SORTING_QUESTIONS[qi]?.answers[ai];
    if (!answer) return;
    for (const [house, w] of Object.entries(answer.weights)) {
      score[house as HouseKey] += w as number;
    }
  });
  const ranked = TIEBREAK
    .map(h => ({ h, s: score[h] }))
    .sort((a, b) => b.s - a.s || TIEBREAK.indexOf(a.h) - TIEBREAK.indexOf(b.h));
  return [ranked[0].h, ranked[1].h];
}
