// ============================================================
// 호그와트 성 — 외부 에셋 0개. 절차 생성 텍스처(textures.ts) + 고딕 디테일.
// 구성: 바위 언덕 위 본성(대강당·중앙 성채·탑 6개·성벽) + 다리(비아덕트)
//      + 호수 + 보트하우스 + 금지된 숲 + 퀴디치 경기장 + 하늘 돔
// 배치 좌표는 colliders.ts / Ambience의 FLAG_SPOTS / SceneBackdrop의 POSES가
// 참조하므로 바꾸지 말 것 — 디테일은 각 그룹 내부에서만 추가.
// ============================================================
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Billboard, MeshReflectorMaterial, Text } from '@react-three/drei';
import {
  STONE_MAT, STONE_WIDE_MAT, STONE_DARK_MAT, ROOF_MAT, ROOF_DARK_MAT,
  ROCK_MAT, HILL_MAT, GROUND_MAT, TRUNK_MAT, FOLIAGE_MAT, SKY_MAT,
  ARCH_WINDOW_GEO, ARCH_WINDOW_GEO_L,
} from './textures';

const WINDOW_GLOW = '#ffd27a';

// 성벽 스펙 — Crenellations의 useMemo 의존성이므로 모듈 상수로 (렌더마다 재생성 금지)
const RAMPART_WALLS: { pos: [number, number, number]; length: number; rotY: number }[] = [
  { pos: [0, 13, 30], length: 70, rotY: 0.1 },
  { pos: [38, 13, -8], length: 50, rotY: Math.PI / 2.2 },
];

// 창문 공유 재질 2벌 — Ambience가 emissiveIntensity를 위상차로 흔들어 "촛불 깜빡임"을 만든다.
// 창마다 재질을 만들면 애니 대상이 수백 개가 되므로 2벌로 나눠 절반씩 다른 리듬.
export const WINDOW_MATERIALS = [
  new THREE.MeshStandardMaterial({ color: WINDOW_GLOW, emissive: WINDOW_GLOW, emissiveIntensity: 1.5, side: THREE.DoubleSide }),
  new THREE.MeshStandardMaterial({ color: WINDOW_GLOW, emissive: WINDOW_GLOW, emissiveIntensity: 1.3, side: THREE.DoubleSide }),
];
// 앱 수명 동안 사는 공유 재질 — 캔버스 전환(백드롭↔비행)에서 r3f가 트리 정리하며
// dispose를 호출해도 죽지 않게 no-op으로 봉인 (한 번 dispose되면 두 번째 캔버스의 창문이 꺼짐)
WINDOW_MATERIALS.forEach(m => { m.dispose = () => {}; });

/** 원뿔 지붕 탑 — 몸통 + 코벨(돌출 테) + 첨탑 지붕 + 피니얼 + 아치 창문 */
function Tower({ position, radius = 5, height = 40, windows = 8 }: {
  position: [number, number, number]; radius?: number; height?: number; windows?: number;
}) {
  // 창문 배치는 마운트 시 1회 고정 (매 렌더 랜덤이면 반짝거림)
  const windowData = useMemo(() => {
    return Array.from({ length: windows }, () => {
      const angle = Math.random() * Math.PI * 2;
      const y = 6 + Math.random() * (height - 12);
      return { angle, y };
    });
  }, [windows, height]);

  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]} material={STONE_MAT}>
        <cylinderGeometry args={[radius, radius * 1.15, height, 16]} />
      </mesh>
      {/* 코벨 — 지붕 밑 돌출 석재 테 (실루엣에 단차) */}
      <mesh position={[0, height + radius * 0.18, 0]} material={STONE_DARK_MAT}>
        <cylinderGeometry args={[radius * 1.22, radius * 1.02, radius * 0.55, 16]} />
      </mesh>
      {/* 첨탑 지붕 — 영화의 뾰족한 슬레이트 콘 */}
      <mesh position={[0, height + radius * 1.35, 0]} material={ROOF_MAT}>
        <coneGeometry args={[radius * 1.32, radius * 3.1, 16]} />
      </mesh>
      {/* 피니얼 — 첨탑 꼭대기 장식 */}
      <mesh position={[0, height + radius * 1.35 + radius * 1.75, 0]}>
        <sphereGeometry args={[radius * 0.14, 8, 8]} />
        <meshStandardMaterial color="#c9a86a" emissive="#8a6a30" emissiveIntensity={0.5} metalness={0.8} roughness={0.35} />
      </mesh>
      {/* 불 켜진 아치 창문 — 공유 재질 (Ambience가 촛불 깜빡임 애니) */}
      {windowData.map((w, i) => (
        <mesh
          key={i}
          geometry={ARCH_WINDOW_GEO}
          material={WINDOW_MATERIALS[i % 2]}
          position={[Math.cos(w.angle) * (radius + 0.08), w.y, Math.sin(w.angle) * (radius + 0.08)]}
          rotation={[0, -w.angle + Math.PI / 2, 0]}
        />
      ))}
    </group>
  );
}

/** 박스 건물 + 맞배지붕 + 버트레스(부벽) + 아치 창문 + 모서리 소탑 */
function Hall({ position, size, rotation = 0, windowRows = 2, windowCols = 6, turrets = false }: {
  position: [number, number, number]; size: [number, number, number]; rotation?: number;
  windowRows?: number; windowCols?: number; turrets?: boolean;
}) {
  const [w, h, d] = size;
  const wins = useMemo(() => {
    const arr: { x: number; y: number; z: number; ry: number }[] = [];
    for (let r = 0; r < windowRows; r++) {
      for (let c = 0; c < windowCols; c++) {
        const x = -w / 2 + (c + 0.5) * (w / windowCols);
        const y = h * 0.3 + r * (h * 0.35);
        arr.push({ x, y, z: d / 2 + 0.06, ry: 0 });          // 앞면
        arr.push({ x, y, z: -d / 2 - 0.06, ry: Math.PI });    // 뒷면
      }
    }
    return arr;
  }, [w, h, d, windowRows, windowCols]);

  // 버트레스 — 창문 사이 벽기둥 (고딕 홀의 리듬)
  const buttresses = useMemo(() => {
    const arr: number[] = [];
    for (let c = 0; c <= windowCols; c++) arr.push(-w / 2 + c * (w / windowCols));
    return arr;
  }, [w, windowCols]);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, h / 2, 0]} material={STONE_WIDE_MAT}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {buttresses.map((x, i) => (
        <group key={i}>
          <mesh position={[x, h * 0.325, d / 2 + 0.55]} material={STONE_DARK_MAT}>
            <boxGeometry args={[1.4, h * 0.65, 1.3]} />
          </mesh>
          <mesh position={[x, h * 0.325, -d / 2 - 0.55]} material={STONE_DARK_MAT}>
            <boxGeometry args={[1.4, h * 0.65, 1.3]} />
          </mesh>
        </group>
      ))}
      {/* 처마 코니스 — 벽과 지붕 사이 단차 */}
      <mesh position={[0, h + 0.4, 0]} material={STONE_DARK_MAT}>
        <boxGeometry args={[w + 1.2, 0.8, d + 1.2]} />
      </mesh>
      {/* 맞배지붕 — 4각뿔을 x로 늘려서 (슬레이트 텍스처) */}
      <mesh position={[0, h + 0.8 + d * 0.28, 0]} rotation={[0, Math.PI / 4, 0]} scale={[w / d, 1, 1]} material={ROOF_DARK_MAT}>
        <coneGeometry args={[d * 0.72, d * 0.56, 4]} />
      </mesh>
      {/* 모서리 소탑 — 중앙 성채 실루엣용 */}
      {turrets && ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sz], i) => (
        <group key={i} position={[sx * (w / 2 - 0.5), 0, sz * (d / 2 - 0.5)]}>
          <mesh position={[0, h * 0.62, 0]} material={STONE_MAT}>
            <cylinderGeometry args={[1.8, 2.1, h * 1.24, 10]} />
          </mesh>
          <mesh position={[0, h * 1.24 + 2.2, 0]} material={ROOF_MAT}>
            <coneGeometry args={[2.4, 5.5, 10]} />
          </mesh>
        </group>
      ))}
      {wins.map((p, i) => (
        <mesh key={i} geometry={ARCH_WINDOW_GEO_L} material={WINDOW_MATERIALS[i % 2]} position={[p.x, p.y, p.z]} rotation={[0, p.ry, 0]} />
      ))}
    </group>
  );
}

/** 장식 첨탑 — 영화 실루엣의 핵심인 "빽빽한 수직 스파이크".
 *  충돌 판정 없는 순수 장식이라 기존 배치 좌표에 영향 없음. */
function Spire({ position, radius = 1.4, height = 16 }: {
  position: [number, number, number]; radius?: number; height?: number;
}) {
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]} material={STONE_MAT}>
        <cylinderGeometry args={[radius, radius * 1.2, height, 8]} />
      </mesh>
      <mesh position={[0, height + radius * 1.6, 0]} material={ROOF_MAT}>
        <coneGeometry args={[radius * 1.3, radius * 3.6, 8]} />
      </mesh>
    </group>
  );
}

/** 총안 성가퀴(crenellation) — 성벽 위 요철. InstancedMesh 한 개로.
 *  walls는 모듈 상수로 전달할 것 — 렌더마다 새 배열이면 useMemo가 매번 재생성한다. */
function Crenellations({ walls }: {
  walls: { pos: [number, number, number]; length: number; rotY: number }[];
}) {
  const mesh = useMemo(() => {
    const dummy = new THREE.Object3D();
    let total = 0;
    const counts = walls.map(w => {
      const n = Math.floor(w.length / 3);
      total += n;
      return n;
    });
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 2, 1.4), STONE_DARK_MAT, total);
    let idx = 0;
    walls.forEach((w, wi) => {
      const n = counts[wi];
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n - 0.5;
        dummy.position.set(
          w.pos[0] + Math.cos(w.rotY) * t * w.length,
          w.pos[1],
          w.pos[2] - Math.sin(w.rotY) * t * w.length,
        );
        dummy.rotation.set(0, w.rotY, 0);
        dummy.updateMatrix();
        m.setMatrixAt(idx++, dummy.matrix);
      }
    });
    return m;
  }, [walls]);
  // <primitive>는 r3f가 dispose하지 않음 — 마운트마다 만든 지오메트리는 직접 정리 (GPU 누수 방지)
  useEffect(() => () => { mesh.geometry.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}

/** 퀴디치 골대 — 기둥 + 링 */
export function Hoop({ position, height }: { position: [number, number, number]; height: number }) {
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.35, 0.35, height, 8]} />
        <meshStandardMaterial color="#c8b98a" roughness={0.8} />
      </mesh>
      <mesh position={[0, height + 3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[3, 0.35, 8, 24]} />
        <meshStandardMaterial color="#e0d5ac" roughness={0.7} />
      </mesh>
    </group>
  );
}

/** 해그리드의 오두막 — 금지된 숲 가장자리의 둥근 돌집 + 호박밭 */
function HagridHut() {
  return (
    <group position={[170, 0, 230]} rotation={[0, -0.6, 0]}>
      <mesh position={[0, 2.5, 0]} material={STONE_DARK_MAT}>
        <cylinderGeometry args={[6, 6.8, 5, 10]} />
      </mesh>
      {/* 초가 지붕 */}
      <mesh position={[0, 7.2, 0]}>
        <coneGeometry args={[8, 6, 10]} />
        <meshStandardMaterial color="#5c4a2e" roughness={1} />
      </mesh>
      {/* 굴뚝 */}
      <mesh position={[3.5, 8.5, 2]} material={STONE_DARK_MAT}>
        <boxGeometry args={[1.4, 4, 1.4]} />
      </mesh>
      {/* 문 + 불 켜진 창 */}
      <mesh position={[0, 1.8, 6.1]}>
        <planeGeometry args={[2.4, 3.6]} />
        <meshStandardMaterial color="#3a2c1c" />
      </mesh>
      <mesh geometry={ARCH_WINDOW_GEO} material={WINDOW_MATERIALS[0]} position={[3.8, 2.6, 4.9]} rotation={[0, 0.7, 0]} />
      {/* 호박밭 */}
      {([[9, 3], [12, 6], [10, 9], [14, 2]] as const).map(([x, z], i) => (
        <mesh key={i} position={[x, 0.9, z]} scale={[1, 0.8, 1]}>
          <sphereGeometry args={[1 + (i % 3) * 0.4, 8, 6]} />
          <meshStandardMaterial color="#c96a1e" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** 호그스미드 마을 — 북서쪽 언덕 기슭, 불 켜진 오두막 무리 */
function Hogsmeade() {
  const cottages: { x: number; z: number; ry: number; s: number }[] = [
    { x: 0, z: 0, ry: 0.3, s: 1.1 }, { x: 22, z: 8, ry: -0.5, s: 0.9 },
    { x: -18, z: 14, ry: 0.9, s: 1 }, { x: 10, z: 26, ry: 0.1, s: 1.2 },
    { x: -8, z: -20, ry: -0.2, s: 0.85 }, { x: 28, z: -12, ry: 0.6, s: 1 },
    { x: -28, z: -6, ry: 1.2, s: 0.95 },
  ];
  return (
    <group position={[-460, 0, -330]}>
      {cottages.map((c, i) => (
        <group key={i} position={[c.x, 0, c.z]} rotation={[0, c.ry, 0]} scale={c.s}>
          <mesh position={[0, 3, 0]} material={STONE_MAT}>
            <boxGeometry args={[8, 6, 7]} />
          </mesh>
          <mesh position={[0, 7.5, 0]} rotation={[0, Math.PI / 4, 0]} material={ROOF_DARK_MAT}>
            <coneGeometry args={[5.6, 4.5, 4]} />
          </mesh>
          <mesh geometry={ARCH_WINDOW_GEO} material={WINDOW_MATERIALS[i % 2]} position={[0, 2.6, 3.56]} />
        </group>
      ))}
    </group>
  );
}

/** 랜드마크 이름표 — 자유 비행에서만 표시 */
function Label({ position, text }: { position: [number, number, number]; text: string }) {
  return (
    <Billboard position={position}>
      <Text fontSize={7} color="#f0e6d2" outlineWidth={0.35} outlineColor="#0d0f1e">
        {text}
      </Text>
    </Billboard>
  );
}

export default function HogwartsCastle({ showLabels = false }: { showLabels?: boolean }) {
  // 금지된 숲 — 인스턴싱. 줄기 + 침엽 2단 (같은 시드 변환 공유)
  const forest = useMemo(() => {
    const dummy = new THREE.Object3D();
    const N = 220;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 1.4, 7, 6), TRUNK_MAT, N);
    const tier1 = new THREE.InstancedMesh(new THREE.ConeGeometry(6, 14, 7), FOLIAGE_MAT, N);
    const tier2 = new THREE.InstancedMesh(new THREE.ConeGeometry(4.2, 11, 7), FOLIAGE_MAT, N);
    // 생성 시점에 그림자 플래그 — traverse 타이밍에 의존하지 않게
    [trunk, tier1, tier2].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
    for (let i = 0; i < N; i++) {
      // 성 동남쪽 벨트에 뿌림
      const angle = Math.PI * (0.15 + Math.random() * 0.55);
      const dist = 260 + Math.random() * 280;
      const s = 0.6 + Math.random() * 1.6;
      const x = Math.cos(angle) * dist, z = Math.sin(angle) * dist;
      const ry = Math.random() * Math.PI;
      const place = (mesh: THREE.InstancedMesh, y: number) => {
        dummy.position.set(x, y * s, z);
        dummy.scale.set(s, s, s);
        dummy.rotation.set(0, ry, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      };
      place(trunk, 3.5);
      place(tier1, 10);
      place(tier2, 18);
    }
    return [trunk, tier1, tier2];
  }, []);
  // <primitive>는 r3f가 dispose하지 않음 — 숲 지오메트리도 언마운트 시 직접 정리
  useEffect(() => () => { forest.forEach(m => m.geometry.dispose()); }, [forest]);

  // 그림자 일괄 등록 — 하늘 돔·발광 창문은 제외 (거대 돔이 섀도맵을 오염시키고, 창문은 광원 그 자체)
  const root = useRef<THREE.Group>(null!);
  useEffect(() => {
    root.current.traverse(o => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.material === SKY_MAT || WINDOW_MATERIALS.includes(mesh.material as THREE.MeshStandardMaterial)) return;
      mesh.castShadow = !mesh.userData.noCastShadow; // 호수 등 대형 수평면은 캐스트 제외 (섀도맵 낭비)
      mesh.receiveShadow = true;
    });
  }, []);

  return (
    <group ref={root}>
      {/* 밤하늘 돔 — 지평선 여명 그라디언트 (fog 미적용) */}
      <mesh renderOrder={-10} material={SKY_MAT}>
        <sphereGeometry args={[2000, 24, 16]} />
      </mesh>

      {/* 지형 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={GROUND_MAT}>
        <circleGeometry args={[900, 48]} />
      </mesh>
      {/* 검은 호수 (서쪽) — 실시간 반사 수면 (성·달이 물에 비친다). 그림자는 받기만 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-300, 0.2, 60]} userData={{ noCastShadow: true }}>
        <circleGeometry args={[230, 40]} />
        <MeshReflectorMaterial
          resolution={512}
          blur={[280, 60]}
          mixBlur={0.9}
          mixStrength={9}
          mirror={0.55}
          roughness={0.5}
          depthScale={0.6}
          color="#12233f"
          metalness={0.5}
        />
      </mesh>
      {/* 완만한 언덕들 — 평평한 지평선 깨기 (납작하게 눌린 콘) */}
      {([
        [-480, 300, 130, 26], [520, 180, 170, 34], [140, 560, 150, 24],
        [-250, -420, 120, 20], [430, -380, 140, 28],
      ] as const).map(([x, z, r, h], i) => (
        <mesh key={i} position={[x, h * 0.28, z]} scale={[1, 1, 0.8]}>
          <coneGeometry args={[r, h, 10]} />
          <meshStandardMaterial color="#1e3224" roughness={1} />
        </mesh>
      ))}

      {/* 비아덕트에서 이어지는 오솔길 — 다리 방향(-0.35rad) 그대로 남쪽 벌판으로 */}
      <mesh rotation={[-Math.PI / 2, 0, -0.35]} position={[-100, 0.35, 275]}>
        <planeGeometry args={[14, 220]} />
        <meshStandardMaterial color="#3c3628" roughness={1} />
      </mesh>

      {/* 금지된 숲 */}
      {forest.map((m, i) => <primitive key={i} object={m} />)}

      {/* ---- 성이 앉은 바위 언덕 (+ 기슭 바위들) ---- */}
      <mesh position={[0, 11, 0]} material={HILL_MAT}>
        <cylinderGeometry args={[62, 105, 24, 12]} />
      </mesh>
      {([[-88, 34, 9], [70, -72, 7], [96, 20, 11], [-40, 96, 8], [30, 100, 6]] as const).map(([x, z, r], i) => (
        <mesh key={i} position={[x, r * 0.4, z]} rotation={[0.3 * i, i, 0]} material={ROCK_MAT}>
          <dodecahedronGeometry args={[r, 0]} />
        </mesh>
      ))}

      {/* ---- 본성 (플랫폼 y=23) ---- */}
      <group position={[0, 23, 0]}>
        {/* 대강당 */}
        <Hall position={[-8, 0, 14]} size={[46, 20, 18]} rotation={0.15} windowCols={7} />
        {/* 중앙 성채 — 모서리 소탑으로 실루엣 강화 */}
        <Hall position={[12, 0, -18]} size={[26, 34, 24]} rotation={-0.1} windowRows={3} windowCols={4} turrets />
        {/* 회랑(작은 부속 건물) */}
        <Hall position={[-32, 0, -14]} size={[22, 14, 12]} rotation={0.5} windowRows={1} windowCols={4} />

        {/* 탑들 — 천문탑이 가장 높다 */}
        <Tower position={[-38, 0, -30]} radius={6.5} height={72} windows={14} /> {/* 천문탑 */}
        <Tower position={[34, 0, -34]} radius={5} height={48} windows={9} />
        <Tower position={[36, 0, 16]} radius={4.5} height={38} windows={8} />
        <Tower position={[-40, 0, 22]} radius={4} height={34} windows={7} />
        <Tower position={[6, 0, 38]} radius={3.5} height={30} windows={6} />
        <Tower position={[-6, 34, -20]} radius={3.5} height={26} windows={6} /> {/* 성채 위 첨탑 */}

        {/* 장식 첨탑 클러스터 — 지붕선 사이를 채우는 수직 스파이크 (영화 실루엣) */}
        <Spire position={[-20, 20, 8]} radius={1.6} height={18} />
        <Spire position={[2, 20, 20]} radius={1.3} height={14} />
        <Spire position={[24, 34, -8]} radius={1.5} height={15} />
        <Spire position={[-16, 14, -22]} radius={1.2} height={20} />
        <Spire position={[16, 0, 30]} radius={1.8} height={24} />
        <Spire position={[-30, 14, -2]} radius={1.3} height={12} />

        {/* 안뜰 온기 — 창문 불빛이 벽에 배어나오는 느낌의 로컬 광원 */}
        <pointLight position={[-8, 14, 26]} intensity={600} distance={55} color="#ffc978" />
        <pointLight position={[18, 18, -4]} intensity={500} distance={50} color="#ffce85" />

        {/* 성벽 + 총안 성가퀴 */}
        <mesh position={[0, 6, 30]} rotation={[0, 0.1, 0]} material={STONE_WIDE_MAT}>
          <boxGeometry args={[70, 12, 3]} />
        </mesh>
        <mesh position={[38, 6, -8]} rotation={[0, Math.PI / 2.2, 0]} material={STONE_WIDE_MAT}>
          <boxGeometry args={[50, 12, 3]} />
        </mesh>
        <Crenellations walls={RAMPART_WALLS} />
      </group>

      {/* ---- 비아덕트 (남쪽으로 뻗은 다리) — 아치 개구부 표현 ---- */}
      <group rotation={[0, -0.35, 0]}>
        <mesh position={[0, 20, 130]} material={STONE_DARK_MAT}>
          <boxGeometry args={[10, 3, 130]} />
        </mesh>
        {/* 난간 */}
        <mesh position={[-4.6, 22.2, 130]} material={STONE_DARK_MAT}>
          <boxGeometry args={[0.8, 1.4, 130]} />
        </mesh>
        <mesh position={[4.6, 22.2, 130]} material={STONE_DARK_MAT}>
          <boxGeometry args={[0.8, 1.4, 130]} />
        </mesh>
        {[75, 105, 135, 165, 185].map(z => (
          <mesh key={z} position={[0, 9, z]} material={STONE_DARK_MAT}>
            <boxGeometry args={[8, 20, 6]} />
          </mesh>
        ))}
        {/* 교각 사이 아치 그림자 — 어두운 반원으로 개구부 암시 */}
        {[90, 120, 150, 175].map(z => (
          <mesh key={z} position={[0, 12, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[6, 6, 8.4, 12, 1, false, 0, Math.PI]} />
            <meshBasicMaterial color="#07080f" />
          </mesh>
        ))}
      </group>

      {/* ---- 해그리드의 오두막 + 호그스미드 마을 ---- */}
      <HagridHut />
      <Hogsmeade />

      {/* ---- 급행열차 선로 — 맵 외곽을 도는 원형 궤도 (열차는 Ambience가 굴린다) ---- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}>
        <torusGeometry args={[870, 0.6, 4, 96]} />
        <meshStandardMaterial color="#2a2622" roughness={1} />
      </mesh>

      {/* ---- 보트하우스 (호숫가) + 나룻배 ---- */}
      <group position={[-160, 0, 100]} rotation={[0, 0.8, 0]}>
        <Hall position={[0, 0, 0]} size={[14, 8, 10]} windowRows={1} windowCols={2} />
        {/* 선착장 판자 */}
        <mesh position={[-14, 0.7, 4]} rotation={[0, 0.3, 0]}>
          <boxGeometry args={[16, 0.5, 3.5]} />
          <meshStandardMaterial color="#4a3d2c" roughness={1} />
        </mesh>
      </group>
      {/* 1학년 나룻배 — 호수에 떠 있는 작은 배들 */}
      {([[-195, 118, 0.4], [-210, 100, 1.2], [-188, 138, 2.1]] as const).map(([x, z, ry], i) => (
        <group key={i} position={[x, 0.5, z]} rotation={[0, ry, 0]}>
          <mesh scale={[1, 0.45, 1]}>
            <sphereGeometry args={[2.6, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#4a3826" roughness={1} side={THREE.DoubleSide} />
          </mesh>
          {/* 뱃머리 랜턴 */}
          <mesh position={[0, 1.1, 2]}>
            <sphereGeometry args={[0.3, 6, 6]} />
            <meshStandardMaterial color="#ffcf7a" emissive="#ffb84d" emissiveIntensity={1.8} />
          </mesh>
        </group>
      ))}

      {/* ---- 퀴디치 경기장 (북동쪽 평지) ---- */}
      <group position={[230, 0, -160]}>
        {/* 타원 필드 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]} scale={[1.6, 1, 1]} material={GROUND_MAT}>
          <circleGeometry args={[42, 32]} />
        </mesh>
        {/* 골대 3개 × 양 진영 */}
        <Hoop position={[-58, 0, -8]} height={14} />
        <Hoop position={[-62, 0, 0]} height={18} />
        <Hoop position={[-58, 0, 8]} height={12} />
        <Hoop position={[58, 0, -8]} height={12} />
        <Hoop position={[62, 0, 0]} height={18} />
        <Hoop position={[58, 0, 8]} height={14} />
        {/* 관중석 타워 — 4개 기숙사 색 텐트 */}
        {(['#a4392f', '#b8860b', '#2c4a7c', '#2a623d'] as const).map((c, i) => {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <group key={c} position={[Math.cos(a) * 62, 0, Math.sin(a) * 40]}>
              <mesh position={[0, 9, 0]}>
                <boxGeometry args={[10, 18, 10]} />
                <meshStandardMaterial color={c} roughness={0.9} />
              </mesh>
              {/* 텐트 지붕 — 뾰족 콘 + 깃대 */}
              <mesh position={[0, 21.5, 0]}>
                <coneGeometry args={[8, 9, 4]} />
                <meshStandardMaterial color={c} roughness={0.9} />
              </mesh>
              <mesh position={[0, 27, 0]}>
                <cylinderGeometry args={[0.12, 0.12, 4, 5]} />
                <meshStandardMaterial color="#55504a" />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* ---- 랜드마크 라벨 (자유 비행 전용) ---- */}
      {showLabels && (
        <>
          <Label position={[0, 130, 0]} text="🏰 호그와트 성" />
          <Label position={[-38, 115, -30]} text="천문탑" />
          <Label position={[230, 55, -160]} text="퀴디치 경기장" />
          <Label position={[-300, 30, 60]} text="검은 호수" />
          <Label position={[330, 55, 330]} text="금지된 숲" />
          <Label position={[-45, 45, 175]} text="비아덕트" />
          <Label position={[170, 30, 230]} text="해그리드의 오두막" />
          <Label position={[-460, 40, -330]} text="호그스미드" />
          <Label position={[-150, 40, -200]} text="후려치는 버드나무" />
        </>
      )}
    </group>
  );
}
