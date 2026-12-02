"use client";

import React, { useEffect, useId, useMemo, useRef } from "react";
import { motion } from "motion/react";
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  Dumbbell,
  Flame,
  HeartPulse,
  Lock,
  Ruler,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { AttributeKey, MobEmotionId, ProgressSubTab } from "@/types/mob";
import { useMob } from "@/context/MobContext";
import { resolveDominantEmotion } from "@/lib/mob-meter-domain";
import {
  formatIsoHumanDate,
  getAchievementsCatalog,
  getAttributeMeta,
  getEmotionShortName,
  getMedalLabel,
  getMobEmotionMeta,
  tr,
} from "@/lib/i18n";
import { soundEngine } from "@/lib/sound";
import { GymStrengthSection } from "@/components/GymStrengthSection";
import { BodyMeasurementsSection } from "@/components/BodyMeasurementsSection";
import { EvolutionStatsSection } from "@/components/EvolutionStatsSection";

const EMOTION_KEYS: MobEmotionId[] = [
  "determinacion",
  "coraje",
  "vinculo",
  "claridad",
];

export function ProgressHudView() {
  const {
    state,
    locale,
    shieldActive,
    requestedProgressTab,
    setRequestedProgressTab,
  } = useMob();
  const baseId = useId();
  const tabRefs = useRef<Partial<Record<ProgressSubTab, HTMLButtonElement | null>>>({});

  const activeTab: ProgressSubTab = requestedProgressTab || "hud";

  const progressTabs = useMemo<
    Array<{
      id: ProgressSubTab;
      label: string;
      shortLabel: string;
      icon: React.ComponentType<{ className?: string }>;
    }>
  >(
    () => [
      {
        id: "hud",
        label: tr(locale, "HUD General", "Main HUD"),
        shortLabel: "HUD",
        icon: Activity,
      },
      {
        id: "gym",
        label: tr(locale, "Fuerza / Gym", "Strength / Gym"),
        shortLabel: "Gym",
        icon: Dumbbell,
      },
      {
        id: "body",
        label: tr(locale, "Cuerpo / Medidas", "Body / Tape"),
        shortLabel: tr(locale, "Medidas", "Body"),
        icon: Ruler,
      },
      {
        id: "stats",
        label: tr(locale, "Tablas e Historial", "Tables & History"),
        shortLabel: tr(locale, "Historial", "History"),
        icon: BarChart3,
      },
    ],
    [locale]
  );

  useEffect(() => {
    const btn = tabRefs.current[activeTab];
    btn?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      ...({ container: "nearest" } as Record<string, string>),
    });
  }, [activeTab]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = progressTabs.findIndex((t) => t.id === activeTab);
    if (currentIndex === -1) return;

    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % progressTabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + progressTabs.length) % progressTabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = progressTabs.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = progressTabs[nextIndex];
      soundEngine.playTap();
      setRequestedProgressTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const localizedAchievements = useMemo(
    () => getAchievementsCatalog(locale),
    [locale]
  );
  const localizedAttributes = useMemo(() => getAttributeMeta(locale), [locale]);
  const localizedEmotions = useMemo(() => getMobEmotionMeta(locale), [locale]);

  const bronzeCount =
    state.habitLogs.filter((l) => l.tier === "bronze").length +
    state.tasks.filter((t) => t.completed && t.completedTier === "bronze").length;
  const silverCount =
    state.habitLogs.filter((l) => l.tier === "silver").length +
    state.tasks.filter((t) => t.completed && t.completedTier === "silver").length;
  const goldCount =
    state.habitLogs.filter((l) => l.tier === "gold").length +
    state.tasks.filter((t) => t.completed && t.completedTier === "gold").length;

  const unlockedCount = Object.keys(state.unlockedAchievementIds).length;
  const overallChecklistPct = Math.min(
    100,
    Math.round(
      state.momentum * 0.45 +
        (unlockedCount / localizedAchievements.length) * 55
    )
  );

  const activeTabDomId = `${baseId}-tab-${activeTab}`;
  const dominantEmotion = resolveDominantEmotion(state.mobCycleSources);
  const dominantMeta = localizedEmotions[dominantEmotion];
  const distanceToHundred = Math.max(1, 100 - state.mobCharge);
  const chronologicalMoments = [...state.mobHundredMoments].sort((a, b) =>
    b.unlockedAt.localeCompare(a.unlockedAt)
  );

  return (
    <div className="space-y-5">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {tr(
            locale,
            "HUD de Personaje, Fuerza y Evolución",
            "Character HUD, Strength & Evolution"
          )}
        </span>
        <h1
          className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5"
          style={{ fontFamily: "var(--font-display), sans-serif" }}
        >
          {tr(locale, "Progreso Real", "Real Progress")}
        </h1>
      </div>

      {/* Accessible Single-Row Tablist (fits all 4 lenses on 320px+ mobile without horizontal clipping) */}
      <div
        role="tablist"
        aria-label={tr(locale, "Secciones de progreso", "Progress sections")}
        onKeyDown={handleTabKeyDown}
        className="mob-tablist grid grid-cols-4 sm:flex gap-0.5 sm:gap-1"
      >
        {progressTabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          const tabDomId = `${baseId}-tab-${tab.id}`;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={tabDomId}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                if (activeTab !== tab.id) {
                  soundEngine.playTap();
                  setRequestedProgressTab(tab.id);
                }
              }}
              className="min-w-0 min-h-11 inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3.5 py-2 sm:py-2.5 text-[11px] sm:text-sm font-semibold cursor-pointer"
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sr-only">{tab.label}</span>
              <span
                aria-hidden="true"
                className="select-none truncate max-w-full sm:hidden"
              >
                {tab.shortLabel}
              </span>
              <span
                aria-hidden="true"
                className="select-none hidden sm:inline whitespace-nowrap"
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Tabpanel — padding/layout strictly on inner child wrapper */}
      <div role="tabpanel" aria-labelledby={activeTabDomId}>
        <div className="pt-1">
          {activeTab === "hud" && (
            <div className="space-y-6">
              {/* Ciclo MOB 0% -> 100% y Bitácora de Momentos 100% */}
              <section
                aria-label={tr(
                  locale,
                  "Ciclo MOB 0% a 100% y Bitácora de Momentos 100%",
                  "MOB 0% to 100% Cycle and 100% Moments Logbook"
                )}
                className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-action)] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {tr(locale, "Ciclo MOB 0% → 100%", "MOB Cycle 0% → 100%")}
                      </span>
                    </span>
                    <div className="flex flex-wrap items-baseline gap-2.5 mt-1">
                      <h2
                        className="text-3xl sm:text-4xl font-bold tabular-nums text-[var(--text-primary)]"
                        style={{ fontFamily: "var(--font-display), sans-serif" }}
                      >
                        MOB {state.mobCharge}%
                      </h2>
                      <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                        {tr(
                          locale,
                          `Faltan ${distanceToHundred}% para tu próximo 100%`,
                          `${distanceToHundred}% away from your next 100%`
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)]">
                      <Sparkles
                        className="w-3.5 h-3.5 text-[var(--accent-action)] shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {tr(locale, "Lidera:", "Leading:")} {dominantMeta.title}
                      </span>
                    </span>

                    {shieldActive && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)] text-xs font-semibold text-[var(--accent-sage)]">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {tr(
                            locale,
                            "Escudo de Inercia 24h activo",
                            "24h Momentum Shield active"
                          )}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Tactile Progress Bar */}
                <div>
                  <div className="h-3 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-[var(--accent-action)]"
                      initial={false}
                      animate={{ width: `${state.mobCharge}%` }}
                      transition={{ type: "spring", stiffness: 280, damping: 28 }}
                    />
                  </div>
                  <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
                    {dominantMeta.subtitle}
                  </p>
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] tabular-nums">
                    {EMOTION_KEYS.map((em) => (
                      <div
                        key={em}
                        className="min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 flex items-center justify-between gap-1"
                      >
                        <span className="truncate text-[var(--text-secondary)]">
                          {getEmotionShortName(em, locale)}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)] shrink-0">
                          +{state.mobCycleSources[em] || 0}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chronological Bitácora de Momentos 100% */}
                <div className="pt-3.5 border-t border-[var(--border-subtle)] space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      {tr(
                        locale,
                        `Bitácora de Momentos 100% (${chronologicalMoments.length})`,
                        `100% Moments Logbook (${chronologicalMoments.length})`
                      )}
                    </h3>
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      {tr(
                        locale,
                        "Historial de descargas al 100%",
                        "History of 100% releases"
                      )}
                    </span>
                  </div>

                  {chronologicalMoments.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
                      {tr(
                        locale,
                        "Aún no has detonado tu primer 100%. Cada medalla, misión o serie de fuerza acerca el medidor.",
                        "You haven't triggered your first 100% yet. Every medal, mission, or strength set charges the meter."
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {chronologicalMoments.map((moment) => {
                        const localizedMomentTitle =
                          locale === "en"
                            ? localizedEmotions[moment.emotion]?.title ??
                              moment.title
                            : moment.title;
                        return (
                          <div
                            key={moment.id}
                            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-[var(--text-primary)]">
                                  {localizedMomentTitle}
                                </span>
                                <span className="text-[11px] font-medium text-[var(--text-tertiary)] capitalize tabular-nums">
                                  {formatIsoHumanDate(moment.unlockedAt, locale)}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-secondary)] mt-0.5 break-words">
                                {tr(locale, "Detonante:", "Trigger:")}{" "}
                                {moment.triggerAction}
                              </p>
                            </div>
                            <span className="self-start sm:self-center shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--accent-action-soft)] text-[var(--accent-action)]">
                              100% MOB
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>

              {/* GTA-inspired 100% Completion & Momentum Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      {tr(
                        locale,
                        "Inercia Actual (SDT)",
                        "Current Momentum (SDT)"
                      )}
                    </span>
                    <TrendingUp className="w-4 h-4 text-[var(--accent-sage)]" />
                  </div>
                  <div
                    className="text-4xl font-bold tabular-nums mt-2 text-[var(--text-primary)]"
                    style={{ fontFamily: "var(--font-display), sans-serif" }}
                  >
                    {state.momentum}%
                  </div>
                  <div className="mt-3 h-2.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-[var(--accent-sage)]"
                      animate={{ width: `${state.momentum}%` }}
                      transition={{ type: "spring", stiffness: 280, damping: 28 }}
                    />
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-2.5 leading-relaxed">
                    {tr(
                      locale,
                      "Reemplaza a las rachas punitivas: si descansas un día no vuelves a cero; cada Bronce recupera impulso.",
                      "Replaces punitive streaks: resting for a day never resets you to zero; every Bronze rebuilds momentum."
                    )}
                  </p>
                </section>

                <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      {tr(locale, "Índice de Dominio MOB", "MOB Mastery Index")}
                    </span>
                    <Award className="w-4 h-4 text-[var(--accent-action)]" />
                  </div>
                  <div
                    className="text-4xl font-bold tabular-nums mt-2 text-[var(--text-primary)]"
                    style={{ fontFamily: "var(--font-display), sans-serif" }}
                  >
                    {overallChecklistPct}%
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1.5">
                      <div className="text-sm font-bold text-[var(--medal-bronze)]">
                        {bronzeCount}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        {getMedalLabel("bronze", locale)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1.5">
                      <div className="text-sm font-bold text-[var(--medal-silver)]">
                        {silverCount}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        {getMedalLabel("silver", locale)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1.5">
                      <div className="text-sm font-bold text-[var(--medal-gold)]">
                        {goldCount}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        {getMedalLabel("gold", locale)}
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* 4 Live Attributes (GTA Stats Evolution) */}
              <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
                <div className="flex items-baseline justify-between mb-4">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {tr(locale, "Atributos Vivos", "Live Attributes")}
                  </h2>
                  <span className="text-xs text-[var(--text-tertiary)]">
                    {tr(locale, "100 XP por nivel", "100 XP per level")}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(Object.keys(localizedAttributes) as AttributeKey[]).map(
                    (key) => {
                      const meta = localizedAttributes[key];
                      const xp = state.attributeXp[key];
                      const level = Math.floor(xp / 100) + 1;
                      const pct = xp % 100;

                      return (
                        <div
                          key={key}
                          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                        >
                          <div className="flex items-baseline justify-between">
                            <div>
                              <div className="text-sm font-bold text-[var(--text-primary)]">
                                {meta.label}
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)]">
                                {meta.shortDesc}
                              </div>
                            </div>
                            <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                              {tr(locale, `Nv. ${level}`, `Lv. ${level}`)}
                            </span>
                          </div>

                          {/* Segmented GTA-inspired stat bar */}
                          <div className="mt-3 flex gap-1 h-2">
                            {[0, 20, 40, 60, 80].map((threshold) => {
                              const segFill = Math.max(
                                0,
                                Math.min(100, ((pct - threshold) / 20) * 100)
                              );
                              return (
                                <div
                                  key={threshold}
                                  className="flex-1 rounded-full bg-[var(--bg-muted)] overflow-hidden"
                                >
                                  <motion.div
                                    className="h-full rounded-full"
                                    style={{ backgroundColor: meta.colorVar }}
                                    animate={{ width: `${segFill}%` }}
                                    transition={{
                                      type: "spring",
                                      stiffness: 300,
                                      damping: 30,
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <div className="mt-1.5 text-[11px] text-right tabular-nums text-[var(--text-tertiary)]">
                            {tr(
                              locale,
                              `${pct}/100 XP siguiente nivel`,
                              `${pct}/100 XP next level`
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </section>

              {/* Achievements Showcase */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {tr(
                      locale,
                      `Logros Desbloqueables (${unlockedCount}/${localizedAchievements.length})`,
                      `Unlockable Achievements (${unlockedCount}/${localizedAchievements.length})`
                    )}
                  </h2>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {tr(
                      locale,
                      "Diseñados para premiar consistencia real",
                      "Built to reward real consistency"
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {localizedAchievements.map((ach) => {
                    const unlockedAt = state.unlockedAchievementIds[ach.id];
                    const isUnlocked = Boolean(unlockedAt);

                    return (
                      <div
                        key={ach.id}
                        className={`rounded-2xl border p-4 flex items-start gap-3 transition-colors ${
                          isUnlocked
                            ? "border-[var(--accent-sage)]/50 bg-[var(--bg-card)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-card)]/60 opacity-75"
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            isUnlocked
                              ? "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]"
                              : "bg-[var(--bg-muted)] text-[var(--text-tertiary)]"
                          }`}
                        >
                          {isUnlocked ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Lock className="w-4 h-4" />
                          )}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                              {ach.title}
                            </h3>
                            <span
                              className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
                              style={{
                                color:
                                  ach.tier === "gold"
                                    ? "var(--medal-gold)"
                                    : ach.tier === "silver"
                                    ? "var(--medal-silver)"
                                    : "var(--medal-bronze)",
                              }}
                            >
                              {getMedalLabel(ach.tier, locale)}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {ach.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Collapsible Secondary Disclosure for Active Science Modules & Health Connect */}
              <details className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                <summary className="font-semibold text-[var(--text-primary)] cursor-pointer flex items-center gap-2">
                  <HeartPulse className="w-4 h-4 text-[var(--accent-action)] shrink-0" />
                  <span>
                    {tr(
                      locale,
                      "Siguiente etapa preparada: Sincronización nativa con Google Health Connect",
                      "Next ready stage: Native Google Health Connect sync"
                    )}
                  </span>
                </summary>
                <p className="mt-2 leading-relaxed">
                  {tr(
                    locale,
                    "Con Fuerza (Epley 1RM), Antropometría US Navy, Nutrición Científica (ARGENFOODS + Open Food Facts + USDA) y Tablas de Evolución ya activas en MOB, la base PWA/Capacitor está lista para enlazar pasos, sueño y actividad con Google Health Connect en Android.",
                    "With Strength (Epley 1RM), US Navy Anthropometry, Scientific Nutrition (ARGENFOODS + Open Food Facts + USDA), and Evolution Tables active in MOB, the PWA/Capacitor foundation is ready to link daily steps, sleep, and workouts with Google Health Connect on Android."
                  )}
                </p>
              </details>
            </div>
          )}

          {activeTab === "gym" && <GymStrengthSection />}
          {activeTab === "body" && <BodyMeasurementsSection />}
          {activeTab === "stats" && <EvolutionStatsSection />}
        </div>
      </div>
    </div>
  );
}
