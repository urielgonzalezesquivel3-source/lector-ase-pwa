import React, { useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { ModalDialog } from '../ModalDialog';
import { buildParsedReading } from '../../lib/aseParser';

interface ImportReadingModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (raw: string, explicitId: string, title?: string) => void;
}

export const ImportReadingModal: React.FC<ImportReadingModalProps> = ({
  open,
  onClose,
  onImport,
}) => {
  const [manualId, setManualId] = useState('ASE-L023');
  const [markdown, setMarkdown] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setMarkdown(text);
    const detected = buildParsedReading(text, manualId);
    if (detected.pid) {
      setManualId(detected.pid);
    } else {
      const m = file.name.match(/ASE[-_ ]?L\d{1,4}/i);
      if (m) setManualId(m[0].toUpperCase().replace(/[_ ]/, '-'));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!markdown.trim()) return;
    const detected = buildParsedReading(markdown, manualId);
    onImport(markdown, detected.id, detected.title);
    setMarkdown('');
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Importar o pegar lectura (.md)"
      subtitle="Compatible con PUENTE_VIVO_ASE.md y documentos ASE-L###"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2"
            style={{
              backgroundColor: 'var(--ase-surface-2)',
              borderColor: 'var(--ase-border)',
            }}
          >
            <FileUp className="w-4 h-4" style={{ color: 'var(--ase-accent)' }} />
            Seleccionar archivo .md / .txt
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <span className="text-xs" style={{ color: 'var(--ase-fg-faint)' }}>
            Se detectan SECCIÓN 1, 2 y 3 automáticamente
          </span>
        </div>

        <div>
          <label
            htmlFor="manual-reading-id"
            className="block text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--ase-fg-muted)' }}
          >
            ID de sesión (se autodetecta si viene en el documento)
          </label>
          <input
            id="manual-reading-id"
            type="text"
            value={manualId}
            onChange={(e) => setManualId(e.target.value.toUpperCase())}
            placeholder="ASE-L023"
            className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm font-mono"
            style={{
              backgroundColor: 'var(--ase-bg)',
              borderColor: 'var(--ase-border)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="manual-reading-md"
            className="block text-xs font-semibold uppercase tracking-wider mb-1"
            style={{ color: 'var(--ase-fg-muted)' }}
          >
            Contenido Markdown
          </label>
          <textarea
            id="manual-reading-md"
            rows={8}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder={`# PUENTE_VIVO_ASE · LECTURA ACTIVA: ASE-L023\n\n## SECCIÓN 1 · RETROALIMENTACIÓN...\n\n## SECCIÓN 2 · LECTURA PROFUNDA...\n[P01] ...`}
            className="w-full rounded-xl border p-3 text-xs font-mono leading-relaxed"
            style={{
              backgroundColor: 'var(--ase-bg)',
              borderColor: 'var(--ase-border)',
            }}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border text-sm font-semibold"
            style={{ borderColor: 'var(--ase-border)' }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!markdown.trim()}
            className="min-h-[44px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--ase-accent)',
              color: 'var(--ase-accent-ink)',
            }}
          >
            <Sparkles className="w-4 h-4" />
            Cargar lectura
          </button>
        </div>
      </form>
    </ModalDialog>
  );
};
