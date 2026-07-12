// ============================================================
// 성 내부 탐방 — 대강당 1인칭 도보. 시간·체력 소모 없는 구경 모드.
// 조작: 화면 클릭 → 포인터락 마우스 룩, WASD 이동, Shift 질주,
//       터치는 조이스틱(전후/좌우). Esc 두 번(락 해제 → 퇴장) 또는 버튼.
// ============================================================
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import GreatHall, { resolveHallCollision } from '../three/GreatHall';
import { flightInput, resetFlightInput } from '../utils/flightInput';
import { TouchJoystick, SHOW_TOUCH } from '../components/TouchControls';

const EYE_HEIGHT = 1.7;
const WALK_SPEED = 7;
const SPRINT_SPEED = 13;
const MAX_PITCH = 1.15;

/** 1인칭 도보 컨트롤러 — 렌더 없음, 카메라만 조종 */
function Walker() {
  const camera = useThree(s => s.camera);
  const gl = useThree(s => s.gl);
  const keys = useRef<Set<string>>(new Set());
  const pos = useRef(new THREE.Vector3(0, EYE_HEIGHT, 30)); // 입구 근처에서 시작
  const yaw = useRef(Math.PI);   // 단상(-z)을 바라보고 시작
  const pitch = useRef(0);
  const dir = useMemo(() => new THREE.Vector3(), []);

  // 키보드
  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current.add(e.code);
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  // 포인터락 마우스 룩 (비행과 동일 패턴)
  useEffect(() => {
    const canvas = gl.domElement;
    const requestLock = () => { if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); };
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      flightInput.yawDelta -= e.movementX * 0.0024;
      flightInput.pitchDelta -= e.movementY * 0.002;
    };
    const onLockChange = () => { flightInput.pointerLocked = document.pointerLockElement === canvas; };
    canvas.addEventListener('click', requestLock);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      canvas.removeEventListener('click', requestLock);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('pointerlockchange', onLockChange);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      resetFlightInput();
    };
  }, [gl]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const k = keys.current;

    // 시선
    yaw.current += flightInput.yawDelta;
    pitch.current = THREE.MathUtils.clamp(pitch.current + flightInput.pitchDelta, -MAX_PITCH, MAX_PITCH);
    flightInput.yawDelta = 0;
    flightInput.pitchDelta = 0;

    // 이동 입력: 키보드 + 조이스틱(lift=전후, turn=좌우)
    const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
      + THREE.MathUtils.clamp(flightInput.lift, -1, 1);
    const s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
      - THREE.MathUtils.clamp(flightInput.turn, -1, 1); // 조이스틱 오른쪽 드래그(turn 음수) = 우측 이동
    const sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    const speed = (sprint ? SPRINT_SPEED : WALK_SPEED) * dt;

    const sin = Math.sin(yaw.current), cos = Math.cos(yaw.current);
    // 전방 (sin, cos)의 우측 벡터는 (-cos, sin) — 부호 뒤집으면 A/D가 반전된다
    pos.current.x += (sin * f - cos * s) * speed;
    pos.current.z += (cos * f + sin * s) * speed;
    resolveHallCollision(pos.current);

    // 걷기 흔들림 — 이동 중에만 아주 살짝 (three clock 규약 준수)
    const moving = Math.abs(f) + Math.abs(s) > 0.1;
    const bob = moving ? Math.sin(clock.elapsedTime * 12) * 0.05 : 0;

    camera.position.set(pos.current.x, EYE_HEIGHT + bob, pos.current.z);
    dir.set(
      Math.sin(yaw.current) * Math.cos(pitch.current),
      Math.sin(pitch.current),
      Math.cos(yaw.current) * Math.cos(pitch.current),
    );
    camera.lookAt(camera.position.clone().add(dir));
  });

  return null;
}

export default function InteriorScene() {
  const finishInterior = useGameStore(s => s.finishInterior);

  // Esc = 퇴장. 결정 사항: 포인터락 중이면 브라우저가 Esc를 먼저 소비(락 해제)하므로
  // 자연히 "두 번째 Esc"가 퇴장이 된다. 락을 쓴 적 없는 키보드/터치 사용자는
  // 첫 Esc가 곧 퇴장 — 그게 유일한 키보드 탈출구라 의도된 동작. 판정은 DOM 실측으로.
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.code === 'Escape' && !document.pointerLockElement) finishInterior(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [finishInterior]);
  // 진입·퇴장 양쪽에서 잔여 입력 제거 — 직전 씬(비행)의 스틱/마우스 값이 첫 프레임을 오염시키지 않게
  useEffect(() => { resetFlightInput(); return resetFlightInput; }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0d0f1e' }}>
      <Canvas dpr={[1, 1.5]} camera={{ fov: 72, far: 800, position: [0, EYE_HEIGHT, 30] }}>
        {/* 마법 천장 — 지붕 대신 별하늘이 보인다 */}
        <fog attach="fog" args={['#141222', 60, 220]} />
        <Stars radius={300} depth={60} count={2500} factor={4} fade />
        <GreatHall />
        <Walker />
        <EffectComposer>
          <Bloom luminanceThreshold={0.9} intensity={0.8} mipmapBlur />
          <Vignette offset={0.25} darkness={0.6} />
        </EffectComposer>
      </Canvas>

      {/* HUD */}
      <div style={{
        position: 'absolute', top: 12, left: 12, right: 12, display: 'flex',
        justifyContent: 'space-between', alignItems: 'flex-start',
        color: 'var(--parchment)', fontFamily: 'var(--font-serif)', textShadow: '0 1px 4px #000',
      }}>
        <div className="panel">🕯️ 대강당 — 마법 천장 아래를 거닐어 보자</div>
        <div className="panel" style={{ fontSize: '0.8rem', opacity: 0.9 }}>
          {SHOW_TOUCH ? '스틱: 이동' : 'WASD 이동 · Shift 질주 · 화면 클릭 = 시점'}
          <button style={{ marginLeft: 10, padding: '4px 12px' }} onClick={finishInterior}>나가기 (Esc)</button>
        </div>
      </div>

      {SHOW_TOUCH && <TouchJoystick />}
    </div>
  );
}
