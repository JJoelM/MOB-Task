import {
  AdaptiveNutritionTargets,
  AppLocale,
  BodyMeasurementSnapshot,
  FoodCatalogItem,
  MealSlot,
  MedalTier,
  NutritionGoalIntent,
  NutritionLogEntry,
  NutritionPortionPreset,
  NutritionQuickCombo,
} from "@/types/mob";
import {
  ARGENFOODS_BASE_FOODS,
  CURATED_ARGENFOODS_SEEDS,
} from "@/lib/argenfoods-catalog";

export { ARGENFOODS_BASE_FOODS };

export const MEAL_SLOT_META: Record<MealSlot, { label: string; hint: string }> = {
  breakfast: {
    label: "Desayuno",
    hint: "Arranque energético y proteína temprana",
  },
  lunch: {
    label: "Almuerzo",
    hint: "Comida principal para sostener la tarde",
  },
  snack: {
    label: "Merienda / Snack",
    hint: "Puente saciante o pre/post-entreno",
  },
  dinner: {
    label: "Cena",
    hint: "Recuperación tranquila y cierre del día",
  },
};

export const NUTRITION_INTENT_META: Record<
  NutritionGoalIntent,
  { label: string; summary: string }
> = {
  recomp: {
    label: "Mantener / Recomponer",
    summary:
      "Energía de mantenimiento flexible (±10%) con proteína sólida para sostener músculo y vitalidad.",
  },
  cut: {
    label: "Definición suave",
    summary:
      "Déficit moderado (-14%) sin hambre extrema y proteína reforzada para cuidar tu masa magra.",
  },
  bulk: {
    label: "Ganar masa",
    summary:
      "Superávit limpio (+10%) orientado a recuperación y progreso real de fuerza.",
  },
};

interface CuratedUsdaSeed {
  item: FoodCatalogItem;
  synonyms: string[];
}

const CURATED_USDA_SEEDS: CuratedUsdaSeed[] = [
  // ======================== PROTEÍNAS ========================
  {
    item: {
      id: "usda-chicken-breast",
      source: "usda_base",
      externalId: "171477",
      name: "Pechuga de pollo cocida",
      kcalPer100g: 165,
      proteinPer100g: 31.0,
      carbsPer100g: 0,
      fatPer100g: 3.6,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 filete mediano", grams: 160 },
        { label: "1 plato / porción", grams: 200 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["pollo", "pechuga", "suprema", "ave", "grillada", "plancha"],
  },
  {
    item: {
      id: "usda-whole-egg",
      source: "usda_base",
      externalId: "173424",
      name: "Huevo entero cocido / revuelto",
      kcalPer100g: 155,
      proteinPer100g: 12.6,
      carbsPer100g: 1.1,
      fatPer100g: 10.6,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 unidad", grams: 50 },
        { label: "2 unidades", grams: 100 },
        { label: "3 unidades", grams: 150 },
      ],
    },
    synonyms: ["huevo", "huevos", "revueltos", "duro", "omelette"],
  },
  {
    item: {
      id: "usda-egg-whites",
      source: "usda_base",
      externalId: "172184",
      name: "Claras de huevo",
      kcalPer100g: 52,
      proteinPer100g: 10.9,
      carbsPer100g: 0.7,
      fatPer100g: 0.2,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 clara", grams: 33 },
        { label: "3 claras", grams: 100 },
        { label: "1 taza", grams: 240 },
      ],
    },
    synonyms: ["claras", "clara", "huevo", "albumina"],
  },
  {
    item: {
      id: "usda-lean-beef",
      source: "usda_base",
      externalId: "174032",
      name: "Carne vacuna magra cocida",
      kcalPer100g: 201,
      proteinPer100g: 28.7,
      carbsPer100g: 0,
      fatPer100g: 8.8,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 bife mediano", grams: 160 },
        { label: "1 plato / porción", grams: 200 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["carne", "vacuna", "res", "bife", "lomo", "nalga", "peceto", "ternera"],
  },
  {
    item: {
      id: "usda-tuna-water",
      source: "usda_base",
      externalId: "175158",
      name: "Atún al natural (escurrido)",
      kcalPer100g: 116,
      proteinPer100g: 25.5,
      carbsPer100g: 0,
      fatPer100g: 0.8,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 lata escurrida", grams: 120 },
        { label: "1/2 lata", grams: 60 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["atun", "lata", "pescado", "natural"],
  },
  {
    item: {
      id: "usda-white-fish",
      source: "usda_base",
      externalId: "171956",
      name: "Merluza / Pescado blanco cocido",
      kcalPer100g: 105,
      proteinPer100g: 22.8,
      carbsPer100g: 0,
      fatPer100g: 1.3,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 filete", grams: 170 },
        { label: "1 plato / porción", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["merluza", "pescado", "blanco", "tilapia", "lenguado", "abadejo"],
  },
  {
    item: {
      id: "usda-salmon",
      source: "usda_base",
      externalId: "175168",
      name: "Salmón rosado cocido",
      kcalPer100g: 206,
      proteinPer100g: 22.1,
      carbsPer100g: 0,
      fatPer100g: 12.4,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 posta / filete", grams: 150 },
        { label: "1 plato / porción", grams: 180 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["salmon", "pescado", "trucha", "omega"],
  },
  {
    item: {
      id: "usda-greek-yogurt",
      source: "usda_base",
      externalId: "170903",
      name: "Yogur griego natural descremado",
      kcalPer100g: 59,
      proteinPer100g: 10.2,
      carbsPer100g: 3.6,
      fatPer100g: 0.4,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 pote", grams: 180 },
        { label: "1 taza", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["yogur", "yogurt", "griego", "skyr"],
  },
  {
    item: {
      id: "usda-plain-yogurt",
      source: "usda_base",
      externalId: "171284",
      name: "Yogur natural sin azúcar",
      kcalPer100g: 63,
      proteinPer100g: 5.3,
      carbsPer100g: 7.0,
      fatPer100g: 1.6,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 pote", grams: 190 },
        { label: "1 taza", grams: 240 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["yogur", "yogurt", "natural", "firme", "bebible"],
  },
  {
    item: {
      id: "usda-fresh-cheese",
      source: "usda_base",
      externalId: "173417",
      name: "Queso fresco magro / Port Salut light",
      kcalPer100g: 198,
      proteinPer100g: 21.5,
      carbsPer100g: 2.8,
      fatPer100g: 11.2,
      fiberPer100g: 0,
      nutriScore: "b",
      portions: [
        { label: "1 feta gruesa", grams: 40 },
        { label: "2 fetas", grams: 75 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["queso", "fresco", "magro", "port salut", "cremoso", "ricota", "panela", "cuartirolo"],
  },
  {
    item: {
      id: "usda-skim-milk",
      source: "usda_base",
      externalId: "171269",
      name: "Leche descremada",
      kcalPer100g: 35,
      proteinPer100g: 3.4,
      carbsPer100g: 5.0,
      fatPer100g: 0.2,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 taza / vaso", grams: 250 },
        { label: "1/2 taza (cortado)", grams: 120 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["leche", "descremada", "desnatada", "vaso"],
  },
  {
    item: {
      id: "usda-whey-protein",
      source: "usda_base",
      externalId: "173177",
      name: "Proteína Whey en polvo",
      kcalPer100g: 382,
      proteinPer100g: 78.0,
      carbsPer100g: 8.2,
      fatPer100g: 4.5,
      fiberPer100g: 0,
      nutriScore: "a",
      portions: [
        { label: "1 scoop", grams: 30 },
        { label: "1.5 scoops", grams: 45 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["whey", "proteina", "suero", "scoop", "batido", "shake"],
  },
  {
    item: {
      id: "usda-lentils",
      source: "usda_base",
      externalId: "172421",
      name: "Lentejas cocidas",
      kcalPer100g: 116,
      proteinPer100g: 9.0,
      carbsPer100g: 20.1,
      fatPer100g: 0.4,
      fiberPer100g: 7.9,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 198 },
        { label: "1 plato / porción", grams: 240 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["lentejas", "legumbres", "guiso"],
  },
  {
    item: {
      id: "usda-chickpeas",
      source: "usda_base",
      externalId: "173757",
      name: "Garbanzos cocidos",
      kcalPer100g: 164,
      proteinPer100g: 8.9,
      carbsPer100g: 27.4,
      fatPer100g: 2.6,
      fiberPer100g: 7.6,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 164 },
        { label: "1 plato / porción", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["garbanzos", "legumbres", "porotos", "frijoles"],
  },
  {
    item: {
      id: "usda-firm-tofu",
      source: "usda_base",
      externalId: "172475",
      name: "Tofu firme",
      kcalPer100g: 144,
      proteinPer100g: 17.3,
      carbsPer100g: 2.8,
      fatPer100g: 8.7,
      fiberPer100g: 2.3,
      nutriScore: "a",
      portions: [
        { label: "1 bloque / porción", grams: 150 },
        { label: "1/2 taza en cubos", grams: 120 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["tofu", "soja", "soya", "vegetal"],
  },
  {
    item: {
      id: "usda-lean-ham",
      source: "usda_base",
      externalId: "174568",
      name: "Jamón cocido natural magro",
      kcalPer100g: 107,
      proteinPer100g: 18.8,
      carbsPer100g: 1.5,
      fatPer100g: 2.9,
      fiberPer100g: 0,
      nutriScore: "b",
      portions: [
        { label: "2 fetas", grams: 50 },
        { label: "4 fetas", grams: 100 },
        { label: "1 feta", grams: 25 },
      ],
    },
    synonyms: ["jamon", "pavo", "lomito", "fiambre", "fetas"],
  },

  // ======================== CARBOHIDRATOS Y GRANOS ========================
  {
    item: {
      id: "usda-white-rice",
      source: "usda_base",
      externalId: "168878",
      name: "Arroz blanco cocido",
      kcalPer100g: 130,
      proteinPer100g: 2.7,
      carbsPer100g: 28.2,
      fatPer100g: 0.3,
      fiberPer100g: 0.4,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 160 },
        { label: "1 plato / porción", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["arroz", "blanco", "grano", "guarnicion"],
  },
  {
    item: {
      id: "usda-brown-rice",
      source: "usda_base",
      externalId: "169704",
      name: "Arroz integral cocido",
      kcalPer100g: 112,
      proteinPer100g: 2.6,
      carbsPer100g: 23.5,
      fatPer100g: 0.9,
      fiberPer100g: 1.8,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 150 },
        { label: "1 plato / porción", grams: 210 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["arroz", "integral", "yamani"],
  },
  {
    item: {
      id: "usda-rolled-oats",
      source: "usda_base",
      externalId: "173904",
      name: "Avena arrollada tradicional",
      kcalPer100g: 389,
      proteinPer100g: 16.9,
      carbsPer100g: 66.3,
      fatPer100g: 6.9,
      fiberPer100g: 10.6,
      nutriScore: "a",
      portions: [
        { label: "1/2 taza", grams: 40 },
        { label: "3 cdas colmadas", grams: 30 },
        { label: "1 taza", grams: 80 },
      ],
    },
    synonyms: ["avena", "arrollada", "hojuelas", "porridge"],
  },
  {
    item: {
      id: "usda-boiled-potato",
      source: "usda_base",
      externalId: "170030",
      name: "Papa cocida / al horno",
      kcalPer100g: 87,
      proteinPer100g: 1.9,
      carbsPer100g: 20.1,
      fatPer100g: 0.1,
      fiberPer100g: 1.8,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 170 },
        { label: "1 plato / porción", grams: 250 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["papa", "patata", "hervida", "pure", "horno"],
  },
  {
    item: {
      id: "usda-sweet-potato",
      source: "usda_base",
      externalId: "168483",
      name: "Batata / Boniato cocido",
      kcalPer100g: 90,
      proteinPer100g: 2.0,
      carbsPer100g: 20.7,
      fatPer100g: 0.1,
      fiberPer100g: 3.3,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 160 },
        { label: "1 plato / porción", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["batata", "boniato", "camote", "dulce"],
  },
  {
    item: {
      id: "usda-whole-wheat-bread",
      source: "usda_base",
      externalId: "172688",
      name: "Pan integral",
      kcalPer100g: 247,
      proteinPer100g: 13.0,
      carbsPer100g: 41.3,
      fatPer100g: 3.4,
      fiberPer100g: 7.0,
      nutriScore: "a",
      portions: [
        { label: "1 rebanada", grams: 30 },
        { label: "2 rebanadas (tostadas)", grams: 60 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["pan", "tostada", "tostadas", "integral", "molde", "salvado"],
  },
  {
    item: {
      id: "usda-cooked-pasta",
      source: "usda_base",
      externalId: "169736",
      name: "Pasta / Fideos cocidos",
      kcalPer100g: 158,
      proteinPer100g: 5.8,
      carbsPer100g: 30.9,
      fatPer100g: 0.9,
      fiberPer100g: 1.8,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 140 },
        { label: "1 plato / porción", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["pasta", "fideos", "tallarines", "espagueti", "macarrones"],
  },
  {
    item: {
      id: "usda-cooked-quinoa",
      source: "usda_base",
      externalId: "168917",
      name: "Quinoa cocida",
      kcalPer100g: 120,
      proteinPer100g: 4.4,
      carbsPer100g: 21.3,
      fatPer100g: 1.9,
      fiberPer100g: 2.8,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 185 },
        { label: "1 plato / porción", grams: 220 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["quinoa", "quinua", "grano"],
  },
  {
    item: {
      id: "usda-corn-tortilla",
      source: "usda_base",
      externalId: "175036",
      name: "Tortilla de maíz",
      kcalPer100g: 218,
      proteinPer100g: 5.7,
      carbsPer100g: 44.6,
      fatPer100g: 2.9,
      fiberPer100g: 6.3,
      nutriScore: "a",
      portions: [
        { label: "1 unidad", grams: 30 },
        { label: "2 unidades", grams: 60 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["tortilla", "maiz", "taco", "arepa", "rapidita"],
  },
  {
    item: {
      id: "usda-wheat-tortilla",
      source: "usda_base",
      externalId: "175037",
      name: "Tortilla de trigo / Fajita",
      kcalPer100g: 297,
      proteinPer100g: 8.2,
      carbsPer100g: 49.4,
      fatPer100g: 7.1,
      fiberPer100g: 3.3,
      nutriScore: "b",
      portions: [
        { label: "1 unidad mediana", grams: 45 },
        { label: "2 unidades", grams: 90 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["tortilla", "trigo", "fajita", "wrap", "rapidita"],
  },

  // ======================== GRASAS SALUDABLES ========================
  {
    item: {
      id: "usda-avocado",
      source: "usda_base",
      externalId: "171705",
      name: "Palta / Aguacate",
      kcalPer100g: 160,
      proteinPer100g: 2.0,
      carbsPer100g: 8.5,
      fatPer100g: 14.7,
      fiberPer100g: 6.7,
      nutriScore: "a",
      portions: [
        { label: "1/2 unidad", grams: 75 },
        { label: "1 unidad chica", grams: 140 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["palta", "aguacate", "guacamole"],
  },
  {
    item: {
      id: "usda-olive-oil",
      source: "usda_base",
      externalId: "171413",
      name: "Aceite de oliva extra virgen",
      kcalPer100g: 884,
      proteinPer100g: 0,
      carbsPer100g: 0,
      fatPer100g: 100.0,
      fiberPer100g: 0,
      nutriScore: "b",
      portions: [
        { label: "1 cdita", grams: 5 },
        { label: "1 cda", grams: 13 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["aceite", "oliva", "aove", "cucharada"],
  },
  {
    item: {
      id: "usda-peanuts",
      source: "usda_base",
      externalId: "172430",
      name: "Maní / Cacahuate tostado sin sal",
      kcalPer100g: 587,
      proteinPer100g: 24.4,
      carbsPer100g: 21.3,
      fatPer100g: 49.7,
      fiberPer100g: 8.4,
      nutriScore: "a",
      portions: [
        { label: "1 puñado", grams: 28 },
        { label: "1 cda", grams: 15 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["mani", "cacahuate", "cacahuete", "frutos secos"],
  },
  {
    item: {
      id: "usda-almonds",
      source: "usda_base",
      externalId: "170567",
      name: "Almendras naturales",
      kcalPer100g: 579,
      proteinPer100g: 21.2,
      carbsPer100g: 21.6,
      fatPer100g: 49.9,
      fiberPer100g: 12.5,
      nutriScore: "a",
      portions: [
        { label: "1 puñado (20 u.)", grams: 28 },
        { label: "10 unidades", grams: 14 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["almendras", "frutos secos", "mix"],
  },
  {
    item: {
      id: "usda-walnuts",
      source: "usda_base",
      externalId: "170187",
      name: "Nueces peladas",
      kcalPer100g: 654,
      proteinPer100g: 15.2,
      carbsPer100g: 13.7,
      fatPer100g: 65.2,
      fiberPer100g: 6.7,
      nutriScore: "a",
      portions: [
        { label: "1 puñado (7 mariposas)", grams: 28 },
        { label: "3 mariposas", grams: 12 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["nueces", "nuez", "frutos secos"],
  },
  {
    item: {
      id: "usda-peanut-butter",
      source: "usda_base",
      externalId: "172470",
      name: "Mantequilla / Pasta de maní natural",
      kcalPer100g: 588,
      proteinPer100g: 25.1,
      carbsPer100g: 20.0,
      fatPer100g: 50.4,
      fiberPer100g: 6.0,
      nutriScore: "a",
      portions: [
        { label: "1 cda", grams: 16 },
        { label: "2 cdas", grams: 32 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["mantequilla", "pasta", "crema", "mani", "cacahuate"],
  },

  // ======================== FRUTAS Y VEGETALES ========================
  {
    item: {
      id: "usda-banana",
      source: "usda_base",
      externalId: "173944",
      name: "Banana / Plátano",
      kcalPer100g: 89,
      proteinPer100g: 1.1,
      carbsPer100g: 22.8,
      fatPer100g: 0.3,
      fiberPer100g: 2.6,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 118 },
        { label: "1 unidad grande", grams: 140 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["banana", "platano", "cambur", "banano", "fruta"],
  },
  {
    item: {
      id: "usda-apple",
      source: "usda_base",
      externalId: "171688",
      name: "Manzana fresca",
      kcalPer100g: 52,
      proteinPer100g: 0.3,
      carbsPer100g: 13.8,
      fatPer100g: 0.2,
      fiberPer100g: 2.4,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 180 },
        { label: "1 unidad chica", grams: 140 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["manzana", "roja", "verde", "fruta"],
  },
  {
    item: {
      id: "usda-orange",
      source: "usda_base",
      externalId: "169097",
      name: "Naranja fresca",
      kcalPer100g: 47,
      proteinPer100g: 0.9,
      carbsPer100g: 11.8,
      fatPer100g: 0.1,
      fiberPer100g: 2.4,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 140 },
        { label: "2 unidades", grams: 280 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["naranja", "mandarina", "citrico", "fruta"],
  },
  {
    item: {
      id: "usda-strawberries",
      source: "usda_base",
      externalId: "167762",
      name: "Frutillas / Fresas",
      kcalPer100g: 32,
      proteinPer100g: 0.7,
      carbsPer100g: 7.7,
      fatPer100g: 0.3,
      fiberPer100g: 2.0,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 150 },
        { label: "1 puñado (8 u.)", grams: 100 },
        { label: "200 g", grams: 200 },
      ],
    },
    synonyms: ["frutillas", "fresas", "frutos rojos", "fruta"],
  },
  {
    item: {
      id: "usda-blueberries",
      source: "usda_base",
      externalId: "171711",
      name: "Arándanos frescos",
      kcalPer100g: 57,
      proteinPer100g: 0.7,
      carbsPer100g: 14.5,
      fatPer100g: 0.3,
      fiberPer100g: 2.4,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 148 },
        { label: "1 puñado", grams: 75 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["arandanos", "blueberries", "frutos rojos", "fruta"],
  },
  {
    item: {
      id: "usda-broccoli",
      source: "usda_base",
      externalId: "170379",
      name: "Brócoli cocido al vapor",
      kcalPer100g: 35,
      proteinPer100g: 2.4,
      carbsPer100g: 7.2,
      fatPer100g: 0.4,
      fiberPer100g: 3.3,
      nutriScore: "a",
      portions: [
        { label: "1 taza", grams: 156 },
        { label: "1 plato / guarnición", grams: 200 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["brocoli", "coliflor", "verdura", "vegetales"],
  },
  {
    item: {
      id: "usda-spinach",
      source: "usda_base",
      externalId: "168462",
      name: "Espinaca / Hojas verdes",
      kcalPer100g: 23,
      proteinPer100g: 2.9,
      carbsPer100g: 3.6,
      fatPer100g: 0.4,
      fiberPer100g: 2.2,
      nutriScore: "a",
      portions: [
        { label: "1 plato de ensalada", grams: 90 },
        { label: "1 taza", grams: 45 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["espinaca", "hojas verdes", "lechuga", "rucula", "acelga", "ensalada"],
  },
  {
    item: {
      id: "usda-tomato",
      source: "usda_base",
      externalId: "170457",
      name: "Tomate fresco",
      kcalPer100g: 18,
      proteinPer100g: 0.9,
      carbsPer100g: 3.9,
      fatPer100g: 0.2,
      fiberPer100g: 1.2,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 125 },
        { label: "1 plato en rodajas", grams: 180 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["tomate", "jitomate", "cherry", "ensalada"],
  },
  {
    item: {
      id: "usda-carrot",
      source: "usda_base",
      externalId: "170393",
      name: "Zanahoria rallada / cocida",
      kcalPer100g: 41,
      proteinPer100g: 0.9,
      carbsPer100g: 9.6,
      fatPer100g: 0.2,
      fiberPer100g: 2.8,
      nutriScore: "a",
      portions: [
        { label: "1 unidad mediana", grams: 80 },
        { label: "1 taza rallada", grams: 110 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["zanahoria", "ensalada", "verdura"],
  },
  {
    item: {
      id: "usda-pumpkin",
      source: "usda_base",
      externalId: "168448",
      name: "Calabaza / Zapallo cocido",
      kcalPer100g: 26,
      proteinPer100g: 1.0,
      carbsPer100g: 6.5,
      fatPer100g: 0.1,
      fiberPer100g: 1.1,
      nutriScore: "a",
      portions: [
        { label: "1 taza en cubos / puré", grams: 200 },
        { label: "1 plato / porción", grams: 260 },
        { label: "100 g", grams: 100 },
      ],
    },
    synonyms: ["calabaza", "zapallo", "anco", "cabutia", "pure"],
  },
];

const USDA_ENGLISH_OVERLAY: Record<
  string,
  {
    nameEn: string;
    portionsEn: NutritionPortionPreset[];
    enSynonyms: string[];
  }
> = {
  "usda-chicken-breast": {
    nameEn: "Cooked chicken breast",
    portionsEn: [
      { label: "1 medium fillet", grams: 160 },
      { label: "1 plate / serving", grams: 200 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["chicken breast", "chicken", "grilled chicken", "poultry"],
  },
  "usda-whole-egg": {
    nameEn: "Whole egg (boiled / scrambled)",
    portionsEn: [
      { label: "1 egg", grams: 50 },
      { label: "2 eggs", grams: 100 },
      { label: "3 eggs", grams: 150 },
    ],
    enSynonyms: ["egg", "eggs", "scrambled eggs", "boiled egg"],
  },
  "usda-egg-whites": {
    nameEn: "Egg whites",
    portionsEn: [
      { label: "1 white", grams: 33 },
      { label: "3 whites", grams: 100 },
      { label: "1 cup", grams: 240 },
    ],
    enSynonyms: ["egg whites", "egg white", "albumin"],
  },
  "usda-lean-beef": {
    nameEn: "Cooked lean beef",
    portionsEn: [
      { label: "1 medium steak", grams: 160 },
      { label: "1 plate / serving", grams: 200 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["lean beef", "beef steak", "beef"],
  },
  "usda-tuna-water": {
    nameEn: "Canned tuna in water (drained)",
    portionsEn: [
      { label: "1 drained can", grams: 120 },
      { label: "1/2 can", grams: 60 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["tuna", "canned tuna", "fish"],
  },
  "usda-white-fish": {
    nameEn: "Cooked hake / white fish",
    portionsEn: [
      { label: "1 fillet", grams: 170 },
      { label: "1 plate / serving", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["hake", "white fish", "cod", "tilapia", "fish"],
  },
  "usda-salmon": {
    nameEn: "Cooked pink salmon",
    portionsEn: [
      { label: "1 fillet", grams: 150 },
      { label: "1 plate / serving", grams: 180 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["salmon", "trout", "fish"],
  },
  "usda-greek-yogurt": {
    nameEn: "Non-fat plain Greek yogurt",
    portionsEn: [
      { label: "1 cup / pot", grams: 180 },
      { label: "1 large cup", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["greek yogurt", "yogurt", "skyr"],
  },
  "usda-plain-yogurt": {
    nameEn: "Unsweetened plain yogurt",
    portionsEn: [
      { label: "1 pot", grams: 190 },
      { label: "1 cup", grams: 240 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["plain yogurt", "natural yogurt", "yogurt"],
  },
  "usda-fresh-cheese": {
    nameEn: "Low-fat fresh cheese / Port Salut",
    portionsEn: [
      { label: "1 thick slice", grams: 40 },
      { label: "2 slices", grams: 75 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["fresh cheese", "light cheese", "port salut"],
  },
  "usda-skim-milk": {
    nameEn: "Skim milk",
    portionsEn: [
      { label: "1 glass / cup", grams: 250 },
      { label: "1/2 cup", grams: 120 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["skim milk", "milk", "nonfat milk"],
  },
  "usda-whey-protein": {
    nameEn: "Whey protein isolate / concentrate",
    portionsEn: [
      { label: "1 scoop", grams: 30 },
      { label: "1.5 scoops", grams: 45 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["whey protein", "protein powder", "scoop"],
  },
  "usda-lentils": {
    nameEn: "Cooked lentils",
    portionsEn: [
      { label: "1 cup", grams: 198 },
      { label: "1 bowl / serving", grams: 240 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["lentils", "legumes", "stew"],
  },
  "usda-chickpeas": {
    nameEn: "Cooked chickpeas",
    portionsEn: [
      { label: "1 cup", grams: 164 },
      { label: "1 bowl / serving", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["chickpeas", "garbanzo beans", "beans"],
  },
  "usda-firm-tofu": {
    nameEn: "Firm tofu",
    portionsEn: [
      { label: "1 block / serving", grams: 150 },
      { label: "1/2 diced cup", grams: 120 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["tofu", "soy"],
  },
  "usda-lean-ham": {
    nameEn: "Lean cooked ham",
    portionsEn: [
      { label: "2 slices", grams: 50 },
      { label: "4 slices", grams: 100 },
      { label: "1 slice", grams: 25 },
    ],
    enSynonyms: ["ham", "turkey ham", "deli slices"],
  },
  "usda-white-rice": {
    nameEn: "Cooked white rice",
    portionsEn: [
      { label: "1 cup", grams: 160 },
      { label: "1 plate / serving", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["white rice", "rice"],
  },
  "usda-brown-rice": {
    nameEn: "Cooked brown rice",
    portionsEn: [
      { label: "1 cup", grams: 150 },
      { label: "1 plate / serving", grams: 210 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["brown rice", "whole grain rice"],
  },
  "usda-rolled-oats": {
    nameEn: "Rolled oats / Oatmeal",
    portionsEn: [
      { label: "1/2 cup", grams: 40 },
      { label: "3 heaped tbsp", grams: 30 },
      { label: "1 cup", grams: 80 },
    ],
    enSynonyms: ["oats", "oatmeal", "rolled oats", "porridge"],
  },
  "usda-boiled-potato": {
    nameEn: "Boiled / baked potato",
    portionsEn: [
      { label: "1 medium potato", grams: 170 },
      { label: "1 plate / serving", grams: 250 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["potato", "baked potato", "boiled potato", "mashed potato"],
  },
  "usda-sweet-potato": {
    nameEn: "Cooked sweet potato",
    portionsEn: [
      { label: "1 medium sweet potato", grams: 160 },
      { label: "1 plate / serving", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["sweet potato", "yam"],
  },
  "usda-whole-wheat-bread": {
    nameEn: "Whole wheat bread",
    portionsEn: [
      { label: "1 slice", grams: 30 },
      { label: "2 slices (toast)", grams: 60 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["whole wheat bread", "toast", "bread"],
  },
  "usda-cooked-pasta": {
    nameEn: "Cooked pasta / noodles",
    portionsEn: [
      { label: "1 cup", grams: 140 },
      { label: "1 plate / serving", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["pasta", "spaghetti", "noodles"],
  },
  "usda-cooked-quinoa": {
    nameEn: "Cooked quinoa",
    portionsEn: [
      { label: "1 cup", grams: 185 },
      { label: "1 bowl / serving", grams: 220 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["quinoa", "grain"],
  },
  "usda-corn-tortilla": {
    nameEn: "Corn tortilla",
    portionsEn: [
      { label: "1 tortilla", grams: 30 },
      { label: "2 tortillas", grams: 60 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["corn tortilla", "taco"],
  },
  "usda-wheat-tortilla": {
    nameEn: "Flour tortilla / Wrap",
    portionsEn: [
      { label: "1 medium wrap", grams: 45 },
      { label: "2 wraps", grams: 90 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["flour tortilla", "wrap", "fajita"],
  },
  "usda-avocado": {
    nameEn: "Avocado",
    portionsEn: [
      { label: "1/2 avocado", grams: 75 },
      { label: "1 small avocado", grams: 140 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["avocado", "guacamole"],
  },
  "usda-olive-oil": {
    nameEn: "Extra virgin olive oil",
    portionsEn: [
      { label: "1 tsp", grams: 5 },
      { label: "1 tbsp", grams: 13 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["olive oil", "evoo", "oil"],
  },
  "usda-peanuts": {
    nameEn: "Unsalted roasted peanuts",
    portionsEn: [
      { label: "1 handful", grams: 28 },
      { label: "1 tbsp", grams: 15 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["peanuts", "peanut", "nuts"],
  },
  "usda-almonds": {
    nameEn: "Raw almonds",
    portionsEn: [
      { label: "1 handful (20 pcs)", grams: 28 },
      { label: "10 almonds", grams: 14 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["almonds", "almond", "nuts"],
  },
  "usda-walnuts": {
    nameEn: "Shelled walnuts",
    portionsEn: [
      { label: "1 handful (7 halves)", grams: 28 },
      { label: "3 halves", grams: 12 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["walnuts", "walnut", "nuts"],
  },
  "usda-peanut-butter": {
    nameEn: "Natural peanut butter",
    portionsEn: [
      { label: "1 tbsp", grams: 16 },
      { label: "2 tbsp", grams: 32 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["peanut butter", "nut butter"],
  },
  "usda-banana": {
    nameEn: "Banana",
    portionsEn: [
      { label: "1 medium banana", grams: 118 },
      { label: "1 large banana", grams: 140 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["banana", "plantain", "fruit"],
  },
  "usda-apple": {
    nameEn: "Fresh apple",
    portionsEn: [
      { label: "1 medium apple", grams: 180 },
      { label: "1 small apple", grams: 140 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["apple", "red apple", "green apple", "fruit"],
  },
  "usda-orange": {
    nameEn: "Fresh orange",
    portionsEn: [
      { label: "1 medium orange", grams: 140 },
      { label: "2 oranges", grams: 280 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["orange", "tangerine", "mandarin", "citrus"],
  },
  "usda-strawberries": {
    nameEn: "Fresh strawberries",
    portionsEn: [
      { label: "1 cup", grams: 150 },
      { label: "1 handful (8 pcs)", grams: 100 },
      { label: "200 g", grams: 200 },
    ],
    enSynonyms: ["strawberries", "strawberry", "berries"],
  },
  "usda-blueberries": {
    nameEn: "Fresh blueberries",
    portionsEn: [
      { label: "1 cup", grams: 148 },
      { label: "1 handful", grams: 75 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["blueberries", "blueberry", "berries"],
  },
  "usda-broccoli": {
    nameEn: "Steamed broccoli",
    portionsEn: [
      { label: "1 cup", grams: 156 },
      { label: "1 side plate", grams: 200 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["broccoli", "cauliflower", "vegetables"],
  },
  "usda-spinach": {
    nameEn: "Spinach / Leafy greens",
    portionsEn: [
      { label: "1 salad bowl", grams: 90 },
      { label: "1 cup", grams: 45 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["spinach", "lettuce", "arugula", "chard", "salad", "greens"],
  },
  "usda-tomato": {
    nameEn: "Fresh tomato",
    portionsEn: [
      { label: "1 medium tomato", grams: 125 },
      { label: "1 sliced plate", grams: 180 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["tomato", "cherry tomato", "salad"],
  },
  "usda-carrot": {
    nameEn: "Grated / cooked carrot",
    portionsEn: [
      { label: "1 medium carrot", grams: 80 },
      { label: "1 grated cup", grams: 110 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["carrot", "carrots", "vegetables"],
  },
  "usda-pumpkin": {
    nameEn: "Cooked squash / pumpkin",
    portionsEn: [
      { label: "1 cubed / mashed cup", grams: 200 },
      { label: "1 plate / serving", grams: 260 },
      { label: "100 g", grams: 100 },
    ],
    enSynonyms: ["pumpkin", "butternut squash", "squash"],
  },
};

const ENRICHED_USDA_SEEDS: CuratedUsdaSeed[] = CURATED_USDA_SEEDS.map(
  ({ item, synonyms }) => {
    const en = USDA_ENGLISH_OVERLAY[item.id];
    if (!en) return { item, synonyms };
    return {
      item: {
        ...item,
        nameEn: en.nameEn,
        portionsEn: en.portionsEn,
      },
      synonyms: [...synonyms, ...en.enSynonyms],
    };
  }
);

export const USDA_SPANISH_BASE_FOODS: FoodCatalogItem[] = ENRICHED_USDA_SEEDS.map(
  (entry) => entry.item
);

const ALL_CURATED_SEEDS: CuratedUsdaSeed[] = [
  ...ENRICHED_USDA_SEEDS,
  ...CURATED_ARGENFOODS_SEEDS,
];

export const LOCAL_FOOD_CATALOG: FoodCatalogItem[] = ALL_CURATED_SEEDS.map(
  (entry) => entry.item
);

export function localizeFoodCatalogItem(
  item: FoodCatalogItem,
  locale: AppLocale = "es"
): FoodCatalogItem {
  if (locale !== "en") return item;
  return {
    ...item,
    name: item.nameEn || item.name,
    portions:
      item.portionsEn && item.portionsEn.length > 0
        ? item.portionsEn
        : item.portions,
  };
}

function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INDEXED_LOCAL_CATALOG = ALL_CURATED_SEEDS.map(({ item, synonyms }) => {
  const normalizedNameEs = normalizeSearchText(item.name);
  const normalizedNameEn = normalizeSearchText(item.nameEn || "");
  const nameWords = `${normalizedNameEs} ${normalizedNameEn}`
    .split(" ")
    .filter(Boolean);
  const normalizedSynonyms = synonyms.map(normalizeSearchText);
  const fullSearchable = `${normalizedNameEs} ${normalizedNameEn} ${normalizedSynonyms.join(
    " "
  )}`;
  return {
    item,
    normalizedNameEs,
    normalizedNameEn,
    nameWords,
    normalizedSynonyms,
    fullSearchable,
  };
});

export function scaleFoodMacros(
  food: Pick<
    FoodCatalogItem,
    "kcalPer100g" | "proteinPer100g" | "carbsPer100g" | "fatPer100g"
  >,
  grams: number
): { kcal: number; proteinG: number; carbsG: number; fatG: number } {
  if (!Number.isFinite(grams) || grams <= 0) {
    return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  }
  const factor = grams / 100;
  return {
    kcal: Math.round(food.kcalPer100g * factor),
    proteinG: Number((food.proteinPer100g * factor).toFixed(1)),
    carbsG: Number((food.carbsPer100g * factor).toFixed(1)),
    fatG: Number((food.fatPer100g * factor).toFixed(1)),
  };
}

function buildComboItem(
  foodId: string,
  grams: number,
  portionLabel: string,
  locale: AppLocale = "es"
) {
  const found = LOCAL_FOOD_CATALOG.find((f) => f.id === foodId);
  if (!found) {
    throw new Error(`Missing base food: ${foodId}`);
  }
  const localized = localizeFoodCatalogItem(found, locale);
  const scaled = scaleFoodMacros(found, grams);
  return {
    foodName: localized.name,
    grams,
    portionLabel,
    ...scaled,
  };
}

export function getLocalizedDefaultCombos(
  locale: AppLocale = "es"
): NutritionQuickCombo[] {
  const isEn = locale === "en";
  return [
    {
      id: "combo-eggs-toast",
      title: isEn
        ? "Bitter mate + toast with cream cheese & eggs"
        : "Mate amargo + tostadas con queso untable y huevos",
      mealSlot: "breakfast",
      items: [
        buildComboItem(
          "usda-whole-egg",
          100,
          isEn ? "2 eggs" : "2 unidades",
          locale
        ),
        buildComboItem(
          "usda-whole-wheat-bread",
          60,
          isEn ? "2 slices (toast)" : "2 rebanadas (tostadas)",
          locale
        ),
        buildComboItem(
          "usda-fresh-cheese",
          40,
          isEn ? "1 slice / spread" : "1 feta / untada",
          locale
        ),
      ],
    },
    {
      id: "combo-milanesa-salad",
      title: isEn
        ? "Baked beef milanesa + tomato & avocado salad"
        : "Milanesa al horno + ensalada de tomate y palta",
      mealSlot: "lunch",
      items: [
        buildComboItem(
          "ar-milanesa-carne-horno",
          150,
          isEn ? "1 medium milanesa" : "1 milanesa mediana",
          locale
        ),
        buildComboItem(
          "usda-tomato",
          125,
          isEn ? "1 medium tomato" : "1 unidad mediana",
          locale
        ),
        buildComboItem(
          "usda-avocado",
          75,
          isEn ? "1/2 avocado" : "1/2 unidad",
          locale
        ),
      ],
    },
    {
      id: "combo-yogurt-oats",
      title: isEn
        ? "Plain yogurt + oats & banana"
        : "Yogur natural + avena y banana",
      mealSlot: "snack",
      items: [
        buildComboItem(
          "usda-greek-yogurt",
          180,
          isEn ? "1 pot" : "1 pote",
          locale
        ),
        buildComboItem(
          "usda-rolled-oats",
          40,
          isEn ? "1/2 cup" : "1/2 taza",
          locale
        ),
        buildComboItem(
          "usda-banana",
          118,
          isEn ? "1 medium banana" : "1 unidad mediana",
          locale
        ),
      ],
    },
    {
      id: "combo-chicken-rice",
      title: isEn
        ? "Grilled chicken breast + rice & squash"
        : "Pechuga grillada + arroz y zapallo",
      mealSlot: "dinner",
      items: [
        buildComboItem(
          "usda-chicken-breast",
          160,
          isEn ? "1 medium fillet" : "1 filete mediano",
          locale
        ),
        buildComboItem(
          "usda-white-rice",
          160,
          isEn ? "1 cup" : "1 taza",
          locale
        ),
        buildComboItem(
          "usda-pumpkin",
          200,
          isEn ? "1 cup mashed" : "1 taza en cubos / puré",
          locale
        ),
      ],
    },
  ];
}

export const DEFAULT_NUTRITION_COMBOS: NutritionQuickCombo[] =
  getLocalizedDefaultCombos("es");

export function searchLocalFoodCatalog(
  query: string,
  locale: AppLocale = "es",
  limit = 14
): FoodCatalogItem[] {
  const safeLimit = Math.max(1, Math.floor(limit));
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    // Show everyday Argentine & core staples upfront
    const curatedStarter = [
      ...CURATED_ARGENFOODS_SEEDS.slice(0, 6).map((s) => s.item),
      ...ENRICHED_USDA_SEEDS.slice(0, Math.max(6, safeLimit)).map((s) => s.item),
    ];
    return curatedStarter
      .slice(0, safeLimit)
      .map((item) => localizeFoodCatalogItem(item, locale));
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const scored: Array<{ item: FoodCatalogItem; score: number }> = [];

  for (const entry of INDEXED_LOCAL_CATALOG) {
    let allMatched = true;
    let score = 0;

    for (const token of tokens) {
      if (!entry.fullSearchable.includes(token)) {
        allMatched = false;
        break;
      }

      if (
        entry.normalizedNameEs.startsWith(token) ||
        (entry.normalizedNameEn && entry.normalizedNameEn.startsWith(token))
      ) {
        score += 46;
      } else if (entry.nameWords.some((w) => w === token)) {
        score += 40;
      } else if (entry.nameWords.some((w) => w.startsWith(token))) {
        score += 30;
      } else if (entry.normalizedSynonyms.some((s) => s === token)) {
        score += 36;
      } else if (entry.normalizedSynonyms.some((s) => s.startsWith(token))) {
        score += 24;
      } else {
        score += 12;
      }
    }

    if (allMatched) {
      scored.push({
        item: localizeFoodCatalogItem(entry.item, locale),
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, safeLimit).map((s) => s.item);
}

export function searchLocalUsdaCatalog(
  query: string,
  limit = 12
): FoodCatalogItem[] {
  return searchLocalFoodCatalog(query, "es", limit);
}

export function calculateAdaptiveNutritionTargets(params: {
  latestSnapshot?: BodyMeasurementSnapshot;
  intent: NutritionGoalIntent;
  trainedToday: boolean;
}): AdaptiveNutritionTargets {
  const { latestSnapshot, intent, trainedToday } = params;
  const referenceWeightKg =
    latestSnapshot?.weightKg && latestSnapshot.weightKg > 0
      ? latestSnapshot.weightKg
      : 75;

  const hasValidBodyFat =
    typeof latestSnapshot?.estimatedBodyFatPct === "number" &&
    Number.isFinite(latestSnapshot.estimatedBodyFatPct) &&
    latestSnapshot.estimatedBodyFatPct > 0 &&
    latestSnapshot.estimatedBodyFatPct < 70;

  const leanBodyMassKg = hasValidBodyFat
    ? Number(
        (
          referenceWeightKg *
          (1 - (latestSnapshot!.estimatedBodyFatPct as number) / 100)
        ).toFixed(1)
      )
    : undefined;

  // Katch-McArdle BMR when US Navy LBM is available; otherwise 22 kcal/kg fallback
  const bmr =
    leanBodyMassKg !== undefined
      ? 370 + 21.6 * leanBodyMassKg
      : referenceWeightKg * 22;

  const baseTdee = bmr * 1.42;
  const trainingBonusKcal = trainedToday ? 210 : 0;

  const intentFactor: Record<NutritionGoalIntent, number> = {
    recomp: 1.0,
    cut: 0.86,
    bulk: 1.1,
  };

  const adjustedKcal = (baseTdee + trainingBonusKcal) * intentFactor[intent];
  const kcalTarget = Math.round(adjustedKcal);
  const kcalMin = Math.round(kcalTarget * 0.9);
  const kcalMax = Math.round(kcalTarget * 1.1);

  const lbmProteinFactors: Record<NutritionGoalIntent, number> = {
    recomp: 2.0,
    cut: 2.2,
    bulk: 1.9,
  };
  const weightProteinFactors: Record<NutritionGoalIntent, number> = {
    recomp: 1.7,
    cut: 1.85,
    bulk: 1.65,
  };

  const proteinTargetG =
    leanBodyMassKg !== undefined
      ? Math.round(leanBodyMassKg * lbmProteinFactors[intent])
      : Math.round(referenceWeightKg * weightProteinFactors[intent]);

  const fatGuideG = Math.round((kcalTarget * 0.27) / 9);
  const carbsGuideG = Math.max(
    50,
    Math.round((kcalTarget - proteinTargetG * 4 - fatGuideG * 9) / 4)
  );
  const waterTargetMl =
    Math.round(referenceWeightKg * 35) + (trainedToday ? 450 : 0);

  return {
    intent,
    leanBodyMassKg,
    referenceWeightKg,
    trainedToday,
    trainingBonusKcal,
    kcalTarget,
    kcalMin,
    kcalMax,
    proteinTargetG,
    carbsGuideG,
    fatGuideG,
    waterTargetMl,
  };
}

export function summarizeDailyNutrition(
  logs: NutritionLogEntry[],
  dateKey: string
): {
  logsForDay: NutritionLogEntry[];
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  mealCount: number;
} {
  const logsForDay = logs.filter((entry) => entry.date === dateKey);
  let rawKcal = 0;
  let rawProtein = 0;
  let rawCarbs = 0;
  let rawFat = 0;
  const slots = new Set<MealSlot>();

  for (const entry of logsForDay) {
    rawKcal += Number(entry.kcal) || 0;
    rawProtein += Number(entry.proteinG) || 0;
    rawCarbs += Number(entry.carbsG) || 0;
    rawFat += Number(entry.fatG) || 0;
    slots.add(entry.mealSlot);
  }

  return {
    logsForDay,
    kcal: Math.round(rawKcal),
    proteinG: Number(rawProtein.toFixed(1)),
    carbsG: Number(rawCarbs.toFixed(1)),
    fatG: Number(rawFat.toFixed(1)),
    mealCount: slots.size,
  };
}

export function evaluateDailyNutritionMedal(params: {
  kcal: number;
  proteinG: number;
  entryCount: number;
  targets: AdaptiveNutritionTargets;
}): MedalTier | undefined {
  const { kcal, proteinG, entryCount, targets } = params;

  if (entryCount <= 0 && kcal <= 0 && proteinG <= 0) {
    return undefined;
  }

  if (
    proteinG >= targets.proteinTargetG * 0.9 &&
    kcal >= targets.kcalMin * 0.85 &&
    kcal <= targets.kcalMax * 1.08
  ) {
    return "gold";
  }

  if (
    proteinG >= targets.proteinTargetG * 0.7 ||
    (entryCount >= 2 &&
      kcal >= targets.kcalMin * 0.75 &&
      kcal <= targets.kcalMax * 1.15)
  ) {
    return "silver";
  }

  if (
    entryCount >= 1 &&
    (entryCount >= 2 ||
      proteinG >= targets.proteinTargetG * 0.4 ||
      kcal >= targets.kcalMin * 0.45)
  ) {
    return "bronze";
  }

  return undefined;
}
