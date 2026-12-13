import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, Layers, RotateCcw } from 'lucide-react';
import type {
  ParsedReading,
  ReadingStoreState,
  SpacedCard,
} from '../../types/ase';
import { dstr, srUpdate } from '../../lib/aseParser';

interface FlashcardsViewProps {
  reading: ParsedReading;
  cardsDb: Record<string, SpacedCard>;
  store: ReadingStoreState;
  onUpdateCardsDb: (next: Record<string, SpacedCard>) => void;
  onUpdateStore: (updater: (prev: ReadingStoreState) => ReadingStoreState) => void;
  onGoToRecall: () => void;
}

type DeckScope = 'due' | 'current' | 'all';

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  reading,
  cardsDb,
  store,
  onUpdateCardsDb,
  onUpdateStore,
  onGoToRecall,
}) => {
  const [today] = useState(() => dstr(new Date()));
  const allCards = useMemo(() => Object.values(cardsDb), [cardsDb]);
  const currentReadingCards = useMemo(
    () => allCards.filter((c) => c.lect === reading.id),
    [allCards, reading.id]
  );
  const dueCards = useMemo(
    () => allCards.filter((c) => c.due <= today),
    [allCards, today]
  );

  const computePoolIds = (targetScope: DeckScope) => {
    const pool =
      targetScope === 'current'
        ? currentReadingCards.length
          ? currentReadingCards
          : dueCards
        : targetScope === 'due'
        ? dueCards
        : allCards;
    return pool.map((c) => c.id);
  };

  const [scope, setScope] = useState<DeckScope>('current');
  const [queue, setQueue] = useState<string[]>(() => computePoolIds('current'));
  const [revealed, setRevealed] = useState(false);
  const [scratchAnswer, setScratchAnswer] = useState('');

  const handleSelectScope = (nextScope: DeckScope) => {
    setScope(nextScope);
    setQueue(computePoolIds(nextScope));
    setRevealed(false);
    setScratchAnswer('');
  };

  const activeCardId = queue[0] || null;
  const activeCard = activeCardId ? cardsDb[activeCardId] : null;

  const rateCard = (rating: 'again' | 'hard' | 'good') => {
    if (!activeCard) return;
    const updated = srUpdate(activeCard, rating, today);
    const nextDb = { ...cardsDb, [activeCard.id]: updated };
    onUpdateCardsDb(nextDb);

    const typed = scratchAnswer.trim();
    onUpdateStore((prev) => {
      const nextCardRes = {
        ...(prev.cardRes || {}),
        [activeCard.id]: {
          front: activeCard.front,
          rating,
          ans: typed,
        },
      };
      const nextMarked = [...prev.marked];
      if (rating === 'again' || rating === 'hard') {
        const idx = nextMarked.findIndex((m) => m.id === activeCard.id);
        if (idx < 0) {
          nextMarked.push({
            id: activeCard.id,
            front: activeCard.front,
            rating,
            ans: typed,
          });
        } else if (rating === 'again') {
          nextMarked[idx] = { ...nextMarked[idx], rating: 'again', ans: typed };
        }
      }
      return {
        ...prev,
        cardRes: nextCardRes,
        marked: nextMarked,
      };
    });

    setQueue((prev) => {
      const rest = prev.slice(1);
      return rating === 'again' ? [...rest, activeCard.id] : rest;
    });
    setRevealed(false);
    setScratchAnswer('');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Tarjetas de Repaso Activo
          </h2>
          <p className="text-sm m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Intervalos espaciados (0, 1, 3, 7, 14, 30, 60 días).
          </p>
        </div>

        {/* Scope Selector */}
        <div className="flex gap-1.5">
          {(
            [
              ['current', `Esta lectura (${currentReadingCards.length})`],
              ['due', `Por repasar (${dueCards.length})`],
              ['all', `Todas (${allCards.length})`],
            ] as const
          ).map(([key, label]) => {
            const active = scope === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectScope(key)}
                className="min-h-[36px] px-3 rounded-xl text-xs font-semibold border"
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

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div
          className="p-3 rounded-xl border text-center"
          style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
        >
          <div className="text-lg font-bold font-mono">{dueCards.length}</div>
          <div className="text-[11px]" style={{ color: 'var(--ase-fg-muted)' }}>
            Pendientes hoy
          </div>
        </div>
        <div
          className="p-3 rounded-xl border text-center"
          style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
        >
          <div className="text-lg font-bold font-mono">{currentReadingCards.length}</div>
          <div className="text-[11px]" style={{ color: 'var(--ase-fg-muted)' }}>
            En {reading.id}
          </div>
        </div>
        <div
          className="p-3 rounded-xl border text-center"
          style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
        >
          <div className="text-lg font-bold font-mono">
            {Object.keys(store.cardRes || {}).length}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ase-fg-muted)' }}>
            Hechas en sesión
          </div>
        </div>
      </div>

      {allCards.length === 0 ? (
        <div
          className="p-6 rounded-2xl border border-dashed text-center text-sm"
          style={{ borderColor: 'var(--ase-border)', color: 'var(--ase-fg-muted)' }}
        >
          Esta lectura no contiene tarjetas en SECCIÓN 3 todavía.
        </div>
      ) : !activeCard ? (
        <div
          className="p-6 rounded-2xl border text-center space-y-4"
          style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
        >
          <CheckCircle2 className="w-10 h-10 mx-auto" style={{ color: 'var(--ase-ok)' }} />
          <div>
            <h3 className="text-lg font-semibold m-0">Mazo completado</h3>
            <p className="text-sm m-0 mt-1" style={{ color: 'var(--ase-fg-muted)' }}>
              Terminaste las tarjetas seleccionadas. Puedes volver a Recuerdo Libre para afinar y guardar tu sesión.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const pool =
                  scope === 'current' && currentReadingCards.length
                    ? currentReadingCards
                    : allCards;
                setQueue(pool.map((c) => c.id));
                setRevealed(false);
              }}
              className="min-h-[42px] px-4 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
              style={{ borderColor: 'var(--ase-border)' }}
            >
              <Layers className="w-3.5 h-3.5" />
              Repasar de nuevo
            </button>
            <button
              type="button"
              onClick={onGoToRecall}
              className="min-h-[42px] px-4 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor: 'var(--ase-accent)',
                color: 'var(--ase-accent-ink)',
              }}
            >
              Ir a Recuerdo Libre
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive Flashcard */}
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            className="w-full min-h-[230px] p-6 sm:p-8 rounded-2xl border text-center flex flex-col items-center justify-center gap-3 transition-transform active:scale-[0.995]"
            style={{
              backgroundColor: 'var(--ase-surface)',
              borderColor: revealed ? 'var(--ase-accent)' : 'var(--ase-border)',
            }}
          >
            <span
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: revealed ? 'var(--ase-accent)' : 'var(--ase-fg-faint)' }}
            >
              {activeCard.lect}
              {activeCard.label ? ` · ${activeCard.label}` : ''} ·{' '}
              {revealed ? 'REVERSO (RESPUESTA)' : 'FRENTE (PREGUNTA)'}
            </span>
            <p
              className="text-lg sm:text-xl leading-relaxed m-0 max-w-xl"
              style={{ fontFamily: 'var(--ase-serif)', color: 'var(--ase-fg)' }}
            >
              {revealed
                ? activeCard.back || '(Sin reverso registrado)'
                : activeCard.front}
            </p>
            <span className="text-xs mt-2" style={{ color: 'var(--ase-fg-faint)' }}>
              {revealed
                ? 'Evalúa abajo tu retención'
                : 'Toca la tarjeta para voltear'}
            </span>
          </button>

          {!revealed ? (
            <div className="space-y-2.5">
              <textarea
                rows={2}
                value={scratchAnswer}
                onChange={(e) => setScratchAnswer(e.target.value)}
                placeholder="Opcional: escribe tu respuesta antes de voltear para evitar ilusión de competencia…"
                aria-label="Respuesta previa opcional"
                className="w-full rounded-xl border p-3 text-sm"
                style={{
                  backgroundColor: 'var(--ase-surface)',
                  borderColor: 'var(--ase-border)',
                  color: 'var(--ase-fg)',
                }}
              />
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="w-full min-h-[46px] rounded-xl font-semibold text-sm"
                style={{
                  backgroundColor: 'var(--ase-ui)',
                  color: 'var(--ase-ui-ink)',
                }}
              >
                Mostrar respuesta
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {scratchAnswer.trim() && (
                <div
                  className="p-3.5 rounded-xl border text-sm"
                  style={{
                    backgroundColor: 'var(--ase-bg-elevated)',
                    borderColor: 'var(--ase-border)',
                  }}
                >
                  <span
                    className="block text-[11px] font-semibold uppercase tracking-wider mb-1"
                    style={{ color: 'var(--ase-fg-muted)' }}
                  >
                    Tu respuesta escrita:
                  </span>
                  {scratchAnswer}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => rateCard('again')}
                  className="min-h-[50px] px-3 rounded-xl font-semibold text-xs sm:text-sm border inline-flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--ase-surface)',
                    borderColor: 'var(--ase-bad)',
                    color: 'var(--ase-bad)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  Repasar
                </button>
                <button
                  type="button"
                  onClick={() => rateCard('hard')}
                  className="min-h-[50px] px-3 rounded-xl font-semibold text-xs sm:text-sm border inline-flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--ase-surface)',
                    borderColor: 'var(--ase-warn)',
                    color: 'var(--ase-warn)',
                  }}
                >
                  <HelpCircle className="w-4 h-4" />
                  Dudé
                </button>
                <button
                  type="button"
                  onClick={() => rateCard('good')}
                  className="min-h-[50px] px-3 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--ase-accent)',
                    color: 'var(--ase-accent-ink)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Lo recordé
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-xs m-0" style={{ color: 'var(--ase-fg-faint)' }}>
            Quedan {Math.max(0, queue.length - 1)} tarjetas en la cola actual.
          </p>
        </div>
      )}
    </div>
  );
};
