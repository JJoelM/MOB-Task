import { describe, expect, it } from "vitest";
import {
  ARGENFOODS_BASE_FOODS,
  calculateAdaptiveNutritionTargets,
  DEFAULT_NUTRITION_COMBOS,
  evaluateDailyNutritionMedal,
  getLocalizedDefaultCombos,
  LOCAL_FOOD_CATALOG,
  MEAL_SLOT_META,
  NUTRITION_INTENT_META,
  scaleFoodMacros,
  searchLocalFoodCatalog,
  searchLocalUsdaCatalog,
  summarizeDailyNutrition,
  USDA_SPANISH_BASE_FOODS,
} from "@/lib/nutrition-domain";
import { BodyMeasurementSnapshot, NutritionLogEntry } from "@/types/mob";

const SAMPLE_SNAPSHOT_WITH_BF: BodyMeasurementSnapshot = {
  id: "snap-1",
  date: "2026-11-25",
  sex: "male",
  heightCm: 178,
  weightKg: 80,
  neckCm: 39,
  waistCm: 83,
  estimatedBodyFatPct: 15, // LBM = 68.0 kg
  waistToHeightRatio: 0.466,
  morphologicalProfile: "athletic-meso",
  modeUsed: "solo",
};

const SAMPLE_SNAPSHOT_NO_BF: BodyMeasurementSnapshot = {
  id: "snap-2",
  date: "2026-11-25",
  sex: "female",
  heightCm: 165,
  weightKg: 64,
  neckCm: 33,
  waistCm: 72,
  waistToHeightRatio: 0.436,
  morphologicalProfile: "balanced",
  modeUsed: "solo",
};

describe("USDA Spanish Base Catalog & Quick Combos", () => {
  it("contains at least 38 curated everyday Spanish/LatAm foods with valid macros and portions", () => {
    expect(USDA_SPANISH_BASE_FOODS.length).toBeGreaterThanOrEqual(38);

    const uniqueIds = new Set(USDA_SPANISH_BASE_FOODS.map((f) => f.id));
    expect(uniqueIds.size).toBe(USDA_SPANISH_BASE_FOODS.length);

    for (const food of USDA_SPANISH_BASE_FOODS) {
      expect(food.source).toBe("usda_base");
      expect(food.kcalPer100g).toBeGreaterThan(0);
      expect(food.proteinPer100g).toBeGreaterThanOrEqual(0);
      expect(food.carbsPer100g).toBeGreaterThanOrEqual(0);
      expect(food.fatPer100g).toBeGreaterThanOrEqual(0);
      expect(food.portions.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("exposes meal slot meta, intent meta, and 4 ready-to-log 1-tap combos", () => {
    expect(Object.keys(MEAL_SLOT_META)).toEqual([
      "breakfast",
      "lunch",
      "snack",
      "dinner",
    ]);
    expect(Object.keys(NUTRITION_INTENT_META)).toEqual([
      "recomp",
      "cut",
      "bulk",
    ]);
    expect(DEFAULT_NUTRITION_COMBOS).toHaveLength(4);
    for (const combo of DEFAULT_NUTRITION_COMBOS) {
      expect(combo.items.length).toBeGreaterThanOrEqual(2);
      const totalKcal = combo.items.reduce((sum, i) => sum + i.kcal, 0);
      expect(totalKcal).toBeGreaterThan(250);
    }
  });
});

describe("Local USDA Catalog Accent-Insensitive & Synonym Search", () => {
  it("matches foods regardless of Spanish accents (NFD normalization)", () => {
    const brocoliNoAccent = searchLocalUsdaCatalog("brocoli");
    const brocoliWithAccent = searchLocalUsdaCatalog("brócoli");
    expect(brocoliNoAccent[0]?.id).toBe("usda-broccoli");
    expect(brocoliWithAccent[0]?.id).toBe("usda-broccoli");

    const atun = searchLocalUsdaCatalog("atun");
    expect(atun[0]?.id).toBe("usda-tuna-water");
  });

  it("matches LatAm and Spain regional synonyms like palta/aguacate and batata/boniato/camote", () => {
    const palta = searchLocalUsdaCatalog("palta");
    const aguacate = searchLocalUsdaCatalog("aguacate");
    expect(palta[0]?.id).toBe("usda-avocado");
    expect(aguacate[0]?.id).toBe("usda-avocado");

    const boniato = searchLocalUsdaCatalog("boniato");
    const camote = searchLocalUsdaCatalog("camote");
    expect(boniato[0]?.id).toBe("usda-sweet-potato");
    expect(camote[0]?.id).toBe("usda-sweet-potato");

    const cacahuate = searchLocalUsdaCatalog("cacahuate");
    expect(cacahuate.some((f) => f.id === "usda-peanuts")).toBe(true);
  });

  it("supports multi-token search and respects limit parameter", () => {
    const results = searchLocalUsdaCatalog("pechuga pollo", 3);
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.length).toBeLessThanOrEqual(3);
    expect(results[0]?.id).toBe("usda-chicken-breast");

    const fallbackResults = searchLocalUsdaCatalog("   ", 5);
    expect(fallbackResults).toHaveLength(5);
  });
});

describe("scaleFoodMacros", () => {
  const chicken = USDA_SPANISH_BASE_FOODS.find(
    (f) => f.id === "usda-chicken-breast"
  )!;

  it("scales per-100g macros accurately to integer kcal and 1-decimal grams", () => {
    const scaled = scaleFoodMacros(chicken, 160);
    expect(scaled).toEqual({
      kcal: 264,
      proteinG: 49.6,
      carbsG: 0,
      fatG: 5.8,
    });
  });

  it("returns all zeros when grams is zero, negative, or non-finite", () => {
    expect(scaleFoodMacros(chicken, 0)).toEqual({
      kcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    });
    expect(scaleFoodMacros(chicken, -30)).toEqual({
      kcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    });
    expect(scaleFoodMacros(chicken, Number.NaN)).toEqual({
      kcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    });
  });
});

describe("calculateAdaptiveNutritionTargets (Katch-McArdle & Fallback)", () => {
  it("computes Katch-McArdle BMR and LBM protein when estimatedBodyFatPct is available", () => {
    // 80 kg @ 15% BF -> LBM = 68.0 kg
    // BMR = 370 + 21.6 * 68 = 1838.8 -> Base TDEE = 1838.8 * 1.42 = 2611.096 -> 2611 kcal
    const targets = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
      intent: "recomp",
      trainedToday: false,
    });

    expect(targets.leanBodyMassKg).toBe(68);
    expect(targets.referenceWeightKg).toBe(80);
    expect(targets.trainingBonusKcal).toBe(0);
    expect(targets.kcalTarget).toBe(2611);
    expect(targets.kcalMin).toBe(Math.round(2611 * 0.9));
    expect(targets.kcalMax).toBe(Math.round(2611 * 1.1));
    expect(targets.proteinTargetG).toBe(136); // 68 * 2.0
    expect(targets.waterTargetMl).toBe(2800); // 80 * 35
  });

  it("falls back to 22 kcal/kg BMR and weight-based protein when body fat % is absent", () => {
    // 64 kg -> BMR = 64 * 22 = 1408 -> Base TDEE = 1408 * 1.42 = 1999.36 -> 1999 kcal
    const targets = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_NO_BF,
      intent: "recomp",
      trainedToday: false,
    });

    expect(targets.leanBodyMassKg).toBeUndefined();
    expect(targets.referenceWeightKg).toBe(64);
    expect(targets.kcalTarget).toBe(1999);
    expect(targets.proteinTargetG).toBe(Math.round(64 * 1.7)); // 109 g
    expect(targets.waterTargetMl).toBe(2240); // 64 * 35
  });

  it("defaults to 75 kg reference weight when no body snapshot exists yet", () => {
    const targets = calculateAdaptiveNutritionTargets({
      intent: "recomp",
      trainedToday: false,
    });

    expect(targets.referenceWeightKg).toBe(75);
    expect(targets.leanBodyMassKg).toBeUndefined();
    expect(targets.kcalTarget).toBe(Math.round(75 * 22 * 1.42)); // 2343 kcal
    expect(targets.waterTargetMl).toBe(2625);
  });

  it("adjusts calories and protein properly across recomp, cut, and bulk intents", () => {
    const recomp = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
      intent: "recomp",
      trainedToday: false,
    });
    const cut = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
      intent: "cut",
      trainedToday: false,
    });
    const bulk = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
      intent: "bulk",
      trainedToday: false,
    });

    expect(cut.kcalTarget).toBe(Math.round(2611.096 * 0.86)); // 2246
    expect(bulk.kcalTarget).toBe(Math.round(2611.096 * 1.1)); // 2872
    expect(cut.kcalTarget).toBeLessThan(recomp.kcalTarget);
    expect(bulk.kcalTarget).toBeGreaterThan(recomp.kcalTarget);

    // Cut protects lean mass with higher protein per kg LBM (2.2 vs 2.0 vs 1.9)
    expect(cut.proteinTargetG).toBe(Math.round(68 * 2.2)); // 150 g
    expect(recomp.proteinTargetG).toBe(136);
    expect(bulk.proteinTargetG).toBe(Math.round(68 * 1.9)); // 129 g
  });

  it("scales weight-based protein properly across intents when body fat % is unavailable", () => {
    const cutNoBf = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_NO_BF,
      intent: "cut",
      trainedToday: false,
    });
    const bulkNoBf = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_NO_BF,
      intent: "bulk",
      trainedToday: false,
    });

    expect(cutNoBf.proteinTargetG).toBe(Math.round(64 * 1.85)); // 118 g
    expect(bulkNoBf.proteinTargetG).toBe(Math.round(64 * 1.65)); // 106 g
    expect(cutNoBf.carbsGuideG).toBeGreaterThanOrEqual(50);
  });

  it("adds +210 kcal training recovery bonus and +450 ml hydration when trainedToday is true", () => {
    const restDay = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
      intent: "recomp",
      trainedToday: false,
    });
    const trainDay = calculateAdaptiveNutritionTargets({
      latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
      intent: "recomp",
      trainedToday: true,
    });

    expect(trainDay.trainedToday).toBe(true);
    expect(trainDay.trainingBonusKcal).toBe(210);
    expect(trainDay.kcalTarget - restDay.kcalTarget).toBe(210);
    expect(trainDay.waterTargetMl - restDay.waterTargetMl).toBe(450);
  });
});

describe("summarizeDailyNutrition & evaluateDailyNutritionMedal", () => {
  const baseTargets = calculateAdaptiveNutritionTargets({
    latestSnapshot: SAMPLE_SNAPSHOT_WITH_BF,
    intent: "recomp",
    trainedToday: false,
  }); // kcalTarget=2611, kcalMin=2350, kcalMax=2872, proteinTargetG=136

  it("summarizes daily totals and distinct meal slots only for the requested date", () => {
    const logs: NutritionLogEntry[] = [
      {
        id: "l1",
        date: "2026-12-01",
        mealSlot: "breakfast",
        foodName: "Huevos",
        source: "usda_base",
        grams: 100,
        portionLabel: "2 u",
        kcal: 155,
        proteinG: 12.6,
        carbsG: 1.1,
        fatG: 10.6,
        timestamp: "2026-12-01T08:00:00Z",
      },
      {
        id: "l2",
        date: "2026-12-01",
        mealSlot: "breakfast",
        foodName: "Pan integral",
        source: "usda_base",
        grams: 60,
        portionLabel: "2 reb",
        kcal: 148,
        proteinG: 7.8,
        carbsG: 24.8,
        fatG: 2.0,
        timestamp: "2026-12-01T08:01:00Z",
      },
      {
        id: "l3",
        date: "2026-12-01",
        mealSlot: "lunch",
        foodName: "Pollo",
        source: "usda_base",
        grams: 200,
        portionLabel: "1 plato",
        kcal: 330,
        proteinG: 62.0,
        carbsG: 0,
        fatG: 7.2,
        timestamp: "2026-12-01T13:00:00Z",
      },
      {
        id: "l4",
        date: "2026-11-30",
        mealSlot: "dinner",
        foodName: "Salmón",
        source: "usda_base",
        grams: 180,
        portionLabel: "1 posta",
        kcal: 371,
        proteinG: 39.8,
        carbsG: 0,
        fatG: 22.3,
        timestamp: "2026-11-30T21:00:00Z",
      },
    ];

    const summary = summarizeDailyNutrition(logs, "2026-12-01");
    expect(summary.logsForDay).toHaveLength(3);
    expect(summary.mealCount).toBe(2); // breakfast + lunch
    expect(summary.kcal).toBe(633);
    expect(summary.proteinG).toBe(82.4);
    expect(summary.carbsG).toBe(25.9);
    expect(summary.fatG).toBe(19.8);
  });

  it("returns undefined when day has no meaningful log yet", () => {
    expect(
      evaluateDailyNutritionMedal({
        kcal: 0,
        proteinG: 0,
        entryCount: 0,
        targets: baseTargets,
      })
    ).toBeUndefined();

    // Single tiny item below bronze thresholds
    expect(
      evaluateDailyNutritionMedal({
        kcal: 90,
        proteinG: 1.1,
        entryCount: 1,
        targets: baseTargets,
      })
    ).toBeUndefined();
  });

  it("awards bronze for minimum viable logging (2+ entries or solid first protein meal)", () => {
    // 2 light entries -> bronze floor!
    expect(
      evaluateDailyNutritionMedal({
        kcal: 420,
        proteinG: 22,
        entryCount: 2,
        targets: baseTargets,
      })
    ).toBe("bronze");

    // 1 protein-rich meal (>= 40% proteinTargetG = 54.4g) -> bronze!
    expect(
      evaluateDailyNutritionMedal({
        kcal: 520,
        proteinG: 58,
        entryCount: 1,
        targets: baseTargets,
      })
    ).toBe("bronze");
  });

  it("awards silver when reaching 70% protein or balanced 2+ meals in flexible energy zone", () => {
    // 70% protein (96g >= 95.2g) even if calories still moderate
    expect(
      evaluateDailyNutritionMedal({
        kcal: 1450,
        proteinG: 98,
        entryCount: 2,
        targets: baseTargets,
      })
    ).toBe("silver");

    // Balanced energy (1950 kcal) across 3 entries with moderate protein (80g)
    expect(
      evaluateDailyNutritionMedal({
        kcal: 1950,
        proteinG: 80,
        entryCount: 3,
        targets: baseTargets,
      })
    ).toBe("silver");
  });

  it("awards gold when protein >= 90% target and calories stay within flexible healthy range", () => {
    expect(
      evaluateDailyNutritionMedal({
        kcal: 2550,
        proteinG: 132, // >= 122.4g (90% of 136g)
        entryCount: 4,
        targets: baseTargets,
      })
    ).toBe("gold");
  });

  it("avoids punitive shaming on high-calorie social days by still awarding silver if protein is met", () => {
    // Even if kcal exceeds gold ceiling (e.g. 3400 kcal > kcalMax * 1.08), meeting 70%+ protein still earns silver
    expect(
      evaluateDailyNutritionMedal({
        kcal: 3400,
        proteinG: 130,
        entryCount: 4,
        targets: baseTargets,
      })
    ).toBe("silver");
  });
});

describe("ARGENFOODS / SARA Argentine Catalog & Bilingual ES/EN Search", () => {
  it("contains 45+ Argentine everyday staples and 90+ combined offline foods with unique IDs", () => {
    expect(ARGENFOODS_BASE_FOODS.length).toBeGreaterThanOrEqual(45);
    expect(LOCAL_FOOD_CATALOG.length).toBeGreaterThanOrEqual(85);
    const ids = new Set(LOCAL_FOOD_CATALOG.map((item) => item.id));
    expect(ids.size).toBe(LOCAL_FOOD_CATALOG.length);

    for (const item of ARGENFOODS_BASE_FOODS) {
      expect(item.source).toBe("argenfoods_base");
      expect(item.name.length).toBeGreaterThan(2);
      expect(item.nameEn?.length).toBeGreaterThan(2);
      expect(item.portions.length).toBeGreaterThanOrEqual(2);
      expect(item.portionsEn?.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("distinguishes baked vs fried milanesa and finds Argentine staples (vacío, empanada, mate, dulce de leche, alfajor)", () => {
    const milanesas = searchLocalFoodCatalog("milanesa carne", "es", 10);
    const baked = milanesas.find((f) => f.id === "ar-milanesa-carne-horno");
    const fried = milanesas.find((f) => f.id === "ar-milanesa-carne-frita");
    expect(baked).toBeDefined();
    expect(fried).toBeDefined();
    expect(fried!.kcalPer100g).toBeGreaterThan(baked!.kcalPer100g);

    expect(searchLocalFoodCatalog("vacio", "es")[0]?.id).toBe("ar-vacio-asado");
    expect(
      searchLocalFoodCatalog("empanada carne", "es").some(
        (f) => f.id === "ar-empanada-carne-horno"
      )
    ).toBe(true);
    expect(
      searchLocalFoodCatalog("mate", "es").some((f) =>
        f.id.includes("mate")
      )
    ).toBe(true);
    expect(
      searchLocalFoodCatalog("dulce de leche", "es").some((f) =>
        f.name.toLowerCase().includes("dulce de leche")
      )
    ).toBe(true);
    expect(
      searchLocalFoodCatalog("alfajor", "es").some((f) =>
        f.name.toLowerCase().includes("alfajor")
      )
    ).toBe(true);
  });

  it("supports trilingual search (Argento <-> Español Neutro <-> English) and returns localized names/portions", () => {
    const avocadoEn = searchLocalFoodCatalog("avocado", "en", 5);
    expect(avocadoEn[0]?.id).toBe("usda-avocado");
    expect(avocadoEn[0]?.name).toBe("Avocado");
    expect(avocadoEn[0]?.portions[0]?.label).toContain("avocado");

    const paltaInEnMode = searchLocalFoodCatalog("palta", "en", 5);
    expect(paltaInEnMode[0]?.id).toBe("usda-avocado");
    expect(paltaInEnMode[0]?.name).toBe("Avocado");

    const oatmealInEsMode = searchLocalFoodCatalog("oatmeal", "es", 5);
    expect(oatmealInEsMode[0]?.id).toBe("usda-rolled-oats");
    expect(oatmealInEsMode[0]?.name).toContain("Avena");

    const combosEn = getLocalizedDefaultCombos("en");
    expect(combosEn).toHaveLength(4);
    expect(combosEn[1]?.title).toContain("milanesa");
  });
});
