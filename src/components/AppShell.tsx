"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  CalendarRange,
  CheckCircle2,
  Flame,
  PanelRightClose,
  PanelRightOpen,
  Send,
  Settings2,
  ShieldCheck,
  Users,
  Utensils,
  X,
} from "lucide-react";
import { AttributeKey, NavSection } from "@/types/mob";
import { useMob } from "@/context/MobContext";
import { summarizeDailyNutrition } from "@/lib/nutrition-domain";
import {
  getAttributeMeta,
  getNavLabel,
  getNavShortLabel,
  tr,
} from "@/lib/i18n";
import { SettingsDialog } from "@/components/SettingsDialog";
import { MobKineticOverlays } from "@/components/MobKineticOverlays";
import { soundEngine } from "@/lib/sound";

const NAV_ITEMS: {
  id: NavSection;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "today", icon: CheckCircle2 },
  { id: "plan", icon: CalendarRange },
  { id: "nutrition", icon: Utensils },
  { id: "progress", icon: Activity },
  { id: "bonds", icon: Users },
];

export function AppShell({
  activeNav,
  onSelectNav,
  children,
}: {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  children: React.ReactNode;
}) {
  const {
    state,
    locale,
    todayKey,
    toasts,
    dismissToast,
    sendDuoNudge,
    shieldActive,
    streakStatus,
    replayStreakImpact,
    setRequestedProgressTab,
  } = useMob();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rightHudOpen, setRightHudOpen] = useState(true);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.title = `${getNavLabel(activeNav, locale)} | MOB`;
    }
  }, [activeNav, locale]);

  const isNearHundred = state.mobCharge >= 95;
  const attributeMeta = getAttributeMeta(locale);

  const handleOpenMobHud = () => {
    soundEngine.playTap();
    setRequestedProgressTab("hud");
    onSelectNav("progress");
  };

  const todayHabitsCount = state.habits.length;
  const todayHabitLogsCount = state.habitLogs.filter((l) => l.date === todayKey).length;
  const todayTasks = state.tasks.filter((t) => t.scheduledDate === todayKey);
  const todayTasksDone = todayTasks.filter((t) => t.completed).length;
  const totalTodayItems = todayHabitsCount + todayTasks.length;
  const myTodayPct =
    totalTodayItems === 0
      ? 0
      : Math.round(((todayHabitLogsCount + todayTasksDone) / totalTodayItems) * 100);
  const todayNutrition = summarizeDailyNutrition(state.nutritionLogs, todayKey);
  const todayNutritionMedal = state.nutritionMedalByDate[todayKey];

  const displayName = state.userName || tr(locale, "Jugador", "Player");

  return (
    <div className="min-h-dvh w-full max-w-full flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-5 sticky top-0 h-dvh">
        <div>
          <div className="flex items-center justify-between gap-2 px-2 mb-7">
            <button
              type="button"
              onClick={handleOpenMobHud}
              aria-label={tr(
                locale,
                `MOB ${state.mobCharge}% — Ver medidor en Progreso`,
                `MOB ${state.mobCharge}% — View meter in Progress`
              )}
              className="flex items-center gap-2.5 text-left rounded-xl p-1 -ml-1 hover:bg-[var(--bg-muted)]/70 transition-colors cursor-pointer min-w-0"
            >
              <div className="w-8 h-8 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] flex items-center justify-center font-bold text-sm shrink-0">
                M
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-bold text-base tracking-tight leading-none tabular-nums inline-flex items-baseline gap-1 ${
                      isNearHundred
                        ? "mob-charge-near-100 px-1.5 py-0.5 rounded-md border"
                        : ""
                    }`}
                    style={{ fontFamily: "var(--font-display), sans-serif" }}
                  >
                    <span className="text-[var(--text-primary)]">MOB</span>
                    <span className="text-[var(--accent-action)]">
                      {state.mobCharge}%
                    </span>
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-1.5 h-1 w-28 rounded-full bg-[var(--bg-muted)] overflow-hidden"
                >
                  <div
                    className="h-full w-full rounded-full bg-[var(--accent-action)] origin-left transition-transform duration-300"
                    style={{
                      transform: `scaleX(${Math.max(0.03, state.mobCharge / 100)})`,
                    }}
                  />
                </div>
                <span className="text-[11px] text-[var(--text-tertiary)] block mt-1 truncate">
                  {tr(locale, `Hola, ${displayName}`, `Hi, ${displayName}`)}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={tr(locale, "Abrir ajustes", "Open settings")}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0"
            >
              <Settings2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav
            aria-label={tr(locale, "Secciones principales", "Primary")}
            className="space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              const label = getNavLabel(item.id, locale);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    soundEngine.playTap();
                    onSelectNav(item.id);
                  }}
                  className={`w-full relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "text-[var(--text-primary)] bg-[var(--bg-muted)] font-semibold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-indicator"
                      className="w-1 h-5 rounded-full bg-[var(--accent-action)] absolute left-1"
                      transition={{ type: "spring", stiffness: 450, damping: 34 }}
                    />
                  )}
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? "text-[var(--accent-action)]" : ""
                    }`}
                  />
                  <span>{label}</span>
                  {item.id === "nutrition" &&
                    (todayNutritionMedal || todayNutrition.proteinG > 0) && (
                      <span
                        className="ml-auto text-[11px] tabular-nums px-1.5 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] font-semibold"
                        style={
                          todayNutritionMedal
                            ? {
                                color:
                                  todayNutritionMedal === "gold"
                                    ? "var(--medal-gold)"
                                    : todayNutritionMedal === "silver"
                                    ? "var(--medal-silver)"
                                    : "var(--medal-bronze)",
                              }
                            : undefined
                        }
                      >
                        {Math.round(todayNutrition.proteinG)}g
                      </span>
                    )}
                  {item.id === "bonds" && state.duo.connected && (
                    <span className="ml-auto text-[11px] tabular-nums px-1.5 py-0.5 rounded-md bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] font-semibold">
                      {state.duo.partnerTodayPct}%
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Compact Consistency Momentum Pill at Sidebar Bottom */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <div className="flex items-center justify-between text-xs gap-1.5">
            <span className="font-medium text-[var(--text-secondary)] tabular-nums">
              {tr(locale, "Inercia estable", "Steady momentum")} ·{" "}
              <strong className="font-bold text-[var(--accent-sage)]">
                {state.momentum}%
              </strong>
            </span>
            {streakStatus.currentStreakDays > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (streakStatus.preservedToday) {
                    replayStreakImpact();
                  } else {
                    soundEngine.playTap();
                    onSelectNav("today");
                  }
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                  streakStatus.atRiskToday
                    ? "bg-[var(--accent-action-soft)] text-[var(--accent-action)]"
                    : "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]"
                }`}
                title={tr(
                  locale,
                  "Racha diaria activa",
                  "Active daily streak"
                )}
              >
                <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{streakStatus.currentStreakDays}d</span>
              </button>
            )}
          </div>
          <div className="mt-2 h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[var(--accent-sage)]"
              initial={false}
              animate={{ width: `${state.momentum}%` }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            />
          </div>
          {shieldActive && (
            <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] text-[10px] font-semibold">
              <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {tr(locale, "Protegida 24h por Zona 100%", "24h Shield from 100% Zone")}
              </span>
            </div>
          )}
          <p className="text-[11px] text-[var(--text-tertiary)] mt-1.5">
            {tr(
              locale,
              "No cae a cero: cada Bronce suma impulso.",
              "Never drops to zero: every Bronze builds momentum."
            )}
          </p>
        </div>
      </aside>

      {/* Mobile Compact Header (<10% dvh, single row per modern-web-guidance) */}
      <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between px-4 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <button
          type="button"
          onClick={handleOpenMobHud}
          aria-label={tr(
            locale,
            `MOB ${state.mobCharge}% — Ir a Progreso`,
            `MOB ${state.mobCharge}% — Go to Progress`
          )}
          className="flex items-center gap-2 text-left rounded-xl py-1 pr-1.5 cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-[var(--text-primary)] text-[var(--bg-canvas)] flex items-center justify-center font-bold text-xs shrink-0">
            M
          </div>
          <div>
            <span
              className={`font-bold text-base tracking-tight leading-none tabular-nums inline-flex items-baseline gap-1 ${
                isNearHundred
                  ? "mob-charge-near-100 px-1.5 py-0.5 rounded-md border text-sm"
                  : ""
              }`}
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              <span className="text-[var(--text-primary)]">MOB</span>
              <span className="text-[var(--accent-action)]">
                {state.mobCharge}%
              </span>
            </span>
            <div
              aria-hidden="true"
              className="mt-1 h-1 w-20 rounded-full bg-[var(--bg-muted)] overflow-hidden"
            >
              <div
                className="h-full w-full rounded-full bg-[var(--accent-action)] origin-left transition-transform duration-300"
                style={{
                  transform: `scaleX(${Math.max(0.03, state.mobCharge / 100)})`,
                }}
              />
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5">
          {streakStatus.currentStreakDays > 0 && (
            <button
              type="button"
              onClick={() => {
                if (streakStatus.preservedToday) {
                  replayStreakImpact();
                } else {
                  soundEngine.playTap();
                  onSelectNav("today");
                }
              }}
              aria-label={tr(
                locale,
                `Racha de ${streakStatus.currentStreakDays} días`,
                `${streakStatus.currentStreakDays}-day streak`
              )}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold tabular-nums cursor-pointer ${
                streakStatus.atRiskToday
                  ? "bg-[var(--accent-action-soft)] text-[var(--accent-action)] border-[var(--accent-action)]/30"
                  : "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] border-[var(--accent-sage)]/25"
              }`}
            >
              <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{streakStatus.currentStreakDays}d</span>
            </button>
          )}

          {shieldActive && (
            <button
              type="button"
              onClick={handleOpenMobHud}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/25 text-[11px] font-semibold cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="hidden xs:inline">{tr(locale, "Escudo", "Shield")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={tr(locale, "Ajustes", "Settings")}
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-card)] cursor-pointer"
          >
            <Settings2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content Area + Desktop Collapsible Right HUD Panel */}
      <div className="flex-1 flex min-w-0 w-full max-w-full">
        <main className="flex-1 min-w-0 w-full max-w-3xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-28 lg:py-7">
          <div className="hidden lg:flex justify-end mb-2">
            <button
              type="button"
              onClick={() => setRightHudOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2.5 py-1 rounded-lg hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
            >
              {rightHudOpen ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />{" "}
                  {tr(locale, "Ocultar panel lateral", "Hide side panel")}
                </>
              ) : (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />{" "}
                  {tr(locale, "Mostrar HUD y Dúo", "Show HUD & Duo")}
                </>
              )}
            </button>
          </div>
          {children}
        </main>

        {/* Collapsible Right Live HUD on PC (2-Panel Desktop Experience) */}
        {rightHudOpen && (
          <aside className="hidden xl:flex xl:w-80 xl:shrink-0 xl:flex-col gap-4 border-l border-[var(--border-subtle)] bg-[var(--bg-card)]/65 p-5 sticky top-0 h-dvh overflow-y-auto">
            {/* Today Completion Ring/Bar */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {tr(locale, "Pulso de Hoy", "Today's Pulse")}
                </span>
                <span className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  {myTodayPct}%
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-[var(--accent-action)]"
                  animate={{ width: `${myTodayPct}%` }}
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                />
              </div>
              <div className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
                {tr(
                  locale,
                  `${todayHabitLogsCount}/${todayHabitsCount} hábitos · ${todayTasksDone}/${todayTasks.length} tareas`,
                  `${todayHabitLogsCount}/${todayHabitsCount} habits · ${todayTasksDone}/${todayTasks.length} tasks`
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-[var(--text-secondary)] font-medium">
                    {tr(locale, "Inercia estable", "Steady momentum")} ·{" "}
                    <strong className="font-bold text-[var(--accent-sage)]">
                      {state.momentum}%
                    </strong>
                  </span>
                </div>
                {shieldActive && (
                  <div className="inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-md bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] text-[11px] font-semibold">
                    <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      {tr(
                        locale,
                        "Protegida 24h por Zona 100%",
                        "24h Shield from 100% Zone"
                      )}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Live Duo Sync Card */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent-sage)] shrink-0" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] truncate">
                    {tr(locale, "Dúo", "Duo")} · {state.duo.partnerName}
                  </span>
                </div>
                <span className="text-xs font-bold tabular-nums text-[var(--accent-sage)] shrink-0">
                  {tr(
                    locale,
                    `${state.duo.duoSynergyDays}d sincronía`,
                    `${state.duo.duoSynergyDays}d sync`
                  )}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="rounded-xl bg-[var(--bg-canvas)] p-2.5 border border-[var(--border-subtle)] min-w-0">
                  <div className="text-[var(--text-tertiary)] truncate">
                    {tr(locale, "Vos hoy", "You today")}
                  </div>
                  <div className="text-base font-bold mt-0.5">{myTodayPct}%</div>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] p-2.5 border border-[var(--border-subtle)] min-w-0">
                  <div className="text-[var(--text-tertiary)] truncate">
                    {state.duo.partnerName}
                  </div>
                  <div className="text-base font-bold mt-0.5">
                    {state.duo.partnerTodayPct}%
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  sendDuoNudge(
                    tr(
                      locale,
                      "¡Te mando impulso para cerrar el día!",
                      "Sending you momentum to close out the day!"
                    )
                  )
                }
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-action)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Send
                  className="w-3.5 h-3.5 text-[var(--accent-action)]"
                  aria-hidden="true"
                />
                {tr(locale, "Enviar toque rápido", "Send quick nudge")}
              </button>
            </section>

            {/* Mini Live Attributes HUD */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] block mb-3">
                {tr(locale, "Atributos Vivos", "Live Attributes")}
              </span>
              <div className="space-y-2.5">
                {(Object.keys(attributeMeta) as AttributeKey[]).map((key) => {
                  const xp = state.attributeXp[key];
                  const level = Math.floor(xp / 100) + 1;
                  const pct = xp % 100;
                  return (
                    <div key={key}>
                      <div className="flex justify-between text-xs mb-1 tabular-nums">
                        <span className="font-medium text-[var(--text-primary)]">
                          {attributeMeta[key].label}
                        </span>
                        <span className="text-[var(--text-secondary)]">
                          {tr(locale, "Nv.", "Lv.")}
                          {level} · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-muted)] overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: attributeMeta[key].colorVar }}
                          animate={{ width: `${pct}%` }}
                          transition={{ type: "spring", stiffness: 300, damping: 28 }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </aside>
        )}
      </div>

      {/* Mobile Bottom Tab Bar (<11% dvh, thumb-reachable, 5 compact columns, safe-area aware) */}
      <nav
        aria-label={tr(locale, "Secciones móviles", "Mobile tabs")}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-20 w-full max-w-full border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/96 backdrop-blur-md px-1 sm:px-2 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))]"
      >
        <div className="grid grid-cols-5 gap-0.5 sm:gap-1 w-full max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            const fullLabel = getNavLabel(item.id, locale);
            const mobileShortLabel = getNavShortLabel(item.id, locale);
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  soundEngine.playTap();
                  onSelectNav(item.id);
                }}
                className={`min-w-0 w-full min-h-11 relative flex flex-col items-center justify-center px-0.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "text-[var(--accent-action)] font-semibold"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    className="absolute inset-x-2 top-0.5 h-0.5 rounded-full bg-[var(--accent-action)]"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  />
                )}
                <Icon className="w-4 h-4 mb-0.5 shrink-0" aria-hidden="true" />
                <span className="sr-only">{fullLabel}</span>
                <span
                  aria-hidden="true"
                  className="select-none block w-full truncate text-center leading-tight sm:hidden"
                >
                  {mobileShortLabel}
                </span>
                <span
                  aria-hidden="true"
                  className="select-none hidden sm:block w-full truncate text-center leading-tight"
                >
                  {fullLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-blocking Tactile Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto lg:right-6 z-40 flex flex-col gap-2 sm:max-w-xs sm:w-full pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-4 py-3 shadow-lg flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        t.tone === "gold"
                          ? "var(--medal-gold)"
                          : t.tone === "action"
                          ? "var(--accent-action)"
                          : "var(--accent-sage)",
                    }}
                  />
                  <span className="break-words">{t.title}</span>
                </div>
                {t.subtitle && (
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug break-words">
                    {t.subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label={tr(locale, "Cerrar notificación", "Dismiss notification")}
                className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <MobKineticOverlays />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
