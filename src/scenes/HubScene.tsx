// 허브 — 주간 시간표 배정 (월~금 × 과목) + "1주 진행"
import { useGameStore } from '../store/gameStore';
import world from '../data/world.json';
import type { SubjectKey, WeekSchedule } from '../types';

const SUBJECT_KEYS: SubjectKey[] = ['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology'];
const DAYS = ['월', '화', '수', '목', '금'];

export default function HubScene() {
  const { schedule, setSchedule, proceedWeek, week, term, stats, startFreeFlight, startInterior } = useGameStore();

  const setDay = (dayIdx: number, subject: SubjectKey) => {
    const next = [...schedule] as WeekSchedule;
    next[dayIdx] = subject;
    setSchedule(next);
  };

  // 체력 경고: 이번 주 수업 소모량을 미리 보여줌 — "쉴지 달릴지"가 이 게임의 핵심 선택
  const projectedCost = 6 * 5 - 10; // costPerClass*5 - weeklyRecover (표시용 근사)
  const lowStamina = stats.stamina <= projectedCost;

  return (
    <div className="scene">
      <h2>📜 {term}학기 {week}주차 — 시간표</h2>
      <p style={{ opacity: 0.8, marginTop: -8 }}>
        이번 주 월~금, 어떤 수업에 집중할까? 같은 과목을 여러 번 들을 수도 있다.
      </p>

      <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {DAYS.map((day, di) => (
          <div key={day} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ width: 24 }}>{day}</strong>
            {SUBJECT_KEYS.map(sk => (
              <button
                key={sk}
                onClick={() => setDay(di, sk)}
                title={`${world.subjects[sk].name} (현재 ${Math.floor(stats[sk])})`}
                style={{
                  padding: '6px 10px', fontSize: '0.85rem',
                  background: schedule[di] === sk ? 'rgba(212,160,23,0.35)' : undefined,
                  borderColor: schedule[di] === sk ? 'var(--gold)' : 'rgba(212,160,23,0.25)',
                }}
              >
                {world.subjects[sk].icon} {world.subjects[sk].name}
              </button>
            ))}
          </div>
        ))}
      </div>

      {lowStamina && (
        <p className="panel" style={{ borderColor: '#c0392b', fontSize: '0.88rem' }}>
          ⚠️ 체력이 간당간당하다. 이대로 달리면 양호실에서 일주일을 날릴지도 모른다.
        </p>
      )}

      <div style={{ display: 'flex', gap: 12, alignSelf: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
        {/* 자유 비행/내부 탐방 — 시간·체력 소모 없는 구경 모드 */}
        <button onClick={startFreeFlight} style={{ padding: '12px 20px' }}>
          🧹 빗자루 타고 나가기 <span style={{ opacity: 0.65, fontSize: '0.8rem' }}>(자유 비행)</span>
        </button>
        <button onClick={startInterior} style={{ padding: '12px 20px' }}>
          🕯️ 대강당 둘러보기 <span style={{ opacity: 0.65, fontSize: '0.8rem' }}>(1인칭)</span>
        </button>
        <button onClick={proceedWeek} style={{ fontSize: '1.15rem', padding: '12px 32px' }}>
          {world.ui.proceedWeek} ▶
        </button>
      </div>
    </div>
  );
}
