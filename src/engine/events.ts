// ============================================================
// 이벤트 엔진 — 매주 시작 시 트리거 평가, 이번 주 이벤트 1개 선정
// 순수 함수. 랜덤은 rng 주입 가능 (시뮬레이션 봇 재현용).
// ============================================================
import type { GameEvent, GameState } from '../types';
import { meetsRequirement } from './conditions';

import daily from '../data/events/daily.json';
import fixed from '../data/events/fixed.json';
import conditional from '../data/events/conditional.json';
import affinity from '../data/events/affinity.json';

/** 전체 이벤트 레지스트리 — id로 조회 */
export const ALL_EVENTS: GameEvent[] = [
  ...(daily.events as GameEvent[]),
  ...(fixed.events as GameEvent[]),
  ...(conditional.events as GameEvent[]),
  ...(affinity.events as GameEvent[]),
];

const EVENT_BY_ID = new Map(ALL_EVENTS.map(e => [e.id, e]));
export function getEvent(id: string): GameEvent | undefined {
  return EVENT_BY_ID.get(id);
}

/**
 * 이번 주 발동 이벤트 선정. 우선순위:
 *   1. 예약 이벤트 (scheduleEvent로 걸린 것) — 스토리 연속성이 최우선
 *   2. weekExact 고정 이벤트 (입학식 등)
 *   3. 조건/확률 이벤트 중 priority 높은 것 → 확률 통과한 것 중 랜덤 1개
 * 주당 1개만 발동 — 결정 사항: 여러 개 연달아 나오면 주간 루프 리듬이 깨짐.
 */
export function pickWeeklyEvent(state: GameState, rng: () => number = Math.random): GameEvent | null {
  // 1. 예약 이벤트
  const due = state.scheduledEvents.find(s => s.week <= state.week);
  if (due) {
    const ev = EVENT_BY_ID.get(due.eventId);
    if (ev) return ev;
  }

  const fired = new Set(state.firedEvents);
  const candidates = ALL_EVENTS.filter(ev => {
    const t = ev.trigger;
    // once 기본 true — 재발동은 명시적으로 once:false일 때만
    if (t.once !== false && fired.has(ev.id)) return false;
    if (t.house && t.house !== state.house) return false;
    if (t.weekExact !== undefined && t.weekExact !== state.week) return false;
    if (t.weekExact === undefined) {
      if (t.weekMin !== undefined && state.week < t.weekMin) return false;
      if (t.weekMax !== undefined && state.week > t.weekMax) return false;
    }
    if (!meetsRequirement(state, t.requirement)) return false;
    return true;
  });
  if (candidates.length === 0) return null;

  // 2. 고정 이벤트 우선
  const exact = candidates.filter(e => e.trigger.weekExact !== undefined);
  if (exact.length > 0) return exact[0];

  // 3. priority 내림차순 → 최고 priority 그룹에서 확률 판정 → 통과한 것 중 랜덤
  const maxPri = Math.max(...candidates.map(e => e.trigger.priority ?? 0));
  const top = candidates.filter(e => (e.trigger.priority ?? 0) === maxPri);
  const passed = top.filter(e => rng() < (e.trigger.chance ?? 1));
  if (passed.length === 0) return null;
  return passed[Math.floor(rng() * passed.length)];
}

/** 호감도 구간 이벤트 체크 — 주말 교류 직후 호출. 30/60/90 도달 시 해당 이벤트 반환 */
export function pickAffinityEvent(
  state: GameState,
  npcAffinityEvents: { npcId: string; at: number; eventId: string }[],
): GameEvent | null {
  const fired = new Set(state.firedEvents);
  for (const ae of npcAffinityEvents) {
    if (fired.has(ae.eventId)) continue;
    if ((state.npcAffinity[ae.npcId] ?? 0) >= ae.at) {
      const ev = EVENT_BY_ID.get(ae.eventId);
      if (ev) return ev;
    }
  }
  return null;
}
