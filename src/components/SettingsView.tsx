import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudCog,
  Download,
  Eye,
  EyeOff,
  FileUp,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { DriveSettings } from '../types/ase';
import { testDriveConnection } from '../lib/driveSync';
import { exportFullBackupJson, importFullBackupJson } from '../lib/storage';
import { dstr } from '../lib/aseParser';

interface SettingsViewProps {
  settings: DriveSettings;
  onSaveSettings: (next: DriveSettings) => void;
  onSyncFromDrive: (overrideSettings?: DriveSettings) => Promise<void>;
  onReloadLocalState: () => void;
  onNotify: (msg: string) => void;
  isSyncing: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onSyncFromDrive,
  onReloadLocalState,
  onNotify,
  isSyncing,
}) => {
  const [urlDraft, setUrlDraft] = useState(settings.scriptUrl);
  const [tokenDraft, setTokenDraft] = useState(settings.secretToken);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const persistDrafts = (): DriveSettings => {
    const next: DriveSettings = {
      ...settings,
      scriptUrl: urlDraft.trim(),
      secretToken: tokenDraft.trim(),
    };
    onSaveSettings(next);
    return next;
  };

  const handleTestConnection = async () => {
    const next = persistDrafts();
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testDriveConnection(next);
      const count = res.readings?.length ?? 0;
      const appDataCount = res.appDataCount ?? 0;
      setTestResult({
        ok: true,
        message: `Conexión verificada con carpeta "${res.folderName || 'LECTOR_ASE'}". ${count} lectura(s) detectadas y ${appDataCount} archivo(s) de historial en LECTOR_ASE_APP_DATA.`,
      });
      onNotify('Conexión con Google Drive exitosa');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error de red';
      setTestResult({ ok: false, message });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveAndSync = async () => {
    const next = persistDrafts();
    await onSyncFromDrive(next);
  };

  const handleDownloadFullBackup = () => {
    const json = exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo_total_lector_ase_${dstr(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Respaldo local completo descargado');
  };

  const handleImportFullBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const res = importFullBackupJson(raw);
      onReloadLocalState();
      onNotify(`Respaldo restaurado (${res.importedReadings} lecturas y datos de campo)`);
    } catch {
      onNotify('Archivo de respaldo inválido');
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight m-0">
          Ajustes y Conector Google Drive
        </h2>
        <p className="text-sm m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
          Configuración local por dispositivo (cero credenciales en el código fuente).
        </p>
      </div>

      {/* Zero-Hardcoding Security Notice */}
      <div
        className="p-4 rounded-2xl border flex items-start gap-3"
        style={{
          backgroundColor: 'var(--ase-accent-soft)',
          borderColor: 'var(--ase-hl-border)',
        }}
      >
        <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--ase-accent)' }} />
        <div className="text-xs leading-relaxed">
          <strong className="block text-sm mb-0.5" style={{ color: 'var(--ase-fg)' }}>
            Privacidad local estricta
          </strong>
          Tu <b>URL de Apps Script</b> y tu <b>Token de seguridad</b> se guardan únicamente en el{' '}
          <code>localStorage</code> de este navegador/iPhone. Jamás se incluyen en GitHub.
        </div>
      </div>

      {/* Apps Script Credentials Form */}
      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <CloudCog className="w-4 h-4" style={{ color: 'var(--ase-ui)' }} />
          Conector con carpeta LECTOR_ASE
        </div>

        <div>
          <label
            htmlFor="gas-url"
            className="block text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--ase-fg-muted)' }}
          >
            URL de Apps Script (termina en /exec)
          </label>
          <input
            id="gas-url"
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            autoComplete="off"
            spellCheck={false}
            className="w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-mono"
            style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
          />
        </div>

        <div>
          <label
            htmlFor="gas-token"
            className="block text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--ase-fg-muted)' }}
          >
            Token de seguridad (SECRET_TOKEN)
          </label>
          <div className="relative">
            <input
              id="gas-token"
              type={showToken ? 'text' : 'password'}
              value={tokenDraft}
              onChange={(e) => setTokenDraft(e.target.value)}
              placeholder="Ingresa el mismo token configurado en Code.gs"
              autoComplete="off"
              className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border text-sm font-mono"
              style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
            />
            <button
              type="button"
              onClick={() => setShowToken((s) => !s)}
              aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg"
              style={{ color: 'var(--ase-fg-muted)' }}
            >
              {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={testing || !urlDraft.trim() || !tokenDraft.trim()}
            onClick={() => void handleTestConnection()}
            className="min-h-[44px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--ase-surface-2)',
              borderColor: 'var(--ase-border)',
            }}
          >
            <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--ase-ok)' }} />
            {testing ? 'Probando…' : 'Probar conexión'}
          </button>

          <button
            type="button"
            disabled={isSyncing || !urlDraft.trim() || !tokenDraft.trim()}
            onClick={() => void handleSaveAndSync()}
            className="min-h-[44px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--ase-accent)',
              color: 'var(--ase-accent-ink)',
            }}
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Sincronizando…' : 'Guardar y sincronizar Drive'}
          </button>

          {(settings.scriptUrl || settings.secretToken) && (
            <button
              type="button"
              onClick={() => {
                setUrlDraft('');
                setTokenDraft('');
                onSaveSettings({ scriptUrl: '', secretToken: '', lastSyncAt: null });
                setTestResult(null);
                onNotify('Credenciales locales borradas de este dispositivo');
              }}
              className="min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ml-auto"
              style={{ borderColor: 'var(--ase-border)', color: 'var(--ase-bad)' }}
            >
              Desvincular
            </button>
          )}
        </div>

        {testResult && (
          <div
            className="p-3.5 rounded-xl border text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--ase-bg-elevated)',
              borderColor: testResult.ok ? 'var(--ase-ok)' : 'var(--ase-bad)',
              color: testResult.ok ? 'var(--ase-ok)' : 'var(--ase-bad)',
            }}
          >
            {testResult.message}
          </div>
        )}

        {settings.lastSyncAt && (
          <p className="text-xs m-0" style={{ color: 'var(--ase-fg-faint)' }}>
            Última sincronización: {settings.lastSyncAt}
          </p>
        )}
      </div>

      {/* Offline Full Backup & iPhone Home Screen Guide */}
      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="text-sm font-semibold">Respaldo Local Completo (Offline-first)</div>
        <p className="text-xs m-0 leading-relaxed" style={{ color: 'var(--ase-fg-muted)' }}>
          Descarga o restaura en un archivo JSON todos tus subrayados, notas, recuerdo libre, tarjetas, casillero fonético 00–100, tracker y capturas de campo.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleDownloadFullBackup}
            className="min-h-[42px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--ase-surface-2)', borderColor: 'var(--ase-border)' }}
          >
            <Download className="w-3.5 h-3.5" /> Exportar respaldo total (.json)
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="min-h-[42px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--ase-surface-2)', borderColor: 'var(--ase-border)' }}
          >
            <FileUp className="w-3.5 h-3.5" /> Restaurar respaldo (.json)
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFullBackup(e)}
            className="hidden"
          />
        </div>
      </div>

      <div
        className="p-4 rounded-2xl border flex items-start gap-3 text-xs leading-relaxed"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
          color: 'var(--ase-fg-muted)',
        }}
      >
        <Smartphone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--ase-ui)' }} />
        <div>
          <strong className="block mb-0.5" style={{ color: 'var(--ase-fg)' }}>
            Instalar como App nativa en iPhone (Safari)
          </strong>
          Abre esta URL en Safari → toca el botón <b>Compartir</b> → selecciona{' '}
          <b>Agregar a pantalla de inicio</b>. La app se abrirá a pantalla completa sin barras de Safari y funcionará incluso sin señal.
        </div>
      </div>
    </div>
  );
};
