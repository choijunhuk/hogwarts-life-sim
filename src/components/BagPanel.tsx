// 가방 패널 — 습득 주문 목록 + 소지품(사용 가능). HUD의 🎒 버튼으로 토글.
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { getSpell } from '../engine/spells';
import { floatAtPointer, playSfx } from '../utils/fx';
import itemData from '../data/items.json';
import type { Item, Spell } from '../types';

const ITEM_BY_ID = new Map((itemData.items as Item[]).map(i => [i.id, i]));

function duelDesc(sp: Spell): string {
  if (!sp.duel) return '결투 사용 불가';
  const d = sp.duel;
  if (d.type === 'attack') {
    const extra = d.effect === 'pierce' ? ' · 방패 관통' : d.effect === 'drain' ? ' · 피해 절반 흡수' : '';
    return `결투: 공격 ${d.power}${extra} · 명중 ${Math.round(d.accuracy * 100)}%`;
  }
  if (d.type === 'shield') return '결투: 방패 — 다음 공격 무효 + 반사';
  if (d.type === 'heal') return `결투: 회복 ${d.power}`;
  return `결투: 방해 (${d.effect === 'stun' ? '기절' : '무장해제'}) · 명중 ${Math.round(d.accuracy * 100)}%`;
}

export default function BagPanel({ onClose }: { onClose: () => void }) {
  const { knownSpells, inventory, useItem } = useGameStore();
  const [tab, setTab] = useState<'spells' | 'items'>('spells');

  // 같은 아이템 여러 개 → 개수 집계
  const counts = new Map<string, number>();
  inventory.forEach(id => counts.set(id, (counts.get(id) ?? 0) + 1));

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 20, background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div className="parchment" style={{ width: 'min(560px, 92vw)', maxHeight: '80vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button style={{ color: 'inherit', borderColor: tab === 'spells' ? 'var(--gold)' : '#0002', background: tab === 'spells' ? 'rgba(212,160,23,0.25)' : 'transparent' }} onClick={() => setTab('spells')}>
            🪄 주문 ({knownSpells.length})
          </button>
          <button style={{ color: 'inherit', borderColor: tab === 'items' ? 'var(--gold)' : '#0002', background: tab === 'items' ? 'rgba(212,160,23,0.25)' : 'transparent' }} onClick={() => setTab('items')}>
            🎒 소지품 ({inventory.length})
          </button>
          <button style={{ marginLeft: 'auto', color: 'inherit', borderColor: '#0003', background: 'transparent' }} onClick={onClose}>닫기 ✕</button>
        </div>

        {tab === 'spells' && (
          knownSpells.length === 0
            ? <p>아직 배운 주문이 없다. 수업 스탯이 오르면 자동으로 습득한다.</p>
            : knownSpells.map(id => {
                const sp = getSpell(id);
                if (!sp) return null;
                return (
                  <div key={id} style={{ padding: '8px 0', borderBottom: '1px dashed rgba(0,0,0,0.15)' }}>
                    <strong>{sp.name}</strong>
                    {sp.incantation && <em style={{ opacity: 0.6 }}> — {sp.incantation}</em>}
                    <div style={{ fontSize: '0.85rem', opacity: 0.85 }}>{sp.description}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.65 }}>{duelDesc(sp)}</div>
                  </div>
                );
              })
        )}

        {tab === 'items' && (
          counts.size === 0
            ? <p>가방이 비었다. 호그스미드(3학기 주말)나 이벤트에서 얻을 수 있다.</p>
            : [...counts.entries()].map(([id, n]) => {
                const item = ITEM_BY_ID.get(id);
                if (!item) return null;
                const usable = item.consumable && item.effect;
                return (
                  <div key={id} style={{ padding: '8px 0', borderBottom: '1px dashed rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ flex: 1 }}>
                      <strong>{item.icon} {item.name}</strong>{n > 1 && ` ×${n}`}
                      <div style={{ fontSize: '0.85rem', opacity: 0.85 }}>{item.description}</div>
                    </div>
                    {usable && (
                      <button style={{ color: 'inherit', whiteSpace: 'nowrap' }} onClick={() => {
                        useItem(id);
                        playSfx('statup');
                        floatAtPointer('사용! ✨');
                      }}>
                        사용
                      </button>
                    )}
                  </div>
                );
              })
        )}
      </div>
    </div>
  );
}
