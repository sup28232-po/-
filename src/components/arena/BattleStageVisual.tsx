import React from 'react';
import { Crown, Flame, Sparkles, Zap } from 'lucide-react';
import { BOSS_AVATAR_IMAGE, getBattleAvatar } from '../../data/battleAvatars';
import type { BattlePlayerState, BattleRoomEvent } from '../../types';

interface SoloStageProps {
  variant: 'solo-boss';
  playerName: string;
  avatarId?: string;
  combo: number;
  wave: number;
  waveHp: number;
  waveMaxHp: number;
  hitKey: number;
  lastDamage?: number;
  lastSpeedTag?: string;
  isCrit?: boolean;
  wasWrong?: boolean;
}

interface DuelStageProps {
  variant: 'duel-1v1';
  leftPlayer: BattlePlayerState;
  rightPlayer?: BattlePlayerState;
  showHp: boolean;
  lastEvent?: BattleRoomEvent;
}

interface BrawlStageProps {
  variant: 'brawl';
  players: BattlePlayerState[];
  myUid: string;
  lastEvent?: BattleRoomEvent;
}

export type BattleStageVisualProps = SoloStageProps | DuelStageProps | BrawlStageProps;

function getAuraClass(combo: number): string {
  if (combo >= 10) {
    return 'ring-2 ring-teal-400 shadow-[0_0_28px_rgba(45,212,191,0.65)]';
  }
  if (combo >= 5) {
    return 'ring-2 ring-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.5)]';
  }
  return 'ring-1 ring-sky-500/40 shadow-lg';
}

export const BattleStageVisual: React.FC<BattleStageVisualProps> = (props) => {
  if (props.variant === 'solo-boss') {
    const hero = getBattleAvatar(props.avatarId);
    const wavePct = Math.max(0, Math.min(100, Math.round((props.waveHp / props.waveMaxHp) * 100)));
    const isAttacking = props.hitKey > 0 && !props.wasWrong && Boolean(props.lastDamage);

    return (
      <div className="relative overflow-hidden rounded-3xl border border-sky-500/30 bg-gradient-to-br from-[#081222] via-[#0E2038] to-[#081A24] p-4 text-white shadow-lg sm:p-5">
        {/* Background Cyber Grid Glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 22% 55%, rgba(56,189,248,0.45), transparent 48%), radial-gradient(circle at 78% 50%, rgba(20,184,166,0.4), transparent 48%)',
          }}
        />

        <div className="relative grid grid-cols-11 items-center gap-2 sm:gap-4">
          {/* Player Hero Model */}
          <div className="col-span-4 flex flex-col items-center text-center">
            <div
              key={`hero-${isAttacking ? props.hitKey : 'idle'}`}
              className={`relative h-22 w-22 overflow-hidden rounded-2xl bg-[#0B1526] transition sm:h-28 sm:w-28 ${getAuraClass(
                props.combo
              )} ${isAttacking ? 'animate-lunge-right' : 'animate-float-idle'}`}
            >
              <img
                src={hero.image}
                alt={hero.name}
                className="h-full w-full object-cover"
              />
              {props.combo >= 5 && (
                <div className="absolute right-1 bottom-1 flex items-center gap-0.5 rounded-md bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-extrabold text-teal-300 backdrop-blur">
                  <Flame className="h-3 w-3" />
                  {props.combo}
                </div>
              )}
            </div>
            <p className="mt-2 max-w-full truncate text-xs font-extrabold text-sky-100 sm:text-sm">
              {props.playerName}
            </p>
            <span className="text-[10px] font-semibold text-sky-300/80">{hero.name}</span>
          </div>

          {/* Center Energy Beam & Floating Crit Number */}
          <div className="relative col-span-3 flex h-24 flex-col items-center justify-center">
            {isAttacking && (
              <>
                <div
                  key={`beam-${props.hitKey}`}
                  className={`animate-beam-flash h-1.5 w-full rounded-full ${
                    props.isCrit
                      ? 'bg-gradient-to-r from-sky-400 via-white to-teal-300 shadow-[0_0_16px_rgba(45,212,191,0.9)]'
                      : 'bg-gradient-to-r from-sky-500 to-cyan-300 shadow-[0_0_10px_rgba(56,189,248,0.8)]'
                  }`}
                />
                <div
                  key={`dmg-${props.hitKey}`}
                  className="animate-dmg-pop pointer-events-none absolute flex flex-col items-center whitespace-nowrap"
                >
                  <span
                    className={`font-mono text-xl font-black tracking-tight sm:text-2xl ${
                      props.isCrit
                        ? 'text-teal-300 drop-shadow-[0_0_12px_rgba(45,212,191,0.9)]'
                        : 'text-sky-200 drop-shadow-[0_0_8px_rgba(56,189,248,0.8)]'
                    }`}
                  >
                    -{props.lastDamage?.toLocaleString()}
                  </span>
                  {props.lastSpeedTag && (
                    <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">
                      {props.isCrit ? '⚡ ' : ''}
                      {props.lastSpeedTag}
                    </span>
                  )}
                </div>
              </>
            )}

            {!isAttacking && (
              <div className="flex flex-col items-center gap-1 opacity-70">
                <span className="rounded-full border border-sky-400/30 bg-sky-950/60 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-sky-300">
                  VS
                </span>
              </div>
            )}
          </div>

          {/* Boss Model */}
          <div className="col-span-4 flex flex-col items-center text-center">
            <div
              key={`boss-${isAttacking ? props.hitKey : 'idle'}`}
              className={`relative h-22 w-22 overflow-hidden rounded-2xl bg-[#0B1526] ring-2 ring-cyan-400/50 shadow-[0_0_24px_rgba(6,182,212,0.35)] sm:h-28 sm:w-28 ${
                isAttacking ? 'animate-hit-shake' : 'animate-float-idle'
              }`}
            >
              <img
                src={BOSS_AVATAR_IMAGE}
                alt="冰川詞彙魔像"
                className="h-full w-full object-cover"
              />
              <span className="absolute top-1 left-1 rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-extrabold text-cyan-300">
                W{props.wave}
              </span>
            </div>
            <p className="mt-2 text-xs font-extrabold text-cyan-100 sm:text-sm">
              冰川詞彙魔像
            </p>
            <div className="mt-1 w-full max-w-32">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-teal-300 transition-all duration-300"
                  style={{ width: `${wavePct}%` }}
                />
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-cyan-200/80">
                {props.waveHp.toLocaleString()} / {props.waveMaxHp.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (props.variant === 'duel-1v1') {
    const leftHero = getBattleAvatar(props.leftPlayer.avatarId);
    const rightHero = getBattleAvatar(props.rightPlayer?.avatarId);
    const eventTs = props.lastEvent?.ts ?? 0;
    const leftJustHit = Boolean(props.lastEvent && props.lastEvent.uid === props.leftPlayer.uid);
    const rightJustHit = Boolean(
      props.lastEvent && props.rightPlayer && props.lastEvent.uid === props.rightPlayer.uid
    );

    const leftHpPct =
      props.leftPlayer.maxHp > 0
        ? Math.max(0, Math.round((props.leftPlayer.hp / props.leftPlayer.maxHp) * 100))
        : 100;
    const rightHpPct =
      props.rightPlayer && props.rightPlayer.maxHp > 0
        ? Math.max(0, Math.round((props.rightPlayer.hp / props.rightPlayer.maxHp) * 100))
        : 100;

    return (
      <div className="relative overflow-hidden rounded-3xl border border-sky-500/30 bg-gradient-to-br from-[#081222] via-[#0E2038] to-[#081A24] p-4 text-white shadow-lg sm:p-5">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 50%, rgba(56,189,248,0.45), transparent 45%), radial-gradient(circle at 80% 50%, rgba(45,212,191,0.45), transparent 45%)',
          }}
        />

        <div className="relative grid grid-cols-11 items-center gap-2 sm:gap-4">
          {/* Left Fighter (Me) */}
          <div className="col-span-4 flex flex-col items-center text-center">
            <div
              key={`left-${eventTs}`}
              className={`relative h-20 w-20 overflow-hidden rounded-2xl bg-[#0B1526] sm:h-26 sm:w-26 ${getAuraClass(
                props.leftPlayer.combo
              )} ${
                leftJustHit
                  ? 'animate-lunge-right'
                  : rightJustHit
                    ? 'animate-hit-shake'
                    : 'animate-float-idle'
              }`}
            >
              <img src={leftHero.image} alt={leftHero.name} className="h-full w-full object-cover" />
              <span className="absolute bottom-1 left-1 rounded bg-sky-600/90 px-1.5 py-0.5 text-[9px] font-bold">
                你
              </span>
            </div>
            <p className="mt-2 max-w-full truncate text-xs font-extrabold text-sky-100 sm:text-sm">
              {props.leftPlayer.displayName}
            </p>
            <p className="font-mono text-xs font-extrabold text-sky-300">
              {props.leftPlayer.totalDamage.toLocaleString()} DMG · 🔥{props.leftPlayer.combo}
            </p>
            {props.showHp && (
              <div className="mt-1 w-full max-w-32">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      leftHpPct > 35 ? 'bg-teal-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${leftHpPct}%` }}
                  />
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-slate-300">
                  {props.leftPlayer.hp} HP
                </p>
              </div>
            )}
          </div>

          {/* Center Clash */}
          <div className="relative col-span-3 flex h-24 flex-col items-center justify-center">
            {props.lastEvent ? (
              <>
                <div
                  key={`duel-beam-${eventTs}`}
                  className="animate-beam-flash h-1.5 w-full rounded-full bg-gradient-to-r from-sky-400 via-white to-teal-300 shadow-[0_0_16px_rgba(56,189,248,0.9)]"
                />
                <div
                  key={`duel-dmg-${eventTs}`}
                  className="animate-dmg-pop pointer-events-none absolute flex flex-col items-center whitespace-nowrap"
                >
                  <span className="font-mono text-lg font-black text-teal-300 drop-shadow-[0_0_10px_rgba(45,212,191,0.9)] sm:text-xl">
                    +{props.lastEvent.damage.toLocaleString()}
                  </span>
                  <span className="rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                    {props.lastEvent.playerName} · {props.lastEvent.speedTag}
                  </span>
                </div>
              </>
            ) : (
              <span className="rounded-full border border-sky-400/40 bg-sky-950/70 px-3 py-1 text-xs font-black tracking-widest text-sky-200">
                VS
              </span>
            )}
          </div>

          {/* Right Fighter (Opponent) */}
          <div className="col-span-4 flex flex-col items-center text-center">
            {props.rightPlayer ? (
              <>
                <div
                  key={`right-${eventTs}`}
                  className={`relative h-20 w-20 overflow-hidden rounded-2xl bg-[#0B1526] sm:h-26 sm:w-26 ${getAuraClass(
                    props.rightPlayer.combo
                  )} ${
                    rightJustHit
                      ? 'animate-lunge-left'
                      : leftJustHit
                        ? 'animate-hit-shake'
                        : 'animate-float-idle'
                  }`}
                >
                  <img
                    src={rightHero.image}
                    alt={rightHero.name}
                    className="h-full w-full -scale-x-100 object-cover"
                  />
                </div>
                <p className="mt-2 max-w-full truncate text-xs font-extrabold text-teal-100 sm:text-sm">
                  {props.rightPlayer.displayName}
                </p>
                <p className="font-mono text-xs font-extrabold text-teal-300">
                  {props.rightPlayer.totalDamage.toLocaleString()} DMG · 🔥{props.rightPlayer.combo}
                </p>
                {props.showHp && (
                  <div className="mt-1 w-full max-w-32">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          rightHpPct > 35 ? 'bg-sky-400' : 'bg-rose-500'
                        }`}
                        style={{ width: `${rightHpPct}%` }}
                      />
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-300">
                      {props.rightPlayer.hp} HP
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-dashed border-sky-500/40 bg-slate-900/50 text-xs text-slate-400 sm:h-26 sm:w-26">
                等待對手
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MULTIPLAYER BRAWL STAGE (2–8 Players Raid Arena!)
  const eventTs = props.lastEvent?.ts ?? 0;
  return (
    <div className="relative overflow-hidden rounded-3xl border border-sky-500/30 bg-gradient-to-br from-[#081222] via-[#0E2038] to-[#081A24] p-4 text-white shadow-lg sm:p-5">
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 25%, rgba(20,184,166,0.45), transparent 55%)',
        }}
      />

      {/* Top Central Raid Core & Live Broadcast */}
      <div className="relative mb-4 flex flex-col items-center justify-between gap-3 border-b border-sky-500/20 pb-3.5 sm:flex-row">
        <div className="flex items-center gap-3">
          <div
            key={`core-${eventTs}`}
            className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl ring-2 ring-cyan-400/60 shadow-[0_0_20px_rgba(34,211,238,0.4)] ${
              props.lastEvent ? 'animate-hit-shake' : 'animate-float-idle'
            }`}
          >
            <img src={BOSS_AVATAR_IMAGE} alt="無限大亂鬥核心" className="h-full w-full object-cover" />
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              無限大亂鬥 · 全場即時戰況 ({props.players.length} 人參戰)
            </p>
            {props.lastEvent ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-sky-100">
                <Zap className="h-3.5 w-3.5 text-teal-300" />
                <strong>{props.lastEvent.playerName}</strong> 轟出{' '}
                <span className="font-mono font-black text-teal-300">
                  +{props.lastEvent.damage.toLocaleString()} DMG
                </span>
                <span className="rounded bg-sky-900/80 px-1.5 py-0.5 text-[10px] text-sky-200">
                  {props.lastEvent.speedTag} · {props.lastEvent.combo} 連擊
                </span>
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-300">
                誰回答越快、連對越多，角色就會覺醒發光衝上第 1 名！
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Fighters Grid (2–8 character models) */}
      <div className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {props.players.map((p, idx) => {
          const hero = getBattleAvatar(p.avatarId);
          const isMe = p.uid === props.myUid;
          const justHit = Boolean(props.lastEvent && props.lastEvent.uid === p.uid);

          return (
            <div
              key={p.uid}
              className={`relative flex items-center gap-2.5 rounded-2xl border p-2.5 transition ${
                isMe
                  ? 'border-sky-400/70 bg-sky-950/60'
                  : 'border-slate-700/70 bg-slate-900/60'
              }`}
            >
              <div
                key={`brawl-${p.uid}-${justHit ? eventTs : 'idle'}`}
                className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#0B1526] ${getAuraClass(
                  p.combo
                )} ${justHit ? 'animate-lunge-right' : ''}`}
              >
                <img src={hero.image} alt={hero.name} className="h-full w-full object-cover" />
                {idx === 0 && (
                  <span className="absolute -top-0.5 -left-0.5 rounded-br-lg bg-sky-500 p-0.5 text-white">
                    <Crown className="h-3 w-3" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold text-white">
                  #{idx + 1} {p.displayName} {isMe && '(你)'}
                </p>
                <p className="font-mono text-xs font-extrabold text-teal-300">
                  {p.totalDamage.toLocaleString()}
                </p>
                <p className="flex items-center gap-1 text-[10px] text-sky-200/80">
                  <Flame className="h-3 w-3 text-teal-400" />
                  {p.combo} 連擊 · 對 {p.correctCount}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
