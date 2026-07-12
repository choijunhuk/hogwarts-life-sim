// ============================================================
// 골든 스니치 — 2~4초마다 새 목표점으로 급선회하는 불규칙 비행.
// 부모가 posRef로 매 프레임 위치를 읽어 포획 판정한다.
// ============================================================
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  posRef: React.MutableRefObject<THREE.Vector3>;
  /** 스니치가 돌아다니는 중심/반경 (퀴디치 경기장 상공) */
  center: [number, number, number];
  radius?: number;
}

export default function Snitch({ posRef, center, radius = 70 }: Props) {
  const group = useRef<THREE.Group>(null!);
  const wingL = useRef<THREE.Mesh>(null!);
  const wingR = useRef<THREE.Mesh>(null!);
  const target = useMemo(() => new THREE.Vector3(center[0], center[1] + 20, center[2]), [center]);
  const vel = useMemo(() => new THREE.Vector3(), []);
  const retargetAt = useRef(0);
  const c = useMemo(() => new THREE.Vector3(...center), [center]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const pos = posRef.current;

    // 목표점 갱신 — 불규칙성의 핵심. 잡힐 듯 잡히지 않게 반경 안에서 점프
    if (t > retargetAt.current) {
      target.set(
        c.x + (Math.random() * 2 - 1) * radius,
        THREE.MathUtils.clamp(c.y + 8 + Math.random() * 45, 8, 90),
        c.z + (Math.random() * 2 - 1) * radius,
      );
      retargetAt.current = t + 1.6 + Math.random() * 2.2;
    }

    // 조향: 목표 방향으로 가속, 속도 상한 — 플레이어 최고속보다 살짝 느리게 (잡을 수 있어야 게임)
    const desired = target.clone().sub(pos).normalize().multiplyScalar(34);
    vel.lerp(desired, 1 - Math.exp(-2.2 * dt));
    pos.addScaledVector(vel, dt);

    group.current.position.copy(pos);
    // 날개 퍼덕임
    const flap = Math.sin(t * 40) * 0.9;
    wingL.current.rotation.z = 0.4 + flap;
    wingR.current.rotation.z = -0.4 - flap;
  });

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[0.6, 10, 10]} />
        <meshStandardMaterial color="#ffd700" emissive="#b8860b" emissiveIntensity={0.9} metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh ref={wingL} position={[-0.6, 0.15, 0]}>
        <planeGeometry args={[1.5, 0.45]} />
        <meshStandardMaterial color="#f5f0dc" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={wingR} position={[0.6, 0.15, 0]}>
        <planeGeometry args={[1.5, 0.45]} />
        <meshStandardMaterial color="#f5f0dc" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* 반짝임 포인트 라이트 — 멀리서도 스니치 위치 감 잡히게 */}
      <pointLight color="#ffd700" intensity={30} distance={40} />
    </group>
  );
}
