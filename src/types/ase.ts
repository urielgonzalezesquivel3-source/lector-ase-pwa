export type ReadingTheme = 'dark' | 'sepia' | 'light';

export type AppSpace = 'lector' | 'campo' | 'ajustes';

export type ReaderTab = 'retro' | 'lector' | 'pistas' | 'recuerdo' | 'tarjetas';

export type FieldTab = 'protocolo' | 'tracker' | 'casillero' | 'captura';

export interface MdBlock {
  t: 'p' | 'h' | 'li' | 'q' | 'tbl';
  text: string;
  l?: number;
  m?: string;
  rows?: string[][];
}

export interface ParsedReading {
  id: string;
  pid: string;
  title: string;
  sub: string;
  cuerpo: string;
  pistas: string;
  resumen?: string;
  escenarios: string;
  tarjetas: string;
  retro: string;
  preguntas: string;
  puente?: boolean;
  found: string[];
  raw: string;
  url?: string;
  mod?: string;
  md: MdBlock[];
}

export interface HighlightItem {
  id: string;
  b: number;
  s: number;
  e: number;
  text: string;
  note: string;
  tags: string[];
  pCode?: string;
  t: number;
}

export interface CardSessionResult {
  front: string;
  rating: 'good' | 'hard' | 'again';
  ans: string;
}

export interface MarkedCardItem {
  id: string;
  front: string;
  rating: 'good' | 'hard' | 'again';
  ans: string;
}

export interface ReadingStoreState {
  hl: HighlightItem[];
  recall: string;
  pos: number;
  marked: MarkedCardItem[];
  cardRes?: Record<string, CardSessionResult>;
  entryId: string;
  savedAt: string | null;
  lastTitle?: string;
  sims: Record<string, { turns: unknown[] }>;
  ts: number;
}

export interface SpacedCard {
  id: string;
  lect: string;
  label: string;
  front: string;
  back: string;
  box: number;
  due: string;
  seen: boolean;
  lapses: number;
  u?: number;
}

export interface ReaderUIPrefs {
  size: number;
  sans: boolean;
  lh: number;
  theme: ReadingTheme;
  cur?: string;
  tab?: ReaderTab;
  space?: AppSpace;
  fieldTab?: FieldTab;
  latest?: string;
  ts?: number;
}

export interface DriveSettings {
  scriptUrl: string;
  secretToken: string;
  lastSyncAt: string | null;
  folderFound?: boolean;
}

export interface DriveReadingRef {
  id: string;
  fileId: string;
  title: string;
  modifiedTime: string;
  viewUrl?: string;
  puente?: boolean;
}

export interface CachedLibrary {
  readings: Record<
    string,
    {
      id: string;
      title: string;
      raw: string;
      url?: string;
      mod?: string;
      puente?: boolean;
    }
  >;
  order: string[];
  retroDoc?: {
    text: string;
    modifiedTime?: string;
    viewUrl?: string;
  } | null;
  nodes?: string[];
}

/* ---------- ESPACIO B: MODO CAMPO Y RETENCIÓN ---------- */

export interface ProtocolPhase {
  id: 'F0' | 'F1' | 'F2' | 'F3' | 'F4';
  code: string;
  title: string;
  window: string;
  focoMental: string;
  conductaClave: string[];
  senalDePaso: string;
  errorAEvitar: string;
}

export interface WeekPlanConfig {
  week: 1 | 2 | 3 | 4;
  phases: string;
  title: string;
  ifCondition: string;
  thenAction: string;
  dailyGoal: string;
}

export interface FieldTrackerNote {
  id: string;
  date: string;
  week: 1 | 2 | 3 | 4;
  text: string;
  createdAt: number;
}

export interface FieldTrackerState {
  activeWeek: 1 | 2 | 3 | 4;
  customPlans: Record<number, { ifCondition: string; thenAction: string }>;
  /** Keyed by YYYY-MM-DD -> week number completed */
  completedDays: Record<string, number[]>;
  notes: FieldTrackerNote[];
  ts: number;
}

export interface PhoneticPeg {
  num: string;
  consonants: string;
  word: string;
  image: string;
  action: string;
}

export interface CasilleroState {
  pegs: Record<string, PhoneticPeg>;
  ts: number;
}

export interface ExpressCaptureItem {
  id: string;
  createdAt: number;
  alias: string;
  context: string;
  keyFacts: [string, string, string];
  signalObserved: string;
}
