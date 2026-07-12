// ============================================================
// 스탯 성장 엔진 — 순수 함수만. React/스토어 의존 금지.
// (자동 시뮬레이션 봇이 UI 없이 이 모듈만 돌릴 수 있어야 함)
// ============================================================
import balance from '../data/balance.json';
import type { Stats, StatKey, SubjectKey, HouseKey, WeekSchedule } from '../types';

const STAT_MAX = balance.stats.max;

/** 0 이상 max 이하로 클램프 */
export function clampStat(v: number): number {
  return Math.max(0, Math.min(STAT_MAX, v));
}

/**
 * 수확 체감 성장 공식.
 * 증가량 = 기본값 × (1 - 현재스탯/최대치) + rand(0, 랜덤보정)
 * 왜 이렇게? 스탯이 높을수록 같은 수업의 효율이 떨어지게 해서
 * "한 과목 올인"보다 "약한 과목 보강"이 자연스럽게 이득이 되도록.
 */
export function statGain(current: number, base: number, random: number, rng: () => number = Math.random): number {
  const diminish = 1 - current / STAT_MAX;
  return base * diminish + rng() * random;
}

/** 기숙사 패시브 반영한 스탯 1종 성장량 */
export function gainFor(stat: StatKey, current: number, house: HouseKey, rng: () => number = Math.random): number {
  const isDerived = ['courage', 'intellect', 'charm', 'stamina'].includes(stat);
  const base = isDerived ? balance.stats.derivedGainBase : balance.stats.classGainBase;
  const random = isDerived ? balance.stats.derivedGainRandom : balance.stats.classGainRandom;
  let g = statGain(current, base, random, rng);
  // 기숙사 패시브: 그리핀도르(용기), 래번클로(지력) 성장 배율
  if (stat === 'courage' && house === 'gryffindor') g *= balance.housePassive.gryffindor.courageGainMult;
  if (stat === 'intellect' && house === 'ravenclaw') g *= balance.housePassive.ravenclaw.intellectGainMult;
  return g;
}

/** 주중 수업 5일 결과: 스탯 변화 + 체력 소모. 반환은 "델타"가 아닌 새 Stats. */
export interface WeekClassResult {
  newStats: Stats;
  gains: Partial<Record<SubjectKey, number>>; // 연출용 — 과목별 상승량
  staminaCost: number;
}

export function runWeekClasses(stats: Stats, schedule: WeekSchedule, house: HouseKey, rng: () => number = Math.random): WeekClassResult {
  const newStats: Stats = { ...stats };
  const gains: Partial<Record<SubjectKey, number>> = {};
  for (const subject of schedule) {
    const g = gainFor(subject, newStats[subject], house, rng);
    newStats[subject] = clampStat(newStats[subject] + g);
    gains[subject] = (gains[subject] ?? 0) + g;
  }
  // 비행 수업은 몸을 쓰니 용기도 소폭 성장 — 결정 사항: 파생 스탯이 수업만으로 0에 머물지 않게 하는 최소 연결고리
  if (schedule.includes('flying')) {
    newStats.courage = clampStat(newStats.courage + gainFor('courage', newStats.courage, house, rng) * 0.3);
  }
  const staminaCost = balance.stamina.costPerClass * schedule.length;
  newStats.stamina = clampStat(newStats.stamina - staminaCost + balance.stamina.weeklyRecover
    + (house === 'hufflepuff' ? balance.housePassive.hufflepuff.staminaRecoverBonus : 0));
  return { newStats, gains, staminaCost };
}

/** 매력 스탯에 따른 호감도 상승 배율: 1 + 매력/10 * 0.1 (매력 50 → +50%) */
export function affinityMultiplier(charm: number): number {
  return 1 + (charm / 10) * balance.affinity.charmBonusPer10;
}

/** 갈레온 획득 시 슬리데린 패시브 적용 (양수 획득에만) */
export function applyGalleonPassive(amount: number, house: HouseKey): number {
  if (amount > 0 && house === 'slytherin') return Math.round(amount * balance.housePassive.slytherin.galleonMult);
  return amount;
}
