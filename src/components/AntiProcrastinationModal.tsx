"use client";

import React, { useEffect, useState } from "react";
import { CalendarClock, Flame, ListTree, Users } from "lucide-react";
import { TaskItem } from "@/types/mob";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useMob } from "@/context/MobContext";
import { getLocalDateKey } from "@/lib/templates";
import { tr } from "@/lib/i18n";

export function AntiProcrastinationModal({
  task,
  onClose,
}: {
  task: TaskItem | null;
  onClose: () => void;
}) {
  const {
    state,
    locale,
    startMissionSession,
    applyMicroSteps,
    triggerDuoSosOnTask,
    postponeTaskIntentionally,
  } = useMob();

  const [mode, setMode] = useState<"menu" | "steps" | "reschedule">("menu");
  const [step1, setStep1] = useState("");
  const [step2, setStep2] = useState("");
  const [step3, setStep3] = useState("");

  useEffect(() => {
    if (!task) return;
    setMode("menu");
    setStep1(
      tr(
        locale,
        `Abrir lo necesario para "${task.title.slice(0, 28)}"`,
        `Open what's needed for "${task.title.slice(0, 28)}"`
      )
    );
    setStep2(
      tr(
        locale,
        "Hacer el primer avance visible en 5 min",
        "Make the first visible 5-min dent"
      )
    );
    setStep3(
      tr(
        locale,
        "Dejar cerrado o anotado el siguiente paso",
        "Wrap up or jot down the next step"
      )
    );
  }, [task, locale]);

  if (!task) {
    return (
      <ModalDialog
        open={false}
        onClose={onClose}
        title={tr(locale, "Desbloquear acción", "Unstick action")}
      >
        <div />
      </ModalDialog>
    );
  }

  const handleTwoMinuteBronze = () => {
    startMissionSession({
      type: "task",
      itemId: task.id,
      title: tr(locale, `Solo 2 min: ${task.title}`, `Just 2 min: ${task.title}`),
      targetMinutes: 2,
      tierTarget: "bronze",
      attribute: task.primaryAttribute,
    });
    onClose();
  };

  const handleSaveSteps = (e: React.FormEvent) => {
    e.preventDefault();
    applyMicroSteps(task.id, [step1, step2, step3]);
    onClose();
  };

  const handleDuoSos = () => {
    triggerDuoSosOnTask(task.id);
    onClose();
  };

  const handleMoveDate = (daysAhead: number) => {
    postponeTaskIntentionally(task.id, getLocalDateKey(daysAhead));
    onClose();
  };

  return (
    <ModalDialog
      open={Boolean(task)}
      onClose={onClose}
      title={tr(
        locale,
        "¿Cuesta arrancar esta tarea?",
        "Hard to start this task?"
      )}
      subtitle={tr(
        locale,
        `"${task.title}" · Elegí cómo destrabarla sin culpa`,
        `"${task.title}" · Pick a guilt-free way to unlock it`
      )}
    >
      {mode === "menu" && (
        <div className="space-y-2.5">
          {/* Option 1: 2-Minute Bronze Rule */}
          <button
            type="button"
            onClick={handleTwoMinuteBronze}
            className="w-full text-left p-3.5 rounded-2xl border border-[var(--accent-action)] bg-[var(--accent-action-soft)]/50 hover:bg-[var(--accent-action-soft)] transition-colors cursor-pointer flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-[var(--accent-action)] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Flame className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {tr(
                  locale,
                  "Modo 2 Minutos (Asegurar Bronce)",
                  "2-Minute Mode (Lock in Bronze)"
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {tr(
                  locale,
                  "Hacé solo 120 segundos ahora mismo. Si después querés frenar, ya cuenta como victoria.",
                  "Do just 120 seconds right now. Even if you stop right after, it counts as a real win."
                )}
              </p>
            </div>
          </button>

          {/* Option 2: Break into 3 Micro-steps */}
          <button
            type="button"
            onClick={() => setMode("steps")}
            className="w-full text-left p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] transition-colors cursor-pointer flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-[var(--accent-focus-soft)] text-[var(--accent-focus)] flex items-center justify-center shrink-0 mt-0.5">
              <ListTree className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {tr(
                  locale,
                  "Dividir en 3 micro-pasos ridículamente fáciles",
                  "Break into 3 ridiculously easy micro-steps"
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {tr(
                  locale,
                  "Cuando algo se siente gigante, el cerebro lo esquiva. Partilo en pedazos chicos.",
                  "When a task feels huge, the brain dodges it. Slice it into tiny steps."
                )}
              </p>
            </div>
          </button>

          {/* Option 3: SOS Co-op Duo */}
          {state.duo.connected && (
            <button
              type="button"
              onClick={handleDuoSos}
              className="w-full text-left p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-sage)] transition-colors cursor-pointer flex items-start gap-3"
            >
              <span className="w-9 h-9 rounded-xl bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] flex items-center justify-center shrink-0 mt-0.5">
                <Users className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {tr(
                    locale,
                    `Pedir SOS a ${state.duo.partnerName} (15 min Co-op)`,
                    `Send SOS to ${state.duo.partnerName} (15 min Co-op)`
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {tr(
                    locale,
                    "Avisá a tu Dúo y activá un bloque compartido de 15 minutos para acompañarte.",
                    "Ping your Duo and start a shared 15-minute body-doubling block together."
                  )}
                </p>
              </div>
            </button>
          )}

          {/* Option 4: Intentional Reschedule */}
          <button
            type="button"
            onClick={() => setMode("reschedule")}
            className="w-full text-left p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] transition-colors cursor-pointer flex items-start gap-3"
          >
            <span className="w-9 h-9 rounded-xl bg-[var(--bg-muted)] text-[var(--text-secondary)] flex items-center justify-center shrink-0 mt-0.5">
              <CalendarClock className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {tr(locale, "Reprogramar con intención", "Reschedule intentionally")}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {tr(
                  locale,
                  "Hoy genuinamente no toca. Movela de fecha protegiendo tu foco actual.",
                  "Today genuinely isn't the day. Move it cleanly while protecting your current focus."
                )}
              </p>
            </div>
          </button>
        </div>
      )}

      {mode === "steps" && (
        <form onSubmit={handleSaveSteps} className="space-y-3">
          <p className="text-xs text-[var(--text-secondary)]">
            {tr(
              locale,
              "Editá o confirmá estos 3 micro-pasos para verlos directo en tu tarjeta:",
              "Edit or confirm these 3 micro-steps to place them right on your card:"
            )}
          </p>
          <input
            type="text"
            aria-label={tr(locale, "Micro-paso 1", "Micro-step 1")}
            value={step1}
            onChange={(e) => setStep1(e.target.value)}
            placeholder={tr(locale, "Paso 1 (ej. Abrir documento)", "Step 1 (e.g. Open document)")}
            className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
          />
          <input
            type="text"
            aria-label={tr(locale, "Micro-paso 2", "Micro-step 2")}
            value={step2}
            onChange={(e) => setStep2(e.target.value)}
            placeholder={tr(locale, "Paso 2", "Step 2")}
            className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
          />
          <input
            type="text"
            aria-label={tr(locale, "Micro-paso 3", "Micro-step 3")}
            value={step3}
            onChange={(e) => setStep3(e.target.value)}
            placeholder={tr(locale, "Paso 3", "Step 3")}
            className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
          />
          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setMode("menu")}
              className="min-h-11 text-xs font-medium text-[var(--text-secondary)] px-3 py-2 cursor-pointer"
            >
              {tr(locale, "Volver", "Back")}
            </button>
            <button
              type="submit"
              className="min-h-11 rounded-xl bg-[var(--accent-action)] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              {tr(locale, "Guardar micro-pasos", "Save micro-steps")}
            </button>
          </div>
        </form>
      )}

      {mode === "reschedule" && (
        <div className="space-y-3">
          <p className="text-xs text-[var(--text-secondary)]">
            {tr(
              locale,
              "¿Cuándo vas a tener energía real para encararla?",
              "When will you realistically have energy to tackle it?"
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleMoveDate(1)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-action)] p-3 text-left cursor-pointer"
            >
              <div className="text-sm font-semibold">
                {tr(locale, "Mañana", "Tomorrow")}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {tr(locale, "Fresco a primera hora", "Fresh first thing")}
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleMoveDate(2)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-action)] p-3 text-left cursor-pointer"
            >
              <div className="text-sm font-semibold">
                {tr(locale, "En 2 días", "In 2 days")}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {tr(locale, "Dar margen real", "Give real breathing room")}
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleMoveDate(7)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-action)] p-3 text-left cursor-pointer"
            >
              <div className="text-sm font-semibold">
                {tr(locale, "Próxima semana", "Next week")}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {tr(locale, "Sacar del ruido actual", "Clear from this week's noise")}
              </div>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMode("menu")}
            className="text-xs font-medium text-[var(--text-secondary)] px-2 py-1 cursor-pointer"
          >
            {tr(locale, "← Volver a opciones", "← Back to options")}
          </button>
        </div>
      )}
    </ModalDialog>
  );
}
