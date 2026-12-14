import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCheck2,
  Compass,
  FilePlus2,
  Grid,
  History,
  Layers,
  PenTool,
  RefreshCw,
  Settings,
  Shield,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  buildParsedReading,
  dstr,
  parseNodes,
} from './lib/aseParser';
import {
  fetchSpecificDriveReading,
  subirPendientes,
  saveRecuerdosSessionToDrive,
  syncLatestReadingFromDrive,
} from './lib/driveSync';
import { leerPendientes, marcarAtrasados, marcarPendiente } from './lib/pendientes';
import {
  loadCachedLibrary,
  loadCardsDb,
  loadCasillero,
  loadDriveSettings,
  loadExpressCaptures,
  loadFieldTracker,
  loadReadingStore,
  loadUIPrefs,
  lsSet,
  randomId,
  saveCachedLibrary,
  saveCardsDb,
  saveCasillero,
  saveDriveSettings,
  saveExpressCaptures,
  saveFieldTracker,
  saveReadingStore,
  saveUIPrefs,
  syncReadingCardsToDb,
} from './lib/storage';
import type {
  AppSpace,
  CachedLibrary,
  CasilleroState,
  DriveReadingRef,
  DriveSettings,
  ExpressCaptureItem,
  FieldTab,
  FieldTrackerState,
  ReaderTab,
  ReaderUIPrefs,
  ReadingStoreState,
  SpacedCard,
} from './types/ase';
import { ReaderView } from './components/lector/ReaderView';
import { RetroView } from './components/lector/RetroView';
import { PistasView } from './components/lector/PistasView';
import { FreeRecallView } from './components/lector/FreeRecallView';
import { FlashcardsView } from './components/lector/FlashcardsView';
import { ImportReadingModal } from './components/lector/ImportReadingModal';
import { ProtocolCardsView } from './components/campo/ProtocolCardsView';
import { FourWeekTrackerView } from './components/campo/FourWeekTrackerView';
import { PhoneticLockerView } from './components/campo/PhoneticLockerView';
import { ExpressCaptureView } from './components/campo/ExpressCaptureView';
import { SettingsView } from './components/SettingsView';

interface ToastState {
  message: string;
  actionLabel?: string;
  actionFn?: () => void;
}

export function App() {
  const [ui, setUi] = useState<ReaderUIPrefs>(() => loadUIPrefs());
  const [driveSettings, setDriveSettings] = useState<DriveSettings>(() =>
    loadDriveSettings()
  );
  const [library, setLibrary] = useState<CachedLibrary>(() => loadCachedLibrary());
  const [driveReadings, setDriveReadings] = useState<DriveReadingRef[]>([]);

  const activeReadingId = useMemo(() => {
    if (ui.cur && library.readings[ui.cur]) return ui.cur;
    return library.order[library.order.length - 1] || 'ASE-L000';
  }, [ui.cur, library]);

  const activeReading = useMemo(() => {
    const entry =
      library.readings[activeReadingId] ||
      library.readings[library.order[0]];
    return buildParsedReading(
      entry?.raw || '',
      entry?.id || 'ASE-L000',
      entry?.title || '',
      entry?.url || '',
      entry?.mod || ''
    );
  }, [library, activeReadingId]);

  const [readingStores, setReadingStores] = useState<Record<string, ReadingStoreState>>(() => ({
    [activeReading.id]: loadReadingStore(activeReading.id),
  }));
  const readingStore = useMemo(
    () => readingStores[activeReading.id] || loadReadingStore(activeReading.id),
    [readingStores, activeReading.id]
  );
  const [cardsDb, setCardsDb] = useState<Record<string, SpacedCard>>(() =>
    syncReadingCardsToDb(activeReading.id, activeReading.tarjetas)
  );

  // Espacio B states
  const [tracker, setTracker] = useState<FieldTrackerState>(() =>
    loadFieldTracker()
  );
  const [casillero, setCasillero] = useState<CasilleroState>(() =>
    loadCasillero()
  );
  const [captures, setCaptures] = useState<ExpressCaptureItem[]>(() =>
    loadExpressCaptures()
  );

  // Operational UI states
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [jumpToBlockIndex, setJumpToBlockIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const cloudPushTimerRef = useRef<number | undefined>(undefined);
  const lastPullRef = useRef(0);
  const syncRef = useRef<Promise<void> | null>(null);
  const pideLecturaRef = useRef(false);
  const repetirRef = useRef(false);

  const notify = useCallback(
    (message: string, actionLabel?: string, actionFn?: () => void) => {
      window.clearTimeout(toastTimerRef.current);
      setToast({ message, actionLabel, actionFn });
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        actionLabel ? 6500 : 2800
      );
    },
    []
  );

  // Apply root CSS variables & theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-ase', ui.theme);
    document.documentElement.style.setProperty('--read-size', `${ui.size}px`);
    document.documentElement.style.setProperty('--read-lh', String(ui.lh));
  }, [ui.theme, ui.size, ui.lh]);

  // Network online/offline indicator
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const updateUI = useCallback((patch: Partial<ReaderUIPrefs>) => {
    setUi((prev) => {
      const next = { ...prev, ...patch };
      saveUIPrefs(next);
      return next;
    });
  }, []);

  const reloadAllLocalState = useCallback(() => {
    // Se descarta la copia en memoria de todas las lecturas: cada una se vuelve a leer del equipo.
    setReadingStores({});
    setCardsDb(loadCardsDb());
    setTracker(loadFieldTracker());
    setCasillero(loadCasillero());
    setCaptures(loadExpressCaptures());
  }, []);

  // Una sola sincronización a la vez: lee Drive si hace falta (y une) y sube lo pendiente.
  const sincronizar = useCallback(
    (leer = false): Promise<void> => {
      if (!driveSettings.scriptUrl.trim() || !driveSettings.secretToken.trim()) {
        return Promise.resolve();
      }
      if (leer) pideLecturaRef.current = true;
      repetirRef.current = true;
      if (syncRef.current) return syncRef.current;

      const correr = async () => {
        try {
          while (repetirRef.current) {
            repetirRef.current = false;
            const atrasados = Object.values(leerPendientes()).some(Boolean);
            // Antes de subir algo atrasado, o tras un rato sin leer, se lee y se une:
            // así no se pisa lo hecho en otro equipo.
            if (pideLecturaRef.current || atrasados || Date.now() - lastPullRef.current > 300000) {
              pideLecturaRef.current = false;
              await syncLatestReadingFromDrive(driveSettings);
              lastPullRef.current = Date.now();
              reloadAllLocalState();
            }
            await subirPendientes(driveSettings);
            if (atrasados) notify('Se subieron tus cambios pendientes');
          }
        } catch {
          marcarAtrasados(); // sin señal: queda guardado en este equipo y se reintenta
        } finally {
          syncRef.current = null;
        }
      };
      syncRef.current = Promise.resolve().then(correr);
      return syncRef.current;
    },
    [driveSettings, reloadAllLocalState, notify]
  );

  const scheduleCloudStatePush = useCallback(() => {
    window.clearTimeout(cloudPushTimerRef.current);
    cloudPushTimerRef.current = window.setTimeout(() => void sincronizar(), 2500);
  }, [sincronizar]);

  const handleUpdateReadingStore = useCallback(
    (updater: (prev: ReadingStoreState) => ReadingStoreState) => {
      setReadingStores((prevMap) => {
        const current = prevMap[activeReading.id] || loadReadingStore(activeReading.id);
        const computed = updater(current);
        // Abrir o desplazarse no es editar: si cambiara la fecha, un equipo atrasado pisaría al otro.
        if (computed === current) return prevMap;
        const soloPosicion = (Object.keys(computed) as Array<keyof ReadingStoreState>).every(
          (k) => k === 'pos' || computed[k] === current[k]
        );
        if (soloPosicion) {
          // Se anota sobre lo guardado, que puede venir recién unido con lo de otro equipo.
          lsSet(`ase.lect.${activeReading.id}`, {
            ...loadReadingStore(activeReading.id),
            pos: computed.pos,
          });
          return { ...prevMap, [activeReading.id]: computed };
        }
        const persisted = saveReadingStore(activeReading.id, computed);
        marcarPendiente(activeReading.id);
        scheduleCloudStatePush();
        return { ...prevMap, [activeReading.id]: persisted };
      });
    },
    [activeReading.id, scheduleCloudStatePush]
  );

  const handleUpdateCardsDb = useCallback(
    (next: Record<string, SpacedCard>) => {
      saveCardsDb(next);
      setCardsDb(next);
    },
    []
  );

  const handleSaveSettings = useCallback((next: DriveSettings) => {
    saveDriveSettings(next);
    setDriveSettings(next);
  }, []);

  // Al abrir la app, al volver a ella y al recuperar la señal.
  useEffect(() => {
    if (!driveSettings.scriptUrl.trim() || !driveSettings.secretToken.trim()) return;
    const hayPendientes = () => Object.keys(leerPendientes()).length > 0;
    const alVolver = () => {
      if (document.visibilityState !== 'visible') return;
      // Sin nada pendiente, no más de una lectura por minuto.
      if (!hayPendientes() && Date.now() - lastPullRef.current < 60000) return;
      void sincronizar(true);
    };
    alVolver();
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alVolver);
    // En el celular el aviso de "volvió la señal" no siempre llega: se revisa cada 30 s.
    const reintento = window.setInterval(() => {
      if (navigator.onLine && hayPendientes()) alVolver();
    }, 30000);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alVolver);
      window.clearInterval(reintento);
    };
  }, [driveSettings, sincronizar]);

  // Sync latest PUENTE_VIVO_ASE & historical highlights from Google Drive
  const handleSyncFromDrive = useCallback(
    async (overrideSettings?: DriveSettings) => {
      const cfg = overrideSettings || driveSettings;
      if (!cfg.scriptUrl.trim() || !cfg.secretToken.trim()) {
        updateUI({ space: 'ajustes' });
        notify('Ingresa tu URL de Apps Script y Token en Ajustes');
        return;
      }
      setIsSyncingDrive(true);
      try {
        const res = await syncLatestReadingFromDrive(cfg);
        lastPullRef.current = Date.now();
        if (res.readings) {
          setDriveReadings(res.readings);
        }

        // Se calcula antes de setLibrary: React ejecuta esa función más tarde y el ID llegaba tarde.
        const parsed =
          res.activeReading && res.activeReading.content.trim()
            ? buildParsedReading(
                res.activeReading.content,
                res.activeReading.id,
                res.activeReading.title,
                res.activeReading.viewUrl || '',
                res.activeReading.modifiedTime || ''
              )
            : null;
        const nextReadingId = parsed ? parsed.id : activeReading.id;
        setLibrary((prev) => {
          const nextReadings = { ...prev.readings };
          const nextOrder = [...prev.order];
          if (parsed && res.activeReading) {
            nextReadings[parsed.id] = {
              id: parsed.id,
              title: parsed.title,
              raw: res.activeReading.content,
              url: res.activeReading.viewUrl,
              mod: res.activeReading.modifiedTime,
              puente: parsed.puente,
            };
            if (!nextOrder.includes(parsed.id)) nextOrder.push(parsed.id);
          }

          const nextLib: CachedLibrary = {
            readings: nextReadings,
            order: nextOrder.filter((id) => id !== 'ASE-L000' || Object.keys(nextReadings).length === 1),
            retroDoc: res.retroDoc
              ? {
                  text: res.retroDoc.content,
                  modifiedTime: res.retroDoc.modifiedTime,
                  viewUrl: res.retroDoc.viewUrl,
                }
              : prev.retroDoc,
            nodes: res.nodosDoc?.content
              ? parseNodes(res.nodosDoc.content)
              : prev.nodes,
          };
          if (nextLib.order.length === 0) nextLib.order = Object.keys(nextReadings);
          saveCachedLibrary(nextLib);
          return nextLib;
        });

        const nowLabel = new Date().toLocaleString('es-MX');
        const updatedCfg: DriveSettings = {
          ...cfg,
          lastSyncAt: nowLabel,
          folderFound: true,
        };
        handleSaveSettings(updatedCfg);
        updateUI({ cur: nextReadingId, space: 'lector' });
        setReadingStores({});
        if (parsed) {
          setCardsDb(syncReadingCardsToDb(parsed.id, parsed.tarjetas));
        } else {
          setCardsDb(loadCardsDb());
        }
        notify(
          res.activeReading
            ? `Sincronizado: ${nextReadingId}`
            : 'Conectado a LECTOR_ASE (sin lecturas nuevas)'
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : 'No se pudo sincronizar con Drive');
      } finally {
        setIsSyncingDrive(false);
      }
    },
    [driveSettings, activeReading.id, handleSaveSettings, notify, updateUI]
  );

  // Switch between cached or remote Drive readings
  const handleSelectReading = async (selectedValue: string) => {
    if (selectedValue.startsWith('drive:')) {
      const fileId = selectedValue.slice('drive:'.length);
      const ref = driveReadings.find((r) => r.fileId === fileId);
      if (!ref) return;
      setIsSyncingDrive(true);
      try {
        const res = await fetchSpecificDriveReading(
          driveSettings,
          ref.fileId,
          ref.id
        );
        if (res.activeReading?.content) {
          const parsed = buildParsedReading(
            res.activeReading.content,
            ref.id,
            res.activeReading.title,
            res.activeReading.viewUrl || '',
            res.activeReading.modifiedTime || ''
          );
          setLibrary((prev) => {
            const nextReadings = {
              ...prev.readings,
              [parsed.id]: {
                id: parsed.id,
                title: parsed.title,
                raw: res.activeReading!.content,
                url: res.activeReading!.viewUrl,
                mod: res.activeReading!.modifiedTime,
                puente: parsed.puente,
              },
            };
            const nextOrder = prev.order.includes(parsed.id)
              ? prev.order
              : [...prev.order, parsed.id];
            const nextLib = { ...prev, readings: nextReadings, order: nextOrder };
            saveCachedLibrary(nextLib);
            return nextLib;
          });
          updateUI({ cur: parsed.id });
          setReadingStores({});
          setCardsDb(syncReadingCardsToDb(parsed.id, parsed.tarjetas));
          notify(`Lectura ${parsed.id} descargada para uso offline`);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Error al abrir lectura de Drive');
      } finally {
        setIsSyncingDrive(false);
      }
      return;
    }

    if (library.readings[selectedValue]) {
      const targetRaw = library.readings[selectedValue].raw;
      const parsed = buildParsedReading(targetRaw, selectedValue);
      setReadingStores((prev) => ({
        ...prev,
        [selectedValue]: loadReadingStore(selectedValue),
      }));
      setCardsDb(syncReadingCardsToDb(parsed.id, parsed.tarjetas));
      updateUI({ cur: selectedValue });
    }
  };

  // Import manual Markdown reading
  const handleManualImport = (raw: string, explicitId: string, title?: string) => {
    const parsed = buildParsedReading(raw, explicitId, title);
    setLibrary((prev) => {
      const nextReadings = {
        ...prev.readings,
        [parsed.id]: {
          id: parsed.id,
          title: parsed.title,
          raw,
          puente: parsed.puente,
        },
      };
      const nextOrder = prev.order.includes(parsed.id)
        ? prev.order
        : [...prev.order, parsed.id];
      const nextLib = { ...prev, readings: nextReadings, order: nextOrder };
      saveCachedLibrary(nextLib);
      return nextLib;
    });
    setReadingStores((prev) => ({
      ...prev,
      [parsed.id]: loadReadingStore(parsed.id),
    }));
    setCardsDb(syncReadingCardsToDb(parsed.id, parsed.tarjetas));
    updateUI({ cur: parsed.id, space: 'lector', tab: 'lector' });
    notify(`Lectura ${parsed.id} cargada localmente`);
  };

  // Save RECUERDOS_ASE session report to Google Drive
  const handleSaveSessionToDrive = async (title: string, content: string) => {
    setIsSavingSession(true);
    try {
      // Si quedó algo sin subir, primero se une con Drive para no pisarlo.
      if (Object.values(leerPendientes()).some(Boolean)) await sincronizar(true);
      const res = await saveRecuerdosSessionToDrive(driveSettings, {
        readingId: activeReading.id,
        title,
        content,
        readingState: loadReadingStore(activeReading.id),
        cardsDb: loadCardsDb(),
      });
      const savedTitle = res.savedFile?.title || title;
      handleUpdateReadingStore((prev) => ({
        ...prev,
        savedAt: new Date().toLocaleString('es-MX'),
        lastTitle: savedTitle,
        entryId: randomId(8),
      }));
      notify(`Guardado en LECTOR_ASE: ${savedTitle}`);
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Error al guardar en Drive. Usa Copiar Markdown o Descargar .md.'
      );
    } finally {
      setIsSavingSession(false);
    }
  };

  const [today] = useState(() => dstr(new Date()));
  const dueCardsCount = useMemo(
    () => Object.values(cardsDb).filter((c) => c.due <= today).length,
    [cardsDb, today]
  );

  const currentSpace: AppSpace = ui.space || 'lector';
  const currentReaderTab: ReaderTab = ui.tab || 'lector';
  const currentFieldTab: FieldTab = ui.fieldTab || 'protocolo';

  // Combine cached offline readings + remote Drive readings not yet cached
  const remoteUncachedReadings = useMemo(
    () => driveReadings.filter((r) => !library.readings[r.id]),
    [driveReadings, library.readings]
  );

  const READER_TABS: Array<{ id: ReaderTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'retro', label: 'Retro', icon: <History className="w-3.5 h-3.5" /> },
    { id: 'lector', label: 'Lector', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'pistas', label: 'Pistas', icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'recuerdo', label: 'Recuerdo', icon: <PenTool className="w-3.5 h-3.5" /> },
    {
      id: 'tarjetas',
      label: 'Tarjetas',
      icon: <Layers className="w-3.5 h-3.5" />,
      badge: dueCardsCount > 0 ? dueCardsCount : undefined,
    },
  ];

  const FIELD_TABS: Array<{ id: FieldTab; label: string; icon: React.ReactNode }> = [
    { id: 'protocolo', label: 'F0–F4', icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'tracker', label: 'Tracker 4S', icon: <CalendarCheck2 className="w-3.5 h-3.5" /> },
    { id: 'casillero', label: 'Casillero', icon: <Grid className="w-3.5 h-3.5" /> },
    { id: 'captura', label: 'Captura 18s', icon: <Zap className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* =====================================================================
          DESKTOP SIDEBAR NAVIGATION (>= 1024px)
          ===================================================================== */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r sticky top-0 h-dvh p-4 justify-between"
        style={{
          backgroundColor: 'var(--ase-bg-elevated)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-3 px-1">
            <div
              className="w-10 h-10 rounded-xl font-bold text-xs tracking-wider grid place-items-center shrink-0"
              style={{
                backgroundColor: 'var(--ase-accent)',
                color: 'var(--ase-accent-ink)',
              }}
            >
              ASE
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-base leading-tight truncate">
                Lector ASE
              </div>
              <div
                className="text-[11px] uppercase tracking-widest"
                style={{ color: 'var(--ase-fg-faint)' }}
              >
                Nocturno & Campo
              </div>
            </div>
          </div>

          {/* Primary Spaces */}
          <nav aria-label="Espacios principales" className="space-y-1.5">
            {(
              [
                ['lector', 'Espacio A · Lector Nocturno', <BookOpen className="w-4 h-4" key="l" />],
                ['campo', 'Espacio B · Modo Campo', <Zap className="w-4 h-4" key="c" />],
                ['ajustes', 'Ajustes y Drive', <Settings className="w-4 h-4" key="a" />],
              ] as const
            ).map(([spaceKey, label, icon]) => {
              const active = currentSpace === spaceKey;
              return (
                <button
                  key={spaceKey}
                  type="button"
                  onClick={() => updateUI({ space: spaceKey })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-left text-sm font-semibold flex items-center gap-2.5 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--ase-surface-2)' : 'transparent',
                    color: active ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                    border: active
                      ? '1px solid var(--ase-hl-border)'
                      : '1px solid transparent',
                  }}
                >
                  {icon}
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Reading Quick Controls on Desktop */}
          {currentSpace === 'lector' && (
            <div
              className="p-3.5 rounded-2xl border space-y-2.5"
              style={{
                backgroundColor: 'var(--ase-surface)',
                borderColor: 'var(--ase-border)',
              }}
            >
              <label
                htmlFor="desktop-reading-select"
                className="block text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--ase-fg-faint)' }}
              >
                Lectura activa
              </label>
              <select
                id="desktop-reading-select"
                value={activeReading.id}
                onChange={(e) => void handleSelectReading(e.target.value)}
                className="w-full min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--ase-bg)',
                  borderColor: 'var(--ase-border)',
                }}
              >
                {library.order
                  .slice()
                  .reverse()
                  .map((id) => (
                    <option key={id} value={id}>
                      {id} · Local
                    </option>
                  ))}
                {remoteUncachedReadings.map((r) => (
                  <option key={r.fileId} value={`drive:${r.fileId}`}>
                    {r.id} · Descargar de Drive
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={isSyncingDrive}
                onClick={() => void handleSyncFromDrive()}
                className="w-full min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'var(--ase-accent)',
                  color: 'var(--ase-accent-ink)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingDrive ? 'animate-spin' : ''}`} />
                {isSyncingDrive ? 'Sincronizando…' : 'Sincronizar Drive'}
              </button>

              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="w-full min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                style={{ borderColor: 'var(--ase-border)' }}
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Pegar / Importar .md
              </button>
            </div>
          )}
        </div>

        {/* Offline / Sync Status Footer */}
        <div className="text-xs space-y-1 px-1" style={{ color: 'var(--ase-fg-faint)' }}>
          {isOffline ? (
            <div className="flex items-center gap-1.5" style={{ color: 'var(--ase-warn)' }}>
              <WifiOff className="w-3.5 h-3.5" />
              Modo Offline activo
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{
                  backgroundColor: driveSettings.scriptUrl
                    ? 'var(--ase-ok)'
                    : 'var(--ase-accent)',
                }}
              />
              {driveSettings.scriptUrl ? 'Drive configurado' : 'Guardado local en tiempo real'}
            </div>
          )}
        </div>
      </aside>

      {/* =====================================================================
          MAIN WORKSPACE COLUMN
          ===================================================================== */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header (Mobile + Sub-navigation Tablist) */}
        <header
          className="sticky z-30 border-b backdrop-blur-md"
          style={{
            top: 0,
            paddingTop: 'var(--safe-top)',
            paddingLeft: 'max(14px, var(--safe-left))',
            paddingRight: 'max(14px, var(--safe-right))',
            backgroundColor: 'color-mix(in srgb, var(--ase-bg) 92%, transparent)',
            borderColor: 'var(--ase-border)',
          }}
        >
          {/* Mobile Brand & Quick Actions Row */}
          <div className="lg:hidden flex items-center justify-between gap-2 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-lg font-bold text-[11px] grid place-items-center shrink-0"
                style={{
                  backgroundColor: 'var(--ase-accent)',
                  color: 'var(--ase-accent-ink)',
                }}
              >
                ASE
              </div>
              {currentSpace === 'lector' ? (
                <select
                  aria-label="Seleccionar lectura"
                  value={activeReading.id}
                  onChange={(e) => void handleSelectReading(e.target.value)}
                  className="min-h-[36px] max-w-[165px] px-2.5 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--ase-surface)',
                    borderColor: 'var(--ase-border)',
                  }}
                >
                  {library.order
                    .slice()
                    .reverse()
                    .map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  {remoteUncachedReadings.map((r) => (
                    <option key={r.fileId} value={`drive:${r.fileId}`}>
                      {r.id} (Drive)
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-semibold text-sm truncate">
                  {currentSpace === 'campo' ? 'Modo Campo · 5s' : 'Ajustes y Drive'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {isOffline && (
                <span
                  title="Sin conexión: todo se guarda localmente"
                  className="px-2 py-1 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--ase-surface-2)',
                    color: 'var(--ase-warn)',
                  }}
                >
                  <WifiOff className="w-3 h-3" />
                </span>
              )}
              {currentSpace === 'lector' && (
                <>
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(true)}
                    aria-label="Importar o pegar Markdown"
                    title="Pegar o importar .md"
                    className="min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
                    style={{
                      backgroundColor: 'var(--ase-surface)',
                      borderColor: 'var(--ase-border)',
                    }}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">.md</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSyncingDrive}
                    onClick={() => void handleSyncFromDrive()}
                    aria-label="Sincronizar lectura desde Drive"
                    className="min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--ase-accent)',
                      color: 'var(--ase-accent-ink)',
                    }}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isSyncingDrive ? 'animate-spin' : ''}`}
                    />
                    <span>Drive</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Single-Row Scrollable Tablist (Modern Web Guidance compliant) */}
          {currentSpace === 'lector' && (
            <div
              role="tablist"
              aria-label="Módulos del Lector Nocturno"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-5xl mx-auto"
            >
              {READER_TABS.map((t) => {
                const selected = currentReaderTab === t.id;
                return (
                  <button
                    key={t.id}
                    id={`tab-lector-${t.id}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => updateUI({ tab: t.id })}
                    className="flex-none min-h-[44px] px-3.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    style={{
                      color: selected ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                    }}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                    {t.badge !== undefined && (
                      <span
                        className="px-1.5 py-0.2 rounded-full text-[10px] font-bold font-mono"
                        style={{
                          backgroundColor: 'var(--ase-accent)',
                          color: 'var(--ase-accent-ink)',
                        }}
                      >
                        {t.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {currentSpace === 'campo' && (
            <div
              role="tablist"
              aria-label="Módulos de Modo Campo y Retención"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-5xl mx-auto"
            >
              {FIELD_TABS.map((t) => {
                const selected = currentFieldTab === t.id;
                return (
                  <button
                    key={t.id}
                    id={`tab-campo-${t.id}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => updateUI({ fieldTab: t.id })}
                    className="flex-none min-h-[44px] px-3.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    style={{
                      color: selected ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                    }}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Active Content Panel */}
        <main
          className="flex-1 w-full max-w-6xl mx-auto pt-5"
          style={{
            paddingLeft: 'max(16px, var(--safe-left))',
            paddingRight: 'max(16px, var(--safe-right))',
            paddingBottom: 'calc(96px + var(--safe-bottom))',
          }}
        >
          {/* ESPACIO A: LECTOR NOCTURNO */}
          {currentSpace === 'lector' && (
            <div
              className={
                currentReaderTab === 'lector'
                  ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-8 xl:items-start'
                  : ''
              }
            >
              <div
                role="tabpanel"
                aria-labelledby={`tab-lector-${currentReaderTab}`}
                className="min-w-0"
              >
                {currentReaderTab === 'retro' && (
                  <RetroView
                    reading={activeReading}
                    library={library}
                    onGoToReader={() => updateUI({ tab: 'lector' })}
                  />
                )}

                {currentReaderTab === 'lector' && (
                  <ReaderView
                    reading={activeReading}
                    store={readingStore}
                    ui={ui}
                    onUpdateStore={handleUpdateReadingStore}
                    onUpdateUI={updateUI}
                    onGoToRecall={() => {
                      updateUI({ tab: 'recuerdo' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onNotify={notify}
                    jumpToBlockIndex={jumpToBlockIndex}
                    onClearJump={() => setJumpToBlockIndex(null)}
                  />
                )}

                {currentReaderTab === 'pistas' && (
                  <PistasView
                    reading={activeReading}
                    onJumpToBlock={(bIdx) => {
                      updateUI({ tab: 'lector' });
                      setJumpToBlockIndex(bIdx);
                    }}
                  />
                )}

                {currentReaderTab === 'recuerdo' && (
                  <FreeRecallView
                    reading={activeReading}
                    store={readingStore}
                    driveSettings={driveSettings}
                    onUpdateStore={handleUpdateReadingStore}
                    onSaveToDrive={handleSaveSessionToDrive}
                    onOpenSettings={() => updateUI({ space: 'ajustes' })}
                    onNotify={notify}
                    isSavingDrive={isSavingSession}
                  />
                )}

                {currentReaderTab === 'tarjetas' && (
                  <FlashcardsView
                    key={`${activeReading.id}-${Object.keys(cardsDb).length}`}
                    reading={activeReading}
                    cardsDb={cardsDb}
                    store={readingStore}
                    onUpdateCardsDb={handleUpdateCardsDb}
                    onUpdateStore={handleUpdateReadingStore}
                    onGoToRecall={() => updateUI({ tab: 'recuerdo' })}
                  />
                )}
              </div>

              {/* Wide Desktop Persistent Right Rail for Pistas & Autores while reading */}
              {currentReaderTab === 'lector' && (
                <aside
                  aria-label="Panel lateral de pistas"
                  className="hidden xl:block sticky top-28 max-h-[calc(100dvh-130px)] overflow-y-auto p-4 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--ase-bg-elevated)',
                    borderColor: 'var(--ase-border)',
                  }}
                >
                  <PistasView
                    reading={activeReading}
                    compact
                    onJumpToBlock={(bIdx) => setJumpToBlockIndex(bIdx)}
                  />
                </aside>
              )}
            </div>
          )}

          {/* ESPACIO B: MODO CAMPO Y RETENCIÓN */}
          {currentSpace === 'campo' && (
            <div
              role="tabpanel"
              aria-labelledby={`tab-campo-${currentFieldTab}`}
            >
              {currentFieldTab === 'protocolo' && <ProtocolCardsView />}

              {currentFieldTab === 'tracker' && (
                <FourWeekTrackerView
                  tracker={tracker}
                  onUpdateTracker={(updater) =>
                    setTracker((prev) => saveFieldTracker(updater(prev)))
                  }
                  onNotify={notify}
                />
              )}

              {currentFieldTab === 'casillero' && (
                <PhoneticLockerView
                  casillero={casillero}
                  onUpdateCasillero={(updater) =>
                    setCasillero((prev) => saveCasillero(updater(prev)))
                  }
                  onNotify={notify}
                />
              )}

              {currentFieldTab === 'captura' && (
                <ExpressCaptureView
                  captures={captures}
                  onUpdateCaptures={(next) => {
                    saveExpressCaptures(next);
                    setCaptures(next);
                  }}
                  onNotify={notify}
                />
              )}
            </div>
          )}

          {/* AJUSTES Y SINCRONIZACIÓN */}
          {currentSpace === 'ajustes' && (
            <SettingsView
              settings={driveSettings}
              onSaveSettings={handleSaveSettings}
              onSyncFromDrive={handleSyncFromDrive}
              onReloadLocalState={reloadAllLocalState}
              onNotify={notify}
              isSyncing={isSyncingDrive}
            />
          )}
        </main>
      </div>

      {/* =====================================================================
          MOBILE FIXED BOTTOM NAVIGATION BAR (< 1024px, iOS Safe-Area padded)
          ===================================================================== */}
      <nav
        aria-label="Navegación principal móvil"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t grid grid-cols-3 gap-1"
        style={{
          paddingTop: '6px',
          paddingBottom: 'calc(6px + var(--safe-bottom))',
          paddingLeft: 'max(10px, var(--safe-left))',
          paddingRight: 'max(10px, var(--safe-right))',
          backgroundColor: 'var(--ase-bg-elevated)',
          borderColor: 'var(--ase-border)',
        }}
      >
        {(
          [
            ['lector', 'Lector ASE', <BookOpen className="w-5 h-5" key="bl" />],
            ['campo', 'Modo Campo', <Zap className="w-5 h-5" key="bc" />],
            ['ajustes', 'Ajustes', <Settings className="w-5 h-5" key="ba" />],
          ] as const
        ).map(([spaceKey, label, icon]) => {
          const active = currentSpace === spaceKey;
          return (
            <button
              key={spaceKey}
              type="button"
              onClick={() => updateUI({ space: spaceKey })}
              aria-current={active ? 'page' : undefined}
              className="min-h-[50px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors"
              style={{
                backgroundColor: active ? 'var(--ase-surface-2)' : 'transparent',
                color: active ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
              }}
            >
              {icon}
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Manual Markdown Import Modal */}
      <ImportReadingModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={handleManualImport}
      />

      {/* Non-intrusive Status / Undo Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl shadow-2xl border text-xs sm:text-sm font-semibold flex items-center gap-3 max-w-[92vw]"
          style={{
            bottom: 'calc(84px + var(--safe-bottom))',
            backgroundColor: 'var(--ase-fg)',
            color: 'var(--ase-bg)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <span>{toast.message}</span>
          {toast.actionLabel && toast.actionFn && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.actionFn;
                setToast(null);
                fn?.();
              }}
              className="underline font-bold shrink-0"
              style={{ color: 'var(--ase-accent)' }}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
