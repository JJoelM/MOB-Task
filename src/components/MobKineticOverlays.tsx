"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BookMarked,
  Flame,
  Radio,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useMob } from "@/context/MobContext";
import { getAttributeMeta, getMobEmotionMeta, tr } from "@/lib/i18n";

let activeOverlayInstance: symbol | null = null;

const CLIMB_STEPS: Array<{ pct: number; delayMs: number }> = [
  { pct: 96, delayMs: 0 },
  { pct: 97, delayMs: 190 },
  { pct: 98, delayMs: 380 },
  { pct: 99, delayMs: 580 },
  { pct: 100, delayMs: 820 },
];

export function MobKineticOverlays() {
  const {
    locale,
    missionStamp,
    dismissMissionStamp,
    activeHundredMoment,
    acknowledgeHundredMoment,
    activeStreakImpact,
    dismissStreakImpact,
  } = useMob();
  const shouldReduceMotion = useReducedMotion();

  const instanceRef = useRef<symbol | null>(null);
  if (!instanceRef.current) {
    instanceRef.current = Symbol("MobKineticOverlays");
  }
  const [isPrimaryInstance, setIsPrimaryInstance] = useState(true);

  const [displayPct, setDisplayPct] = useState<number>(100);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [impactStage, setImpactStage] = useState<
    "frame1" | "frame2" | "settled"
  >("settled");
  const continueBtnRef = useRef<HTMLButtonElement>(null);
  const streakContinueBtnRef = useRef<HTMLButtonElement>(null);
  const dialogTitleId = useId();
  const streakDialogTitleId = useId();

  useEffect(() => {
    const sym = instanceRef.current!;
    if (activeOverlayInstance === null || activeOverlayInstance === sym) {
      activeOverlayInstance = sym;
      setIsPrimaryInstance(true);
      return () => {
        if (activeOverlayInstance === sym) {
          activeOverlayInstance = null;
        }
      };
    }
    setIsPrimaryInstance(false);
    return undefined;
  }, []);

  // Drive the 96% -> 97% -> 98% -> 99% -> 100% climb (~820ms) when a 100% moment opens
  useEffect(() => {
    if (!activeHundredMoment) {
      return undefined;
    }

    if (shouldReduceMotion) {
      setDisplayPct(100);
      setRevealed(true);
      return undefined;
    }

    setDisplayPct(96);
    setRevealed(false);

    const timers: Array<ReturnType<typeof setTimeout>> = [];
    for (const step of CLIMB_STEPS) {
      if (step.delayMs === 0) continue;
      const t = setTimeout(() => {
        setDisplayPct(step.pct);
        if (step.pct === 100) {
          setRevealed(true);
        }
      }, step.delayMs);
      timers.push(t);
    }

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [activeHundredMoment, shouldReduceMotion]);

  // Focus primary CTA once 100% state reveals & support Escape dismissal
  useEffect(() => {
    if (!activeHundredMoment) return undefined;

    if (revealed) {
      const focusTimer = setTimeout(() => {
        continueBtnRef.current?.focus();
      }, 40);
      return () => clearTimeout(focusTimer);
    }
    return undefined;
  }, [activeHundredMoment, revealed]);

  useEffect(() => {
    if (!activeHundredMoment) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        acknowledgeHundredMoment();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeHundredMoment, acknowledgeHundredMoment]);

  // Drive WCAG-safe 2-frame Impact Sequence (<= 2 flashes total, 0 flashes under prefers-reduced-motion)
  useEffect(() => {
    if (!activeStreakImpact) return undefined;

    if (shouldReduceMotion) {
      setImpactStage("settled");
      return undefined;
    }

    setImpactStage("frame1");
    const t1 = setTimeout(() => setImpactStage("frame2"), 70);
    const t2 = setTimeout(() => setImpactStage("settled"), 145);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [activeStreakImpact, shouldReduceMotion]);

  useEffect(() => {
    if (!activeStreakImpact || impactStage !== "settled") return undefined;
    const focusTimer = setTimeout(() => {
      streakContinueBtnRef.current?.focus();
    }, 50);
    return () => clearTimeout(focusTimer);
  }, [activeStreakImpact, impactStage]);

  useEffect(() => {
    if (!activeStreakImpact || activeHundredMoment) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismissStreakImpact();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeStreakImpact, activeHundredMoment, dismissStreakImpact]);

  if (!isPrimaryInstance) return null;

  const attributeMeta = getAttributeMeta(locale);
  const stampAttrMeta = missionStamp?.attribute
    ? attributeMeta[missionStamp.attribute]
    : null;
  const emotionMeta = activeHundredMoment
    ? getMobEmotionMeta(locale)[activeHundredMoment.emotion]
    : null;
  const hundredTitle = emotionMeta?.title ?? activeHundredMoment?.title ?? "";
  const hundredSubtitle =
    emotionMeta?.subtitle ?? activeHundredMoment?.subtitle ?? "";

  return (
    <>
      {/* A) Non-blocking Tactile Stamp (Mission / PR / Duo Op) */}
      <AnimatePresence>
        {missionStamp && !activeHundredMoment && (
          <div
            key={missionStamp.id}
            role="status"
            aria-live="polite"
            className="fixed top-16 lg:top-6 left-1/2 -translate-x-1/2 z-40 pointer-events-auto w-[min(92dvw,27rem)]"
          >
            <motion.button
              type="button"
              onClick={dismissMissionStamp}
              aria-label={tr(
                locale,
                "Cerrar sello de avance",
                "Dismiss progress stamp"
              )}
              initial={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -14, scale: 0.96 }
              }
              animate={
                shouldReduceMotion
                  ? { opacity: 1 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -10, scale: 0.97 }
              }
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full text-left rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)]/96 backdrop-blur-md px-4 py-3.5 shadow-xl cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[var(--accent-action)] shrink-0"
                  />
                  <span
                    className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-action)] truncate"
                    style={{ fontFamily: "var(--font-display), sans-serif" }}
                  >
                    {missionStamp.headline}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {stampAttrMeta && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-muted)] text-[11px] font-semibold text-[var(--text-secondary)]">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: stampAttrMeta.colorVar }}
                      />
                      +{stampAttrMeta.label}
                    </span>
                  )}
                  <X
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)] transition-colors"
                  />
                </div>
              </div>

              <div className="mt-1.5 flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {missionStamp.itemTitle}
                </p>

                <span
                  className="shrink-0 text-xs font-bold tabular-nums text-[var(--accent-action)] px-2 py-0.5 rounded-lg bg-[var(--accent-action-soft)]"
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  MOB {missionStamp.fromCharge}% → {missionStamp.toCharge}%
                </span>
              </div>

              {/* Tactile Micro-Charge Jump Rail (compositor scaleX) */}
              <div
                aria-hidden="true"
                className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden"
              >
                <motion.div
                  className="h-full w-full rounded-full bg-[var(--accent-action)] origin-left"
                  initial={{
                    scaleX: shouldReduceMotion
                      ? Math.max(0.02, missionStamp.toCharge / 100)
                      : Math.max(0.02, missionStamp.fromCharge / 100),
                  }}
                  animate={{
                    scaleX: Math.max(0.02, missionStamp.toCharge / 100),
                  }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.45,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </div>
            </motion.button>
          </div>
        )}
      </AnimatePresence>

      {/* B) Iconic Full-Screen 96% -> 97% -> 98% -> 99% -> 100% Detonation */}
      <AnimatePresence>
        {activeHundredMoment && (
          <motion.div
            key={activeHundredMoment.id}
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed inset-0 z-50 bg-[var(--bg-canvas)]/98 backdrop-blur-md text-[var(--text-primary)] overflow-y-auto flex items-center justify-center p-5 sm:p-8"
          >
            <div className="max-w-lg w-full mx-auto my-auto py-4 text-center">
              {/* Calm Industrial Eyebrow */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                <Sparkles
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-[var(--accent-action)]"
                />
                <span>
                  {revealed
                    ? tr(locale, "Descarga Completa", "Full Release")
                    : tr(locale, "Acumulación Límite", "Peak Accumulation")}
                </span>
              </div>

              {/* Giant Kinetic Counter (compositor-only opacity + transform, zero strobe) */}
              <div className="mt-5">
                <motion.div
                  key={shouldReduceMotion ? 100 : displayPct}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : { opacity: 0.55, scale: 0.94, y: 6 }
                  }
                  animate={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          scale: displayPct === 100 ? 1.03 : 1,
                          y: 0,
                        }
                  }
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className={`text-7xl sm:text-8xl font-bold tracking-tighter tabular-nums leading-none ${
                    displayPct === 100
                      ? "text-[var(--accent-action)]"
                      : "text-[var(--text-primary)]"
                  }`}
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  {displayPct}%
                </motion.div>

                {/* Compositor-only Charge Bar */}
                <div
                  aria-hidden="true"
                  className="mt-5 h-2 max-w-xs mx-auto rounded-full bg-[var(--bg-muted)] overflow-hidden"
                >
                  <motion.div
                    className="h-full w-full rounded-full bg-[var(--accent-action)] origin-left"
                    animate={{ scaleX: displayPct / 100 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.16,
                      ease: "easeOut",
                    }}
                  />
                </div>
              </div>

              {/* Final 100% Revealed Details */}
              <AnimatePresence>
                {revealed && (
                  <motion.div
                    key="hundred-details"
                    initial={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: 12 }
                    }
                    animate={
                      shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
                    }
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-6"
                  >
                    <h1
                      id={dialogTitleId}
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]"
                      style={{ fontFamily: "var(--font-display), sans-serif" }}
                    >
                      {hundredTitle.toUpperCase()}
                    </h1>

                    <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
                      {hundredSubtitle}
                    </p>

                    <div className="mt-3 inline-block rounded-xl bg-[var(--bg-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                      {tr(
                        locale,
                        "Detonado al completar:",
                        "Triggered by completing:"
                      )}{" "}
                      <span className="font-semibold text-[var(--text-primary)]">
                        {activeHundredMoment.triggerAction}
                      </span>
                    </div>

                    {/* 3 Clean Tactile Impact Badges */}
                    <div className="mt-6 space-y-2.5 text-left">
                      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3">
                        <div className="w-8 h-8 rounded-xl bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                          {tr(
                            locale,
                            "Escudo de Inercia 24h activado",
                            "24h Momentum Shield activated"
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3">
                        <div className="w-8 h-8 rounded-xl bg-[var(--accent-action-soft)] text-[var(--accent-action)] flex items-center justify-center shrink-0">
                          <Radio className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                          {tr(
                            locale,
                            "Onda de impulso enviada a tu Dúo y Crew",
                            "Momentum wave sent to your Duo & Crew"
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3">
                        <div className="w-8 h-8 rounded-xl bg-[var(--accent-focus-soft)] text-[var(--accent-focus)] flex items-center justify-center shrink-0">
                          <BookMarked className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                          {tr(
                            locale,
                            "Registrado en tu Bitácora de Momentos 100%",
                            "Logged in your 100% Moments Logbook"
                          )}
                        </span>
                      </div>
                    </div>

                    <button
                      ref={continueBtnRef}
                      type="button"
                      onClick={acknowledgeHundredMoment}
                      className="min-h-11 mt-7 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-action)] text-white px-6 py-3.5 text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      <span>
                        {tr(
                          locale,
                          "Continuar desde 0% con nuevo impulso",
                          "Continue from 0% with fresh momentum"
                        )}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* C) Streak Preserved Impact Frames Overlay (WCAG 2.3.1 safe: max 2 crisp impact frames, 0 under reduced motion) */}
      <AnimatePresence>
        {activeStreakImpact && !activeHundredMoment && (
          <motion.div
            key={activeStreakImpact.id}
            role="dialog"
            aria-modal="true"
            aria-labelledby={streakDialogTitleId}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className={`fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-5 sm:p-8 ${
              impactStage === "frame1"
                ? "bg-[#1B1917] text-[#F7F5F0]"
                : impactStage === "frame2"
                  ? "bg-[#C85A32] text-[#F7F5F0]"
                  : "bg-[var(--bg-canvas)]/96 backdrop-blur-md text-[var(--text-primary)]"
            }`}
          >
            {/* Impact Frame 1: Matte Ink Inversion + Radial Anime Speedlines */}
            {impactStage === "frame1" && (
              <div
                aria-hidden="true"
                className="relative w-full h-full flex items-center justify-center overflow-hidden"
              >
                <svg
                  viewBox="0 0 800 800"
                  className="absolute inset-0 w-full h-full object-cover opacity-85"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <g stroke="#F7F5F0" strokeWidth="3.5" strokeLinecap="round">
                    <line x1="400" y1="400" x2="400" y2="10" />
                    <line x1="400" y1="400" x2="620" y2="40" />
                    <line x1="400" y1="400" x2="770" y2="190" />
                    <line x1="400" y1="400" x2="790" y2="400" />
                    <line x1="400" y1="400" x2="760" y2="610" />
                    <line x1="400" y1="400" x2="610" y2="770" />
                    <line x1="400" y1="400" x2="400" y2="790" />
                    <line x1="400" y1="400" x2="190" y2="770" />
                    <line x1="400" y1="400" x2="40" y2="610" />
                    <line x1="400" y1="400" x2="10" y2="400" />
                    <line x1="400" y1="400" x2="40" y2="190" />
                    <line x1="400" y1="400" x2="190" y2="40" />
                  </g>
                  <circle cx="400" cy="400" r="150" fill="#1B1917" />
                </svg>
                <div
                  className="relative z-10 text-8xl sm:text-9xl font-black tracking-tighter tabular-nums scale-110"
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  {activeStreakImpact.newDays}
                </div>
              </div>
            )}

            {/* Impact Frame 2: Warm Terracotta Kinetic Slash */}
            {impactStage === "frame2" && (
              <div
                aria-hidden="true"
                className="relative w-full h-full flex items-center justify-center overflow-hidden"
              >
                <svg
                  viewBox="0 0 800 800"
                  className="absolute inset-0 w-full h-full object-cover"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <polygon
                    points="0,560 800,190 800,320 0,690"
                    fill="#1B1917"
                    opacity="0.92"
                  />
                  <polygon
                    points="0,610 800,240 800,268 0,638"
                    fill="#F7F5F0"
                  />
                </svg>
                <div
                  className="relative z-10 text-5xl sm:text-7xl font-black uppercase tracking-[0.14em] text-[#F7F5F0]"
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  +{activeStreakImpact.newDays}
                </div>
              </div>
            )}

            {/* Settled Tactile Celebration Card */}
            {impactStage === "settled" && (
              <motion.div
                initial={
                  shouldReduceMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 1.07, y: 8 }
                }
                animate={
                  shouldReduceMotion
                    ? { opacity: 1 }
                    : { opacity: 1, scale: 1, y: 0 }
                }
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-md w-full mx-auto my-auto rounded-3xl border-2 border-[var(--accent-action)] bg-[var(--bg-card)] p-6 sm:p-7 shadow-2xl text-center relative overflow-hidden"
              >
                {/* Subtle radial speedline watermark */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 400 200"
                  className="pointer-events-none absolute -top-6 left-0 w-full h-36 opacity-[0.07] text-[var(--accent-action)]"
                >
                  <g stroke="currentColor" strokeWidth="2">
                    <line x1="200" y1="100" x2="20" y2="10" />
                    <line x1="200" y1="100" x2="110" y2="0" />
                    <line x1="200" y1="100" x2="290" y2="0" />
                    <line x1="200" y1="100" x2="380" y2="10" />
                    <line x1="200" y1="100" x2="400" y2="95" />
                    <line x1="200" y1="100" x2="0" y2="95" />
                  </g>
                </svg>

                <div className="relative z-10">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-action-soft)] text-[var(--accent-action)] text-[11px] font-bold uppercase tracking-[0.14em]">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {tr(
                        locale,
                        "Impacto de Constancia",
                        "Consistency Impact"
                      )}
                    </span>
                  </div>

                  {/* Rolling Day Counter Stamp */}
                  <div className="mt-4 flex items-center justify-center gap-3">
                    <span className="text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-tertiary)] line-through decoration-2">
                      {activeStreakImpact.previousDays}
                    </span>
                    <ArrowRight
                      className="w-5 h-5 text-[var(--accent-action)]"
                      aria-hidden="true"
                    />
                    <span
                      className="text-6xl sm:text-7xl font-black tracking-tighter tabular-nums text-[var(--accent-action)] leading-none"
                      style={{ fontFamily: "var(--font-display), sans-serif" }}
                    >
                      {activeStreakImpact.newDays}
                    </span>
                  </div>

                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                    {tr(locale, "Días seguidos en pie", "Consecutive active days")}
                  </p>

                  <h2
                    id={streakDialogTitleId}
                    className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]"
                    style={{ fontFamily: "var(--font-display), sans-serif" }}
                  >
                    {tr(locale, "RACHA CONSERVADA", "STREAK PRESERVED")}
                  </h2>

                  <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                    {tr(
                      locale,
                      "Aseguraste el puente entre ayer y hoy. La inercia sigue de tu lado: aprovecha este impulso para cerrar tu siguiente bloque.",
                      "You bridged yesterday into today. Momentum is on your side—ride this push into your next block."
                    )}
                  </p>

                  <div className="mt-4 inline-flex max-w-full items-center gap-1.5 rounded-xl bg-[var(--bg-muted)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                    <span className="shrink-0">
                      {tr(locale, "Asegurada con:", "Secured with:")}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] truncate">
                      {activeStreakImpact.triggerAction}
                    </span>
                  </div>

                  <button
                    ref={streakContinueBtnRef}
                    type="button"
                    onClick={dismissStreakImpact}
                    className="min-h-11 mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-action)] text-white px-5 py-3 text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <span>
                      {tr(
                        locale,
                        "Seguir sumando hoy",
                        "Keep building today"
                      )}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
