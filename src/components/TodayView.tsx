"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flag,
  Flame,
  MoonStar,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import {
  AppLocale,
  AttributeKey,
  Habit,
  MedalTier,
  TaskItem,
  TimeOfDay,
} from "@/types/mob";
import { useMob } from "@/context/MobContext";
import {
  formatLocalizedDate,
  getAttributeMeta,
  getFlashEventsPool,
  getMedalLabel,
  getTimeOfDayMeta,
  tr,
} from "@/lib/i18n";
import { soundEngine } from "@/lib/sound";
import { HabitIcon } from "@/components/ui/HabitIcon";
import { AntiProcrastinationModal } from "@/components/AntiProcrastinationModal";
import { DayDebriefModal } from "@/components/DayDebriefModal";

const TIME_ORDER: TimeOfDay[] = ["morning", "afternoon", "evening", "anytime"];

const MEDAL_COLOR_VARS: Record<MedalTier, string> = {
  bronze: "var(--medal-bronze)",
  silver: "var(--medal-silver)",
  gold: "var(--medal-gold)",
};

function getMedalShortCode(tier: MedalTier, locale: AppLocale): string {
  if (tier === "bronze") return "B";
  if (tier === "silver") return locale === "en" ? "S" : "P";
  return locale === "en" ? "G" : "O";
}

export function TodayView({
  onOpenGymTracker,
  onOpenNutrition,
}: {
  onOpenGymTracker?: () => void;
  onOpenNutrition?: () => void;
} = {}) {
  const {
    state,
    locale,
    todayKey,
    todayFlashEvent,
    shieldActive,
    streakStatus,
    replayStreakImpact,
    logHabitTier,
    clearHabitLog,
    addTask,
    toggleTaskComplete,
    toggleMicroStep,
    startMissionSession,
    completeFlashEvent,
    dismissFlashEventToday,
  } = useMob();

  const [quickTitle, setQuickTitle] = useState("");
  const [quickTimeOfDay, setQuickTimeOfDay] = useState<TimeOfDay>("morning");
  const [quickMain, setQuickMain] = useState(false);
  const [quickAttr, setQuickAttr] = useState<AttributeKey>("enfoque");
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [procrastinatingTask, setProcrastinatingTask] = useState<TaskItem | null>(
    null
  );
  const [debriefOpen, setDebriefOpen] = useState(false);

  const attributeMeta = getAttributeMeta(locale);
  const timeOfDayMeta = getTimeOfDayMeta(locale);
  const localizedFlashEvent = todayFlashEvent
    ? getFlashEventsPool(locale).find((ev) => ev.id === todayFlashEvent.id) ??
      todayFlashEvent
    : null;

  const alreadyClosedToday = state.closedDayDates.includes(todayKey);

  const todayTasks = state.tasks.filter((t) => t.scheduledDate === todayKey);
  const mainMissions = todayTasks.filter((t) => t.isMainMission);
  const secondaryTasks = todayTasks.filter((t) => !t.isMainMission);
  const todayLogs = state.habitLogs.filter((l) => l.date === todayKey);

  const totalCount = state.habits.length + todayTasks.length;
  const completedCount =
    todayLogs.length + todayTasks.filter((t) => t.completed).length;
  const completionPct =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const loggedHabitIds = new Set(todayLogs.map((l) => l.habitId));
  const firstPendingHabit = state.habits.find((h) => !loggedHabitIds.has(h.id));
  const firstPendingMainMission = mainMissions.find((t) => !t.completed);
  const firstPendingSecondary = secondaryTasks.find((t) => !t.completed);

  const handleSmartNextStep = () => {
    if (streakStatus.atRiskToday && firstPendingHabit) {
      logHabitTier(firstPendingHabit.id, "bronze");
      return;
    }
    if (firstPendingMainMission) {
      startMissionSession({
        type: "task",
        itemId: firstPendingMainMission.id,
        title: firstPendingMainMission.title,
        targetMinutes: 15,
        attribute: firstPendingMainMission.primaryAttribute,
      });
      return;
    }
    if (firstPendingHabit) {
      logHabitTier(firstPendingHabit.id, "bronze");
      return;
    }
    if (firstPendingSecondary) {
      toggleTaskComplete(firstPendingSecondary.id);
      return;
    }
    if (onOpenNutrition) {
      soundEngine.playTap();
      onOpenNutrition();
    }
  };

  const smartCtaLabel =
    streakStatus.atRiskToday && firstPendingHabit
      ? tr(
          locale,
          `Asegurar con Bronce (${firstPendingHabit.tiers.bronze.minutes}m)`,
          `Lock in Bronze (${firstPendingHabit.tiers.bronze.minutes}m)`
        )
      : firstPendingMainMission
        ? tr(locale, "Iniciar Misión Principal", "Start Main Mission")
        : firstPendingHabit
          ? tr(
              locale,
              `Sumar Bronce: ${firstPendingHabit.title}`,
              `Log Bronze: ${firstPendingHabit.title}`
            )
          : firstPendingSecondary
            ? tr(locale, "Completar pendiente", "Complete next task")
            : tr(locale, "Ir a Nutrición", "Go to Nutrition");

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    addTask({
      title: quickTitle,
      scheduledDate: todayKey,
      timeOfDay: quickTimeOfDay,
      isMainMission: quickMain,
      primaryAttribute: quickAttr,
    });
    setQuickTitle("");
    setQuickMain(false);
    setComposerExpanded(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Scannable Day Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] capitalize">
            {formatLocalizedDate(todayKey, locale)}
          </span>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5"
            style={{ fontFamily: "var(--font-display), sans-serif" }}
          >
            {tr(locale, "Tu Día en un Vistazo", "Your Day at a Glance")}
          </h1>
        </div>

        {/* Compact Progress + Consistency Pill (1-second mobile scan without header clutter) */}
        <div className="w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="sm:text-right min-w-0">
              <div className="text-[11px] text-[var(--text-secondary)]">
                {tr(
                  locale,
                  `Avance hoy ${completionPct}%`,
                  `Today ${completionPct}%`
                )}
              </div>
              <div className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                {tr(
                  locale,
                  `${completedCount}/${totalCount} acciones`,
                  `${completedCount}/${totalCount} actions`
                )}
              </div>
            </div>
            <div className="w-9 h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden shrink-0">
              <motion.div
                className="h-full rounded-full bg-[var(--accent-action)]"
                animate={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div
            className="hidden xs:block sm:block h-7 w-px bg-[var(--border-subtle)]"
            aria-hidden="true"
          />

          <div className="flex items-center gap-1.5 tabular-nums min-w-0">
            <div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {tr(locale, "Consistencia", "Consistency")}
              </div>
              <div className="text-xs font-bold text-[var(--accent-sage)] flex items-center gap-1">
                <span>
                  {tr(
                    locale,
                    `Inercia ${state.momentum}%`,
                    `Momentum ${state.momentum}%`
                  )}
                </span>
                {shieldActive && (
                  <ShieldCheck
                    className="w-3.5 h-3.5 text-[var(--accent-sage)] shrink-0"
                    aria-label={tr(
                      locale,
                      "Escudo de Inercia activo",
                      "Momentum Shield active"
                    )}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Streak Preservation & Smart Next Action Hero Strip */}
      <section
        aria-label={tr(locale, "Estado de racha y siguiente paso", "Streak status and next step")}
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition-colors ${
          streakStatus.atRiskToday
            ? "border-[var(--accent-action)]/45 bg-[var(--accent-action-soft)]/35"
            : streakStatus.preservedToday
              ? "border-[var(--accent-sage)]/40 bg-[var(--accent-sage-soft)]/30"
              : "border-[var(--border-subtle)] bg-[var(--bg-card)]"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              streakStatus.atRiskToday
                ? "bg-[var(--accent-action)] text-white"
                : streakStatus.preservedToday
                  ? "bg-[var(--accent-sage)] text-white"
                  : "bg-[var(--bg-muted)] text-[var(--accent-action)]"
            }`}
          >
            <Flame className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-sm font-bold text-[var(--text-primary)] tabular-nums"
                style={{ fontFamily: "var(--font-display), sans-serif" }}
              >
                {streakStatus.preservedToday
                  ? tr(
                      locale,
                      `Racha conservada · Día ${streakStatus.currentStreakDays}`,
                      `Streak preserved · Day ${streakStatus.currentStreakDays}`
                    )
                  : streakStatus.atRiskToday
                    ? tr(
                        locale,
                        `Racha de ${streakStatus.previousStreakDays} ${
                          streakStatus.previousStreakDays === 1 ? "día" : "días"
                        } esperando hoy`,
                        `${streakStatus.previousStreakDays}-day streak waiting today`
                      )
                    : streakStatus.currentStreakDays > 0
                      ? tr(
                          locale,
                          `Día ${streakStatus.currentStreakDays} activo hoy`,
                          `Day ${streakStatus.currentStreakDays} active today`
                        )
                      : tr(
                          locale,
                          "Empieza tu racha hoy",
                          "Start your streak today"
                        )}
              </span>

              {streakStatus.preservedToday && (
                <button
                  type="button"
                  onClick={replayStreakImpact}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-sage)]/35 bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-sage)] hover:border-[var(--accent-sage)] cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>{tr(locale, "Ver impacto", "Replay impact")}</span>
                </button>
              )}
            </div>

            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug break-words">
              {streakStatus.atRiskToday
                ? tr(
                    locale,
                    "Completa un Bronce de 2 min o tu Misión para conservar tu racha de ayer a hoy.",
                    "Complete a 2-min Bronze or your Mission to bridge yesterday's streak into today."
                  )
                : streakStatus.preservedToday
                  ? tr(
                      locale,
                      "Puente diario asegurado. Aprovecha el envión para cerrar tu siguiente bloque.",
                      "Daily bridge locked in. Ride the momentum into your next block."
                    )
                  : tr(
                      locale,
                      "Una sola acción pequeña hoy enciende tu racha y carga tu medidor MOB.",
                      "One small action today ignites your streak and charges your MOB meter."
                    )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSmartNextStep}
            className="min-h-11 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-action)] text-white px-4 py-2 text-xs font-semibold shadow-2xs hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <span className="truncate max-w-[14rem]">{smartCtaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>

          {onOpenNutrition && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onOpenNutrition();
              }}
              aria-label={tr(locale, "Abrir Nutrición", "Open Nutrition")}
              className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <Utensils className="w-3.5 h-3.5 text-[var(--accent-sage)]" aria-hidden="true" />
              <span className="sm:hidden">{tr(locale, "Nutrición", "Nutrition")}</span>
            </button>
          )}
        </div>
      </section>

      {/* Quick Actionable Task/Mission Input ("Menos es más") */}
      <form
        onSubmit={handleQuickAdd}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 shadow-2xs transition-colors focus-within:border-[var(--border-strong)]"
      >
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-[var(--bg-muted)] text-[var(--text-secondary)] flex items-center justify-center shrink-0">
            <Plus className="w-4 h-4" aria-hidden="true" />
          </span>
          <input
            type="text"
            value={quickTitle}
            onFocus={() => setComposerExpanded(true)}
            onChange={(e) => setQuickTitle(e.target.value)}
            aria-label={tr(
              locale,
              "Añadir tarea o misión para hoy",
              "Add task or mission for today"
            )}
            placeholder={tr(
              locale,
              "Añadir tarea o misión para hoy...",
              "Add a task or mission for today..."
            )}
            className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none py-1"
          />
          {quickTitle.trim() && (
            <motion.button
              type="submit"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              whileTap={{ scale: 0.96 }}
              className="rounded-xl bg-[var(--accent-action)] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
            >
              {tr(locale, "Sumar", "Add")}
            </motion.button>
          )}
        </div>

        <AnimatePresence>
          {composerExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-2.5 mt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={quickMain}
                    onClick={() => setQuickMain((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium cursor-pointer transition-colors ${
                      quickMain
                        ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)] text-[var(--accent-action)]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Flag className="w-3 h-3" aria-hidden="true" />
                    {tr(locale, "Misión Principal", "Main Mission")}
                  </button>

                  <select
                    aria-label={tr(locale, "Momento del día", "Time of day")}
                    value={quickTimeOfDay}
                    onChange={(e) => setQuickTimeOfDay(e.target.value as TimeOfDay)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-primary)]"
                  >
                    {TIME_ORDER.map((t) => (
                      <option key={t} value={t}>
                        {timeOfDayMeta[t].label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={tr(
                      locale,
                      "Atributo que impulsa",
                      "Boosted attribute"
                    )}
                    value={quickAttr}
                    onChange={(e) => setQuickAttr(e.target.value as AttributeKey)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-primary)]"
                  >
                    {(Object.keys(attributeMeta) as AttributeKey[]).map((attr) => (
                      <option key={attr} value={attr}>
                        +{attributeMeta[attr].label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setComposerExpanded(false)}
                  className="text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] px-1.5 cursor-pointer"
                >
                  {tr(locale, "Cerrar", "Close")}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </form>

      {/* Random Open-World Flash Event ("Encuentro Relámpago" anti-stagnation) */}
      <AnimatePresence>
        {localizedFlashEvent && (
          <motion.section
            key={localizedFlashEvent.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[var(--accent-action-soft)] text-[var(--accent-action)] flex items-center justify-center shrink-0 mt-0.5">
                <Zap className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-action)]">
                    {localizedFlashEvent.title}
                  </span>
                  <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
                    {localizedFlashEvent.durationMinutes} min · +
                    {localizedFlashEvent.momentumBoost}%{" "}
                    {tr(locale, "Inercia", "Momentum")}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-primary)] mt-0.5 break-words">
                  {localizedFlashEvent.actionHint}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() =>
                  startMissionSession({
                    type: "flash",
                    itemId: localizedFlashEvent.id,
                    title: localizedFlashEvent.actionHint,
                    targetMinutes: localizedFlashEvent.durationMinutes,
                    attribute: localizedFlashEvent.attribute,
                  })
                }
                className="rounded-xl bg-[var(--accent-action)] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer hover:opacity-95"
              >
                {tr(
                  locale,
                  `Iniciar ${localizedFlashEvent.durationMinutes}m`,
                  `Start ${localizedFlashEvent.durationMinutes}m`
                )}
              </button>
              <button
                type="button"
                onClick={() => completeFlashEvent(localizedFlashEvent)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-sage)] cursor-pointer"
              >
                {tr(locale, "Hecho", "Done")}
              </button>
              <button
                type="button"
                onClick={dismissFlashEventToday}
                aria-label={tr(
                  locale,
                  "Descartar evento relámpago de hoy",
                  "Dismiss today's flash event"
                )}
                className="p-2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Main Missions Section (1 to 3 Top Priorities) */}
      {mainMissions.length > 0 && (
        <section aria-label={tr(locale, "Misiones Principales", "Main Missions")}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <Flag
                className="w-3.5 h-3.5 text-[var(--accent-action)]"
                aria-hidden="true"
              />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {tr(locale, "Misiones Principales", "Main Missions")} (
                {mainMissions.filter((m) => m.completed).length}/{mainMissions.length}
                )
              </h2>
            </div>
            <span className="text-[11px] text-[var(--text-tertiary)]">
              {tr(locale, "Prioridad de alto impacto", "High-impact priority")}
            </span>
          </div>

          <div className="space-y-2.5">
            {mainMissions.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                locale={locale}
                onToggle={() => toggleTaskComplete(task.id)}
                onStart={() =>
                  startMissionSession({
                    type: "task",
                    itemId: task.id,
                    title: task.title,
                    targetMinutes: 20,
                    tierTarget: "gold",
                    attribute: task.primaryAttribute,
                  })
                }
                onPostpone={() => setProcrastinatingTask(task)}
                onToggleMicroStep={(stepId) => toggleMicroStep(task.id, stepId)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Scannable Time-of-Day Blocks (Habits + Secondary Tasks unified) */}
      <div className="space-y-6">
        {TIME_ORDER.map((slot) => {
          const slotHabits = state.habits.filter((h) => h.timeOfDay === slot);
          const slotTasks = secondaryTasks.filter((t) => t.timeOfDay === slot);
          if (slotHabits.length === 0 && slotTasks.length === 0) return null;

          return (
            <section key={slot}>
              <div className="flex items-baseline justify-between mb-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {timeOfDayMeta[slot].label}
                </h2>
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  {timeOfDayMeta[slot].hint}
                </span>
              </div>

              <div className="space-y-2.5">
                {slotHabits.map((habit) => {
                  const log = todayLogs.find((l) => l.habitId === habit.id);
                  return (
                    <HabitRowCard
                      key={habit.id}
                      habit={habit}
                      locale={locale}
                      currentTier={log?.tier}
                      partnerName={
                        state.duo.connected ? state.duo.partnerName : undefined
                      }
                      partnerCompleted={state.duo.partnerCompletedSharedHabitIds.includes(
                        habit.id
                      )}
                      onSelectTier={(tier) => logHabitTier(habit.id, tier)}
                      onClear={() => clearHabitLog(habit.id)}
                      onStartTimer={(tier) =>
                        startMissionSession({
                          type: "habit",
                          itemId: habit.id,
                          title: `${habit.title} · ${habit.tiers[tier].label}`,
                          targetMinutes: habit.tiers[tier].minutes,
                          tierTarget: tier,
                          isCoopDuo: habit.isSharedDuo && state.duo.connected,
                          attribute: habit.primaryAttribute,
                        })
                      }
                      onOpenGymTracker={onOpenGymTracker}
                    />
                  );
                })}

                {slotTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    locale={locale}
                    onToggle={() => toggleTaskComplete(task.id)}
                    onStart={() =>
                      startMissionSession({
                        type: "task",
                        itemId: task.id,
                        title: task.title,
                        targetMinutes: 15,
                        tierTarget: "silver",
                        attribute: task.primaryAttribute,
                      })
                    }
                    onPostpone={() => setProcrastinatingTask(task)}
                    onToggleMicroStep={(stepId) => toggleMicroStep(task.id, stepId)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* End-of-Day Tactile Debrief Card */}
      <section
        aria-label={tr(locale, "Cierre del Día", "Day Debrief")}
        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
          alreadyClosedToday
            ? "border-[var(--accent-sage)]/45 bg-[var(--accent-sage-soft)]/30"
            : "border-[var(--border-subtle)] bg-[var(--bg-card)]"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
              alreadyClosedToday
                ? "bg-[var(--accent-sage)] text-white"
                : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
            }`}
          >
            {alreadyClosedToday ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <MoonStar className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {tr(
                locale,
                "Cierre del Día · Pantalla de resultados y foco de mañana",
                "Day Debrief · Results summary & tomorrow's focus"
              )}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {alreadyClosedToday
                ? tr(
                    locale,
                    "Tu jornada de hoy ya quedó consolidada. Podés revisar tu balance o sumar una prioridad para mañana.",
                    "Today's shift is locked in. You can review your summary or queue a priority for tomorrow."
                  )
                : tr(
                    locale,
                    "Revisá tus medallas de hoy, sumá +4% a tu medidor MOB y dejá lista tu Misión Principal #1 de mañana.",
                    "Review today's medals, add +4% to your MOB meter, and line up tomorrow's #1 Main Mission."
                  )}
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            soundEngine.playTap();
            setDebriefOpen(true);
          }}
          className={`self-end sm:self-center shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
            alreadyClosedToday
              ? "border border-[var(--accent-sage)]/45 bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] hover:opacity-95"
              : "bg-[var(--accent-action)] text-white hover:opacity-95"
          }`}
        >
          {alreadyClosedToday
            ? tr(locale, "Día cerrado ✓ · Ver resumen", "Day closed ✓ · View debrief")
            : tr(locale, "Cerrar el Día (+4% MOB)", "Close the Day (+4% MOB)")}
        </motion.button>
      </section>

      <AntiProcrastinationModal
        task={procrastinatingTask}
        onClose={() => setProcrastinatingTask(null)}
      />

      <DayDebriefModal
        open={debriefOpen}
        onClose={() => setDebriefOpen(false)}
      />
    </div>
  );
}

function HabitRowCard({
  habit,
  locale,
  currentTier,
  partnerName,
  partnerCompleted,
  onSelectTier,
  onClear,
  onStartTimer,
  onOpenGymTracker,
}: {
  habit: Habit;
  locale: AppLocale;
  currentTier?: MedalTier;
  partnerName?: string;
  partnerCompleted?: boolean;
  onSelectTier: (tier: MedalTier) => void;
  onClear: () => void;
  onStartTimer: (tier: MedalTier) => void;
  onOpenGymTracker?: () => void;
}) {
  const attrMeta = getAttributeMeta(locale)[habit.primaryAttribute];
  const isStrengthHabit =
    habit.primaryAttribute === "fuerza" ||
    habit.secondaryAttribute === "fuerza";
  const nextSuggestedTier: MedalTier = !currentTier
    ? "bronze"
    : currentTier === "bronze"
    ? "silver"
    : "gold";

  return (
    <motion.div
      layout
      className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
        currentTier
          ? "border-[var(--accent-sage)]/45 bg-[var(--accent-sage-soft)]/30"
          : "border-[var(--border-subtle)] bg-[var(--bg-card)]"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
              currentTier
                ? "bg-[var(--accent-sage)] text-white"
                : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
            }`}
          >
            <HabitIcon name={habit.icon} className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] break-words sm:truncate">
                {habit.title}
              </h3>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                +{attrMeta.label}
              </span>
              {habit.isSharedDuo && partnerName && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                  <Users
                    className="w-3 h-3 text-[var(--accent-action)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {partnerCompleted
                      ? tr(
                          locale,
                          `Dúo · ${partnerName} listo`,
                          `Duo · ${partnerName} done`
                        )
                      : tr(locale, `Dúo con ${partnerName}`, `Duo with ${partnerName}`)}
                  </span>
                </span>
              )}
            </div>

            <p className="text-xs text-[var(--text-secondary)] mt-0.5 break-words sm:truncate">
              {currentTier ? (
                <span className="font-medium text-[var(--accent-sage)]">
                  {tr(
                    locale,
                    `Medalla ${getMedalLabel(currentTier, locale)} conseguida · ${habit.tiers[currentTier].label}`,
                    `${getMedalLabel(currentTier, locale)} medal earned · ${habit.tiers[currentTier].label}`
                  )}
                </span>
              ) : (
                <span>
                  {tr(
                    locale,
                    `Piso Bronce: ${habit.tiers.bronze.label}`,
                    `Bronze floor: ${habit.tiers.bronze.label}`
                  )}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Tactile Bronze / Silver / Gold Selector + Play Timer + Gym Shortcut */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 w-full sm:w-auto sm:self-center shrink-0">
          {isStrengthHabit && onOpenGymTracker && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onOpenGymTracker}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-sage)] hover:text-[var(--accent-sage)] transition-colors cursor-pointer"
            >
              <Dumbbell
                className="w-3.5 h-3.5 text-[var(--accent-sage)]"
                aria-hidden="true"
              />
              <span>{tr(locale, "Cargas Gym", "Gym Loads")}</span>
            </motion.button>
          )}

          {(["bronze", "silver", "gold"] as MedalTier[]).map((tier) => {
            const active = currentTier === tier;
            const passed =
              (currentTier === "silver" && tier === "bronze") ||
              (currentTier === "gold" && (tier === "bronze" || tier === "silver"));
            const spec = habit.tiers[tier];
            const medalName = getMedalLabel(tier, locale);
            const shortCode = getMedalShortCode(tier, locale);

            return (
              <motion.button
                key={tier}
                type="button"
                aria-pressed={active}
                whileTap={{ scale: 0.93 }}
                onClick={() => onSelectTier(tier)}
                title={`${medalName}: ${spec.label}`}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold tabular-nums border transition-all cursor-pointer ${
                  active
                    ? "text-white border-transparent shadow-2xs"
                    : passed
                    ? "border-[var(--border-strong)] bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                }`}
                style={
                  active ? { backgroundColor: MEDAL_COLOR_VARS[tier] } : undefined
                }
              >
                {shortCode} {spec.minutes}m
              </motion.button>
            );
          })}

          {currentTier ? (
            <button
              type="button"
              onClick={onClear}
              aria-label={tr(
                locale,
                "Deshacer registro de hoy",
                "Undo today's habit log"
              )}
              className="p-2 rounded-xl text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartTimer(nextSuggestedTier)}
              aria-label={tr(
                locale,
                `Iniciar temporizador para ${habit.title}`,
                `Start timer for ${habit.title}`
              )}
              className="p-2 rounded-xl bg-[var(--bg-muted)] text-[var(--text-primary)] hover:bg-[var(--accent-action)] hover:text-white transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function TaskCard({
  task,
  locale,
  onToggle,
  onStart,
  onPostpone,
  onToggleMicroStep,
}: {
  task: TaskItem;
  locale: AppLocale;
  onToggle: () => void;
  onStart: () => void;
  onPostpone: () => void;
  onToggleMicroStep: (stepId: string) => void;
}) {
  const attrMeta = getAttributeMeta(locale)[task.primaryAttribute];

  return (
    <motion.div
      layout
      className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
        task.completed
          ? "border-[var(--border-subtle)] bg-[var(--bg-muted)]/55 opacity-75"
          : task.isMainMission
          ? "border-[var(--accent-action)]/45 bg-[var(--bg-card)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-card)]"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onToggle}
            aria-label={
              task.completed
                ? tr(locale, "Marcar como pendiente", "Mark as pending")
                : tr(locale, "Completar tarea", "Complete task")
            }
            className={`w-6 h-6 mt-0.5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              task.completed
                ? "bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white"
                : task.isMainMission
                ? "border-[var(--accent-action)] hover:bg-[var(--accent-action-soft)]"
                : "border-[var(--border-strong)] hover:bg-[var(--bg-muted)]"
            }`}
          >
            {task.completed && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
          </motion.button>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-sm font-semibold leading-snug break-words ${
                  task.completed
                    ? "line-through text-[var(--text-tertiary)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {task.title}
              </span>
              {task.optionalTime && (
                <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[var(--text-secondary)]">
                  <Clock className="w-3 h-3" aria-hidden="true" /> {task.optionalTime}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-[var(--text-secondary)]">
              <span>+{attrMeta.label}</span>
              {task.duoSosActive && (
                <span className="inline-flex items-center gap-1 text-[var(--accent-sage)] font-semibold">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />{" "}
                  {tr(locale, "Co-op Dúo activo", "Duo Co-op active")}
                </span>
              )}
              {task.postponeCount > 0 && !task.completed && (
                <span className="text-[var(--accent-action)] font-medium">
                  {tr(
                    locale,
                    `Reprogramada ${task.postponeCount}x · Probá Modo 2m`,
                    `Rescheduled ${task.postponeCount}x · Try 2m Mode`
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {!task.completed && (
          <div className="flex items-center justify-end gap-1.5 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={onPostpone}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {tr(locale, "¿Aplazar?", "Postpone?")}
            </button>

            <button
              type="button"
              onClick={onStart}
              aria-label={tr(
                locale,
                `Entrar en modo misión para ${task.title}`,
                `Enter mission mode for ${task.title}`
              )}
              className="p-2 rounded-xl bg-[var(--accent-action-soft)] text-[var(--accent-action)] hover:bg-[var(--accent-action)] hover:text-white transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Progressive Micro-steps checklist (only shown if broken down) */}
      {task.microSteps.length > 0 && !task.completed && (
        <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] pl-9 space-y-1.5">
          {task.microSteps.map((ms) => (
            <button
              key={ms.id}
              type="button"
              onClick={() => onToggleMicroStep(ms.id)}
              className="w-full flex items-center gap-2 text-left text-xs py-0.5 cursor-pointer group"
            >
              <span
                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                  ms.done
                    ? "bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white"
                    : "border-[var(--border-strong)] group-hover:border-[var(--accent-action)]"
                }`}
              >
                {ms.done && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
              </span>
              <span
                className={
                  ms.done
                    ? "line-through text-[var(--text-tertiary)]"
                    : "text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]"
                }
              >
                {ms.title}
              </span>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
