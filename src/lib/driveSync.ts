import type {
  DriveReadingRef,
  DriveSettings,
  ReadingStoreState,
  SpacedCard,
} from '../types/ase';
import {
  loadCardsDb,
  loadReadingStore,
  lsSet,
  saveCardsDb,
} from './storage';
import {
  confirmarSubida,
  guardarBase,
  leerBase,
  leerPendientes,
  lecturasEnEsteEquipo,
  marcarPendiente,
  tieneDatos,
  unirEstados,
} from './pendientes';

export interface DriveSyncResponse {
  ok: boolean;
  error?: string;
  folderName?: string;
  folderId?: string;
  appDataCount?: number;
  readings?: DriveReadingRef[];
  activeReading?: {
    id: string;
    fileId: string;
    title: string;
    content: string;
    modifiedTime: string;
    viewUrl?: string;
    puente?: boolean;
  } | null;
  retroDoc?: {
    title: string;
    content: string;
    modifiedTime?: string;
    viewUrl?: string;
  } | null;
  nodosDoc?: {
    title: string;
    content: string;
  } | null;
  appData?: Record<string, string>;
  savedFile?: {
    id: string;
    title: string;
    viewUrl?: string;
  };
}

function assertSettings(settings: DriveSettings): { url: string; token: string } {
  const url = settings.scriptUrl.trim();
  const token = settings.secretToken.trim();
  if (!url) {
    throw new Error('Configura primero la URL de Google Apps Script en Ajustes.');
  }
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/i.test(url)) {
    throw new Error(
      'La URL de Apps Script debe comenzar con https://script.google.com/macros/s/... y terminar en /exec.'
    );
  }
  if (!token) {
    throw new Error('Ingresa tu SECRET_TOKEN en Ajustes.');
  }
  return { url, token };
}

/**
 * Calls Google Apps Script using Content-Type: text/plain;charset=utf-8
 * so browsers treat it as a CORS simple request (no OPTIONS preflight, which GAS blocks).
 */
async function callAppsScript(
  settings: DriveSettings,
  payload: Record<string, unknown>
): Promise<DriveSyncResponse> {
  const { url, token } = assertSettings(settings);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      ...payload,
      token,
    }),
    redirect: 'follow',
    // Sin límite, una petición colgada por mala señal dejaría detenidas las siguientes.
    signal: AbortSignal.timeout?.(90000),
  });

  if (!res.ok) {
    throw new Error(`Apps Script respondió con HTTP ${res.status}.`);
  }

  const text = await res.text();
  let json: DriveSyncResponse;
  try {
    json = JSON.parse(text) as DriveSyncResponse;
  } catch {
    throw new Error(
      'La respuesta no fue JSON válido. Verifica en Apps Script que "Quién tiene acceso" esté en "Cualquier persona".'
    );
  }

  if (!json.ok) {
    throw new Error(json.error || 'Error desconocido en Apps Script.');
  }
  return json;
}

export async function testDriveConnection(settings: DriveSettings): Promise<DriveSyncResponse> {
  return callAppsScript(settings, { action: 'ping' });
}

export async function syncLatestReadingFromDrive(
  settings: DriveSettings
): Promise<DriveSyncResponse> {
  const resp = await callAppsScript(settings, {
    action: 'sync_latest',
    includeAppData: true,
  });
  if (resp.appData) {
    mergeCloudAppDataIntoLocal(resp.appData);
  }
  return resp;
}

export async function fetchSpecificDriveReading(
  settings: DriveSettings,
  fileId: string,
  readingId: string
): Promise<DriveSyncResponse> {
  const resp = await callAppsScript(settings, {
    action: 'read_file',
    fileId,
    readingId,
  });
  if (resp.appData) {
    mergeCloudAppDataIntoLocal(resp.appData);
  }
  return resp;
}

export async function saveRecuerdosSessionToDrive(
  settings: DriveSettings,
  params: {
    readingId: string;
    title: string;
    content: string;
    readingState?: ReadingStoreState;
    cardsDb?: Record<string, SpacedCard>;
  }
): Promise<DriveSyncResponse> {
  const appDataUpdates: Record<string, string> = {};
  const estado = params.readingState?.ts ? params.readingState : undefined;
  if (estado) {
    appDataUpdates[`estado__lect-${params.readingId}.json`] = envolverEstado(params.readingId, estado);
  }
  if (params.cardsDb) {
    appDataUpdates['estado__tarjetas.json'] = JSON.stringify({
      json: JSON.stringify(params.cardsDb),
      upd: new Date().toISOString(),
    });
  }

  const resp = await callAppsScript(settings, {
    action: 'save_session',
    readingId: params.readingId,
    title: params.title,
    content: params.content,
    appDataUpdates,
  });
  if (estado) confirmarSubida(params.readingId, estado);
  return resp;
}

function envolverEstado(readingId: string, state: ReadingStoreState): string {
  return JSON.stringify({
    id: readingId,
    ts: state.ts || Date.now(),
    json: JSON.stringify(state),
    upd: new Date().toISOString(),
  });
}

/** Sube en una sola petición todo lo que Drive todavía no confirma. */
export async function subirPendientes(settings: DriveSettings): Promise<void> {
  const estados = Object.keys(leerPendientes()).map((id) => [id, loadReadingStore(id)] as const);
  if (!estados.length) return;

  const appDataUpdates: Record<string, string> = {
    'estado__tarjetas.json': JSON.stringify({
      json: JSON.stringify(loadCardsDb()),
      upd: new Date().toISOString(),
    }),
  };
  estados.forEach(([id, state]) => {
    if (state.ts || tieneDatos(state)) {
      appDataUpdates[`estado__lect-${id}.json`] = envolverEstado(id, state);
    }
  });
  await callAppsScript(settings, { action: 'push_app_data', appDataUpdates });
  estados.forEach(([id, state]) => confirmarSubida(id, state));
}

/**
 * Merges `estado__*.json` files from `LECTOR_ASE_APP_DATA` into localStorage
 * using timestamp comparison so newer highlights/notes/cards win without data loss.
 */
export function mergeCloudAppDataIntoLocal(appData: Record<string, string>): {
  mergedReadings: string[];
  mergedCards: number;
} {
  const mergedReadings: string[] = [];
  let mergedCards = 0;
  const enDrive = new Set<string>();

  Object.entries(appData).forEach(([fileName, rawContent]) => {
    try {
      const wrapper = JSON.parse(rawContent);
      if (fileName === 'estado__tarjetas.json' && wrapper.json) {
        const remoteCards = JSON.parse(wrapper.json) as Record<string, SpacedCard>;
        const localCards = loadCardsDb();
        let changed = false;
        Object.keys(remoteCards).forEach((cid) => {
          const rc = remoteCards[cid];
          const lc = localCards[cid];
          if (!lc || (rc.u || 0) > (lc.u || 0) || (rc.seen && !lc.seen)) {
            localCards[cid] = rc;
            changed = true;
            mergedCards++;
          }
        });
        if (changed) saveCardsDb(localCards);
      } else if (fileName.startsWith('estado__lect-') && fileName.endsWith('.json') && wrapper.json) {
        let readingId = fileName.slice('estado__lect-'.length, -'.json'.length);
        const remoteState = JSON.parse(wrapper.json) as ReadingStoreState;
        const remoteTs = Number(wrapper.ts || remoteState.ts || 0);
        remoteState.ts = remoteTs;

        // Preserve historical ASE-L99 -> ASE-L018 mapping too
        const targetIds = readingId === 'ASE-L99' ? ['ASE-L99', 'ASE-L018'] : [readingId];
        targetIds.forEach((tid) => {
          enDrive.add(tid);
          const base = leerBase(tid);
          // Respuesta atrasada (salió antes de nuestra última subida): no dice nada nuevo.
          if (base && remoteTs < (base.ts || 0)) return;
          const local = loadReadingStore(tid);
          const localHasData = tieneDatos(local);
          const sinSubir =
            tid in leerPendientes() ||
            (!base && tid === readingId && localHasData && (local.ts || 0) > remoteTs);
          if (sinSubir) {
            // Cambios de este equipo aún sin subir: se unen con lo de Drive en vez de pisarse.
            lsSet(`ase.lect.${tid}`, unirEstados(base, local, remoteState));
            marcarPendiente(tid);
            mergedReadings.push(tid);
          } else if (!localHasData || remoteTs > (local.ts || 0)) {
            lsSet(`ase.lect.${tid}`, remoteState);
            mergedReadings.push(tid);
          }
          guardarBase(tid, remoteState);
        });
      }
    } catch {
      // skip malformed file
    }
  });

  // Lo escrito aquí que nunca llegó a Drive (antes no se reintentaba la subida).
  lecturasEnEsteEquipo().forEach((id) => {
    if (!enDrive.has(id) && !leerBase(id) && tieneDatos(loadReadingStore(id))) marcarPendiente(id);
  });

  return { mergedReadings, mergedCards };
}
