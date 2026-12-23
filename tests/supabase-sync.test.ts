import { describe, expect, it } from "vitest";
import {
  mergeDuoStagesFromPartner,
  pickPreferredSnapshot,
  sanitizeSnapshotForCloud,
} from "../src/lib/supabase-sync";
import { MobState } from "../src/types/mob";

function createMinimalMobState(overrides: Partial<MobState> = {}): MobState {
  return {
    locale: "es",
    onboarded: false,
    userName: "Jugador",
    momentum: 50,
    mobCharge: 82,
    mobCycleSources: { determinacion: 20, coraje: 20, vinculo: 20, claridad: 22 },
    mobHundredMoments: [],
    duoOperation: {
      templateId: "op-doble-turno",
      title: "Operación Doble Turno",
      subtitle: "",
      durationDays: 1,
      rewardMobCharge: 12,
      stages: [
        { id: "s1", owner: "partner", title: "S1", hint: "", completed: false },
        { id: "s2", owner: "me", title: "S2", hint: "", completed: false },
      ],
      completedCount: 0,
    },
    closedDayDates: [],
    respectSentTodayKeys: [],
    attributeXp: { energia: 100, fuerza: 100, enfoque: 100, disciplina: 100 },
    habits: [],
    habitLogs: [],
    tasks: [],
    unlockedAchievementIds: {},
    completedFlashDates: [],
    duo: {
      connected: true,
      inviteCode: "MOB-AR01",
      partnerName: "Lucía",
      partnerMomentum: 60,
      partnerTodayPct: 50,
      partnerMainMissionDone: false,
      partnerCompletedSharedHabitIds: [],
      duoSynergyDays: 2,
      nudges: [],
    },
    crewName: "Crew",
    crewMembers: [],
    crewChallenge: {
      id: "c1",
      title: "Reto",
      subtitle: "",
      targetMedals: 20,
      currentMedals: 5,
      daysRemaining: 3,
    },
    soundEnabled: true,
    bodySnapshots: [],
    gymExercises: [],
    gymSets: [],
    nutritionIntent: "recomp",
    nutritionLogs: [],
    nutritionCombos: [],
    waterByDate: {},
    nutritionMedalByDate: {},
    waterGoalAwardedDates: [],
    ...overrides,
  };
}

describe("Supabase Cloud Sync helpers", () => {
  it("clamps momentum, mobCharge, and normalizes locale before pushing to cloud", () => {
    const raw = createMinimalMobState({
      momentum: 125,
      mobCharge: 140,
      locale: "en",
    });
    const clean = sanitizeSnapshotForCloud(raw);
    expect(clean.momentum).toBe(100);
    expect(clean.mobCharge).toBe(99);
    expect(clean.locale).toBe("en");
  });

  it("prefers onboarded remote snapshot when fresh device is not yet onboarded", () => {
    const localState = createMinimalMobState({ onboarded: false, userName: "" });
    const decision = pickPreferredSnapshot({
      localState,
      localUpdatedAtIso: "2026-12-02T10:00:00.000Z",
      remotePayload: { onboarded: true, userName: "Joel", locale: "en" },
      remoteUpdatedAtIso: "2026-12-01T10:00:00.000Z",
    });
    expect(decision.chosen).toBe("remote");
    expect(decision.mergedState.onboarded).toBe(true);
    expect(decision.mergedState.userName).toBe("Joel");
    expect(decision.mergedState.locale).toBe("en");
  });

  it("keeps newer local snapshot when local timestamp is more recent", () => {
    const localState = createMinimalMobState({ onboarded: true, momentum: 77 });
    const decision = pickPreferredSnapshot({
      localState,
      localUpdatedAtIso: "2026-12-02T12:00:00.000Z",
      remotePayload: { onboarded: true, momentum: 40 },
      remoteUpdatedAtIso: "2026-12-02T09:00:00.000Z",
    });
    expect(decision.chosen).toBe("local");
    expect(decision.mergedState.momentum).toBe(77);
  });

  it("merges completed Duo operation stages received from partner broadcast", () => {
    const base = createMinimalMobState();
    const merged = mergeDuoStagesFromPartner(base.duoOperation.stages, ["s1"]);
    expect(merged[0].completed).toBe(true);
    expect(merged[1].completed).toBe(false);
  });

  it("defends against corrupted or partial remote snapshots with null arrays or out-of-range numbers", () => {
    const localState = createMinimalMobState({
      onboarded: false,
      mobCharge: 42,
      momentum: 55,
      habits: [],
    });
    const corruptedRemote = {
      onboarded: true,
      userName: "Joel",
      mobCharge: Number.NaN,
      momentum: 999,
      habits: null,
      tasks: undefined,
      attributeXp: null,
    } as unknown as Partial<MobState>;

    const decision = pickPreferredSnapshot({
      localState,
      localUpdatedAtIso: "2026-12-01T10:00:00.000Z",
      remotePayload: corruptedRemote,
      remoteUpdatedAtIso: "2026-12-02T10:00:00.000Z",
    });

    expect(decision.chosen).toBe("remote");
    expect(decision.mergedState.mobCharge).toBe(42);
    expect(decision.mergedState.momentum).toBe(100);
    expect(Array.isArray(decision.mergedState.habits)).toBe(true);
    expect(Array.isArray(decision.mergedState.tasks)).toBe(true);
    expect(decision.mergedState.attributeXp.energia).toBe(100);
  });
});
