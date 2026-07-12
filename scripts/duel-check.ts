// 결투 엔진 셀프 체크 — 실행: npx tsx scripts/duel-check.ts
// 신규 효과(pierce/drain)와 방패 카운터의 계약을 고정한다.
import { createDuel, playRound, type DuelState } from '../src/engine/duel';
import type { Stats } from '../src/types';

const stats: Stats = {
  charms: 70, potions: 60, transfiguration: 70, dada: 75, flying: 40, herbology: 30,
  courage: 30, intellect: 35, charm: 20, stamina: 85,
};
const foe = { name: '검증봇', icon: '🤖', hpMult: 1, powerMult: 1, aggression: 0.5, speed: 10, spells: ['stupefy', 'protego'] };
const rng = () => 0.5; // 결정론 (명중 확정, 랜덤 보정 고정)

let failed = 0;
const check = (name: string, cond: boolean) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failed++;
};

// 1. pierce: 상대가 방패를 들고 있어도 피해가 들어가고 카운터(반사)가 없어야 함
{
  let d: DuelState = createDuel(stats, ['accio'], foe, 1, rng);
  d = { ...d, foe: { ...d.foe, shielded: true } };
  const myHpBefore = d.player.hp;
  const foeHpBefore = d.foe.hp;
  const next = playRound(d, 'accio', rng);
  check('pierce: 방패 무시 피해', next.foe.hp < foeHpBefore || next.over);
  check('pierce: 카운터 반사 없음 (내 HP는 상대 공격으로만 감소)', next.log.every(l => !l.includes('튕겨냈다')));
  check('pierce: 방패 소모됨', next.foe.shielded === false);
  void myHpBefore;
}

// 2. drain: 명중 시 "회복 로그 + 회복량만큼 HP 상승" 계약을 직접 검증
{
  let d: DuelState = createDuel(stats, ['levicorpus'], foe, 1, rng);
  d = { ...d, player: { ...d.player, hp: 30 } }; // 깎아두고 회복 관찰
  const next = playRound(d, 'levicorpus', rng);
  const drainLog = next.log.find(l => l.includes('빼앗은 기력'));
  // 로그에서 회복량 파싱 → 상대 반격 피해와 무관하게 "회복이 실제 반영됐는지" 계산으로 확인
  const healed = drainLog ? Number((drainLog.match(/\+(\d+)/) || [])[1]) : 0;
  const foeDmgToMe = next.log
    .filter(l => l.includes('🧙 -') || l.includes('반사 피해'))
    .reduce((a, l) => a + Number((l.match(/-(\d+)|반사 피해 (\d+)/) || []).slice(1).find(Boolean) ?? 0), 0);
  check('drain: 흡수 회복 반영 (HP = 30 - 피격 + 회복)', Boolean(drainLog) && healed > 0 && next.player.hp === Math.min(d.player.maxHp, 30 - foeDmgToMe + healed));
}

// 3. 일반 공격은 방패에 막히고(피해 0) 반사돼야 함 (pierce가 깨뜨리면 안 되는 기존 계약)
{
  let d: DuelState = createDuel(stats, ['stupefy'], foe, 1, rng);
  d = { ...d, foe: { ...d.foe, shielded: true } };
  const foeHpBefore = d.foe.hp;
  const next = playRound(d, 'stupefy', rng);
  check('일반 공격: 방패 카운터 발동 + 상대 무피해', next.log.some(l => l.includes('튕겨냈다')) && next.foe.hp === foeHpBefore);
}

// 4. 텔레그래프: foeIntent 항상 유효한 주문 id
{
  let d = createDuel(stats, ['stupefy'], foe, 1, rng);
  let ok = d.foeIntent.length > 0;
  for (let i = 0; i < 10 && !d.over; i++) {
    d = playRound(d, 'stupefy', rng);
    if (!d.over && d.foeIntent.length === 0) ok = false;
  }
  check('텔레그래프: foeIntent 상시 유효', ok);
}

console.log(failed === 0 ? '\n결투 엔진 체크 통과' : `\n${failed}개 실패`);
process.exit(failed === 0 ? 0 : 1);
