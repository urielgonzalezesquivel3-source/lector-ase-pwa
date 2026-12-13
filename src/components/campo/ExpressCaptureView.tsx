import React, { useMemo, useState } from 'react';
import { Bolt, Copy, Download, Search, Trash2 } from 'lucide-react';
import { QUICK_SIGNAL_CHIPS } from '../../data/fieldProtocolData';
import { dstr, norm } from '../../lib/aseParser';
import { randomId } from '../../lib/storage';
import type { ExpressCaptureItem } from '../../types/ase';

interface ExpressCaptureViewProps {
  captures: ExpressCaptureItem[];
  onUpdateCaptures: (next: ExpressCaptureItem[]) => void;
  onNotify: (msg: string) => void;
}

export const ExpressCaptureView: React.FC<ExpressCaptureViewProps> = ({
  captures,
  onUpdateCaptures,
  onNotify,
}) => {
  const [alias, setAlias] = useState('');
  const [context, setContext] = useState('');
  const [fact1, setFact1] = useState('');
  const [fact2, setFact2] = useState('');
  const [fact3, setFact3] = useState('');
  const [signalObserved, setSignalObserved] = useState('');
  const [search, setSearch] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!alias.trim()) return;
    const item: ExpressCaptureItem = {
      id: randomId(8),
      createdAt: Date.now(),
      alias: alias.trim(),
      context: context.trim(),
      keyFacts: [fact1.trim(), fact2.trim(), fact3.trim()],
      signalObserved: signalObserved.trim(),
    };
    onUpdateCaptures([item, ...captures]);
    setAlias('');
    setContext('');
    setFact1('');
    setFact2('');
    setFact3('');
    setSignalObserved('');
    onNotify('Captura Express guardada');
  };

  const toggleSignalChip = (chip: string) => {
    setSignalObserved((prev) => {
      if (prev.includes(chip)) {
        return prev
          .split(' · ')
          .filter((x) => x && x !== chip)
          .join(' · ');
      }
      return prev ? `${prev} · ${chip}` : chip;
    });
  };

  const filtered = useMemo(() => {
    const q = norm(search.trim());
    if (!q) return captures;
    return captures.filter(
      (c) =>
        norm(c.alias).includes(q) ||
        norm(c.context).includes(q) ||
        c.keyFacts.some((f) => norm(f).includes(q)) ||
        norm(c.signalObserved).includes(q)
    );
  }, [captures, search]);

  const buildMarkdownExport = () => {
    const lines = [
      `# Capturas Express Post-Interacción ASE (${captures.length})`,
      '',
      ...captures.map((c) => {
        const dt = new Date(c.createdAt).toLocaleString('es-MX');
        const facts = c.keyFacts.filter(Boolean);
        return [
          `## ${c.alias}${c.context ? ` · ${c.context}` : ''}`,
          `- Fecha: ${dt}`,
          `- 3 Datos clave: ${facts.length ? facts.join(' | ') : '(sin datos)'}`,
          `- Señal observada: ${c.signalObserved || '(sin señal registrada)'}`,
          '',
        ].join('\n');
      }),
    ];
    return lines.join('\n');
  };

  const handleExportMd = () => {
    const md = buildMarkdownExport();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `capturas_campo_ase_${dstr(new Date())}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Historial exportado en Markdown');
  };

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownExport());
      onNotify('Historial copiado al portapapeles');
    } catch {
      onNotify('No se pudo copiar automáticamente');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Captura Express Post-Interacción (18 s)
          </h2>
          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Fija nombre, contexto, 3 datos de puente y señal justo al retirarte.
          </p>
        </div>
        {captures.length > 0 && (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
            >
              <Copy className="w-3.5 h-3.5" /> Copiar
            </button>
            <button
              type="button"
              onClick={handleExportMd}
              className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
            >
              <Download className="w-3.5 h-3.5" /> Exportar .MD
            </button>
          </div>
        )}
      </div>

      {/* 18-Second Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 sm:p-5 rounded-2xl border space-y-3.5"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="cap-alias"
              className="block text-xs font-semibold uppercase tracking-wider mb-1"
              style={{ color: 'var(--ase-accent)' }}
            >
              Nombre / Apodo único *
            </label>
            <input
              id="cap-alias"
              type="text"
              required
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="Ej. Frida (Redes · ancla fresa)"
              className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
            />
          </div>
          <div>
            <label
              htmlFor="cap-context"
              className="block text-xs font-semibold uppercase tracking-wider mb-1"
              style={{ color: 'var(--ase-fg-muted)' }}
            >
              Lugar / Contexto
            </label>
            <input
              id="cap-context"
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Ej. Cafetería piso 3 · 14:20"
              className="w-full min-h-[44px] px-3.5 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
            />
          </div>
        </div>

        <div>
          <span
            className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--ase-fg-muted)' }}
          >
            3 Datos clave (para retomar puente después)
          </span>
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={fact1}
              onChange={(e) => setFact1(e.target.value)}
              placeholder="1. Estudió / hace…"
              aria-label="Dato clave 1"
              className="min-h-[42px] px-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
            />
            <input
              type="text"
              value={fact2}
              onChange={(e) => setFact2(e.target.value)}
              placeholder="2. Gusto / proyecto…"
              aria-label="Dato clave 2"
              className="min-h-[42px] px-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
            />
            <input
              type="text"
              value={fact3}
              onChange={(e) => setFact3(e.target.value)}
              placeholder="3. Puente pendiente…"
              aria-label="Dato clave 3"
              className="min-h-[42px] px-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="cap-signal"
            className="block text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--ase-fg-muted)' }}
          >
            Señal observada
          </label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_SIGNAL_CHIPS.map((chip) => {
              const active = signalObserved.includes(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => toggleSignalChip(chip)}
                  className="min-h-[32px] px-2.5 rounded-full text-xs font-medium border"
                  style={{
                    backgroundColor: active ? 'var(--ase-accent-soft)' : 'var(--ase-bg-elevated)',
                    borderColor: active ? 'var(--ase-accent)' : 'var(--ase-border)',
                    color: active ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                  }}
                >
                  {chip}
                </button>
              );
            })}
          </div>
          <input
            id="cap-signal"
            type="text"
            value={signalObserved}
            onChange={(e) => setSignalObserved(e.target.value)}
            placeholder="Toque rápido arriba o escribe detalle…"
            className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
          />
        </div>

        <button
          type="submit"
          disabled={!alias.trim()}
          className="w-full min-h-[48px] rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-40"
          style={{
            backgroundColor: 'var(--ase-accent)',
            color: 'var(--ase-accent-ink)',
          }}
        >
          <Bolt className="w-4 h-4" />
          Guardar Captura Express
        </button>
      </form>

      {/* Local History */}
      {captures.length > 0 && (
        <section className="space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ase-fg-faint)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Buscar en ${captures.length} capturas…`}
              className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
            />
          </div>

          <div className="space-y-2.5">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border space-y-2"
                style={{
                  backgroundColor: 'var(--ase-surface)',
                  borderColor: 'var(--ase-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold m-0">{item.alias}</h3>
                    <span className="text-xs" style={{ color: 'var(--ase-fg-faint)' }}>
                      {item.context ? `${item.context} · ` : ''}
                      {new Date(item.createdAt).toLocaleString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Borrar captura"
                    onClick={() =>
                      onUpdateCaptures(captures.filter((c) => c.id !== item.id))
                    }
                    className="p-1.5 rounded-lg"
                    style={{ color: 'var(--ase-fg-faint)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {item.keyFacts.some(Boolean) && (
                  <ul className="m-0 pl-4 text-sm space-y-0.5" style={{ color: 'var(--ase-fg)' }}>
                    {item.keyFacts.filter(Boolean).map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                )}

                {item.signalObserved && (
                  <div
                    className="text-xs pt-1.5 border-t"
                    style={{
                      borderColor: 'var(--ase-border-subtle)',
                      color: 'var(--ase-ok)',
                    }}
                  >
                    Señal: {item.signalObserved}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
