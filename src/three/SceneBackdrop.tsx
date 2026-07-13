// ============================================================
// 전역 3D 배경 — 2D UI 씬들 뒤에 항상 호그와트가 산다.
// 씬이 바뀌면 카메라가 해당 장소로 부드럽게 이동(시네마틱 컷 없이 lerp).
// 결투 씬에서는 성 앞뜰의 결투 무대가 보이고, 주문 볼트가 날아다닌다.
// flight 씬은 자체 캔버스를 쓰므로 이 컴포넌트는 마운트되지 않는다.
// ============================================================
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import NightSky from './NightSky';
import { EffectComposer, Bloom, N8AO, SMAA, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import HogwartsCastle from './HogwartsCastle';
import CastleAmbience from './Ambience';
import type { SceneKey } from '../types';

interface Pose { pos: [number, number, number]; look: [number, number, number]; orbit?: boolean }

// 씬별 카메라 포즈 — "그 장면이 벌어지는 장소"를 비추도록
const POSES: Record<string, Pose> = {
  title:    { pos: [155, 52, 155], look: [0, 68, 0], orbit: true }, // 성을 올려다보는 근접 궤도 — 실루엣이 하늘에 걸리는 "포스터 샷"
  creation: { pos: [190, 70, 300], look: [0, 45, 0] },
  sorting:  { pos: [70, 50, 170], look: [-8, 40, 14] },              // 대강당 (배정식)
  hub:      { pos: [-240, 130, 330], look: [0, 45, 0] },             // 호수 너머 전경
  class:    { pos: [75, 45, 110], look: [12, 45, -18] },             // 중앙 성채 (교실)
  weekend:  { pos: [-190, 45, 210], look: [-60, 25, 60] },           // 호숫가 산책 시점
  event:    { pos: [130, 85, 230], look: [0, 55, 0] },
  duel:     { pos: [-10, 34, 96], look: [-10, 27, 48] },             // 앞뜰 결투 무대
  exam:     { pos: [-60, 90, 150], look: [-8, 30, 14] },             // 대강당 상공 (시험)
  ending:   { pos: [320, 220, 320], look: [0, 60, 0], orbit: true },
};

/** 카메라 리그 — 포즈 간 지수 감쇠 lerp + 궤도 모드 */
function CameraRig({ scene }: { scene: SceneKey }) {
  const camera = useThree(s => s.camera);
  const look = useRef(new THREE.Vector3(0, 50, 0));
  const desired = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const pose = POSES[scene] ?? POSES.hub;
    if (pose.orbit) {
      // 타이틀/엔딩: 성 주위를 아주 천천히 돈다
      const a = state.clock.elapsedTime * 0.05;
      const r = Math.hypot(pose.pos[0], pose.pos[2]);
      desired.set(Math.cos(a) * r, pose.pos[1], Math.sin(a) * r);
    } else {
      desired.set(...pose.pos);
    }
    desiredLook.set(...pose.look);
    // 미세 부유감 — 정적 포즈가 사진처럼 굳지 않게. 궤도 모드는 이미 움직이므로 Y만 살짝
    const bobT = state.clock.elapsedTime;
    desired.y += Math.sin(bobT * 0.4) * 2.2;
    if (!pose.orbit) desired.x += Math.sin(bobT * 0.27) * 1.5;
    camera.position.lerp(desired, 1 - Math.exp(-1.8 * dt));
    look.current.lerp(desiredLook, 1 - Math.exp(-1.8 * dt));
    camera.lookAt(look.current);
  });
  return null;
}

/** 결투 무대 — 앞뜰 원형 단상 + 마법사 2인 + 주문 볼트 FX
 *  DuelScene이 window에 쏘는 'duel-cast' CustomEvent({side})를 받아 볼트를 날린다. */
function DuelStage() {
  const STAGE: [number, number, number] = [-10, 23.5, 48];
  const P_OFF = 6; // 무대 중심에서 마법사까지 거리
  const bolt = useRef<{ t: number; side: 'player' | 'foe' }>({ t: -1, side: 'player' });
  const boltMesh = useRef<THREE.Mesh>(null!);

  useEffect(() => {
    const h = (e: Event) => {
      bolt.current = { t: 0, side: (e as CustomEvent).detail?.side === 'foe' ? 'foe' : 'player' };
    };
    window.addEventListener('duel-cast', h);
    return () => window.removeEventListener('duel-cast', h);
  }, []);

  useFrame((_, dt) => {
    const b = bolt.current;
    if (b.t < 0) { boltMesh.current.visible = false; return; }
    b.t += dt * 3.2;
    if (b.t > 1) { b.t = -1; boltMesh.current.visible = false; return; }
    // 시전자 → 상대에게 직선 비행 (side에 따라 방향 반전)
    const from = b.side === 'player' ? -P_OFF : P_OFF;
    const x = STAGE[0] + THREE.MathUtils.lerp(from, -from, b.t);
    boltMesh.current.visible = true;
    boltMesh.current.position.set(x, STAGE[1] + 2.2, STAGE[2]);
    (boltMesh.current.material as THREE.MeshStandardMaterial).color.set(b.side === 'player' ? '#ffd700' : '#7ddf7d');
  });

  const wizard = (x: number, robe: string) => (
    <group position={[STAGE[0] + x, STAGE[1] + 0.5, STAGE[2]]}>
      <mesh position={[0, 1.1, 0]}>
        <coneGeometry args={[0.8, 2.2, 7]} />
        <meshStandardMaterial color={robe} flatShading />
      </mesh>
      <mesh position={[0, 2.5, 0]}>
        <sphereGeometry args={[0.42, 8, 8]} />
        <meshStandardMaterial color="#e8c9a0" flatShading />
      </mesh>
    </group>
  );

  return (
    <group>
      {/* 단상 */}
      <mesh position={STAGE}>
        <cylinderGeometry args={[8, 9, 1, 12]} />
        <meshStandardMaterial color="#6a6580" flatShading />
      </mesh>
      {wizard(-P_OFF, '#1e1a2e')}
      {wizard(P_OFF, '#2a3a2e')}
      {/* 주문 볼트 (평소엔 숨김) */}
      <mesh ref={boltMesh} visible={false}>
        <sphereGeometry args={[0.5, 8, 8]} />
        <meshStandardMaterial color="#ffd700" emissive="#ffd700" emissiveIntensity={2} />
      </mesh>
      {/* 무대 조명 */}
      <pointLight position={[STAGE[0], STAGE[1] + 12, STAGE[2]]} intensity={800} distance={60} color="#ffe9b0" />
    </group>
  );
}

/** 대기(조명·안개) — 엔딩 씬에서 밤 → 새벽으로 서서히 전환. "1년이 끝나고 해가 뜬다" */
function Atmosphere({ dawn }: { dawn: boolean }) {
  const ambient = useRef<THREE.AmbientLight>(null!);
  const dir = useRef<THREE.DirectionalLight>(null!);
  const moonMat = useRef<THREE.MeshStandardMaterial>(null!);
  const three = useThree();

  // 목표 팔레트 (밤 / 새벽)
  const target = dawn
    ? { fog: new THREE.Color('#3a2e46'), amb: new THREE.Color('#e8b48a'), dir: new THREE.Color('#ffb070'), dirInt: 3.0, moon: new THREE.Color('#ffcf90'), moonEmis: 2.2 }
    : { fog: new THREE.Color('#0d0f1e'), amb: new THREE.Color('#9aa8d0'), dir: new THREE.Color('#c0cdf0'), dirInt: 2.8, moon: new THREE.Color('#d8d0b8'), moonEmis: 1.3 };

  useFrame((_, rawDt) => {
    const k = 1 - Math.exp(-1.2 * Math.min(rawDt, 0.05));
    const fog = three.scene.fog as THREE.Fog | null;
    if (fog) fog.color.lerp(target.fog, k);
    ambient.current.color.lerp(target.amb, k);
    dir.current.color.lerp(target.dir, k);
    dir.current.intensity = THREE.MathUtils.lerp(dir.current.intensity, target.dirInt, k);
    moonMat.current.emissive.lerp(target.moon, k);
    moonMat.current.emissiveIntensity = THREE.MathUtils.lerp(moonMat.current.emissiveIntensity, target.moonEmis, k);
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={1.05} color="#9aa8d0" />
      <hemisphereLight args={['#5a6a9a', '#1a2418', 0.8]} />
      {/* 새벽엔 해가 낮은 동쪽에서 — 위치는 고정하고 색·강도만 전환 (lerp 단순화)
          달빛이 유일한 그림자 광원 — 성 일대(±320)만 섀도맵에 담는다 */}
      <directionalLight
        ref={dir}
        position={[400, 500, -300]}
        intensity={2.2}
        color="#c0cdf0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-near={200}
        shadow-camera-far={1600}
        shadow-camera-left={-320}
        shadow-camera-right={320}
        shadow-camera-top={320}
        shadow-camera-bottom={-320}
      />
      <pointLight position={[0, 70, 0]} intensity={2200} distance={400} color="#ffd27a" />
      {/* 달 — 새벽엔 떠오르는 해 역할로 색이 바뀐다 */}
      <mesh position={[500, 380, -700]}>
        <sphereGeometry args={[45, 16, 16]} />
        <meshStandardMaterial ref={moonMat} color="#f0ead6" emissive="#d8d0b8" emissiveIntensity={1.3} />
      </mesh>
    </>
  );
}

export default function SceneBackdrop({ scene }: { scene: SceneKey }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 0 }}>
      <Canvas dpr={[1, 1.5]} shadows="soft" gl={{ toneMappingExposure: 1.45 }} camera={{ fov: 60, far: 2600, position: [220, 68, 220] }}>
        <fog attach="fog" args={['#0d0f1e', 300, 1500]} />
        {/* 실사 밤하늘 HDRI (CC0) — 배경 + IBL 환경광. 은하수/별이 사진 그대로 */}
        <NightSky />
        <Atmosphere dawn={scene === 'ending'} />
        <Stars radius={1200} depth={80} count={2500} factor={6} fade />
        <HogwartsCastle showLabels={false} />
        <CastleAmbience />
        {scene === 'duel' && <DuelStage />}
        <CameraRig scene={scene} />
        {/* 블룸 — 발광체(창문/랜턴/달/볼트)만 은은하게 번지게. threshold로 일반 표면 제외 */}
        {/* multisampling=0 필수 — N8AO의 depth 사용과 MSAA blit이 충돌 (GL_INVALID_OPERATION 스팸). AA는 SMAA가 담당 */}
        <EffectComposer multisampling={0}>
          {/* SSAO — 석재 틈·처마 밑 접촉음영. 야간이라 과하지 않게 */}
          <N8AO aoRadius={6} intensity={3.5} distanceFalloff={3} />
          <Bloom luminanceThreshold={0.8} intensity={0.95} mipmapBlur />
          <Vignette offset={0.25} darkness={0.55} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
