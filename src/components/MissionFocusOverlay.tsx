"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, Pause, Play, Users, X } from "lucide-react";
import { useMob } from "@/context/MobContext";
import { getAttributeMeta, getMedalLabel, tr } from "@/lib/i18n";
import { soundEngine } from "@/lib/sound";

export function MissionFocusOverlay() {
  const { activeMission, state, locale, finishMissionSession, cancelMissionSession } =
    useMob();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const prevSecondsRef = useRef<number | null>(null);
  const bellPlayedRef = useRef(false);

  const totalSeconds = (activeMission?.targetMinutes ?? 5) * 60;

  useEffect(() => {
    if (!activeMission) {
      prevSecondsRef.current = null;
      bellPlayedRef.current = false;
      return;
    }
    const initialSeconds = Math.max(1, activeMission.targetMinutes * 60);
    prevSecondsRef.current = initialSeconds;
    bellPlayedRef.current = false;
    setSecondsLeft(initialSeconds);
    setPaused(false);
  }, [activeMission]);

  useEffect(() => {
    if (!activeMission || paused) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeMission, paused]);

  // Trigger completion bell strictly once when countdown transitions from 1 -> 0
  useEffect(() => {
    if (!activeMission) return;
    if (
      prevSecondsRef.current === 1 &&
      secondsLeft === 0 &&
      !bellPlayedRef.current
    ) {
      bellPlayedRef.current = true;
      soundEngine.playMissionBell();
    }
    prevSecondsRef.current = secondsLeft;
  }, [activeMission, secondsLeft]);

  if (!activeMission) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const elapsedPct = Math.min(
    100,
    Math.round(((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100)
  );
  const attrMeta = getAttributeMeta(locale)[activeMission.attribute];

  return (
    <AnimatePresence>
      <motion.div
        key="mission-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={tr(
          locale,
          `Modo Misión: ${activeMission.title}`,
          `Mission Mode: ${activeMission.title}`
        )}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-50 bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-between p-6 sm:p-10"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 max-w-2xl w-full mx-auto">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full motion-safe:animate-pulse shrink-0"
              style={{ backgroundColor: attrMeta.colorVar }}
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {tr(locale, "En Misión", "In Mission")} · +{attrMeta.label}
            </span>
            {activeMission.isCoopDuo && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--accent-action-soft)] text-[var(--accent-action)]">
                <Users className="w-3 h-3" aria-hidden="true" />{" "}
                {tr(
                  locale,
                  `Co-op con ${state.duo.partnerName}`,
                  `Co-op with ${state.duo.partnerName}`
                )}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={cancelMissionSession}
            aria-label={tr(
              locale,
              "Salir del modo misión",
              "Exit mission mode"
            )}
            className="min-h-11 min-w-11 flex items-center justify-center p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Center Focus Area */}
        <div className="max-w-xl w-full mx-auto text-center my-auto py-8">
          {activeMission.tierTarget && (
            <span className="inline-block text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-[var(--bg-muted)] text-[var(--text-secondary)] mb-4">
              {tr(locale, "Objetivo", "Target")}{" "}
              {getMedalLabel(activeMission.tierTarget, locale)}
            </span>
          )}

          <h1
            className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] leading-tight break-words"
            style={{ fontFamily: "var(--font-display), sans-serif" }}
          >
            {activeMission.title}
          </h1>

          <div
            className="mt-8 text-6xl sm:text-8xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]"
            style={{ fontFamily: "var(--font-display), sans-serif" }}
          >
            {mins}:{secs}
          </div>

          {/* Live Progress Bar */}
          <div className="mt-8 h-2.5 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[var(--accent-action)]"
              animate={{ width: `${elapsedPct}%` }}
              transition={{ duration: 0.4 }}
            />
          </div>
          <p className="mt-2.5 text-xs text-[var(--text-secondary)] tabular-nums">
            {secondsLeft === 0
              ? tr(
                  locale,
                  "¡Tiempo cumplido! Marcá la misión cuando quieras.",
                  "Time's up! Complete the mission whenever you're ready."
                )
              : tr(
                  locale,
                  `${elapsedPct}% completado · Cero multitarea`,
                  `${elapsedPct}% complete · Zero multitasking`
                )}
          </p>
        </div>

        {/* Bottom Tactile Controls + Calm External Music Footer Note */}
        <div className="max-w-xl w-full mx-auto">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="min-h-11 inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {paused ? (
                <Play className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4" aria-hidden="true" />
              )}
              {paused ? tr(locale, "Reanudar", "Resume") : tr(locale, "Pausar", "Pause")}
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={finishMissionSession}
              className="min-h-11 inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-sage)] text-white px-6 py-3 text-sm font-semibold cursor-pointer shadow-sm"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              {tr(locale, "Completar ahora", "Complete now")}
            </motion.button>
          </div>
          <p className="mt-3 text-center text-xs text-[var(--text-tertiary)]">
            {tr(
              locale,
              "Audio continuo libre · Usá tu música de Spotify o YouTube sin cortes",
              "Uninterrupted external audio · Keep Spotify or YouTube playing freely"
            )}
          </p>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
