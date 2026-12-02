"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Award,
  Check,
  Dumbbell,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { AppLocale, GymExercise, GymMuscleGroup } from "@/types/mob";
import { useMob } from "@/context/MobContext";
import {
  calculateEpley1Rm,
  calculateSetVolume,
  isNewPersonalRecord,
} from "@/lib/fitness-domain";
import {
  getExerciseBestAndLast,
  GYM_QUICK_PACKS,
  MUSCLE_GROUP_META,
} from "@/lib/gym-templates";
import { formatLocalizedDate, tr } from "@/lib/i18n";
import { ModalDialog } from "@/components/ui/ModalDialog";

const MUSCLE_ORDER: GymMuscleGroup[] = ["push", "pull", "legs", "core"];

const SEED_EXERCISE_EN_NAMES: Record<string, string> = {
  "ex-bench": "Barbell Bench Press",
  "ex-squat": "Back Squat",
  "ex-rdl": "Romanian Deadlift",
  "ex-pullup": "Pull-Ups / Lat Pulldown",
  "ex-ohp": "Overhead Press",
  "ex-row": "Barbell Row",
  "ex-hip": "Barbell Hip Thrust",
  "ex-curl": "Bicep Curl",
};

function getLocalizedExerciseName(ex: GymExercise, locale: AppLocale): string {
  if (locale === "en" && SEED_EXERCISE_EN_NAMES[ex.id]) {
    return SEED_EXERCISE_EN_NAMES[ex.id];
  }
  return ex.name;
}

function getLocalizedMuscleMeta(
  group: GymMuscleGroup,
  locale: AppLocale
): { label: string; shortHint: string } {
  if (locale === "es") return MUSCLE_GROUP_META[group];
  const enMap: Record<GymMuscleGroup, { label: string; shortHint: string }> = {
    push: { label: "Push", shortHint: "Chest, shoulders & triceps" },
    pull: { label: "Pull", shortHint: "Back, rear delts & biceps" },
    legs: { label: "Legs", shortHint: "Quads, glutes, hamstrings & calves" },
    core: { label: "Core", shortHint: "Trunk stability & abs" },
  };
  return enMap[group];
}

function getLocalizedPackLabel(packId: string, fallback: string, locale: AppLocale): string {
  if (locale === "es") return fallback;
  const enMap: Record<string, string> = {
    "pack-upper": "Upper Body",
    "pack-lower": "Lower Body",
    "pack-full": "Full Body Basics",
  };
  return enMap[packId] ?? fallback;
}

const QUICK_CUSTOM_SUGGESTIONS_ES: Record<GymMuscleGroup, string[]> = {
  push: ["Press Inclinado Mancuernas", "Fondos en Paralelas", "Vuelos Laterales"],
  pull: ["Jalón al Pecho", "Remo en Polea Baja", "Face Pull"],
  legs: ["Prensa de Piernas", "Estocadas Búlgaras", "Elevación de Gemelos"],
  core: ["Plancha con Lastre", "Rueda Abdominal", "Elevación de Piernas"],
};

const QUICK_CUSTOM_SUGGESTIONS_EN: Record<GymMuscleGroup, string[]> = {
  push: ["Incline Dumbbell Press", "Parallel Bar Dips", "Lateral Raises"],
  pull: ["Lat Pulldown", "Seated Cable Row", "Face Pull"],
  legs: ["Leg Press", "Bulgarian Split Squat", "Standing Calf Raise"],
  core: ["Weighted Plank", "Ab Wheel Rollout", "Hanging Leg Raise"],
};

function formatNumberClean(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function GymStrengthSection() {
  const { state, locale, todayKey, logGymSet, deleteGymSet, addGymExercise } =
    useMob();

  const initialExerciseId = state.gymExercises[0]?.id ?? "";
  const [selectedExerciseId, setSelectedExerciseId] =
    useState<string>(initialExerciseId);

  const [muscleFilter, setMuscleFilter] = useState<"all" | GymMuscleGroup>("all");
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [historyScope, setHistoryScope] = useState<"selected" | "all">("selected");

  const [weightStr, setWeightStr] = useState<string>(() => {
    const { lastSet } = getExerciseBestAndLast(state.gymSets, initialExerciseId);
    return lastSet ? String(lastSet.weightKg) : "20";
  });
  const [repsStr, setRepsStr] = useState<string>(() => {
    const { lastSet } = getExerciseBestAndLast(state.gymSets, initialExerciseId);
    return lastSet ? String(lastSet.reps) : "8";
  });
  const [inputError, setInputError] = useState<string | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newExName, setNewExName] = useState("");
  const [newExMuscle, setNewExMuscle] = useState<GymMuscleGroup>("push");
  const [newExError, setNewExError] = useState<string | null>(null);

  const weightInputId = useId();
  const repsInputId = useId();
  const newExNameId = useId();
  const newExErrorId = useId();
  const loggerFormHeadingId = useId();

  const weightInputRef = useRef<HTMLInputElement>(null);
  const newExInputRef = useRef<HTMLInputElement>(null);

  const selectExerciseWithDefaults = (exerciseId: string) => {
    setSelectedExerciseId(exerciseId);
    setInputError(null);
    const { lastSet } = getExerciseBestAndLast(state.gymSets, exerciseId);
    setWeightStr(lastSet ? String(lastSet.weightKg) : "20");
    setRepsStr(lastSet ? String(lastSet.reps) : "8");
  };

  const filteredExercises = useMemo(() => {
    if (activePackId) {
      const pack = GYM_QUICK_PACKS.find((p) => p.id === activePackId);
      if (pack) {
        return state.gymExercises.filter((ex) =>
          pack.exerciseIds.includes(ex.id)
        );
      }
    }
    if (muscleFilter === "all") {
      return state.gymExercises;
    }
    return state.gymExercises.filter((ex) => ex.muscleGroup === muscleFilter);
  }, [state.gymExercises, muscleFilter, activePackId]);

  const selectedExercise: GymExercise | undefined = useMemo(() => {
    return (
      state.gymExercises.find((ex) => ex.id === selectedExerciseId) ??
      filteredExercises[0] ??
      state.gymExercises[0]
    );
  }, [state.gymExercises, filteredExercises, selectedExerciseId]);

  const summariesByExercise = useMemo(() => {
    const map: Record<string, ReturnType<typeof getExerciseBestAndLast>> = {};
    for (const ex of state.gymExercises) {
      map[ex.id] = getExerciseBestAndLast(state.gymSets, ex.id);
    }
    return map;
  }, [state.gymExercises, state.gymSets]);

  const activeSummary = selectedExercise
    ? summariesByExercise[selectedExercise.id] ?? {
        lastSet: undefined,
        best1RmSet: undefined,
        totalSetsCount: 0,
      }
    : { lastSet: undefined, best1RmSet: undefined, totalSetsCount: 0 };

  const exerciseSets = useMemo(() => {
    if (!selectedExercise) return [];
    return state.gymSets.filter((s) => s.exerciseId === selectedExercise.id);
  }, [state.gymSets, selectedExercise]);

  const parsedWeight = useMemo(() => {
    const normalized = weightStr.trim().replace(",", ".");
    const num = Number(normalized);
    return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(2)) : 0;
  }, [weightStr]);

  const parsedReps = useMemo(() => {
    const num = Number(repsStr.trim());
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
  }, [repsStr]);

  const preview1Rm = useMemo(
    () => calculateEpley1Rm(parsedWeight, parsedReps),
    [parsedWeight, parsedReps]
  );
  const previewVolume = useMemo(
    () => calculateSetVolume(parsedWeight, parsedReps),
    [parsedWeight, parsedReps]
  );
  const willBePr = useMemo(
    () => isNewPersonalRecord(preview1Rm, exerciseSets),
    [preview1Rm, exerciseSets]
  );

  const recentSets = useMemo(() => {
    const source =
      historyScope === "selected" && selectedExercise
        ? exerciseSets
        : state.gymSets;

    return [...source]
      .map((entry, idx) => ({ entry, idx }))
      .sort((a, b) => {
        const dateCmp = b.entry.date.localeCompare(a.entry.date);
        if (dateCmp !== 0) return dateCmp;
        const tsCmp = (b.entry.timestamp || "").localeCompare(
          a.entry.timestamp || ""
        );
        if (tsCmp !== 0) return tsCmp;
        return b.idx - a.idx;
      })
      .map((item) => item.entry)
      .slice(0, 12);
  }, [historyScope, selectedExercise, exerciseSets, state.gymSets]);

  const todaySetsCount = useMemo(
    () => state.gymSets.filter((s) => s.date === todayKey).length,
    [state.gymSets, todayKey]
  );

  const adjustWeight = (delta: number) => {
    setInputError(null);
    const next = Math.max(0, Number((parsedWeight + delta).toFixed(2)));
    setWeightStr(String(next));
  };

  const adjustReps = (delta: number) => {
    setInputError(null);
    const base = parsedReps > 0 ? parsedReps : 1;
    const next = Math.max(1, Math.round(base + delta));
    setRepsStr(String(next));
  };

  const handleSelectMuscleFilter = (group: "all" | GymMuscleGroup) => {
    setActivePackId(null);
    setMuscleFilter(group);
    const nextList =
      group === "all"
        ? state.gymExercises
        : state.gymExercises.filter((ex) => ex.muscleGroup === group);
    if (
      nextList.length > 0 &&
      !nextList.some((ex) => ex.id === selectedExercise?.id)
    ) {
      selectExerciseWithDefaults(nextList[0].id);
    }
  };

  const handleToggleQuickPack = (packId: string) => {
    if (activePackId === packId) {
      setActivePackId(null);
      return;
    }
    setMuscleFilter("all");
    setActivePackId(packId);
    const pack = GYM_QUICK_PACKS.find((p) => p.id === packId);
    if (pack) {
      const packExercises = state.gymExercises.filter((ex) =>
        pack.exerciseIds.includes(ex.id)
      );
      if (
        packExercises.length > 0 &&
        !packExercises.some((ex) => ex.id === selectedExercise?.id)
      ) {
        selectExerciseWithDefaults(packExercises[0].id);
      }
    }
  };

  const handleLogCurrentSet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExercise) return;

    if (parsedWeight <= 0 || parsedReps < 1) {
      setInputError(
        tr(
          locale,
          "Ingresa un peso mayor a 0 kg y al menos 1 repetición.",
          "Enter a weight greater than 0 kg and at least 1 rep."
        )
      );
      weightInputRef.current?.focus();
      return;
    }

    setInputError(null);
    logGymSet(selectedExercise.id, parsedWeight, parsedReps, todayKey);
  };

  const handleRepeatLastSet = () => {
    if (!selectedExercise || !activeSummary.lastSet) return;
    const { weightKg, reps } = activeSummary.lastSet;
    setInputError(null);
    setWeightStr(String(weightKg));
    setRepsStr(String(reps));
    logGymSet(selectedExercise.id, weightKg, reps, todayKey);
  };

  const handleProgressiveOverloadLog = () => {
    if (!selectedExercise) return;
    const baseWeight =
      parsedWeight > 0
        ? parsedWeight
        : activeSummary.lastSet?.weightKg ?? 20;
    const nextWeight = Number((baseWeight + 2.5).toFixed(2));
    const nextReps =
      parsedReps >= 1 ? parsedReps : activeSummary.lastSet?.reps ?? 8;

    setInputError(null);
    setWeightStr(String(nextWeight));
    setRepsStr(String(nextReps));
    logGymSet(selectedExercise.id, nextWeight, nextReps, todayKey);
  };

  const openNewExerciseModal = (presetGroup?: GymMuscleGroup) => {
    const defaultGroup =
      presetGroup ?? (muscleFilter !== "all" ? muscleFilter : "push");
    setNewExMuscle(defaultGroup);
    setNewExName("");
    setNewExError(null);
    setIsAddModalOpen(true);
  };

  const handleCreateExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newExName.trim();
    if (trimmed.length < 2) {
      setNewExError(
        tr(
          locale,
          "Escribe al menos 2 caracteres para identificar el ejercicio.",
          "Enter at least 2 characters to name the exercise."
        )
      );
      newExInputRef.current?.focus();
      return;
    }
    const created = addGymExercise(trimmed, newExMuscle);
    setIsAddModalOpen(false);
    setNewExName("");
    setNewExError(null);
    setActivePackId(null);
    if (muscleFilter !== "all" && muscleFilter !== created.muscleGroup) {
      setMuscleFilter(created.muscleGroup);
    }
    selectExerciseWithDefaults(created.id);
  };

  const quickSuggestions =
    locale === "en" ? QUICK_CUSTOM_SUGGESTIONS_EN : QUICK_CUSTOM_SUGGESTIONS_ES;

  return (
    <div className="space-y-5">
      {/* Top Header + Session Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {tr(
              locale,
              "Registro en 3 segundos · Epley 1RM",
              "3-Second Logger · Epley 1RM"
            )}
          </span>
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5"
            style={{ fontFamily: "var(--font-display), sans-serif" }}
          >
            {tr(
              locale,
              "Fuerza y Cargas Progresivas",
              "Strength & Progressive Overload"
            )}
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2">
          <Dumbbell
            className="w-4 h-4 text-[var(--accent-sage)]"
            aria-hidden="true"
          />
          <span className="text-xs text-[var(--text-secondary)]">
            {tr(locale, "Series hoy:", "Sets today:")}
          </span>
          <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
            {todaySetsCount}
          </span>
        </div>
      </div>

      {/* Quick Muscle Filter Row + "+ Nuevo ejercicio" CTA */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label={tr(
              locale,
              "Filtrar ejercicios por grupo muscular",
              "Filter exercises by muscle group"
            )}
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={muscleFilter === "all" && !activePackId}
              onClick={() => handleSelectMuscleFilter("all")}
              className={`min-h-10 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                muscleFilter === "all" && !activePackId
                  ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tr(locale, "Todos", "All")}
            </button>

            {MUSCLE_ORDER.map((group) => {
              const isActive = muscleFilter === group && !activePackId;
              return (
                <button
                  key={group}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleSelectMuscleFilter(group)}
                  className={`min-h-10 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isActive
                      ? "border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {getLocalizedMuscleMeta(group, locale).label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => openNewExerciseModal()}
            className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-action)] hover:text-[var(--accent-action)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{tr(locale, "Nuevo ejercicio", "New exercise")}</span>
          </button>
        </div>

        {/* Optional Quick Session Packs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--text-tertiary)] mr-1">
            {tr(locale, "Packs rápidos:", "Quick packs:")}
          </span>
          {GYM_QUICK_PACKS.map((pack) => {
            const active = activePackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleToggleQuickPack(pack.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)] text-[var(--accent-action)] font-semibold"
                    : "border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {getLocalizedPackLabel(pack.id, pack.label, locale)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal / Grid Exercise Selector Cards */}
      {filteredExercises.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] p-5 text-center space-y-2.5">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {tr(
              locale,
              `Aún no hay ejercicios registrados en ${
                muscleFilter !== "all"
                  ? getLocalizedMuscleMeta(muscleFilter, locale).label
                  : "este filtro"
              }.`,
              `No exercises registered in ${
                muscleFilter !== "all"
                  ? getLocalizedMuscleMeta(muscleFilter, locale).label
                  : "this filter"
              } yet.`
            )}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {tr(
              locale,
              "Añade el tuyo en 2 toques para empezar a seguir tus marcas.",
              "Add yours in 2 taps to start tracking your lifts."
            )}
          </p>
          <button
            type="button"
            onClick={() =>
              openNewExerciseModal(
                muscleFilter !== "all" ? muscleFilter : undefined
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent-action)] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{tr(locale, "Crear ejercicio ahora", "Create exercise now")}</span>
          </button>
        </div>
      ) : (
        <div
          role="group"
          aria-label={tr(
            locale,
            "Seleccionar ejercicio activo",
            "Select active exercise"
          )}
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {filteredExercises.map((ex) => {
            const isSelected = selectedExercise?.id === ex.id;
            const summary = summariesByExercise[ex.id];
            const last = summary?.lastSet;

            return (
              <motion.button
                key={ex.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                aria-pressed={isSelected}
                onClick={() => selectExerciseWithDefaults(ex.id)}
                className={`text-left rounded-2xl border p-3 transition-all cursor-pointer flex flex-col justify-between gap-1.5 min-h-20 ${
                  isSelected
                    ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/50 shadow-2xs"
                    : "border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <span className="text-xs font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                    {getLocalizedExerciseName(ex, locale)}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--bg-muted)] text-[var(--text-secondary)] shrink-0">
                    {getLocalizedMuscleMeta(ex.muscleGroup, locale).label}
                  </span>
                </div>

                <div className="text-[11px] tabular-nums">
                  {last ? (
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {tr(locale, "Última:", "Last:")}{" "}
                      <strong className="text-[var(--text-primary)]">
                        {formatNumberClean(last.weightKg)} kg × {last.reps}
                      </strong>
                    </span>
                  ) : (
                    <span className="text-[var(--text-tertiary)]">
                      {tr(locale, "Sin marca aún", "No sets yet")}
                    </span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Panel Táctil de Serie Activa */}
      {selectedExercise && (
        <section
          aria-labelledby={loggerFormHeadingId}
          className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 sm:p-5 shadow-2xs space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-sage)]">
                  {tr(
                    locale,
                    "Panel Táctil de Serie Activa",
                    "Active Set Tactile Logger"
                  )}
                </span>
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  ·{" "}
                  {getLocalizedMuscleMeta(selectedExercise.muscleGroup, locale)
                    .label}
                </span>
              </div>
              <h3
                id={loggerFormHeadingId}
                className="text-lg sm:text-xl font-bold text-[var(--text-primary)] mt-0.5"
                style={{ fontFamily: "var(--font-display), sans-serif" }}
              >
                {getLocalizedExerciseName(selectedExercise, locale)}
              </h3>
            </div>

            {/* Historical Reference Metrics */}
            <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center gap-2 sm:gap-3">
              <div className="min-w-0 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-1.5">
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)] truncate">
                  {tr(locale, "Última serie", "Last set")}
                </div>
                <div className="text-sm font-bold tabular-nums text-[var(--text-primary)] truncate">
                  {activeSummary.lastSet
                    ? `${formatNumberClean(activeSummary.lastSet.weightKg)} kg × ${
                        activeSummary.lastSet.reps
                      }`
                    : tr(locale, "Sin marca", "None")}
                </div>
              </div>

              <div className="min-w-0 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-1.5">
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)] truncate">
                  {tr(locale, "Mejor 1RM", "Best 1RM")}
                </div>
                <div className="text-sm font-bold tabular-nums text-[var(--medal-gold)] truncate">
                  {activeSummary.best1RmSet
                    ? `${activeSummary.best1RmSet.estimated1RmKg.toFixed(1)} kg`
                    : "—"}
                </div>
              </div>
            </div>
          </div>

          <form
            method="POST"
            action="#gym-set-log"
            aria-labelledby={loggerFormHeadingId}
            onSubmit={handleLogCurrentSet}
            className="space-y-4"
            noValidate
          >
            {/* Tactile Weight & Reps Steppers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Weight Control */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
                <label
                  htmlFor={weightInputId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Peso (kg)", "Weight (kg)")}
                </label>
                <div className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => adjustWeight(-2.5)}
                    aria-label={tr(
                      locale,
                      "Restar 2.5 kilogramos",
                      "Subtract 2.5 kilograms"
                    )}
                    className="min-h-12 min-w-14 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-sm font-bold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                  >
                    -2.5
                  </motion.button>

                  <input
                    ref={weightInputRef}
                    id={weightInputId}
                    name="weightKg"
                    type="text"
                    inputMode="decimal"
                    enterKeyHint="next"
                    autoComplete="off"
                    value={weightStr}
                    aria-invalid={inputError ? "true" : undefined}
                    onChange={(e) => {
                      setInputError(null);
                      setWeightStr(e.target.value);
                    }}
                    onBlur={() => {
                      if (weightStr.trim() === "" || parsedWeight < 0) {
                        setWeightStr("0");
                      } else {
                        setWeightStr(String(parsedWeight));
                      }
                    }}
                    className="min-h-12 min-w-0 w-full flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 sm:px-3 text-center text-lg font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                    style={{ fontSize: "max(1rem, 1.125rem)" }}
                  />

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => adjustWeight(2.5)}
                    aria-label={tr(
                      locale,
                      "Sumar 2.5 kilogramos",
                      "Add 2.5 kilograms"
                    )}
                    className="min-h-12 min-w-14 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-sm font-bold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                  >
                    +2.5
                  </motion.button>
                </div>
              </div>

              {/* Reps Control */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
                <label
                  htmlFor={repsInputId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Repeticiones", "Repetitions")}
                </label>
                <div className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => adjustReps(-1)}
                    aria-label={tr(
                      locale,
                      "Restar 1 repetición",
                      "Subtract 1 repetition"
                    )}
                    className="min-h-12 min-w-14 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-sm font-bold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer flex items-center justify-center gap-0.5"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />1
                  </motion.button>

                  <input
                    id={repsInputId}
                    name="reps"
                    type="text"
                    inputMode="numeric"
                    enterKeyHint="done"
                    autoComplete="off"
                    value={repsStr}
                    aria-invalid={inputError ? "true" : undefined}
                    onChange={(e) => {
                      setInputError(null);
                      setRepsStr(e.target.value);
                    }}
                    onBlur={() => {
                      const clean = Math.max(1, parsedReps || 1);
                      setRepsStr(String(clean));
                    }}
                    className="min-h-12 min-w-0 w-full flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 sm:px-3 text-center text-lg font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                    style={{ fontSize: "max(1rem, 1.125rem)" }}
                  />

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => adjustReps(1)}
                    aria-label={tr(
                      locale,
                      "Sumar 1 repetición",
                      "Add 1 repetition"
                    )}
                    className="min-h-12 min-w-14 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] text-sm font-bold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer flex items-center justify-center gap-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />1
                  </motion.button>
                </div>
              </div>
            </div>

            {inputError && (
              <p
                role="alert"
                className="text-xs font-medium text-[var(--accent-action)]"
              >
                {inputError}
              </p>
            )}

            {/* Live Preview Pill + Matte Gold PR Detection Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/65 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                <TrendingUp
                  className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {tr(locale, "1RM est.:", "Est. 1RM:")}{" "}
                  <strong>{preview1Rm.toFixed(1)} kg</strong> ·{" "}
                  {tr(locale, "Volumen:", "Volume:")}{" "}
                  <strong>{formatNumberClean(previewVolume)} kg</strong>
                </span>
              </div>

              <AnimatePresence mode="wait">
                {willBePr && (
                  <motion.span
                    key="pr-live-badge"
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold text-white shadow-2xs"
                    style={{ backgroundColor: "var(--medal-gold)" }}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {tr(
                        locale,
                        "¡Supera tu récord actual (Nuevo PR)!",
                        "Beats your current record (New PR)!"
                      )}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            {/* Fast Thumb Action Buttons + Instant Progressive Overload Chip */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeSummary.lastSet && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={handleRepeatLastSet}
                    className="min-h-12 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--accent-sage)] transition-colors cursor-pointer inline-flex items-center justify-center gap-2 tabular-nums"
                  >
                    <RotateCcw
                      className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {tr(locale, "Repetir última", "Repeat last")} (
                      {formatNumberClean(activeSummary.lastSet.weightKg)} kg ×{" "}
                      {activeSummary.lastSet.reps})
                    </span>
                  </motion.button>
                )}

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  className={`min-h-12 rounded-2xl px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-95 cursor-pointer inline-flex items-center justify-center gap-2 shadow-2xs ${
                    !activeSummary.lastSet ? "sm:col-span-2" : ""
                  }`}
                  style={{
                    backgroundColor: willBePr
                      ? "var(--medal-gold)"
                      : "var(--accent-action)",
                  }}
                >
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tr(locale, "Registrar Serie", "Log Set")}</span>
                </motion.button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {tr(
                    locale,
                    "+6 XP Fuerza (+14 XP si es PR) · Inercia positiva sin fricción",
                    "+6 Strength XP (+14 XP on PR) · Frictionless positive momentum"
                  )}
                </span>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleProgressiveOverloadLog}
                  className="min-h-9 inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-sage)]/50 bg-[var(--accent-sage-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent-sage)] hover:border-[var(--accent-sage)] transition-colors cursor-pointer tabular-nums"
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {tr(locale, "+2.5 kg y Registrar", "+2.5 kg & Log")}
                  </span>
                </motion.button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Recent Sets History */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {tr(locale, "Series recientes", "Recent sets")}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {tr(
                locale,
                "Historial rápido con opción de deshacer al instante",
                "Quick log history with instant undo"
              )}
            </p>
          </div>

          <div
            role="group"
            aria-label={tr(
              locale,
              "Alcance de series recientes",
              "Recent sets filter"
            )}
            className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5 text-xs"
          >
            <button
              type="button"
              aria-pressed={historyScope === "selected"}
              onClick={() => setHistoryScope("selected")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                historyScope === "selected"
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tr(locale, "Este ejercicio", "This lift")} ({exerciseSets.length})
            </button>
            <button
              type="button"
              aria-pressed={historyScope === "all"}
              onClick={() => setHistoryScope("all")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                historyScope === "all"
                  ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tr(locale, "Todas", "All")} ({state.gymSets.length})
            </button>
          </div>
        </div>

        {recentSets.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-center text-xs text-[var(--text-secondary)]">
            {tr(
              locale,
              "Aún no hay series registradas aquí. Usa Registrar Serie arriba para guardar tu primera marca.",
              "No sets logged here yet. Use Log Set above to record your first mark."
            )}
          </div>
        ) : (
          <ul role="list" className="space-y-2">
            {recentSets.map((set) => {
              const exObj = state.gymExercises.find(
                (e) => e.id === set.exerciseId
              );
              const exLabel = exObj
                ? getLocalizedExerciseName(exObj, locale)
                : tr(locale, "Ejercicio", "Exercise");
              const humanDate =
                set.date === todayKey
                  ? tr(locale, "Hoy", "Today")
                  : formatLocalizedDate(set.date, locale);

              return (
                <li
                  key={set.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] capitalize shrink-0">
                      {humanDate}
                    </span>

                    {historyScope === "all" && (
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate max-w-44">
                        {exLabel}
                      </span>
                    )}

                    <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {formatNumberClean(set.weightKg)} kg × {set.reps}
                    </span>

                    <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                      {tr(locale, "1RM est.", "Est. 1RM")}{" "}
                      {set.estimated1RmKg.toFixed(1)} kg
                    </span>

                    {set.isPr && (
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                        style={{ backgroundColor: "var(--medal-gold)" }}
                      >
                        <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                        PR
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteGymSet(set.id)}
                    aria-label={tr(
                      locale,
                      `Eliminar serie de ${exLabel}: ${formatNumberClean(
                        set.weightKg
                      )} kg por ${set.reps} repeticiones (${humanDate})`,
                      `Delete set of ${exLabel}: ${formatNumberClean(
                        set.weightKg
                      )} kg for ${set.reps} reps (${humanDate})`
                    )}
                    className="p-2 rounded-xl text-[var(--text-tertiary)] hover:text-[var(--accent-action)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2-Tap Custom Exercise ModalDialog */}
      <ModalDialog
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={tr(
          locale,
          "Nuevo ejercicio de fuerza",
          "New strength exercise"
        )}
        subtitle={tr(
          locale,
          "Elige patrón muscular y nombre para registrar series al instante.",
          "Choose muscle pattern and name to log sets right away."
        )}
      >
        <form
          method="POST"
          action="#add-gym-exercise"
          onSubmit={handleCreateExercise}
          className="space-y-4"
          noValidate
        >
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {tr(locale, "Grupo muscular", "Muscle group")}
            </legend>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {MUSCLE_ORDER.map((group) => {
                const radioId = `muscle-radio-${group}`;
                const selected = newExMuscle === group;
                const mMeta = getLocalizedMuscleMeta(group, locale);
                return (
                  <div key={group} className="relative">
                    <input
                      type="radio"
                      id={radioId}
                      name="muscleGroup"
                      value={group}
                      checked={selected}
                      onChange={() => setNewExMuscle(group)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={radioId}
                      className={`flex flex-col rounded-xl border p-2.5 cursor-pointer transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent-action)] ${
                        selected
                          ? "border-[var(--accent-sage)] bg-[var(--accent-sage-soft)]/50 text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {mMeta.label}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {mMeta.shortHint}
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label
              htmlFor={newExNameId}
              className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              {tr(locale, "Nombre del ejercicio", "Exercise name")}{" "}
              <span aria-hidden="true">*</span>
            </label>
            <input
              ref={newExInputRef}
              id={newExNameId}
              name="exerciseName"
              type="text"
              required
              enterKeyHint="done"
              value={newExName}
              aria-invalid={newExError ? "true" : undefined}
              aria-describedby={newExError ? newExErrorId : undefined}
              onChange={(e) => {
                setNewExError(null);
                setNewExName(e.target.value);
              }}
              onBlur={() => {
                if (newExName.length > 0 && newExName.trim().length < 2) {
                  setNewExError(
                    tr(
                      locale,
                      "Escribe al menos 2 caracteres para identificar el ejercicio.",
                      "Enter at least 2 characters to name the exercise."
                    )
                  );
                }
              }}
              placeholder={tr(
                locale,
                "Ej. Prensa inclinada, Plancha...",
                "E.g. Incline Leg Press, Plank..."
              )}
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
              style={{ fontSize: "max(1rem, 1em)" }}
            />
            {newExError && (
              <p
                id={newExErrorId}
                role="alert"
                className="text-xs font-medium text-[var(--accent-action)]"
              >
                {newExError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {quickSuggestions[newExMuscle].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setNewExError(null);
                    setNewExName(suggestion);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="min-h-11 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {tr(locale, "Cancelar", "Cancel")}
            </button>
            <button
              type="submit"
              className="min-h-11 px-5 rounded-xl bg-[var(--accent-action)] text-white text-xs font-bold hover:opacity-95 cursor-pointer"
            >
              {tr(locale, "Guardar y seleccionar", "Save & select")}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export default GymStrengthSection;
