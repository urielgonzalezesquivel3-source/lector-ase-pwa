import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Highlighter,
  MessageSquarePlus,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  HighlightItem,
  MdBlock,
  ParsedReading,
  ReaderUIPrefs,
  ReadingStoreState,
  ReadingTheme,
} from '../../types/ase';
import { computeBlockCodes } from '../../lib/aseParser';
import { randomId } from '../../lib/storage';
import { ModalDialog } from '../ModalDialog';

interface ReaderViewProps {
  reading: ParsedReading;
  store: ReadingStoreState;
  ui: ReaderUIPrefs;
  onUpdateStore: (updater: (prev: ReadingStoreState) => ReadingStoreState) => void;
  onUpdateUI: (patch: Partial<ReaderUIPrefs>) => void;
  onGoToRecall: () => void;
  onNotify: (msg: string, actionLabel?: string, actionFn?: () => void) => void;
  jumpToBlockIndex: number | null;
  onClearJump: () => void;
}

const NOTE_TAGS = ['Me interesa', 'Quiero practicarlo', 'Idea de video', 'Duda'];

interface SelectionRangeData {
  b: number;
  s: number;
  e: number;
  text: string;
}

function renderHighlightedSegments(
  text: string,
  highlights: HighlightItem[],
  onTapHighlight: (hlId: string) => void
): React.ReactNode {
  if (!highlights.length) return text;
  const sorted = [...highlights].sort((a, b) => a.s - b.s);
  const nodes: React.ReactNode[] = [];
  let pos = 0;

  sorted.forEach((h) => {
    if (h.s < pos || h.e > text.length || h.s >= h.e) return;
    if (h.s > pos) {
      nodes.push(<React.Fragment key={`t-${pos}`}>{text.slice(pos, h.s)}</React.Fragment>);
    }
    nodes.push(
      <mark
        key={h.id}
        data-h={h.id}
        className={h.note ? 'has-note' : ''}
        onClick={(e) => {
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;
          e.stopPropagation();
          onTapHighlight(h.id);
        }}
      >
        {text.slice(h.s, h.e)}
      </mark>
    );
    pos = h.e;
  });

  if (pos < text.length) {
    nodes.push(<React.Fragment key={`t-end-${pos}`}>{text.slice(pos)}</React.Fragment>);
  }
  return nodes;
}

function isPistaBlock(b: MdBlock): boolean {
  return /^Pista en tu Mente\b/i.test(b.text.trim());
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  reading,
  store,
  ui,
  onUpdateStore,
  onUpdateUI,
  onGoToRecall,
  onNotify,
  jumpToBlockIndex,
  onClearJump,
}) => {
  const articleRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [selData, setSelData] = useState<SelectionRangeData | null>(null);
  const [activeNoteHlId, setActiveNoteHlId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteTagsDraft, setNoteTagsDraft] = useState<string[]>([]);
  const [activeParagraphIdx, setActiveParagraphIdx] = useState<number | null>(null);
  const [showHighlightsDrawer, setShowHighlightsDrawer] = useState(false);

  const blockCodes = useMemo(() => computeBlockCodes(reading.md), [reading.md]);

  const highlightsByBlock = useMemo(() => {
    const map: Record<number, HighlightItem[]> = {};
    store.hl.forEach((h) => {
      if (!map[h.b]) map[h.b] = [];
      map[h.b].push(h);
    });
    return map;
  }, [store.hl]);

  // Restore saved scroll position when switching reading
  const lastRestoredReadingRef = useRef<string>('');
  useEffect(() => {
    if (lastRestoredReadingRef.current === reading.id) return;
    lastRestoredReadingRef.current = reading.id;
    if (store.pos > 0 && articleRef.current) {
      const target = articleRef.current.querySelector<HTMLElement>(`[data-b="${store.pos}"]`);
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ block: 'start' });
          window.scrollBy(0, -120);
        }, 60);
      }
    }
  }, [reading.id, store.pos]);

  // Jump from Pistas/Autores tab to specific block
  useEffect(() => {
    if (jumpToBlockIndex === null || !articleRef.current) return;
    const target = articleRef.current.querySelector<HTMLElement>(
      `[data-b="${jumpToBlockIndex}"]`
    );
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    onClearJump();
  }, [jumpToBlockIndex, onClearJump]);

  // Reading progress bar + debounced block scroll memory
  useEffect(() => {
    let rafId = 0;
    let saveTimer: number | undefined;

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const el = articleRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || 660;
        const pct = Math.min(1, Math.max(0, (vh * 0.45 - rect.top) / Math.max(1, rect.height)));
        setProgress(Math.round(pct * 100));

        const blocks = el.querySelectorAll<HTMLElement>('[data-b]');
        let currentBlock = 0;
        for (let i = 0; i < blocks.length; i++) {
          if (blocks[i].getBoundingClientRect().bottom > 140) {
            currentBlock = Number(blocks[i].dataset.b) || 0;
            break;
          }
        }
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(() => {
          onUpdateStore((prev) => (prev.pos === currentBlock ? prev : { ...prev, pos: currentBlock }));
        }, 650);
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(saveTimer);
    };
  }, [onUpdateStore, reading.id]);

  // Native text selection listener (works on iOS Safari & Desktop)
  useEffect(() => {
    let selTimer: number | undefined;
    const onSelectionChange = () => {
      window.clearTimeout(selTimer);
      selTimer = window.setTimeout(() => {
        const sel = window.getSelection();
        const readerEl = articleRef.current;
        if (!sel || sel.isCollapsed || !sel.rangeCount || !readerEl) {
          setSelData(null);
          return;
        }
        const rg = sel.getRangeAt(0);
        if (!readerEl.contains(rg.commonAncestorContainer)) {
          setSelData(null);
          return;
        }
        const blockOf = (n: Node | null): HTMLElement | null => {
          const el = n && (n.nodeType === 1 ? (n as HTMLElement) : n.parentElement);
          return el ? el.closest<HTMLElement>('[data-b]') : null;
        };
        const bs = blockOf(rg.startContainer);
        const be = blockOf(rg.endContainer);
        if (!bs) {
          setSelData(null);
          return;
        }
        const offsetIn = (block: HTMLElement, node: Node, off: number) => {
          const r = document.createRange();
          r.setStart(block, 0);
          r.setEnd(node, off);
          return r.toString().length;
        };
        let s = offsetIn(bs, rg.startContainer, rg.startOffset);
        let e =
          be === bs
            ? offsetIn(bs, rg.endContainer, rg.endOffset)
            : (bs.textContent || '').length;
        const tx = bs.textContent || '';
        while (s < e && /\s/.test(tx[s])) s++;
        while (e > s && /\s/.test(tx[e - 1])) e--;
        if (e - s < 2) {
          setSelData(null);
          return;
        }
        setSelData({
          b: Number(bs.dataset.b),
          s,
          e,
          text: tx.slice(s, e),
        });
      }, 120);
    };

    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      window.clearTimeout(selTimer);
    };
  }, []);

  const openNoteEditor = useCallback(
    (hlId: string) => {
      const target = store.hl.find((x) => x.id === hlId);
      if (!target) return;
      setActiveNoteHlId(hlId);
      setNoteDraft(target.note || '');
      setNoteTagsDraft(target.tags || []);
    },
    [store.hl]
  );

  const createHighlight = (range: SelectionRangeData, openNoteImmediately: boolean) => {
    const existing = store.hl.find(
      (h) => h.b === range.b && range.s < h.e && range.e > h.s
    );
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // ignore
    }
    setSelData(null);

    if (existing) {
      if (openNoteImmediately) {
        openNoteEditor(existing.id);
      } else {
        onNotify('Fragmento ya subrayado', 'Editar nota', () => openNoteEditor(existing.id));
      }
      return;
    }

    const newHl: HighlightItem = {
      id: randomId(7),
      b: range.b,
      s: range.s,
      e: range.e,
      text: range.text,
      note: '',
      tags: [],
      pCode: blockCodes[range.b] || undefined,
      t: Date.now(),
    };

    onUpdateStore((prev) => ({
      ...prev,
      hl: [...prev.hl, newHl],
    }));

    if (openNoteImmediately) {
      setActiveNoteHlId(newHl.id);
      setNoteDraft('');
      setNoteTagsDraft([]);
    } else {
      onNotify('Subrayado guardado', 'Agregar nota', () => {
        setActiveNoteHlId(newHl.id);
        setNoteDraft('');
        setNoteTagsDraft([]);
      });
    }
  };

  const removeHighlight = (hlId: string) => {
    const removed = store.hl.find((x) => x.id === hlId);
    if (!removed) return;
    onUpdateStore((prev) => ({
      ...prev,
      hl: prev.hl.filter((x) => x.id !== hlId),
    }));
    onNotify('Subrayado eliminado', 'Deshacer', () => {
      onUpdateStore((prev) => ({
        ...prev,
        hl: [...prev.hl, removed],
      }));
    });
  };

  const toggleWholeParagraphHighlight = (blockIndex: number) => {
    const blk = reading.md[blockIndex];
    if (!blk) return;
    const fullMatch = store.hl.find(
      (h) => h.b === blockIndex && h.s === 0 && h.e === blk.text.length
    );
    if (fullMatch) {
      removeHighlight(fullMatch.id);
    } else {
      createHighlight({ b: blockIndex, s: 0, e: blk.text.length, text: blk.text }, false);
    }
  };

  const annotateParagraph = (blockIndex: number) => {
    const blk = reading.md[blockIndex];
    if (!blk) return;
    const existing = store.hl.find((h) => h.b === blockIndex);
    if (existing) {
      openNoteEditor(existing.id);
    } else {
      createHighlight({ b: blockIndex, s: 0, e: blk.text.length, text: blk.text }, true);
    }
  };

  const saveNoteChanges = () => {
    if (!activeNoteHlId) return;
    onUpdateStore((prev) => ({
      ...prev,
      hl: prev.hl.map((h) =>
        h.id === activeNoteHlId
          ? { ...h, note: noteDraft.trim(), tags: noteTagsDraft }
          : h
      ),
    }));
    setActiveNoteHlId(null);
    onNotify('Nota al margen guardada');
  };

  const cycleTheme = () => {
    const order: ReadingTheme[] = ['dark', 'sepia', 'light'];
    const next = order[(order.indexOf(ui.theme) + 1) % order.length];
    onUpdateUI({ theme: next });
  };

  const cycleLineHeight = () => {
    const next = ui.lh >= 1.9 ? 1.5 : Number((ui.lh + 0.2).toFixed(1));
    onUpdateUI({ lh: next });
  };

  const activeNoteHighlight = useMemo(
    () => store.hl.find((h) => h.id === activeNoteHlId) || null,
    [store.hl, activeNoteHlId]
  );

  const sortedHighlights = useMemo(
    () => [...store.hl].sort((a, b) => a.b - b.b || a.s - b.s),
    [store.hl]
  );

  const activeParaBlock =
    activeParagraphIdx !== null ? reading.md[activeParagraphIdx] : null;
  const activeParaCode =
    activeParagraphIdx !== null ? blockCodes[activeParagraphIdx] : '';
  const activeParaHasFullHl =
    activeParagraphIdx !== null && activeParaBlock
      ? store.hl.some(
          (h) =>
            h.b === activeParagraphIdx &&
            h.s === 0 &&
            h.e === activeParaBlock.text.length
        )
      : false;

  return (
    <div className="relative">
      {/* Sticky Reading Progress Bar */}
      <div
        className="sticky z-20 h-1 w-full rounded-full overflow-hidden mb-4"
        style={{
          top: 'calc(var(--safe-top) + 60px)',
          backgroundColor: 'var(--ase-surface-2)',
        }}
        role="progressbar"
        aria-label="Progreso de lectura"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full transition-all duration-150"
          style={{
            width: `${progress}%`,
            backgroundColor: 'var(--ase-accent)',
          }}
        />
      </div>

      {/* Editorial Header */}
      <header className="max-w-[68ch] mx-auto mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <span
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--ase-accent)' }}
          >
            {reading.id}
            {reading.puente ? ' · PUENTE VIVO' : ''}
          </span>
          <span className="text-xs" style={{ color: 'var(--ase-fg-faint)' }}>
            {progress}% leído · {store.hl.length} subrayados
          </span>
        </div>
        <h2
          className="text-xl sm:text-2xl font-semibold leading-tight tracking-tight m-0"
          style={{ color: 'var(--ase-fg)' }}
        >
          {reading.title}
        </h2>
        {reading.sub && (
          <p className="text-sm mt-1 m-0" style={{ color: 'var(--ase-fg-muted)' }}>
            {reading.sub}
          </p>
        )}
      </header>

      {/* Editorial Typography & Highlights Controls */}
      <div className="max-w-[68ch] mx-auto flex flex-wrap items-center gap-2 mb-6 pb-4 border-b" style={{ borderColor: 'var(--ase-border-subtle)' }}>
        <button
          type="button"
          onClick={() => onUpdateUI({ size: Math.max(14, ui.size - 1) })}
          aria-label="Reducir tamaño de letra"
          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <Minus className="w-3.5 h-3.5" /> A
        </button>
        <button
          type="button"
          onClick={() => onUpdateUI({ size: Math.min(30, ui.size + 1) })}
          aria-label="Aumentar tamaño de letra"
          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <Plus className="w-3.5 h-3.5" /> A
        </button>
        <button
          type="button"
          onClick={() => onUpdateUI({ sans: !ui.sans })}
          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <Type className="w-3.5 h-3.5" />
          {ui.sans ? 'Sans' : 'Serif'}
        </button>
        <button
          type="button"
          onClick={cycleLineHeight}
          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          Espacio {ui.lh}
        </button>
        <button
          type="button"
          onClick={cycleTheme}
          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold"
          style={{
            backgroundColor: 'var(--ase-surface)',
            borderColor: 'var(--ase-border)',
          }}
        >
          Fondo: {ui.theme === 'dark' ? 'Nocturno' : ui.theme === 'sepia' ? 'Sepia' : 'Claro'}
        </button>
        <button
          type="button"
          onClick={() => setShowHighlightsDrawer(true)}
          className="min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ml-auto"
          style={{
            backgroundColor: 'var(--ase-accent-soft)',
            borderColor: 'var(--ase-hl-border)',
            color: 'var(--ase-fg)',
          }}
        >
          <Bookmark className="w-3.5 h-3.5" style={{ color: 'var(--ase-accent)' }} />
          Subrayados ({store.hl.length})
        </button>
      </div>

      {/* Continuous Nocturnal Reading Body */}
      <article
        ref={articleRef}
        aria-label="Lectura profunda ASE"
        className={`ase-reader-article pb-10 ${ui.sans ? 'is-sans' : ''}`}
      >
        {reading.md.length === 0 ? (
          <div
            className="p-6 rounded-2xl border border-dashed text-center text-sm"
            style={{
              borderColor: 'var(--ase-border)',
              color: 'var(--ase-fg-muted)',
            }}
          >
            Esta lectura no contiene párrafos en SECCIÓN 2 / CUERPO.
          </div>
        ) : (
          reading.md.map((b, idx) => {
            const code = blockCodes[idx];
            const blockHighlights = highlightsByBlock[idx] || [];
            const hasAnyHl = blockHighlights.length > 0;
            const hasNote = blockHighlights.some((h) => !!h.note);
            const pistaCallout = isPistaBlock(b);

            if (b.t === 'tbl' && b.rows && b.rows.length > 0) {
              return (
                <div key={idx} className="my-5 overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--ase-border)' }}>
                  <table className="w-full border-collapse text-sm font-sans">
                    <thead>
                      <tr style={{ backgroundColor: 'var(--ase-surface-2)' }}>
                        {b.rows[0].map((cell, ci) => (
                          <th
                            key={ci}
                            className="text-left p-2.5 border-b font-semibold"
                            style={{ borderColor: 'var(--ase-border)' }}
                          >
                            {cell}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {b.rows.slice(1).map((row, ri) => (
                        <tr key={ri} className="border-b last:border-b-0" style={{ borderColor: 'var(--ase-border-subtle)' }}>
                          {row.map((cell, ci) => (
                            <td key={ci} className="p-2.5 align-top min-w-[130px]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }

            const renderedContent = renderHighlightedSegments(
              b.text,
              blockHighlights,
              openNoteEditor
            );

            return (
              <div
                key={idx}
                className={`group flex items-start gap-2.5 sm:gap-3.5 mb-4 ${
                  pistaCallout ? 'p-3.5 rounded-xl border my-5' : ''
                }`}
                style={
                  pistaCallout
                    ? {
                        backgroundColor: 'var(--ase-hint-bg)',
                        borderColor: 'var(--ase-hint-border)',
                        color: 'var(--ase-hint-fg)',
                      }
                    : undefined
                }
              >
                {/* Margin [Pxx] Quick Action Button */}
                <button
                  type="button"
                  onClick={() => setActiveParagraphIdx(idx)}
                  aria-label={`Acciones del párrafo ${code}`}
                  title={`Toca para subrayar o anotar ${code}`}
                  className="shrink-0 w-[44px] min-h-[34px] mt-1 rounded-lg border text-[11px] font-sans font-semibold tracking-wider inline-flex flex-col items-center justify-center transition-colors"
                  style={{
                    backgroundColor: hasAnyHl ? 'var(--ase-accent-soft)' : 'transparent',
                    borderColor: hasNote
                      ? 'var(--ase-ui)'
                      : hasAnyHl
                      ? 'var(--ase-hl-border)'
                      : 'var(--ase-border)',
                    color: hasNote
                      ? 'var(--ase-ui)'
                      : hasAnyHl
                      ? 'var(--ase-accent)'
                      : 'var(--ase-fg-faint)',
                  }}
                >
                  <span>{code}</span>
                </button>

                {/* Semantic Block Element with exact data-b index for offset calculation */}
                {b.t === 'h' ? (
                  <h3
                    data-b={idx}
                    className={`flex-1 min-w-0 font-sans font-semibold tracking-tight m-0 ${
                      (b.l || 2) <= 2
                        ? 'text-xl sm:text-2xl mt-4 mb-1'
                        : 'text-base sm:text-lg mt-2'
                    }`}
                    style={{
                      color: (b.l || 2) >= 4 ? 'var(--ase-fg-muted)' : 'var(--ase-fg)',
                    }}
                  >
                    {renderedContent}
                  </h3>
                ) : b.t === 'q' ? (
                  <blockquote
                    data-b={idx}
                    className="flex-1 min-w-0 m-0 pl-3.5 border-l-[3px] italic"
                    style={{
                      borderColor: pistaCallout
                        ? 'var(--ase-accent)'
                        : 'var(--ase-border)',
                      color: pistaCallout ? 'var(--ase-hint-fg)' : 'var(--ase-fg-muted)',
                    }}
                  >
                    {renderedContent}
                  </blockquote>
                ) : b.t === 'li' ? (
                  <p className="flex-1 min-w-0 m-0 pl-5 relative">
                    <span
                      aria-hidden="true"
                      className="absolute left-0 font-sans text-sm"
                      style={{ color: 'var(--ase-accent)' }}
                    >
                      {b.m || '•'}
                    </span>
                    {/* data-b envuelve solo el texto: la viñeta no debe contar en las posiciones del subrayado */}
                    <span data-b={idx}>{renderedContent}</span>
                  </p>
                ) : (
                  <p data-b={idx} className="flex-1 min-w-0 m-0">
                    {renderedContent}
                  </p>
                )}
              </div>
            );
          })
        )}

        {reading.md.length > 0 && (
          <div className="mt-10 pt-6 border-t flex justify-center" style={{ borderColor: 'var(--ase-border-subtle)' }}>
            <button
              type="button"
              onClick={onGoToRecall}
              className="min-h-[48px] px-6 rounded-2xl font-sans font-semibold text-sm inline-flex items-center gap-2 shadow-lg transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--ase-accent)',
                color: 'var(--ase-accent-ink)',
              }}
            >
              <Sparkles className="w-4 h-4" />
              Terminé la lectura → Ir a Recuerdo Libre
            </button>
          </div>
        )}
      </article>

      {/* Floating Selection Toolbar */}
      {selData && (
        <div
          role="toolbar"
          aria-label="Acciones de selección"
          onMouseDown={(e) => e.preventDefault()}
          className="fixed left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 p-1.5 rounded-2xl border shadow-2xl"
          style={{
            bottom: 'calc(76px + var(--safe-bottom))',
            backgroundColor: 'var(--ase-surface-2)',
            borderColor: 'var(--ase-border)',
          }}
        >
          <button
            type="button"
            onClick={() => createHighlight(selData, false)}
            className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            style={{
              backgroundColor: 'var(--ase-accent)',
              color: 'var(--ase-accent-ink)',
            }}
          >
            <Highlighter className="w-3.5 h-3.5" />
            Subrayar
          </button>
          <button
            type="button"
            onClick={() => createHighlight(selData, true)}
            className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border"
            style={{
              backgroundColor: 'var(--ase-surface)',
              borderColor: 'var(--ase-border)',
              color: 'var(--ase-fg)',
            }}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            Nota al margen
          </button>
        </div>
      )}

      {/* Quick Paragraph [Pxx] Action Sheet */}
      <ModalDialog
        open={activeParagraphIdx !== null && !!activeParaBlock}
        onClose={() => setActiveParagraphIdx(null)}
        title={`Párrafo [${activeParaCode}]`}
        subtitle="Acción rápida sobre este bloque"
      >
        {activeParaBlock && activeParagraphIdx !== null && (
          <div className="space-y-4">
            <p
              className="text-sm leading-relaxed p-3.5 rounded-xl border m-0 line-clamp-4"
              style={{
                fontFamily: 'var(--ase-serif)',
                backgroundColor: 'var(--ase-bg-elevated)',
                borderColor: 'var(--ase-border-subtle)',
                color: 'var(--ase-fg-muted)',
              }}
            >
              {activeParaBlock.text}
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const idx = activeParagraphIdx;
                  setActiveParagraphIdx(null);
                  toggleWholeParagraphHighlight(idx);
                }}
                className="min-h-[46px] px-4 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 border"
                style={{
                  backgroundColor: activeParaHasFullHl
                    ? 'var(--ase-surface-2)'
                    : 'var(--ase-accent)',
                  color: activeParaHasFullHl
                    ? 'var(--ase-fg)'
                    : 'var(--ase-accent-ink)',
                  borderColor: activeParaHasFullHl
                    ? 'var(--ase-border)'
                    : 'var(--ase-accent)',
                }}
              >
                <Highlighter className="w-4 h-4" />
                {activeParaHasFullHl ? 'Quitar subrayado completo' : 'Subrayar párrafo'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = activeParagraphIdx;
                  setActiveParagraphIdx(null);
                  annotateParagraph(idx);
                }}
                className="min-h-[46px] px-4 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 border"
                style={{
                  backgroundColor: 'var(--ase-ui)',
                  color: 'var(--ase-ui-ink)',
                  borderColor: 'var(--ase-ui)',
                }}
              >
                <MessageSquarePlus className="w-4 h-4" />
                Escribir nota al margen
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Margin Note Editor Drawer */}
      <ModalDialog
        open={!!activeNoteHighlight}
        onClose={() => setActiveNoteHlId(null)}
        title={`Anotación al margen${
          activeNoteHighlight?.pCode || (activeNoteHighlight && blockCodes[activeNoteHighlight.b])
            ? ` · [${activeNoteHighlight.pCode || blockCodes[activeNoteHighlight.b]}]`
            : ''
        }`}
        subtitle="Vinculada en tiempo real a tu sesión ASE"
      >
        {activeNoteHighlight && (
          <div className="space-y-4">
            <blockquote
              className="m-0 p-3.5 rounded-xl border-l-4 text-sm leading-relaxed max-h-36 overflow-y-auto"
              style={{
                fontFamily: 'var(--ase-serif)',
                backgroundColor: 'var(--ase-bg-elevated)',
                borderColor: 'var(--ase-accent)',
                color: 'var(--ase-fg-muted)',
              }}
            >
              “{activeNoteHighlight.text}”
            </blockquote>

            <div>
              <label
                htmlFor="margin-note-input"
                className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
                style={{ color: 'var(--ase-fg-muted)' }}
              >
                Tu reflexión, conexión o ancla
              </label>
              <textarea
                id="margin-note-input"
                autoFocus
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Conecta este párrafo con una escena personal, ancla fonética o aplicación práctica…"
                className="w-full rounded-xl border p-3 text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--ase-bg)',
                  borderColor: 'var(--ase-border)',
                  color: 'var(--ase-fg)',
                }}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {NOTE_TAGS.map((tag) => {
                const active = noteTagsDraft.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setNoteTagsDraft((prev) =>
                        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                      )
                    }
                    className="min-h-[34px] px-3 rounded-full text-xs font-medium border inline-flex items-center gap-1"
                    style={{
                      backgroundColor: active ? 'var(--ase-accent-soft)' : 'var(--ase-surface-2)',
                      borderColor: active ? 'var(--ase-accent)' : 'var(--ase-border)',
                      color: active ? 'var(--ase-accent)' : 'var(--ase-fg-muted)',
                    }}
                  >
                    {active && <Check className="w-3 h-3" />}
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const id = activeNoteHighlight.id;
                  setActiveNoteHlId(null);
                  removeHighlight(id);
                }}
                className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border"
                style={{
                  borderColor: 'var(--ase-border)',
                  color: 'var(--ase-bad)',
                }}
              >
                <Trash2 className="w-4 h-4" />
                Quitar subrayado
              </button>
              <button
                type="button"
                onClick={saveNoteChanges}
                className="min-h-[44px] px-5 rounded-xl text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--ase-accent)',
                  color: 'var(--ase-accent-ink)',
                }}
              >
                Guardar nota
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* All Highlights & Margin Notes Drawer */}
      <ModalDialog
        open={showHighlightsDrawer}
        onClose={() => setShowHighlightsDrawer(false)}
        title={`Subrayados y notas (${sortedHighlights.length})`}
        subtitle={reading.id}
      >
        {sortedHighlights.length === 0 ? (
          <p className="text-sm m-0" style={{ color: 'var(--ase-fg-muted)' }}>
            Aún no hay subrayados en esta lectura. Toca cualquier código <b>[Pxx]</b> o selecciona texto directamente.
          </p>
        ) : (
          <div className="space-y-3">
            {sortedHighlights.map((h) => {
              const code = h.pCode || blockCodes[h.b] || `B${h.b + 1}`;
              return (
                <div
                  key={h.id}
                  className="p-3.5 rounded-xl border space-y-2"
                  style={{
                    backgroundColor: 'var(--ase-bg-elevated)',
                    borderColor: 'var(--ase-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                      style={{
                        backgroundColor: 'var(--ase-accent-soft)',
                        color: 'var(--ase-accent)',
                      }}
                    >
                      [{code}]
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowHighlightsDrawer(false);
                          openNoteEditor(h.id);
                        }}
                        className="text-xs px-2.5 py-1 rounded-lg border"
                        style={{ borderColor: 'var(--ase-border)' }}
                      >
                        {h.note ? 'Editar nota' : '+ Nota'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeHighlight(h.id)}
                        className="text-xs px-2 py-1 rounded-lg border"
                        style={{
                          borderColor: 'var(--ase-border)',
                          color: 'var(--ase-bad)',
                        }}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                  <p
                    className="text-sm m-0 leading-relaxed"
                    style={{ fontFamily: 'var(--ase-serif)' }}
                  >
                    “{h.text}”
                  </p>
                  {h.note && (
                    <p
                      className="text-xs m-0 pt-1.5 border-t leading-relaxed"
                      style={{
                        borderColor: 'var(--ase-border-subtle)',
                        color: 'var(--ase-ui)',
                      }}
                    >
                      ✎ {h.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
