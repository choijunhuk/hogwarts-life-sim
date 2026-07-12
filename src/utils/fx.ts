// ============================================================
// 연출 유틸 — 플로팅 텍스트 (+2 ✨) & 사운드 (웹오디오 신스)
// React 밖에서도 쓸 수 있게 DOM 직접 조작 (스토어 액션에서 호출 가능)
// 사운드는 파일 0개: OscillatorNode로 즉석 합성. mp3를 SFX_FILES에
// 등록하면 파일이 우선한다 (에셋 교체 경로 유지).
// ============================================================

/** 클릭 지점 근처에 떠오르는 스탯 변화 텍스트. CSS는 index.css의 .floating-stat */
export function floatText(text: string, x?: number, y?: number) {
  const el = document.createElement('div');
  el.className = 'floating-stat';
  el.textContent = text;
  el.style.left = `${(x ?? window.innerWidth / 2) + (Math.random() * 40 - 20)}px`;
  el.style.top = `${(y ?? window.innerHeight / 2) - 20}px`;
  document.body.appendChild(el);
  // 애니메이션(1.4s) 끝나면 제거
  setTimeout(() => el.remove(), 1500);
}

/** 마지막 포인터 위치 기억 — 버튼 클릭 연출용 */
let lastPointer = { x: 0, y: 0 };
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', e => { lastPointer = { x: e.clientX, y: e.clientY }; });
}
export function floatAtPointer(text: string) {
  floatText(text, lastPointer.x, lastPointer.y);
}

// ---------- 사운드 ----------

// 파일 슬롯 — 등록 시 신스 대신 파일 재생. 예: click: new URL('../assets/sfx/click.mp3', import.meta.url).href
const SFX_FILES: Record<string, string> = {};

const MUTE_KEY = 'hogwarts-muted';
let muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';

export function isMuted() { return muted; }
export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* 시크릿 모드 등 — 무시 */ }
}
export function toggleMuted() { setMuted(!muted); return muted; }

// AudioContext는 첫 재생 시 lazy 생성 — 브라우저 자동재생 정책상 사용자 제스처 이후여야 함.
// playSfx는 전부 클릭 핸들러에서 불리므로 안전.
let ctx: AudioContext | null = null;
function audioCtx(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** 단음 하나 — freq(Hz), 시작 지연(s), 길이(s), 파형, 음량 */
function tone(freq: number, delay: number, dur: number, type: OscillatorType = 'sine', vol = 0.18) {
  const ac = audioCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t0 = ac.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  // 짧은 어택 + 지수 릴리즈 — "삑" 대신 "띵" 느낌
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// 효과음 레시피 — 전부 몇 개의 tone 조합. 이름은 게임 이벤트 기준.
const SYNTHS: Record<string, () => void> = {
  click:     () => tone(660, 0, 0.08, 'triangle', 0.1),
  statup:    () => { tone(880, 0, 0.12, 'sine'); tone(1320, 0.06, 0.14, 'sine', 0.12); },
  spell:     () => { tone(523, 0, 0.1, 'triangle'); tone(659, 0.08, 0.1, 'triangle'); tone(784, 0.16, 0.16, 'triangle'); tone(1047, 0.24, 0.22, 'sine', 0.14) },
  duel_cast: () => { tone(300, 0, 0.06, 'sawtooth', 0.08); tone(900, 0.02, 0.09, 'square', 0.06); },
  duel_hit:  () => tone(160, 0, 0.14, 'sawtooth', 0.12),
  catch:     () => { tone(988, 0, 0.09, 'sine'); tone(1319, 0.07, 0.09, 'sine'); tone(1568, 0.14, 0.2, 'sine', 0.15); },
  win:       () => { tone(523, 0, 0.12, 'triangle'); tone(659, 0.1, 0.12, 'triangle'); tone(784, 0.2, 0.12, 'triangle'); tone(1047, 0.3, 0.3, 'triangle', 0.16); },
  lose:      () => { tone(392, 0, 0.18, 'triangle', 0.12); tone(311, 0.15, 0.3, 'triangle', 0.1); },
  buy:       () => { tone(1175, 0, 0.05, 'square', 0.07); tone(1568, 0.05, 0.09, 'square', 0.07); },
};

export function playSfx(name: string) {
  if (muted) return;
  const src = SFX_FILES[name];
  if (src) {
    const audio = new Audio(src);
    audio.volume = 0.5;
    audio.play().catch(() => { /* 자동재생 차단 등은 무시 */ });
    return;
  }
  try { SYNTHS[name]?.(); } catch { /* 오디오 미지원 환경 — 조용히 무시 */ }
}

// ---------- BGM — 신스 아르페지오 루프 ----------
// 파일 0개. 첫 사용자 입력 후 자동 시작(자동재생 정책), 음소거는 "노트 단위"로
// 확인해서 루프는 계속 돌되 소리만 죽는다 → 음소거 해제 시 즉시 복귀.
// A단조 펜타토닉 2옥타브 — 밤의 성 분위기. 교체하려면 BGM_PATTERN만 수정.
const BGM_PATTERN = [220, 261.6, 329.6, 392, 440, 392, 329.6, 261.6]; // A3 C4 E4 G4 A4 …
const BGM_NOTE_MS = 1400;   // 노트 간격 — 느릴수록 몽환적
const BGM_VOL = 0.045;      // 배경이므로 아주 작게

let bgmTimer: number | null = null;
let bgmStep = 0;

export function startBgm() {
  if (bgmTimer !== null) return; // 이미 재생 중
  bgmTimer = window.setInterval(() => {
    if (muted) return; // 루프는 유지, 소리만 생략
    if (document.visibilityState !== 'visible') return; // 백그라운드 탭에서 배터리 아끼기
    const freq = BGM_PATTERN[bgmStep % BGM_PATTERN.length];
    bgmStep++;
    try {
      tone(freq, 0, 2.6, 'sine', BGM_VOL);
      tone(freq / 2, 0, 2.8, 'sine', BGM_VOL * 0.6); // 옥타브 아래 depth
    } catch { /* 무시 */ }
  }, BGM_NOTE_MS);
}

export function stopBgm() {
  if (bgmTimer !== null) { clearInterval(bgmTimer); bgmTimer = null; }
}

// 첫 포인터 입력에서 1회 자동 시작 — AudioContext 제스처 요건과 겹치는 지점
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => startBgm(), { once: true });
}
