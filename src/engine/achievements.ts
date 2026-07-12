// ============================================================
// 업적 시스템 — 순수 판정 함수. GameState의 flags/기록만 읽는다.
// 별도 저장 없음: 업적은 항상 현재 상태에서 재계산 (저장 동기화 버그 원천 차단).
// 단, 엔딩 도감(endingsSeen)만은 회차를 넘어 유지되는 메타 진행.
// ============================================================
import type { GameState } from '../types';
import { ALL_SPELLS } from './spells';
import { ALL_EVENTS } from './events';
import balance from '../data/balance.json';

export interface AchievementDef {
  id: string;
  icon: string;
  title: string;
  /** 미달성 시 보여줄 힌트 — 스포일러는 뭉뚱그림 */
  hint: string;
  check: (s: GameState) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_spell', icon: '🪄', title: '첫 주문',
    hint: '수업 스탯을 올려 주문을 하나 습득한다',
    check: s => s.knownSpells.length >= 1,
  },
  {
    id: 'spell_master', icon: '📖', title: '주문 도감 완성',
    hint: '모든 주문을 습득한다',
    check: s => s.knownSpells.length >= ALL_SPELLS.length,
  },
  {
    id: 'snitch', icon: '🟡', title: '수색꾼의 자질',
    hint: '퀴디치 연습에서 골든 스니치를 잡는다',
    check: s => Boolean(s.flags.caught_snitch),
  },
  {
    id: 'grand_tour', icon: '🗺️', title: '호그와트 완전 정복',
    hint: '자유 비행으로 랜드마크 여섯 곳을 전부 발견한다',
    check: s => Boolean(s.flags.grand_tour),
  },
  {
    id: 'champion_once', icon: '⚡', title: '토너먼트 우승',
    hint: '결투 토너먼트에서 한 번 우승한다',
    check: s => s.duelRecords.some(d => d.champion),
  },
  {
    id: 'champion_all', icon: '👑', title: '무패의 결투가',
    hint: '세 학기 토너먼트를 전부 우승한다',
    check: s => s.duelRecords.filter(d => d.champion).length >= 3,
  },
  {
    id: 'best_friend', icon: '🤝', title: '둘도 없는 친구',
    hint: '누군가의 호감도를 90까지 올린다',
    check: s => Object.values(s.npcAffinity).some(a => a >= 90),
  },
  {
    id: 'social', icon: '💞', title: '모두의 친구',
    hint: '호감도 90 이상 친구를 세 명 만든다',
    // 우정 엔딩과 같은 기준을 공유 — balance 튜닝 시 함께 움직이도록
    check: s => Object.values(s.npcAffinity).filter(a => a >= balance.ending.friendship.minAffinity).length >= balance.ending.friendship.npcCount,
  },
  {
    id: 'secret', icon: '🗝️', title: '금지된 비밀',
    hint: '학교 깊은 곳의 비밀을 끝까지 파헤친다',
    check: s => Boolean(s.flags.secret_complete),
  },
  {
    id: 'kitchen', icon: '🥧', title: '주방의 단골',
    hint: '어딘가에 있다는 주방 입구를 찾아낸다',
    check: s => Boolean(s.flags.found_kitchen),
  },
  {
    id: 'forest', icon: '🌲', title: '숲의 가장자리',
    hint: '금지된 숲 근처까지 다녀온다',
    check: s => Boolean(s.flags.forest_visited),
  },
  {
    id: 'straight_o', icon: '🏆', title: '전 과목 최우수',
    hint: '한 학기 시험에서 전 과목 O를 받는다',
    check: s => s.examResults.some(ex => Object.values(ex.grades).every(g => g === 'O')),
  },
  {
    id: 'iron_body', icon: '💪', title: '무쇠 체력',
    hint: '양호실 신세 한 번 없이 1년을 완주한다',
    check: s => s.week >= 36 && s.infirmaryWeeks === 0,
  },
  {
    id: 'rich', icon: '💰', title: '어린 부자',
    hint: '갈레온을 100닢 모은다',
    check: s => s.galleons >= 100,
  },
  {
    id: 'collector', icon: '📚', title: '이야기 수집가',
    hint: '전체 이벤트의 절반 이상을 경험한다',
    check: s => s.firedEvents.length >= Math.ceil(ALL_EVENTS.length / 2),
  },
];

/** 달성한 업적 id 집합 */
export function unlockedAchievements(s: GameState): Set<string> {
  return new Set(ACHIEVEMENTS.filter(a => a.check(s)).map(a => a.id));
}

/** 이벤트 수집률 표시용 */
export function eventCollection(s: GameState): { seen: number; total: number } {
  return { seen: s.firedEvents.length, total: ALL_EVENTS.length };
}
