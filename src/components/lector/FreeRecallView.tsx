import React, { useEffect, useMemo, useState } from 'react';
import {
  CloudUpload,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import type {
  DriveSettings,
  ParsedReading,
  ReadingStoreState,
} from '../../types/ase';
import {
  buildEntry,
  buildRecuerdosTitle,
  computeBlockCodes,
  countWords,
  dstr,
} from '../../lib/aseParser';

interface FreeRecallViewProps {
  reading: ParsedReading;
  store: ReadingStoreState;
  driveSettings: DriveSettings;
  onUpdateStore: (updater: (prev: ReadingStoreState) => ReadingStoreState) => void;
  onSaveToDrive: (title: string, content: string) => Promise<void>;
  onOpenSettings: () => void;
  onNotify: (msg: string) => void;
  isSavingDrive: boolean;
}

export const FreeRecallView: React.FC<FreeRecallViewProps> = ({
  reading,
  store,
  driveSettings,
  onUpdateStore,
  onSaveToDrive,
  onOpenSettings,
  onNotify,
  isSavingDrive,
}) => {
  // Hidden by default so Uriel recalls first without peeking ("sin trampa")
  const [showCheatPanel, setShowCheatPanel] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  // Optional distraction-free recall timer
  const [timerMode, setTimerMode] = useState<number>(0); // 0 = off, >0 = target minutes, -1 = stopwatch
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (timerMode === -1) return prev + 1;
        if (prev <= 1) {
          setTimerRunning(false);
          onNotify('Tiempo de recuerdo libre completado');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode, onNotify]);

  const selectTimerPreset = (mins: number) => {
    setTimerRunning(false);
    setTimerMode(mins);
    setSecondsLeft(mins > 0 ? mins * 60 : 0);
  };

  const fmtClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
  };

  const [sessionDate] = useState(() => dstr(new Date()));
  const blockCodes = useMemo(() => computeBlockCodes(reading.md), [reading.md]);

  const sortedHighlights = useMemo(
    () => [...store.hl].sort((a, b) => a.b - b.b || a.s - b.s),
    [store.hl]
  );

  const notesCount = useMemo(
    () => store.hl.filter((h) => h.note && h.note.trim()).length,
    [store.hl]
  );

  const cardsDoneCount = useMemo(
    () => Object.keys(store.cardRes || {}).length,
    [store.cardRes]
  );

  const words = useMemo(() => countWords(store.recall), [store.recall]);

  const reportMarkdown = useMemo(() => {
    return buildEntry({
      entryId: store.entryId,
      date: sessionDate,
      id: reading.id,
      hl: sortedHighlights,
      recall: store.recall,
      cards: Object.values(store.cardRes || {}),
      blockCodes,
    });
  }, [store.entryId, sessionDate, reading.id, sortedHighlights, store.recall, store.cardRes, blockCodes]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(reportMarkdown);
      onNotify('Reporte RECUERDOS_ASE copiado al portapapeles');
    } catch {
      setShowPreview(true);
      onNotify('Abre la vista previa abajo para seleccionar y copiar');
    }
  };

  const handleDownloadMd = () => {
    const filename = `RECUERDOS_ASE_${reading.id}_${dstr(new Date())}.md`;
    const blob = new Blob([reportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Descargado: ${filename}`);
  };

  const triggerDriveSave = async () => {
    if (!driveSettings.scriptUrl.trim() || !driveSettings.secretToken.trim()) {
      onNotify('Configura la URL de Apps Script y Token en Ajustes primero');
      onOpenSettings();
      return;
    }
    setConfirmDuplicate(false);
    const title = buildRecuerdosTitle(reading.id, new Date());
    await onSaveToDrive(title, reportMarkdown);
  };

  const driveConfigured =
    !!driveSettings.scriptUrl.trim() && !!driveSettings.secretToken.trim();

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header + Optional Cognitive Timer */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Recuerdo Libre Activo
          </h2>
          <p className="text-sm m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Reconstruye primero desde tu memoria sin mirar tus subrayados. Se guarda en cada tecla.
          </p>
        </div>

        {/* Optional Timer Bar */}
        <div
          className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl border"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <Timer className="w-4 h-4 ml-1.5" style={{ color: 'var(--ase-accent)' }} />
          {[
            [0, 'Sin reloj'],
            [5, '5m'],
            [10, '10m'],
            [-1, 'Libre'],
          ].map(([val, label]) => {
            const active = timerMode === val;
            return (
              <button
                key={String(val)}
                type="button"
                onClick={() => selectTimerPreset(Number(val))}
                className="min-h-[30px] px-2.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: active ? 'var(--ase-surface-2)' : 'transparent',
                  color: active ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
          {timerMode !== 0 && (
            <div className="flex items-center gap-1 pl-1.5 border-l" style={{ borderColor: 'var(--ase-border)' }}>
              <span className="font-mono text-xs font-bold px-1.5">
                {fmtClock(secondsLeft)}
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                aria-label={timerRunning ? 'Pausar temporizador' : 'Iniciar temporizador'}
                className="min-w-[30px] min-h-[30px] rounded-lg inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--ase-accent)',
                  color: 'var(--ase-accent-ink)',
                }}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(timerMode > 0 ? timerMode * 60 : 0);
                }}
                aria-label="Reiniciar temporizador"
                className="min-w-[30px] min-h-[30px] rounded-lg inline-flex items-center justify-center"
                style={{ color: 'var(--ase-fg-muted)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editor Card */}
      <div
        className="p-4 sm:p-5 rounded-2xl border space-y-3"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label
            htmlFor="ase-free-recall-editor"
            className="font-semibold uppercase tracking-wider"
            style={{ color: 'var(--ase-accent)' }}
          >
            Tu reconstrucción · {reading.id}
          </label>
          <div className="flex items-center gap-3 font-mono" style={{ color: 'var(--ase-fg-muted)' }}>
            <span>
              <strong style={{ color: 'var(--ase-fg)' }}>{words}</strong> palabras
            </span>
            <span>·</span>
            <span>{store.hl.length} subrayados</span>
            <span>·</span>
            <span>{notesCount} notas</span>
            <span>·</span>
            <span>{cardsDoneCount} tarjetas</span>
          </div>
        </div>

        <textarea
          id="ase-free-recall-editor"
          rows={11}
          value={store.recall}
          onChange={(e) => {
            const val = e.target.value;
            onUpdateStore((prev) => ({ ...prev, recall: val }));
          }}
          placeholder="Recorre tus estaciones de memoria y escribe con tus palabras los principios, autores, años (casillero fonético) y cómo los aplicarás esta semana…"
          className="w-full rounded-xl border p-4 text-base leading-relaxed resize-y"
          style={{
            fontFamily: 'var(--ase-serif)',
            backgroundColor: 'var(--ase-bg)',
            borderColor: 'var(--ase-border)',
            color: 'var(--ase-fg)',
          }}
        />
      </div>

      {/* Collapsible Highlights & Notes Panel — HIDDEN BY DEFAULT ("sin trampa") */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <button
          type="button"
          onClick={() => setShowCheatPanel((v) => !v)}
          aria-expanded={showCheatPanel}
          className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left text-sm font-semibold"
        >
          <span className="inline-flex items-center gap-2">
            {showCheatPanel ? (
              <EyeOff className="w-4 h-4" style={{ color: 'var(--ase-accent)' }} />
            ) : (
              <Eye className="w-4 h-4" style={{ color: 'var(--ase-fg-muted)' }} />
            )}
            {showCheatPanel
              ? 'Ocultar mis subrayados y notas al margen'
              : `Mostrar subrayados y notas para segunda pasada (${sortedHighlights.length})`}
          </span>
          <span className="text-xs font-normal" style={{ color: 'var(--ase-fg-faint)' }}>
            {showCheatPanel ? 'Visible' : 'Oculto para recordar sin trampa'}
          </span>
        </button>

        {showCheatPanel && (
          <div
            className="p-4 border-t space-y-2.5 max-h-96 overflow-y-auto"
            style={{ borderColor: 'var(--ase-border-subtle)' }}
          >
            {sortedHighlights.length === 0 ? (
              <p className="text-xs m-0" style={{ color: 'var(--ase-fg-muted)' }}>
                No subrayaste fragmentos en esta lectura.
              </p>
            ) : (
              sortedHighlights.map((h) => {
                const code = h.pCode || blockCodes[h.b] || `B${h.b + 1}`;
                return (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl border text-sm space-y-1"
                    style={{
                      backgroundColor: 'var(--ase-bg-elevated)',
                      borderColor: 'var(--ase-border-subtle)',
                    }}
                  >
                    <span
                      className="inline-block text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: 'var(--ase-accent-soft)',
                        color: 'var(--ase-accent)',
                      }}
                    >
                      [{code}]
                    </span>
                    <p className="m-0 leading-relaxed" style={{ fontFamily: 'var(--ase-serif)' }}>
                      “{h.text}”
                    </p>
                    {h.note && (
                      <p className="m-0 text-xs pt-1" style={{ color: 'var(--ase-ui)' }}>
                        ✎ {h.note}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Export & Save Session to Drive (`RECUERDOS_ASE`) */}
      <div
        className="p-4 sm:p-5 rounded-2xl border space-y-3"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isSavingDrive}
            onClick={() => {
              if (store.savedAt && !confirmDuplicate) {
                setConfirmDuplicate(true);
                return;
              }
              void triggerDriveSave();
            }}
            className="min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--ase-accent)',
              color: 'var(--ase-accent-ink)',
            }}
          >
            <CloudUpload className="w-4 h-4" />
            {isSavingDrive
              ? 'Guardando en Drive…'
              : 'Guardar sesión en Drive (RECUERDOS_ASE)'}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyMarkdown()}
            className="min-h-[46px] px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-2"
            style={{
              backgroundColor: 'var(--ase-surface-2)',
              borderColor: 'var(--ase-border)',
            }}
          >
            <Copy className="w-4 h-4" />
            Copiar Markdown
          </button>

          <button
            type="button"
            onClick={handleDownloadMd}
            className="min-h-[46px] px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-2"
            style={{
              backgroundColor: 'var(--ase-surface-2)',
              borderColor: 'var(--ase-border)',
            }}
          >
            <Download className="w-4 h-4" />
            Descargar .md
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="min-h-[46px] px-3.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ml-auto"
            style={{
              borderColor: 'var(--ase-border)',
              color: 'var(--ase-fg-muted)',
            }}
          >
            <FileText className="w-3.5 h-3.5" />
            {showPreview ? 'Ocultar formato' : 'Ver formato'}
          </button>
        </div>

        {confirmDuplicate && (
          <div
            className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: 'var(--ase-bg-elevated)',
              borderColor: 'var(--ase-warn)',
            }}
          >
            <span>
              Ya guardaste una entrada de esta lectura ({store.savedAt}). ¿Crear un nuevo reporte actualizado en Drive?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void triggerDriveSave()}
                className="px-3 py-1.5 rounded-lg font-semibold"
                style={{
                  backgroundColor: 'var(--ase-accent)',
                  color: 'var(--ase-accent-ink)',
                }}
              >
                Sí, guardar nuevo
              </button>
              <button
                type="button"
                onClick={() => setConfirmDuplicate(false)}
                className="px-3 py-1.5 rounded-lg border"
                style={{ borderColor: 'var(--ase-border)' }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {!driveConfigured && (
          <p className="text-xs m-0" style={{ color: 'var(--ase-fg-muted)' }}>
            Drive aún no está vinculado en este dispositivo. Puedes usar <b>Copiar Markdown</b> o{' '}
            <b>Descargar .md</b> ahora mismo, o{' '}
            <button
              type="button"
              onClick={onOpenSettings}
              className="underline font-semibold"
              style={{ color: 'var(--ase-ui)' }}
            >
              configurar Apps Script en Ajustes
            </button>
            .
          </p>
        )}

        {store.savedAt && (
          <div
            className="p-3.5 rounded-xl border text-xs space-y-2"
            style={{
              backgroundColor: 'var(--ase-bg-elevated)',
              borderColor: 'var(--ase-border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span style={{ color: 'var(--ase-ok)' }}>
                ✓ Último guardado: <b>{store.lastTitle || store.savedAt}</b>
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText('Revisa el recuerdo libre');
                  onNotify('Frase copiada para Gemini');
                }}
                className="px-2.5 py-1 rounded-lg border font-semibold"
                style={{ borderColor: 'var(--ase-border)' }}
              >
                Copiar «Revisa el recuerdo libre»
              </button>
            </div>
          </div>
        )}

        {showPreview && (
          <pre
            className="p-3.5 rounded-xl border text-xs overflow-x-auto whitespace-pre-wrap font-mono m-0 max-h-80 overflow-y-auto"
            style={{
              backgroundColor: 'var(--ase-bg)',
              borderColor: 'var(--ase-border)',
              color: 'var(--ase-fg-muted)',
            }}
          >
            {reportMarkdown}
          </pre>
        )}
      </div>
    </div>
  );
};
