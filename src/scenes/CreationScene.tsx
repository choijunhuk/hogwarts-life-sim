// 캐릭터 생성 — 이름 입력 + 혈통 배경 선택
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import world from '../data/world.json';
import type { BloodKey } from '../types';

const BLOOD_KEYS: BloodKey[] = ['muggleborn', 'halfblood', 'pureblood'];

export default function CreationScene() {
  const setPlayer = useGameStore(s => s.setPlayer);
  const [name, setName] = useState('');
  const [blood, setBlood] = useState<BloodKey>('halfblood');

  return (
    <div className="scene" style={{ justifyContent: 'center', maxWidth: 560, margin: '0 auto', width: '100%' }}>
      <h2>입학 서류 작성</h2>
      <p style={{ opacity: 0.85 }}>깃펜이 저절로 떠올라 당신의 대답을 기다린다.</p>

      <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        이름
        <input
          type="text"
          value={name}
          maxLength={12}
          placeholder="당신의 이름은?"
          onChange={e => setName(e.target.value)}
        />
      </label>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
        출신 배경
        {BLOOD_KEYS.map(b => (
          <button
            key={b}
            onClick={() => setBlood(b)}
            style={{
              textAlign: 'left',
              borderColor: blood === b ? 'var(--gold)' : 'rgba(212,160,23,0.3)',
              background: blood === b ? 'rgba(212,160,23,0.25)' : undefined,
            }}
          >
            <strong>{world.blood[b].name}</strong>
            <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>{world.blood[b].desc}</div>
          </button>
        ))}
      </div>

      <button
        disabled={name.trim().length === 0}
        onClick={() => setPlayer(name.trim(), blood)}
        style={{ marginTop: 16, fontSize: '1.1rem' }}
      >
        서명하기 ✒️
      </button>
    </div>
  );
}
