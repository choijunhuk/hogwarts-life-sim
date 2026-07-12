// ============================================================
// 아케이드 충돌 판정 — HogwartsCastle.tsx의 지오메트리를 단순 원기둥으로 근사.
// 정밀 메시 충돌 대신 "부딪히면 밀려나고 감속" 수준 (기분 좋게 스치는 아케이드 감).
// 성 배치를 바꾸면 여기 콜라이더도 같이 갱신할 것.
// ============================================================
import * as THREE from 'three';

export interface CylinderCollider {
  x: number; z: number;
  radius: number;
  yMin: number; yMax: number;
  label?: string; // 디버깅용
}

// 비아덕트는 -0.35rad 회전된 직선 — 교각 지점을 원기둥 3개로 근사
const viaductPoints = [75, 122, 169].map(z => ({
  x: z * Math.sin(-0.35),
  z: z * Math.cos(-0.35),
}));

// 퀴디치 관중석 4기 (HogwartsCastle의 배치식과 동일)
const stands = [0, 1, 2, 3].map(i => {
  const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
  return { x: 230 + Math.cos(a) * 62, z: -160 + Math.sin(a) * 40 };
});

export const COLLIDERS: CylinderCollider[] = [
  // 성이 앉은 바위 언덕 (넉넉하게)
  { x: 0, z: 0, radius: 82, yMin: 0, yMax: 23, label: 'hill' },
  // 대강당 / 중앙 성채 / 회랑 — 건물은 원기둥 근사
  { x: -8, z: 14, radius: 26, yMin: 23, yMax: 46, label: 'great-hall' },
  { x: 12, z: -18, radius: 19, yMin: 23, yMax: 60, label: 'keep' },
  { x: -32, z: -14, radius: 14, yMin: 23, yMax: 39, label: 'annex' },
  // 탑 6개 (지붕 끝까지)
  { x: -38, z: -30, radius: 8, yMin: 23, yMax: 118, label: 'astronomy' },
  { x: 34, z: -34, radius: 6.5, yMin: 23, yMax: 87, label: 'tower-ne' },
  { x: 36, z: 16, radius: 6, yMin: 23, yMax: 76, label: 'tower-e' },
  { x: -40, z: 22, radius: 5.5, yMin: 23, yMax: 71, label: 'tower-w' },
  { x: 6, z: 38, radius: 5, yMin: 23, yMax: 66, label: 'tower-s' },
  { x: -6, z: -20, radius: 5, yMin: 57, yMax: 95, label: 'keep-spire' },
  // 비아덕트 교각
  ...viaductPoints.map((p, i) => ({ x: p.x, z: p.z, radius: 9, yMin: 0, yMax: 26, label: `viaduct-${i}` })),
  // 보트하우스
  { x: -160, z: 100, radius: 11, yMin: 0, yMax: 14, label: 'boathouse' },
  // 퀴디치 관중석
  ...stands.map((s, i) => ({ x: s.x, z: s.z, radius: 9, yMin: 0, yMax: 26, label: `stand-${i}` })),
];

const MARGIN = 1.4; // 빗자루 반경 여유

/**
 * 충돌 해소 — 콜라이더 안이면 수평으로 밀어내고 true 반환.
 * 위로 넘어가는 건 자유 (yMax 위는 통과). 아케이드 규칙: 관통 금지, 낙하 피해 없음.
 */
export function resolveCollisions(pos: THREE.Vector3): boolean {
  let hit = false;
  for (const c of COLLIDERS) {
    if (pos.y < c.yMin || pos.y > c.yMax) continue;
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const dist = Math.hypot(dx, dz);
    const minDist = c.radius + MARGIN;
    if (dist < minDist) {
      // 중심에 정확히 겹친 극단 케이스: 임의 방향으로 탈출
      const nx = dist > 0.001 ? dx / dist : 1;
      const nz = dist > 0.001 ? dz / dist : 0;
      pos.x = c.x + nx * minDist;
      pos.z = c.z + nz * minDist;
      hit = true;
    }
  }
  return hit;
}
