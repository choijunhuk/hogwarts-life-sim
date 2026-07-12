// ============================================================
// 절차 생성 텍스처 + 공유 재질 — 외부 에셋 0개 유지.
// Canvas 2D로 돌벽/슬레이트 지붕/바위/잔디/수면 텍스처를 만들어
// 전 건물에 공유한다. "단색 도형" 느낌을 지우는 핵심 레이어.
//
// ※ 공유 재질/지오메트리는 두 캔버스(백드롭↔비행)를 오가며 살아야 하므로
//   dispose를 no-op으로 봉인 (WINDOW_MATERIALS와 동일 규약).
// ============================================================
import * as THREE from 'three';

function seal<T extends { dispose: () => void }>(obj: T): T {
  obj.dispose = () => {};
  return obj;
}

type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function makeCanvas(draw: DrawFn, w = 256, h = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  return c;
}

function tex(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return seal(t);
}

/** 미세 노이즈 스펙클 — 표면의 "재질감" */
function speckle(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const v = Math.random();
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

/** 색 밝기 지터 — hex 기준 ±amount */
function jitter(hex: string, amount: number): string {
  // ※ THREE.Color 금지 — r152+ 색관리가 hex를 리니어로 변환해 어두운 색이 거의 검정이 된다.
  //   캔버스는 sRGB이므로 직접 파싱.
  const n = parseInt(hex.slice(1), 16);
  const k = 1 + (Math.random() * 2 - 1) * amount;
  const r = Math.min(255, ((n >> 16) & 255) * k) | 0;
  const g = Math.min(255, ((n >> 8) & 255) * k) | 0;
  const b = Math.min(255, (n & 255) * k) | 0;
  return `rgb(${r},${g},${b})`;
}

/* ---------- 돌벽 — 어긋난 석재 블록 + 모르타르 줄눈 ---------- */
function drawStone(base: string, mortar: string): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, w, h);
    const rows = 8, bh = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 0.5;
      const cols = 5;
      for (let c = 0; c < cols + 1; c++) {
        const bw = w / cols;
        const x = ((c + offset) % (cols + 1)) * bw - bw * offset;
        ctx.fillStyle = jitter(base, 0.17);
        ctx.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
        // 블록 상단 하이라이트 + 하단 그림자 — 달빛 받는 석재의 pseudo-bevel
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + 1.5, r * bh + 1.5, bw - 3, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x + 1.5, r * bh + bh - 5, bw - 3, 3.5);
      }
    }
    speckle(ctx, w, h, 700, 0.05);
  };
}

/* ---------- 슬레이트 지붕 — 물고기 비늘 슁글 ---------- */
function drawSlate(base: string, gap: string): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = gap;
    ctx.fillRect(0, 0, w, h);
    const rows = 10, sh = h / rows, sw = w / 8;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * sw * 0.5;
      for (let c = -1; c < 9; c++) {
        const x = c * sw + off;
        ctx.fillStyle = jitter(base, 0.2);
        // 아래가 둥근 슁글
        ctx.beginPath();
        ctx.moveTo(x + 1, r * sh);
        ctx.lineTo(x + sw - 1, r * sh);
        ctx.lineTo(x + sw - 1, r * sh + sh * 0.6);
        ctx.quadraticCurveTo(x + sw / 2, r * sh + sh * 1.05, x + 1, r * sh + sh * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    }
    speckle(ctx, w, h, 400, 0.05);
  };
}

/* ---------- 바위 — 불규칙 면 + 균열 ---------- */
function drawRock(base: string): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 34;
      ctx.fillStyle = jitter(base, 0.14);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      for (let a = 1; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        const rr = r * (0.6 + Math.random() * 0.5);
        ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
    // 균열
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 40; y += Math.random() * 24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    speckle(ctx, w, h, 600, 0.06);
  };
}

/* ---------- 잔디/대지 — 얼룩덜룩한 야간 초지 ---------- */
function drawGround(base: string, dark: string, light: string): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? dark : light;
      ctx.globalAlpha = 0.08 + Math.random() * 0.14;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 5 + Math.random() * 18, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    speckle(ctx, w, h, 900, 0.05);
  };
}

/* ---------- 수면 노이즈 (bump 전용) ---------- */
function drawWaves(): DrawFn {
  return (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    for (let i = 0; i < 60; i++) {
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      const y = Math.random() * h;
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.1 + i) * 4);
      ctx.stroke();
    }
  };
}

// ---- 캔버스 (map/bump가 같은 그림을 공유 — 줄눈이 파인 요철로 읽힘) ----
const stoneCanvas = makeCanvas(drawStone('#8a87a0', '#524d68'), 512, 512);
const stoneDarkCanvas = makeCanvas(drawStone('#6a6580', '#413c55'), 512, 512);
const slateCanvas = makeCanvas(drawSlate('#46557a', '#2b3550'), 512, 512);
const slateDarkCanvas = makeCanvas(drawSlate('#3a4666', '#232c46'), 512, 512);
const rockCanvas = makeCanvas(drawRock('#37323f'), 512, 512);
const groundCanvas = makeCanvas(drawGround('#1d2f24', '#152218', '#26402e'), 512, 512);
const wavesCanvas = makeCanvas(drawWaves(), 256, 256);

function stdMat(canvas: HTMLCanvasElement, opts: {
  repeat: [number, number]; bumpScale?: number; roughness?: number; metalness?: number;
}): THREE.MeshStandardMaterial {
  return seal(new THREE.MeshStandardMaterial({
    map: tex(canvas, opts.repeat[0], opts.repeat[1]),
    bumpMap: tex(canvas, opts.repeat[0], opts.repeat[1], false),
    bumpScale: opts.bumpScale ?? 0.6,
    roughness: opts.roughness ?? 0.95,
    metalness: opts.metalness ?? 0,
  }));
}

// ---- 공유 재질 ----
export const STONE_MAT = stdMat(stoneCanvas, { repeat: [3, 2] });
export const STONE_WIDE_MAT = stdMat(stoneCanvas, { repeat: [6, 2] });      // 긴 벽/큰 홀
export const STONE_DARK_MAT = stdMat(stoneDarkCanvas, { repeat: [4, 2] });
export const ROOF_MAT = stdMat(slateCanvas, { repeat: [4, 3], bumpScale: 0.4 });
export const ROOF_DARK_MAT = stdMat(slateDarkCanvas, { repeat: [4, 3], bumpScale: 0.4 });
export const ROCK_MAT = stdMat(rockCanvas, { repeat: [3, 2], bumpScale: 0.4 });
export const HILL_MAT = stdMat(rockCanvas, { repeat: [20, 4], bumpScale: 0.25 }); // 성 언덕 — 둘레가 커서 고밀도 반복 필요
export const GROUND_MAT = stdMat(groundCanvas, { repeat: [14, 14], bumpScale: 0.3 });
export const WATER_MAT = seal(new THREE.MeshStandardMaterial({
  color: '#1c3a66', metalness: 0.75, roughness: 0.18,
  bumpMap: tex(wavesCanvas, 8, 8, false), bumpScale: 0.5,
}));
export const TRUNK_MAT = seal(new THREE.MeshStandardMaterial({ color: '#3a2e22', roughness: 1 }));
export const FOLIAGE_MAT = stdMat(groundCanvas, { repeat: [2, 2], bumpScale: 0.5 });
FOLIAGE_MAT.color.set('#5e7a68'); // map과 곱해져 짙은 침엽수 톤 — 야간엔 채도 낮게

/* ---------- 밤하늘 돔 — 수직 그라디언트 (지평선 여명 살짝) ---------- */
const skyCanvas = makeCanvas((ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#05060f');    // 천정 — 깊은 밤
  g.addColorStop(0.42, '#0c1026');
  g.addColorStop(0.58, '#141b3c'); // 지평선 위 — 남빛
  g.addColorStop(0.66, '#242c52'); // 지평선 여명
  g.addColorStop(0.75, '#0d0f1e'); // 지평선 아래(안 보임)
  g.addColorStop(1, '#0d0f1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}, 8, 512);
export const SKY_MAT = seal(new THREE.MeshBasicMaterial({
  map: tex(skyCanvas, 1, 1), side: THREE.BackSide, fog: false, depthWrite: false,
}));

/* ---------- 부드러운 원형 알파 마스크 — 글로우/글린트의 하드 엣지 제거 ---------- */
const softCanvas = makeCanvas((ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#888888');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}, 128, 128);
export const SOFT_ALPHA_TEX = tex(softCanvas, 1, 1, false);
SOFT_ALPHA_TEX.wrapS = SOFT_ALPHA_TEX.wrapT = THREE.ClampToEdgeWrapping;

/* ---------- 고딕 아치 창문 지오메트리 (공유) ---------- */
function archGeometry(w: number, h: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const hw = w / 2, arch = h * 0.32;
  s.moveTo(-hw, 0);
  s.lineTo(-hw, h - arch);
  s.quadraticCurveTo(-hw, h, 0, h);
  s.quadraticCurveTo(hw, h, hw, h - arch);
  s.lineTo(hw, 0);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s, 6);
  geo.translate(0, -h / 2, 0); // 중심 기준 배치 (기존 plane과 동일 좌표계)
  return seal(geo);
}
export const ARCH_WINDOW_GEO = archGeometry(1.15, 2.1);  // 탑 창
export const ARCH_WINDOW_GEO_L = archGeometry(1.5, 2.7); // 홀 창
