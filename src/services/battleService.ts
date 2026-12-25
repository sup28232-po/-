import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseReady } from './firebase';
import type {
  BattleDirection,
  BattlePlayerState,
  BattleRoom,
  BattleRoomEvent,
  BattleRuleType,
  LeaderboardEntry,
} from '../types';
import { generateRoomCode } from '../utils/battleEngine';

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export async function createOnlineBattleRoom(params: {
  mode: 'duel-1v1' | 'multiplayer-brawl';
  rule: BattleRuleType;
  direction: BattleDirection;
  initialHp?: number;
  host: {
    uid: string;
    displayName: string;
    photoURL?: string;
    avatarId?: string;
    rp: number;
  };
}): Promise<BattleRoom> {
  if (!isFirebaseReady || !db) {
    throw new Error('Firebase 尚未連線，無法建立線上對戰房間。');
  }

  const roomCode = generateRoomCode();
  const now = Date.now();
  const initialHp = params.rule === 'hp-ko' ? params.initialHp ?? 100 : 0;
  const maxPlayers = params.mode === 'duel-1v1' ? 2 : 8;

  const hostPlayer: BattlePlayerState = {
    uid: params.host.uid,
    displayName: params.host.displayName,
    photoURL: params.host.photoURL,
    avatarId: params.host.avatarId || 'blade',
    rp: params.host.rp,
    hp: initialHp,
    maxHp: initialHp,
    totalDamage: 0,
    correctCount: 0,
    wrongCount: 0,
    combo: 0,
    maxCombo: 0,
    lastDamage: 0,
    lastHitAt: 0,
    isEliminated: false,
    joinedAt: now,
  };

  const room: BattleRoom = {
    roomCode,
    mode: params.mode,
    rule: params.rule,
    direction: params.direction,
    hostUid: params.host.uid,
    status: 'waiting',
    seed: Math.floor(Math.random() * 1_000_000),
    maxPlayers,
    initialHp,
    createdAt: now,
    players: {
      [params.host.uid]: hostPlayer,
    },
  };

  const roomRef = doc(db, 'battleRooms', roomCode);
  await setDoc(roomRef, stripUndefined(room));
  return room;
}

export async function joinOnlineBattleRoom(
  rawCode: string,
  player: {
    uid: string;
    displayName: string;
    photoURL?: string;
    avatarId?: string;
    rp: number;
  }
): Promise<BattleRoom> {
  if (!isFirebaseReady || !db) {
    throw new Error('Firebase 尚未連線，無法加入線上房間。');
  }

  const roomCode = rawCode.trim().toUpperCase();
  if (!roomCode) {
    throw new Error('請輸入 6 位數房間代碼');
  }

  const roomRef = doc(db, 'battleRooms', roomCode);
  const snap = await getDoc(roomRef);
  if (!snap.exists()) {
    throw new Error(`找不到房間「${roomCode}」，請確認房號是否輸入正確。`);
  }

  const room = snap.data() as BattleRoom;
  if (room.status === 'finished') {
    throw new Error('這場對戰已經結束，請建立新房間或加入其他房間。');
  }

  const alreadyIn = Boolean(room.players[player.uid]);
  const playerCount = Object.keys(room.players).length;

  if (!alreadyIn && playerCount >= room.maxPlayers) {
    throw new Error(`此房間已滿（上限 ${room.maxPlayers} 人）。`);
  }

  if (!alreadyIn) {
    const newPlayer: BattlePlayerState = {
      uid: player.uid,
      displayName: player.displayName,
      photoURL: player.photoURL,
      avatarId: player.avatarId || 'blade',
      rp: player.rp,
      hp: room.initialHp,
      maxHp: room.initialHp,
      totalDamage: 0,
      correctCount: 0,
      wrongCount: 0,
      combo: 0,
      maxCombo: 0,
      lastDamage: 0,
      lastHitAt: 0,
      isEliminated: false,
      joinedAt: Date.now(),
    };
    await updateDoc(roomRef, {
      [`players.${player.uid}`]: stripUndefined(newPlayer),
    });
    return {
      ...room,
      players: {
        ...room.players,
        [player.uid]: newPlayer,
      },
    };
  }

  return room;
}

export function subscribeBattleRoom(
  roomCode: string,
  onRoom: (room: BattleRoom | null) => void,
  onError: (err: Error) => void
): () => void {
  if (!isFirebaseReady || !db) {
    onError(new Error('Firebase 尚未連線'));
    return () => {};
  }
  const roomRef = doc(db, 'battleRooms', roomCode.trim().toUpperCase());
  return onSnapshot(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snap.data() as BattleRoom);
    },
    (err) => {
      onError(err);
    }
  );
}

export async function startOnlineBattleRoom(roomCode: string): Promise<void> {
  if (!isFirebaseReady || !db) return;
  const roomRef = doc(db, 'battleRooms', roomCode);
  await updateDoc(roomRef, {
    status: 'playing',
    startedAt: Date.now(),
  });
}

export async function recordOnlineBattleHit(params: {
  room: BattleRoom;
  attackerUid: string;
  attackerState: BattlePlayerState;
  damageDealt: number;
  selfDamage?: number;
  event?: BattleRoomEvent;
}): Promise<void> {
  if (!isFirebaseReady || !db) return;
  const { room, attackerUid, attackerState, damageDealt, selfDamage = 0, event } = params;
  const roomRef = doc(db, 'battleRooms', room.roomCode);

  const finalAttackerState = { ...attackerState };
  const updates: Record<string, unknown> = {};

  if (room.mode === 'duel-1v1' && room.rule === 'hp-ko' && selfDamage > 0) {
    finalAttackerState.hp = Math.max(0, finalAttackerState.hp - selfDamage);
    if (finalAttackerState.hp <= 0) {
      finalAttackerState.isEliminated = true;
      const opponent = Object.values(room.players).find((p) => p.uid !== attackerUid);
      updates.status = 'finished';
      updates.finishedAt = Date.now();
      if (opponent) {
        updates.winnerUid = opponent.uid;
      }
    }
  }

  updates[`players.${attackerUid}`] = stripUndefined(finalAttackerState);

  if (event) {
    updates.lastEvent = stripUndefined(event);
  }

  // In 1v1 HP KO mode, deduct damage from the opponent's HP
  if (room.mode === 'duel-1v1' && room.rule === 'hp-ko' && damageDealt > 0) {
    const opponent = Object.values(room.players).find((p) => p.uid !== attackerUid);
    if (opponent) {
      const nextHp = Math.max(0, opponent.hp - damageDealt);
      updates[`players.${opponent.uid}.hp`] = nextHp;
      if (nextHp <= 0) {
        updates[`players.${opponent.uid}.isEliminated`] = true;
        updates.status = 'finished';
        updates.finishedAt = Date.now();
        updates.winnerUid = attackerUid;
      }
    }
  }

  await updateDoc(roomRef, updates);
}

export async function finishOnlineBattleRoom(
  roomCode: string,
  winnerUid?: string
): Promise<void> {
  if (!isFirebaseReady || !db) return;
  const roomRef = doc(db, 'battleRooms', roomCode);
  const payload: Record<string, unknown> = {
    status: 'finished',
    finishedAt: Date.now(),
  };
  if (winnerUid) {
    payload.winnerUid = winnerUid;
  }
  await updateDoc(roomRef, payload);
}

export async function upsertLeaderboardEntry(entry: LeaderboardEntry): Promise<void> {
  if (!isFirebaseReady || !db) return;
  const ref = doc(db, 'leaderboard', entry.uid);
  await setDoc(ref, stripUndefined(entry), { merge: true });
}

export function subscribeTopLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (err: Error) => void,
  maxRows = 50
): () => void {
  if (!isFirebaseReady || !db) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'leaderboard'), orderBy('rp', 'desc'), limit(maxRows));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as LeaderboardEntry);
      onData(rows);
    },
    (err) => {
      onError(err);
    }
  );
}
