/**
 * Lo escrito en este equipo que Drive todavía no confirma, y la última versión
 * común de cada lectura. Con las dos cosas se puede subir al volver la señal sin
 * pisar lo que se haya hecho mientras tanto en otro equipo.
 */
import type { HighlightItem, ReadingStoreState } from '../types/ase';
import { loadReadingStore, lsGet, lsSet } from './storage';

const CLAVE_PENDIENTES = 'ase.pendientes';

/** `true` = la subida falló o quedó atrás: antes de subir hay que leer Drive y unir. */
export function leerPendientes(): Record<string, boolean> {
  return lsGet<Record<string, boolean>>(CLAVE_PENDIENTES, {});
}

export function marcarPendiente(id: string): void {
  if (id === 'ASE-L000') return; // la lectura de bienvenida es de demostración
  const actuales = leerPendientes();
  lsSet(CLAVE_PENDIENTES, { ...actuales, [id]: !!actuales[id] });
}

export function marcarAtrasados(): void {
  const ids = Object.keys(leerPendientes());
  lsSet(CLAVE_PENDIENTES, Object.fromEntries(ids.map((id) => [id, true])));
}

export function leerBase(id: string): ReadingStoreState | null {
  return lsGet<ReadingStoreState | null>(`ase.base.${id}`, null);
}

export function guardarBase(id: string, state: ReadingStoreState): void {
  lsSet(`ase.base.${id}`, state);
}

export function confirmarSubida(id: string, subido: ReadingStoreState): void {
  guardarBase(id, subido);
  if (loadReadingStore(id).ts !== subido.ts) return; // se editó mientras subía: sigue pendiente
  const resto = { ...leerPendientes() };
  delete resto[id];
  lsSet(CLAVE_PENDIENTES, resto);
}

export function tieneDatos(s: ReadingStoreState): boolean {
  return s.hl.length > 0 || !!s.recall.trim() || Object.keys(s.cardRes || {}).length > 0;
}

export function lecturasEnEsteEquipo(): string[] {
  const ids: string[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('ase.lect.')) ids.push(k.slice('ase.lect.'.length));
    }
  } catch {
    // almacenamiento bloqueado
  }
  return ids;
}

/* ---------- Unión de dos versiones a partir de la última común ---------- */

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function porId<T extends { id: string }>(lista: T[] | undefined): Record<string, T> {
  return Object.fromEntries((lista || []).map((x) => [x.id, x]));
}

/** Lo que este equipo cambió desde la base (incluido borrar) manda; lo demás sigue a Drive. */
function unirPorClave<T>(
  base: Record<string, T>,
  aqui: Record<string, T>,
  drive: Record<string, T>
): Record<string, T> {
  const out: Record<string, T> = {};
  new Set([...Object.keys(drive), ...Object.keys(aqui)]).forEach((k) => {
    const v = igual(aqui[k], base[k]) ? drive[k] : aqui[k];
    if (v !== undefined) out[k] = v;
  });
  return out;
}

/** Texto cambiado en los dos equipos: se conservan las dos versiones. */
function unirTexto(base: string, aqui: string, drive: string, separador: string): string {
  if (aqui === base) return drive;
  if (drive === base || aqui.includes(drive)) return aqui;
  if (drive.includes(aqui)) return drive;
  return `${drive}${separador}${aqui}`;
}

/** Dos equipos pueden marcar el mismo fragmento: se juntan en un solo subrayado. */
function juntarEncimados(hl: HighlightItem[]): HighlightItem[] {
  const out: HighlightItem[] = [];
  [...hl]
    .sort((x, y) => x.b - y.b || x.s - y.s)
    .forEach((h) => {
      const previo = out[out.length - 1];
      if (!previo || previo.b !== h.b || h.s >= previo.e) {
        out.push(h);
        return;
      }
      out[out.length - 1] = {
        ...previo,
        e: Math.max(previo.e, h.e),
        text: h.e > previo.e ? previo.text + h.text.slice(previo.e - h.s) : previo.text,
        note: unirTexto('', h.note || '', previo.note || '', '\n'),
        tags: Array.from(new Set([...(previo.tags || []), ...(h.tags || [])])),
      };
    });
  return out;
}

export function unirEstados(
  base: ReadingStoreState | null,
  aqui: ReadingStoreState,
  drive: ReadingStoreState
): ReadingStoreState {
  const antes = porId(base?.hl);
  const mios = porId(aqui.hl);
  const suyos = porId(drive.hl);
  const hl = Object.values(unirPorClave(antes, mios, suyos)).map((h) => {
    const a = mios[h.id];
    const d = suyos[h.id];
    if (!a || !d) return h;
    return { ...h, note: unirTexto(antes[h.id]?.note || '', a.note || '', d.note || '', '\n') };
  });
  const sesion = aqui.savedAt && aqui.savedAt !== base?.savedAt ? aqui : drive;

  return {
    ...drive,
    ...aqui,
    hl: juntarEncimados(hl),
    recall: unirTexto(base?.recall || '', aqui.recall || '', drive.recall || '', '\n\n———\n\n'),
    marked: Object.values(
      unirPorClave(porId(base?.marked), porId(aqui.marked), porId(drive.marked))
    ),
    cardRes: unirPorClave(base?.cardRes || {}, aqui.cardRes || {}, drive.cardRes || {}),
    entryId: sesion.entryId,
    savedAt: sesion.savedAt,
    lastTitle: sesion.lastTitle,
    sims: { ...(drive.sims || {}), ...(aqui.sims || {}) },
    ts: Math.max(Date.now(), (drive.ts || 0) + 1, (aqui.ts || 0) + 1),
  };
}
