import {
  AdaptiveNutritionTargets,
  BodyMeasurementSnapshot,
  FoodCatalogItem,
  MealSlot,
  MedalTier,
  NutritionGoalIntent,
  NutritionLogEntry,
  NutritionQuickCombo,
} from "@/types/mob";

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

export const USDA_SPANISH_BASE_FOODS: FoodCatalogItem[] = CURATED_USDA_SEEDS.map(
  (entry) => entry.item
);

function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INDEXED_USDA_CATALOG = CURATED_USDA_SEEDS.map(({ item, synonyms }) => {
  const normalizedName = normalizeSearchText(item.name);
  const nameWords = normalizedName.split(" ").filter(Boolean);
  const normalizedSynonyms = synonyms.map(normalizeSearchText);
  const fullSearchable = `${normalizedName} ${normalizedSynonyms.join(" ")}`;
  return {
    item,
    normalizedName,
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

function buildComboItem(foodId: string, grams: number, portionLabel: string) {
  const found = USDA_SPANISH_BASE_FOODS.find((f) => f.id === foodId);
  if (!found) {
    throw new Error(`Missing USDA base food: ${foodId}`);
  }
  const scaled = scaleFoodMacros(found, grams);
  return {
    foodName: found.name,
    grams,
    portionLabel,
    ...scaled,
  };
}

export const DEFAULT_NUTRITION_COMBOS: NutritionQuickCombo[] = [
  {
    id: "combo-eggs-toast",
    title: "Huevos revueltos + tostada integral",
    mealSlot: "breakfast",
    items: [
      buildComboItem("usda-whole-egg", 100, "2 unidades"),
      buildComboItem("usda-whole-wheat-bread", 60, "2 rebanadas (tostadas)"),
      buildComboItem("usda-olive-oil", 5, "1 cdita"),
    ],
  },
  {
    id: "combo-chicken-rice",
    title: "Pechuga grillada + arroz y ensalada",
    mealSlot: "lunch",
    items: [
      buildComboItem("usda-chicken-breast", 160, "1 filete mediano"),
      buildComboItem("usda-white-rice", 160, "1 taza"),
      buildComboItem("usda-tomato", 125, "1 unidad mediana"),
      buildComboItem("usda-olive-oil", 7, "1 cda chica"),
    ],
  },
  {
    id: "combo-yogurt-oats",
    title: "Yogur natural + avena y banana",
    mealSlot: "snack",
    items: [
      buildComboItem("usda-greek-yogurt", 180, "1 pote"),
      buildComboItem("usda-rolled-oats", 40, "1/2 taza"),
      buildComboItem("usda-banana", 118, "1 unidad mediana"),
    ],
  },
  {
    id: "combo-tuna-avocado",
    title: "Atún al natural + palta y arroz",
    mealSlot: "dinner",
    items: [
      buildComboItem("usda-tuna-water", 120, "1 lata escurrida"),
      buildComboItem("usda-avocado", 75, "1/2 unidad"),
      buildComboItem("usda-brown-rice", 150, "1 taza"),
    ],
  },
];

export function searchLocalUsdaCatalog(
  query: string,
  limit = 12
): FoodCatalogItem[] {
  const safeLimit = Math.max(1, Math.floor(limit));
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return USDA_SPANISH_BASE_FOODS.slice(0, safeLimit);
  }

  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const scored: Array<{ item: FoodCatalogItem; score: number }> = [];

  for (const entry of INDEXED_USDA_CATALOG) {
    let allMatched = true;
    let score = 0;

    for (const token of tokens) {
      if (!entry.fullSearchable.includes(token)) {
        allMatched = false;
        break;
      }

      if (entry.normalizedName.startsWith(token)) {
        score += 45;
      } else if (entry.nameWords.some((w) => w === token)) {
        score += 40;
      } else if (entry.nameWords.some((w) => w.startsWith(token))) {
        score += 30;
      } else if (entry.normalizedSynonyms.some((s) => s === token)) {
        score += 35;
      } else if (entry.normalizedSynonyms.some((s) => s.startsWith(token))) {
        score += 24;
      } else {
        score += 12;
      }
    }

    if (allMatched) {
      scored.push({ item: entry.item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, safeLimit).map((s) => s.item);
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
