// 주중 수업 결과 연출 — 과목별 상승량 표시, 양호실 판정 안내
import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import { playSfx } from '../utils/fx';
import world from '../data/world.json';
import type { SubjectKey } from '../types';

export default function ClassScene() {
  const { weekReport, finishClassScene, week } = useGameStore();

  // 이번 주 새 주문을 배웠으면 습득 팡파레
  const learnedCount = weekReport?.learnedSpells.length ?? 0;
  useEffect(() => {
    if (learnedCount > 0) playSfx('spell');
  }, [learnedCount]);

  if (!weekReport) {
    // 새로고침 등으로 리포트가 없으면 그냥 주말로 — 크래시 방지
    finishClassScene();
    return null;
  }

  return (
    <div className="scene" style={{ justifyContent: 'center' }}>
      <h2>🕯️ {week}주차 수업 결과</h2>
      <div className="parchment" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {(Object.entries(weekReport.gains) as [SubjectKey, number][]).map(([sk, gain]) => (
          <div key={sk} style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{world.subjects[sk].icon} {world.subjects[sk].name}</span>
            <strong style={{ color: '#5a8f5a' }}>+{gain.toFixed(1)} ✨</strong>
          </div>
        ))}
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(0,0,0,0.15)', paddingTop: 8 }}>
          <span>{world.derived.stamina.icon} 체력 소모</span>
          <strong style={{ color: '#a05a5a' }}>-{weekReport.staminaCost}</strong>
        </div>
        {/* 주문 습득 연출 — 스탯이 learnAt에 도달한 주 자동 습득 */}
        {weekReport.learnedSpells.length > 0 && (
          <div style={{ borderTop: '1px solid rgba(0,0,0,0.15)', paddingTop: 8 }}>
            {weekReport.learnedSpells.map(name => (
              <div key={name} style={{ color: '#6a4a8a', fontWeight: 700 }}>🪄 새 주문 습득 — {name}!</div>
            ))}
          </div>
        )}
      </div>

      {weekReport.infirmary ? (
        <>
          <p className="panel" style={{ borderColor: '#c0392b' }}>
            😵 무리했다. 복도에서 쓰러져 양호실로 옮겨졌다 — 이번 주말은 없다.
          </p>
          <button onClick={finishClassScene} style={{ alignSelf: 'center' }}>…눈을 뜨니 다음 주다</button>
        </>
      ) : (
        <button onClick={finishClassScene} style={{ alignSelf: 'center', fontSize: '1.05rem' }}>주말이다! 🌙</button>
      )}
    </div>
  );
}
