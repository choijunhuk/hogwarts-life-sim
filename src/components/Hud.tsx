// 상단 HUD — 주차/학기, 스탯, 갈레온, 체력, 기숙사 점수, 가방/음소거
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { isMuted, toggleMuted, playSfx } from '../utils/fx';
import BagPanel from './BagPanel';
import AlbumPanel from './AlbumPanel';
import world from '../data/world.json';
import type { HouseKey, SubjectKey, DerivedKey } from '../types';

const SUBJECT_KEYS: SubjectKey[] = ['charms', 'potions', 'transfiguration', 'dada', 'flying', 'herbology'];
const DERIVED_KEYS: DerivedKey[] = ['courage', 'intellect', 'charm'];
const HOUSE_KEYS: HouseKey[] = ['gryffindor', 'hufflepuff', 'ravenclaw', 'slytherin'];

export default function Hud() {
  const { week, term, stats, galleons, housePoints, house, playerName } = useGameStore();
  const [bagOpen, setBagOpen] = useState(false);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [muted, setMutedUi] = useState(isMuted());

  return (
    <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.88rem' }}>
      {/* 1행: 이름/기숙사/주차/갈레온/체력 + 가방/음소거 */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <span>
          {world.houses[house].icon} <strong>{playerName || '신입생'}</strong>
          <span style={{ opacity: 0.7 }}> · {world.houses[house].name}</span>
          <button
            title="가방 (주문·소지품)"
            style={{ marginLeft: 10, padding: '2px 8px', fontSize: '0.85rem' }}
            onClick={() => { playSfx('click'); setBagOpen(true); }}
          >🎒</button>
          <button
            title="앨범 (업적·엔딩 도감)"
            style={{ marginLeft: 6, padding: '2px 8px', fontSize: '0.85rem' }}
            onClick={() => { playSfx('click'); setAlbumOpen(true); }}
          >🏆</button>
          <button
            title={muted ? '소리 켜기' : '소리 끄기'}
            style={{ marginLeft: 6, padding: '2px 8px', fontSize: '0.85rem' }}
            onClick={() => { const m = toggleMuted(); setMutedUi(m); if (!m) playSfx('click'); }}
          >{muted ? '🔇' : '🔊'}</button>
        </span>
        <span>{term}{world.ui.term} · {week}{world.ui.week} / 36</span>
        <span>💰 {galleons} {world.ui.galleons}</span>
        <span>
          {world.derived.stamina.icon} {Math.round(stats.stamina)}
          {/* 체력 게이지 — 낮으면 붉게 경고 */}
          <span style={{
            display: 'inline-block', width: 60, height: 8, marginLeft: 6,
            background: 'rgba(255,255,255,0.15)', borderRadius: 4, verticalAlign: 'middle',
          }}>
            <span style={{
              display: 'block', height: '100%', borderRadius: 4,
              width: `${Math.max(0, Math.min(100, stats.stamina))}%`,
              background: stats.stamina < 25 ? '#c0392b' : '#5a8f5a',
            }} />
          </span>
        </span>
      </div>
      {/* 2행: 과목 스탯 */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, opacity: 0.9 }}>
        {SUBJECT_KEYS.map(k => (
          <span key={k} title={world.subjects[k].name}>
            {world.subjects[k].icon} {Math.floor(stats[k])}
          </span>
        ))}
        <span style={{ opacity: 0.5 }}>|</span>
        {DERIVED_KEYS.map(k => (
          <span key={k} title={world.derived[k].name}>
            {world.derived[k].icon} {Math.floor(stats[k])}
          </span>
        ))}
      </div>
      {/* 3행: 기숙사 점수 경쟁 */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.82rem', opacity: 0.85 }}>
        {HOUSE_KEYS.map(h => (
          <span key={h} style={{ fontWeight: h === house ? 700 : 400, color: h === house ? world.houses[h].accent : undefined }}>
            {world.houses[h].icon} {housePoints[h]}
          </span>
        ))}
      </div>
      {bagOpen && <BagPanel onClose={() => setBagOpen(false)} />}
      {albumOpen && <AlbumPanel onClose={() => setAlbumOpen(false)} />}
    </div>
  );
}
