import { AppLocale, DuoOperationStage, MobState } from "@/types/mob";
import { supabase } from "@/lib/supabase";
import { normalizeAppLocale, tr } from "@/lib/i18n";

export type CloudSyncStatus = "local" | "ready" | "syncing" | "synced" | "error";

export interface DuoRoomSummaryPayload {
  senderId: string;
  senderName: string;
  todayPct: number;
  momentum: number;
  mainMissionDone: boolean;
  duoOperationTemplateId?: string;
  completedStageIds?: string[];
  updatedAt: string;
}

export function sanitizeSnapshotForCloud(state: MobState): MobState {
  return {
    ...state,
    locale: normalizeAppLocale(state.locale),
    mobCharge: Math.max(0, Math.min(99, Math.round(state.mobCharge || 0))),
    momentum: Math.max(0, Math.min(100, Math.round(state.momentum || 0))),
  };
}

function mergeSafeRemoteSnapshot(
  localState: MobState,
  remotePayload: Partial<MobState>
): MobState {
  const safeCharge =
    typeof remotePayload.mobCharge === "number" &&
    Number.isFinite(remotePayload.mobCharge)
      ? Math.max(0, Math.min(99, Math.round(remotePayload.mobCharge)))
      : localState.mobCharge;
  const safeMomentum =
    typeof remotePayload.momentum === "number" &&
    Number.isFinite(remotePayload.momentum)
      ? Math.max(0, Math.min(100, Math.round(remotePayload.momentum)))
      : localState.momentum;

  return {
    ...localState,
    ...remotePayload,
    locale: normalizeAppLocale(remotePayload.locale ?? localState.locale),
    mobCharge: safeCharge,
    momentum: safeMomentum,
    habits: Array.isArray(remotePayload.habits)
      ? remotePayload.habits
      : localState.habits,
    habitLogs: Array.isArray(remotePayload.habitLogs)
      ? remotePayload.habitLogs
      : localState.habitLogs,
    tasks: Array.isArray(remotePayload.tasks)
      ? remotePayload.tasks
      : localState.tasks,
    gymSets: Array.isArray(remotePayload.gymSets)
      ? remotePayload.gymSets
      : localState.gymSets,
    nutritionLogs: Array.isArray(remotePayload.nutritionLogs)
      ? remotePayload.nutritionLogs
      : localState.nutritionLogs,
    closedDayDates: Array.isArray(remotePayload.closedDayDates)
      ? remotePayload.closedDayDates
      : localState.closedDayDates,
    streakCelebratedDates: Array.isArray(remotePayload.streakCelebratedDates)
      ? remotePayload.streakCelebratedDates
      : localState.streakCelebratedDates,
    attributeXp:
      remotePayload.attributeXp && typeof remotePayload.attributeXp === "object"
        ? {
            energia:
              Number(remotePayload.attributeXp.energia) ||
              localState.attributeXp.energia,
            fuerza:
              Number(remotePayload.attributeXp.fuerza) ||
              localState.attributeXp.fuerza,
            enfoque:
              Number(remotePayload.attributeXp.enfoque) ||
              localState.attributeXp.enfoque,
            disciplina:
              Number(remotePayload.attributeXp.disciplina) ||
              localState.attributeXp.disciplina,
          }
        : localState.attributeXp,
  };
}

export function pickPreferredSnapshot(params: {
  localState: MobState;
  localUpdatedAtIso: string | null;
  remotePayload: Partial<MobState> | null;
  remoteUpdatedAtIso: string | null;
}): { chosen: "local" | "remote"; mergedState: MobState } {
  const { localState, localUpdatedAtIso, remotePayload, remoteUpdatedAtIso } =
    params;

  if (!remotePayload || typeof remotePayload !== "object") {
    return { chosen: "local", mergedState: localState };
  }

  // If local device hasn't been onboarded yet and cloud has an onboarded profile, prefer remote immediately
  if (!localState.onboarded && remotePayload.onboarded) {
    return {
      chosen: "remote",
      mergedState: mergeSafeRemoteSnapshot(localState, remotePayload),
    };
  }

  const localMs = localUpdatedAtIso ? Date.parse(localUpdatedAtIso) : 0;
  const remoteMs = remoteUpdatedAtIso ? Date.parse(remoteUpdatedAtIso) : 0;

  if (Number.isFinite(remoteMs) && remoteMs > (Number.isFinite(localMs) ? localMs : 0)) {
    return {
      chosen: "remote",
      mergedState: mergeSafeRemoteSnapshot(localState, remotePayload),
    };
  }

  return { chosen: "local", mergedState: localState };
}

export function mergeDuoStagesFromPartner(
  currentStages: DuoOperationStage[],
  completedPartnerStageIds: string[] | undefined
): DuoOperationStage[] {
  if (!Array.isArray(completedPartnerStageIds) || completedPartnerStageIds.length === 0) {
    return currentStages;
  }
  const completedSet = new Set(completedPartnerStageIds);
  return currentStages.map((stage) =>
    completedSet.has(stage.id) ? { ...stage, completed: true } : stage
  );
}

export async function sendSupabaseMagicLink(
  email: string,
  locale: AppLocale,
  redirectTo?: string
): Promise<{ ok: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      ok: false,
      message: tr(
        locale,
        "Ingresa un correo electrónico válido.",
        "Please enter a valid email address."
      ),
    };
  }

  if (!supabase) {
    return {
      ok: false,
      message: tr(
        locale,
        "Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local primero.",
        "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local first."
      ),
    };
  }

  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
    },
  });

  if (error) {
    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
    message: tr(
      locale,
      "Te enviamos un enlace mágico a tu correo. Ábrelo para vincular este dispositivo.",
      "We sent a magic link to your email. Open it to link this device."
    ),
  };
}

export async function signInWithSupabaseGoogle(
  locale: AppLocale,
  redirectTo?: string
): Promise<{ ok: boolean; message: string }> {
  if (!supabase) {
    return {
      ok: false,
      message: tr(
        locale,
        "Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY primero.",
        "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY first."
      ),
    };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      ...(redirectTo ? { redirectTo } : {}),
    },
  });

  if (error) {
    return {
      ok: false,
      message: error.message,
    };
  }

  return {
    ok: true,
    message: tr(
      locale,
      "Redirigiendo a Google para conectar tu cuenta...",
      "Redirecting to Google to connect your account..."
    ),
  };
}

export async function pullCloudStateSnapshot(userId: string): Promise<{
  payload: Partial<MobState> | null;
  updatedAt: string | null;
  error?: string;
}> {
  if (!supabase) {
    return { payload: null, updatedAt: null };
  }

  const { data, error } = await supabase
    .from("user_state_snapshots")
    .select("state_payload, client_updated_at, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return { payload: null, updatedAt: null, error: error.message };
  }

  if (!data) {
    return { payload: null, updatedAt: null };
  }

  return {
    payload:
      data.state_payload && typeof data.state_payload === "object"
        ? (data.state_payload as Partial<MobState>)
        : null,
    updatedAt:
      typeof data.client_updated_at === "string"
        ? data.client_updated_at
        : typeof data.updated_at === "string"
          ? data.updated_at
          : null,
  };
}

export async function pushCloudStateSnapshot(
  userId: string,
  state: MobState,
  clientUpdatedAtIso: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) {
    return { ok: false, error: "Supabase not configured" };
  }

  const cleanPayload = sanitizeSnapshotForCloud(state);

  const [snapshotRes] = await Promise.all([
    supabase.from("user_state_snapshots").upsert(
      {
        user_id: userId,
        state_payload: cleanPayload,
        client_updated_at: clientUpdatedAtIso,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    ),
    supabase.from("profiles").upsert(
      {
        id: userId,
        display_name: cleanPayload.userName || "Jugador",
        locale: cleanPayload.locale,
        momentum_score: cleanPayload.momentum,
        mob_charge: cleanPayload.mobCharge,
        mob_cycle_sources: cleanPayload.mobCycleSources,
        mob_shield_until: cleanPayload.mobShieldUntil ?? null,
        mob_hundred_moments: cleanPayload.mobHundredMoments,
        attribute_xp: cleanPayload.attributeXp,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    ),
  ]);

  if (snapshotRes.error) {
    return { ok: false, error: snapshotRes.error.message };
  }

  return { ok: true };
}
