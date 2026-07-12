// 앨범 패널 — 업적 / 엔딩 도감 / 이벤트 수집률. HUD의 🏆 버튼으로 토글.
// 업적은 현재 상태에서 실시간 판정 (별도 저장 없음), 엔딩 도감만 메타 진행(endingsSeen).
import { useGameStore } from '../store/gameStore';
import { ACHIEVEMENTS, unlockedAchievements, eventCollection } from '../engine/achievements';
import world from '../data/world.json';
import type { EndingKey, GameState } from '../types';

const ENDING_KEYS: EndingKey[] = ['head_student', 'duel_champion', 'hidden_secret', 'friendship', 'ordinary', 'expelled'];

export default function AlbumPanel({ onClose }: { onClose: () => void }) {
  const store = useGameStore();
  const state = store as unknown as GameState;
  const unlocked = unlockedAchievements(state);
  const events = eventCollection(state);
  const seen = new Set(store.endingsSeen);

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 20, background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div className="parchment" style={{ width: 'min(600px, 92vw)', maxHeight: '82vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>🏆 앨범 — 업적 {unlocked.size}/{ACHIEVEMENTS.length}</h3>
          <button style={{ marginLeft: 'auto', color: 'inherit', borderColor: '#0003', background: 'transparent' }} onClick={onClose}>닫기 ✕</button>
        </div>

        {/* 업적 그리드 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
          {ACHIEVEMENTS.map(a => {
            const ok = unlocked.has(a.id);
            return (
              <div key={a.id} style={{
                border: `1px solid ${ok ? '#b8860b' : 'rgba(0,0,0,0.15)'}`,
                background: ok ? 'rgba(212,160,23,0.15)' : 'rgba(0,0,0,0.04)',
                borderRadius: 8, padding: '8px 10px', opacity: ok ? 1 : 0.65,
              }}>
                <div style={{ fontWeight: 700 }}>{ok ? a.icon : '🔒'} {a.title}</div>
                <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>{ok ? '달성!' : a.hint}</div>
              </div>
            );
          })}
        </div>

        {/* 엔딩 도감 */}
        <h4 style={{ marginBottom: 6 }}>🌙 엔딩 도감 — {seen.size}/{ENDING_KEYS.length}</h4>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ENDING_KEYS.map(k => {
            const e = world.endings[k];
            const ok = seen.has(k);
            return (
              <span key={k} style={{
                border: `1px solid ${ok ? '#b8860b' : 'rgba(0,0,0,0.15)'}`,
                borderRadius: 8, padding: '4px 10px', fontSize: '0.85rem',
                opacity: ok ? 1 : 0.55,
              }}>
                {ok ? `${e.icon} ${e.title}` : '❓ ???'}
              </span>
            );
          })}
        </div>

        {/* 이벤트 수집률 */}
        <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: 0 }}>
          📜 경험한 이야기: {events.seen} / {events.total}
          {events.seen < events.total && ' — 아직 겪지 못한 사건이 남아 있다.'}
        </p>
      </div>
    </div>
  );
}
