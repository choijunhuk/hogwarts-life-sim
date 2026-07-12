// ============================================================
// 게임 전체 타입 정의
// 결정 사항: 모든 도메인 타입을 한 파일에 모음 — 프로젝트 규모(1인 팬게임)에서는
// 파일 분산보다 한눈에 보이는 스키마가 유지보수에 유리
// ============================================================

/** 수업 과목 키 — 시간표/스탯/주문 습득에서 공유 */
export type SubjectKey =
  | 'charms'          // 마법 주문학
  | 'potions'         // 마법약
  | 'transfiguration' // 변신술
  | 'dada'            // 어둠의 마법 방어술
  | 'flying'          // 비행술
  | 'herbology';      // 약초학

/** 파생 능력치 키 — 수업이 아니라 이벤트/행동으로 성장 */
export type DerivedKey = 'courage' | 'intellect' | 'charm' | 'stamina';

export type StatKey = SubjectKey | DerivedKey;

/** 플레이어 스탯 — 과목 6종 + 파생 4종 */
export interface Stats {
  charms: number;
  potions: number;
  transfiguration: number;
  dada: number;
  flying: number;
  herbology: number;
  courage: number;   // 용기 — 이벤트 판정에 사용
  intellect: number; // 지력 — 시험 보정
  charm: number;     // 매력 — NPC 호감도 상승률 보정
  stamina: number;   // 체력 — 0이 되면 양호실행 (1주 스킵 페널티)
}

export type HouseKey = 'gryffindor' | 'hufflepuff' | 'ravenclaw' | 'slytherin';

/** 혈통 배경 — 캐릭터 생성 시 선택, 시작 스탯/플래그에 영향 */
export type BloodKey = 'muggleborn' | 'halfblood' | 'pureblood';

/** 씬 = 화면 상태. 라우터 대신 이 값으로 컴포넌트 분기 */
export type SceneKey =
  | 'title'
  | 'creation' // 캐릭터 생성 (이름 + 혈통)
  | 'sorting'
  | 'hub'      // 주간 시간표 배정 화면
  | 'class'    // 주중 수업 결과 연출
  | 'weekend'  // 주말 자유행동 선택
  | 'event'
  | 'duel'
  | 'exam'
  | 'flight'   // 3D 빗자루 비행 (자유 비행 / 퀴디치 미니게임 공용)
  | 'interior' // 3D 성 내부 도보 탐방 (대강당)
  | 'ending';

/** 3D 비행 모드 — free: 호그와트 구경(시간 소모 없음), quidditch: 주말 스니치 추적 미니게임 */
export type FlightMode = 'free' | 'quidditch';

/** 퀴디치 미니게임 결과 — 보상 계산용 */
export interface FlightResult {
  caughtSnitch: boolean;
  rings: number;      // 통과한 링 수
}

/** 주말 자유행동 종류 */
export type WeekendActionKey =
  | 'library'    // 도서관 — 지력
  | 'quidditch'  // 퀴디치 연습장 — 비행 + 체력 소모
  | 'hogsmeade'  // 호그스미드 — 3학기부터, 아이템 구매
  | 'commonroom' // 기숙사 휴게실 — NPC 교류
  | 'greenhouse' // 온실 — 약초학
  | 'rest';      // 휴식 — 체력 회복

// ---------- 이벤트 시스템 ----------

/** 스탯/주문/아이템/호감도 요구 조건 — 선택지 잠금 + 트리거 양쪽에서 사용 */
export interface StatRequirement {
  stats?: Partial<Record<StatKey, number>>; // 해당 스탯 이상
  spells?: string[];                        // 보유해야 하는 주문 id
  items?: string[];                         // 보유해야 하는 아이템 id
  flags?: Record<string, boolean>;          // 플래그 일치 조건
  affinity?: Record<string, number>;        // npcId → 최소 호감도
  galleons?: number;                        // 최소 소지금
}

/** 이벤트 발동 조건 — 매주 시작 시 평가 */
export interface EventTrigger {
  weekMin?: number;            // 발동 가능 주차 범위 (1~36)
  weekMax?: number;
  weekExact?: number;          // 특정 주차 고정 이벤트 (입학식 등)
  chance?: number;             // 0~1 확률 (미지정 시 1 = 조건 맞으면 무조건)
  requirement?: StatRequirement;
  once?: boolean;              // true면 1회만 발동 (기본 true로 취급)
  house?: HouseKey;            // 특정 기숙사 전용
  priority?: number;           // 같은 주에 여러 개 발동 시 높은 것 우선 (기본 0)
}

/** 선택지 결과 — 여러 개를 배열로 순차 적용 */
export interface Outcome {
  stats?: Partial<Record<StatKey, number>>;   // 스탯 증감
  affinity?: Record<string, number>;          // npcId → 호감도 증감
  flags?: Record<string, boolean>;            // 플래그 설정
  housePoints?: number;                       // 내 기숙사 점수 증감
  galleons?: number;                          // 소지금 증감
  items?: { add?: string[]; remove?: string[] };
  scheduleEvent?: { eventId: string; week: number }; // 후속 이벤트 예약
  text?: string;                              // 결과 나레이션 (선택지 직후 표시)
}

export interface EventChoice {
  text: string;
  requirement?: StatRequirement; // 미달 시 회색 처리 + 조건 표시 (선택 불가)
  outcomes: Outcome[];
}

/** 이벤트 씬 1장 — 텍스트 + (마지막 씬이면) 선택지 */
export interface EventScene {
  text: string;
  speaker?: string;        // 화자 이름 (없으면 나레이션)
  choices?: EventChoice[]; // 있으면 여기서 분기, 없으면 다음 씬으로
}

export interface GameEvent {
  id: string;
  trigger: EventTrigger;
  title: string;
  scenes: EventScene[];
}

// ---------- 주문 / 결투 ----------

export interface DuelMove {
  power: number;      // 위력 (0이면 비공격)
  accuracy: number;   // 명중률 0~1
  type: 'attack' | 'shield' | 'debuff' | 'heal';
  effect?: string;    // 특수효과 id: 'stun'(1턴 행동불가), 'disarm'(공격력 감소) 등
}

export interface Spell {
  id: string;          // 예: "expelliarmus"
  name: string;        // 예: "익스펠리아르무스"
  incantation?: string;// 주문 영창 표기용
  school: SubjectKey;  // 어느 과목 스탯으로 배우는지
  learnAt: number;     // 해당 스탯이 이 값에 도달하면 자동 습득
  description: string;
  duel?: DuelMove;     // 결투에서 쓸 수 있으면 위력/명중/효과
}

// ---------- NPC ----------

export interface NPC {
  id: string;
  name: string;
  house: HouseKey | 'staff';
  role: 'classmate' | 'rival' | 'mentor';
  description: string;
  schedule: string[]; // 요일/장소 설명 — 주말 휴게실 교류 플레이버로 사용
  affinityEvents: { at: number; eventId: string }[]; // 호감도 30/60/90 전용 이벤트
  greetings: string[]; // 주말 교류 시 랜덤 대사
}

// ---------- 아이템 ----------

export interface Item {
  id: string;
  name: string;
  icon: string;
  description: string;
  price: number;        // 호그스미드 가격 (갈레온)
  shop?: boolean;       // true면 호그스미드 상점에 진열
  effect?: Outcome;     // 사용 시 적용 효과 (소모품)
  consumable?: boolean; // true면 사용 후 소멸
}

// ---------- 게임 상태 ----------

/** 주간 시간표 — 월~금 각 요일에 과목 1개 배정 */
export type WeekSchedule = [SubjectKey, SubjectKey, SubjectKey, SubjectKey, SubjectKey];

/** 결투 토너먼트 기록 — 엔딩 판정용 */
export interface DuelRecord {
  term: number;
  wins: number;   // 해당 학기 토너먼트 승수 (3연전)
  champion: boolean;
}

/** 학기말 시험 성적표 — 과목별 등급 */
export type ExamGrade = 'O' | 'E' | 'A' | 'P' | 'D' | 'T'; // O.W.L. 등급 체계
export interface ExamResult {
  term: number;
  grades: Record<SubjectKey, ExamGrade>;
}

export interface GameState {
  scene: SceneKey;
  week: number; // 1~36 (3학기 × 12주)
  term: 1 | 2 | 3;
  playerName: string;
  blood: BloodKey;
  house: HouseKey;
  housePoints: Record<HouseKey, number>; // 4개 기숙사 점수 경쟁
  stats: Stats;
  galleons: number;
  knownSpells: string[];
  inventory: string[];
  npcAffinity: Record<string, number>; // npcId → 0~100
  rivalry: number;                     // 라이벌 경쟁도 — 호감도와 별개 축
  flags: Record<string, boolean>;
  eventLog: LogEntry[];                // 지난 이벤트 기록 (엔딩 판정 + 회고용)
  schedule: WeekSchedule;              // 이번 주 시간표
  firedEvents: string[];               // 발동된 이벤트 id (once 처리)
  scheduledEvents: { eventId: string; week: number }[]; // 예약 이벤트
  duelRecords: DuelRecord[];
  examResults: ExamResult[];
  infirmaryWeeks: number;              // 양호실로 스킵된 주 수 (회고용)
  newGamePlus: boolean;                // "모자의 기억" 보너스 적용 여부
  clearCount: number;                  // 클리어 횟수 (회차 요소)
  endingsSeen: EndingKey[];            // 도달한 엔딩 도감 — clearCount처럼 리셋에도 유지되는 메타 진행
}

/** 회고 타임라인용 로그 1건 */
export interface LogEntry {
  week: number;
  text: string;
  kind: 'event' | 'duel' | 'exam' | 'system';
}

// ---------- 엔딩 ----------

export type EndingKey =
  | 'head_student'   // 수석 입학생
  | 'duel_champion'  // 결투 챔피언
  | 'hidden_secret'  // 금지된 비밀 (히든)
  | 'friendship'     // 우정 엔딩
  | 'ordinary'       // 평범한 1학년
  | 'expelled';      // 퇴학 위기 (배드)

export interface EndingDef {
  id: EndingKey;
  title: string;
  description: string;
  priority: number; // 높은 것부터 판정 (히든 > 수석 > 챔피언 > 우정 > 배드 > 기본)
}
