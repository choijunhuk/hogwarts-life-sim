// ============================================================
// 턴제 결투 엔진 — 순수 함수. UI는 DuelState를 렌더만 한다.
// 메커니즘: 공격/방패(카운터)/디버프(기절·무장해제)/회복 4종.
// 설계 의도: 단순하지만 "스탯 투자가 체감"되도록 —
//   dada → 내 HP, charms → 명중 보정, flying → 선공 판정.
// ============================================================
import balance from '../data/balance.json';
import type { Spell, Stats } from '../types';
import { getSpell } from './spells';

export interface Duelist {
  name: string;
  icon: string;
  hp: number;
  maxHp: number;
  power: number;        // 공격 배율
  aggression: number;   // AI 성향 0~1 (높을수록 공격 선호)
  speed: number;        // 선공 판정
  spells: string[];     // 사용 주문 id
  stunned: boolean;     // 다음 턴 스킵
  disarmTurns: number;  // 남은 무장해제 턴 (공격력 -30%)
  shielded: boolean;    // 방패 활성 (다음 피격 무효 + 카운터)
  hitBonus: number;     // 명중 보정
}

export interface DuelState {
  player: Duelist;
  foe: Duelist;
  turn: number;
  playerTurn: boolean;  // 지금 행동할 쪽
  /** 상대가 이번 턴에 쓰려는 주문 id — UI는 유형 힌트만 노출 (텔레그래프 → 카운터 플레이) */
  foeIntent: string;
  log: string[];
  over: boolean;
  playerWon: boolean;
}

export interface FoeConfig {
  name: string;
  icon: string;
  hpMult: number;
  powerMult: number;
  aggression: number;
  speed: number;
  spells: string[];
}

const D = balance.duel;

/** 기본 공격 — 결투 주문을 하나도 못 배운 초반 대비 폴백. 누구나 쓸 수 있는 약한 불꽃. */
export const BASIC_BOLT: Spell = {
  id: 'basic_bolt',
  name: '기본 불꽃',
  school: 'charms',
  learnAt: 0,
  description: '지팡이 끝에서 튀는 작은 불꽃. 화려하진 않지만 확실하다.',
  duel: { power: 8, accuracy: 0.9, type: 'attack' },
};

/** id → 주문 (기본 불꽃 포함) */
export function resolveDuelSpell(id: string): Spell | undefined {
  if (id === BASIC_BOLT.id) return BASIC_BOLT;
  return getSpell(id);
}
const DISARM_MULT = 0.7;   // 무장해제 시 공격력 배율
const COUNTER_RATIO = 0.5; // 방패 카운터 반사율

/** 결투 시작 상태 생성. termKey로 학기 난이도 배율 적용 */
export function createDuel(stats: Stats, equipped: string[], foeCfg: FoeConfig, term: 1 | 2 | 3, rng: () => number = Math.random): DuelState {
  const termCfg = D.tournament[`term${term}` as keyof typeof D.tournament];
  const playerMaxHp = Math.round(D.playerBaseHp + stats.dada * D.hpPerDadaPoint);
  const foeMaxHp = Math.round(termCfg.hp * foeCfg.hpMult);

  const player: Duelist = {
    name: '나', icon: '🧙', hp: playerMaxHp, maxHp: playerMaxHp,
    power: 1, aggression: 0, speed: stats.flying,
    spells: equipped, stunned: false, disarmTurns: 0, shielded: false,
    hitBonus: stats.charms * D.hitBonusPerCharmsPoint,
  };
  const foe: Duelist = {
    name: foeCfg.name, icon: foeCfg.icon, hp: foeMaxHp, maxHp: foeMaxHp,
    power: termCfg.powerMult * foeCfg.powerMult,
    aggression: foeCfg.aggression, speed: foeCfg.speed,
    spells: foeCfg.spells, stunned: false, disarmTurns: 0, shielded: false,
    hitBonus: 0,
  };

  // 선공 판정: 비행술(반응속도) + 랜덤. 동률이면 플레이어 우선 (플레이어 우대)
  const playerFirst = player.speed + rng() * 20 >= foe.speed + rng() * 20;
  const state: DuelState = {
    player, foe, turn: 1, playerTurn: playerFirst,
    foeIntent: '',
    log: [playerFirst ? '반사신경이 앞섰다 — 선공!' : `${foe.name}이(가) 먼저 움직인다!`],
    over: false, playerWon: false,
  };
  // 첫 턴 상대 의도 결정 — UI가 시작부터 힌트를 보여줄 수 있게
  state.foeIntent = foeChooseSpell(state, rng).id;
  return state;
}

/** 한 명의 행동을 적용. actor/target은 state 내부 객체의 얕은 복사본 기준 */
function performMove(state: DuelState, actorIsPlayer: boolean, spell: Spell, rng: () => number): DuelState {
  const s: DuelState = {
    ...state,
    player: { ...state.player },
    foe: { ...state.foe },
    log: [...state.log],
  };
  const actor = actorIsPlayer ? s.player : s.foe;
  const target = actorIsPlayer ? s.foe : s.player;
  const move = spell.duel!;

  // 행동하면 자기 방패는 해제 (방패는 "다음 피격까지"만 유지)
  actor.shielded = false;

  if (move.type === 'shield') {
    actor.shielded = true;
    s.log.push(`${actor.icon} ${spell.name}! 빛의 방패가 펼쳐진다.`);
    return s;
  }

  if (move.type === 'heal') {
    const amount = Math.round(move.power * (0.9 + rng() * 0.2));
    actor.hp = Math.min(actor.maxHp, actor.hp + amount);
    s.log.push(`${actor.icon} ${spell.name}! 상처가 아물었다 (+${amount}).`);
    return s;
  }

  // 명중 판정 — 플레이어는 주문학 보정
  const hit = rng() < move.accuracy + actor.hitBonus;
  if (!hit) {
    s.log.push(`${actor.icon} ${spell.name} — 빗나갔다!`);
    return s;
  }

  // 방패 카운터: 공격이 방패에 막히고 위력 일부가 반사됨 — 단, 관통(pierce)은 방패를 무시
  if (target.shielded && move.effect !== 'pierce') {
    target.shielded = false;
    const reflect = Math.round(move.power * actor.power * COUNTER_RATIO);
    actor.hp = Math.max(0, actor.hp - reflect);
    s.log.push(`${target.icon} 방패가 ${spell.name}을(를) 튕겨냈다! 반사 피해 ${reflect}!`);
  } else {
    if (target.shielded && move.effect === 'pierce') {
      target.shielded = false; // 방패는 소모시키되 카운터는 없음
      s.log.push(`${actor.icon} ${spell.name}이(가) 방패를 꿰뚫었다!`);
    }
    const disarmed = actor.disarmTurns > 0 ? DISARM_MULT : 1;
    const dmg = Math.round(move.power * actor.power * disarmed * (0.8 + rng() * 0.4));
    target.hp = Math.max(0, target.hp - dmg);
    if (dmg > 0) s.log.push(`${actor.icon} ${spell.name} 명중! ${target.icon} -${dmg}`);
    // 특수효과
    if (move.effect === 'stun') { target.stunned = true; s.log.push(`${target.icon} 몸이 굳었다 — 다음 턴을 잃는다!`); }
    if (move.effect === 'disarm') { target.disarmTurns = 2; s.log.push(`${target.icon} 지팡이가 흔들린다 — 공격력 감소 (2턴)`); }
    if (move.effect === 'drain' && dmg > 0) {
      const heal = Math.round(dmg * 0.5);
      actor.hp = Math.min(actor.maxHp, actor.hp + heal);
      s.log.push(`${actor.icon} 빼앗은 기력으로 회복 (+${heal})`);
    }
  }

  if (actor.disarmTurns > 0) actor.disarmTurns--;

  // 승패 판정
  if (s.foe.hp <= 0) { s.over = true; s.playerWon = true; s.log.push('🏆 승리! 상대가 지팡이를 떨어뜨렸다.'); }
  else if (s.player.hp <= 0) { s.over = true; s.playerWon = false; s.log.push('💫 패배… 눈앞에 별이 돈다.'); }
  return s;
}

/** AI 주문 선택 — 가중치 기반. aggression은 balance/duelists.json에서 튜닝 */
export function foeChooseSpell(state: DuelState, rng: () => number = Math.random): Spell {
  const foe = state.foe;
  const spells = foe.spells.map(getSpell).filter((sp): sp is Spell => Boolean(sp?.duel));
  const attack = spells.filter(sp => sp.duel!.type === 'attack');
  const shield = spells.filter(sp => sp.duel!.type === 'shield');
  const debuff = spells.filter(sp => sp.duel!.type === 'debuff');
  const heal = spells.filter(sp => sp.duel!.type === 'heal');

  // 우선순위 휴리스틱: 빈사면 회복 → 상대 방패면 디버프로 낭비 회피 → 성향에 따라 공/방
  if (heal.length && foe.hp < foe.maxHp * 0.3 && rng() < 0.7) return heal[0];
  if (state.player.shielded && debuff.length && rng() < 0.6) return debuff[Math.floor(rng() * debuff.length)];
  if (shield.length && rng() > foe.aggression) return shield[0];
  const pool = [...attack, ...(debuff.length && rng() < 0.35 ? debuff : [])];
  // 주문 데이터가 비어도 크래시 없이 기본 불꽃 폴백 (duelists.json 편집 실수 방어)
  if (pool.length === 0) return spells[0] ?? BASIC_BOLT;
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * 플레이어 턴 실행 → (결투가 안 끝났으면) 상대 턴까지 자동 진행.
 * 기절 처리 포함. UI는 이 함수 하나만 부르면 됨.
 */
export function playRound(state: DuelState, playerSpellId: string, rng: () => number = Math.random): DuelState {
  let s = state;
  if (s.over) return s;

  // --- 플레이어 행동 ---
  const playerAct = (st: DuelState): DuelState => {
    if (st.player.stunned) {
      return { ...st, player: { ...st.player, stunned: false }, log: [...st.log, '🧙 몸이 굳어 움직일 수 없다!'] };
    }
    const spell = resolveDuelSpell(playerSpellId);
    return spell?.duel ? performMove(st, true, spell, rng) : st;
  };

  // --- 상대 행동: 예고했던 의도(foeIntent)를 그대로 실행 — 텔레그래프의 약속 ---
  let foeWasStunned = false;
  const foeAct = (st: DuelState): DuelState => {
    foeWasStunned = st.foe.stunned;
    if (foeWasStunned) {
      return { ...st, foe: { ...st.foe, stunned: false }, log: [...st.log, `${st.foe.icon} 상대는 굳은 채 턴을 흘려보냈다.`] };
    }
    const foeSpell = resolveDuelSpell(st.foeIntent) ?? foeChooseSpell(st, rng);
    return performMove(st, false, foeSpell, rng);
  };

  // 선공 판정(playerTurn)이 실제 행동 순서를 결정 — 비행술 스탯이 결투에서 의미를 갖는 지점.
  // 선공자가 이 라운드에 결투를 끝내면 후공자는 행동 기회를 잃는다.
  const [first, second] = s.playerTurn ? [playerAct, foeAct] : [foeAct, playerAct];
  s = first(s);
  if (s.over) return s;
  s = second(s);

  // 다음 턴 의도: 기절로 의도를 못 썼으면 그대로 유지 (예고한 약속은 지킨다), 행동했으면 재결정
  const nextIntent = s.over || foeWasStunned ? s.foeIntent : foeChooseSpell(s, rng).id;
  return { ...s, turn: s.turn + 1, foeIntent: nextIntent };
}
