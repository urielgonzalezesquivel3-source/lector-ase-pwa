import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Crosshair, Zap } from 'lucide-react';
import { PROTOCOL_PHASES } from '../../data/fieldProtocolData';
import type { ProtocolPhase } from '../../types/ase';

export const ProtocolCardsView: React.FC = () => {
  const [activeId, setActiveId] = useState<ProtocolPhase['id']>('F0');
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const id = (entry.target as HTMLElement).dataset.phaseId as ProtocolPhase['id'];
            if (id) setActiveId(id);
          }
        });
      },
      { root, threshold: 0.65 }
    );
    PROTOCOL_PHASES.forEach((p) => {
      const el = cardRefs.current[p.id];
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollToPhase = (id: ProtocolPhase['id']) => {
    setActiveId(id);
    const el = cardRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const activeIdx = PROTOCOL_PHASES.findIndex((p) => p.id === activeId);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Protocolo de Campo (F0 → F4)
          </h2>
          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Consulta en 5 segundos · Desliza horizontalmente o toca la fase.
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            disabled={activeIdx <= 0}
            onClick={() => activeIdx > 0 && scrollToPhase(PROTOCOL_PHASES[activeIdx - 1].id)}
            aria-label="Fase anterior"
            className="min-w-[38px] min-h-[38px] rounded-xl border inline-flex items-center justify-center disabled:opacity-35"
            style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={activeIdx >= PROTOCOL_PHASES.length - 1}
            onClick={() =>
              activeIdx < PROTOCOL_PHASES.length - 1 &&
              scrollToPhase(PROTOCOL_PHASES[activeIdx + 1].id)
            }
            aria-label="Siguiente fase"
            className="min-w-[38px] min-h-[38px] rounded-xl border inline-flex items-center justify-center disabled:opacity-35"
            style={{ backgroundColor: 'var(--ase-surface)', borderColor: 'var(--ase-border)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 1-Tap Phase Pills */}
      <div className="grid grid-cols-5 gap-1.5">
        {PROTOCOL_PHASES.map((p) => {
          const active = p.id === activeId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => scrollToPhase(p.id)}
              className="min-h-[44px] rounded-xl border font-semibold text-xs flex flex-col items-center justify-center transition-colors"
              style={{
                backgroundColor: active ? 'var(--ase-accent)' : 'var(--ase-surface)',
                borderColor: active ? 'var(--ase-accent)' : 'var(--ase-border)',
                color: active ? 'var(--ase-accent-ink)' : 'var(--ase-fg-muted)',
              }}
            >
              <span className="font-bold text-sm leading-none">{p.code}</span>
              <span className="text-[10px] opacity-85 truncate max-w-full px-1 mt-0.5">
                {p.title.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Swipeable Snap Carousel */}
      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-2"
      >
        {PROTOCOL_PHASES.map((phase) => (
          <article
            key={phase.id}
            ref={(el) => {
              cardRefs.current[phase.id] = el;
            }}
            data-phase-id={phase.id}
            className="snap-center shrink-0 w-full p-5 sm:p-6 rounded-2xl border space-y-4"
            style={{
              backgroundColor: 'var(--ase-surface)',
              borderColor: 'var(--ase-border)',
            }}
          >
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--ase-border-subtle)' }}>
              <div className="flex items-center gap-2.5">
                <span
                  className="px-2.5 py-1 rounded-lg font-mono font-bold text-sm"
                  style={{
                    backgroundColor: 'var(--ase-accent)',
                    color: 'var(--ase-accent-ink)',
                  }}
                >
                  {phase.code}
                </span>
                <div>
                  <h3 className="text-lg font-semibold m-0 leading-tight">{phase.title}</h3>
                  <span className="text-xs" style={{ color: 'var(--ase-fg-faint)' }}>
                    Ventana: {phase.window}
                  </span>
                </div>
              </div>
            </div>

            {/* 1. Único Foco Mental */}
            <div
              className="p-3.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--ase-accent-soft)',
                borderColor: 'var(--ase-hl-border)',
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 mb-1"
                style={{ color: 'var(--ase-accent)' }}
              >
                <Crosshair className="w-3.5 h-3.5" />
                Único Foco Mental
              </div>
              <p className="text-sm sm:text-base font-semibold m-0 leading-snug">
                {phase.focoMental}
              </p>
            </div>

            {/* 2. Conducta Clave */}
            <div className="space-y-2">
              <div
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'var(--ase-ui)' }}
              >
                <Zap className="w-3.5 h-3.5" />
                Conducta Clave
              </div>
              <ul className="m-0 pl-0 list-none space-y-2">
                {phase.conductaClave.map((item, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-xl border text-sm leading-relaxed flex items-start gap-2.5"
                    style={{
                      backgroundColor: 'var(--ase-bg-elevated)',
                      borderColor: 'var(--ase-border-subtle)',
                    }}
                  >
                    <span
                      className="shrink-0 w-5 h-5 rounded-full text-xs font-bold inline-flex items-center justify-center mt-0.5"
                      style={{
                        backgroundColor: 'var(--ase-surface-2)',
                        color: 'var(--ase-accent)',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. Señal de Paso & 4. Error a Evitar */}
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <div
                className="p-3.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--ase-bg-elevated)',
                  borderColor: 'var(--ase-border)',
                }}
              >
                <div
                  className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 mb-1"
                  style={{ color: 'var(--ase-ok)' }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Señal de Paso
                </div>
                <p className="text-xs sm:text-sm m-0 leading-relaxed" style={{ color: 'var(--ase-fg-muted)' }}>
                  {phase.senalDePaso}
                </p>
              </div>

              <div
                className="p-3.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--ase-bg-elevated)',
                  borderColor: 'var(--ase-border)',
                }}
              >
                <div
                  className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 mb-1"
                  style={{ color: 'var(--ase-bad)' }}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Error a Evitar
                </div>
                <p className="text-xs sm:text-sm m-0 leading-relaxed" style={{ color: 'var(--ase-fg-muted)' }}>
                  {phase.errorAEvitar}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
