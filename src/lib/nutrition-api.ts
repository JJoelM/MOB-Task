import {
  AppLocale,
  FoodCatalogItem,
  NutritionPortionPreset,
} from "@/types/mob";

export const MOB_NUTRITION_USER_AGENT =
  "MOB-HabitTracker/1.0 (https://github.com/JJoelM/MOB-Task)";

export interface NutritionSearchApiResponse {
  items: FoodCatalogItem[];
  sourceUsed: string;
  message?: string;
}

export interface NormalizeOpenFoodFactsOptions {
  fromArgentinaNode?: boolean;
}

const BARCODE_DIGITS_REGEX = /^\d{8,14}$/;
const KJ_PER_KCAL = 4.184;

const ARGENTINE_BRANDS_NORMALIZED = [
  "la serenisima",
  "sancor",
  "ilolay",
  "tregar",
  "milkaut",
  "arcor",
  "bagley",
  "terrabusi",
  "granix",
  "havanna",
  "cachafaz",
  "guaymallen",
  "jorgito",
  "capitan del espacio",
  "marolio",
  "lucchetti",
  "matarazzo",
  "fargo",
  "lactal",
  "playadito",
  "taragui",
  "rosamonte",
  "cbse",
  "la merced",
  "paty",
  "paladini",
  "casancrem",
  "finlandia",
  "ser",
  "gallo",
  "natura",
  "cocinero",
  "paulina",
  "aguila",
  "cofler",
] as const;

const ARGENTINE_BRAND_PATTERNS = ARGENTINE_BRANDS_NORMALIZED.map(
  (brand) =>
    new RegExp(
      `(?:^|[^a-z0-9])${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z0-9])`
    )
);

function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function firstNonEmptyString(...candidates: unknown[]): string {
  for (const candidate of candidates) {
    if (typeof candidate === "string") {
      const trimmed = candidate.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  }
  return "";
}

function roundMacroGrams(value: number): number {
  return Number(value.toFixed(1));
}

function slugifyFoodId(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "item"
  );
}

function parseNutriScore(rawGrade: unknown): FoodCatalogItem["nutriScore"] {
  if (typeof rawGrade !== "string") return undefined;
  const normalized = rawGrade.trim().toLowerCase();
  if (
    normalized === "a" ||
    normalized === "b" ||
    normalized === "c" ||
    normalized === "d" ||
    normalized === "e"
  ) {
    return normalized;
  }
  return undefined;
}

function isArgentineBrand(brand?: string): boolean {
  if (!brand) return false;
  const normalized = normalizeSearchText(brand);
  if (!normalized) return false;
  return ARGENTINE_BRAND_PATTERNS.some((pattern) => pattern.test(normalized));
}

function hasArgentineCountryTag(rawCountriesTags: unknown): boolean {
  const rawList: unknown[] = Array.isArray(rawCountriesTags)
    ? rawCountriesTags
    : typeof rawCountriesTags === "string"
      ? rawCountriesTags.split(",")
      : [];

  for (const entry of rawList) {
    if (typeof entry !== "string") continue;
    const normalized = normalizeSearchText(entry);
    if (
      normalized === "ar" ||
      normalized === "en:ar" ||
      normalized === "es:ar" ||
      normalized === "argentina" ||
      normalized === "en:argentina" ||
      normalized.endsWith(":argentina")
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Trims whitespace/hyphens and validates 8 to 14 ASCII digits (EAN-8, UPC-A, EAN-13, GTIN-14),
 * strictly preserving leading zeros.
 */
export function sanitizeBarcode(raw: string): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const cleaned = raw.trim().replace(/[\s-]+/g, "");
  if (!BARCODE_DIGITS_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Detects GS1 Argentina barcodes (prefix `779`, e.g. EAN-13 `779xxxxxxxxxx` or 8-14 digit variants).
 */
export function isArgentineBarcode(barcode?: string): boolean {
  if (!barcode) return false;
  const cleaned = sanitizeBarcode(barcode);
  if (!cleaned) return false;
  return /^779\d{10}$/.test(cleaned) || cleaned.startsWith("779");
}

/**
 * Normalizes a raw Open Food Facts product payload into a clean FoodCatalogItem.
 * Rejects products with missing names, negative macros, or empty/non-numeric nutriments.
 */
export function normalizeOpenFoodFactsProduct(
  rawProduct: Record<string, unknown>,
  options?: NormalizeOpenFoodFactsOptions
): FoodCatalogItem | null {
  if (!rawProduct || typeof rawProduct !== "object" || Array.isArray(rawProduct)) {
    return null;
  }

  const name = firstNonEmptyString(
    rawProduct.product_name_es,
    rawProduct.product_name,
    rawProduct.generic_name,
    rawProduct.generic_name_es,
    rawProduct.product_name_en,
    rawProduct.generic_name_en
  );
  if (!name) {
    return null;
  }

  const nameEn =
    firstNonEmptyString(
      rawProduct.product_name_en,
      rawProduct.generic_name_en
    ) || undefined;

  const rawNutriments = rawProduct.nutriments;
  if (
    !rawNutriments ||
    typeof rawNutriments !== "object" ||
    Array.isArray(rawNutriments)
  ) {
    return null;
  }

  const nutriments = rawNutriments as Record<string, unknown>;
  const rawKcal = parseFiniteNumber(nutriments["energy-kcal_100g"]);
  const rawKj = parseFiniteNumber(nutriments["energy-kj_100g"]);
  const rawProtein = parseFiniteNumber(nutriments["proteins_100g"]);
  const rawCarbs = parseFiniteNumber(nutriments["carbohydrates_100g"]);
  const rawFat = parseFiniteNumber(nutriments["fat_100g"]);
  const rawFiber = parseFiniteNumber(nutriments["fiber_100g"]);

  const hasAnyNumericMacro =
    rawKcal !== null ||
    rawKj !== null ||
    rawProtein !== null ||
    rawCarbs !== null ||
    rawFat !== null;

  if (!hasAnyNumericMacro) {
    return null;
  }

  // Reject any negative macro values
  if (
    (rawKcal !== null && rawKcal < 0) ||
    (rawKj !== null && rawKj < 0) ||
    (rawProtein !== null && rawProtein < 0) ||
    (rawCarbs !== null && rawCarbs < 0) ||
    (rawFat !== null && rawFat < 0) ||
    (rawFiber !== null && rawFiber < 0)
  ) {
    return null;
  }

  const proteinPer100g = roundMacroGrams(rawProtein ?? 0);
  const carbsPer100g = roundMacroGrams(rawCarbs ?? 0);
  const fatPer100g = roundMacroGrams(rawFat ?? 0);

  const computedKcal =
    rawKcal !== null
      ? Math.round(rawKcal)
      : rawKj !== null
        ? Math.round(rawKj / KJ_PER_KCAL)
        : Math.round(proteinPer100g * 4 + carbsPer100g * 4 + fatPer100g * 9);

  // Keep valid zero-calorie drinks when energy-kcal_100g (or energy-kj_100g) is explicitly 0,
  // but reject records whose macros resolve to all-zero without an explicit zero energy value.
  const hasExplicitZeroEnergy = rawKcal === 0 || rawKj === 0;
  if (
    computedKcal === 0 &&
    proteinPer100g === 0 &&
    carbsPer100g === 0 &&
    fatPer100g === 0 &&
    !hasExplicitZeroEnergy
  ) {
    return null;
  }

  const rawCode =
    rawProduct.code !== undefined && rawProduct.code !== null
      ? String(rawProduct.code).trim()
      : "";
  const validBarcode = rawCode ? sanitizeBarcode(rawCode) : null;
  const externalId = validBarcode ?? (rawCode || undefined);
  const brand = firstNonEmptyString(rawProduct.brands) || undefined;
  const nutriScore = parseNutriScore(rawProduct.nutriscore_grade);
  const fiberPer100g =
    rawFiber !== null ? roundMacroGrams(rawFiber) : undefined;

  const isArgentineProduct =
    Boolean(options?.fromArgentinaNode) ||
    isArgentineBarcode(validBarcode ?? rawCode) ||
    hasArgentineCountryTag(rawProduct.countries_tags) ||
    isArgentineBrand(brand);

  const portions: NutritionPortionPreset[] = [];
  const portionsEn: NutritionPortionPreset[] = [];
  const servingQuantity = parseFiniteNumber(rawProduct.serving_quantity);
  const servingSizeLabel = firstNonEmptyString(rawProduct.serving_size);

  if (servingQuantity !== null && servingQuantity > 0 && servingQuantity <= 600) {
    const roundedServingGrams = Math.max(1, Math.round(servingQuantity));
    portions.push({
      label: servingSizeLabel
        ? `Porción (${servingSizeLabel})`
        : `1 porción (${roundedServingGrams} g)`,
      grams: roundedServingGrams,
    });
    portionsEn.push({
      label: servingSizeLabel
        ? `Serving (${servingSizeLabel})`
        : `1 serving (${roundedServingGrams} g)`,
      grams: roundedServingGrams,
    });
  }

  portions.push(
    { label: "100 g", grams: 100 },
    { label: "Media porción (50 g)", grams: 50 }
  );
  portionsEn.push(
    { label: "100 g", grams: 100 },
    { label: "Half serving (50 g)", grams: 50 }
  );

  return {
    id: externalId ? `off-${externalId}` : `off-${slugifyFoodId(name)}`,
    source: isArgentineProduct ? "open_food_facts_ar" : "open_food_facts",
    externalId,
    barcode: validBarcode ?? undefined,
    name,
    ...(nameEn ? { nameEn } : {}),
    brand,
    kcalPer100g: computedKcal,
    proteinPer100g,
    carbsPer100g,
    fatPer100g,
    fiberPer100g,
    nutriScore,
    portions,
    portionsEn,
  };
}

/**
 * Normalizes a USDA FoodData Central `/v1/foods/search` food item into a FoodCatalogItem (`source: "usda_api"`).
 * Supports both modern FDC nutrient IDs (1008, 1003, 1005, 1004, 1079) and legacy numbers ("208", "203", "205", "204", "291").
 */
export function normalizeUsdaFdcFood(
  rawFood: Record<string, unknown>
): FoodCatalogItem | null {
  if (!rawFood || typeof rawFood !== "object" || Array.isArray(rawFood)) {
    return null;
  }

  const name = firstNonEmptyString(rawFood.description);
  if (!name) {
    return null;
  }

  if (!Array.isArray(rawFood.foodNutrients) || rawFood.foodNutrients.length === 0) {
    return null;
  }

  let rawKcal: number | null = null;
  let rawKj: number | null = null;
  let rawProtein: number | null = null;
  let rawCarbs: number | null = null;
  let rawFat: number | null = null;
  let rawFiber: number | null = null;

  for (const entry of rawFood.foodNutrients) {
    if (!entry || typeof entry !== "object") continue;
    const n = entry as Record<string, unknown>;
    const nestedNutrient =
      n.nutrient && typeof n.nutrient === "object"
        ? (n.nutrient as Record<string, unknown>)
        : undefined;

    const nutrientId = parseFiniteNumber(n.nutrientId ?? nestedNutrient?.id);
    const rawNumber = n.nutrientNumber ?? nestedNutrient?.number;
    const nutrientNumber =
      rawNumber !== undefined && rawNumber !== null
        ? String(rawNumber).trim()
        : "";
    const unitName = firstNonEmptyString(
      n.unitName,
      nestedNutrient?.unitName
    ).toUpperCase();

    const value = parseFiniteNumber(n.value ?? n.amount);
    if (value === null) continue;

    // Energy (kcal: 1008 / "208"; kJ fallback: 1062 / "268" or unitName === "KJ")
    if (
      nutrientId === 1008 ||
      nutrientNumber === "208" ||
      nutrientNumber === "1008"
    ) {
      if (unitName === "KJ") {
        rawKj = value;
      } else {
        rawKcal = value;
      }
      continue;
    }

    if (
      nutrientId === 1062 ||
      nutrientNumber === "268" ||
      nutrientNumber === "1062"
    ) {
      rawKj = value;
      continue;
    }

    // Protein (1003 / "203")
    if (
      nutrientId === 1003 ||
      nutrientNumber === "203" ||
      nutrientNumber === "1003"
    ) {
      rawProtein = value;
      continue;
    }

    // Carbohydrate, by difference (1005 / "205")
    if (
      nutrientId === 1005 ||
      nutrientNumber === "205" ||
      nutrientNumber === "1005"
    ) {
      rawCarbs = value;
      continue;
    }

    // Total lipid / fat (1004 / "204")
    if (
      nutrientId === 1004 ||
      nutrientNumber === "204" ||
      nutrientNumber === "1004"
    ) {
      rawFat = value;
      continue;
    }

    // Fiber, total dietary (1079 / "291")
    if (
      nutrientId === 1079 ||
      nutrientNumber === "291" ||
      nutrientNumber === "1079"
    ) {
      rawFiber = value;
    }
  }

  const hasAnyNumericMacro =
    rawKcal !== null ||
    rawKj !== null ||
    rawProtein !== null ||
    rawCarbs !== null ||
    rawFat !== null;

  if (!hasAnyNumericMacro) {
    return null;
  }

  if (
    (rawKcal !== null && rawKcal < 0) ||
    (rawKj !== null && rawKj < 0) ||
    (rawProtein !== null && rawProtein < 0) ||
    (rawCarbs !== null && rawCarbs < 0) ||
    (rawFat !== null && rawFat < 0) ||
    (rawFiber !== null && rawFiber < 0)
  ) {
    return null;
  }

  const proteinPer100g = roundMacroGrams(rawProtein ?? 0);
  const carbsPer100g = roundMacroGrams(rawCarbs ?? 0);
  const fatPer100g = roundMacroGrams(rawFat ?? 0);

  const kcalPer100g =
    rawKcal !== null
      ? Math.round(rawKcal)
      : rawKj !== null
        ? Math.round(rawKj / KJ_PER_KCAL)
        : Math.round(proteinPer100g * 4 + carbsPer100g * 4 + fatPer100g * 9);

  const rawFdcId =
    rawFood.fdcId !== undefined && rawFood.fdcId !== null
      ? String(rawFood.fdcId).trim()
      : "";
  const externalId = rawFdcId || undefined;
  const brand =
    firstNonEmptyString(rawFood.brandOwner, rawFood.brandName) || undefined;
  const rawGtin = firstNonEmptyString(rawFood.gtinUpc);
  const barcode = rawGtin ? (sanitizeBarcode(rawGtin) ?? undefined) : undefined;
  const fiberPer100g =
    rawFiber !== null ? roundMacroGrams(rawFiber) : undefined;

  const portions: NutritionPortionPreset[] = [];
  const portionsEn: NutritionPortionPreset[] = [];
  const servingSize = parseFiniteNumber(rawFood.servingSize);
  const servingUnit = firstNonEmptyString(rawFood.servingSizeUnit).toLowerCase();
  const householdText = firstNonEmptyString(rawFood.householdServingFullText);

  if (
    servingSize !== null &&
    servingSize > 0 &&
    servingSize <= 600 &&
    (!servingUnit || servingUnit === "g" || servingUnit === "grm" || servingUnit === "ml" || servingUnit === "mlt")
  ) {
    const roundedServing = Math.max(1, Math.round(servingSize));
    portions.push({
      label: householdText
        ? `Porción (${householdText})`
        : `1 porción (${roundedServing} g)`,
      grams: roundedServing,
    });
    portionsEn.push({
      label: householdText
        ? `Serving (${householdText})`
        : `1 serving (${roundedServing} g)`,
      grams: roundedServing,
    });
  }

  portions.push(
    { label: "100 g", grams: 100 },
    { label: "Media porción (50 g)", grams: 50 }
  );
  portionsEn.push(
    { label: "100 g", grams: 100 },
    { label: "Half serving (50 g)", grams: 50 }
  );

  return {
    id: externalId ? `usda-fdc-${externalId}` : `usda-fdc-${slugifyFoodId(name)}`,
    source: "usda_api",
    externalId,
    barcode,
    name,
    nameEn: name,
    brand,
    kcalPer100g,
    proteinPer100g,
    carbsPer100g,
    fatPer100g,
    fiberPer100g,
    portions,
    portionsEn,
  };
}

function mergeDuplicateFoodItem(
  existing: FoodCatalogItem,
  incoming: FoodCatalogItem
): FoodCatalogItem {
  const preferArSource =
    existing.source === "open_food_facts_ar" ||
    incoming.source === "open_food_facts_ar";

  return {
    ...existing,
    source: preferArSource ? "open_food_facts_ar" : existing.source,
    nameEn: existing.nameEn ?? incoming.nameEn,
    portionsEn: existing.portionsEn ?? incoming.portionsEn,
    brand: existing.brand ?? incoming.brand,
    nutriScore: existing.nutriScore ?? incoming.nutriScore,
  };
}

function deduplicateFoodCatalogItems(items: FoodCatalogItem[]): FoodCatalogItem[] {
  const unique: FoodCatalogItem[] = [];
  const indexById = new Map<string, number>();
  const indexByBarcode = new Map<string, number>();

  for (const item of items) {
    const cleanCode = item.barcode ? sanitizeBarcode(item.barcode) : null;
    const existingIdx =
      indexById.get(item.id) ??
      (cleanCode ? indexByBarcode.get(cleanCode) : undefined);

    if (existingIdx !== undefined) {
      unique[existingIdx] = mergeDuplicateFoodItem(unique[existingIdx], item);
      continue;
    }

    const nextIdx = unique.length;
    unique.push(item);
    indexById.set(item.id, nextIdx);
    if (cleanCode) {
      indexByBarcode.set(cleanCode, nextIdx);
    }
  }

  return unique;
}

function scoreFoodItemForRegion(
  item: FoodCatalogItem,
  normQuery: string,
  tokens: string[],
  locale: AppLocale
): number {
  let score = 0;

  if (item.source === "argenfoods_base") {
    score += 140;
  } else if (item.source === "open_food_facts_ar") {
    score += 120;
  } else if (item.source === "usda_base") {
    score += 25;
  } else if (item.source === "usda_api") {
    score += locale === "en" ? 25 : 15;
  }

  if (isArgentineBarcode(item.barcode)) {
    score += 40;
  }

  if (isArgentineBrand(item.brand)) {
    score += 30;
  }

  if (!normQuery) {
    return score;
  }

  const normName = normalizeSearchText(item.name);
  const normNameEn = item.nameEn ? normalizeSearchText(item.nameEn) : "";
  const normBrand = item.brand ? normalizeSearchText(item.brand) : "";
  const combined = `${normName} ${normNameEn} ${normBrand}`.trim();

  if (normName === normQuery || (normNameEn && normNameEn === normQuery)) {
    score += 50;
  } else if (normBrand && normBrand === normQuery) {
    score += 40;
  }

  if (
    normName.startsWith(normQuery) ||
    (normNameEn && normNameEn.startsWith(normQuery))
  ) {
    score += 35;
  }

  if (combined.includes(normQuery)) {
    score += 20;
  }

  if (tokens.length > 0) {
    let matchedTokens = 0;
    for (const token of tokens) {
      if (combined.includes(token)) {
        matchedTokens += 1;
      }
    }

    if (matchedTokens === 0) {
      score -= 40;
    } else {
      score += Math.round((matchedTokens / tokens.length) * 25);
    }
  }

  return score;
}

/**
 * Deduplicates food items and prioritizes Argentine products (`open_food_facts_ar`,
 * GS1 `779` barcodes, recognized Argentine brands) and strong query matches above
 * unrelated global/European Open Food Facts entries.
 */
export function rankRegionalFoodItems(
  items: FoodCatalogItem[],
  query: string,
  locale: AppLocale = "es"
): FoodCatalogItem[] {
  const deduped = deduplicateFoodCatalogItems(items);
  const normQuery = normalizeSearchText(query);
  const tokens = normQuery ? normQuery.split(" ").filter(Boolean) : [];

  return deduped
    .map((item, index) => ({
      item,
      index,
      score: scoreFoodItemForRegion(item, normQuery, tokens, locale),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.item);
}
