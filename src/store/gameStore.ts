// ============================================================
// Zustand 게임 스토어 — persist로 localStorage 자동 저장.
// 규칙: 계산 로직은 engine/에, 여기는 "상태 전이 순서"만 담당.
// ============================================================
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import balance from '../data/balance.json';
import type {
  GameState, SceneKey, HouseKey, BloodKey, WeekSchedule, SubjectKey,
  Stats, LogEntry, WeekendActionKey, ExamGrade, FlightMode, FlightResult,
} from '../types';
import { runWeekClasses, clampStat, applyGalleonPassive, gainFor } from '../engine/growth';
import { pickWeeklyEvent, pickAffinityEvent, getEvent } from '../engine/events';
import { newlyLearnedSpells } from '../engine/spells';
import { applyOutcome } from '../engine/conditions';
import type { SubjectScore } from '../engine/exam';
import npcData from '../data/npcs.json';
import itemData from '../data/items.json';
import type { Item } from '../types';

const ITEM_BY_ID = new Map((itemData.items as Item[]).map(i => [i.id, i]));

/** NPC 호감도 이벤트 룩업 테이블 — (npcId, at, eventId) 평탄화 */
const AFFINITY_EVENT_TABLE = (npcData.npcs as { id: string; affinityEvents: { at: number; eventId: string }[] }[])
  .flatMap(n => n.affinityEvents.map(ae => ({ npcId: n.id, ...ae })));

const TOTAL_WEEKS = balance.week.totalWeeks;
const WEEKS_PER_TERM = balance.week.weeksPerTerm;

/** 기본 시간표 — 6과목 중 5개. 플레이어가 hub에서 바꾼다. */
const DEFAULT_SCHEDULE: WeekSchedule = ['charms', 'potions', 'transfiguration', 'dada', 'herbology'];

function freshStats(): Stats {
  const s = balance.stats.startBase;
  return {
    charms: s, potions: s, transfiguration: s, dada: s, flying: s, herbology: s,
    courage: s, intellect: s, charm: s,
    stamina: balance.stamina.start,
  };
}

/** 새 게임 상태 — clearCount/endingsSeen(메타 진행)은 리셋 후에도 유지해야 해서 인자로 받음 */
export function freshGameState(clearCount = 0, newGamePlus = false, endingsSeen: GameState['endingsSeen'] = []): GameState {
  const stats = freshStats();
  if (newGamePlus) {
    // 회차 보너스 "모자의 기억": 전 스탯 +5 (체력 제외 — 최대치 초과 방지)
    const bonus = balance.ending.newGamePlusBonus.allStats;
    (Object.keys(stats) as (keyof Stats)[]).forEach(k => {
      if (k !== 'stamina') stats[k] = clampStat(stats[k] + bonus);
    });
  }
  return {
    scene: 'title',
    week: 1,
    term: 1,
    playerName: '',
    blood: 'halfblood',
    house: 'gryffindor',
    housePoints: { gryffindor: 0, hufflepuff: 0, ravenclaw: 0, slytherin: 0 },
    stats,
    galleons: balance.economy.startGalleons,
    knownSpells: [],
    inventory: [],
    npcAffinity: {},
    rivalry: balance.rivalry.start,
    flags: {},
    eventLog: [],
    schedule: [...DEFAULT_SCHEDULE] as WeekSchedule,
    firedEvents: [],
    scheduledEvents: [],
    duelRecords: [],
    examResults: [],
    infirmaryWeeks: 0,
    newGamePlus,
    clearCount,
    endingsSeen,
  };
}

/** 주 진행 후 표시할 요약 — class 씬 연출용 (저장 불필요한 휘발 데이터지만 새로고침 복원 위해 스토어에 둠) */
export interface WeekReport {
  gains: Partial<Record<SubjectKey, number>>;
  staminaCost: number;
  infirmary: boolean; // 이번 주 결과로 양호실행 여부
  learnedSpells: string[]; // Phase 4: 이번 주 습득 주문
}

interface GameStore extends GameState {
  weekReport: WeekReport | null;
  /** 재생 중 이벤트 id — persist되므로 이벤트 도중 새로고침해도 이어짐 */
  currentEventId: string | null;
  /** 이벤트 종료 후 갈 곳: 'hub'(주초 이벤트) | 'advance'(주말 호감도 이벤트 → 다음 주로) */
  afterEvent: 'hub' | 'advance';
  /** 학기말 처리 단계: none → duel(토너먼트) → exam(시험) → done(주 진행 허용). persist되어 새로고침 안전 */
  termPhase: 'none' | 'duel' | 'exam' | 'done';
  /** 3D 비행 모드 + 복귀 씬 (free: hub로, quidditch: 주말 행동이므로 다음 주로) */
  flightMode: FlightMode;
  /** 진행 중 토너먼트 라운드 0~2, 이번 토너먼트 승수 */
  tournamentRound: number;
  tournamentWins: number;

  // --- 씬/설정 ---
  setScene: (scene: SceneKey) => void;
  setSchedule: (schedule: WeekSchedule) => void;
  startNewGame: () => void;
  resetAll: () => void;
  setPlayer: (name: string, blood: BloodKey) => void;
  setHouse: (house: HouseKey) => void;

  // --- 주간 루프 ---
  proceedWeek: () => void;           // 시간표 확정 → 수업 결과 계산 → class 씬
  finishClassScene: () => void;      // class 연출 끝 → weekend 씬 (마지막 주면 시험/엔딩 흐름은 Phase 6)
  doWeekendAction: (action: WeekendActionKey, npcId?: string) => void;
  advanceToNextWeek: () => void;     // 주말 끝 → week+1, 학기 전환, hub로

  // --- 이벤트 ---
  checkWeeklyEvent: () => boolean;  // 이번 주 이벤트 있으면 event 씬 진입. 반환: 발동 여부
  completeEvent: () => void;        // 이벤트 재생 종료 → afterEvent 목적지로

  // --- 결투 토너먼트 / 시험 ---
  recordDuelRound: (won: boolean) => void; // 라운드 결과 기록 → 다음 라운드 or 토너먼트 종료
  finishTournament: () => void;            // 토너먼트 종료 → 시험 단계로
  finishExam: (results: SubjectScore[], beatRival: boolean) => void; // 성적 기록 → 다음 주로
  resetToTitleAfterClear: () => void; // 엔딩 확인 후: 클리어 카운트 +1, 타이틀로

  // --- 3D 비행 / 내부 탐방 ---
  startFreeFlight: () => void;                 // 허브에서 진입 — 시간 소모 없는 구경 모드
  startQuidditch: () => void;                  // 주말 퀴디치 → 3D 미니게임
  finishFlight: (result?: FlightResult) => void; // 종료 — free: hub 복귀, quidditch: 보상 적용 후 다음 주
  startInterior: () => void;                   // 성 내부(대강당) 도보 탐방 — 무비용
  finishInterior: () => void;                  // 퇴장 → hub

  // --- 아이템 ---
  buyItem: (itemId: string) => boolean;  // 호그스미드 구매 — 갈레온 부족 시 false
  useItem: (itemId: string) => void;     // 가방에서 소모품 사용 (effect 적용 후 제거)

  // --- 공용 유틸 ---
  addLog: (entry: LogEntry) => void;
  patch: (partial: Partial<GameState>) => void; // 이벤트/결투/시험 모듈이 결과 반영할 때 사용
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      ...freshGameState(),
      weekReport: null,
      currentEventId: null,
      afterEvent: 'hub',
      termPhase: 'none',
      tournamentRound: 0,
      tournamentWins: 0,
      flightMode: 'free' as FlightMode,

      setScene: (scene) => set({ scene }),
      setSchedule: (schedule) => set({ schedule }),

      startNewGame: () => {
        const { clearCount, endingsSeen } = get();
        // 클리어 이력 있으면 "모자의 기억" 자동 적용 — 결정 사항: 토글 대신 자동, 회차 플레이는 무조건 이득이어야 재시작 동기가 됨
        set({ ...freshGameState(clearCount, clearCount > 0, endingsSeen), weekReport: null, currentEventId: null, afterEvent: 'hub', termPhase: 'none', tournamentRound: 0, tournamentWins: 0, scene: 'creation' });
      },

      // 데이터 초기화는 도감/클리어 기록까지 전부 삭제 (타이틀 버튼 문구에 명시됨)
      resetAll: () => set({ ...freshGameState(0, false, []), weekReport: null, currentEventId: null, afterEvent: 'hub', termPhase: 'none', tournamentRound: 0, tournamentWins: 0, scene: 'title' }),

      setPlayer: (name, blood) => {
        const b = balance.blood[blood];
        const stats = { ...get().stats };
        for (const [k, v] of Object.entries(b.stats)) {
          const key = k as keyof Stats;
          stats[key] = clampStat(stats[key] + (v as number));
        }
        set({
          playerName: name,
          blood,
          stats,
          galleons: get().galleons + b.galleons,
          flags: { ...get().flags, ...b.flags },
          scene: 'sorting',
        });
      },

      setHouse: (house) => set({ house }),

      proceedWeek: () => {
        const s = get();
        const result = runWeekClasses(s.stats, s.schedule, s.house);
        const infirmary = result.newStats.stamina <= 0;
        // 스탯 상승으로 learnAt 도달한 주문 자동 습득
        const learned = newlyLearnedSpells(result.newStats, s.knownSpells);
        if (learned.length > 0) {
          learned.forEach(sp => get().addLog({ week: s.week, text: `주문 습득: ${sp.name}`, kind: 'system' }));
        }
        set({
          stats: result.newStats,
          knownSpells: [...s.knownSpells, ...learned.map(sp => sp.id)],
          weekReport: { gains: result.gains, staminaCost: result.staminaCost, infirmary, learnedSpells: learned.map(sp => sp.name) },
          scene: 'class',
        });
      },

      finishClassScene: () => {
        const s = get();
        if (s.weekReport?.infirmary) {
          // 체력 0 → 양호실: 주말 없이 1주 통째로 스킵 + 체력 회복
          const stats = { ...s.stats, stamina: clampStat(balance.stamina.infirmaryRecover) };
          get().addLog({ week: s.week, text: '체력이 바닥나 양호실에서 일주일을 보냈다.', kind: 'system' });
          set({ stats, infirmaryWeeks: s.infirmaryWeeks + 1 });
          get().advanceToNextWeek();
          return;
        }
        set({ scene: 'weekend' });
      },

      doWeekendAction: (action, npcId) => {
        // 퀴디치는 3D 미니게임으로 진행 — 보상은 finishFlight에서 적용
        if (action === 'quidditch') { get().startQuidditch(); return; }
        const s = get();
        const stats = { ...s.stats };
        const affinity = { ...s.npcAffinity };
        const w = balance.weekend[action] as Record<string, unknown>;

        // 스탯 성장형 행동: balance의 고정치 대신 성장 공식 적용해 수업과 동일한 체감 곡선 유지
        if (action === 'library') stats.intellect = clampStat(stats.intellect + gainFor('intellect', stats.intellect, s.house));
        if (action === 'greenhouse') stats.herbology = clampStat(stats.herbology + gainFor('herbology', stats.herbology, s.house));
        if (action === 'commonroom' && npcId) {
          const gain = (balance.weekend.commonroom.affinityGain) * (1 + (stats.charm / 10) * balance.affinity.charmBonusPer10);
          affinity[npcId] = Math.max(0, Math.min(100, (affinity[npcId] ?? 0) + gain));
          // 교류는 매력도 소폭 성장 — 사람을 만나야 매력이 는다
          stats.charm = clampStat(stats.charm + gainFor('charm', stats.charm, s.house) * 0.4);
        }
        // hogsmeade: 구매는 buyItem으로 이미 처리됨 — 여기선 체력 소모만
        const staminaDelta = typeof w.stamina === 'number' ? w.stamina : 0;
        stats.stamina = clampStat(stats.stamina + staminaDelta);

        set({ stats, npcAffinity: affinity });

        // 휴게실 교류 직후 호감도 구간(30/60/90) 이벤트 체크 — 도달 즉시 전용 이벤트 재생 후 다음 주로
        if (action === 'commonroom') {
          const ev = pickAffinityEvent(get(), AFFINITY_EVENT_TABLE);
          if (ev) {
            set({
              currentEventId: ev.id,
              afterEvent: 'advance',
              firedEvents: [...get().firedEvents, ev.id],
              scene: 'event',
            });
            return;
          }
        }
        get().advanceToNextWeek();
      },

      checkWeeklyEvent: () => {
        const s = get();
        const ev = pickWeeklyEvent(s);
        if (!ev) {
          set({ scene: 'hub' });
          return false;
        }
        set({
          currentEventId: ev.id,
          afterEvent: 'hub',
          // 발동 시점에 fired 처리 — 이벤트 도중 새로고침해도 중복 발동 방지
          firedEvents: [...s.firedEvents, ev.id],
          // 예약 이벤트였다면 큐에서 제거
          scheduledEvents: s.scheduledEvents.filter(se => se.eventId !== ev.id),
          scene: 'event',
        });
        return true;
      },

      completeEvent: () => {
        const s = get();
        const ev = s.currentEventId ? getEvent(s.currentEventId) : null;
        if (ev) get().addLog({ week: s.week, text: ev.title, kind: 'event' });
        set({ currentEventId: null });
        if (s.afterEvent === 'advance') {
          get().advanceToNextWeek();
        } else {
          set({ scene: 'hub' });
        }
      },

      recordDuelRound: (won) => {
        const s = get();
        get().addLog({
          week: s.week,
          text: `결투 토너먼트 ${s.tournamentRound + 1}라운드 ${won ? '승리' : '패배'}`,
          kind: 'duel',
        });
        if (won) {
          const wins = s.tournamentWins + 1;
          const housePoints = { ...s.housePoints };
          housePoints[s.house] += balance.duel.winHousePoints;
          if (wins >= 3) {
            // 3연승 = 우승
            housePoints[s.house] += balance.duel.championHousePoints;
            set({ tournamentWins: wins, housePoints, flags: { ...s.flags, [`duel_champion_term${s.term}`]: true } });
            get().addLog({ week: s.week, text: `${s.term}학기 결투 토너먼트 우승!`, kind: 'duel' });
            get().finishTournament();
            return;
          }
          set({ tournamentWins: wins, tournamentRound: s.tournamentRound + 1, housePoints });
        } else {
          // 패배 즉시 탈락
          get().finishTournament();
        }
      },

      finishTournament: () => {
        const s = get();
        const champion = s.tournamentWins >= 3;
        // 라이벌 경쟁도: 3학기 결승(이드리스전) 승패 반영
        let rivalry = s.rivalry;
        if (s.term === 3) {
          rivalry = Math.max(0, Math.min(100, rivalry + (champion ? balance.rivalry.duelWinDelta : balance.rivalry.duelLoseDelta)));
        }
        set({
          duelRecords: [...s.duelRecords, { term: s.term, wins: s.tournamentWins, champion }],
          rivalry,
          termPhase: 'exam',
          scene: 'exam',
        });
      },

      finishExam: (results, beatRival) => {
        const s = get();
        const grades = Object.fromEntries(results.map(r => [r.subject, r.grade])) as Record<SubjectKey, ExamGrade>;
        // 라이벌 경쟁도: 시험 승패로 변동 (낮을수록 내가 우위)
        const delta = beatRival ? balance.rivalry.examWinDelta : balance.rivalry.examLoseDelta;
        const rivalry = Math.max(0, Math.min(100, s.rivalry + delta));
        get().addLog({
          week: s.week,
          text: `${s.term}학기 시험 종료 — ${beatRival ? '라이벌에게 승리' : '라이벌에게 패배'}`,
          kind: 'exam',
        });
        set({
          examResults: [...s.examResults, { term: s.term, grades }],
          rivalry,
          termPhase: 'done',
        });
        get().advanceToNextWeek();
      },

      advanceToNextWeek: () => {
        const s = get();
        // 학기말(12/24/36주) 게이트: 토너먼트 → 시험을 먼저 치르고 나서 주가 넘어감
        if (s.week % WEEKS_PER_TERM === 0 && s.termPhase === 'none') {
          set({ termPhase: 'duel', tournamentRound: 0, tournamentWins: 0, scene: 'duel' });
          return;
        }
        // 타 기숙사 점수 랜덤 시뮬레이션 — 매주 0~8점씩. 내 기숙사는 이벤트로만 오르므로 경쟁 압박이 생김
        const housePoints = { ...s.housePoints };
        (Object.keys(housePoints) as HouseKey[]).forEach(h => {
          if (h !== s.house) {
            housePoints[h] += Math.floor(
              balance.housePoints.rivalWeeklyMin +
              Math.random() * (balance.housePoints.rivalWeeklyMax - balance.housePoints.rivalWeeklyMin + 1)
            );
          }
        });

        const nextWeek = s.week + 1;
        if (nextWeek > TOTAL_WEEKS) {
          // 36주 종료 → 엔딩 (Phase 6에서 판정 로직 연결, 지금은 씬만 전환)
          set({ housePoints, scene: 'ending' });
          return;
        }
        const term = (Math.ceil(nextWeek / WEEKS_PER_TERM)) as 1 | 2 | 3;
        set({ week: nextWeek, term, housePoints, weekReport: null, termPhase: 'none' });
        // 새 주 시작 시 이벤트 트리거 평가 — 있으면 event 씬, 없으면 hub
        get().checkWeeklyEvent();
      },

      buyItem: (itemId) => {
        const s = get();
        const item = ITEM_BY_ID.get(itemId);
        if (!item || !item.shop) return false;
        if (s.galleons < item.price) return false;
        get().addLog({ week: s.week, text: `호그스미드에서 ${item.name} 구매`, kind: 'system' });
        set({ galleons: s.galleons - item.price, inventory: [...s.inventory, itemId] });
        return true;
      },

      useItem: (itemId) => {
        const s = get();
        const item = ITEM_BY_ID.get(itemId);
        if (!item || !s.inventory.includes(itemId)) return;
        if (!item.consumable || !item.effect) return; // 보유형은 사용 불가 (기념품)
        // effect 적용 — 이벤트와 동일한 Outcome 경로 (매력/기숙사 패시브 보정 포함)
        const next = applyOutcome(s, item.effect);
        // 소모: 같은 id 1개만 제거 (indexOf -1 → splice(-1)이 마지막 요소를 지우는 함정 방어)
        const inv = [...next.inventory];
        const idx = inv.indexOf(itemId);
        if (idx >= 0) inv.splice(idx, 1);
        set({
          stats: next.stats,
          npcAffinity: next.npcAffinity,
          flags: next.flags,
          galleons: next.galleons,
          housePoints: next.housePoints,
          inventory: inv,
        });
      },

      startInterior: () => set({ scene: 'interior' }),
      finishInterior: () => set({ scene: 'hub' }),

      startFreeFlight: () => set({ flightMode: 'free', scene: 'flight' }),

      startQuidditch: () => set({ flightMode: 'quidditch', scene: 'flight' }),

      finishFlight: (result) => {
        const s = get();
        if (s.flightMode === 'free') {
          // 구경은 공짜 — 시간도 체력도 소모 없음. 성으로 돌아온다.
          set({ scene: 'hub' });
          return;
        }
        // 퀴디치 미니게임 보상: 기본 비행 성장 + 링 보너스 + 스니치 대박
        const stats = { ...s.stats };
        const rings = result?.rings ?? 0;
        const caught = result?.caughtSnitch ?? false;
        const base = gainFor('flying', stats.flying, s.house);
        stats.flying = clampStat(stats.flying + base * (1 + rings * 0.15) + (caught ? 3 : 0));
        if (caught) stats.courage = clampStat(stats.courage + 2);
        stats.stamina = clampStat(stats.stamina + (balance.weekend.quidditch.stamina as number));
        let galleons = s.galleons;
        if (caught) galleons += applyGalleonPassive(10, s.house); // 상급생들의 내기 배당
        get().addLog({
          week: s.week,
          text: caught
            ? `퀴디치 연습에서 스니치를 잡았다! (링 ${rings}개 통과)`
            : `퀴디치 연습 — 링 ${rings}개 통과. 스니치는 다음 기회에.`,
          kind: 'system',
        });
        set({
          stats, galleons,
          flags: caught ? { ...s.flags, caught_snitch: true } : s.flags,
        });
        get().advanceToNextWeek();
      },

      resetToTitleAfterClear: () => {
        const { clearCount, endingsSeen } = get();
        // 클리어 기록·엔딩 도감만 남기고 세이브를 타이틀 상태로 — "모자의 기억"은 다음 새 게임에서 적용
        set({
          ...freshGameState(clearCount + 1, false, endingsSeen),
          weekReport: null, currentEventId: null, afterEvent: 'hub',
          termPhase: 'none', tournamentRound: 0, tournamentWins: 0,
          scene: 'title',
        });
      },

      addLog: (entry) => set({ eventLog: [...get().eventLog, entry] }),
      patch: (partial) => set(partial),
    }),
    {
      name: 'hogwarts-life-sim-save', // localStorage 키
      version: 1,
      // 복원 가드: 손상/구버전 세이브가 배열·객체 자리에 엉뚱한 타입을 넣어도
      // 렌더에서 .map/.includes가 터지지 않게 형태를 교정한다 (치트는 허용, 크래시만 방지)
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<GameState>;
        const arr = <T,>(v: unknown, fb: T[]): T[] => (Array.isArray(v) ? (v as T[]) : fb);
        const obj = <T extends object>(v: unknown, fb: T): T =>
          v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : fb;
        return {
          ...current,
          ...p,
          knownSpells: arr(p.knownSpells, []),
          inventory: arr(p.inventory, []),
          eventLog: arr(p.eventLog, []),
          firedEvents: arr(p.firedEvents, []),
          scheduledEvents: arr(p.scheduledEvents, []),
          duelRecords: arr(p.duelRecords, []),
          examResults: arr(p.examResults, []),
          endingsSeen: arr(p.endingsSeen, []),
          schedule: (arr(p.schedule, [...DEFAULT_SCHEDULE]).length === 5
            ? arr(p.schedule, [...DEFAULT_SCHEDULE])
            : [...DEFAULT_SCHEDULE]) as WeekSchedule,
          npcAffinity: obj(p.npcAffinity, {}),
          flags: obj(p.flags, {}),
          housePoints: obj(p.housePoints, current.housePoints),
          stats: { ...current.stats, ...obj(p.stats, {}) },
        };
      },
    }
  )
);
