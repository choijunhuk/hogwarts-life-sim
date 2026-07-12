// ============================================================
// 조건 판정 + 결과 적용 — 순수 함수. 이벤트/선택지/트리거가 공유.
// ============================================================
import type { GameState, StatRequirement, Outcome } from '../types';
import { clampStat, affinityMultiplier, applyGalleonPassive } from './growth';

/** 조건 충족 여부. 선택지 잠금 표시와 트리거 평가 양쪽에서 사용 */
export function meetsRequirement(state: GameState, req?: StatRequirement): boolean {
  if (!req) return true;
  if (req.stats) {
    for (const [k, v] of Object.entries(req.stats)) {
      if ((state.stats as unknown as Record<string, number>)[k] < (v as number)) return false;
    }
  }
  if (req.spells && !req.spells.every(s => state.knownSpells.includes(s))) return false;
  if (req.items && !req.items.every(i => state.inventory.includes(i))) return false;
  if (req.flags) {
    for (const [k, v] of Object.entries(req.flags)) {
      // 플래그 조건: true 요구 → 존재해야 함, false 요구 → 없거나 false여야 함
      if (Boolean(state.flags[k]) !== v) return false;
    }
  }
  if (req.affinity) {
    for (const [npc, min] of Object.entries(req.affinity)) {
      if ((state.npcAffinity[npc] ?? 0) < min) return false;
    }
  }
  if (req.galleons !== undefined && state.galleons < req.galleons) return false;
  return true;
}

/** 조건을 사람이 읽을 문구로 — 회색 선택지에 "무엇이 부족한지" 보여주기 위함 */
export function describeRequirement(req: StatRequirement, statNames: Record<string, string>, npcNames: Record<string, string>, spellNames: Record<string, string>): string {
  const parts: string[] = [];
  if (req.stats) for (const [k, v] of Object.entries(req.stats)) parts.push(`${statNames[k] ?? k} ${v}+`);
  if (req.spells) for (const s of req.spells) parts.push(`주문: ${spellNames[s] ?? s}`);
  if (req.items) for (const i of req.items) parts.push(`아이템: ${i}`);
  if (req.affinity) for (const [n, v] of Object.entries(req.affinity)) parts.push(`${npcNames[n] ?? n} 호감도 ${v}+`);
  if (req.galleons) parts.push(`${req.galleons}갈레온`);
  if (req.flags) parts.push('특정 사건 경험'); // 플래그는 내부명 노출 대신 뭉뚱그림 — 스포일러 방지
  return parts.join(', ');
}

/**
 * Outcome 1건을 상태에 적용해 새 GameState 반환 (불변 갱신).
 * 매력→호감도 배율, 슬리데린→갈레온 배율 등 패시브를 여기서 일괄 처리 —
 * 이벤트 데이터는 "기본값"만 쓰면 되도록.
 */
export function applyOutcome(state: GameState, o: Outcome): GameState {
  const next: GameState = {
    ...state,
    stats: { ...state.stats },
    npcAffinity: { ...state.npcAffinity },
    flags: { ...state.flags },
    housePoints: { ...state.housePoints },
    inventory: [...state.inventory],
    scheduledEvents: [...state.scheduledEvents],
  };
  if (o.stats) {
    for (const [k, v] of Object.entries(o.stats)) {
      const key = k as keyof typeof next.stats;
      next.stats[key] = clampStat(next.stats[key] + (v as number));
    }
  }
  if (o.affinity) {
    const mult = affinityMultiplier(next.stats.charm);
    for (const [npc, v] of Object.entries(o.affinity)) {
      const delta = v as number;
      // 매력 보정은 "상승"에만 적용 — 하락까지 커지면 매력이 페널티가 됨
      const applied = delta > 0 ? delta * mult : delta;
      next.npcAffinity[npc] = Math.max(0, Math.min(100, (next.npcAffinity[npc] ?? 0) + applied));
    }
  }
  if (o.flags) Object.assign(next.flags, o.flags);
  if (o.housePoints) next.housePoints[next.house] += o.housePoints;
  if (o.galleons) next.galleons = Math.max(0, next.galleons + applyGalleonPassive(o.galleons, next.house));
  if (o.items?.add) next.inventory.push(...o.items.add);
  if (o.items?.remove) next.inventory = next.inventory.filter(i => !o.items!.remove!.includes(i));
  if (o.scheduleEvent) next.scheduledEvents.push({ ...o.scheduleEvent });
  return next;
}

export function applyOutcomes(state: GameState, outcomes: Outcome[]): GameState {
  return outcomes.reduce(applyOutcome, state);
}
