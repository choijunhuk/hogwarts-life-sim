// 타이틀 화면 — 새 게임 / 이어하기 / 데이터 초기화
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import world from '../data/world.json';

export default function TitleScene() {
  const { startNewGame, resetAll, setScene, week, playerName, clearCount, endingsSeen } = useGameStore();
  const [confirmReset, setConfirmReset] = useState(false);

  // 이어하기 가능 여부: 이름이 정해졌고 게임이 진행 중이면 저장이 있는 것
  const hasSave = playerName !== '' && week >= 1;

  return (
    <div className="scene" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
      <div style={{ fontSize: '3rem' }}>🏰</div>
      <h1 style={{ fontSize: '2.2rem', margin: 0 }}>{world.school.fullName}</h1>
      <p style={{ opacity: 0.8, marginTop: 0 }}>어느 신입생의 1학년 이야기</p>

      {clearCount > 0 && (
        <p className="panel" style={{ fontSize: '0.85rem' }}>
          🎩 {world.ui.hatMemory} ×{clearCount} — {world.ui.hatMemoryDesc}
          <br />
          🌙 엔딩 도감 {endingsSeen.length}/6
          {endingsSeen.length < 6 && ' — 아직 보지 못한 결말이 있다'}
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 260, marginTop: 12 }}>
        <button onClick={startNewGame}>{world.ui.newGame}</button>
        {hasSave && (
          <button onClick={() => setScene('hub')}>
            {world.ui.continue} <span style={{ opacity: 0.7 }}>({playerName} · {week}주차)</span>
          </button>
        )}
        {!confirmReset ? (
          <button style={{ opacity: 0.6 }} onClick={() => setConfirmReset(true)}>{world.ui.reset}</button>
        ) : (
          <button style={{ borderColor: '#c0392b' }} onClick={() => { resetAll(); setConfirmReset(false); }}>
            정말 초기화할까요? (클리어 기록 포함 전부 삭제)
          </button>
        )}
      </div>
    </div>
  );
}
