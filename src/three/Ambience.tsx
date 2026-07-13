// ============================================================
// 성의 생명 연출 — 유령/부엉이/랜턴/굴뚝 연기/깃발/구름/별똥별/
// 창문 촛불 깜빡임/호수 달빛. 에셋 0, 전부 절차 애니메이션.
// SceneBackdrop과 FlightScene 양쪽 캔버스에서 재사용.
// ============================================================
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WINDOW_MATERIALS } from './HogwartsCastle';
import { SOFT_ALPHA_TEX } from './textures';

/* ---------- 유령 — 탑 주위를 떠도는 반투명 형체 ---------- */
function Ghost({ center, radius, height, speed, phase }: {
  center: [number, number, number]; radius: number; height: number; speed: number; phase: number;
}) {
  const group = useRef<THREE.Group>(null!);
  const mat = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * speed + phase;
    group.current.position.set(
      center[0] + Math.cos(t) * radius,
      height + Math.sin(t * 1.7) * 4,
      center[2] + Math.sin(t) * radius,
    );
    group.current.rotation.y = -t + Math.PI / 2; // 진행 방향을 바라보게
    mat.current.opacity = 0.28 + Math.sin(t * 2.3) * 0.1; // 스르륵 짙어졌다 옅어졌다
  });
  return (
    // renderOrder 0 = 투명체 레이어 중간 (구름 -2 < 연기 -1 < 유령 0 < 글린트 1) — 겹칠 때 순서 고정
    <group ref={group}>
      <mesh position={[0, 0.6, 0]} renderOrder={0}>
        <coneGeometry args={[1.1, 3.2, 7]} />
        <meshStandardMaterial ref={mat} color="#dfeaff" transparent opacity={0.3} emissive="#aac4ff" emissiveIntensity={0.5} depthWrite={false} />
      </mesh>
      {/* 머리는 고정 투명도 — 로브만 일렁이는 게 의도 */}
      <mesh position={[0, 2.6, 0]} renderOrder={0}>
        <sphereGeometry args={[0.55, 8, 8]} />
        <meshStandardMaterial color="#eaf2ff" transparent opacity={0.35} emissive="#aac4ff" emissiveIntensity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ---------- 부엉이 무리 — 성 상공 궤도 + 날개 플랩 ---------- */
function Owls() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const wings = useRef<(THREE.Mesh | null)[]>([]);
  const N = 5;
  const params = useMemo(() => Array.from({ length: N }, (_, i) => ({
    radius: 70 + i * 9,
    height: 95 + (i % 3) * 10,
    speed: 0.14 + (i % 2) * 0.05,
    phase: (i / N) * Math.PI * 2,
  })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    params.forEach((p, i) => {
      const g = refs.current[i];
      if (!g) return;
      const a = t * p.speed + p.phase;
      g.position.set(Math.cos(a) * p.radius, p.height + Math.sin(a * 3) * 2, Math.sin(a) * p.radius);
      g.rotation.y = -a; // 접선 방향
      const w = wings.current[i];
      if (w) w.scale.y = 0.5 + Math.abs(Math.sin(t * 9 + p.phase)) * 0.8; // 플랩
    });
  });
  return (
    <>
      {params.map((_, i) => (
        <group key={i} ref={el => { refs.current[i] = el; }}>
          <mesh>
            <sphereGeometry args={[0.5, 6, 6]} />
            <meshStandardMaterial color="#7a6a55" flatShading />
          </mesh>
          {/* 날개 — 한 장의 플레인을 위아래로 접었다 폈다 */}
          <mesh ref={el => { wings.current[i] = el; }} rotation={[0, 0, Math.PI / 2]}>
            <planeGeometry args={[0.35, 3.2]} />
            <meshStandardMaterial color="#8a7a63" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- 헤드위그 — 흰올빼미 한 마리, 천문탑 주위 저공 선회 ---------- */
function Hedwig() {
  const group = useRef<THREE.Group>(null!);
  const wingL = useRef<THREE.Mesh>(null!);
  const wingR = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = t * 0.22 + 1.5;
    // 천문탑(-38,-30) 주위 반경 30, 무리보다 낮게 — 눈에 띄는 단독 비행
    group.current.position.set(
      -38 + Math.cos(a) * 30,
      78 + Math.sin(a * 2.3) * 5,
      -30 + Math.sin(a) * 30,
    );
    group.current.rotation.y = -a;
    const flap = Math.sin(t * 8) * 0.7;
    wingL.current.rotation.z = flap;
    wingR.current.rotation.z = -flap;
  });
  return (
    <group ref={group}>
      {/* 몸통 — 흰색 (달빛에 빛나게 살짝 발광) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.45, 0.8, 6, 10]} />
        <meshStandardMaterial color="#f2f0ea" emissive="#c8c4b8" emissiveIntensity={0.25} roughness={0.9} />
      </mesh>
      {/* 머리 + 귀깃 */}
      <mesh position={[0, 0.35, 0.75]}>
        <sphereGeometry args={[0.34, 10, 8]} />
        <meshStandardMaterial color="#f6f4ee" emissive="#c8c4b8" emissiveIntensity={0.25} roughness={0.9} />
      </mesh>
      {/* 날개 — 좌우 플랩 */}
      <mesh ref={wingL} position={[0.5, 0.1, 0]}>
        <planeGeometry args={[1.6, 0.7]} />
        <meshStandardMaterial color="#eceada" side={THREE.DoubleSide} roughness={0.95} />
      </mesh>
      <mesh ref={wingR} position={[-0.5, 0.1, 0]}>
        <planeGeometry args={[1.6, 0.7]} />
        <meshStandardMaterial color="#eceada" side={THREE.DoubleSide} roughness={0.95} />
      </mesh>
    </group>
  );
}

/* ---------- 떠다니는 랜턴 — 안뜰의 따뜻한 점광 ---------- */
function Lanterns() {
  const mesh = useRef<THREE.InstancedMesh>(null!);
  const N = 14;
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({
    x: -30 + (i % 7) * 12 + (i * 7 % 5),
    z: 40 + Math.floor(i / 7) * 18 + (i * 11 % 7),
    y: 32 + (i * 13 % 9),
    phase: i * 1.7,
  })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      dummy.position.set(
        s.x + Math.sin(t * 0.3 + s.phase) * 2.5,
        s.y + Math.sin(t * 0.6 + s.phase) * 1.8,
        s.z + Math.cos(t * 0.25 + s.phase) * 2.5,
      );
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]}>
      <sphereGeometry args={[0.45, 6, 6]} />
      <meshStandardMaterial color="#ffcf7a" emissive="#ffb84d" emissiveIntensity={2.2} />
    </instancedMesh>
  );
}

/* ---------- 굴뚝 연기 — 상승·확산·소멸 루프 ---------- */
function ChimneySmoke({ origin }: { origin: [number, number, number] }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const N = 7;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const life = ((t * 0.35 + i / N) % 1); // 0→1 루프
      m.position.set(
        origin[0] + Math.sin(t * 0.5 + i) * (1 + life * 3),
        origin[1] + life * 22,
        origin[2] + Math.cos(t * 0.4 + i) * (1 + life * 2),
      );
      const s = 0.8 + life * 3;
      m.scale.set(s, s * 0.8, s);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.22 * (1 - life);
    }
  });
  return (
    <>
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i} ref={el => { refs.current[i] = el; }} renderOrder={-1}>
          <sphereGeometry args={[1, 6, 5]} />
          <meshStandardMaterial color="#b8bccc" transparent opacity={0.2} depthWrite={false} flatShading />
        </mesh>
      ))}
    </>
  );
}

/* ---------- 기숙사 깃발 — 탑 꼭대기 4색 펄럭임 ---------- */
const FLAG_SPOTS: { pos: [number, number, number]; color: string }[] = [
  { pos: [-38, 23 + 105, -30], color: '#a4392f' }, // 천문탑 — 그리핀도르
  { pos: [34, 23 + 66, -34], color: '#2c4a7c' },   // 래번클로
  { pos: [36, 23 + 54, 16], color: '#b8860b' },    // 후플푸프
  { pos: [-40, 23 + 49, 22], color: '#2a623d' },   // 슬리데린
];

function Flags() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      // 펄럭임 — 스케일 X 수축/이완 + 살짝 젖혀짐. 버텍스 웨이브 없이도 그럴싸한 최소 구현
      m.scale.x = 0.75 + Math.abs(Math.sin(t * 3 + i * 1.3)) * 0.25;
      m.rotation.y = Math.sin(t * 2.2 + i) * 0.25;
    });
  });
  return (
    <>
      {FLAG_SPOTS.map((f, i) => (
        <group key={i} position={f.pos}>
          {/* 깃대 */}
          <mesh position={[0, 2, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 6, 5]} />
            <meshStandardMaterial color="#55504a" />
          </mesh>
          {/* 깃발 천 — 깃대 오른쪽으로 */}
          <mesh ref={el => { refs.current[i] = el; }} position={[1.9, 3.6, 0]}>
            <planeGeometry args={[3.6, 2.2]} />
            <meshStandardMaterial color={f.color} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- 구름 — 느리게 흐르는 로우폴리 덩어리 ---------- */
function Clouds() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const N = 6;
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({
    // y는 비행 상한(280) + 최대 반경(~38)보다 확실히 위 — 구름 진입 시 화면이 덮여 "급암전"으로 보이는 버그 방지
    x: -700 + i * 260 + (i * 37 % 90),
    y: 400 + (i * 23 % 70),
    z: -350 + (i * 149 % 700),
    scale: 1 + (i % 3) * 0.7,
    speed: 3 + (i % 3),
  })), []);
  useFrame((_, dt) => {
    seeds.forEach((s, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.position.x += s.speed * dt;
      if (g.position.x > 800) g.position.x = -800; // 랩어라운드
    });
  });
  return (
    <>
      {seeds.map((s, i) => (
        <group key={i} ref={el => { refs.current[i] = el; }} position={[s.x, s.y, s.z]} scale={s.scale}>
          {/* 구체 3개 겹침 — 뭉게 실루엣 */}
          {[[0, 0, 0, 16], [14, -2, 4, 11], [-13, -3, -3, 10]].map(([x, y, z, r], j) => (
            <mesh key={j} position={[x, y, z]} renderOrder={-2}>
              <sphereGeometry args={[r, 12, 9]} />
              {/* 무광원(basic) — 야간 조명에 검은 원반으로 찍히지 않게 하늘색에 가까운 안개 톤 */}
              <meshBasicMaterial color="#1c2444" transparent opacity={0.22} depthWrite={false} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

/* ---------- 별똥별 — 랜덤 간격 유성 ---------- */
function ShootingStar() {
  const mesh = useRef<THREE.Mesh>(null!);
  // 진행 상태를 ref로 — setState 없이 프레임 루프에서만 갱신
  const st = useRef({ t: -1, nextAt: 4, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  useFrame(({ clock }, rawDt) => {
    const s = st.current;
    const now = clock.elapsedTime;
    const dt = Math.min(rawDt, 0.05); // 탭 복귀 스파이크 방지 (다른 애니와 동일 규약)
    if (s.t < 0) {
      if (now >= s.nextAt) {
        // 발사: 하늘 상단에서 비스듬히
        const a = now * 7.13 % (Math.PI * 2); // 유사 랜덤 (시간 기반 — 연출용이라 충분)
        s.from.set(Math.cos(a) * 600, 320 + (now * 31 % 80), Math.sin(a) * 600);
        s.dir.set(-Math.cos(a) * 1.2, -0.45, -Math.sin(a) * 0.6).normalize();
        s.t = 0;
      } else {
        mesh.current.visible = false;
        return;
      }
    }
    s.t += dt / 0.9; // 약 0.9초 수명 — 실제 프레임 델타 기준 (주사율 무관)
    if (s.t > 1) {
      s.t = -1;
      s.nextAt = now + 6 + (now * 13 % 8); // 6~14초 뒤 다음 유성
      mesh.current.visible = false;
      return;
    }
    mesh.current.visible = true;
    mesh.current.position.copy(s.from).addScaledVector(s.dir, s.t * 340);
    mesh.current.lookAt(mesh.current.position.clone().add(s.dir));
    (mesh.current.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - s.t);
  });
  return (
    <mesh ref={mesh} visible={false}>
      {/* 진행 방향으로 길쭉한 꼬리 */}
      <boxGeometry args={[0.6, 0.6, 26]} />
      <meshBasicMaterial color="#eaf0ff" transparent opacity={0.9} />
    </mesh>
  );
}

/* ---------- 창문 촛불 깜빡임 + 호수 달빛 + 수면 물결 ---------- */
function FlickerAndGlint() {
  const glint = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // 두 재질을 다른 리듬으로 — 촛불이 흔들리는 느낌 (진폭 작게, 어지럽지 않게)
    WINDOW_MATERIALS[0].emissiveIntensity = 1.45 + Math.sin(t * 2.1) * 0.25 + Math.sin(t * 7.3) * 0.12;
    WINDOW_MATERIALS[1].emissiveIntensity = 1.3 + Math.sin(t * 1.7 + 2) * 0.25 + Math.sin(t * 6.1 + 1) * 0.12;
    // (수면은 MeshReflectorMaterial 실시간 반사로 전환 — bump 스크롤 불필요)
    if (glint.current) {
      const m = glint.current.material as THREE.MeshStandardMaterial;
      m.opacity = 0.2 + Math.sin(t * 0.9) * 0.07 + Math.sin(t * 3.7) * 0.04; // 물결에 이는 달빛
      glint.current.scale.x = 1 + Math.sin(t * 0.6) * 0.08;
    }
  });
  return (
    // 호수 위 달빛 글린트 — 달(+x 방향) 쪽으로 길게 누운 발광 타원
    <mesh ref={glint} rotation={[-Math.PI / 2, 0, 0.5]} position={[-260, 0.5, 40]} scale={[1, 1, 1]} renderOrder={1}>
      <planeGeometry args={[130, 26]} />
      {/* alphaMap 원형 마스크 — 하드 엣지 없는 달빛 웅덩이 */}
      <meshStandardMaterial color="#dfe8ff" emissive="#c8d8ff" emissiveIntensity={0.9} transparent opacity={0.22} depthWrite={false} alphaMap={SOFT_ALPHA_TEX} />
    </mesh>
  );
}

/* ---------- 호그와트 급행열차 — 맵 외곽 원형 선로를 도는 붉은 증기기관차 ---------- */
function HogwartsExpress() {
  const TRACK_R = 870;
  const CAR_GAP = 0.016; // 라디안 — 차량 간격 (~14유닛)
  const cars = useRef<(THREE.Group | null)[]>([]);
  const N_CARS = 4; // 기관차 + 객차 3

  useFrame(({ clock }) => {
    const a = clock.elapsedTime * 0.012; // 한 바퀴 ~9분 — 지평선을 천천히 기어가는 실루엣
    for (let i = 0; i < N_CARS; i++) {
      const g = cars.current[i];
      if (!g) continue;
      const ai = a - i * CAR_GAP;
      g.position.set(Math.cos(ai) * TRACK_R, 0.4, Math.sin(ai) * TRACK_R);
      // 진행 접선 방향: (-sin, cos) → yaw = -ai
      g.rotation.y = -ai;
    }
  });

  return (
    <>
      {/* 기관차 */}
      <group ref={el => { cars.current[0] = el; }}>
        <mesh position={[0, 2, 1]}>
          <boxGeometry args={[3.6, 3.4, 8]} />
          <meshStandardMaterial color="#7a1f1a" roughness={0.6} />
        </mesh>
        {/* 보일러 */}
        <mesh position={[0, 2.6, 5.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.5, 1.5, 5, 10]} />
          <meshStandardMaterial color="#611713" roughness={0.6} />
        </mesh>
        {/* 굴뚝 + 전조등 */}
        <mesh position={[0, 4.6, 7]}>
          <cylinderGeometry args={[0.5, 0.7, 1.8, 8]} />
          <meshStandardMaterial color="#1a1512" />
        </mesh>
        <mesh position={[0, 2.6, 8.1]}>
          <sphereGeometry args={[0.45, 8, 8]} />
          <meshStandardMaterial color="#ffe9b0" emissive="#ffd27a" emissiveIntensity={2.5} />
        </mesh>
      </group>
      {/* 객차 — 불 켜진 창 스트립 */}
      {[1, 2, 3].map(i => (
        <group key={i} ref={el => { cars.current[i] = el; }}>
          <mesh position={[0, 2, 0]}>
            <boxGeometry args={[3.2, 3.2, 9]} />
            <meshStandardMaterial color="#7a1f1a" roughness={0.6} />
          </mesh>
          <mesh material={WINDOW_MATERIALS[i % 2]} position={[1.65, 2.4, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[7.5, 0.9]} />
          </mesh>
          <mesh material={WINDOW_MATERIALS[(i + 1) % 2]} position={[-1.65, 2.4, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[7.5, 0.9]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- 후려치는 버드나무 — 가지가 사납게 휘둘리는 고목 ---------- */
function WhompingWillow() {
  const branches = useRef<(THREE.Group | null)[]>([]);
  const N = 7;
  const params = useMemo(() => Array.from({ length: N }, (_, i) => ({
    baseYaw: (i / N) * Math.PI * 2,
    baseTilt: 0.7 + (i % 3) * 0.25,
    speed: 1.6 + (i % 4) * 0.7,
    phase: i * 2.3,
    len: 8 + (i % 3) * 3,
  })), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    params.forEach((p, i) => {
      const g = branches.current[i];
      if (!g) return;
      // 사나운 휘두름 — 큰 진폭 + 빠른 스냅 (일반 나무의 산들거림과 구분)
      g.rotation.z = p.baseTilt + Math.sin(t * p.speed + p.phase) * 0.45 + Math.sin(t * p.speed * 2.7 + p.phase) * 0.12;
      g.rotation.y = p.baseYaw + Math.sin(t * p.speed * 0.6 + p.phase) * 0.3;
    });
  });

  return (
    <group position={[-150, 0, -200]}>
      {/* 몸통 */}
      <mesh position={[0, 5, 0]}>
        <cylinderGeometry args={[2, 3.6, 10, 9]} />
        <meshStandardMaterial color="#4a3d2c" roughness={1} />
      </mesh>
      {/* 가지 — 줄기 꼭대기에서 방사 + 프레임마다 휘둘림 */}
      {params.map((p, i) => (
        <group key={i} ref={el => { branches.current[i] = el; }} position={[0, 9.5, 0]}>
          <mesh position={[p.len / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.35, 0.8, p.len, 6]} />
            <meshStandardMaterial color="#55462f" roughness={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------- 달 헤일로 — 달 주위 부드러운 광륜 (가산 블렌딩 스프라이트) ---------- */
function MoonHalo() {
  return (
    <sprite position={[500, 380, -700]} scale={[260, 260, 1]} renderOrder={-5}>
      <spriteMaterial
        map={SOFT_ALPHA_TEX}
        color="#cdd8ff"
        blending={THREE.AdditiveBlending}
        transparent
        opacity={0.32}
        depthWrite={false}
        fog={false}
      />
    </sprite>
  );
}

/** 전체 묶음 — 백드롭/비행 캔버스 공용 */
export default function CastleAmbience() {
  return (
    <group>
      <MoonHalo />
      <HogwartsExpress />
      <WhompingWillow />
      <Ghost center={[-38, 0, -30]} radius={22} height={70} speed={0.25} phase={0} />
      <Ghost center={[12, 0, -18]} radius={30} height={45} speed={0.18} phase={3} />
      <Owls />
      <Hedwig />
      <Lanterns />
      <ChimneySmoke origin={[-20, 45, 10]} />
      <Flags />
      <Clouds />
      <ShootingStar />
      <FlickerAndGlint />
    </group>
  );
}
