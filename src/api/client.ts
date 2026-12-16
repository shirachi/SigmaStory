import { CharacterAppearance, EquippedGear, InventoryEntry, PlayerClass, QuestProgress, StatAllocation } from '../sim/types';
import type { TierRanks, TierSp } from '../sim/progression';

export interface AuthUser {
  id: number;
  username: string;
  role: 'player' | 'admin';
}

export interface PlayerSavePayload {
  schemaVersion?: number;
  journal?: import('../sim/fieldJournal').FieldJournal;
  className: PlayerClass;
  appearance?: CharacterAppearance;
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  ap: number;
  sp?: number;
  stats: StatAllocation;
  skillRanks?: TierRanks;
  tierSp?: TierSp;
  skillLevels?: unknown;
  weaponStars: number;
  bossKills: number;
  totalKills: number;
  baseMaxHp: number;
  baseMaxMp: number;
  inventory: InventoryEntry[];
  equipped: EquippedGear;
  quests: QuestProgress[];
  x: number;
  y: number;
  z: number;
  updatedAt?: string;
}

export interface AdminPlayerRecord {
  id: number;
  username: string;
  role: 'player' | 'admin';
  createdAt?: string;
  save: PlayerSavePayload | null;
}

const TOKEN_KEY = 'become_sigma_auth_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchSession(): Promise<{ user: AuthUser; save: PlayerSavePayload | null } | null> {
  if (!getStoredToken()) return null;
  try {
    return await apiRequest<{ user: AuthUser; save: PlayerSavePayload | null }>('/api/auth/me');
  } catch {
    setStoredToken(null);
    return null;
  }
}

export async function registerAccount(
  username: string,
  password: string,
): Promise<{ user: AuthUser; save: PlayerSavePayload | null }> {
  const res = await apiRequest<{ token: string; user: AuthUser; save: PlayerSavePayload | null }>(
    '/api/auth/register',
    { method: 'POST', body: JSON.stringify({ username, password }) },
  );
  setStoredToken(res.token);
  return { user: res.user, save: res.save };
}

export async function loginAccount(
  username: string,
  password: string,
): Promise<{ user: AuthUser; save: PlayerSavePayload | null }> {
  const res = await apiRequest<{ token: string; user: AuthUser; save: PlayerSavePayload | null }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify({ username, password }) },
  );
  setStoredToken(res.token);
  return { user: res.user, save: res.save };
}

export async function logoutAccount(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
  }
  setStoredToken(null);
}

export async function saveCharacterToDb(payload: PlayerSavePayload): Promise<PlayerSavePayload | null> {
  if (!getStoredToken()) return null;
  const res = await apiRequest<{ ok: boolean; save: PlayerSavePayload }>('/api/save', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.save;
}

export async function fetchAdminPlayers(): Promise<AdminPlayerRecord[]> {
  const res = await apiRequest<{ players: AdminPlayerRecord[] }>('/api/admin/players');
  return res.players;
}

export async function adminUpdatePlayer(
  userId: number,
  patch: {
    className?: PlayerClass;
    level?: number;
    gold?: number;
    ap?: number;
    tierSp?: TierSp;
    inventory?: InventoryEntry[];
    equipped?: EquippedGear;
  },
): Promise<AdminPlayerRecord> {
  const res = await apiRequest<{ ok: boolean; player: AdminPlayerRecord }>(`/api/admin/players/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
  return res.player;
}

export async function adminDeletePlayer(userId: number): Promise<{ deletedId: number; username: string }> {
  return apiRequest<{ ok: boolean; deletedId: number; username: string }>(`/api/admin/players/${userId}`, {
    method: 'DELETE',
  });
}
