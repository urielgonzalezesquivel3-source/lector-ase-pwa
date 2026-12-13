import React, { useMemo } from 'react';
import { ExternalLink, GitCommitHorizontal, Sparkles } from 'lucide-react';
import type { CachedLibrary, ParsedReading } from '../../types/ase';
import { cleanDoc, mdBlocks } from '../../lib/aseParser';

interface RetroViewProps {
  reading: ParsedReading;
  library: CachedLibrary;
  onGoToReader: () => void;
}

function FormattedMarkdownCard({ text, label }: { text: string; label: string }) {
  const blocks = useMemo(() => mdBlocks(cleanDoc(text)), [text]);
  return (
    <div
      className="p-5 sm:p-6 rounded-2xl border space-y-3"
      style={{
        backgroundColor: 'var(--ase-surface)',
        borderColor: 'var(--ase-border)',
      }}
    >
      <div
        className="text-xs font-semibold uppercase tracking-widest mb-2"
        style={{ color: 'var(--ase-accent)' }}
      >
        {label}
      </div>
      <div
        className="space-y-3 text-base leading-relaxed"
        style={{ fontFamily: 'var(--ase-serif)' }}
      >
        {blocks.map((b, i) => {
          if (b.t === 'h') {
            return (
              <h3
                key={i}
                className="font-sans font-semibold text-lg mt-4 mb-1 tracking-tight"
                style={{ color: 'var(--ase-fg)' }}
              >
                {b.text}
              </h3>
            );
          }
          if (b.t === 'li') {
            return (
              <p key={i} className="m-0 pl-5 relative">
                <span
                  className="absolute left-0 font-sans text-sm"
                  style={{ color: 'var(--ase-accent)' }}
                >
                  {b.m || '•'}
                </span>
                {b.text}
              </p>
            );
          }
          if (b.t === 'q') {
            return (
              <blockquote
                key={i}
                className="m-0 pl-3.5 border-l-[3px] italic"
                style={{
                  borderColor: 'var(--ase-accent)',
                  color: 'var(--ase-fg-muted)',
                }}
              >
                {b.text}
              </blockquote>
            );
          }
          return (
            <p key={i} className="m-0">
              {b.text}
            </p>
          );
        })}
      </div>
    </div>
  );
}

export const RetroView: React.FC<RetroViewProps> = ({
  reading,
  library,
  onGoToReader,
}) => {
  const retroDocText = useMemo(() => {
    if (!library.retroDoc?.text) return '';
    let t = cleanDoc(library.retroDoc.text).trim();
    const mk = t.search(/=== ENTRADAS[^\n]*/);
    if (mk >= 0) {
      t = t.slice(mk).replace(/^=== ENTRADAS[^\n]*\n?/, '').trim();
    }
    return t;
  }, [library.retroDoc]);

  const hasSection1 = !!reading.retro && reading.retro.trim().length > 0;
  const hasNodes = Array.isArray(library.nodes) && library.nodes.length > 0;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Retroalimentación de Sesión Anterior
          </h2>
          <p className="text-sm m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Calibración cognitiva antes de entrar a la lectura profunda {reading.id}.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToReader}
          className="min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          style={{
            backgroundColor: 'var(--ase-accent)',
            color: 'var(--ase-accent-ink)',
          }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Pasar a Lectura
        </button>
      </div>

      {hasNodes && (
        <div
          className="p-4 rounded-2xl border"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--ase-fg-muted)' }}>
            <GitCommitHorizontal className="w-4 h-4" style={{ color: 'var(--ase-accent)' }} />
            Mapa de Nodos Activos ({library.nodes?.length})
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            {library.nodes?.map((node, i) => (
              <div
                key={i}
                className="shrink-0 w-40 p-2.5 rounded-xl border text-xs leading-snug"
                style={{
                  backgroundColor: 'var(--ase-bg-elevated)',
                  borderColor: 'var(--ase-border)',
                }}
              >
                <span
                  className="block font-bold text-[11px] mb-1"
                  style={{ color: 'var(--ase-accent)' }}
                >
                  NODO {i + 1}
                </span>
                {node}
              </div>
            ))}
          </div>
        </div>
      )}

      {hasSection1 ? (
        <FormattedMarkdownCard
          text={reading.retro}
          label={`SECCIÓN 1 · Retro en PUENTE_VIVO_ASE (${reading.id})`}
        />
      ) : (
        <div
          className="p-5 rounded-2xl border border-dashed text-sm"
          style={{
            borderColor: 'var(--ase-border)',
            color: 'var(--ase-fg-muted)',
          }}
        >
          Esta lectura ({reading.id}) no incluye un bloque <b>SECCIÓN 1</b> de retroalimentación previa.
        </div>
      )}

      {retroDocText && (
        <div className="space-y-2">
          {library.retroDoc?.viewUrl && (
            <div className="flex justify-end">
              <a
                href={library.retroDoc.viewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs inline-flex items-center gap-1 underline"
                style={{ color: 'var(--ase-ui)' }}
              >
                Abrir RETRO_ASE en Drive <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
          <FormattedMarkdownCard
            text={retroDocText}
            label="Historial RETRO_ASE (Google Drive)"
          />
        </div>
      )}
    </div>
  );
};
