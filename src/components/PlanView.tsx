"use client";

import React, { useId, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  CalendarPlus,
  Check,
  Clock,
  Flag,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { AppLocale, AttributeKey, TimeOfDay } from "@/types/mob";
import { useMob } from "@/context/MobContext";
import { getLocalDateKey } from "@/lib/templates";
import {
  formatLocalizedDate,
  getAttributeMeta,
  getMedalLabel,
  getStarterHabitTemplates,
  getTimeOfDayMeta,
  tr,
} from "@/lib/i18n";
import { HabitIcon, ICON_OPTIONS } from "@/components/ui/HabitIcon";
import { ModalDialog } from "@/components/ui/ModalDialog";

function getIconOptionLabel(id: string, locale: AppLocale): string {
  if (locale === "es") {
    const found = ICON_OPTIONS.find((opt) => opt.id === id);
    return found ? found.label : id;
  }
  const enMap: Record<string, string> = {
    footprints: "Walk",
    dumbbell: "Strength",
    target: "Focus",
    "book-open": "Reading",
    sparkles: "Tidy",
    users: "Duo",
    flame: "Energy",
    zap: "Sprint",
  };
  return enMap[id] ?? id;
}

export function PlanView() {
  const {
    state,
    locale,
    todayKey,
    addTask,
    toggleTaskMainMission,
    toggleTaskComplete,
    deleteTask,
    addHabit,
    deleteHabit,
  } = useMob();

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskTimeOfDay, setTaskTimeOfDay] = useState<TimeOfDay>("morning");
  const [taskExactTime, setTaskExactTime] = useState("");
  const [taskAttr, setTaskAttr] = useState<AttributeKey>("enfoque");
  const [taskIsMain, setTaskIsMain] = useState(true);

  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState("");
  const [newHabitIcon, setNewHabitIcon] = useState("footprints");
  const [newHabitSlot, setNewHabitSlot] = useState<TimeOfDay>("morning");
  const [newHabitAttr, setNewHabitAttr] = useState<AttributeKey>("energia");
  const [newHabitShared, setNewHabitShared] = useState(false);
  const [bronzeMin, setBronzeMin] = useState(5);
  const [silverMin, setSilverMin] = useState(15);
  const [goldMin, setGoldMin] = useState(30);

  const formId = useId();
  const attributeMeta = getAttributeMeta(locale);
  const timeOfDayMeta = getTimeOfDayMeta(locale);

  const next7Days = useMemo(() => {
    const intlTag = locale === "en" ? "en-US" : "es-AR";
    return Array.from({ length: 7 }, (_, idx) => {
      const key = getLocalDateKey(idx);
      const [y, m, d] = key.split("-").map(Number);
      const dateObj = new Date(y, (m || 1) - 1, d || 1);
      const weekday = new Intl.DateTimeFormat(intlTag, { weekday: "short" })
        .format(dateObj)
        .replace(".", "");
      const count = state.tasks.filter(
        (t) => t.scheduledDate === key && !t.completed
      ).length;
      return { key, dayNum: d, weekday, count, isToday: key === todayKey };
    });
  }, [state.tasks, todayKey, locale]);

  const remainingTemplates = useMemo(() => {
    const localizedPool = getStarterHabitTemplates(locale);
    const esPool = getStarterHabitTemplates("es");
    const enPool = getStarterHabitTemplates("en");
    return localizedPool.filter((tpl) => {
      const esMatch = esPool.find((t) => t.id === tpl.id)?.title;
      const enMatch = enPool.find((t) => t.id === tpl.id)?.title;
      return !state.habits.some(
        (h) =>
          h.title === tpl.title ||
          (esMatch && h.title === esMatch) ||
          (enMatch && h.title === enMatch)
      );
    });
  }, [locale, state.habits]);

  const tasksForDay = state.tasks.filter((t) => t.scheduledDate === selectedDate);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addTask({
      title: taskTitle,
      scheduledDate: selectedDate,
      timeOfDay: taskTimeOfDay,
      optionalTime: taskExactTime || undefined,
      isMainMission: taskIsMain,
      primaryAttribute: taskAttr,
    });
    setTaskTitle("");
    setTaskExactTime("");
  };

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    const b = Math.max(1, Number(bronzeMin) || 5);
    const s = Math.max(b + 1, Number(silverMin) || 15);
    const g = Math.max(s + 1, Number(goldMin) || 30);

    addHabit({
      title: newHabitTitle.trim(),
      icon: newHabitIcon,
      timeOfDay: newHabitSlot,
      primaryAttribute: newHabitAttr,
      tiers: {
        bronze: {
          label: tr(locale, `Piso mínimo (${b} min)`, `Minimum floor (${b} min)`),
          minutes: b,
        },
        silver: {
          label: tr(locale, `Ritmo sólido (${s} min)`, `Solid pace (${s} min)`),
          minutes: s,
        },
        gold: {
          label: tr(locale, `Sesión completa (${g} min)`, `Full session (${g} min)`),
          minutes: g,
        },
      },
      isSharedDuo: newHabitShared,
      activeDays: [0, 1, 2, 3, 4, 5, 6],
    });

    setNewHabitTitle("");
    setHabitModalOpen(false);
  };

  return (
    <div className="space-y-7">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {tr(locale, "Diseño de Semana y Sistema", "Week & System Design")}
        </span>
        <h1
          className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5"
          style={{ fontFamily: "var(--font-display), sans-serif" }}
        >
          {tr(locale, "Planificar sin Rigidez", "Plan Without Rigidity")}
        </h1>
      </div>

      {/* 7-Day Scannable Strip */}
      <section aria-label={tr(locale, "Selector de días", "Day selector")}>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {next7Days.map((day) => {
            const active = selectedDate === day.key;
            return (
              <motion.button
                key={day.key}
                type="button"
                aria-pressed={active}
                whileTap={{ scale: 0.96 }}
                onClick={() => setSelectedDate(day.key)}
                className={`min-w-0 overflow-hidden rounded-2xl border px-1 py-2 sm:p-2.5 text-center transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent-action)] bg-[var(--accent-action)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div
                  className={`text-[10px] font-semibold uppercase truncate ${
                    active ? "text-white/85" : "text-[var(--text-secondary)]"
                  }`}
                >
                  {day.isToday ? tr(locale, "Hoy", "Today") : day.weekday}
                </div>
                <div className="text-sm sm:text-lg font-bold tabular-nums mt-0.5">
                  {day.dayNum}
                </div>
                <div
                  className={`text-[9px] sm:text-[10px] tabular-nums mt-0.5 truncate ${
                    active ? "text-white/90" : "text-[var(--text-tertiary)]"
                  }`}
                >
                  <span className="sm:hidden">
                    {day.count > 0 ? `${day.count}p` : "·"}
                  </span>
                  <span className="hidden sm:inline">
                    {day.count > 0
                      ? tr(locale, `${day.count} pend.`, `${day.count} left`)
                      : tr(locale, "Libre", "Clear")}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Planner */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold capitalize text-[var(--text-primary)]">
            {tr(
              locale,
              `Misiones para ${formatLocalizedDate(selectedDate, locale)}`,
              `Missions for ${formatLocalizedDate(selectedDate, locale)}`
            )}
          </h2>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {tr(
              locale,
              `${tasksForDay.length} programadas`,
              `${tasksForDay.length} scheduled`
            )}
          </span>
        </div>

        <form onSubmit={handleCreateTask} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              aria-label={tr(
                locale,
                "Nueva misión o tarea programada",
                "New scheduled mission or task"
              )}
              placeholder={tr(
                locale,
                "Ej. Preparar entrega, ir al médico, comprar fruta...",
                "e.g. Prepare deliverable, doctor appointment, buy fruit..."
              )}
              className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-base sm:text-sm text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="min-h-11 sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-action)] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer shrink-0"
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              {tr(locale, "Agendar", "Schedule")}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              aria-pressed={taskIsMain}
              onClick={() => setTaskIsMain((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer ${
                taskIsMain
                  ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)] text-[var(--accent-action)]"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              {tr(locale, "Misión Principal", "Main Mission")}
            </button>

            <select
              aria-label={tr(locale, "Momento del día", "Time of day")}
              value={taskTimeOfDay}
              onChange={(e) => setTaskTimeOfDay(e.target.value as TimeOfDay)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
            >
              {(Object.keys(timeOfDayMeta) as TimeOfDay[]).map((slot) => (
                <option key={slot} value={slot}>
                  {timeOfDayMeta[slot].label}
                </option>
              ))}
            </select>

            <select
              aria-label={tr(locale, "Atributo", "Attribute")}
              value={taskAttr}
              onChange={(e) => setTaskAttr(e.target.value as AttributeKey)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
            >
              {(Object.keys(attributeMeta) as AttributeKey[]).map((attr) => (
                <option key={attr} value={attr}>
                  +{attributeMeta[attr].label}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--text-secondary)]">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <input
                type="time"
                aria-label={tr(locale, "Hora exacta opcional", "Optional exact time")}
                value={taskExactTime}
                onChange={(e) => setTaskExactTime(e.target.value)}
                className="bg-transparent text-xs text-[var(--text-primary)] focus:outline-none"
              />
            </label>
          </div>
        </form>

        {/* List of scheduled tasks for selected day */}
        <div className="space-y-2 pt-2">
          {tasksForDay.length === 0 ? (
            <p className="text-xs text-[var(--text-tertiary)] py-3 text-center">
              {tr(
                locale,
                "Sin tareas puntuales este día. Tus hábitos recurrentes se mantienen activos.",
                "No one-off tasks on this day. Your recurring habits stay active."
              )}
            </p>
          ) : (
            tasksForDay.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    aria-label={
                      t.completed
                        ? tr(locale, "Marcar como pendiente", "Mark as pending")
                        : tr(locale, "Completar tarea", "Complete task")
                    }
                    onClick={() => toggleTaskComplete(t.id)}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                      t.completed
                        ? "bg-[var(--accent-sage)] border-[var(--accent-sage)] text-white"
                        : "border-[var(--border-strong)]"
                    }`}
                  >
                    {t.completed && <Check className="w-3 h-3" aria-hidden="true" />}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        t.completed ? "line-through text-[var(--text-tertiary)]" : ""
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                      <span>{timeOfDayMeta[t.timeOfDay].label}</span>
                      {t.optionalTime && <span>· {t.optionalTime}</span>}
                      <span>· +{attributeMeta[t.primaryAttribute].label}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-pressed={t.isMainMission}
                    aria-label={tr(
                      locale,
                      `Alternar Misión Principal para ${t.title}`,
                      `Toggle Main Mission for ${t.title}`
                    )}
                    onClick={() => toggleTaskMainMission(t.id)}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      t.isMainMission
                        ? "text-[var(--accent-action)] bg-[var(--accent-action-soft)]"
                        : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(t.id)}
                    aria-label={tr(
                      locale,
                      `Eliminar tarea ${t.title}`,
                      `Delete task ${t.title}`
                    )}
                    className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--accent-action)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Active Habits Architecture (Bronze / Silver / Gold) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {tr(
                locale,
                `Tus Hábitos Calibrados (${state.habits.length})`,
                `Your Calibrated Habits (${state.habits.length})`
              )}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {tr(
                locale,
                "Cada hábito define un piso Bronce para no romper la cadena en días difíciles.",
                "Every habit defines a Bronze floor so you never break momentum on tough days."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHabitModalOpen(true)}
            className="min-h-11 sm:min-h-0 inline-flex items-center gap-1.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {tr(locale, "Crear hábito", "New habit")}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {state.habits.map((h) => (
            <div
              key={h.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 flex flex-col justify-between gap-3 min-w-0"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-9 h-9 rounded-xl bg-[var(--bg-muted)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                    <HabitIcon name={h.icon} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold flex flex-wrap items-center gap-1.5">
                      <span className="break-words">{h.title}</span>
                      {h.isSharedDuo && (
                        <Users
                          className="w-3.5 h-3.5 text-[var(--accent-action)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {timeOfDayMeta[h.timeOfDay].label} · +
                      {attributeMeta[h.primaryAttribute].label}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => deleteHabit(h.id)}
                  aria-label={tr(
                    locale,
                    `Eliminar hábito ${h.title}`,
                    `Delete habit ${h.title}`
                  )}
                  className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--accent-action)] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1.5 min-w-0">
                  <div className="font-bold text-[var(--medal-bronze)] truncate">
                    {getMedalLabel("bronze", locale)}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {h.tiers.bronze.minutes} min
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1.5 min-w-0">
                  <div className="font-bold text-[var(--medal-silver)] truncate">
                    {getMedalLabel("silver", locale)}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {h.tiers.silver.minutes} min
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1.5 min-w-0">
                  <div className="font-bold text-[var(--medal-gold)] truncate">
                    {getMedalLabel("gold", locale)}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {h.tiers.gold.minutes} min
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* One-tap Quick Add from Remaining Templates */}
        {remainingTemplates.length > 0 && (
          <div className="pt-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] block mb-2">
              {tr(locale, "Sumar plantilla en 1 toque", "Add template in 1 tap")}
            </span>
            <div className="flex flex-wrap gap-2">
              {remainingTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    addHabit({
                      title: tpl.title,
                      icon: tpl.icon,
                      timeOfDay: tpl.timeOfDay,
                      primaryAttribute: tpl.primaryAttribute,
                      secondaryAttribute: tpl.secondaryAttribute,
                      tiers: tpl.tiers,
                      isSharedDuo: Boolean(tpl.isSharedDuo),
                      activeDays: [0, 1, 2, 3, 4, 5, 6],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-action)] px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <Plus
                    className="w-3.5 h-3.5 text-[var(--accent-action)]"
                    aria-hidden="true"
                  />
                  {tpl.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Custom Habit Creator Modal */}
      <ModalDialog
        open={habitModalOpen}
        onClose={() => setHabitModalOpen(false)}
        title={tr(locale, "Nuevo hábito por medallas", "New tiered habit")}
        subtitle={tr(
          locale,
          "Calibrá tus escalones Bronce, Plata y Oro en segundos",
          "Calibrate your Bronze, Silver, and Gold steps in seconds"
        )}
      >
        <form onSubmit={handleCreateHabit} className="space-y-4">
          <div>
            <label
              htmlFor={`${formId}-title`}
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
            >
              {tr(locale, "Nombre del hábito", "Habit name")}
            </label>
            <input
              id={`${formId}-title`}
              name="habitTitle"
              type="text"
              required
              value={newHabitTitle}
              onChange={(e) => setNewHabitTitle(e.target.value)}
              placeholder={tr(
                locale,
                "Ej. Estirar espalda, Practicar inglés, Meditar",
                "e.g. Back mobility, Language practice, Meditate"
              )}
              className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-base sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label
                htmlFor={`${formId}-slot`}
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                {tr(locale, "Momento ideal", "Ideal time")}
              </label>
              <select
                id={`${formId}-slot`}
                value={newHabitSlot}
                onChange={(e) => setNewHabitSlot(e.target.value as TimeOfDay)}
                className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              >
                {(Object.keys(timeOfDayMeta) as TimeOfDay[]).map((slot) => (
                  <option key={slot} value={slot}>
                    {timeOfDayMeta[slot].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor={`${formId}-attr`}
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                {tr(locale, "Atributo principal", "Primary attribute")}
              </label>
              <select
                id={`${formId}-attr`}
                value={newHabitAttr}
                onChange={(e) => setNewHabitAttr(e.target.value as AttributeKey)}
                className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              >
                {(Object.keys(attributeMeta) as AttributeKey[]).map((attr) => (
                  <option key={attr} value={attr}>
                    {attributeMeta[attr].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {tr(locale, "Ícono", "Icon")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={newHabitIcon === opt.id}
                  onClick={() => setNewHabitIcon(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer ${
                    newHabitIcon === opt.id
                      ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)] text-[var(--accent-action)] font-semibold"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  <HabitIcon name={opt.id} className="w-3.5 h-3.5" />
                  {getIconOptionLabel(opt.id, locale)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="min-w-0">
              <label
                htmlFor={`${formId}-bronze`}
                className="block text-[11px] font-bold text-[var(--medal-bronze)] mb-1 truncate"
              >
                {getMedalLabel("bronze", locale)} (min)
              </label>
              <input
                id={`${formId}-bronze`}
                type="number"
                min={1}
                value={bronzeMin}
                onChange={(e) => setBronzeMin(Number(e.target.value))}
                className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm tabular-nums"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor={`${formId}-silver`}
                className="block text-[11px] font-bold text-[var(--medal-silver)] mb-1 truncate"
              >
                {getMedalLabel("silver", locale)} (min)
              </label>
              <input
                id={`${formId}-silver`}
                type="number"
                min={2}
                value={silverMin}
                onChange={(e) => setSilverMin(Number(e.target.value))}
                className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm tabular-nums"
              />
            </div>
            <div className="min-w-0">
              <label
                htmlFor={`${formId}-gold`}
                className="block text-[11px] font-bold text-[var(--medal-gold)] mb-1 truncate"
              >
                {getMedalLabel("gold", locale)} (min)
              </label>
              <input
                id={`${formId}-gold`}
                type="number"
                min={3}
                value={goldMin}
                onChange={(e) => setGoldMin(Number(e.target.value))}
                className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm tabular-nums"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={newHabitShared}
              onChange={(e) => setNewHabitShared(e.target.checked)}
              className="w-4 h-4 rounded shrink-0"
            />
            <span className="text-xs font-medium text-[var(--text-primary)]">
              {tr(
                locale,
                `Hábito compartido en Dúo (suma sincronía con ${state.duo.partnerName})`,
                `Shared Duo habit (builds sync with ${state.duo.partnerName})`
              )}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHabitModalOpen(false)}
              className="min-h-11 px-4 py-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              {tr(locale, "Cancelar", "Cancel")}
            </button>
            <button
              type="submit"
              className="min-h-11 rounded-xl bg-[var(--accent-action)] text-white px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              {tr(locale, "Guardar hábito", "Save habit")}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
