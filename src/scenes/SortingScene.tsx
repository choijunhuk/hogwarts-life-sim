// 기숙사 배정 모자 씬 — 질문 5개 → 가중치 배정 → 거부권 1회 (2순위로)
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { SORTING_QUESTIONS, computeSorting } from '../engine/sorting';
import world from '../data/world.json';
import type { HouseKey } from '../types';

type Step = 'intro' | 'question' | 'confirm' | 'done';

export default function SortingScene() {
  const { setHouse, playerName, addLog, week, checkWeeklyEvent } = useGameStore();
  const [step, setStep] = useState<Step>('intro');
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [candidates, setCandidates] = useState<[HouseKey, HouseKey] | null>(null);
  const [rejected, setRejected] = useState(false); // 거부권은 1회만 — 모자도 인내심이 있다
  const [finalHouse, setFinalHouse] = useState<HouseKey | null>(null);

  const answer = (ai: number) => {
    const next = [...answers, ai];
    setAnswers(next);
    if (qIndex + 1 < SORTING_QUESTIONS.length) {
      setQIndex(qIndex + 1);
    } else {
      setCandidates(computeSorting(next));
      setStep('confirm');
    }
  };

  const accept = (house: HouseKey) => {
    setHouse(house);
    setFinalHouse(house);
    addLog({ week, text: `배정 모자가 외쳤다 — "${world.houses[house].name}!"`, kind: 'system' });
    setStep('done');
  };

  if (step === 'intro') {
    return (
      <div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div style={{ fontSize: '3rem' }}>🎩</div>
        <div className="parchment" style={{ maxWidth: 520, margin: '0 auto' }}>
          <p>낡은 모자가 머리에 씌워지자, 귓가에 작은 목소리가 울린다.</p>
          <p><em>"흐음… {playerName}. 재미있는 머릿속이군. 몇 가지만 물어보지."</em></p>
        </div>
        <button onClick={() => setStep('question')}>대답할 준비가 됐다</button>
      </div>
    );
  }

  if (step === 'question') {
    const q = SORTING_QUESTIONS[qIndex];
    return (
      <div className="scene" style={{ justifyContent: 'center', maxWidth: 560, margin: '0 auto', width: '100%' }}>
        <p style={{ opacity: 0.6 }}>질문 {qIndex + 1} / {SORTING_QUESTIONS.length}</p>
        <h3>🎩 {q.q}</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {q.answers.map((a, i) => (
            <button key={i} style={{ textAlign: 'left' }} onClick={() => answer(i)}>{a.text}</button>
          ))}
        </div>
      </div>
    );
  }

  if (step === 'confirm' && candidates) {
    // 거부 전엔 1순위, 거부 후엔 2순위 제안
    const proposed = rejected ? candidates[1] : candidates[0];
    const h = world.houses[proposed];
    return (
      <div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <div className="parchment" style={{ maxWidth: 520, margin: '0 auto' }}>
          {rejected
            ? <p><em>"고집이 있군… 좋아, 그 고집까지 생각하면 — {h.name}는 어떤가?"</em></p>
            : <p><em>"내 판단은 {h.icon} {h.name}. {h.trait}의 기숙사지. …정말 이곳으로 가겠나?"</em></p>}
          <p style={{ fontSize: '0.85rem', opacity: 0.75 }}>기숙사 특전: {h.passiveDesc}</p>
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <button onClick={() => accept(proposed)}>좋아, {h.name}로 가겠어</button>
          {/* 거부권은 1회 — 2순위 제안까지 거절하면 그냥 2순위 확정 (모자의 인내심 소진) */}
          {!rejected && (
            <button style={{ opacity: 0.8 }} onClick={() => setRejected(true)}>
              (조용히) 다른 곳이 좋을 것 같은데…
            </button>
          )}
        </div>
      </div>
    );
  }

  // done — 배정 완료 연출
  const h = finalHouse ? world.houses[finalHouse] : null;
  return (
    <div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}>
      <div style={{ fontSize: '4rem' }}>{h?.icon}</div>
      <h1 style={{ color: h?.accent }}>"{h?.name}!"</h1>
      <p style={{ opacity: 0.85 }}>대강당이 박수로 가득 찬다. 새로운 1년이 시작된다.</p>
      {/* 1주차 이벤트(입학 축하연) 트리거 평가 — 없으면 hub로 */}
      <button onClick={() => checkWeeklyEvent()}>첫 주를 시작하자</button>
    </div>
  );
}
