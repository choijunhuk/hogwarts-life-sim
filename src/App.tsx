// 루트 — scene 상태에 따라 화면 분기 (라우터 대신 상태 머신)
import { useEffect, lazy, Suspense } from 'react';
import { useGameStore } from './store/gameStore';
import world from './data/world.json';
import Hud from './components/Hud';
import TitleScene from './scenes/TitleScene';
import CreationScene from './scenes/CreationScene';
import SortingScene from './scenes/SortingScene';
import HubScene from './scenes/HubScene';
import ClassScene from './scenes/ClassScene';
import WeekendScene from './scenes/WeekendScene';
import EventScene from './scenes/EventScene';
import DuelScene from './scenes/DuelScene';
import ExamScene from './scenes/ExamScene';
// three.js 번들(~1MB)은 lazy 분리 — 첫 페인트(타이틀 텍스트)는 가볍게, 3D는 로드되는 대로 등장
const FlightScene = lazy(() => import('./scenes/FlightScene'));
const InteriorScene = lazy(() => import('./scenes/InteriorScene'));
const SceneBackdrop = lazy(() => import('./three/SceneBackdrop'));
import EndingScene from './scenes/EndingScene';

export default function App() {
  const scene = useGameStore(s => s.scene);
  const house = useGameStore(s => s.house);
  const playerName = useGameStore(s => s.playerName);
  const tournamentRound = useGameStore(s => s.tournamentRound);

  // 기숙사 컬러를 CSS 변수로 주입 — 배정 후 전체 UI에 기숙사 액센트가 스며들게
  useEffect(() => {
    const h = world.houses[house];
    document.documentElement.style.setProperty('--house-color', h.color);
    document.documentElement.style.setProperty('--house-accent', h.accent);
  }, [house]);

  // HUD는 게임 진행 중에만 (타이틀/생성/배정/3D 비행 중에는 숨김 — 비행은 자체 HUD)
  const showHud = playerName !== '' && !['title', 'creation', 'sorting', 'flight'].includes(scene);

  return (
    <>
      {/* 전역 3D 배경 — flight/interior는 자체 캔버스라 제외. 로드 전엔 기존 CSS 밤하늘이 폴백 */}
      {scene !== 'flight' && scene !== 'interior' && (
        <Suspense fallback={null}>
          <SceneBackdrop scene={scene} />
        </Suspense>
      )}
      {/* UI 레이어 — 3D 위에 얹힘 */}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flex: 1, gap: 16 }}>
      {showHud && <Hud />}
      {scene === 'title' && <TitleScene />}
      {scene === 'creation' && <CreationScene />}
      {scene === 'sorting' && <SortingScene />}
      {scene === 'hub' && <HubScene />}
      {scene === 'class' && <ClassScene />}
      {scene === 'weekend' && <WeekendScene />}
      {scene === 'event' && <EventScene />}
      {/* key=라운드 — 라운드가 넘어가면 장착 화면부터 새로 시작하도록 리마운트 */}
      {scene === 'duel' && <DuelScene key={tournamentRound} />}
      {scene === 'exam' && <ExamScene />}
      {scene === 'flight' && (
        <Suspense fallback={<div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}><h2>🧹 빗자루를 가지러 가는 중…</h2></div>}>
          <FlightScene />
        </Suspense>
      )}
      {scene === 'interior' && (
        <Suspense fallback={<div className="scene" style={{ justifyContent: 'center', textAlign: 'center' }}><h2>🕯️ 대강당 문을 여는 중…</h2></div>}>
          <InteriorScene />
        </Suspense>
      )}
      {scene === 'ending' && <EndingScene />}
      </div>
    </>
  );
}
