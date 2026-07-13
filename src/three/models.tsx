// ============================================================
// 공유 3D 모델 — 마법사(주인공/결투사), 침엽수 숲, 퀴디치 텐트 스트라이프.
// Poly Haven CC0 텍스처(BARK/LEAVES) + 부드러운 곡면 지오메트리(lathe/capsule).
// "도형 티" 제거의 핵심: 각진 프리미티브 대신 회전곡면 + 랜덤 지터.
// ============================================================
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BARK_MAT, LEAVES_MAT } from './textures';

function seal<T extends { dispose: () => void }>(obj: T): T {
  obj.dispose = () => {};
  return obj;
}

/* ================= 마법사 ================= */

// 로브 실루엣 — 치맛단에서 어깨까지 흐르는 곡선 (lathe 회전곡면 = 부드러운 천)
const ROBE_POINTS = [
  [0.62, 0], [0.60, 0.06], [0.50, 0.35], [0.40, 0.72],
  [0.34, 1.05], [0.30, 1.32], [0.34, 1.5], [0.24, 1.62], [0.05, 1.68],
].map(([x, y]) => new THREE.Vector2(x, y));
const ROBE_GEO = seal(new THREE.LatheGeometry(ROBE_POINTS, 20));
// 후드 — 머리를 감싸는 반개방 원뿔곡면
const HOOD_POINTS = [
  [0.30, 0], [0.34, 0.12], [0.30, 0.3], [0.18, 0.42], [0.03, 0.46],
].map(([x, y]) => new THREE.Vector2(x, y));
const HOOD_GEO = seal(new THREE.LatheGeometry(HOOD_POINTS, 16));
const HEAD_GEO = seal(new THREE.SphereGeometry(0.21, 16, 12));
const ARM_GEO = seal(new THREE.CapsuleGeometry(0.09, 0.5, 6, 12));
const LEG_GEO = seal(new THREE.CapsuleGeometry(0.1, 0.42, 6, 12));
const HAND_GEO = seal(new THREE.SphereGeometry(0.08, 10, 8));
const WAND_GEO = seal(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 8));
const SCARF_GEO = seal(new THREE.PlaneGeometry(0.22, 0.7, 1, 4));

const SKIN_MAT = seal(new THREE.MeshStandardMaterial({ color: '#e8c9a0', roughness: 0.7 }));
const WAND_MAT = seal(new THREE.MeshStandardMaterial({ color: '#4a3520', roughness: 0.9 }));
// 로브 재질 캐시 — 색별 1개 (마운트마다 생성 금지)
const robeMats = new Map<string, THREE.MeshStandardMaterial>();
function robeMat(color: string): THREE.MeshStandardMaterial {
  let m = robeMats.get(color);
  if (!m) {
    m = seal(new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    robeMats.set(color, m);
  }
  return m;
}

export function Wizard({ robe = '#1e1a2e', scarf, pose = 'stand', scale = 1 }: {
  robe?: string; scarf?: string; pose?: 'stand' | 'broom'; scale?: number;
}) {
  const rm = robeMat(robe);
  const riding = pose === 'broom';
  return (
    // 탑승 자세: 앞으로 숙이고 다리를 양옆으로
    <group scale={scale} rotation={[riding ? 0.35 : 0, 0, 0]}>
      <mesh geometry={ROBE_GEO} material={rm} castShadow />
      <mesh geometry={HEAD_GEO} material={SKIN_MAT} position={[0, 1.78, 0.02]} />
      <mesh geometry={HOOD_GEO} material={rm} position={[0, 1.62, -0.04]} rotation={[-0.15, 0, 0]} />
      {/* 팔 — 탑승 시 앞으로 뻗어 자루를 잡고, 서있으면 아래로 */}
      <mesh geometry={ARM_GEO} material={rm} position={[0.3, 1.32, riding ? 0.3 : 0.05]} rotation={[riding ? 1.15 : 0.25, 0, -0.35]} />
      <mesh geometry={ARM_GEO} material={rm} position={[-0.3, 1.32, riding ? 0.3 : 0.05]} rotation={[riding ? 1.15 : 0.25, 0, 0.35]} />
      <mesh geometry={HAND_GEO} material={SKIN_MAT} position={[0.34, riding ? 1.18 : 1.02, riding ? 0.62 : 0.1]} />
      <mesh geometry={HAND_GEO} material={SKIN_MAT} position={[-0.34, riding ? 1.18 : 1.02, riding ? 0.62 : 0.1]} />
      {/* 다리 — 탑승 시에만 (서있으면 로브에 가림) */}
      {riding && (
        <>
          <mesh geometry={LEG_GEO} material={rm} position={[0.24, 0.28, -0.1]} rotation={[0.5, 0, -0.5]} />
          <mesh geometry={LEG_GEO} material={rm} position={[-0.24, 0.28, -0.1]} rotation={[0.5, 0, 0.5]} />
        </>
      )}
      {/* 지팡이 — 서있는 자세(결투)만 */}
      {!riding && (
        <mesh geometry={WAND_GEO} material={WAND_MAT} position={[0.42, 1.15, 0.28]} rotation={[0.9, 0, -0.3]} />
      )}
      {scarf && (
        <mesh geometry={SCARF_GEO} position={[0.06, 1.15, -0.34]} rotation={[0.55, 0, 0.12]}>
          <meshStandardMaterial color={scarf} side={THREE.DoubleSide} roughness={1} />
        </mesh>
      )}
    </group>
  );
}

/* ================= 침엽수 숲 ================= */
// 티어드 InstancedMesh — 나무당 줄기 1 + 침엽 4단, 단마다 기울기/회전/스케일 지터로
// "복붙 콘" 티를 지움. 220그루 × 5메시 = 드로우콜 5.

const TIERS = [
  { y: 6, r: 5.8, h: 9, tilt: 0.10 },
  { y: 10.5, r: 4.6, h: 8, tilt: 0.08 },
  { y: 14.5, r: 3.4, h: 7, tilt: 0.07 },
  { y: 18.2, r: 2.1, h: 6, tilt: 0.05 },
];

export function PineForest({ count = 220 }: { count?: number }) {
  const meshes = useMemo(() => {
    const dummy = new THREE.Object3D();
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 1.1, 9, 10), BARK_MAT, count);
    const tiers = TIERS.map(t =>
      new THREE.InstancedMesh(new THREE.ConeGeometry(t.r, t.h, 11), LEAVES_MAT, count)
    );
    for (let i = 0; i < count; i++) {
      // 성 동남쪽 벨트 (기존 분포 유지)
      const angle = Math.PI * (0.15 + Math.random() * 0.55);
      const dist = 260 + Math.random() * 280;
      const s = 0.6 + Math.random() * 1.6;
      const x = Math.cos(angle) * dist, z = Math.sin(angle) * dist;
      const ry = Math.random() * Math.PI * 2;

      dummy.position.set(x, 4.5 * s, z);
      dummy.rotation.set(0, ry, (Math.random() - 0.5) * 0.06); // 줄기 미세 기울기
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunk.setMatrixAt(i, dummy.matrix);

      TIERS.forEach((t, ti) => {
        const jr = 0.82 + Math.random() * 0.36; // 단 반경 지터
        dummy.position.set(
          x + (Math.random() - 0.5) * 0.6 * s,
          t.y * s,
          z + (Math.random() - 0.5) * 0.6 * s,
        );
        dummy.rotation.set(
          (Math.random() - 0.5) * t.tilt * 2,
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * t.tilt * 2,
        );
        dummy.scale.set(s * jr, s * (0.9 + Math.random() * 0.25), s * jr);
        dummy.updateMatrix();
        tiers[ti].setMatrixAt(i, dummy.matrix);
      });
    }
    const all = [trunk, ...tiers];
    all.forEach(m => { m.castShadow = true; m.receiveShadow = true; });
    return all;
  }, [count]);

  // <primitive>는 r3f가 dispose하지 않음 — 마운트마다 만든 지오메트리는 직접 정리
  useEffect(() => () => { meshes.forEach(m => m.geometry.dispose()); }, [meshes]);

  return <>{meshes.map((m, i) => <primitive key={i} object={m} />)}</>;
}

/* ================= 퀴디치 텐트 스트라이프 ================= */
// 기숙사색 2색 세로 줄무늬 — 중세 토너먼트 텐트 천. 색조합별 캐시.
const stripeCache = new Map<string, THREE.CanvasTexture>();
export function stripeTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const key = colorA + colorB;
  let t = stripeCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? colorB : colorA;
    ctx.fillRect(i * 32, 0, 32, 64);
    // 천 주름 음영
    const g = ctx.createLinearGradient(i * 32, 0, i * 32 + 32, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.25)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = g;
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  t = seal(new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  stripeCache.set(key, t);
  return t;
}
