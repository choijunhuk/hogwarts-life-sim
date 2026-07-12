// 충돌 판정 셀프 체크 — 실행: npx tsx scripts/collider-check.ts
// 콜라이더 배치를 바꾸면 이걸 돌려서 관통/오탐 없는지 확인.
import * as THREE from 'three';
import { resolveCollisions, COLLIDERS } from '../src/three/colliders';

let failed = 0;
const check = (name: string, cond: boolean) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failed++;
};

// 1. 언덕 내부 → 밀려남 + 최소 거리 보장
const p1 = new THREE.Vector3(10, 15, 10);
check('언덕 내부 밀어내기', resolveCollisions(p1) && Math.hypot(p1.x, p1.z) >= 82);

// 2. 천문탑 내부 (y=60) → 밀려남
const p2 = new THREE.Vector3(-38, 60, -30);
check('천문탑 내부 밀어내기', resolveCollisions(p2) && Math.hypot(p2.x + 38, p2.z + 30) >= 8);

// 3. 탑 꼭대기 위 (y=130) → 자유 통과
check('탑 상공 통과', !resolveCollisions(new THREE.Vector3(-38, 130, -30)));

// 4. 열린 하늘 → 충돌 없음
check('열린 하늘 통과', !resolveCollisions(new THREE.Vector3(400, 60, 400)));

// 5. 콜라이더 데이터 정합성
check('콜라이더 정합성', COLLIDERS.every(c => c.radius > 0 && c.yMax > c.yMin));

console.log(failed === 0 ? '\n모든 충돌 체크 통과' : `\n${failed}개 실패`);
process.exit(failed === 0 ? 0 : 1);
