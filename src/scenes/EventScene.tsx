// 이벤트 재생 씬 — 씬 순차 재생(타이핑) → 선택지 → 결과 텍스트 → 종료
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { getEvent } from '../engine/events';
import { meetsRequirement, describeRequirement, applyOutcomes } from '../engine/conditions';
import TypeText from '../components/TypeText';
import { floatAtPointer, playSfx } from '../utils/fx';
import world from '../data/world.json';
import npcData from '../data/npcs.json';
import spellData from '../data/spells.json';
import type { EventChoice, GameState } from '../types';

// describeRequirement에 넘길 표시명 사전 — 회색 선택지의 "부족한 조건" 표기용
const STAT_NAMES: Record<string, string> = Object.fromEntries([
  ...Object.entries(world.subjects).map(([k, v]) => [k, v.name]),
  ...Object.entries(world.derived).map(([k, v]) => [k, v.name]),
]);
const NPC_NAMES: Record<string, string> = Object.fromEntries(npcData.npcs.map(n => [n.id, n.name]));
const SPELL_NAMES: Record<string, string> = Object.fromEntries((spellData.spells as { id: string; name: string }[]).map(s => [s.id, s.name]));

export default function EventScene() {
  const store = useGameStore();
  const { currentEventId, completeEvent, patch } = store;
  const [sceneIdx, setSceneIdx] = useState(0);
  const [resultTexts, setResultTexts] = useState<string[] | null>(null); // 선택 결과 나레이션

  const event = currentEventId ? getEvent(currentEventId) : null;
  if (!event) {
    // 데이터 불일치(삭제된 이벤트 id 등) — 조용히 복귀. 크래시보다 낫다.
    completeEvent();
    return null;
  }

  const scene = event.scenes[Math.min(sceneIdx, event.scenes.length - 1)];
  const isLast = sceneIdx >= event.scenes.length - 1;

  const choose = (choice: EventChoice) => {
    // GameStore는 GameState의 상위집합이므로 그대로 판정/적용에 사용
    const next = applyOutcomes(store as unknown as GameState, choice.outcomes);
    patch({
      stats: next.stats,
      npcAffinity: next.npcAffinity,
      flags: next.flags,
      housePoints: next.housePoints,
      galleons: next.galleons,
      inventory: next.inventory,
      scheduledEvents: next.scheduledEvents,
    });
    playSfx('statup');
    // 스탯 변화 플로팅 텍스트 (+2 ✨) — 상위 3개만, 화면이 어지럽지 않게
    choice.outcomes
      .flatMap(o => Object.entries(o.stats ?? {}))
      .slice(0, 3)
      .forEach(([k, v], i) => {
        const name = STAT_NAMES[k] ?? k;
        setTimeout(() => floatAtPointer(`${(v as number) > 0 ? '+' : ''}${v} ${name} ✨`), i * 220);
      });
    const texts = choice.outcomes.map(o => o.text).filter((t): t is string => Boolean(t));
    setResultTexts(texts.length > 0 ? texts : ['…']);
  };

  // 결과 표시 단계
  if (resultTexts) {
    return (
      <div className="scene" style={{ justifyContent: 'center' }}>
        <h2>📜 {event.title}</h2>
        <div className="parchment">
          {resultTexts.map((t, i) => <p key={i}><TypeText text={t} /></p>)}
        </div>
        <button onClick={completeEvent} style={{ alignSelf: 'center' }}>계속 ▶</button>
      </div>
    );
  }

  return (
    <div className="scene" style={{ justifyContent: 'center' }}>
      <h2>📜 {event.title}</h2>
      <div className="parchment">
        {scene.speaker && <p style={{ fontWeight: 700, marginBottom: 4 }}>{scene.speaker}</p>}
        <p><TypeText key={sceneIdx} text={scene.text} /></p>
      </div>

      {/* 타이핑 끝나기 전에도 버튼은 보이되, 눌러서 스킵하고 진행하는 흐름을 방해하지 않게 항상 노출 */}
      {scene.choices && scene.choices.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {scene.choices.map((c, i) => {
            const ok = meetsRequirement(store as unknown as GameState, c.requirement);
            return (
              <button
                key={i}
                disabled={!ok}
                onClick={() => choose(c)}
                style={{ textAlign: 'left', opacity: ok ? 1 : 0.45 }}
              >
                {c.text}
                {/* 조건 미달 선택지: 회색 + 조건 표시 — "다음엔 저걸 찍어야지"를 만드는 장치 */}
                {!ok && c.requirement && (
                  <div style={{ fontSize: '0.8rem', color: '#c0392b' }}>
                    🔒 {describeRequirement(c.requirement, STAT_NAMES, NPC_NAMES, SPELL_NAMES)}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <button
          onClick={() => {
            if (isLast) { completeEvent(); return; }
            setSceneIdx(sceneIdx + 1);
          }}
          style={{ alignSelf: 'center' }}
        >
          {isLast ? '계속 ▶' : '다음 ▶'}
        </button>
      )}
    </div>
  );
}
