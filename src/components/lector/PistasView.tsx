import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Compass, Search, UserCheck } from 'lucide-react';
import type { ParsedReading } from '../../types/ase';
import {
  computeBlockCodes,
  extractAuthorsFromBlocks,
  mdBlocks,
  norm,
} from '../../lib/aseParser';

interface PistasViewProps {
  reading: ParsedReading;
  onJumpToBlock: (blockIndex: number) => void;
  compact?: boolean;
}

type FilterMode = 'all' | 'pistas' | 'autores';

export const PistasView: React.FC<PistasViewProps> = ({
  reading,
  onJumpToBlock,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<FilterMode>('all');

  const blockCodes = useMemo(() => computeBlockCodes(reading.md), [reading.md]);

  const pistaBlocks = useMemo(() => {
    if (!reading.pistas.trim()) return [];
    return mdBlocks(reading.pistas);
  }, [reading.pistas]);

  const authors = useMemo(
    () => extractAuthorsFromBlocks(reading.md, blockCodes),
    [reading.md, blockCodes]
  );

  const qNorm = norm(query.trim());

  const filteredPistas = useMemo(() => {
    if (mode === 'autores') return [];
    if (!qNorm) return pistaBlocks;
    return pistaBlocks.filter((b) => norm(b.text).includes(qNorm));
  }, [pistaBlocks, qNorm, mode]);

  const filteredAuthors = useMemo(() => {
    if (mode === 'pistas') return [];
    if (!qNorm) return authors;
    return authors.filter(
      (a) =>
        norm(a.name).includes(qNorm) ||
        a.year.includes(qNorm) ||
        norm(a.snippet).includes(qNorm)
    );
  }, [authors, qNorm, mode]);

  return (
    <div className={compact ? 'space-y-3' : 'max-w-3xl mx-auto space-y-4'}>
      <div>
        <h2 className={`${compact ? 'text-base' : 'text-xl'} font-semibold tracking-tight m-0`}>
          Pistas en tu Mente y Autores
        </h2>
        <p className="text-xs mt-0.5 m-0" style={{ color: 'var(--ase-fg-muted)' }}>
          Anclas espaciales (Tulving) y experimentos detectados en {reading.id}.
        </p>
      </div>

      {/* Search & Filter Controls */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ase-fg-faint)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por estación, ancla, autor o año…"
            aria-label="Filtrar pistas y autores"
            className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--ase-surface)',
              borderColor: 'var(--ase-border)',
              color: 'var(--ase-fg)',
            }}
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', `Todo (${pistaBlocks.length + authors.length})`],
              ['pistas', `Pistas (${pistaBlocks.length})`],
              ['autores', `Autores (${authors.length})`],
            ] as const
          ).map(([key, label]) => {
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className="min-h-[34px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--ase-accent-soft)' : 'var(--ase-surface)',
                  borderColor: active ? 'var(--ase-accent)' : 'var(--ase-border)',
                  color: active ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pista en tu Mente List */}
      {mode !== 'autores' && (
        <section className="space-y-2.5">
          {filteredPistas.length === 0 ? (
            <div
              className="p-4 rounded-xl border border-dashed text-xs"
              style={{
                borderColor: 'var(--ase-border)',
                color: 'var(--ase-fg-muted)',
              }}
            >
              {pistaBlocks.length === 0
                ? 'Esta lectura no trae bloques "Pista en tu Mente".'
                : 'Ninguna pista coincide con tu filtro.'}
            </div>
          ) : (
            filteredPistas.map((b, i) => {
              if (b.t === 'h') {
                return (
                  <div
                    key={i}
                    className="pt-2 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                    style={{ color: 'var(--ase-accent)' }}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    {b.text}
                  </div>
                );
              }
              const m =
                b.text.match(/^(.{2,110}?\)):\s+(.+)$/) ||
                b.text.match(/^(.{2,56}?)\s*(?::|—|–)\s+(.+)$/);
              return (
                <div
                  key={i}
                  className="p-3.5 rounded-xl border text-sm leading-relaxed"
                  style={{
                    backgroundColor: 'var(--ase-hint-bg)',
                    borderColor: 'var(--ase-hint-border)',
                    color: 'var(--ase-hint-fg)',
                  }}
                >
                  {m ? (
                    <>
                      <strong
                        className="block text-xs font-semibold uppercase tracking-wide mb-1"
                        style={{ color: 'var(--ase-accent)' }}
                      >
                        {m[1]}
                      </strong>
                      <span>{m[2]}</span>
                    </>
                  ) : (
                    <span>{b.text}</span>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Extracted Authors & Experiments */}
      {mode !== 'pistas' && filteredAuthors.length > 0 && (
        <section className="space-y-2 pt-1">
          <div
            className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: 'var(--ase-ui)' }}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Autores y Experimentos ({filteredAuthors.length})
          </div>
          <div className="grid gap-2">
            {filteredAuthors.map((a, idx) => (
              <div
                key={`${a.name}-${a.year}-${idx}`}
                className="p-3 rounded-xl border flex items-start justify-between gap-2.5"
                style={{
                  backgroundColor: 'var(--ase-surface)',
                  borderColor: 'var(--ase-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-sm">{a.name}</span>
                    {a.year && (
                      <span
                        className="text-xs font-mono px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--ase-surface-2)',
                          color: 'var(--ase-accent)',
                        }}
                      >
                        {a.year}
                      </span>
                    )}
                  </div>
                  <p
                    className="text-xs m-0 mt-1 line-clamp-2 leading-relaxed"
                    style={{ color: 'var(--ase-fg-muted)' }}
                  >
                    {a.snippet}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToBlock(a.blockIndex)}
                  className="shrink-0 min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--ase-surface-2)',
                    borderColor: 'var(--ase-border)',
                    color: 'var(--ase-ui)',
                  }}
                  title={`Ir al párrafo ${a.pCode}`}
                >
                  {a.pCode}
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
