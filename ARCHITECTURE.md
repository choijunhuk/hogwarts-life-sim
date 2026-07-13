# ARCHITECTURE

호그와트 1학년 생활 시뮬레이션 — React 18 + TypeScript + Vite + Zustand.

## 폴더 구조

```
src/
├── types/index.ts        # 모든 도메인 타입 (GameState, GameEvent, Spell, NPC …)
├── data/                 # ★ 콘텐츠 전부 여기. 코드에 텍스트/수치 하드코딩 금지
│   ├── balance.json      #   게임 밸런스 수치 (성장 계수, 체력, 결투, 시험 컷, 엔딩 조건)
│   ├── world.json        #   세계관 고유명사·UI 라벨·배정 질문·엔딩 텍스트 (리스킨 포인트)
│   ├── spells.json       #   주문 12종 (learnAt 자동 습득 + duel 결투 데이터)
│   ├── npcs.json         #   NPC 6명 (스케줄, 인사말, 호감도 이벤트 매핑)
│   ├── duelists.json     #   학기별 토너먼트 상대 3×3
│   ├── items.json        #   아이템 (shop:true = 호그스미드 판매, effect = Outcome 재사용)
│   └── events/
│       ├── daily.json    #   일상 랜덤 이벤트 20
│       ├── fixed.json    #   주차 고정 이벤트 10 (입학식·핼러윈·크리스마스…)
│       ├── conditional.json # 조건부 심화 10 (히든 엔딩 체인 cond_corridor_1→2→3 포함)
│       └── affinity.json #   호감도 30/60/90 이벤트 15 + 라이벌 3
├── engine/               # ★ 순수 로직 — React/스토어 import 금지 (시뮬 봇이 그대로 사용)
│   ├── growth.ts         #   스탯 성장 공식(수확 체감), 기숙사 패시브
│   ├── conditions.ts     #   StatRequirement 판정 / Outcome 적용 (불변 갱신)
│   ├── events.ts         #   주간 이벤트 선정 (예약 > 고정 > priority > 확률)
│   ├── spells.ts         #   learnAt 자동 습득
│   ├── duel.ts           #   턴제 결투 (방패 카운터, 기절, 무장해제, AI)
│   ├── exam.ts           #   시험 점수/등급, 라이벌 점수
│   ├── sorting.ts        #   배정 모자 가중치 집계
│   ├── achievements.ts   #   업적 15종 — 저장 없이 상태에서 실시간 판정 (동기화 버그 원천 차단)
│   └── ending.ts         #   엔딩 6종 판정 (우선순위 명시)
├── store/gameStore.ts    # Zustand + persist(localStorage). "상태 전이 순서"만 담당
├── components/           # Hud(가방·앨범·음소거), BagPanel(주문+소지품), AlbumPanel(업적·엔딩 도감), TypeText
│                         # ※ 엔딩 도감(endingsSeen)은 clearCount처럼 회차를 넘어 유지되는 "메타 진행" —
│                         #   freshGameState 3번째 인자로 리셋 경로마다 유지/삭제를 명시적으로 선택
├── scenes/               # 씬별 화면 (Title/…/Flight/Interior/Ending) — Interior=대강당 1인칭 도보(Walker)
├── three/                # ★ 3D 파트 (react-three-fiber) — lazy 청크로 분리
│   ├── textures.ts       #   실사 PBR 재질 — Poly Haven CC0 사진 텍스처(public/textures/) + 공유 지오메트리 (dispose 봉인)
│   ├── NightSky.tsx      #   밤하늘 HDRI 배경+IBL (자체 Suspense — 캔버스 전체 블로킹 금지)
│   ├── HogwartsCastle.tsx#   절차 생성 성/호수/숲/퀴디치장 (에셋 0 — textures.ts 재질 + 고딕 디테일: 소탑·버트레스·성가퀴·하늘 돔)
│   ├── SceneBackdrop.tsx #   전역 3D 배경 + 씬별 카메라 포즈(POSES) + 결투 무대('duel-cast' 이벤트로 볼트 FX)
│   ├── Ambience.tsx      #   성의 생명 연출 — 유령/부엉이/랜턴/연기/깃발/구름/별똥별/창문 깜빡임/호수 글린트
│   │                     #   + 호그와트 급행열차(외곽 궤도)/후려치는 버드나무/달 헤일로/수면 물결
│   │                     #   (양 캔버스 공용. 창문은 HogwartsCastle의 공유 재질 2벌 — dispose no-op 봉인)
│   ├── PlayerBroom.tsx   #   빗자루 조작(키보드+마우스 포인터락+터치) + 3인칭 카메라 + 충돌
│   ├── colliders.ts      #   아케이드 충돌 — 성을 원기둥으로 근사 (scripts/collider-check.ts로 검증)
│   ├── GreatHall.tsx     #   대강당 인테리어 + HALL_BOUNDS/TABLE_COLLIDERS/resolveHallCollision (도보 충돌)
│   └── Snitch.tsx        #   골든 스니치 AI (불규칙 웨이포인트 비행)
├── utils/fx.ts           # 플로팅 텍스트 + 웹오디오 신스 효과음(파일 0개, SFX_FILES 등록 시 파일 우선) + 음소거 persist
└── assets/README.md      # 에셋 교체 가이드 (현재 에셋 0개로 동작)
scripts/simulate.ts       # 36주 랜덤봇 시뮬레이션 (npm run simulate)
```

## 상태 흐름 (씬 머신)

라우터 없음 — `GameState.scene` 값 하나로 App.tsx가 화면 분기.

```
title ─새게임→ creation ─서명→ sorting ─배정(거부권 1회)→ [checkWeeklyEvent]
                                                              │
        ┌─────────────────────────────────────────────────────┤
        ▼                                                     ▼
      event ──완료(afterEvent='hub')──────────────────────→  hub (시간표 배정)
        ▲                                                     │ proceedWeek
        │                                                     ▼
        │                                                   class (수업 결과·주문 습득)
        │                                                     │ finishClassScene
        │                       체력 0 → 양호실(1주 스킵) ────┤
        │                                                     ▼
        │  호감도 30/60/90 도달                             weekend (자유행동 6종)
        └──(afterEvent='advance')──────────────────────────── │ doWeekendAction
                                                              ▼
                                                    advanceToNextWeek
                                                              │
                        학기말(12·24·36주)? ── yes ──→ duel(토너먼트 3연전)
                              │ no                            │ finishTournament
                              ▼                               ▼
                    week+1 → [checkWeeklyEvent]             exam (성적표)
                              │                               │ finishExam(termPhase='done')
                     week>36? ▼                               │
                            ending ←──────────────────────────┘ (36주면)
```

- `termPhase`(`none→duel→exam→done`)가 학기말 게이트. persist되므로 어느 시점에 새로고침해도 이어짐.
- 이벤트는 **주당 1개**: 예약(scheduleEvent) > weekExact 고정 > priority 높은 그룹에서 확률 통과 후 랜덤 1개.

### 전역 3D 배경 (SceneBackdrop)

- flight를 제외한 모든 씬 뒤에 `position:fixed; zIndex:0` 캔버스로 상주. UI는 zIndex:1 레이어.
- `POSES[scene]`에 씬별 카메라 위치/시선 정의 — 씬 전환 시 지수 감쇠 lerp로 이동 (컷 없음).
- 결투 씬: 앞뜰 결투 무대(단상+마법사 2) 렌더. DuelScene이 `window`에 쏘는
  `duel-cast` CustomEvent(`{side:'player'|'foe'}`)를 받아 주문 볼트를 날린다 — 시각 연출 전용, 게임 로직과 무관.
- 입력(비행)은 `utils/flightInput.ts` 싱글턴 — 키보드/마우스/터치가 쓰고 PlayerBroom이 읽음.
- 충돌은 `three/colliders.ts` (성 구조물을 원기둥 근사, 밀어내기+감속). 배치 변경 시
  `npx tsx scripts/collider-check.ts`로 관통/오탐 확인.

### 3D 비행 (scene: 'flight')

- 진입 2경로: 허브 "빗자루 타고 나가기"(`startFreeFlight`, 시간·체력 소모 없음, 종료 → hub) /
  주말 퀴디치(`startQuidditch`, 종료 시 `finishFlight(result)`가 보상 적용 후 `advanceToNextWeek`).
- three.js 번들(~1MB)은 `React.lazy`로 분리 — 비행 안 하면 로드 안 됨.
- 판정 루프(`QuidditchLogic`)는 `useFrame`에서 돌고 setState는 이벤트(링 통과/포획)와 0.25초 HUD 틱에만 — 매 프레임 리렌더 금지.
- 퀴디치 제한시간은 `?qt=초` 쿼리로 단축 가능 (E2E/디버깅용, 기본 90초).

## 데이터 스키마 핵심

- **EventTrigger**: `weekExact | weekMin/Max + chance + requirement(스탯/플래그/호감도/주문/아이템) + priority + once(기본 true)`
- **Outcome**: `stats / affinity / flags / housePoints / galleons / items / scheduleEvent / text` — `engine/conditions.ts::applyOutcome`이 매력·기숙사 패시브 보정을 일괄 적용
- **Spell**: `school`(과목) 스탯이 `learnAt` 도달 시 자동 습득. `duel` 필드가 있으면 결투 장착 가능
- **NPC.affinityEvents**: 호감도 30/60/90 도달 시 `events/affinity.json`의 해당 id 재생

## 콘텐츠 추가하는 법 (이벤트 1개 추가 예시)

`src/data/events/daily.json`의 `events` 배열에 객체 하나 추가 — **코드 수정 불필요**:

```json
{
  "id": "daily_my_event",
  "title": "부엉이 우체국 아르바이트",
  "trigger": { "weekMin": 5, "chance": 0.3 },
  "scenes": [
    {
      "text": "게시판에 구인 공고가 붙었다. '주말 부엉이 분류 도우미 구함. 시급 있음.'",
      "choices": [
        { "text": "지원한다", "outcomes": [{ "galleons": 5, "stats": { "stamina": -5 }, "text": "부엉이 깃털투성이가 됐지만 지갑은 두둑해졌다." }] },
        { "text": "지력이 높다면 분류 마법을 제안한다",
          "requirement": { "stats": { "intellect": 20 } },
          "outcomes": [{ "galleons": 10, "stats": { "intellect": 2 }, "text": "분류 자동화에 성공했다. 관리인이 감동했다." }] }
      ]
    }
  ]
}
```

체크리스트:
1. `id`는 전체 이벤트에서 유일하게 (파일 접두사 관례: `daily_`/`fixed_`/`cond_`/`aff_`)
2. 후속 이벤트를 만들려면 `outcomes`에 `"scheduleEvent": { "eventId": "...", "week": N }` — 대상 이벤트는 `"trigger": { "weekMin": 37 }`로 자연 발동을 막아둘 것
3. 조건 잠금 선택지는 `requirement`만 달면 자동으로 회색 + 조건 표시됨

주문/NPC/상대 추가도 동일 — 해당 JSON에 항목 추가. 수치 튜닝은 `balance.json` → `npm run simulate`로 분포 확인.

## 밸런스 검증

```bash
npm run simulate        # 300회 랜덤봇: 엔딩 분포·평균 스탯·양호실 횟수 출력
npx tsx scripts/simulate.ts 1000   # 횟수 지정
```

현 튜닝 기준(랜덤봇): ordinary ~92%, hidden ~6%, head_student ~2%, champion ~1%.
목적 있는 플레이(집중 육성/호감도 몰빵)일 때만 특수 엔딩이 나오는 게 의도.
