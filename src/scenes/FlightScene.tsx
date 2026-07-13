// ============================================================
// 3D 비행 씬 — 자유 비행(호그와트 구경) & 퀴디치 미니게임 공용
// Canvas 안: 성/빗자루/스니치/링, Canvas 밖: 2D HUD 오버레이
// ============================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import NightSky from '../three/NightSky';
import { EffectComposer, Bloom, N8AO, SMAA, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import HogwartsCastle from '../three/HogwartsCastle';
import CastleAmbience from '../three/Ambience';
import PlayerBroom, { type BroomState } from '../three/PlayerBroom';
import Snitch from '../three/Snitch';
import { resetFlightInput } from '../utils/flightInput';
import { playSfx } from '../utils/fx';
import { TouchJoystick, TouchThrottle, SHOW_TOUCH } from '../components/TouchControls';

// 기본 90초 — ?qt=초 쿼리로 조절 가능 (E2E 테스트/디버깅용). NaN·극단값은 클램프
const rawQt = Number(new URLSearchParams(window.location.search).get('qt'));
const QUIDDITCH_TIME = Number.isFinite(rawQt) && rawQt > 0 ? Math.min(600, Math.max(1, rawQt)) : 90;
const PITCH_CENTER: [number, number, number] = [230, 25, -160];

// 자유 비행 랜드마크 — 접근하면 "발견". 전부 모으면 보상 (탐방의 목적 부여)
const LANDMARKS: { id: string; name: string; pos: [number, number, number]; r: number }[] = [
  { id: 'castle', name: '호그와트 성', pos: [0, 60, 0], r: 130 },
  { id: 'astronomy', name: '천문탑 꼭대기', pos: [-38, 100, -30], r: 35 },
  { id: 'pitch', name: '퀴디치 경기장', pos: [230, 25, -160], r: 95 },
  { id: 'lake', name: '검은 호수', pos: [-300, 20, 60], r: 220 },
  { id: 'forest', name: '금지된 숲', pos: [330, 25, 330], r: 210 },
  { id: 'viaduct', name: '비아덕트', pos: [-45, 20, 130], r: 55 },
];

// 연습 링 배치 — 경기장 상공에 코스처럼 원형으로
const RING_POSITIONS: [number, number, number][] = [
  [180, 18, -160], [230, 25, -110], [280, 32, -160], [230, 40, -210],
  [200, 50, -130], [260, 15, -190], [230, 60, -160], [150, 35, -200],
];

/** 통과 전 링(금색 발광) / 통과한 링(회색) */
function PracticeRing({ position, passed }: { position: [number, number, number]; passed: boolean }) {
  return (
    <mesh position={position} rotation={[0, Math.PI / 3, 0]}>
      <torusGeometry args={[4, 0.5, 8, 24]} />
      <meshStandardMaterial
        color={passed ? '#555566' : '#ffd700'}
        emissive={passed ? '#000000' : '#b8860b'}
        emissiveIntensity={passed ? 0 : 1.2}
      />
    </mesh>
  );
}

/** 퀴디치 판정 루프 — 렌더 없이 useFrame만. setState는 이벤트 시에만 (매 프레임 X) */
function QuidditchLogic({ broomRef, snitchRef, passedRings, onRing, onCatch, onHudTick, active }: {
  broomRef: React.MutableRefObject<BroomState>;
  snitchRef: React.MutableRefObject<THREE.Vector3>;
  passedRings: boolean[];
  onRing: (idx: number) => void;
  onCatch: () => void;
  onHudTick: (snitchDist: number, speed: number, alt: number) => void;
  active: boolean;
}) {
  const hudAccum = useRef(0);
  useFrame((_, dt) => {
    if (!active) return;
    const p = broomRef.current.position;
    // 링 통과 판정
    RING_POSITIONS.forEach((rp, i) => {
      if (!passedRings[i] && p.distanceTo(new THREE.Vector3(...rp)) < 4.5) onRing(i);
    });
    // 스니치 포획 판정
    const dist = p.distanceTo(snitchRef.current);
    if (dist < 4.2) onCatch();
    // HUD는 0.25초마다만 갱신 — 매 프레임 setState 금지
    hudAccum.current += dt;
    if (hudAccum.current > 0.25) {
      hudAccum.current = 0;
      onHudTick(dist, broomRef.current.speed, p.y);
    }
  });
  return null;
}

/** 자유 비행 HUD 틱 — 속도/고도 + 성 방향(나침반) + 랜드마크 발견 감지 */
function FreeHudLogic({ broomRef, visited, onHudTick, onDiscover }: {
  broomRef: React.MutableRefObject<BroomState>;
  visited: Set<string>;
  onHudTick: (castleRel: number, speed: number, alt: number) => void;
  onDiscover: (id: string) => void;
}) {
  const accum = useRef(0);
  useFrame((_, dt) => {
    accum.current += dt;
    if (accum.current > 0.25) {
      accum.current = 0;
      const p = broomRef.current.position;
      // 성(원점) 방향과 현재 기수의 각도 차 — HUD 나침반 화살표용
      const toCastle = Math.atan2(-p.x, -p.z);
      let rel = toCastle - broomRef.current.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      onHudTick(rel, broomRef.current.speed, p.y);
      // 랜드마크 접근 감지 — 미발견만 검사 (틱당 최대 6회 거리 계산, 부담 없음)
      for (const lm of LANDMARKS) {
        if (visited.has(lm.id)) continue;
        const d = Math.hypot(p.x - lm.pos[0], p.y - lm.pos[1], p.z - lm.pos[2]);
        if (d < lm.r) onDiscover(lm.id);
      }
    }
  });
  return null;
}

export default function FlightScene() {
  const { flightMode, finishFlight, stats, flags, addLog, week } = useGameStore();
  const isQuidditch = flightMode === 'quidditch';
  const [toast, setToast] = useState<string | null>(null);
  // 토스트 타이머 핸들 — 언마운트 시 일괄 정리 (착지 직후 setState 누수 방지)
  const toastTimers = useRef<number[]>([]);
  useEffect(() => () => { toastTimers.current.forEach(clearTimeout); }, []);
  const toastLater = (fn: () => void, ms: number) => {
    toastTimers.current.push(window.setTimeout(fn, ms));
  };

  // 발견한 랜드마크 (persist된 flags 기반 — 표시용)
  const visited = new Set(LANDMARKS.filter(lm => flags[`visited_${lm.id}`]).map(lm => lm.id));

  const discover = (id: string) => {
    // 항상 최신 스토어 기준으로 판정/병합 — 같은 프레임에 겹친 랜드마크 2개가
    // 연속 발견돼도(성↔천문탑 반경 겹침) stale 클로저로 flag가 유실되지 않게.
    const s = useGameStore.getState();
    const lm = LANDMARKS.find(l => l.id === id);
    if (!lm || s.flags[`visited_${id}`]) return;
    const newFlags: Record<string, boolean> = { ...s.flags, [`visited_${id}`]: true };
    const allFound = LANDMARKS.every(l => newFlags[`visited_${l.id}`]);
    playSfx('catch');
    setToast(`📍 발견 — ${lm.name}!`);
    toastLater(() => setToast(null), 2200);
    if (allFound && !s.flags.grand_tour) {
      // 전 랜드마크 탐방 완료 보상 — 용기 +3, 갈레온 +10
      newFlags.grand_tour = true;
      s.patch({
        flags: newFlags,
        stats: { ...s.stats, courage: Math.min(100, s.stats.courage + 3) },
        galleons: s.galleons + 10,
      });
      addLog({ week, text: '빗자루로 호그와트 전역을 탐방했다! (용기 +3, 10갈레온)', kind: 'system' });
      toastLater(() => { setToast('🗺️ 호그와트 완전 정복! 용기 +3 · 💰 +10'); playSfx('win'); }, 2300);
      toastLater(() => setToast(null), 5000);
    } else {
      s.patch({ flags: newFlags });
    }
  };

  const broomRef = useRef<BroomState>({ position: new THREE.Vector3(0, 60, 220), heading: Math.PI, pitch: 0, speed: 12 });
  const snitchRef = useRef(new THREE.Vector3(...PITCH_CENTER));

  const [passedRings, setPassedRings] = useState<boolean[]>(() => RING_POSITIONS.map(() => false));
  const [caught, setCaught] = useState(false);
  const [timeLeft, setTimeLeft] = useState(QUIDDITCH_TIME);
  const [hud, setHud] = useState({ dist: 0, speed: 12, alt: 60 });
  const over = isQuidditch && (caught || timeLeft <= 0);
  const ringCount = passedRings.filter(Boolean).length;

  // 퀴디치 타이머
  useEffect(() => {
    if (!isQuidditch || over) return;
    const t = setInterval(() => setTimeLeft(v => v - 1), 1000);
    return () => clearInterval(t);
  }, [isQuidditch, over]);

  // Esc = 자유 비행 종료 (포인터락 중이면 브라우저가 먼저 락 해제 — 두 번째 Esc로 착지). DOM 실측 판정
  useEffect(() => {
    if (isQuidditch) return;
    const h = (e: KeyboardEvent) => { if (e.code === 'Escape' && !document.pointerLockElement) finishFlight(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isQuidditch, finishFlight]);

  // 진입·퇴장 양쪽에서 잔여 터치/마우스 입력 제거
  useEffect(() => { resetFlightInput(); return resetFlightInput; }, []);

  const startPos = useMemo<[number, number, number]>(
    () => isQuidditch ? [230, 30, -60] : [0, 60, 260],
    [isQuidditch]
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0d0f1e' }}>
      <Canvas dpr={[1, 1.5]} shadows="percentage" gl={{ toneMappingExposure: 1.45 }} camera={{ fov: 70, far: 2600, position: [0, 80, 320] }}>
        <fog attach="fog" args={['#0d0f1e', 300, 1500]} />
        {/* 실사 밤하늘 HDRI (CC0) — 배경 + IBL 환경광 */}
        <NightSky />
        {/* 야간이지만 게임적 가독성 우선 — 실제 밤보다 훨씬 밝게 */}
        <ambientLight intensity={1.05} color="#9aa8d0" />
        <hemisphereLight args={['#5a6a9a', '#1a2418', 0.8]} />
        {/* 달빛 — 그림자 광원 (백드롭과 동일 스펙) */}
        <directionalLight
          position={[400, 500, -300]}
          intensity={2.8}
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
        {/* 성 중심 온기 — 창문 불빛 뭉치 느낌 */}
        <pointLight position={[0, 70, 0]} intensity={2200} distance={400} color="#ffd27a" />
        <mesh position={[500, 380, -700]}>
          <sphereGeometry args={[45, 16, 16]} />
          <meshStandardMaterial color="#f0ead6" emissive="#d8d0b8" emissiveIntensity={1.3} />
        </mesh>
        <Stars radius={1200} depth={80} count={4000} factor={6} fade />

        <HogwartsCastle showLabels={!isQuidditch} />
        <CastleAmbience />
        <PlayerBroom stateRef={broomRef} flyingStat={stats.flying} start={startPos} />

        {isQuidditch && (
          <>
            {RING_POSITIONS.map((rp, i) => <PracticeRing key={i} position={rp} passed={passedRings[i]} />)}
            {!over && <Snitch posRef={snitchRef} center={PITCH_CENTER} />}
            <QuidditchLogic
              broomRef={broomRef} snitchRef={snitchRef} passedRings={passedRings} active={!over}
              onRing={i => { playSfx('statup'); setPassedRings(prev => prev.map((p, j) => j === i ? true : p)); }}
              onCatch={() => { playSfx('catch'); setCaught(true); }}
              onHudTick={(dist, speed, alt) => setHud({ dist, speed, alt })}
            />
          </>
        )}
        {!isQuidditch && (
          <FreeHudLogic
            broomRef={broomRef}
            visited={visited}
            onHudTick={(dist, speed, alt) => setHud({ dist, speed, alt })}
            onDiscover={discover}
          />
        )}
        {/* 블룸 — 스니치/링/창문이 밤하늘에 번지게 + 비네트로 시선 집중 */}
        {/* multisampling=0 필수 — N8AO의 depth 사용과 MSAA blit 충돌 방지. AA는 SMAA가 담당 */}
        <EffectComposer multisampling={0}>
          <N8AO aoRadius={6} intensity={3.5} distanceFalloff={3} />
          <Bloom luminanceThreshold={0.85} intensity={0.8} mipmapBlur />
          <Vignette offset={0.25} darkness={0.55} />
          <SMAA />
        </EffectComposer>
      </Canvas>

      {/* ---------- 2D HUD 오버레이 ---------- */}
      <div style={{
        position: 'absolute', top: 12, left: 12, right: 12, display: 'flex',
        justifyContent: 'space-between', alignItems: 'flex-start', pointerEvents: 'none',
        color: 'var(--parchment)', fontFamily: 'var(--font-serif)', textShadow: '0 1px 4px #000',
      }}>
        <div className="panel" style={{ pointerEvents: 'auto' }}>
          {isQuidditch ? (
            <>
              <div>⏱️ {Math.max(0, timeLeft)}초 · 🟡 스니치 거리 {Math.round(hud.dist)}m</div>
              <div>⭕ 링 {ringCount}/{RING_POSITIONS.length}</div>
            </>
          ) : (
            <div>
              🧹 호그와트 자유 비행
              {/* 성 방향 나침반 — 화살표가 위쪽 = 기수 정면 */}
              <span style={{ display: 'inline-block', margin: '0 6px', transform: `rotate(${-hud.dist}rad)` }}>⬆️</span>
              성 방향 · 🗺️ 탐방 {visited.size}/{LANDMARKS.length}
            </div>
          )}
          <div style={{ opacity: 0.75, fontSize: '0.8rem' }}>
            속도 {Math.round(hud.speed)} · 고도 {Math.round(hud.alt)}
          </div>
        </div>
        <div className="panel" style={{ fontSize: '0.8rem', opacity: 0.9, pointerEvents: 'auto' }}>
          {SHOW_TOUCH
            ? '좌측 스틱: 선회·승강 · 우측 🔺🔻: 가속·감속'
            : 'W/S 가속·감속 · A/D 선회 · Space/Shift 승강 · V 시점 전환 · 화면 클릭 = 마우스 조종'}
          {!isQuidditch && <button style={{ marginLeft: 10, padding: '4px 12px' }} onClick={() => finishFlight()}>착지 (Esc)</button>}
        </div>
      </div>

      {/* 랜드마크 발견 토스트 */}
      {toast && (
        <div style={{
          position: 'absolute', top: '18%', left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(13,15,30,0.85)', border: '1px solid var(--gold)',
          borderRadius: 10, padding: '10px 22px', color: 'var(--parchment)',
          fontFamily: 'var(--font-serif)', fontSize: '1.1rem', pointerEvents: 'none',
        }}>
          {toast}
        </div>
      )}

      {/* 터치 컨트롤 — 터치 기기 또는 ?touch=1 */}
      {SHOW_TOUCH && !over && (
        <>
          <TouchJoystick />
          <TouchThrottle />
        </>
      )}

      {/* 퀴디치 결과 모달 */}
      {over && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.45)',
        }}>
          <div className="parchment" style={{ textAlign: 'center', maxWidth: 420 }}>
            <h2 style={{ marginTop: 0 }}>{caught ? '🟡 스니치 포획!' : '⏱️ 연습 종료'}</h2>
            <p>
              {caught
                ? '손끝에 파닥이는 날개의 감촉 — 관중석(비어 있음)에서 혼자 환호했다.'
                : '스니치는 오늘도 약을 올리며 사라졌다. 그래도 비행 감각은 확실히 늘었다.'}
            </p>
            <p style={{ fontSize: '0.9rem', opacity: 0.8 }}>통과한 링 {ringCount}개 — 링이 많을수록 비행술이 더 오른다</p>
            <button onClick={() => finishFlight({ caughtSnitch: caught, rings: ringCount })}>
              연습 끝 — 기숙사로 ▶
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
