// 터치 컨트롤 (가상 조이스틱 + 스로틀) — 비행/실내 도보 공용.
// flightInput 싱글턴에 기록하고, 각 컨트롤러가 자기 의미로 해석한다
// (비행: turn=선회 lift=승강 / 도보: turn=좌우이동 lift=전후이동).
import { useRef, useState } from 'react';
import { flightInput } from '../utils/flightInput';

export const SHOW_TOUCH = typeof window !== 'undefined' &&
  ('ontouchstart' in window || new URLSearchParams(window.location.search).get('touch') === '1');

export function TouchJoystick() {
  const baseRef = useRef<HTMLDivElement>(null!);
  const [thumb, setThumb] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);
  const R = 52; // 스틱 가동 반경(px)

  const update = (e: React.PointerEvent) => {
    const rect = baseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    setThumb({ x: dx, y: dy });
    flightInput.turn = -dx / R;  // 오른쪽 드래그 = turn 음수
    flightInput.lift = -dy / R;  // 위로 드래그 = +
  };
  // 멀티터치 방어: 조이스틱을 잡은 포인터만 릴리스 처리 (다른 손가락 up이 이동을 끊지 않게)
  const release = (e: React.PointerEvent) => {
    if (activeId.current !== null && e.pointerId !== activeId.current) return;
    activeId.current = null;
    setThumb({ x: 0, y: 0 });
    flightInput.turn = 0;
    flightInput.lift = 0;
  };

  return (
    <div
      ref={baseRef}
      data-testid="flight-joystick"
      onPointerDown={e => { activeId.current = e.pointerId; (e.target as HTMLElement).setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={e => { if (activeId.current === e.pointerId) update(e); }}
      onPointerUp={release}
      onPointerCancel={release}
      style={{
        position: 'absolute', left: 24, bottom: 24, width: 140, height: 140,
        borderRadius: '50%', border: '2px solid rgba(212,160,23,0.5)',
        background: 'rgba(13,15,30,0.35)', touchAction: 'none',
      }}
    >
      <div style={{
        position: 'absolute', left: '50%', top: '50%', width: 56, height: 56,
        borderRadius: '50%', background: 'rgba(212,160,23,0.55)',
        transform: `translate(calc(-50% + ${thumb.x}px), calc(-50% + ${thumb.y}px))`,
        pointerEvents: 'none',
      }} />
    </div>
  );
}

export function TouchThrottle() {
  const hold = (v: number) => (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    flightInput.accel = v;
  };
  const release = () => { flightInput.accel = 0; };
  const btn: React.CSSProperties = {
    width: 76, height: 76, borderRadius: '50%', fontSize: '1.5rem',
    touchAction: 'none', userSelect: 'none',
  };
  return (
    <div style={{ position: 'absolute', right: 24, bottom: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <button style={btn} onPointerDown={hold(1)} onPointerUp={release} onPointerCancel={release}>🔺</button>
      <button style={btn} onPointerDown={hold(-1)} onPointerUp={release} onPointerCancel={release}>🔻</button>
    </div>
  );
}
