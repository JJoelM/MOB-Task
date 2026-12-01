import { NextResponse } from "next/server";
import { FoodCatalogItem } from "@/types/mob";
import {
  MOB_NUTRITION_USER_AGENT,
  normalizeOpenFoodFactsProduct,
  normalizeUsdaFdcFood,
  NutritionSearchApiResponse,
  sanitizeBarcode,
} from "@/lib/nutrition-api";

const UPSTREAM_TIMEOUT_MS = 7000;
const MAX_COMBINED_ITEMS = 14;

const OFF_PRODUCT_FIELDS =
  "code,product_name,product_name_es,generic_name,brands,nutriscore_grade,serving_size,serving_quantity,nutriments";

const OFFLINE_FALLBACK_MESSAGE =
  "Sin respuesta externa momentánea; usa los resultados base USDA instantáneos o crea el alimento manual.";

const BARCODE_NOT_FOUND_MESSAGE =
  "No se encontró ese código de barras en Open Food Facts.";

function jsonResponse(
  body: NutritionSearchApiResponse,
  status = 200
): NextResponse<NutritionSearchApiResponse> {
  return NextResponse.json(body, { status });
}

function deduplicateFoodItems(items: FoodCatalogItem[]): FoodCatalogItem[] {
  const seenIds = new Set<string>();
  const seenBarcodes = new Set<string>();
  const unique: FoodCatalogItem[] = [];

  for (const item of items) {
    if (seenIds.has(item.id)) continue;
    if (item.barcode && seenBarcodes.has(item.barcode)) continue;

    seenIds.add(item.id);
    if (item.barcode) {
      seenBarcodes.add(item.barcode);
    }
    unique.push(item);
  }

  return unique;
}

async function fetchOpenFoodFactsByBarcode(
  cleanBarcode: string
): Promise<NextResponse<NutritionSearchApiResponse>> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${cleanBarcode}.json?fields=${OFF_PRODUCT_FIELDS}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": MOB_NUTRITION_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (response.status === 404) {
      return jsonResponse({
        items: [],
        sourceUsed: "open_food_facts_barcode",
        message: BARCODE_NOT_FOUND_MESSAGE,
      });
    }

    if (!response.ok) {
      return jsonResponse({
        items: [],
        sourceUsed: "offline_fallback",
        message: OFFLINE_FALLBACK_MESSAGE,
      });
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const statusFlag = payload?.status;
    const rawProduct =
      payload?.product && typeof payload.product === "object"
        ? (payload.product as Record<string, unknown>)
        : null;

    const item =
      statusFlag !== 0 &&
      statusFlag !== "0" &&
      rawProduct !== null
        ? normalizeOpenFoodFactsProduct({
            code: payload.code ?? cleanBarcode,
            ...rawProduct,
          })
        : null;

    return jsonResponse({
      items: item ? [item] : [],
      sourceUsed: "open_food_facts_barcode",
      ...(item ? {} : { message: BARCODE_NOT_FOUND_MESSAGE }),
    });
  } catch {
    return jsonResponse({
      items: [],
      sourceUsed: "offline_fallback",
      message: OFFLINE_FALLBACK_MESSAGE,
    });
  }
}

interface UpstreamResult {
  ok: boolean;
  items: FoodCatalogItem[];
}

async function queryOpenFoodFactsText(query: string): Promise<UpstreamResult> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    query
  )}&search_simple=1&action=process&json=1&page_size=12&fields=${OFF_PRODUCT_FIELDS}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": MOB_NUTRITION_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      return { ok: false, items: [] };
    }

    const data = (await response.json()) as Record<string, unknown>;
    const rawProducts = Array.isArray(data?.products) ? data.products : [];
    const normalized: FoodCatalogItem[] = [];

    for (const raw of rawProducts) {
      if (raw && typeof raw === "object") {
        const item = normalizeOpenFoodFactsProduct(
          raw as Record<string, unknown>
        );
        if (item) {
          normalized.push(item);
        }
      }
    }

    return { ok: true, items: normalized };
  } catch {
    return { ok: false, items: [] };
  }
}

async function queryUsdaFdcText(
  query: string,
  apiKey: string
): Promise<UpstreamResult> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(
    apiKey
  )}&query=${encodeURIComponent(query)}&pageSize=6`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": MOB_NUTRITION_USER_AGENT,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!response.ok) {
      return { ok: false, items: [] };
    }

    const data = (await response.json()) as Record<string, unknown>;
    const rawFoods = Array.isArray(data?.foods) ? data.foods : [];
    const normalized: FoodCatalogItem[] = [];

    for (const raw of rawFoods) {
      if (raw && typeof raw === "object") {
        const item = normalizeUsdaFdcFood(raw as Record<string, unknown>);
        if (item) {
          normalized.push(item);
        }
      }
    }

    return { ok: true, items: normalized };
  } catch {
    return { ok: false, items: [] };
  }
}

export async function GET(
  request: Request
): Promise<NextResponse<NutritionSearchApiResponse>> {
  const { searchParams } = new URL(request.url);
  const rawBarcode = searchParams.get("barcode");
  const rawQuery = searchParams.get("q");

  const cleanBarcode =
    rawBarcode !== null && rawBarcode.trim() !== ""
      ? sanitizeBarcode(rawBarcode)
      : null;

  if (cleanBarcode) {
    return fetchOpenFoodFactsByBarcode(cleanBarcode);
  }

  const trimmedQuery = rawQuery ? rawQuery.trim() : "";
  if (trimmedQuery.length < 2) {
    return jsonResponse(
      {
        items: [],
        sourceUsed: "invalid_request",
        message:
          "Proporciona una búsqueda de al menos 2 caracteres (`q`) o un código de barras válido de 8 a 14 dígitos (`barcode`).",
      },
      400
    );
  }

  const usdaApiKey = (
    process.env.USDA_API_KEY ||
    process.env.NEXT_PUBLIC_USDA_API_KEY ||
    ""
  ).trim();

  const [offResult, usdaResult] = await Promise.all([
    queryOpenFoodFactsText(trimmedQuery),
    usdaApiKey
      ? queryUsdaFdcText(trimmedQuery, usdaApiKey)
      : Promise.resolve<UpstreamResult | null>(null),
  ]);

  const offOk = offResult.ok;
  const usdaOk = usdaResult?.ok ?? false;

  if (!offOk && !usdaOk) {
    return jsonResponse({
      items: [],
      sourceUsed: "offline_fallback",
      message: OFFLINE_FALLBACK_MESSAGE,
    });
  }

  const combined = deduplicateFoodItems([
    ...offResult.items,
    ...(usdaResult?.items ?? []),
  ]).slice(0, MAX_COMBINED_ITEMS);

  const sourceUsed =
    offOk && usdaOk
      ? "open_food_facts+usda_api"
      : offOk
        ? "open_food_facts"
        : "usda_api";

  return jsonResponse({
    items: combined,
    sourceUsed,
    ...(combined.length === 0
      ? {
          message:
            "No se encontraron alimentos externos para esa búsqueda; prueba con los resultados base USDA o carga manual.",
        }
      : {}),
  });
}
