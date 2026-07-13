// ============================================================
// 플레이어 빗자루 — 키보드 + 마우스(포인터락) + 터치 통합 조작, 충돌 판정 포함
// 키보드: W/S 가속·감속, A/D 선회, Space 상승, Shift 하강
// 마우스: 캔버스 클릭 → 포인터락, 마우스로 기수(요/피치) 조종. Esc로 해제
// 터치:  utils/flightInput 싱글턴을 통해 가상 조이스틱이 주입
// 비행술 스탯이 최고 속도에 반영 — "스탯이 몸으로 체감"되는 지점.
// ============================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Trail } from '@react-three/drei';
import * as THREE from 'three';
import { flightInput, resetFlightInput } from '../utils/flightInput';
import { resolveCollisions } from './colliders';
import { Wizard } from './models';

export interface BroomState {
  position: THREE.Vector3;
  heading: number; // yaw (라디안)
  pitch: number;   // 피치 (+위)
  speed: number;
}

interface Props {
  /** 부모(FlightScene)가 매 프레임 위치를 읽을 수 있게 공유하는 ref */
  stateRef: React.MutableRefObject<BroomState>;
  flyingStat: number; // 비행술 — 최고 속도 보정
  start?: [number, number, number];
}

const MAX_PITCH = 0.85; // 피치 한계 (수직 비행 방지 — 멀미 예방)

export default function PlayerBroom({ stateRef, flyingStat, start = [0, 60, 220] }: Props) {
  const group = useRef<THREE.Group>(null!);
  const keys = useRef<Set<string>>(new Set());
  const camera = useThree(s => s.camera);
  const gl = useThree(s => s.gl);
  const collideCooldown = useRef(0);
  // 고속 트레일 — 임계 통과 시에만 setState (프레임당 리렌더 금지)
  const [fast, setFast] = useState(false);
  const fastRef = useRef(false);
  // 1인칭/3인칭 — V키 토글. 1인칭에선 빗자루 메시 숨김(시야 가림 방지)
  const [firstPerson, setFirstPerson] = useState(false);
  const fpRef = useRef(false);

  // 비행술 5 → 32 m/s, 100 → 60 m/s
  const maxSpeed = 30 + flyingStat * 0.3;

  // ---- 키보드 (+ V = 시점 토글) ----
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      if (e.code === 'KeyV' && !e.repeat) { // 키 리핏으로 연속 토글 방지
        fpRef.current = !fpRef.current;
        setFirstPerson(fpRef.current);
      }
    };
    const up = (e: KeyboardEvent) => { keys.current.delete(e.code); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  // ---- 마우스 포인터락 — 캔버스 클릭으로 진입 ----
  useEffect(() => {
    const canvas = gl.domElement;
    const requestLock = () => {
      // 터치 기기에선 의미 없음 + 결과 모달 위 클릭과 충돌 방지: 락 안 걸려 있을 때만
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    };
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      flightInput.yawDelta -= e.movementX * 0.0022;   // 오른쪽 이동 = 우선회
      flightInput.pitchDelta -= e.movementY * 0.0018; // 위로 이동 = 기수 올림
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

  // 시작 위치 세팅
  useEffect(() => {
    stateRef.current.position.set(...start);
    stateRef.current.heading = Math.PI; // 성 쪽을 바라보고 시작
    stateRef.current.pitch = 0;
    stateRef.current.speed = 12;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dir = useMemo(() => new THREE.Vector3(), []);
  const flatDir = useMemo(() => new THREE.Vector3(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const camDesired = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05); // 탭 복귀 시 dt 폭주 방지
    const s = stateRef.current;
    const k = keys.current;

    // ---- 입력 통합: 키보드 + 터치(flightInput) + 마우스 누적분 ----
    const keyTurn = (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) - (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0);
    const keyAccel = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const keyLift = (k.has('Space') ? 1 : 0) - (k.has('ShiftLeft') || k.has('ShiftRight') ? 1 : 0);

    const turn = THREE.MathUtils.clamp(keyTurn + flightInput.turn, -1, 1);
    const accel = THREE.MathUtils.clamp(keyAccel + flightInput.accel, -1, 1);
    const lift = THREE.MathUtils.clamp(keyLift + flightInput.lift, -1, 1);

    // 요: 키/터치 선회 + 마우스 직접 조향 (고속일수록 키 선회는 둔하게)
    s.heading += turn * dt * (1.6 - s.speed / (maxSpeed * 2)) + flightInput.yawDelta;
    // 피치: 마우스는 직접, 키/터치는 목표 피치로 lerp, 입력 없으면 수평 복귀
    if (Math.abs(flightInput.pitchDelta) > 0.0001) {
      s.pitch = THREE.MathUtils.clamp(s.pitch + flightInput.pitchDelta, -MAX_PITCH, MAX_PITCH);
    } else if (lift !== 0) {
      s.pitch = THREE.MathUtils.lerp(s.pitch, lift * 0.55, 1 - Math.exp(-4 * dt));
    } else if (!flightInput.pointerLocked) {
      s.pitch = THREE.MathUtils.lerp(s.pitch, 0, 1 - Math.exp(-2.5 * dt)); // 손 떼면 수평으로
    }
    flightInput.yawDelta = 0;
    flightInput.pitchDelta = 0;

    // 가감속
    s.speed = THREE.MathUtils.clamp(s.speed + accel * 30 * dt, 4, maxSpeed);

    // ---- 이동: 피치 포함 진행 방향 ----
    const cosP = Math.cos(s.pitch);
    dir.set(Math.sin(s.heading) * cosP, Math.sin(s.pitch), Math.cos(s.heading) * cosP);
    s.position.addScaledVector(dir, s.speed * dt);
    s.position.y = THREE.MathUtils.clamp(s.position.y, 2.5, 280);
    // 맵 밖으로 못 나가게 — 반지름 850 원 안으로
    const flat = Math.hypot(s.position.x, s.position.z);
    if (flat > 850) {
      s.position.x *= 850 / flat;
      s.position.z *= 850 / flat;
    }

    // ---- 충돌: 밀어내기 + 감속 (아케이드 — 관통만 막고 벌은 가볍게) ----
    collideCooldown.current -= dt;
    if (resolveCollisions(s.position) && collideCooldown.current <= 0) {
      s.speed = Math.max(4, s.speed * 0.45);
      collideCooldown.current = 0.5; // 연속 감속 방지
    }

    // 고속 판정 — 히스테리시스(켜짐 78% / 꺼짐 68%)로 임계 근처 진동 시 Trail 마운트 스래싱 방지
    const isFast = fastRef.current ? s.speed > maxSpeed * 0.68 : s.speed > maxSpeed * 0.78;
    if (isFast !== fastRef.current) { fastRef.current = isFast; setFast(isFast); }

    // 빗자루 메시 자세: 진행 방향 + 선회 뱅킹
    group.current.position.copy(s.position);
    group.current.rotation.set(-s.pitch * 0.8, s.heading, turn * -0.45, 'YXZ');

    if (fpRef.current) {
      // 1인칭 — 탑승자 눈높이에서 진행 방향을 직시. lerp 없이 직결(지연 = 멀미).
      // 토글 순간 한 프레임 스냅은 의도된 트레이드오프 (전환 빈도 낮음, 부드러운 보간보다 반응성 우선)
      camera.position.copy(s.position).add(new THREE.Vector3(0, 0.9, 0));
      camTarget.copy(s.position).addScaledVector(dir, 20);
      camera.lookAt(camTarget);
    } else {
      // 3인칭 추적 카메라 — 수평 방향 기준 뒤·위 (지수 감쇠 lerp, 프레임레이트 무관)
      flatDir.set(Math.sin(s.heading), 0, Math.cos(s.heading));
      camDesired.copy(s.position).addScaledVector(flatDir, -13);
      camDesired.y += 5 - s.pitch * 5; // 상승 중엔 카메라 낮춰 하늘 보이게
      camera.position.lerp(camDesired, 1 - Math.exp(-4.5 * dt));
      camTarget.copy(s.position).addScaledVector(dir, 10);
      camera.lookAt(camTarget);
    }
  });

  return (
    // 1인칭에서도 빗자루는 보인다 (아래를 보면 자루+솔) — 시야를 가리는 탑승자만 숨김
    <group ref={group}>
      {/* 자루 — 매끈한 테이퍼 + 손잡이 끝 살짝 들림 */}
      <mesh rotation={[Math.PI / 2 - 0.06, 0, 0]} position={[0, 0.02, 0.5]} castShadow>
        <cylinderGeometry args={[0.06, 0.12, 3.6, 12]} />
        <meshStandardMaterial color="#6b4a28" roughness={0.55} />
      </mesh>
      {/* 자루 금속 밴드 (솔 묶는 링) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -1.05]}>
        <cylinderGeometry args={[0.16, 0.16, 0.14, 12]} />
        <meshStandardMaterial color="#c9a86a" metalness={0.75} roughness={0.35} />
      </mesh>
      {/* 솔 — 겹친 원뿔 3장 (끝이 흐트러진 짚단 느낌) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, -1.8]} castShadow>
        <coneGeometry args={[0.4, 1.6, 12]} />
        <meshStandardMaterial color="#a8863f" roughness={1} />
      </mesh>
      <mesh rotation={[Math.PI / 2 + 0.18, 0, 0]} position={[0.06, 0.1, -1.85]}>
        <coneGeometry args={[0.3, 1.5, 10]} />
        <meshStandardMaterial color="#96762f" roughness={1} />
      </mesh>
      <mesh rotation={[Math.PI / 2 - 0.18, 0.1, 0]} position={[-0.06, -0.06, -1.85]}>
        <coneGeometry args={[0.3, 1.5, 10]} />
        <meshStandardMaterial color="#b8965a" roughness={1} />
      </mesh>
      {/* 탑승자 — 공유 마법사 모델 (숙인 라이딩 자세, 목도리 포함). 1인칭에선 숨김 */}
      <group position={[0, 0.1, 0.35]} scale={0.72} visible={!firstPerson}>
        <Wizard pose="broom" scarf="#8a2f26" />
      </group>
      {/* 고속 트레일 — 빗자루 꼬리의 빛 궤적. Trail이 자식(앵커)의 월드 좌표를 추적 */}
      {fast && (
        <Trail width={2.4} length={7} color="#9db4ff" attenuation={w => w * w} decay={2}>
          <mesh position={[0, 0, -1.9]}>
            <sphereGeometry args={[0.05, 4, 4]} />
            <meshBasicMaterial color="#9db4ff" transparent opacity={0.4} />
          </mesh>
        </Trail>
      )}
    </group>
  );
}
