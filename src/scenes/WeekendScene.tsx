// 주말 자유행동 — 6종 중 1개 선택. 휴게실은 NPC 지목 교류.
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import world from '../data/world.json';
import npcData from '../data/npcs.json';
import itemData from '../data/items.json';
import { floatAtPointer, playSfx } from '../utils/fx';
import type { WeekendActionKey, NPC, Item } from '../types';

const SHOP_ITEMS = (itemData.items as Item[]).filter(i => i.shop);

// 행동별 플로팅 텍스트 — 어떤 스탯이 오르는지 즉각 피드백
const ACTION_FLOAT: Record<WeekendActionKey, string> = {
  library: '+지력 ✨', quidditch: '+비행술 ✨', greenhouse: '+약초학 ✨',
  commonroom: '+호감도 💫', hogsmeade: '+갈레온 💰', rest: '+체력 ❤️',
};

const ACTIONS: WeekendActionKey[] = ['library', 'quidditch', 'greenhouse', 'commonroom', 'hogsmeade', 'rest'];
const NPCS = npcData.npcs as NPC[];

export default function WeekendScene() {
  const { doWeekendAction, term, week, npcAffinity, addLog, galleons, buyItem } = useGameStore();
  const [pickingNpc, setPickingNpc] = useState(false);
  const [shopping, setShopping] = useState(false);

  const act = (a: WeekendActionKey) => {
    if (a === 'commonroom') { setPickingNpc(true); return; }
    if (a === 'hogsmeade') { setShopping(true); return; } // 상점 먼저, 주말 마무리는 별도 버튼
    addLog({ week, text: `주말: ${world.weekendActions[a].name}`, kind: 'system' });
    floatAtPointer(ACTION_FLOAT[a]);
    playSfx('click');
    doWeekendAction(a);
  };

  // ---- 호그스미드 상점 ----
  if (shopping) {
    return (
      <div className="scene" style={{ justifyContent: 'center' }}>
        <h2>🏘️ 호그스미드 — 잡화점</h2>
        <p style={{ opacity: 0.8, marginTop: -8 }}>
          주머니 사정: <strong>💰 {galleons} 갈레온</strong> · 산 물건은 가방(🎒)에서 쓸 수 있다.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
          {SHOP_ITEMS.map(item => {
            const affordable = galleons >= item.price;
            return (
              <button
                key={item.id}
                disabled={!affordable}
                style={{ textAlign: 'left', opacity: affordable ? 1 : 0.45 }}
                onClick={() => {
                  if (buyItem(item.id)) { playSfx('buy'); floatAtPointer(`-${item.price} 💰`); }
                }}
              >
                <div>{item.icon} <strong>{item.name}</strong> — {item.price}갈레온</div>
                <div style={{ fontSize: '0.82rem', opacity: 0.8 }}>{item.description}</div>
              </button>
            );
          })}
        </div>
        <button
          style={{ alignSelf: 'center', fontSize: '1.05rem' }}
          onClick={() => {
            addLog({ week, text: '주말: 호그스미드 나들이', kind: 'system' });
            doWeekendAction('hogsmeade');
          }}
        >
          기숙사로 돌아간다 (주말 종료) ▶
        </button>
      </div>
    );
  }

  if (pickingNpc) {
    // 라이벌은 호감도 교류 대상에서 제외 — 관계 축이 다름 (경쟁도)
    const targets = NPCS.filter(n => n.role !== 'rival');
    return (
      <div className="scene" style={{ justifyContent: 'center' }}>
        <h2>🛋️ 휴게실 — 누구와 시간을 보낼까?</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {targets.map(n => {
            const greeting = n.greetings[week % n.greetings.length]; // 주차 기반 순환 — 랜덤보다 재현 가능
            return (
              <button key={n.id} style={{ textAlign: 'left' }} onClick={() => {
                addLog({ week, text: `주말: ${n.name}와(과) 어울렸다.`, kind: 'system' });
                floatAtPointer(ACTION_FLOAT.commonroom);
                doWeekendAction('commonroom', n.id);
              }}>
                <strong>{world.houses[n.house as keyof typeof world.houses]?.icon} {n.name}</strong>
                <span style={{ opacity: 0.7, fontSize: '0.85rem' }}> · 호감도 {Math.floor(npcAffinity[n.id] ?? 0)}</span>
                <div style={{ fontSize: '0.85rem', opacity: 0.8, fontStyle: 'italic' }}>"{greeting}"</div>
              </button>
            );
          })}
          <button style={{ opacity: 0.7 }} onClick={() => setPickingNpc(false)}>← 다른 걸 하자</button>
        </div>
      </div>
    );
  }

  return (
    <div className="scene" style={{ justifyContent: 'center' }}>
      <h2>🌙 주말 — 무엇을 할까?</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
        {ACTIONS.map(a => {
          const info = world.weekendActions[a];
          const locked = a === 'hogsmeade' && term < 3; // 호그스미드는 3학기부터
          return (
            <button
              key={a}
              disabled={locked}
              onClick={() => act(a)}
              style={{ textAlign: 'left', padding: 14 }}
              title={locked ? '3학기부터 방문할 수 있다' : undefined}
            >
              <div style={{ fontSize: '1.3rem' }}>{info.icon} <strong>{info.name}</strong></div>
              <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>
                {locked ? '🔒 3학기부터 방문 가능' : info.desc}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
