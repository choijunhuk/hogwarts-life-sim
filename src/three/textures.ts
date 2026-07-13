// ============================================================
// 실사 PBR 재질 — Poly Haven CC0 사진 텍스처 (public/textures/).
// diff(알베도) + nor_gl(노멀) + arm(AO/러프니스/메탈 — G채널을 러프니스로 사용).
// 절차 캔버스 세대의 "도형 느낌"을 사진 기반 표면으로 교체하는 레이어.
//
// ※ 공유 재질/텍스처/지오메트리는 두 캔버스(백드롭↔비행)를 오가며 살아야 하므로
//   dispose를 no-op으로 봉인.
// 라이선스: Poly Haven 텍스처/HDRI 전부 CC0 (출처 표기 불필요, 상업 사용 가능).
// ============================================================
import * as THREE from 'three';

function seal<T extends { dispose: () => void }>(obj: T): T {
  obj.dispose = () => {};
  return obj;
}

const loader = new THREE.TextureLoader();

function tex(file: string, repeatX: number, repeatY: number, srgb: boolean): THREE.Texture {
  const t = loader.load(`/textures/${file}`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return seal(t);
}

/** Poly Haven 3종 세트 → MeshStandardMaterial.
 *  arm의 G채널이 three의 roughnessMap 채널과 일치. aoMap은 uv1 요구라 생략(야간이라 차이 미미). */
function pbr(slug: string, repeat: [number, number], opts?: {
  tint?: string; normalScale?: number; roughnessBias?: number;
  /** 디퓨즈만 2K로 (노멀/ARM은 1K 유지 — 용량 대비 체감 미미) */
  diff2k?: boolean;
}): THREE.MeshStandardMaterial {
  const [rx, ry] = repeat;
  const m = new THREE.MeshStandardMaterial({
    map: tex(`${slug}_diff_${opts?.diff2k ? '2k' : '1k'}.jpg`, rx, ry, true),
    normalMap: tex(`${slug}_nor_gl_1k.jpg`, rx, ry, false),
    roughnessMap: tex(`${slug}_arm_1k.jpg`, rx, ry, false),
    roughness: opts?.roughnessBias ?? 1,
    metalness: 0,
  });
  m.normalScale.set(opts?.normalScale ?? 1, opts?.normalScale ?? 1);
  if (opts?.tint) m.color.set(opts.tint);
  return seal(m);
}

// ---- 공유 재질 (기존 이름 유지 — 소비처 무수정) ----
export const STONE_MAT = pbr('castle_wall_slates', [3, 6], { normalScale: 1.2, diff2k: true });
export const STONE_WIDE_MAT = pbr('castle_wall_slates', [7, 3], { normalScale: 1.2, diff2k: true });
export const STONE_DARK_MAT = pbr('medieval_blocks_02', [4, 3], { tint: '#938ea6', normalScale: 1.1, diff2k: true });
export const ROOF_MAT = pbr('roof_slates_02', [3, 3], { tint: '#9aa6cc', normalScale: 1.3, diff2k: true });
export const ROOF_DARK_MAT = pbr('roof_slates_02', [4, 3], { tint: '#7d88b0', normalScale: 1.3, diff2k: true });
export const ROCK_MAT = pbr('aerial_rocks_04', [2, 2], { normalScale: 1.4 });
export const HILL_MAT = pbr('aerial_rocks_04', [8, 3], { normalScale: 1.2 });
export const GROUND_MAT = pbr('forest_ground_04', [120, 120], { tint: '#93a894', normalScale: 0.8 }); // 야간 초지 — 따뜻한 광원 아래서 누레지지 않게 냉녹색 틴트
export const FOLIAGE_MAT = pbr('forest_ground_04', [2, 2], { tint: '#6e8f74', normalScale: 1 });
export const TRUNK_MAT = seal(new THREE.MeshStandardMaterial({ color: '#3a2e22', roughness: 1 }));
export const BARK_MAT = pbr('pine_bark', [1, 3], { normalScale: 1.3 });
export const LEAVES_MAT = pbr('forest_leaves_03', [2, 2], { tint: '#57705c', normalScale: 1.1 }); // 침엽 덩어리 — 냉녹색

/* ---------- 부드러운 원형 알파 마스크 — 글로우/글린트의 하드 엣지 제거 ---------- */
const softCanvas = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#888888');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
})();
export const SOFT_ALPHA_TEX = seal(new THREE.CanvasTexture(softCanvas));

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
