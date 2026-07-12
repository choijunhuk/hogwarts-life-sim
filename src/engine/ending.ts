// ============================================================
// 엔딩 판정 — 36주 종료 시 스탯/플래그/호감도/성적 종합 판정
// 우선순위: 히든 > 수석 > 결투 챔피언 > 우정 > 퇴학 위기 > 평범 (기본)
// 결정 사항: 배드 엔딩(퇴학 위기)을 우정보다 낮게 둔 이유 —
//   "친구는 많은데 성적이 바닥"인 플레이는 배드가 아니라 그 나름의 해피엔딩이므로.
// ============================================================
import balance from '../data/balance.json';
import type { EndingKey, GameState, SubjectKey } from '../types';

const SUBJECTS: SubjectKey[] = ['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology'];

export interface EndingJudgement {
  key: EndingKey;
  /** 회고 화면에 보여줄 판정 근거 요약 */
  reasons: string[];
}

export function judgeEnding(state: GameState): EndingJudgement {
  const cfg = balance.ending;
  const reasons: string[] = [];

  // --- 지표 집계 ---
  const oCount = state.examResults.reduce(
    (acc, ex) => acc + Object.values(ex.grades).filter(g => g === 'O').length, 0);
  const gradeScore: Record<string, number> = { O: 5, E: 4, A: 3, P: 2, D: 1, T: 0 };
  const allGrades = state.examResults.flatMap(ex => Object.values(ex.grades));
  const avgGrade = allGrades.length ? allGrades.reduce((a, g) => a + gradeScore[g], 0) / allGrades.length : 0;
  const championCount = state.duelRecords.filter(d => d.champion).length;
  const closeFriends = Object.values(state.npcAffinity).filter(a => a >= cfg.friendship.minAffinity).length;
  const avgSubjectStat = SUBJECTS.reduce((a, k) => a + state.stats[k], 0) / SUBJECTS.length;
  const myPoints = state.housePoints[state.house];

  // 1. 히든: 금지된 비밀 체인 완주
  if (state.flags.secret_complete) {
    return { key: 'hidden_secret', reasons: ['금지된 복도의 비밀을 끝까지 파헤쳤다', `용기 ${Math.floor(state.stats.courage)} — 그 문을 열 수 있었던 이유`] };
  }

  // 2. 수석 입학생: O 등급 4개 이상 + 평균 E(4.0) 이상
  if (oCount >= cfg.headStudent.minGradeCount.O && avgGrade >= 4) {
    return { key: 'head_student', reasons: [`최우수(O) 등급 ${oCount}개`, '전 학기 평균 "기대 이상" 이상 유지'] };
  }

  // 3. 결투 챔피언: 3개 학기 토너먼트 전부 우승
  if (championCount >= 3) {
    return { key: 'duel_champion', reasons: ['1·2·3학기 토너먼트 전승 우승', `어둠의 마법 방어술 ${Math.floor(state.stats.dada)}`] };
  }

  // 4. 우정: 호감도 90+ NPC 3명 이상
  if (closeFriends >= cfg.friendship.npcCount) {
    return { key: 'friendship', reasons: [`호감도 90을 넘긴 친구 ${closeFriends}명`, `매력 ${Math.floor(state.stats.charm)} — 사람을 끄는 힘`] };
  }

  // 5. 퇴학 위기: 기숙사 점수 감점 과다 + 저성적 (둘 다 충족해야 배드)
  if (myPoints <= cfg.expelled.maxHousePoints && avgSubjectStat <= cfg.expelled.maxAvgStat) {
    return { key: 'expelled', reasons: [`기숙사 점수 ${myPoints}점 — 감점의 기록`, `과목 평균 ${Math.round(avgSubjectStat)} — 교수 회의의 단골 안건`] };
  }

  // 6. 기본: 평범한 1학년
  reasons.push(`과목 평균 ${Math.round(avgSubjectStat)}`, `친구 ${Object.keys(state.npcAffinity).length}명과의 1년`);
  if (championCount > 0) reasons.push(`토너먼트 우승 ${championCount}회`);
  return { key: 'ordinary', reasons };
}
