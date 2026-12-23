import { NextResponse } from "next/server";
import { AppLocale, FoodCatalogItem } from "@/types/mob";
import {
  isArgentineBarcode,
  MOB_NUTRITION_USER_AGENT,
  normalizeOpenFoodFactsProduct,
  normalizeUsdaFdcFood,
  NutritionSearchApiResponse,
  rankRegionalFoodItems,
  sanitizeBarcode,
} from "@/lib/nutrition-api";

const UPSTREAM_TIMEOUT_MS = 7000;
const MAX_COMBINED_ITEMS = 14;
const MAX_QUERY_LENGTH = 80;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const MEMORY_CACHE_TTL_MS = 15 * 60_000;
const MEMORY_CACHE_MAX_ENTRIES = 200;

const VARY_FETCH_METADATA = "Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site";
const EDGE_CACHE_HEADER =
  "public, s-maxage=86400, stale-while-revalidate=604800";

const OFF_PRODUCT_FIELDS =
  "code,product_name,product_name_es,product_name_en,generic_name,brands,countries_tags,nutriscore_grade,serving_size,serving_quantity,nutriments";

interface RateBucket {
  count: number;
  resetAt: number;
}

interface CachedSearchEntry {
  body: NutritionSearchApiResponse;
  expiresAt: number;
}

const ipRateBuckets = new Map<string, RateBucket>();
const responseCache = new Map<string, CachedSearchEntry>();

function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return "local";
}

function checkRateLimit(clientKey: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSec: number;
} {
  if (ipRateBuckets.size > 500) {
    for (const [key, bucket] of ipRateBuckets) {
      if (bucket.resetAt <= now) {
        ipRateBuckets.delete(key);
      }
    }
  }

  const existing = ipRateBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    ipRateBuckets.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getCachedResponse(cacheKey: string, now = Date.now()): NutritionSearchApiResponse | null {
  const hit = responseCache.get(cacheKey);
  if (!hit) return null;
  if (hit.expiresAt <= now) {
    responseCache.delete(cacheKey);
    return null;
  }
  return hit.body;
}

function setCachedResponse(cacheKey: string, body: NutritionSearchApiResponse, now = Date.now()): void {
  if (body.items.length === 0) return;
  if (responseCache.size >= MEMORY_CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(cacheKey, {
    body,
    expiresAt: now + MEMORY_CACHE_TTL_MS,
  });
}

const MESSAGES: Record<
  AppLocale,
  {
    offlineFallback: string;
    barcodeNotFound: string;
    invalidRequest: string;
    queryTooLong: string;
    rateLimited: string;
    crossSiteBlocked: string;
    emptySearch: string;
  }
> = {
  es: {
    offlineFallback:
      "Sin respuesta externa momentánea; usa los resultados base USDA instantáneos o crea el alimento manual.",
    barcodeNotFound:
      "No se encontró ese código de barras en Open Food Facts.",
    invalidRequest:
      "Proporciona una búsqueda de al menos 2 caracteres (`q`) o un código de barras válido de 8 a 14 dígitos (`barcode`).",
    queryTooLong:
      "La búsqueda es demasiado larga (máximo 80 caracteres). Prueba con un término más corto.",
    rateLimited:
      "Demasiadas búsquedas en un minuto. Usa el catálogo base instantáneo o reintenta en unos segundos.",
    crossSiteBlocked:
      "Solicitud externa bloqueada por política de seguridad.",
    emptySearch:
      "No se encontraron alimentos externos para esa búsqueda; prueba con los resultados base USDA o carga manual.",
  },
  en: {
    offlineFallback:
      "External nutrition service temporarily unavailable; use instant base foods or add a custom item.",
    barcodeNotFound: "Barcode not found in Open Food Facts.",
    invalidRequest:
      "Provide a search query of at least 2 characters (`q`) or a valid 8 to 14 digit barcode (`barcode`).",
    queryTooLong:
      "Search query is too long (max 80 characters). Try a shorter term.",
    rateLimited:
      "Too many searches in a minute. Use the instant offline catalog or retry in a few seconds.",
    crossSiteBlocked:
      "Cross-site request blocked by security policy.",
    emptySearch:
      "No external foods found for that search; try instant base foods or add a custom item.",
  },
};

function resolveLocale(raw: string | null): AppLocale {
  return raw?.trim().toLowerCase() === "en" ? "en" : "es";
}

function localizeFoodItem(
  item: FoodCatalogItem,
  locale: AppLocale
): FoodCatalogItem {
  if (locale !== "en") {
    return item;
  }
  return {
    ...item,
    name: item.nameEn || item.name,
    portions: item.portionsEn || item.portions,
  };
}

function jsonResponse(
  body: NutritionSearchApiResponse,
  options?: { status?: number; cacheable?: boolean; retryAfterSec?: number }
): NextResponse<NutritionSearchApiResponse> {
  const status = options?.status ?? 200;
  const headers: Record<string, string> = {
    Vary: VARY_FETCH_METADATA,
    "X-Content-Type-Options": "nosniff",
  };
  if (options?.cacheable && status === 200 && body.items.length > 0) {
    headers["Cache-Control"] = EDGE_CACHE_HEADER;
  } else {
    headers["Cache-Control"] = "no-store";
  }
  if (options?.retryAfterSec && options.retryAfterSec > 0) {
    headers["Retry-After"] = String(options.retryAfterSec);
  }
  return NextResponse.json(body, { status, headers });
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
  cleanBarcode: string,
  locale: AppLocale
): Promise<NextResponse<NutritionSearchApiResponse>> {
  const messages = MESSAGES[locale];
  const url = `https://ar.openfoodfacts.org/api/v2/product/${cleanBarcode}.json?fields=${OFF_PRODUCT_FIELDS}`;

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
        message: messages.barcodeNotFound,
      });
    }

    if (!response.ok) {
      return jsonResponse({
        items: [],
        sourceUsed: "offline_fallback",
        message: messages.offlineFallback,
      });
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const statusFlag = payload?.status;
    const rawProduct =
      payload?.product && typeof payload.product === "object"
        ? (payload.product as Record<string, unknown>)
        : null;

    const normalized =
      statusFlag !== 0 &&
      statusFlag !== "0" &&
      rawProduct !== null
        ? normalizeOpenFoodFactsProduct(
            {
              code: payload.code ?? cleanBarcode,
              ...rawProduct,
            },
            {
              fromArgentinaNode: isArgentineBarcode(cleanBarcode),
            }
          )
        : null;

    const item = normalized ? localizeFoodItem(normalized, locale) : null;
    const responseBody: NutritionSearchApiResponse = {
      items: item ? [item] : [],
      sourceUsed: "open_food_facts_barcode",
      ...(item ? {} : { message: messages.barcodeNotFound }),
    };

    if (item) {
      setCachedResponse(`barcode:${locale}:${cleanBarcode}`, responseBody);
    }

    return jsonResponse(responseBody, { cacheable: Boolean(item) });
  } catch {
    return jsonResponse({
      items: [],
      sourceUsed: "offline_fallback",
      message: messages.offlineFallback,
    });
  }
}

interface UpstreamResult {
  ok: boolean;
  items: FoodCatalogItem[];
}

async function queryOpenFoodFactsNodeText(
  query: string,
  options: { fromArgentinaNode: boolean }
): Promise<UpstreamResult> {
  const host = options.fromArgentinaNode
    ? "ar.openfoodfacts.org"
    : "world.openfoodfacts.org";
  const localeParam = options.fromArgentinaNode ? "&lc=es" : "";
  const url = `https://${host}/cgi/search.pl?search_terms=${encodeURIComponent(
    query
  )}&search_simple=1&action=process&json=1${localeParam}&page_size=10&fields=${OFF_PRODUCT_FIELDS}`;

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
          raw as Record<string, unknown>,
          { fromArgentinaNode: options.fromArgentinaNode }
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
  const locale = resolveLocale(searchParams.get("locale"));
  const messages = MESSAGES[locale];

  // Fetch Metadata guard: block cross-site abuse before touching upstream APIs
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return jsonResponse(
      {
        items: [],
        sourceUsed: "invalid_request",
        message: messages.crossSiteBlocked,
      },
      { status: 403 }
    );
  }

  // Per-IP sliding window rate limiter (protects Cloudflare Free & Open Food Facts quotas)
  const clientIp = getClientIp(request);
  const rateState = checkRateLimit(clientIp);
  if (!rateState.allowed) {
    return jsonResponse(
      {
        items: [],
        sourceUsed: "offline_fallback",
        message: messages.rateLimited,
      },
      { status: 429, retryAfterSec: rateState.retryAfterSec }
    );
  }

  const rawBarcode = searchParams.get("barcode");
  const rawQuery = searchParams.get("q");

  const cleanBarcode =
    rawBarcode !== null && rawBarcode.trim() !== ""
      ? sanitizeBarcode(rawBarcode)
      : null;

  if (cleanBarcode) {
    const cacheKey = `barcode:${locale}:${cleanBarcode}`;
    const cached = getCachedResponse(cacheKey);
    if (cached) {
      return jsonResponse(cached, { cacheable: true });
    }
    return fetchOpenFoodFactsByBarcode(cleanBarcode, locale);
  }

  const trimmedQuery = rawQuery ? rawQuery.trim() : "";
  if (trimmedQuery.length < 2) {
    return jsonResponse(
      {
        items: [],
        sourceUsed: "invalid_request",
        message: messages.invalidRequest,
      },
      { status: 400 }
    );
  }

  if (trimmedQuery.length > MAX_QUERY_LENGTH) {
    return jsonResponse(
      {
        items: [],
        sourceUsed: "invalid_request",
        message: messages.queryTooLong,
      },
      { status: 400 }
    );
  }

  const queryCacheKey = `q:${locale}:${trimmedQuery.toLowerCase()}`;
  const cachedQuery = getCachedResponse(queryCacheKey);
  if (cachedQuery) {
    return jsonResponse(cachedQuery, { cacheable: true });
  }

  // Strictly server-side secret only (never read NEXT_PUBLIC_USDA_API_KEY)
  const usdaApiKey = (process.env.USDA_API_KEY || "").trim();

  const [offArResult, offWorldResult, usdaResult] = await Promise.all([
    queryOpenFoodFactsNodeText(trimmedQuery, { fromArgentinaNode: true }),
    queryOpenFoodFactsNodeText(trimmedQuery, { fromArgentinaNode: false }),
    usdaApiKey
      ? queryUsdaFdcText(trimmedQuery, usdaApiKey)
      : Promise.resolve<UpstreamResult | null>(null),
  ]);

  const offOk = offArResult.ok || offWorldResult.ok;
  const usdaOk = usdaResult?.ok ?? false;

  if (!offOk && !usdaOk) {
    return jsonResponse({
      items: [],
      sourceUsed: "offline_fallback",
      message: messages.offlineFallback,
    });
  }

  const deduped = deduplicateFoodItems([
    ...offArResult.items,
    ...offWorldResult.items,
    ...(usdaResult?.items ?? []),
  ]);

  const ranked = rankRegionalFoodItems(deduped, trimmedQuery, locale)
    .slice(0, MAX_COMBINED_ITEMS)
    .map((item) => localizeFoodItem(item, locale));

  const sourceUsed =
    offOk && usdaOk
      ? "open_food_facts+usda_api"
      : offOk
        ? "open_food_facts"
        : "usda_api";

  const responseBody: NutritionSearchApiResponse = {
    items: ranked,
    sourceUsed,
    ...(ranked.length === 0 ? { message: messages.emptySearch } : {}),
  };

  if (ranked.length > 0) {
    setCachedResponse(queryCacheKey, responseBody);
  }

  return jsonResponse(responseBody, { cacheable: ranked.length > 0 });
}
