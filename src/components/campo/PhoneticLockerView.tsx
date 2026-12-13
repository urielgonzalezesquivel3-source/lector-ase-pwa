import React, { useMemo, useRef, useState } from 'react';
import { Download, Edit3, FileUp, Search } from 'lucide-react';
import { PHONETIC_RULES } from '../../data/fieldProtocolData';
import { norm } from '../../lib/aseParser';
import type { CasilleroState, PhoneticPeg } from '../../types/ase';
import { ModalDialog } from '../ModalDialog';

interface PhoneticLockerViewProps {
  casillero: CasilleroState;
  onUpdateCasillero: (updater: (prev: CasilleroState) => CasilleroState) => void;
  onNotify: (msg: string) => void;
}

const DECADE_FILTERS = [
  ['ALL', 'Todos'],
  ['0-9', '0–9'],
  ['00', '00–09'],
  ['10', '10–19'],
  ['20', '20–29'],
  ['30', '30–39'],
  ['40', '40–49'],
  ['50', '50–59'],
  ['60', '60–69'],
  ['70', '70–79'],
  ['80', '80–89'],
  ['90', '90–100'],
] as const;

function sortPegKeys(a: string, b: string): number {
  const isSingleA = a.length === 1;
  const isSingleB = b.length === 1;
  if (isSingleA !== isSingleB) return isSingleA ? -1 : 1;
  return parseInt(a, 10) - parseInt(b, 10);
}

export const PhoneticLockerView: React.FC<PhoneticLockerViewProps> = ({
  casillero,
  onUpdateCasillero,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [decade, setDecade] = useState<string>('ALL');
  const [editingPeg, setEditingPeg] = useState<PhoneticPeg | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const orderedPegs = useMemo(() => {
    return Object.keys(casillero.pegs)
      .sort(sortPegKeys)
      .map((k) => casillero.pegs[k]);
  }, [casillero.pegs]);

  const filteredPegs = useMemo(() => {
    const q = norm(search.trim());
    return orderedPegs.filter((p) => {
      if (q) {
        const numExact = p.num === search.trim();
        if (numExact) return true;
        return (
          p.num.includes(search.trim()) ||
          norm(p.word).includes(q) ||
          norm(p.image).includes(q) ||
          norm(p.action).includes(q)
        );
      }
      if (decade === 'ALL') return true;
      if (decade === '0-9') return p.num.length === 1;
      if (p.num.length === 1) return false;
      const n = parseInt(p.num, 10);
      const start = parseInt(decade, 10);
      const end = start === 90 ? 100 : start + 9;
      return n >= start && n <= end;
    });
  }, [orderedPegs, search, decade]);

  const handleSavePeg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPeg) return;
    onUpdateCasillero((prev) => ({
      ...prev,
      pegs: {
        ...prev.pegs,
        [editingPeg.num]: editingPeg,
      },
    }));
    setEditingPeg(null);
    onNotify(`Casillero [${editingPeg.num}] actualizado`);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(casillero.pegs, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'casillero_fonetico_ase.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Casillero exportado en JSON');
  };

  const exportMarkdown = () => {
    const lines = [
      '# Casillero Mental Fonético ASE (0–9 y 00–100)',
      '',
      'Regla oficial: `1: T, D | 2: N, Ñ | 3: M | 4: C, K, Q | 5: L | 6: S, Z | 7: F | 8: CH, J, G | 9: V, B, P | 0: R`',
      '',
      '| Número | Consonantes | Palabra | Imagen vívida | Acción |',
      '| --- | --- | --- | --- | --- |',
      ...orderedPegs.map(
        (p) => `| ${p.num} | ${p.consonants} | ${p.word} | ${p.image} | ${p.action} |`
      ),
      '',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'casillero_fonetico_ase.md';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Casillero exportado en Markdown');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      if (file.name.endsWith('.json') || text.trim().startsWith('{')) {
        const parsed = JSON.parse(text) as Record<string, PhoneticPeg>;
        onUpdateCasillero((prev) => ({
          ...prev,
          pegs: { ...prev.pegs, ...parsed },
        }));
        onNotify('Casillero JSON importado');
      } else {
        // Parse Markdown table rows: | 46 | C-S | Casa | Imagen | Acción |
        let count = 0;
        const updates: Record<string, PhoneticPeg> = {};
        text.split('\n').forEach((line) => {
          const m = line.match(/^\|\s*(\d{1,3})\s*\|\s*([^|]*)\|\s*([^|]*)\|\s*([^|]*)\|\s*([^|]*)\|/);
          if (m) {
            const num = m[1].trim();
            updates[num] = {
              num,
              consonants: m[2].trim(),
              word: m[3].trim(),
              image: m[4].trim(),
              action: m[5].trim(),
            };
            count++;
          }
        });
        if (!count) throw new Error('No se encontraron filas válidas.');
        onUpdateCasillero((prev) => ({
          ...prev,
          pegs: { ...prev.pegs, ...updates },
        }));
        onNotify(`Importadas ${count} entradas desde Markdown`);
      }
    } catch {
      onNotify('No se pudo importar el archivo. Verifica el formato JSON o tabla Markdown.');
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Casillero Mental Fonético (00–100)
          </h2>
          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Toca cualquier número para editar su palabra, imagen y acción sensorial.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={exportJson}
            className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
            style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={exportMarkdown}
            className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
            style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
          >
            <Download className="w-3.5 h-3.5" /> .MD
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
            style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
          >
            <FileUp className="w-3.5 h-3.5" /> Importar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.md,.txt"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Official Phonetic Rule Table (0–9) */}
      <div
        className="p-3 rounded-2xl border"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div
          className="text-[10px] font-bold uppercase tracking-widest mb-2"
          style={{ color: 'var(--ase-accent)' }}
        >
          Regla Oficial de Conversión Fonética (0–9)
        </div>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {PHONETIC_RULES.map((r) => (
            <button
              key={r.digit}
              type="button"
              onClick={() => setSearch(r.digit)}
              title={r.mnemonic}
              className="p-1.5 rounded-xl border text-center transition-colors"
              style={{
                backgroundColor: 'var(--ase-bg-elevated)',
                borderColor: 'var(--ase-border-subtle)',
              }}
            >
              <span
                className="block font-mono font-bold text-sm"
                style={{ color: 'var(--ase-accent)' }}
              >
                {r.digit}
              </span>
              <span className="block text-[11px] font-semibold leading-tight">
                {r.letters}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Instant Search + Decade Pills */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ase-fg-faint)' }}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar número (ej. 46, 84, 99) o palabra…"
            aria-label="Buscar en el casillero mental"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--ase-surface)',
              borderColor: 'var(--ase-border)',
            }}
          />
        </div>

        {!search.trim() && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {DECADE_FILTERS.map(([key, label]) => {
              const active = decade === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDecade(key)}
                  className="min-h-[34px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--ase-accent)' : 'var(--ase-surface)',
                    borderColor: active ? 'var(--ase-accent)' : 'var(--ase-border)',
                    color: active ? 'var(--ase-accent-ink)' : 'var(--ase-fg-muted)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Peg Grid */}
      <div className="grid sm:grid-cols-2 gap-2.5">
        {filteredPegs.map((peg) => (
          <button
            key={peg.num}
            type="button"
            onClick={() => setEditingPeg({ ...peg })}
            className="p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors hover:brightness-110"
            style={{
              backgroundColor: 'var(--ase-surface)',
              borderColor: 'var(--ase-border)',
            }}
          >
            <div
              className="shrink-0 w-12 h-12 rounded-xl flex flex-col items-center justify-center font-mono border"
              style={{
                backgroundColor: 'var(--ase-accent-soft)',
                borderColor: 'var(--ase-hl-border)',
              }}
            >
              <span className="text-base font-bold leading-none" style={{ color: 'var(--ase-accent)' }}>
                {peg.num}
              </span>
              <span className="text-[10px] mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
                {peg.consonants}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm font-semibold truncate">{peg.word}</strong>
                <Edit3 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ase-fg-faint)' }} />
              </div>
              <p className="text-xs m-0 mt-0.5 line-clamp-1" style={{ color: 'var(--ase-fg-muted)' }}>
                {peg.image}
              </p>
              <p className="text-[11px] m-0 mt-0.5 line-clamp-1" style={{ color: 'var(--ase-ui)' }}>
                ⚡ {peg.action}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Edit Peg Modal */}
      <ModalDialog
        open={!!editingPeg}
        onClose={() => setEditingPeg(null)}
        title={editingPeg ? `Casillero [${editingPeg.num}] · ${editingPeg.consonants}` : 'Editar casillero'}
        subtitle="Personaliza tu ancla fonética local"
      >
        {editingPeg && (
          <form onSubmit={handleSavePeg} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--ase-fg-muted)' }}>
                Palabra ancla
              </label>
              <input
                type="text"
                required
                value={editingPeg.word}
                onChange={(e) => setEditingPeg({ ...editingPeg, word: e.target.value })}
                className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm font-semibold"
                style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--ase-fg-muted)' }}>
                Imagen sensorial vívida
              </label>
              <input
                type="text"
                value={editingPeg.image}
                onChange={(e) => setEditingPeg({ ...editingPeg, image: e.target.value })}
                className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--ase-fg-muted)' }}>
                Acción exagerada / movimiento
              </label>
              <input
                type="text"
                value={editingPeg.action}
                onChange={(e) => setEditingPeg({ ...editingPeg, action: e.target.value })}
                className="w-full min-h-[42px] px-3.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPeg(null)}
                className="min-h-[44px] px-4 rounded-xl border text-sm font-semibold"
                style={{ borderColor: 'var(--ase-border)' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--ase-accent)',
                  color: 'var(--ase-accent-ink)',
                }}
              >
                Guardar ancla
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};
