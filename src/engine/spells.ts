// ============================================================
// 주문 습득 — 과목 스탯이 learnAt 도달 시 자동 습득
// ============================================================
import spellData from '../data/spells.json';
import type { Spell, Stats } from '../types';

export const ALL_SPELLS: Spell[] = spellData.spells as Spell[];
const SPELL_BY_ID = new Map(ALL_SPELLS.map(s => [s.id, s]));

export function getSpell(id: string): Spell | undefined {
  return SPELL_BY_ID.get(id);
}

/** 현재 스탯으로 새로 습득 가능한 주문 목록 (이미 아는 것 제외) */
export function newlyLearnedSpells(stats: Stats, known: string[]): Spell[] {
  const knownSet = new Set(known);
  return ALL_SPELLS.filter(sp => !knownSet.has(sp.id) && stats[sp.school] >= sp.learnAt);
}

/** 결투 장착 가능한 주문만 */
export function duelableSpells(known: string[]): Spell[] {
  return known.map(id => SPELL_BY_ID.get(id)).filter((s): s is Spell => Boolean(s?.duel));
}
