// 엔딩 씬 — 판정 → 엔딩 카드 → "나의 1학년" 회고 타임라인 → 최종 스탯 카드 → 회차 해금
import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { judgeEnding } from '../engine/ending';
import { ACHIEVEMENTS, unlockedAchievements } from '../engine/achievements';
import { floatAtPointer, playSfx } from '../utils/fx';
import world from '../data/world.json';
import type { GameState, SubjectKey, DerivedKey } from '../types';

const SUBJECT_KEYS: SubjectKey[] = ['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology'];
const DERIVED_KEYS: DerivedKey[] = ['courage', 'intellect', 'charm', 'stamina'];

export default function EndingScene() {
  const store = useGameStore();
  const { playerName, house, stats, eventLog, housePoints, clearCount, resetToTitleAfterClear } = store;
  const [step, setStep] = useState<'card' | 'timeline'>('card');

  // 판정은 1회 고정 — 리렌더로 결과가 흔들리면 안 됨
  const judgement = useMemo(() => judgeEnding(store as unknown as GameState), []); // eslint-disable-line react-hooks/exhaustive-deps
  const ending = world.endings[judgement.key];
  const h = world.houses[house];

  // 엔딩 도감 기록 — 처음 본 엔딩만 추가 (메타 진행, 회차 넘어 유지)
  useEffect(() => {
    const s = useGameStore.getState();
    if (!s.endingsSeen.includes(judgement.key)) {
      s.patch({ endingsSeen: [...s.endingsSeen, judgement.key] });
    }
  }, [judgement.key]);

  // 결과 카드 텍스트 — 클립보드 복사용
  const copyResult = () => {
    // 단일 소스: 전부 최신 스토어에서 (렌더 스냅샷과 혼용 금지)
    const s = useGameStore.getState();
    const unlocked = unlockedAchievements(s as unknown as GameState);
    const subj = SUBJECT_KEYS.map(k => `${world.subjects[k].name} ${Math.floor(s.stats[k])}`).join(' · ');
    const text = [
      `🏰 호그와트 1학년 수료 — ${playerName} (${h.name})`,
      `${ending.icon} 엔딩: ${ending.title}`,
      `📊 ${subj}`,
      `🏆 업적 ${unlocked.size}/${ACHIEVEMENTS.length} · 📜 이야기 ${s.firedEvents.length}건 · ${s.clearCount + 1}회차`,
    ].join('\n');
    navigator.clipboard?.writeText(text).then(
      () => { playSfx('buy'); floatAtPointer('복사됨! 📋'); },
      () => floatAtPointer('복사 실패 — 브라우저 설정 확인'),
    );
  };

  // 기숙사 최종 순위
  const ranking = Object.entries(housePoints).sort((a, b) => b[1] - a[1]);
  const myRank = ranking.findIndex(([k]) => k === house) + 1;

  if (step === 'card') {
    return (
      <div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div style={{ fontSize: '3.5rem' }}>{ending.icon}</div>
        <h1 style={{ margin: 0, color: h.accent }}>{ending.title}</h1>
        <div className="parchment" style={{ maxWidth: 560, margin: '0 auto' }}>
          <p>{ending.description}</p>
          <ul style={{ textAlign: 'left', fontSize: '0.9rem', opacity: 0.85 }}>
            {judgement.reasons.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
          <p style={{ fontSize: '0.88rem' }}>
            기숙사 최종 순위: <strong>{h.icon} {h.name} {myRank}위</strong> ({housePoints[house]}점)
          </p>
        </div>
        <button onClick={() => setStep('timeline')} style={{ alignSelf: 'center' }}>나의 1학년 돌아보기 📖</button>
      </div>
    );
  }

  return (
    <div className="scene">
      <h2>📖 {playerName}의 1학년</h2>

      {/* 회고 타임라인 — eventLog 전체 */}
      <div className="parchment" style={{ maxHeight: 320, overflowY: 'auto', fontSize: '0.88rem' }}>
        {eventLog.map((e, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, padding: '3px 0', borderBottom: '1px dotted rgba(0,0,0,0.1)' }}>
            <span style={{ opacity: 0.6, minWidth: 52 }}>{e.week}주차</span>
            <span>
              {e.kind === 'duel' ? '⚡ ' : e.kind === 'exam' ? '📝 ' : e.kind === 'event' ? '📜 ' : '· '}
              {e.text}
            </span>
          </div>
        ))}
        {eventLog.length === 0 && <p>기록이 없다. 조용한 한 해였다.</p>}
      </div>

      {/* 최종 스탯 카드 */}
      <div className="panel">
        <strong>최종 능력치</strong>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6, marginTop: 8, fontSize: '0.9rem' }}>
          {SUBJECT_KEYS.map(k => (
            <span key={k}>{world.subjects[k].icon} {world.subjects[k].name} <strong>{Math.floor(stats[k])}</strong></span>
          ))}
          {DERIVED_KEYS.map(k => (
            <span key={k}>{world.derived[k].icon} {world.derived[k].name} <strong>{Math.floor(stats[k])}</strong></span>
          ))}
        </div>
      </div>

      <div className="panel" style={{ textAlign: 'center' }}>
        🎩 <strong>{world.ui.hatMemory}</strong> 해금! — {world.ui.hatMemoryDesc}
        {clearCount > 0 && <span style={{ opacity: 0.7 }}> (누적 {clearCount + 1}회차)</span>}
      </div>

      <div style={{ display: 'flex', gap: 12, alignSelf: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={copyResult}>결과 복사 📋</button>
        <button onClick={resetToTitleAfterClear} style={{ fontSize: '1.1rem' }}>
          타이틀로 — 다음 학년은 또 다른 이야기
        </button>
      </div>
    </div>
  );
}
