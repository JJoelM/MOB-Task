import { describe, expect, it } from "vitest";
import {
  buildEvolutionCsv,
  computeSeriesWithDeltas,
  filterByDayWindow,
} from "@/lib/fitness-domain";
import {
  calculateAdaptiveNutritionTargets,
  evaluateDailyNutritionMedal,
  summarizeDailyNutrition,
} from "@/lib/nutrition-domain";
import { NutritionLogEntry } from "@/types/mob";

describe("buildEvolutionCsv (RFC 4180 UTF-8 CSV builder)", () => {
  it("formats headers and numeric/string rows cleanly separated by commas and newlines", () => {
    const csv = buildEvolutionCsv(
      ["Fecha", "Ejercicio", "1RM (kg)", "Delta vs anterior"],
      [
        ["2026-11-21", "Press de Banca", 82.3, "+3.1 kg"],
        ["2026-11-12", "Press de Banca", 79.2, "+3.2 kg"],
      ]
    );

    expect(csv).toBe(
      [
        "Fecha,Ejercicio,1RM (kg),Delta vs anterior",
        "2026-11-21,Press de Banca,82.3,+3.1 kg",
        "2026-11-12,Press de Banca,79.2,+3.2 kg",
      ].join("\n")
    );
  });

  it("escapes cells containing commas, double quotes, and line breaks per RFC 4180", () => {
    const csv = buildEvolutionCsv(
      ["Fecha", "Medida, unidad", "Notas"],
      [
        ["2026-11-20", "83.0", 'Control "quincenal", postura firme'],
        ["2026-11-05", "84.2", "Línea 1\nLínea 2"],
      ]
    );

    expect(csv).toBe(
      [
        'Fecha,"Medida, unidad",Notas',
        '2026-11-20,83.0,"Control ""quincenal"", postura firme"',
        '2026-11-05,84.2,"Línea 1\nLínea 2"',
      ].join("\n")
    );
  });

  it("handles carriage returns, Spanish accents, delta symbols, and empty row sets", () => {
    const headerOnly = buildEvolutionCsv(
      ["Fecha", "Cintura (cm)", "Δ vs anterior", "Clasificación"],
      []
    );
    expect(headerOnly).toBe("Fecha,Cintura (cm),Δ vs anterior,Clasificación");

    const withCrLf = buildEvolutionCsv(["Nota"], [["Texto\r\ncon salto"]]);
    expect(withCrLf).toBe('Nota\n"Texto\r\ncon salto"');
  });

  it("returns empty string when both headers and rows are empty and sanitizes non-finite numbers", () => {
    expect(buildEvolutionCsv([], [])).toBe("");
    const withNaN = buildEvolutionCsv(["Valor", "Delta"], [[Number.NaN, 0]]);
    expect(withNaN).toBe("Valor,Delta\n,0");
  });

  it("aggregates longitudinal nutrition & hydration series with deltas and exports valid CSV", () => {
    const logs: NutritionLogEntry[] = [
      {
        id: "n-1",
        date: "2026-11-15",
        mealSlot: "lunch",
        foodName: "Pechuga de pollo cocida",
        source: "usda_base",
        grams: 200,
        portionLabel: "1 plato",
        kcal: 330,
        proteinG: 62,
        carbsG: 0,
        fatG: 7.2,
        timestamp: "2026-11-15T13:00:00Z",
      },
      {
        id: "n-2",
        date: "2026-11-28",
        mealSlot: "breakfast",
        foodName: "Huevos revueltos",
        source: "usda_base",
        grams: 150,
        portionLabel: "3 u",
        kcal: 233,
        proteinG: 18.9,
        carbsG: 1.7,
        fatG: 15.9,
        timestamp: "2026-11-28T08:30:00Z",
      },
      {
        id: "n-3",
        date: "2026-11-28",
        mealSlot: "dinner",
        foodName: "Salmón rosado cocido",
        source: "usda_base",
        grams: 300,
        portionLabel: "2 postas",
        kcal: 618,
        proteinG: 66.3,
        carbsG: 0,
        fatG: 37.2,
        timestamp: "2026-11-28T21:00:00Z",
      },
    ];

    const dates = ["2026-11-15", "2026-11-28"];
    const targets = calculateAdaptiveNutritionTargets({
      intent: "recomp",
      trainedToday: false,
    });

    const dailySummaries = dates.map((d) => {
      const s = summarizeDailyNutrition(logs, d);
      return {
        date: d,
        proteinG: s.proteinG,
        kcal: s.kcal,
        mealCount: s.mealCount,
        medal: evaluateDailyNutritionMedal({
          kcal: s.kcal,
          proteinG: s.proteinG,
          entryCount: s.logsForDay.length,
          targets,
        }),
      };
    });

    const windowed = filterByDayWindow(
      dailySummaries,
      (d) => d.date,
      "2026-12-01",
      28
    );
    expect(windowed).toHaveLength(2);

    const proteinSeries = computeSeriesWithDeltas(
      windowed,
      (d) => d.date,
      (d) => d.proteinG
    );
    expect(proteinSeries[0]?.value).toBe(62);
    expect(proteinSeries[0]?.deltaFromPrev).toBeNull();
    expect(proteinSeries[1]?.value).toBe(85.2);
    expect(proteinSeries[1]?.deltaFromPrev).toBe(23.2);
    expect(proteinSeries[1]?.item.medal).toBe("bronze");

    const waterEntries = Object.entries({
      "2026-10-01": 2100,
      "2026-11-25": 2400,
      "2026-11-30": 2750,
    }).map(([date, ml]) => ({ date, ml }));

    const water28d = filterByDayWindow(
      waterEntries,
      (w) => w.date,
      "2026-12-01",
      28
    );
    expect(water28d).toHaveLength(2);
    const waterSeries = computeSeriesWithDeltas(
      water28d,
      (w) => w.date,
      (w) => w.ml
    );
    expect(waterSeries[1]?.deltaFromPrev).toBe(350);

    const csv = buildEvolutionCsv(
      ["Fecha", "Proteína diaria (g)", "Δ vs anterior", "Comidas y medalla"],
      [...proteinSeries].reverse().map((row) => [
        row.date,
        `${row.value} g`,
        row.deltaFromPrev === null ? "Inicio" : `+${row.deltaFromPrev} g`,
        `${row.item.mealCount} comidas (${row.item.medal ?? "sin medalla"})`,
      ])
    );
    expect(csv).toContain("Fecha,Proteína diaria (g),Δ vs anterior,Comidas y medalla");
    expect(csv).toContain("2026-11-28,85.2 g,+23.2 g,2 comidas (bronze)");
  });
});
