// ============================================================
// 대강당 인테리어 — 걸어서 구경하는 실내. 전부 절차 생성(에셋 0).
// 구성: 돌벽/기둥, 기숙사 테이블 4 + 러너, 단상 교수 테이블,
//       떠다니는 촛불(인스턴싱+블룸), 마법 천장(별하늘), 스테인드글라스,
//       벽난로 2(불빛 일렁임), 입구 토치.
// 충돌: HALL_BOUNDS + TABLE_COLLIDERS(AABB) — WalkController가 사용.
// ============================================================
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ---- 충돌 데이터 (도보 컨트롤러 공유) ----
export const HALL_BOUNDS = { minX: -20, maxX: 20, minZ: -34, maxZ: 36 };

export interface AabbCollider { minX: number; maxX: number; minZ: number; maxZ: number }
/** 테이블/단상 — 밀어내기용 AABB (여유 0.6 포함) */
export const TABLE_COLLIDERS: AabbCollider[] = [
  // 기숙사 테이블 4열 (x 중심 -15/-5/5/15, 폭 2.4 + 벤치 → 반폭 2.6)
  ...[-15, -5, 5, 15].map(x => ({ minX: x - 2.6, maxX: x + 2.6, minZ: -24, maxZ: 26 })),
  // 단상 (교수 테이블)
  { minX: -11, maxX: 11, minZ: -33, maxZ: -26 },
];

/** AABB 밀어내기 — 가장 얕은 축으로 탈출. 반환: 충돌 여부.
 *  2패스: 테이블 밀어내기가 벽/이웃 콜라이더로 재삽입하는 코너 케이스를 한 번 더 정리 (떨림 방지) */
export function resolveHallCollision(pos: THREE.Vector3): boolean {
  let hit = false;
  const m = 1.0;
  for (let pass = 0; pass < 2; pass++) {
    // 벽 클램프
    const nx = THREE.MathUtils.clamp(pos.x, HALL_BOUNDS.minX + m, HALL_BOUNDS.maxX - m);
    const nz = THREE.MathUtils.clamp(pos.z, HALL_BOUNDS.minZ + m, HALL_BOUNDS.maxZ - m);
    if (nx !== pos.x || nz !== pos.z) hit = true;
    pos.x = nx; pos.z = nz;
    // 테이블 AABB
    let moved = false;
    for (const c of TABLE_COLLIDERS) {
      if (pos.x > c.minX && pos.x < c.maxX && pos.z > c.minZ && pos.z < c.maxZ) {
        const dxL = pos.x - c.minX, dxR = c.maxX - pos.x;
        const dzL = pos.z - c.minZ, dzR = c.maxZ - pos.z;
        const min = Math.min(dxL, dxR, dzL, dzR);
        if (min === dxL) pos.x = c.minX; else if (min === dxR) pos.x = c.maxX;
        else if (min === dzL) pos.z = c.minZ; else pos.z = c.maxZ;
        hit = true; moved = true;
      }
    }
    if (!moved) break; // 재삽입 없으면 종료
  }
  return hit;
}

const STONE = '#57536a';
const STONE_DARK = '#454152';
const WOOD = '#5a4630';
const HOUSE_RUNNERS = ['#a4392f', '#b8860b', '#2c4a7c', '#2a623d']; // 그리핀도르/후플푸프/래번클로/슬리데린
const HOUSE_ICONS = ['🦁', '🦡', '🦅', '🐍'];

/* ---------- 기숙사 배너 텍스처 — 색 바탕 + 문장 + 테두리 (캔버스 1회 생성) ---------- */
const bannerCache = new Map<number, THREE.CanvasTexture>();
function bannerTexture(houseIdx: number): THREE.CanvasTexture {
  let t = bannerCache.get(houseIdx);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = HOUSE_RUNNERS[houseIdx];
  ctx.fillRect(0, 0, 128, 256);
  // 세로 명암 — 천 주름
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = (x / 16) % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 0, 16, 256);
  }
  // 금테
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, 116, 244);
  // 문장 (이모지 — 시스템 폰트, 로딩 없음)
  ctx.font = '64px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(HOUSE_ICONS[houseIdx], 64, 110);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.dispose = () => {};
  bannerCache.set(houseIdx, t);
  return t;
}

/* ---------- 천장 기숙사 배너 4 — 테이블 위 공중에서 흔들림 ---------- */
function HouseBanners() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.rotation.x = Math.sin(t * 0.8 + i * 1.7) * 0.06;
      m.rotation.z = Math.sin(t * 0.6 + i * 2.3) * 0.04;
    });
  });
  return (
    <>
      {[-15, -5, 5, 15].map((x, i) => (
        <group key={x} position={[x, 14, -14]}>
          <mesh position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 3.4, 6]} />
            <meshStandardMaterial color="#55504a" />
          </mesh>
          <mesh ref={el => { refs.current[i] = el; }} position={[0, 0, 0]}>
            <planeGeometry args={[3.2, 6, 1, 4]} />
            <meshStandardMaterial map={bannerTexture(i)} side={THREE.DoubleSide} roughness={1} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- 움직이는 초상화 — 액자 + 인물 실루엣이 좌우로 서성임 ---------- */
const portraitCache = new Map<number, { tex: THREE.CanvasTexture; draw: (t: number) => void }>();
function portraitPainting(seed: number) {
  let entry = portraitCache.get(seed);
  if (entry) return entry;
  const c = document.createElement('canvas');
  c.width = 96; c.height = 128;
  const ctx = c.getContext('2d')!;
  const bg = ['#2c2418', '#1e2a30', '#33202a', '#22301e'][seed % 4];
  const robe = ['#4a3a5a', '#5a3a30', '#2f4a58', '#4f4630'][seed % 4];
  const draw = (t: number) => {
    // 배경
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 96, 128);
    // 은은한 배경 창
    ctx.fillStyle = 'rgba(255,220,150,0.12)';
    ctx.fillRect(60, 14, 22, 34);
    // 인물 — x가 시간에 따라 왔다갔다 (액자 안을 "서성인다")
    const px = 48 + Math.sin(t * 0.5 + seed * 2.1) * 20;
    const bob = Math.sin(t * 2.2 + seed) * 1.5;
    ctx.fillStyle = robe;
    ctx.beginPath(); // 로브
    ctx.moveTo(px - 14, 128);
    ctx.quadraticCurveTo(px - 10, 70 + bob, px, 64 + bob);
    ctx.quadraticCurveTo(px + 10, 70 + bob, px + 14, 128);
    ctx.fill();
    ctx.fillStyle = '#d8b890';
    ctx.beginPath(); // 머리
    ctx.arc(px, 54 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = robe;
    ctx.beginPath(); // 모자
    ctx.moveTo(px - 12, 50 + bob);
    ctx.lineTo(px + 12, 50 + bob);
    ctx.lineTo(px + 2, 30 + bob);
    ctx.fill();
  };
  draw(0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.dispose = () => {};
  entry = { tex, draw };
  portraitCache.set(seed, entry);
  return entry;
}

function MovingPortraits() {
  const items = useMemo(() => [-26, -10, 6, 22].flatMap((z, i) => ([
    { z, side: -1 as const, seed: i },
    { z: z + 8, side: 1 as const, seed: i + 4 },
  ])), []);
  const accum = useRef(0);
  useFrame(({ clock }, dt) => {
    // 8fps로만 다시 그림 — 캔버스 8장 매 프레임 갱신은 낭비
    accum.current += dt;
    if (accum.current < 0.125) return;
    accum.current = 0;
    const t = clock.elapsedTime;
    items.forEach(it => {
      const p = portraitPainting(it.seed);
      p.draw(t);
      p.tex.needsUpdate = true;
    });
  });
  return (
    <>
      {items.map((it, i) => (
        <group key={i} position={[it.side * 21.2, 7.5, it.z]} rotation={[0, it.side * -Math.PI / 2, 0]}>
          {/* 금박 액자 */}
          <mesh>
            <boxGeometry args={[3.4, 4.4, 0.18]} />
            <meshStandardMaterial color="#8a6a30" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.1]}>
            <planeGeometry args={[2.9, 3.9]} />
            <meshStandardMaterial map={portraitPainting(it.seed).tex} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/* ---------- 떠다니는 촛불 — 인스턴싱 2벌(초 몸통 + 불꽃) ---------- */
function FloatingCandles() {
  const N = 40;
  const bodies = useRef<THREE.InstancedMesh>(null!);
  const flames = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  // 결정적 배치 — 테이블 위 공중에 흩뿌림
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({
    x: -17 + (i * 7.3 % 34),
    z: -26 + (i * 11.7 % 56),
    y: 8 + (i * 3.1 % 6),
    phase: i * 0.9,
  })), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      const y = s.y + Math.sin(t * 0.7 + s.phase) * 0.5;
      dummy.position.set(s.x, y, s.z);
      dummy.updateMatrix();
      bodies.current.setMatrixAt(i, dummy.matrix);
      dummy.position.set(s.x, y + 0.55, s.z);
      // 불꽃 크기 일렁임
      const f = 0.8 + Math.sin(t * 9 + s.phase * 3) * 0.2;
      dummy.scale.set(f, f, f);
      dummy.updateMatrix();
      flames.current.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(1, 1, 1);
    });
    bodies.current.instanceMatrix.needsUpdate = true;
    flames.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={bodies} args={[undefined, undefined, N]}>
        <cylinderGeometry args={[0.09, 0.11, 0.9, 6]} />
        <meshStandardMaterial color="#e8e0c8" />
      </instancedMesh>
      <instancedMesh ref={flames} args={[undefined, undefined, N]}>
        <sphereGeometry args={[0.13, 6, 6]} />
        {/* emissiveIntensity > 블룸 임계 → 촛불이 빛무리를 만든다 */}
        <meshStandardMaterial color="#ffd27a" emissive="#ffb84d" emissiveIntensity={2.5} />
      </instancedMesh>
    </group>
  );
}

/* ---------- 벽난로 — 일렁이는 불빛 ---------- */
function Fireplace({ position, side }: { position: [number, number, number]; side: 1 | -1 }) {
  const light = useRef<THREE.PointLight>(null!);
  const glow = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const flicker = 1 + Math.sin(t * 7.3) * 0.25 + Math.sin(t * 13.1) * 0.15;
    light.current.intensity = 260 * flicker;
    glow.current.emissiveIntensity = 1.6 * flicker;
  });
  return (
    <group position={position} rotation={[0, side * Math.PI / 2, 0]}>
      {/* 화구 프레임 */}
      <mesh position={[0, 1.6, -0.3]}>
        <boxGeometry args={[4.4, 3.2, 0.8]} />
        <meshStandardMaterial color={STONE_DARK} flatShading />
      </mesh>
      {/* 불 — 발광면 */}
      <mesh position={[0, 1.2, 0.15]}>
        <planeGeometry args={[3.2, 1.8]} />
        <meshStandardMaterial ref={glow} color="#ff9040" emissive="#ff7020" emissiveIntensity={1.6} />
      </mesh>
      <pointLight ref={light} position={[0, 2, 1.5]} color="#ffa050" intensity={260} distance={26} />
    </group>
  );
}

/* ---------- 스테인드글라스 창 — 3색 발광 유리 ---------- */
function StainedWindow({ position, side, colors }: { position: [number, number, number]; side: 1 | -1; colors: [string, string, string] }) {
  return (
    <group position={position} rotation={[0, side * Math.PI / 2, 0]}>
      {colors.map((c, i) => (
        <mesh key={i} position={[(i - 1) * 1.15, 0, 0]}>
          <planeGeometry args={[1, 7]} />
          <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.1} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* 아치 상단 */}
      <mesh position={[0, 4.1, 0]}>
        <circleGeometry args={[1.7, 12, 0, Math.PI]} />
        <meshStandardMaterial color={colors[1]} emissive={colors[1]} emissiveIntensity={1.1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* ---------- 실내 유령 — 테이블 사이를 유영 ---------- */
function HallGhost({ phase, radius }: { phase: number; radius: number }) {
  const group = useRef<THREE.Group>(null!);
  const mat = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.16 + phase;
    group.current.position.set(Math.cos(t) * radius, 3.2 + Math.sin(t * 1.9) * 1.2, Math.sin(t) * (radius + 8));
    group.current.rotation.y = -t + Math.PI / 2;
    mat.current.opacity = 0.26 + Math.sin(t * 2.5) * 0.08;
  });
  return (
    <group ref={group}>
      <mesh renderOrder={0}>
        <coneGeometry args={[0.7, 2.2, 7]} />
        <meshStandardMaterial ref={mat} color="#dfeaff" transparent opacity={0.3} emissive="#aac4ff" emissiveIntensity={0.6} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.4, 0]} renderOrder={0}>
        <sphereGeometry args={[0.38, 8, 8]} />
        <meshStandardMaterial color="#eaf2ff" transparent opacity={0.32} emissive="#aac4ff" emissiveIntensity={0.6} depthWrite={false} />
      </mesh>
    </group>
  );
}

export default function GreatHall() {
  return (
    <group>
      {/* 바닥 — 돌판 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[44, 76]} />
        <meshStandardMaterial color="#3e3a4e" />
      </mesh>
      {/* 중앙 통로 카펫 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 4]}>
        <planeGeometry args={[3.6, 64]} />
        <meshStandardMaterial color="#5a2e2a" />
      </mesh>

      {/* 벽 4면 — 천장은 없다 (마법 천장 = 밤하늘) */}
      <mesh position={[0, 13, -38]}>
        <boxGeometry args={[44, 26, 1]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position={[0, 13, 38]}>
        <boxGeometry args={[44, 26, 1]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position={[-22, 13, 0]}>
        <boxGeometry args={[1, 26, 76]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>
      <mesh position={[22, 13, 0]}>
        <boxGeometry args={[1, 26, 76]} />
        <meshStandardMaterial color={STONE} flatShading />
      </mesh>

      {/* 기둥 — 양측 벽을 따라 */}
      {[-28, -14, 0, 14, 28].flatMap(z => [-21, 21].map(x => (
        <mesh key={`${x}-${z}`} position={[x, 11, z]}>
          <cylinderGeometry args={[1.1, 1.3, 22, 8]} />
          <meshStandardMaterial color={STONE_DARK} flatShading />
        </mesh>
      )))}

      {/* 기숙사 테이블 4 + 러너 + 벤치 */}
      {[-15, -5, 5, 15].map((x, i) => (
        <group key={x} position={[x, 0, 1]}>
          <mesh position={[0, 0.95, 0]}>
            <boxGeometry args={[2.4, 0.18, 50]} />
            <meshStandardMaterial color={WOOD} />
          </mesh>
          {/* 다리 대신 지지대 2 */}
          {[-20, 0, 20].map(z => (
            <mesh key={z} position={[0, 0.45, z]}>
              <boxGeometry args={[2, 0.9, 0.4]} />
              <meshStandardMaterial color="#4a3826" />
            </mesh>
          ))}
          {/* 기숙사 색 러너 */}
          <mesh position={[0, 1.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.1, 50]} />
            <meshStandardMaterial color={HOUSE_RUNNERS[i]} />
          </mesh>
          {/* 벤치 양측 */}
          {[-1.9, 1.9].map(bx => (
            <mesh key={bx} position={[bx, 0.5, 0]}>
              <boxGeometry args={[0.5, 0.08, 48]} />
              <meshStandardMaterial color={WOOD} />
            </mesh>
          ))}
          {/* 접시/잔 — 러너 위 점점이 (인스턴싱 대신 소수 박스) */}
          {[-16, -8, 0, 8, 16].map(z => (
            <mesh key={z} position={[0.7, 1.1, z]}>
              <cylinderGeometry args={[0.22, 0.22, 0.06, 8]} />
              <meshStandardMaterial color="#c9b98a" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 단상 + 교수 테이블 + 의자 */}
      <group position={[0, 0, -29]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[21, 1, 7]} />
          <meshStandardMaterial color={STONE_DARK} flatShading />
        </mesh>
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[16, 0.2, 2.4]} />
          <meshStandardMaterial color={WOOD} />
        </mesh>
        <mesh position={[0, 1.66, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[16, 1.2]} />
          <meshStandardMaterial color="#d4a017" />
        </mesh>
        {/* 교장 의자 (가운데, 높은 등받이) */}
        {[-5, 0, 5].map((x, i) => (
          <mesh key={x} position={[x, i === 1 ? 2.4 : 2.1, -1.6]}>
            <boxGeometry args={[1.1, i === 1 ? 2.6 : 2, 0.25]} />
            <meshStandardMaterial color={i === 1 ? '#6a5320' : WOOD} />
          </mesh>
        ))}
      </group>

      {/* 스테인드글라스 — 양측 벽 상부 */}
      {[-24, -8, 8, 24].map((z, i) => (
        <StainedWindow key={`L${z}`} position={[-21.4, 14, z]} side={1}
          colors={[HOUSE_RUNNERS[i % 4], '#cfd8ff', HOUSE_RUNNERS[(i + 2) % 4]] as [string, string, string]} />
      ))}
      {[-24, -8, 8, 24].map((z, i) => (
        <StainedWindow key={`R${z}`} position={[21.4, 14, z]} side={-1}
          colors={[HOUSE_RUNNERS[(i + 1) % 4], '#ffe9c8', HOUSE_RUNNERS[(i + 3) % 4]] as [string, string, string]} />
      ))}

      {/* 벽난로 — 양측 */}
      <Fireplace position={[-21.3, 0, -18]} side={1} />
      <Fireplace position={[21.3, 0, 14]} side={-1} />

      {/* 입구 문(뒷벽) + 토치 */}
      <mesh position={[0, 4.5, 37.4]}>
        <boxGeometry args={[6, 9, 0.4]} />
        <meshStandardMaterial color="#3a2c1c" />
      </mesh>
      {[-4.2, 4.2].map(x => (
        <group key={x} position={[x, 5, 36.8]}>
          <mesh>
            <coneGeometry args={[0.22, 0.9, 6]} />
            <meshStandardMaterial color="#5a4630" />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <sphereGeometry args={[0.24, 6, 6]} />
            <meshStandardMaterial color="#ffb84d" emissive="#ff9030" emissiveIntensity={2.4} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 6, 34]} color="#ffa050" intensity={140} distance={18} />

      {/* 촛불/유령/기숙사 배너/움직이는 초상화 */}
      <FloatingCandles />
      <HallGhost phase={0} radius={10} />
      <HallGhost phase={3.5} radius={16} />
      <HouseBanners />
      <MovingPortraits />

      {/* 실내 기본 조명 — 따뜻한 앰비언트 + 천장에서 내려오는 은은한 달빛 */}
      <ambientLight intensity={0.55} color="#c8b89a" />
      <directionalLight position={[10, 60, 10]} intensity={0.7} color="#9aa8d0" />
      <pointLight position={[0, 16, 0]} color="#ffd27a" intensity={900} distance={70} />
    </group>
  );
}
