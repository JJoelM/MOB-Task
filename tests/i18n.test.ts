import { describe, expect, it } from "vitest";
import {
  formatLocalizedDate,
  getAchievementsCatalog,
  getAttributeMeta,
  getDuoOperationTemplates,
  getFlashEventsPool,
  getFoodSourceBadge,
  getMeasurementGuides,
  getMorphologicalProfiles,
  getNavLabel,
  getNavShortLabel,
  getStarterHabitTemplates,
  normalizeAppLocale,
  tr,
} from "../src/lib/i18n";

describe("Bilingual i18n engine (ES / EN)", () => {
  it("normalizes raw locale values defaulting cleanly to Spanish", () => {
    expect(normalizeAppLocale("es")).toBe("es");
    expect(normalizeAppLocale("en")).toBe("en");
    expect(normalizeAppLocale("en-US")).toBe("en");
    expect(normalizeAppLocale("es-AR")).toBe("es");
    expect(normalizeAppLocale(undefined)).toBe("es");
    expect(normalizeAppLocale("fr")).toBe("es");
  });

  it("switches inline copy and navigation labels accurately", () => {
    expect(tr("es", "Hoy", "Today")).toBe("Hoy");
    expect(tr("en", "Hoy", "Today")).toBe("Today");
    expect(getNavLabel("nutrition", "es")).toBe("Nutrición");
    expect(getNavLabel("nutrition", "en")).toBe("Nutrition");
    expect(getNavShortLabel("plan", "es")).toBe("Plan");
    expect(getNavShortLabel("nutrition", "en")).toBe("Food");
  });

  it("maintains strict parity across all localized catalogs (ES vs EN)", () => {
    const esHabits = getStarterHabitTemplates("es");
    const enHabits = getStarterHabitTemplates("en");
    expect(enHabits).toHaveLength(esHabits.length);
    expect(enHabits[0].title).not.toBe(esHabits[0].title);

    const esAch = getAchievementsCatalog("es");
    const enAch = getAchievementsCatalog("en");
    expect(enAch).toHaveLength(esAch.length);
    expect(enAch.map((a) => a.id)).toEqual(esAch.map((a) => a.id));

    const esEvents = getFlashEventsPool("es");
    const enEvents = getFlashEventsPool("en");
    expect(enEvents).toHaveLength(esEvents.length);

    const esOps = getDuoOperationTemplates("es");
    const enOps = getDuoOperationTemplates("en");
    expect(enOps).toHaveLength(esOps.length);
    expect(enOps[0].stages).toHaveLength(esOps[0].stages.length);

    const esGuides = getMeasurementGuides("es");
    const enGuides = getMeasurementGuides("en");
    expect(enGuides).toHaveLength(8);
    expect(enGuides.map((g) => g.zone)).toEqual(esGuides.map((g) => g.zone));

    const enProfiles = getMorphologicalProfiles("en");
    expect(enProfiles["athletic-meso"].label).toContain("Athletic");

    const enAttrs = getAttributeMeta("en");
    expect(enAttrs.fuerza.label).toBe("Strength");
  });

  it("formats dates and source badges for Argentine Spanish and English", () => {
    const esDate = formatLocalizedDate("2026-12-02", "es");
    const enDate = formatLocalizedDate("2026-12-02", "en");
    expect(esDate.length).toBeGreaterThan(3);
    expect(enDate.length).toBeGreaterThan(3);
    expect(getFoodSourceBadge("argenfoods_base", "es")).toContain("ARGENFOODS");
    expect(getFoodSourceBadge("open_food_facts_ar", "en")).toBe("OFF Argentina");
  });
});
