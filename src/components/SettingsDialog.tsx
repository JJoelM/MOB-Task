"use client";

import React, { useEffect, useId, useState } from "react";
import {
  Cloud,
  Globe,
  HardDrive,
  LogOut,
  Mail,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useMob } from "@/context/MobContext";
import { tr } from "@/lib/i18n";

type ColorSchemeChoice = "system" | "light" | "dark";

export function SettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    state,
    locale,
    setLocale,
    toggleSound,
    cloudConnected,
    cloudUserEmail,
    cloudSyncStatus,
    cloudLastSyncedAt,
    sendCloudMagicLink,
    signInWithCloudGoogle,
    signOutCloud,
    syncCloudNow,
  } = useMob();

  const [scheme, setScheme] = useState<ColorSchemeChoice>("system");
  const [systemIsDark, setSystemIsDark] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [sendingLink, setSendingLink] = useState(false);
  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [magicLinkFeedback, setMagicLinkFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const reactId = useId();
  const emailId = `mob-cloud-email-${reactId}`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const readStored = () => {
      try {
        const stored = localStorage.getItem("color-scheme");
        if (stored === "light" || stored === "dark") {
          setScheme(stored);
        } else {
          setScheme("system");
        }
      } catch {
        setScheme("system");
      }
    };
    readStored();

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemIsDark(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener("change", onMqChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === "color-scheme") {
        const nextVal = e.newValue ?? "light dark";
        const meta = document.querySelector('meta[name="color-scheme"]');
        if (meta) meta.setAttribute("content", nextVal);
        readStored();
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const applyScheme = (choice: ColorSchemeChoice) => {
    setScheme(choice);
    const metaValue = choice === "system" ? "light dark" : choice;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute("content", metaValue);
    }
    try {
      if (choice === "system") {
        localStorage.removeItem("color-scheme");
      } else {
        localStorage.setItem("color-scheme", choice);
      }
    } catch {
      // ignore storage block
    }
  };

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || sendingLink) return;
    setSendingLink(true);
    try {
      const result = await sendCloudMagicLink(emailInput);
      setMagicLinkFeedback(result);
    } finally {
      setSendingLink(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (signingInGoogle) return;
    setSigningInGoogle(true);
    try {
      const result = await signInWithCloudGoogle();
      setMagicLinkFeedback(result);
    } finally {
      setSigningInGoogle(false);
    }
  };

  const formattedLastSync = cloudLastSyncedAt
    ? (() => {
        const dt = new Date(cloudLastSyncedAt);
        if (Number.isNaN(dt.getTime())) return null;
        return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-AR", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(dt);
      })()
    : null;

  const syncStatusBadge =
    cloudSyncStatus === "syncing"
      ? {
          label: tr(locale, "Sincronizando...", "Syncing..."),
          className:
            "bg-[var(--accent-focus-soft)] text-[var(--accent-focus)] border-[var(--accent-focus)]/30",
        }
      : cloudSyncStatus === "error"
      ? {
          label: tr(locale, "Error", "Error"),
          className:
            "bg-[var(--accent-action-soft)] text-[var(--accent-action)] border-[var(--accent-action)]/30",
        }
      : {
          label: tr(locale, "Sincronizado", "Synced"),
          className:
            "bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] border-[var(--accent-sage)]/30",
        };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={tr(locale, "Ajustes de MOB", "MOB Settings")}
      subtitle={tr(
        locale,
        "Idioma, apariencia, respuesta táctil y nube",
        "Language, appearance, tactile feedback, and cloud sync"
      )}
    >
      <div className="space-y-5">
        {/* Idioma / Language Switcher */}
        <div>
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{tr(locale, "Idioma / Language", "Language / Idioma")}</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              lang="es"
              aria-pressed={locale === "es"}
              onClick={() => setLocale("es")}
              className={`min-h-11 flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                locale === "es"
                  ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/60 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span>Español (AR)</span>
            </button>

            <button
              type="button"
              lang="en"
              aria-pressed={locale === "en"}
              onClick={() => setLocale("en")}
              className={`min-h-11 flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors ${
                locale === "en"
                  ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/60 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span>English</span>
            </button>
          </div>
        </div>

        {/* Tri-state Theme Control inside Settings Surface (per modern-web-guidance) */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            {tr(locale, "Apariencia", "Appearance")}
          </span>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              aria-pressed={scheme === "system"}
              onClick={() => applyScheme("system")}
              className={`min-h-11 flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-medium cursor-pointer transition-colors ${
                scheme === "system"
                  ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/60 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              <Monitor className="w-4 h-4" aria-hidden="true" />
              <span>{tr(locale, "Sistema", "System")}</span>
              <span className="text-[10px] text-[var(--text-tertiary)]">
                ({systemIsDark ? tr(locale, "Oscuro", "Dark") : tr(locale, "Claro", "Light")})
              </span>
            </button>

            <button
              type="button"
              aria-pressed={scheme === "light"}
              onClick={() => applyScheme("light")}
              className={`min-h-11 flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-medium cursor-pointer transition-colors ${
                scheme === "light"
                  ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/60 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              <Sun className="w-4 h-4" aria-hidden="true" />
              <span className="text-center leading-tight">
                {tr(locale, "Papel Cálido", "Warm Paper")}
              </span>
              <span className="text-[10px] text-[var(--text-tertiary)]">
                {tr(locale, "Claro", "Light")}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={scheme === "dark"}
              onClick={() => applyScheme("dark")}
              className={`min-h-11 flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-medium cursor-pointer transition-colors ${
                scheme === "dark"
                  ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)]/60 text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              <Moon className="w-4 h-4" aria-hidden="true" />
              <span className="text-center leading-tight">
                {tr(locale, "Carbón Mate", "Matte Charcoal")}
              </span>
              <span className="text-[10px] text-[var(--text-tertiary)]">
                {tr(locale, "Oscuro", "Dark")}
              </span>
            </button>
          </div>
        </div>

        {/* Sound & Tactile Feedback */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <div className="flex items-center gap-3 min-w-0">
            {state.soundEnabled ? (
              <Volume2
                className="w-4 h-4 text-[var(--accent-action)] shrink-0"
                aria-hidden="true"
              />
            ) : (
              <VolumeX
                className="w-4 h-4 text-[var(--text-tertiary)] shrink-0"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <div className="text-sm font-medium text-[var(--text-primary)]">
                {tr(locale, "Sonidos táctiles y medallas", "Tactile sounds & medals")}
              </div>
              <div className="text-xs text-[var(--text-secondary)] leading-snug mt-0.5">
                {tr(
                  locale,
                  "Efectos cortos (clics, medallas, campana y secuencia 100%) · No corta tu música externa",
                  "Short effects (taps, medals, bell, and 100% sequence) · Never interrupts external music"
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-pressed={state.soundEnabled}
            onClick={toggleSound}
            className={`min-h-11 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
              state.soundEnabled
                ? "bg-[var(--accent-sage)] text-white"
                : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
            }`}
          >
            {state.soundEnabled
              ? tr(locale, "Activo", "Active")
              : tr(locale, "Silencio", "Muted")}
          </button>
        </div>

        {/* Supabase Cloud Sync Card */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
          {!cloudConnected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <HardDrive
                    className="w-4 h-4 text-[var(--accent-focus)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {tr(locale, "Sincronización y Respaldo", "Sync & Backup")}
                  </span>
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[var(--accent-focus)]/30 bg-[var(--accent-focus-soft)] text-[11px] font-semibold text-[var(--accent-focus)]">
                  {tr(locale, "Local-First", "Local-First")}
                </span>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {tr(
                  locale,
                  "Tus avances se guardan al instante en este dispositivo. Para activar Supabase Cloud:",
                  "Your progress saves instantly on this device. To enable Supabase Cloud:"
                )}
              </p>

              <ol className="text-xs text-[var(--text-secondary)] space-y-1 list-decimal list-inside">
                <li>
                  {tr(
                    locale,
                    "Ejecutá supabase/schema.sql en el SQL Editor de tu proyecto.",
                    "Run supabase/schema.sql in your project's SQL Editor."
                  )}
                </li>
                <li>
                  {tr(
                    locale,
                    "Agregá NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.",
                    "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
                  )}
                </li>
              </ol>
            </>
          ) : !cloudUserEmail ? (
            <>
              <div className="flex items-center gap-2">
                <Cloud
                  className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {tr(
                    locale,
                    "Conectar cuenta en la nube",
                    "Connect cloud account"
                  )}
                </span>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {tr(
                  locale,
                  "Respalda y sincroniza tu progreso entre teléfono y PC. Recomendamos Google (sin límite de correos por hora).",
                  "Back up and sync your progress across phone and desktop. Google is recommended (no hourly email limit)."
                )}
              </p>

              <button
                type="button"
                disabled={signingInGoogle}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] hover:border-[var(--accent-action)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer transition-colors disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-action-soft)] text-[10px] font-bold text-[var(--accent-action)]"
                >
                  G
                </span>
                <span>
                  {signingInGoogle
                    ? tr(locale, "Conectando con Google...", "Connecting to Google...")
                    : tr(locale, "Continuar con Google", "Continue with Google")}
                </span>
              </button>

              <div className="flex items-center gap-2 text-[11px] text-[var(--text-tertiary)]">
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span>{tr(locale, "o con enlace por correo", "or via email link")}</span>
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>

              <form onSubmit={handleMagicLinkSubmit} className="space-y-2.5">
                <div>
                  <label
                    htmlFor={emailId}
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    {tr(locale, "Correo electrónico", "Email address")}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id={emailId}
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="send"
                      required
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (magicLinkFeedback && !magicLinkFeedback.ok) {
                          setMagicLinkFeedback(null);
                        }
                      }}
                      placeholder={tr(locale, "vos@ejemplo.com", "you@example.com")}
                      className="min-w-0 flex-1 min-h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
                    />
                    <button
                      type="submit"
                      disabled={sendingLink}
                      className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-action)] text-white px-4 py-2 text-xs font-semibold cursor-pointer hover:opacity-95 disabled:opacity-60 shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {sendingLink
                          ? tr(locale, "Enviando...", "Sending...")
                          : tr(locale, "Enviar enlace", "Send link")}
                      </span>
                    </button>
                  </div>
                </div>

                {magicLinkFeedback && (
                  <p
                    role="status"
                    aria-live="polite"
                    className={`text-xs font-medium leading-snug rounded-xl px-3 py-2 border ${
                      magicLinkFeedback.ok
                        ? "border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)]/50 text-[var(--accent-sage)]"
                        : "border-[var(--accent-action)]/35 bg-[var(--accent-action-soft)]/50 text-[var(--accent-action)]"
                    }`}
                  >
                    {magicLinkFeedback.message}
                  </p>
                )}
              </form>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud
                    className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {tr(locale, "Nube Supabase activa", "Supabase Cloud active")}
                  </span>
                </div>
                <span
                  role="status"
                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${syncStatusBadge.className}`}
                >
                  {syncStatusBadge.label}
                </span>
              </div>

              <div className="text-xs text-[var(--text-secondary)] break-all">
                <span className="font-medium text-[var(--text-primary)]">
                  {cloudUserEmail}
                </span>
                {formattedLastSync && (
                  <span className="text-[var(--text-tertiary)]">
                    {" "}
                    · {tr(locale, "Últ. sync", "Last sync")} {formattedLastSync}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={cloudSyncStatus === "syncing"}
                  onClick={() => void syncCloudNow()}
                  className="min-h-11 flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-sage)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[var(--accent-sage)] ${
                      cloudSyncStatus === "syncing" ? "animate-spin" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span>{tr(locale, "Sincronizar ahora", "Sync now")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void signOutCloud()}
                  className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--accent-action)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr(locale, "Cerrar sesión", "Sign out")}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
