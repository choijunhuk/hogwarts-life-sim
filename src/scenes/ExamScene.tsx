// 학기말 시험 씬 — 성적표 연출 (O.W.L. 등급) + 라이벌 점수 비교
import { useMemo, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { runExam, rivalExamScore } from '../engine/exam';
import world from '../data/world.json';
import npcData from '../data/npcs.json';
import type { ExamGrade, SubjectKey } from '../types';

const RIVAL = npcData.npcs.find(n => n.role === 'rival')!;

export default function ExamScene() {
  const { term, stats, finishExam } = useGameStore();
  const [revealed, setRevealed] = useState(false);

  // 성적은 마운트 시 1회 계산 — 리렌더로 점수가 바뀌면 안 됨
  const results = useMemo(() => runExam(stats), [stats]);
  const rivalScore = useMemo(() => rivalExamScore(term), [term]);
  const myAvg = Math.round(results.reduce((a, r) => a + r.score, 0) / results.length);

  const gradeInfo = (g: ExamGrade) => world.examGrades[g];

  if (!revealed) {
    return (
      <div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}>
        <h2>📝 {term}학기 기말시험</h2>
        <div className="parchment">
          <p>시험지가 빼곡히 지나갔다. 깃펜 끝이 닳았고, 머릿속은 하얗다.</p>
          <p>일주일 뒤 — 성적표가 부엉이 편으로 도착했다.</p>
        </div>
        <button onClick={() => setRevealed(true)} style={{ alignSelf: 'center' }}>봉투를 연다 ✉️</button>
      </div>
    );
  }

  return (
    <div className="scene" style={{ justifyContent: 'center' }}>
      <h2>📜 {term}학기 성적표</h2>
      <div className="parchment">
        {results.map(r => {
          const g = gradeInfo(r.grade);
          const s = world.subjects[r.subject as SubjectKey];
          return (
            <div key={r.subject} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed rgba(0,0,0,0.12)' }}>
              <span>{s.icon} {s.name}</span>
              <strong style={{ color: g.color }}>{r.grade} <span style={{ fontSize: '0.8rem', fontWeight: 400 }}>({g.ko})</span></strong>
            </div>
          );
        })}
        <div style={{ marginTop: 10, fontSize: '0.88rem', opacity: 0.85 }}>
          평균 {myAvg}점 · {RIVAL.name}: {rivalScore}점 —{' '}
          {myAvg >= rivalScore
            ? '게시판 앞에서 이드리스가 혀를 찼다. 이겼다.'
            : '이드리스가 스쳐 지나가며 씩 웃었다. …다음엔 두고 보자.'}
        </div>
      </div>
      <button onClick={() => finishExam(results, myAvg >= rivalScore)} style={{ alignSelf: 'center', fontSize: '1.05rem' }}>
        {term === 3 ? '학년의 끝으로 ▶' : '방학이다! ▶'}
      </button>
    </div>
  );
}
