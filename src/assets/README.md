# 에셋 슬롯 가이드

현재 게임은 **외부 에셋 0개**로 동작한다 (아이콘=이모지, 배경=CSS 그라데이션).
아래 슬롯에 파일을 넣으면 단계적으로 리치하게 만들 수 있다.

## 교체 포인트

| 슬롯 | 위치 | 방법 |
|---|---|---|
| 효과음 | `src/assets/sfx/*.mp3` | `src/utils/fx.ts`의 `SFX_FILES`에 등록. `playSfx('이름')` 호출부는 이미 심어져 있음 |
| 배경 이미지 | `src/assets/bg/*.jpg` | `src/index.css`의 `body { background: ... }`를 `url()`로 교체 |
| 폰트 | `src/assets/fonts/` | `index.css` 상단에 `@font-face` 추가 후 `--font-serif` 변수 교체 |
| 기숙사 문장(紋章) | `src/assets/crests/` | `src/data/world.json`의 `houses.*.icon`(이모지)을 `<img>` 경로로 바꾸고 `Hud.tsx` 수정 |
| NPC 초상화 | `src/assets/portraits/` | `npcs.json`에 `portrait` 필드 추가 → `WeekendScene.tsx`/`EventScene.tsx`에서 렌더 |

## 원칙

- 에셋 없는 상태가 항상 정상 동작해야 한다 (파일 미등록 = 조용히 생략).
- 세계관 텍스트/고유명사는 전부 `src/data/*.json` — 리스킨 시 이 폴더만 교체.
