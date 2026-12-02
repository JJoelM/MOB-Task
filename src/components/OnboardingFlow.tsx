"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, Check, Copy, Users } from "lucide-react";
import { AppLocale } from "@/types/mob";
import { useMob } from "@/context/MobContext";
import {
  getAttributeMeta,
  getStarterHabitTemplates,
  tr,
} from "@/lib/i18n";
import { HabitIcon } from "@/components/ui/HabitIcon";
import { soundEngine } from "@/lib/sound";

const DEFAULT_FIRST_MISSION_ES = "Avanzar 20 min en lo que vengo postergando";
const DEFAULT_FIRST_MISSION_EN =
  "Make 20 min of progress on what I've been putting off";

export function OnboardingFlow() {
  const { state, locale, setLocale, completeOnboarding } = useMob();
  const [step, setStep] = useState<1 | 2>(1);
  const [userName, setUserName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([
    "tpl-walk",
    "tpl-deepwork",
    "tpl-duo-walk",
  ]);
  const [partnerName, setPartnerName] = useState("Lucía");
  const [firstMission, setFirstMission] = useState(() =>
    locale === "en" ? DEFAULT_FIRST_MISSION_EN : DEFAULT_FIRST_MISSION_ES
  );
  const [copied, setCopied] = useState(false);

  const starterTemplates = getStarterHabitTemplates(locale);
  const attributeMeta = getAttributeMeta(locale);

  const handleSwitchLocale = (nextLocale: AppLocale) => {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    setFirstMission((prev) => {
      if (nextLocale === "en" && prev === DEFAULT_FIRST_MISSION_ES) {
        return DEFAULT_FIRST_MISSION_EN;
      }
      if (nextLocale === "es" && prev === DEFAULT_FIRST_MISSION_EN) {
        return DEFAULT_FIRST_MISSION_ES;
      }
      return prev;
    });
  };

  const toggleTemplate = (id: string) => {
    soundEngine.playTap();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyCode = async () => {
    soundEngine.playTap();
    try {
      await navigator.clipboard.writeText(state.duo.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback ignored
    }
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    completeOnboarding({
      userName,
      selectedTemplateIds: selectedIds,
      partnerName,
      customFirstMission: firstMission,
    });
  };

  const bronzeShort = tr(locale, "B", "B");
  const silverShort = tr(locale, "P", "S");
  const goldShort = tr(locale, "O", "G");

  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-8 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-xl min-w-0">
        {/* Brand Top Header + Instant Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] flex items-center justify-center font-bold tracking-tight shrink-0">
              M
            </div>
            <div className="min-w-0">
              <span
                className="text-lg font-bold tracking-tight block leading-none"
                style={{ fontFamily: "var(--font-display), sans-serif" }}
              >
                MOB
              </span>
              <span className="text-xs text-[var(--text-secondary)] block truncate">
                {tr(locale, "Menos ruido. Más impulso.", "Less noise. More momentum.")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <div
              role="group"
              aria-label={tr(locale, "Selector de idioma", "Language switcher")}
              className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-xs font-semibold"
            >
              <button
                type="button"
                lang="es"
                aria-pressed={locale === "es"}
                onClick={() => handleSwitchLocale("es")}
                className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  locale === "es"
                    ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Español
              </button>
              <button
                type="button"
                lang="en"
                aria-pressed={locale === "en"}
                onClick={() => handleSwitchLocale("en")}
                className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  locale === "en"
                    ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                English
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
              <span
                className={`w-5 sm:w-6 h-1.5 rounded-full transition-colors ${
                  step >= 1 ? "bg-[var(--accent-action)]" : "bg-[var(--border-subtle)]"
                }`}
              />
              <span
                className={`w-5 sm:w-6 h-1.5 rounded-full transition-colors ${
                  step >= 2 ? "bg-[var(--accent-action)]" : "bg-[var(--border-subtle)]"
                }`}
              />
              <span className="ml-0.5">{step}/2</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-8 shadow-sm">
          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2 }}
              >
                <h1
                  className="text-2xl font-bold tracking-tight text-[var(--text-primary)]"
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  {tr(locale, "Elegí tu base diaria", "Choose your daily base")}
                </h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  {tr(
                    locale,
                    "Cada hábito ya viene calibrado en ",
                    "Every habit comes pre-calibrated in "
                  )}
                  <strong className="text-[var(--text-primary)] font-medium">
                    {tr(locale, "Bronce · Plata · Oro", "Bronze · Silver · Gold")}
                  </strong>
                  {tr(
                    locale,
                    ". En días pesados, el Bronce sostiene tu inercia.",
                    ". On heavy days, Bronze protects your momentum."
                  )}
                </p>

                <div className="mt-5">
                  <label
                    htmlFor="mob-username"
                    className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
                  >
                    {tr(locale, "¿Cómo te llamamos?", "What should we call you?")}
                  </label>
                  <input
                    id="mob-username"
                    name="userName"
                    type="text"
                    autoComplete="name"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder={tr(locale, "Ej. Alex", "e.g. Alex")}
                    className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
                  />
                </div>

                <div className="mt-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      {tr(
                        locale,
                        `Hábitos sugeridos (${selectedIds.length} elegidos)`,
                        `Suggested habits (${selectedIds.length} chosen)`
                      )}
                    </span>
                    <span className="text-xs text-[var(--text-tertiary)]">
                      {tr(locale, "100% editables después", "100% editable anytime")}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {starterTemplates.map((tpl) => {
                      const active = selectedIds.includes(tpl.id);
                      const attrMeta = attributeMeta[tpl.primaryAttribute];
                      return (
                        <motion.button
                          key={tpl.id}
                          type="button"
                          aria-pressed={active}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => toggleTemplate(tpl.id)}
                          className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer min-w-0 ${
                            active
                              ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/55"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                  active
                                    ? "bg-[var(--accent-action)] text-white"
                                    : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                                }`}
                              >
                                <HabitIcon name={tpl.icon} className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[var(--text-primary)] leading-snug break-words">
                                  {tpl.title}
                                </div>
                                <div className="text-[11px] text-[var(--text-secondary)]">
                                  +{attrMeta.label}
                                  {tpl.isSharedDuo
                                    ? tr(locale, " · Dúo", " · Duo")
                                    : ""}
                                </div>
                              </div>
                            </div>

                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                                active
                                  ? "bg-[var(--accent-action)] border-[var(--accent-action)] text-white"
                                  : "border-[var(--border-strong)]"
                              }`}
                            >
                              {active && <Check className="w-3 h-3" aria-hidden="true" />}
                            </span>
                          </div>

                          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] tabular-nums text-[var(--text-secondary)]">
                            <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                              {bronzeShort} {tpl.tiers.bronze.minutes}m
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                              {silverShort} {tpl.tiers.silver.minutes}m
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                              {goldShort} {tpl.tiers.gold.minutes}m
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      soundEngine.playTap();
                      setStep(2);
                    }}
                    className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-action)] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    {tr(locale, "Siguiente", "Next")}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="step-2"
                onSubmit={handleFinish}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2 }}
              >
                <h1
                  className="text-2xl font-bold tracking-tight text-[var(--text-primary)]"
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  {tr(locale, "Tu Misión #1 y tu Dúo", "Your #1 Mission & Duo")}
                </h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  {tr(
                    locale,
                    "Definí una prioridad concreta para hoy y dejá listo tu enlace 1-a-1 con tu pareja o mejor amigo.",
                    "Set one concrete priority for today and prepare your 1-on-1 link with your partner or best friend."
                  )}
                </p>

                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="mob-first-mission"
                      className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
                    >
                      {tr(locale, "Misión Principal de hoy", "Today's Main Mission")}
                    </label>
                    <input
                      id="mob-first-mission"
                      name="firstMission"
                      type="text"
                      value={firstMission}
                      onChange={(e) => setFirstMission(e.target.value)}
                      className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-base sm:text-sm text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <Users
                        className="w-4 h-4 text-[var(--accent-action)]"
                        aria-hidden="true"
                      />
                      {tr(locale, "Vínculo Dúo (1-a-1)", "Duo Link (1-on-1)")}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {tr(
                        locale,
                        "Sincronizá metas diarias, toques rápidos y rescate SOS de 15 minutos.",
                        "Sync daily goals, quick nudges, and 15-minute SOS co-op blocks."
                      )}
                    </p>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label
                          htmlFor="mob-partner"
                          className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                        >
                          {tr(
                            locale,
                            "Nombre de tu pareja / compañero",
                            "Partner / friend's name"
                          )}
                        </label>
                        <input
                          id="mob-partner"
                          name="partnerName"
                          type="text"
                          value={partnerName}
                          onChange={(e) => setPartnerName(e.target.value)}
                          placeholder={tr(locale, "Ej. Lucía", "e.g. Lucia")}
                          className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-base sm:text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="min-w-0">
                        <span className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                          {tr(locale, "Tu código de enlace Dúo", "Your Duo invite code")}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm font-semibold tabular-nums text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          <span className="truncate">{state.duo.inviteCode}</span>
                          <span className="text-xs font-medium text-[var(--accent-action)] flex items-center gap-1 shrink-0">
                            {copied ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />{" "}
                                {tr(locale, "Copiado", "Copied")}
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />{" "}
                                {tr(locale, "Copiar", "Copy")}
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-11 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-2 cursor-pointer"
                  >
                    {tr(locale, "Atrás", "Back")}
                  </button>

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-action)] text-white px-6 py-2.5 text-sm font-semibold cursor-pointer hover:opacity-95"
                  >
                    {tr(locale, "Entrar a MOB", "Enter MOB")}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
