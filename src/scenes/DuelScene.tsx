// 결투 씬 — 학기말 토너먼트 3연전. 장착(4슬롯) → 턴제 전투 → 라운드 결과
import { useMemo, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { createDuel, playRound, BASIC_BOLT, resolveDuelSpell, type DuelState, type FoeConfig } from '../engine/duel';
import { duelableSpells } from '../engine/spells';
import { playSfx } from '../utils/fx';
import balance from '../data/balance.json';
import duelists from '../data/duelists.json';
import type { Spell } from '../types';

const EQUIP_SLOTS = balance.duel.equipSlots;

type Step = 'equip' | 'fight' | 'roundEnd';

export default function DuelScene() {
  const store = useGameStore();
  const { stats, knownSpells, term, tournamentRound, tournamentWins, recordDuelRound } = store;

  // 이번 학기 토너먼트 상대 목록
  const foes = (duelists.tournaments as Record<string, FoeConfig[]>)[String(term)];
  const foe = foes[Math.min(tournamentRound, foes.length - 1)];

  // 장착 가능 주문 (기본 불꽃은 항상 후보)
  const available: Spell[] = useMemo(() => [BASIC_BOLT, ...duelableSpells(knownSpells)], [knownSpells]);
  const [equipped, setEquipped] = useState<string[]>(() => available.slice(0, EQUIP_SLOTS).map(s => s.id));
  const [step, setStep] = useState<Step>('equip');
  const [duel, setDuel] = useState<DuelState | null>(null);

  const toggleEquip = (id: string) => {
    setEquipped(prev =>
      prev.includes(id) ? prev.filter(e => e !== id)
      : prev.length < EQUIP_SLOTS ? [...prev, id]
      : prev
    );
  };

  const startFight = () => {
    setDuel(createDuel(stats, equipped, foe, term));
    setStep('fight');
  };

  const cast = (spellId: string) => {
    if (!duel || duel.over) return;
    const foeWillSkip = duel.foe.stunned; // 기절한 상대는 이번 라운드를 흘려보냄 — 볼트 연출도 생략
    const next = playRound(duel, spellId);
    // 3D 배경 결투 무대에 볼트 연출 — 내 시전 즉시, 상대 시전은 반 박자 뒤
    playSfx('duel_cast');
    window.dispatchEvent(new CustomEvent('duel-cast', { detail: { side: 'player' } }));
    if (!next.over && !foeWillSkip) {
      setTimeout(() => {
        playSfx('duel_cast');
        window.dispatchEvent(new CustomEvent('duel-cast', { detail: { side: 'foe' } }));
      }, 450);
    }
    setDuel(next);
    if (next.over) {
      playSfx(next.playerWon ? 'win' : 'lose');
      setStep('roundEnd');
    }
  };

  // ---------- 장착 화면 ----------
  if (step === 'equip') {
    return (
      <div className="scene" style={{ justifyContent: 'center' }}>
        <h2>⚡ {term}학기 결투 토너먼트 — {tournamentRound + 1}라운드</h2>
        <p style={{ opacity: 0.85 }}>
          상대: {foe.icon} <strong>{foe.name}</strong>
          {tournamentWins > 0 && <span> · 현재 {tournamentWins}연승</span>}
        </p>
        <div className="panel">
          <p style={{ marginTop: 0 }}>주문 장착 ({equipped.length}/{EQUIP_SLOTS})</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {available.map(sp => (
              <button
                key={sp.id}
                onClick={() => toggleEquip(sp.id)}
                style={{
                  textAlign: 'left',
                  background: equipped.includes(sp.id) ? 'rgba(212,160,23,0.3)' : undefined,
                }}
              >
                <strong>{sp.name}</strong>
                <span style={{ fontSize: '0.8rem', opacity: 0.75 }}>
                  {' '}— {sp.duel!.type === 'attack'
                    ? `공격 ${sp.duel!.power}${sp.duel!.effect === 'pierce' ? ' (방패 관통)' : sp.duel!.effect === 'drain' ? ' (흡수)' : ''}`
                    : sp.duel!.type === 'shield' ? '방어/카운터'
                    : sp.duel!.type === 'heal' ? `회복 ${sp.duel!.power}`
                    : `방해 (${sp.duel!.effect === 'stun' ? '기절' : '무장해제'})`}
                  {' '}· 명중 {Math.round(sp.duel!.accuracy * 100)}%
                </span>
              </button>
            ))}
          </div>
        </div>
        <button disabled={equipped.length === 0} onClick={startFight} style={{ alignSelf: 'center', fontSize: '1.1rem' }}>
          결투 개시!
        </button>
      </div>
    );
  }

  // ---------- 전투/결과 화면 ----------
  if (!duel) return null;
  const hpBar = (cur: number, max: number, color: string) => (
    <span style={{ display: 'inline-block', width: 120, height: 10, background: 'rgba(255,255,255,0.15)', borderRadius: 5, verticalAlign: 'middle' }}>
      <span style={{ display: 'block', height: '100%', borderRadius: 5, width: `${Math.max(0, (cur / max) * 100)}%`, background: color }} />
    </span>
  );

  return (
    <div className="scene">
      <h2>⚡ 결투 — {duel.foe.icon} {duel.foe.name}</h2>
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span>🧙 나 {hpBar(duel.player.hp, duel.player.maxHp, '#5a8f5a')} {duel.player.hp}/{duel.player.maxHp}
          {duel.player.shielded && ' 🛡️'}{duel.player.stunned && ' 💫'}{duel.player.disarmTurns > 0 && ' 🌀'}
        </span>
        <span>{duel.foe.icon} {duel.foe.name} {hpBar(duel.foe.hp, duel.foe.maxHp, '#a4392f')} {duel.foe.hp}/{duel.foe.maxHp}
          {duel.foe.shielded && ' 🛡️'}{duel.foe.stunned && ' 💫'}{duel.foe.disarmTurns > 0 && ' 🌀'}
        </span>
      </div>

      {/* 상대 텔레그래프 — 유형만 노출 (정확한 주문은 비밀). 방패로 카운터할지 판단하는 근거 */}
      {step === 'fight' && !duel.foe.stunned && (() => {
        const intent = resolveDuelSpell(duel.foeIntent)?.duel;
        const hint = !intent ? null
          : intent.type === 'attack' ? '⚔️ 상대의 지팡이 끝에 공격의 기운이 맺힌다'
          : intent.type === 'shield' ? '🛡️ 상대가 방어 자세를 잡는다'
          : intent.type === 'heal' ? '💚 상대가 숨을 고르며 회복을 준비한다'
          : '🌀 상대가 교란 주문을 중얼거리기 시작한다';
        return hint && (
          <div className="panel" style={{ fontSize: '0.85rem', borderColor: 'rgba(212,160,23,0.6)' }}>
            🔮 {hint}
          </div>
        );
      })()}

      {/* 전투 로그 — 최근 6줄 */}
      <div className="parchment" style={{ fontSize: '0.9rem', minHeight: 120 }}>
        {duel.log.slice(-6).map((l, i) => <div key={i}>{l}</div>)}
      </div>

      {step === 'fight' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
          {equipped.map(id => {
            const sp = resolveDuelSpell(id);
            if (!sp) return null;
            return (
              <button key={id} onClick={() => cast(id)}>
                {sp.name}
                <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>
                  {sp.duel!.type === 'attack'
                    ? `${sp.duel!.effect === 'pierce' ? '🗡️' : sp.duel!.effect === 'drain' ? '🩸' : '⚔️'} ${sp.duel!.power}`
                    : sp.duel!.type === 'shield' ? '🛡️ 카운터'
                    : sp.duel!.type === 'heal' ? `💚 ${sp.duel!.power}`
                    : sp.duel!.effect === 'stun' ? '💫 기절' : '🌀 무장해제'}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
          <h3>{duel.playerWon ? '🏆 라운드 승리!' : '💫 패배…'}</h3>
          {duel.playerWon
            ? <p>기숙사 점수 +{balance.duel.winHousePoints}{tournamentWins + 1 >= 3 ? ` — 그리고 우승 보너스 +${balance.duel.championHousePoints}!` : ''}</p>
            : <p>여기까지다. 하지만 관중석에서 박수가 나왔다 — 1학년치고 잘 싸웠다.</p>}
          <button onClick={() => recordDuelRound(duel.playerWon)}>
            {duel.playerWon && tournamentWins + 1 < 3 ? '다음 라운드 ▶' : '토너먼트 종료 ▶'}
          </button>
        </div>
      )}
    </div>
  );
}
