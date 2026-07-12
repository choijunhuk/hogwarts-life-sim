// ============================================================
// 36주 자동 시뮬레이션 봇 — 랜덤 선택 플레이어 N명을 돌려
// 최종 스탯 분포 / 엔딩 분포 / 양호실 횟수를 출력한다.
// 실행: npx tsx scripts/simulate.ts [횟수]
// 용도: balance.json 튜닝 근거. UI 없이 engine/만 사용 (React 무관).
// ============================================================
import balance from '../src/data/balance.json';
import { runWeekClasses, clampStat, gainFor } from '../src/engine/growth';
import { pickWeeklyEvent } from '../src/engine/events';
import { meetsRequirement, applyOutcomes } from '../src/engine/conditions';
import { newlyLearnedSpells, duelableSpells } from '../src/engine/spells';
import { createDuel, playRound, BASIC_BOLT, type FoeConfig } from '../src/engine/duel';
import { runExam, rivalExamScore } from '../src/engine/exam';
import { judgeEnding } from '../src/engine/ending';
import duelists from '../src/data/duelists.json';
import type { GameState, HouseKey, SubjectKey, WeekSchedule, ExamGrade } from '../src/types';

const N = Number(process.argv[2] ?? 300);
const SUBJECTS: SubjectKey[] = ['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology'];
const HOUSES: HouseKey[] = ['gryffindor', 'hufflepuff', 'ravenclaw', 'slytherin'];
const WEEKENDS = ['library', 'quidditch', 'greenhouse', 'commonroom', 'rest'] as const;

function rand<T>(arr: readonly T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

function freshState(house: HouseKey): GameState {
  const s = balance.stats.startBase;
  return {
    scene: 'hub', week: 1, term: 1, playerName: 'bot', blood: 'halfblood', house,
    housePoints: { gryffindor: 0, hufflepuff: 0, ravenclaw: 0, slytherin: 0 },
    stats: { charms: s, potions: s, transfiguration: s, dada: s, flying: s, herbology: s, courage: s, intellect: s, charm: s, stamina: balance.stamina.start },
    galleons: balance.economy.startGalleons,
    knownSpells: [], inventory: [], npcAffinity: {}, rivalry: balance.rivalry.start,
    flags: {}, eventLog: [], schedule: ['charms', 'potions', 'transfiguration', 'dada', 'herbology'],
    firedEvents: [], scheduledEvents: [], duelRecords: [], examResults: [],
    infirmaryWeeks: 0, newGamePlus: false, clearCount: 0, endingsSeen: [],
  };
}

/** 결투 1판 — 플레이어도 랜덤 주문 선택 */
function simDuel(state: GameState, foe: FoeConfig, term: 1 | 2 | 3): boolean {
  const equipped = [BASIC_BOLT.id, ...duelableSpells(state.knownSpells).map(sp => sp.id)].slice(0, balance.duel.equipSlots);
  let d = createDuel(state.stats, equipped, foe, term);
  for (let t = 0; t < 60 && !d.over; t++) d = playRound(d, rand(equipped));
  return d.playerWon;
}

interface RunResult { ending: string; stats: GameState['stats']; infirmary: number; champions: number; oCount: number }

function simulateOne(): RunResult {
  let state = freshState(rand(HOUSES));
  let infirmary = 0;

  for (let week = 1; week <= 36; week++) {
    state.week = week;
    state.term = Math.ceil(week / 12) as 1 | 2 | 3;

    // 이벤트 (주 시작) — 랜덤 선택지 (조건 충족만)
    const ev = pickWeeklyEvent(state);
    if (ev) {
      state.firedEvents.push(ev.id);
      state.scheduledEvents = state.scheduledEvents.filter(se => se.eventId !== ev.id);
      for (const scene of ev.scenes) {
        if (!scene.choices?.length) continue;
        const ok = scene.choices.filter(c => meetsRequirement(state, c.requirement));
        if (ok.length) state = applyOutcomes(state, rand(ok).outcomes);
      }
    }

    // 수업: 랜덤 시간표
    const schedule = Array.from({ length: 5 }, () => rand(SUBJECTS)) as WeekSchedule;
    const r = runWeekClasses(state.stats, schedule, state.house);
    state.stats = r.newStats;
    state.knownSpells.push(...newlyLearnedSpells(state.stats, state.knownSpells).map(sp => sp.id));

    // 양호실 판정
    if (state.stats.stamina <= 0) {
      state.stats.stamina = clampStat(balance.stamina.infirmaryRecover);
      infirmary++;
    } else {
      // 주말 랜덤 행동 (체력 낮으면 휴식 선호 — 사람 플레이 근사)
      const action = state.stats.stamina < 30 ? 'rest' : rand(WEEKENDS);
      const w = balance.weekend[action] as { stamina?: number };
      // 실제 스토어와 동일하게 수확 체감 공식 사용 (flat 값 아님)
      if (action === 'library') state.stats.intellect = clampStat(state.stats.intellect + gainFor('intellect', state.stats.intellect, state.house));
      if (action === 'quidditch') state.stats.flying = clampStat(state.stats.flying + gainFor('flying', state.stats.flying, state.house));
      if (action === 'greenhouse') state.stats.herbology = clampStat(state.stats.herbology + gainFor('herbology', state.stats.herbology, state.house));
      if (action === 'commonroom') {
        const npc = rand(['roan', 'wren', 'posy', 'sable', 'marlow']);
        state.npcAffinity[npc] = Math.min(100, (state.npcAffinity[npc] ?? 0) + balance.weekend.commonroom.affinityGain * (1 + state.stats.charm / 100));
        state.stats.charm = clampStat(state.stats.charm + 1.5);
      }
      state.stats.stamina = clampStat(state.stats.stamina + (w.stamina ?? 0));
    }

    // 학기말: 토너먼트 + 시험
    if (week % 12 === 0) {
      const term = state.term;
      const foes = (duelists.tournaments as Record<string, FoeConfig[]>)[String(term)];
      let wins = 0;
      for (const foe of foes) { if (simDuel(state, foe, term)) wins++; else break; }
      const champion = wins >= 3;
      state.housePoints[state.house] += wins * balance.duel.winHousePoints + (champion ? balance.duel.championHousePoints : 0);
      state.duelRecords.push({ term, wins, champion });

      const exam = runExam(state.stats);
      const grades = Object.fromEntries(exam.map(e => [e.subject, e.grade])) as Record<SubjectKey, ExamGrade>;
      state.examResults.push({ term, grades });
      const avg = exam.reduce((a, e) => a + e.score, 0) / exam.length;
      state.rivalry += avg >= rivalExamScore(term) ? balance.rivalry.examWinDelta : balance.rivalry.examLoseDelta;
    }

    // 타 기숙사 점수
    for (const h of HOUSES) if (h !== state.house) state.housePoints[h] += Math.floor(Math.random() * 9);
  }

  const ending = judgeEnding(state);
  const oCount = state.examResults.reduce((a, ex) => a + Object.values(ex.grades).filter(g => g === 'O').length, 0);
  return { ending: ending.key, stats: state.stats, infirmary, champions: state.duelRecords.filter(d => d.champion).length, oCount };
}

// ---------- 실행 & 리포트 ----------
const results: RunResult[] = [];
for (let i = 0; i < N; i++) results.push(simulateOne());

const endingCount: Record<string, number> = {};
results.forEach(r => { endingCount[r.ending] = (endingCount[r.ending] ?? 0) + 1; });

const avgStat = (k: keyof GameState['stats']) => (results.reduce((a, r) => a + r.stats[k], 0) / N).toFixed(1);

console.log(`\n=== ${N}회 랜덤봇 시뮬레이션 ===\n`);
console.log('엔딩 분포:');
Object.entries(endingCount).sort((a, b) => b[1] - a[1]).forEach(([k, v]) =>
  console.log(`  ${k.padEnd(14)} ${v} (${(v / N * 100).toFixed(1)}%)`));
console.log('\n평균 최종 스탯:');
(['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology', 'courage', 'intellect', 'charm', 'stamina'] as const)
  .forEach(k => console.log(`  ${k.padEnd(16)} ${avgStat(k)}`));
console.log(`\n평균 양호실 횟수: ${(results.reduce((a, r) => a + r.infirmary, 0) / N).toFixed(2)}`);
console.log(`평균 토너먼트 우승: ${(results.reduce((a, r) => a + r.champions, 0) / N).toFixed(2)} / 3`);
console.log(`평균 O 등급 수: ${(results.reduce((a, r) => a + r.oCount, 0) / N).toFixed(2)} / 18`);
