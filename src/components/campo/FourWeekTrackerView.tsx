import React, { useMemo, useState } from 'react';
import { Check, Flame, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { FOUR_WEEK_PLANS } from '../../data/fieldProtocolData';
import { dstr } from '../../lib/aseParser';
import { computeStreak, randomId } from '../../lib/storage';
import type { FieldTrackerState } from '../../types/ase';

interface FourWeekTrackerViewProps {
  tracker: FieldTrackerState;
  onUpdateTracker: (updater: (prev: FieldTrackerState) => FieldTrackerState) => void;
  onNotify: (msg: string) => void;
}

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const FourWeekTrackerView: React.FC<FourWeekTrackerViewProps> = ({
  tracker,
  onUpdateTracker,
  onNotify,
}) => {
  const [quickNote, setQuickNote] = useState('');
  const [editingPlan, setEditingPlan] = useState(false);

  const activeConfig =
    FOUR_WEEK_PLANS.find((w) => w.week === tracker.activeWeek) || FOUR_WEEK_PLANS[0];

  const customPlan = tracker.customPlans[tracker.activeWeek];
  const currentIf = customPlan?.ifCondition ?? activeConfig.ifCondition;
  const currentThen = customPlan?.thenAction ?? activeConfig.thenAction;

  const [{ today, last7Days }] = useState(() => {
    const now = new Date();
    const days: Array<{ key: string; label: string; dayNum: number; isToday: boolean }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      days.push({
        key: dstr(d),
        label: DAY_NAMES[d.getDay()],
        dayNum: d.getDate(),
        isToday: offset === 0,
      });
    }
    return { today: dstr(now), last7Days: days };
  });
  const streak = useMemo(
    () => computeStreak(tracker.completedDays),
    [tracker.completedDays]
  );

  const toggleDayCheck = (dateKey: string, week: 1 | 2 | 3 | 4) => {
    onUpdateTracker((prev) => {
      const existing = prev.completedDays[dateKey] || [];
      const has = existing.includes(week);
      const updated = has ? existing.filter((w) => w !== week) : [...existing, week];
      return {
        ...prev,
        completedDays: {
          ...prev.completedDays,
          [dateKey]: updated,
        },
      };
    });
  };

  const addQuickFieldNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNote.trim()) return;
    const item = {
      id: randomId(7),
      date: today,
      week: tracker.activeWeek,
      text: quickNote.trim(),
      createdAt: Date.now(),
    };
    onUpdateTracker((prev) => ({
      ...prev,
      notes: [item, ...prev.notes],
    }));
    setQuickNote('');
    onNotify('Nota rápida de campo guardada');
  };

  const todayCompletedForActiveWeek = (tracker.completedDays[today] || []).includes(
    tracker.activeWeek
  );

  const weekNotes = useMemo(
    () => tracker.notes.filter((n) => n.week === tracker.activeWeek),
    [tracker.notes, tracker.activeWeek]
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header + Live Streak Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight m-0">
            Tracker de Consolidación (4 Semanas)
          </h2>
          <p className="text-xs m-0 mt-0.5" style={{ color: 'var(--ase-fg-muted)' }}>
            Intenciones de implementación Si–Entonces (Gollwitzer).
          </p>
        </div>
        <div
          className="px-3.5 py-2 rounded-xl border flex items-center gap-2"
          style={{
            backgroundColor: 'var(--ase-accent-soft)',
            borderColor: 'var(--ase-hl-border)',
          }}
        >
          <Flame className="w-4 h-4" style={{ color: 'var(--ase-accent)' }} />
          <div className="text-xs">
            <strong className="font-mono text-sm" style={{ color: 'var(--ase-accent)' }}>
              {streak.current}
            </strong>{' '}
            {streak.current === 1 ? 'día de racha' : 'días de racha'}
            <span className="ml-2 opacity-75">({streak.totalDays} total)</span>
          </div>
        </div>
      </div>

      {/* Week Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {FOUR_WEEK_PLANS.map((w) => {
          const active = w.week === tracker.activeWeek;
          return (
            <button
              key={w.week}
              type="button"
              onClick={() =>
                onUpdateTracker((prev) => ({ ...prev, activeWeek: w.week }))
              }
              className="min-h-[52px] p-2.5 rounded-xl border text-left transition-colors"
              style={{
                backgroundColor: active ? 'var(--ase-accent-soft)' : 'var(--ase-surface)',
                borderColor: active ? 'var(--ase-accent)' : 'var(--ase-border)',
              }}
            >
              <div
                className="text-xs font-bold"
                style={{ color: active ? 'var(--ase-accent)' : 'var(--ase-fg)' }}
              >
                Semana {w.week} · {w.phases}
              </div>
              <div
                className="text-[11px] truncate mt-0.5"
                style={{ color: 'var(--ase-fg-muted)' }}
              >
                {w.title.replace(/^Semana \d · /, '')}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Week Si–Entonces Card */}
      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--ase-accent)' }}
          >
            {activeConfig.title} ({activeConfig.phases})
          </span>
          <button
            type="button"
            onClick={() => setEditingPlan((v) => !v)}
            className="text-xs underline"
            style={{ color: 'var(--ase-ui)' }}
          >
            {editingPlan ? 'Listo' : 'Personalizar Si–Entonces'}
          </button>
        </div>

        {editingPlan ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ase-fg-muted)' }}>
                SI (Disparador concreto):
              </label>
              <input
                type="text"
                value={currentIf}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateTracker((prev) => ({
                    ...prev,
                    customPlans: {
                      ...prev.customPlans,
                      [prev.activeWeek]: {
                        ifCondition: val,
                        thenAction: currentThen,
                      },
                    },
                  }));
                }}
                className="w-full min-h-[42px] px-3 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ase-fg-muted)' }}>
                ENTONCES (Conducta exacta):
              </label>
              <textarea
                rows={2}
                value={currentThen}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateTracker((prev) => ({
                    ...prev,
                    customPlans: {
                      ...prev.customPlans,
                      [prev.activeWeek]: {
                        ifCondition: currentIf,
                        thenAction: val,
                      },
                    },
                  }));
                }}
                className="w-full p-3 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--ase-bg)', borderColor: 'var(--ase-border)' }}
              />
            </div>
          </div>
        ) : (
          <div
            className="p-4 rounded-xl border space-y-2 text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--ase-bg-elevated)',
              borderColor: 'var(--ase-border-subtle)',
            }}
          >
            <p className="m-0">
              <strong style={{ color: 'var(--ase-accent)' }}>SI:</strong> {currentIf}…
            </p>
            <p className="m-0">
              <strong style={{ color: 'var(--ase-ok)' }}>ENTONCES:</strong> {currentThen}
            </p>
            <p className="m-0 pt-1 text-xs" style={{ color: 'var(--ase-fg-faint)' }}>
              Meta diaria: {activeConfig.dailyGoal}
            </p>
          </div>
        )}

        {/* Daily Checklist (7-day strip + 1-tap Today toggle) */}
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-7 gap-1.5">
            {last7Days.map((d) => {
              const checked = (tracker.completedDays[d.key] || []).includes(
                tracker.activeWeek
              );
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => toggleDayCheck(d.key, tracker.activeWeek)}
                  aria-pressed={checked}
                  className="min-h-[58px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors"
                  style={{
                    backgroundColor: checked
                      ? 'var(--ase-accent)'
                      : d.isToday
                      ? 'var(--ase-surface-2)'
                      : 'var(--ase-bg-elevated)',
                    borderColor: checked
                      ? 'var(--ase-accent)'
                      : d.isToday
                      ? 'var(--ase-ui)'
                      : 'var(--ase-border)',
                    color: checked ? 'var(--ase-accent-ink)' : 'var(--ase-fg)',
                  }}
                >
                  <span className="text-[10px] uppercase opacity-80">{d.label}</span>
                  <span className="text-sm font-bold font-mono">{d.dayNum}</span>
                  {checked && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => toggleDayCheck(today, tracker.activeWeek)}
            className="w-full min-h-[46px] rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 border"
            style={{
              backgroundColor: todayCompletedForActiveWeek
                ? 'var(--ase-surface-2)'
                : 'var(--ase-accent)',
              borderColor: todayCompletedForActiveWeek
                ? 'var(--ase-ok)'
                : 'var(--ase-accent)',
              color: todayCompletedForActiveWeek
                ? 'var(--ase-ok)'
                : 'var(--ase-accent-ink)',
            }}
          >
            <Check className="w-4 h-4" />
            {todayCompletedForActiveWeek
              ? `Ejecución de Hoy registrada (Semana ${tracker.activeWeek})`
              : `Marcar práctica de Hoy (${activeConfig.phases})`}
          </button>
        </div>
      </div>

      {/* Quick Field Note */}
      <div
        className="p-5 rounded-2xl border space-y-3"
        style={{
          backgroundColor: 'var(--ase-surface)',
          borderColor: 'var(--ase-border)',
        }}
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ase-fg-muted)' }}>
          <NotebookPen className="w-4 h-4" style={{ color: 'var(--ase-accent)' }} />
          Nota rápida de campo · Semana {tracker.activeWeek}
        </div>
        <form onSubmit={addQuickFieldNote} className="flex gap-2">
          <input
            type="text"
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder="¿Qué observaste al ejecutar el plan Si–Entonces hoy?"
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--ase-bg)',
              borderColor: 'var(--ase-border)',
            }}
          />
          <button
            type="submit"
            disabled={!quickNote.trim()}
            className="min-h-[44px] px-4 rounded-xl font-semibold text-xs inline-flex items-center gap-1 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--ase-ui)',
              color: 'var(--ase-ui-ink)',
            }}
          >
            <Plus className="w-4 h-4" />
            Guardar
          </button>
        </form>

        {weekNotes.length > 0 && (
          <div className="space-y-2 pt-2">
            {weekNotes.map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-xl border flex items-start justify-between gap-2 text-sm"
                style={{
                  backgroundColor: 'var(--ase-bg-elevated)',
                  borderColor: 'var(--ase-border-subtle)',
                }}
              >
                <div>
                  <span className="text-[11px] font-mono block mb-0.5" style={{ color: 'var(--ase-fg-faint)' }}>
                    {n.date}
                  </span>
                  <span>{n.text}</span>
                </div>
                <button
                  type="button"
                  aria-label="Eliminar nota de campo"
                  onClick={() =>
                    onUpdateTracker((prev) => ({
                      ...prev,
                      notes: prev.notes.filter((x) => x.id !== n.id),
                    }))
                  }
                  className="p-1.5 rounded-lg"
                  style={{ color: 'var(--ase-fg-faint)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
