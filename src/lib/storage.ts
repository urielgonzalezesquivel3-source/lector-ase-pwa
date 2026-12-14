import {
  createDefaultCasilleroPegs,
  WELCOME_SAMPLE_PUENTE,
} from '../data/fieldProtocolData';
import { dstr, hashCardId, parseCards } from './aseParser';
import type {
  CachedLibrary,
  CasilleroState,
  DriveSettings,
  ExpressCaptureItem,
  FieldTrackerState,
  ReaderUIPrefs,
  ReadingStoreState,
  SpacedCard,
} from '../types/ase';

const memFallback: Record<string, unknown> = {};

export function lsGet<T>(key: string, defaultValue: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw) as T;
  } catch {
    // fallback to memory if private mode blocks storage
  }
  return key in memFallback ? (memFallback[key] as T) : defaultValue;
}

export function lsSet<T>(key: string, value: T): void {
  memFallback[key] = value;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

export function randomId(len = 8): string {
  return Math.random()
    .toString(36)
    .slice(2, 2 + len);
}

/* ---------- UI Preferences (compatible with `ase.ui`) ---------- */

export const DEFAULT_UI_PREFS: ReaderUIPrefs = {
  size: 19,
  sans: false,
  lh: 1.7,
  theme: 'dark',
  tab: 'lector',
  space: 'lector',
  fieldTab: 'protocolo',
};

export function loadUIPrefs(): ReaderUIPrefs {
  const saved = lsGet<Partial<ReaderUIPrefs>>('ase.ui', {});
  const size = Math.min(30, Math.max(14, Number(saved.size) || 19));
  const lh = [1.5, 1.7, 1.9].includes(Number(saved.lh)) ? Number(saved.lh) : 1.7;
  const theme =
    saved.theme === 'sepia' || saved.theme === 'light' || saved.theme === 'dark'
      ? saved.theme
      : 'dark';
  return {
    ...DEFAULT_UI_PREFS,
    ...saved,
    size,
    lh,
    theme,
  };
}

export function saveUIPrefs(prefs: ReaderUIPrefs): void {
  lsSet('ase.ui', { ...prefs, ts: Date.now() });
}

/* ---------- Drive Settings (strictly local, NEVER hardcoded) ---------- */

export const DEFAULT_DRIVE_SETTINGS: DriveSettings = {
  scriptUrl: '',
  secretToken: '',
  lastSyncAt: null,
};

export function loadDriveSettings(): DriveSettings {
  const s = lsGet<Partial<DriveSettings>>('ase.settings', {});
  return {
    scriptUrl: String(s.scriptUrl || '').trim(),
    secretToken: String(s.secretToken || '').trim(),
    lastSyncAt: s.lastSyncAt || null,
    folderFound: s.folderFound,
  };
}

export function saveDriveSettings(settings: DriveSettings): void {
  lsSet('ase.settings', {
    scriptUrl: settings.scriptUrl.trim(),
    secretToken: settings.secretToken.trim(),
    lastSyncAt: settings.lastSyncAt,
    folderFound: settings.folderFound,
  });
}

/* ---------- Reading Library Cache (`ase.docsCache`) ---------- */

export function loadCachedLibrary(): CachedLibrary {
  const cached = lsGet<CachedLibrary | null>('ase.docsCache', null);
  if (cached && cached.order && cached.order.length > 0) {
    return cached;
  }
  return {
    readings: {
      'ASE-L000': {
        id: 'ASE-L000',
        title: 'PUENTE_VIVO_ASE · Bienvenida Offline',
        raw: WELCOME_SAMPLE_PUENTE,
        puente: true,
      },
    },
    order: ['ASE-L000'],
    retroDoc: null,
    nodes: [],
  };
}

export function saveCachedLibrary(lib: CachedLibrary): void {
  lsSet('ase.docsCache', lib);
}

/* ---------- Per-Reading Highlights, Notes & Recall (`ase.lect.<ID>`) ---------- */

export function createEmptyReadingStore(): ReadingStoreState {
  return {
    hl: [],
    recall: '',
    pos: 0,
    marked: [],
    cardRes: {},
    entryId: randomId(8),
    savedAt: null,
    lastTitle: '',
    sims: {},
    ts: 0,
  };
}

export function loadReadingStore(readingId: string): ReadingStoreState {
  let stored = lsGet<ReadingStoreState | null>(`ase.lect.${readingId}`, null);
  // Legacy compatibility: ASE-L018 was historically backed up under ASE-L99
  if (!stored && readingId === 'ASE-L018') {
    stored = lsGet<ReadingStoreState | null>('ase.lect.ASE-L99', null);
  }
  if (!stored) return createEmptyReadingStore();
  return {
    ...createEmptyReadingStore(),
    ...stored,
    hl: Array.isArray(stored.hl) ? stored.hl : [],
    marked: Array.isArray(stored.marked) ? stored.marked : [],
    cardRes: stored.cardRes || {},
    pos: Number(stored.pos) || 0,
  };
}

export function saveReadingStore(readingId: string, state: ReadingStoreState): ReadingStoreState {
  // Siempre posterior a la versión de la que parte, aunque el reloj de otro equipo vaya adelantado.
  const next = { ...state, ts: Math.max(Date.now(), (state.ts || 0) + 1) };
  lsSet(`ase.lect.${readingId}`, next);
  return next;
}

/* ---------- Spaced Repetition Flashcards (`ase.cards`) ---------- */

export function loadCardsDb(): Record<string, SpacedCard> {
  return lsGet<Record<string, SpacedCard>>('ase.cards', {});
}

export function saveCardsDb(cards: Record<string, SpacedCard>): void {
  lsSet('ase.cards', cards);
}

export function syncReadingCardsToDb(
  readingId: string,
  tarjetasRaw: string
): Record<string, SpacedCard> {
  const db = loadCardsDb();
  // La lectura de bienvenida es una demostración: sus tarjetas no se mezclan con las tuyas.
  if (readingId === 'ASE-L000' || !tarjetasRaw || !tarjetasRaw.trim()) return db;

  const today = dstr(new Date());
  let changed = false;
  Object.keys(db).forEach((id) => {
    if (db[id].lect === 'ASE-L000') {
      delete db[id];
      changed = true;
    }
  });
  parseCards(tarjetasRaw).forEach((c) => {
    const id = hashCardId(`${readingId}|${c.front}`);
    if (!db[id]) {
      db[id] = {
        id,
        lect: readingId,
        label: c.label || '',
        front: c.front,
        back: c.back,
        box: 0,
        due: today,
        seen: false,
        lapses: 0,
        u: Date.now(),
      };
      changed = true;
    }
  });
  if (changed) saveCardsDb(db);
  return db;
}

/* ---------- Espacio B: Tracker, Casillero & Captura Express ---------- */

export function loadFieldTracker(): FieldTrackerState {
  const saved = lsGet<Partial<FieldTrackerState>>('ase.field.tracker', {});
  return {
    activeWeek: (saved.activeWeek as 1 | 2 | 3 | 4) || 1,
    customPlans: saved.customPlans || {},
    completedDays: saved.completedDays || {},
    notes: Array.isArray(saved.notes) ? saved.notes : [],
    ts: saved.ts || 0,
  };
}

export function saveFieldTracker(state: FieldTrackerState): FieldTrackerState {
  const next = { ...state, ts: Date.now() };
  lsSet('ase.field.tracker', next);
  return next;
}

export function computeStreak(completedDays: Record<string, number[]>): {
  current: number;
  totalDays: number;
} {
  const activeDates = Object.keys(completedDays)
    .filter((d) => Array.isArray(completedDays[d]) && completedDays[d].length > 0)
    .sort();
  if (!activeDates.length) return { current: 0, totalDays: 0 };

  const set = new Set(activeDates);
  const now = new Date();
  const today = dstr(now);
  const yestDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterday = dstr(yestDate);

  let cursor = set.has(today) ? now : set.has(yesterday) ? yestDate : null;
  let current = 0;
  while (cursor) {
    const key = dstr(cursor);
    if (!set.has(key)) break;
    current++;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return { current, totalDays: activeDates.length };
}

export function loadCasillero(): CasilleroState {
  const defaults = createDefaultCasilleroPegs();
  const saved = lsGet<Partial<CasilleroState> | null>('ase.field.casillero', null);
  if (!saved || !saved.pegs) {
    return { pegs: defaults, ts: 0 };
  }
  // Merge defaults with user overrides so all 0–9 and 00–100 exist
  const merged = { ...defaults };
  Object.keys(saved.pegs).forEach((k) => {
    if (saved.pegs && saved.pegs[k]) {
      merged[k] = {
        ...(defaults[k] || { num: k, consonants: '' }),
        ...saved.pegs[k],
      };
    }
  });
  return { pegs: merged, ts: saved.ts || 0 };
}

export function saveCasillero(state: CasilleroState): CasilleroState {
  const next = { ...state, ts: Date.now() };
  lsSet('ase.field.casillero', next);
  return next;
}

export function loadExpressCaptures(): ExpressCaptureItem[] {
  const list = lsGet<ExpressCaptureItem[]>('ase.field.captures', []);
  return Array.isArray(list) ? list : [];
}

export function saveExpressCaptures(items: ExpressCaptureItem[]): void {
  lsSet('ase.field.captures', items);
}

/* ---------- Full Local Backup Export / Import ---------- */

export function exportFullBackupJson(): string {
  const lectStates: Record<string, ReadingStoreState> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('ase.lect.')) {
        const id = k.slice('ase.lect.'.length);
        lectStates[id] = loadReadingStore(id);
      }
    }
  } catch {
    // ignore
  }
  return JSON.stringify(
    {
      app: 'lector-ase-pwa',
      version: 1,
      exportedAt: new Date().toISOString(),
      ui: loadUIPrefs(),
      lectStates,
      cards: loadCardsDb(),
      tracker: loadFieldTracker(),
      casillero: loadCasillero(),
      captures: loadExpressCaptures(),
    },
    null,
    2
  );
}

export function importFullBackupJson(rawJson: string): { importedReadings: number } {
  const data = JSON.parse(rawJson);
  if (!data || typeof data !== 'object') {
    throw new Error('Archivo JSON inválido.');
  }
  let importedReadings = 0;
  if (data.lectStates && typeof data.lectStates === 'object') {
    Object.keys(data.lectStates).forEach((id) => {
      lsSet(`ase.lect.${id}`, data.lectStates[id]);
      importedReadings++;
    });
  }
  if (data.cards && typeof data.cards === 'object') {
    saveCardsDb({ ...loadCardsDb(), ...data.cards });
  }
  if (data.tracker && typeof data.tracker === 'object') {
    saveFieldTracker(data.tracker);
  }
  if (data.casillero && data.casillero.pegs) {
    saveCasillero(data.casillero);
  }
  if (Array.isArray(data.captures)) {
    saveExpressCaptures(data.captures);
  }
  return { importedReadings };
}
