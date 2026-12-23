import { afterEach, describe, expect, it, vi } from "vitest";
import { FoodCatalogItem } from "@/types/mob";
import {
  isArgentineBarcode,
  MOB_NUTRITION_USER_AGENT,
  normalizeOpenFoodFactsProduct,
  normalizeUsdaFdcFood,
  rankRegionalFoodItems,
  sanitizeBarcode,
} from "@/lib/nutrition-api";
import { GET } from "@/app/api/nutrition/search/route";

describe("sanitizeBarcode & isArgentineBarcode", () => {
  it("accepts EAN-8, EAN-13, and GTIN-14 barcodes and trims whitespace/hyphens", () => {
    expect(sanitizeBarcode("12345678")).toBe("12345678");
    expect(sanitizeBarcode(" 7790895-00099-7 ")).toBe("7790895000997");
    expect(sanitizeBarcode("07790895000997")).toBe("07790895000997");
  });

  it("strictly preserves leading zeros in UPC-12 barcodes", () => {
    expect(sanitizeBarcode("012345678905")).toBe("012345678905");
    expect(sanitizeBarcode("  004900004256  ")).toBe("004900004256");
  });

  it("rejects strings with letters, symbols, or lengths outside 8..14 digits", () => {
    expect(sanitizeBarcode("")).toBeNull();
    expect(sanitizeBarcode("1234567")).toBeNull(); // 7 digits
    expect(sanitizeBarcode("123456789012345")).toBeNull(); // 15 digits
    expect(sanitizeBarcode("77908950A0997")).toBeNull();
    expect(sanitizeBarcode("77908950_0997")).toBeNull();
  });

  it("detects GS1 Argentina 779 barcodes and rejects foreign or malformed codes", () => {
    expect(isArgentineBarcode("7791337601016")).toBe(true);
    expect(isArgentineBarcode(" 7790895-00099-7 ")).toBe(true);
    expect(isArgentineBarcode("77912345")).toBe(true);
    expect(isArgentineBarcode("8410076472113")).toBe(false);
    expect(isArgentineBarcode("012345678905")).toBe(false);
    expect(isArgentineBarcode("")).toBe(false);
    expect(isArgentineBarcode(undefined)).toBe(false);
  });
});

describe("normalizeOpenFoodFactsProduct", () => {
  it("prioritizes Spanish product name, detects 779 Argentine barcode -> open_food_facts_ar, and builds portions", () => {
    const item = normalizeOpenFoodFactsProduct({
      code: "7791337601016",
      product_name: "Greek Yogurt Natural",
      product_name_es: "Yogur Griego Natural Sin Azúcar",
      product_name_en: "Sugar-Free Natural Greek Yogurt",
      generic_name: "Yogur",
      brands: "La Serenísima",
      nutriscore_grade: "A",
      serving_size: "1 pote (125 g)",
      serving_quantity: 125,
      nutriments: {
        "energy-kcal_100g": 78.4,
        proteins_100g: 9.64,
        carbohydrates_100g: 4.12,
        fat_100g: 2.35,
        fiber_100g: 0,
      },
    });

    expect(item).not.toBeNull();
    expect(item).toMatchObject({
      id: "off-7791337601016",
      source: "open_food_facts_ar",
      externalId: "7791337601016",
      barcode: "7791337601016",
      name: "Yogur Griego Natural Sin Azúcar",
      nameEn: "Sugar-Free Natural Greek Yogurt",
      brand: "La Serenísima",
      kcalPer100g: 78,
      proteinPer100g: 9.6,
      carbsPer100g: 4.1,
      fatPer100g: 2.4,
      fiberPer100g: 0,
      nutriScore: "a",
    });
    expect(item?.portions).toEqual([
      { label: "Porción (1 pote (125 g))", grams: 125 },
      { label: "100 g", grams: 100 },
      { label: "Media porción (50 g)", grams: 50 },
    ]);
    expect(item?.portionsEn).toEqual([
      { label: "Serving (1 pote (125 g))", grams: 125 },
      { label: "100 g", grams: 100 },
      { label: "Half serving (50 g)", grams: 50 },
    ]);
  });

  it("detects Argentine products via brands (La Serenísima, Havanna, Arcor) and countries_tags ('en:argentina')", () => {
    const baseNutriments = {
      "energy-kcal_100g": 410,
      proteins_100g: 6.5,
      carbohydrates_100g: 62,
      fat_100g: 15,
    };

    const havannaItem = normalizeOpenFoodFactsProduct({
      code: "8419999000001",
      product_name_es: "Alfajor de Dulce de Leche",
      brands: "Havanna",
      nutriments: baseNutriments,
    });
    expect(havannaItem?.source).toBe("open_food_facts_ar");

    const arcorItem = normalizeOpenFoodFactsProduct({
      code: "8419999000002",
      product_name_es: "Barrita de Cereal",
      brands: "Arcor",
      nutriments: baseNutriments,
    });
    expect(arcorItem?.source).toBe("open_food_facts_ar");

    const serenisimaItem = normalizeOpenFoodFactsProduct({
      code: "8419999000003",
      product_name_es: "Leche Descremada",
      brands: "La Serenísima",
      nutriments: baseNutriments,
    });
    expect(serenisimaItem?.source).toBe("open_food_facts_ar");

    const countryTagItem = normalizeOpenFoodFactsProduct({
      code: "8419999000004",
      product_name_es: "Yerba Mate Tradicional",
      brands: "Marca Regional",
      countries_tags: ["en:argentina", "en:uruguay"],
      nutriments: baseNutriments,
    });
    expect(countryTagItem?.source).toBe("open_food_facts_ar");

    const foreignServiceBrandItem = normalizeOpenFoodFactsProduct({
      code: "3017620422003",
      product_name: "Crème Dessert Chocolat",
      brands: "Food Service France",
      countries_tags: ["en:france"],
      nutriments: baseNutriments,
    });
    expect(foreignServiceBrandItem?.source).toBe("open_food_facts");
  });

  it("converts energy-kj_100g to kcal when energy-kcal_100g is missing and formats numeric serving_quantity in ES and EN", () => {
    const item = normalizeOpenFoodFactsProduct({
      code: "8410076472113",
      product_name: "Tortitas de avena",
      product_name_en: "Oat Rice Cakes",
      nutriscore_grade: "unknown",
      serving_quantity: "30",
      nutriments: {
        "energy-kj_100g": 1673.6, // 1673.6 / 4.184 = 400 kcal
        proteins_100g: "12.2",
        carbohydrates_100g: "68.5",
        fat_100g: "7.4",
        fiber_100g: "6.8",
      },
    });

    expect(item).not.toBeNull();
    expect(item?.source).toBe("open_food_facts");
    expect(item?.nameEn).toBe("Oat Rice Cakes");
    expect(item?.kcalPer100g).toBe(400);
    expect(item?.nutriScore).toBeUndefined();
    expect(item?.fiberPer100g).toBe(6.8);
    expect(item?.portions).toEqual([
      { label: "1 porción (30 g)", grams: 30 },
      { label: "100 g", grams: 100 },
      { label: "Media porción (50 g)", grams: 50 },
    ]);
    expect(item?.portionsEn).toEqual([
      { label: "1 serving (30 g)", grams: 30 },
      { label: "100 g", grams: 100 },
      { label: "Half serving (50 g)", grams: 50 },
    ]);
  });

  it("keeps valid zero-calorie beverages when energy-kcal_100g is explicitly 0", () => {
    const zeroDrink = normalizeOpenFoodFactsProduct({
      code: "7790895000997",
      product_name_es: "Gaseosa Cola Sin Azúcares",
      brands: "Coca-Cola",
      nutriscore_grade: "b",
      serving_quantity: 200,
      serving_size: "1 vaso (200 ml)",
      nutriments: {
        "energy-kcal_100g": 0,
        proteins_100g: 0,
        carbohydrates_100g: 0,
        fat_100g: 0,
      },
    });

    expect(zeroDrink).not.toBeNull();
    expect(zeroDrink?.source).toBe("open_food_facts_ar");
    expect(zeroDrink?.kcalPer100g).toBe(0);
    expect(zeroDrink?.nutriScore).toBe("b");
  });

  it("rejects products with missing name, empty nutriments, or negative macros", () => {
    expect(
      normalizeOpenFoodFactsProduct({
        code: "12345678",
        product_name: "   ",
        nutriments: { "energy-kcal_100g": 120, proteins_100g: 10 },
      })
    ).toBeNull();

    expect(
      normalizeOpenFoodFactsProduct({
        code: "12345678",
        product_name: "Producto sin datos nutricionales",
        nutriments: { sodium_100g: 0.2 },
      })
    ).toBeNull();

    expect(
      normalizeOpenFoodFactsProduct({
        code: "12345678",
        product_name: "Producto con macros negativos",
        nutriments: {
          "energy-kcal_100g": 150,
          proteins_100g: -4,
          carbohydrates_100g: 20,
          fat_100g: 5,
        },
      })
    ).toBeNull();
  });
});

describe("rankRegionalFoodItems", () => {
  it("places Argentine products ahead of unrelated or foreign global products and deduplicates barcodes", () => {
    const frenchNoise: FoodCatalogItem = {
      id: "off-3023290008393",
      source: "open_food_facts",
      barcode: "3023290008393",
      name: "Yaourt brassé nature",
      brand: "Danone France",
      kcalPer100g: 62,
      proteinPer100g: 4.1,
      carbsPer100g: 5.2,
      fatPer100g: 2.8,
      portions: [{ label: "100 g", grams: 100 }],
    };

    const foreignMatch: FoodCatalogItem = {
      id: "off-8410000999999",
      source: "open_food_facts",
      barcode: "8410000999999",
      name: "Yogur natural europeo",
      brand: "Hacendado",
      kcalPer100g: 61,
      proteinPer100g: 3.9,
      carbsPer100g: 4.5,
      fatPer100g: 3.0,
      portions: [{ label: "100 g", grams: 100 }],
    };

    const argentineWorldDuplicate: FoodCatalogItem = {
      id: "off-7791337601016",
      source: "open_food_facts",
      barcode: "7791337601016",
      name: "Yogur Griego Natural",
      brand: "La Serenísima",
      kcalPer100g: 78,
      proteinPer100g: 9.6,
      carbsPer100g: 4.1,
      fatPer100g: 2.4,
      portions: [{ label: "100 g", grams: 100 }],
    };

    const argentineNodeHit: FoodCatalogItem = {
      ...argentineWorldDuplicate,
      source: "open_food_facts_ar",
      nameEn: "Natural Greek Yogurt",
    };

    const ranked = rankRegionalFoodItems(
      [frenchNoise, foreignMatch, argentineWorldDuplicate, argentineNodeHit],
      "yogur",
      "es"
    );

    expect(ranked).toHaveLength(3);
    expect(ranked[0].id).toBe("off-7791337601016");
    expect(ranked[0].source).toBe("open_food_facts_ar");
    expect(ranked[0].nameEn).toBe("Natural Greek Yogurt");
    expect(ranked[1].id).toBe("off-8410000999999");
    expect(ranked[2].id).toBe("off-3023290008393");
  });
});

describe("normalizeUsdaFdcFood", () => {
  it("normalizes modern USDA FDC nutrient IDs (1008, 1003, 1005, 1004, 1079) and populates nameEn & portionsEn", () => {
    const item = normalizeUsdaFdcFood({
      fdcId: 2262074,
      description: "Cottage cheese, lowfat, 1% milkfat",
      brandOwner: "USDA Foundation",
      servingSize: 113,
      servingSizeUnit: "g",
      foodNutrients: [
        { nutrientId: 1008, unitName: "KCAL", value: 72.4 },
        { nutrientId: 1003, unitName: "G", value: 12.39 },
        { nutrientId: 1005, unitName: "G", value: 2.72 },
        { nutrientId: 1004, unitName: "G", value: 1.02 },
        { nutrientId: 1079, unitName: "G", value: 0 },
      ],
    });

    expect(item).not.toBeNull();
    expect(item).toMatchObject({
      id: "usda-fdc-2262074",
      source: "usda_api",
      externalId: "2262074",
      name: "Cottage cheese, lowfat, 1% milkfat",
      nameEn: "Cottage cheese, lowfat, 1% milkfat",
      brand: "USDA Foundation",
      kcalPer100g: 72,
      proteinPer100g: 12.4,
      carbsPer100g: 2.7,
      fatPer100g: 1.0,
      fiberPer100g: 0,
    });
    expect(item?.portionsEn).toEqual([
      { label: "1 serving (113 g)", grams: 113 },
      { label: "100 g", grams: 100 },
      { label: "Half serving (50 g)", grams: 50 },
    ]);
  });

  it("normalizes legacy USDA nutrient numbers ('208', '203', '205', '204', '291')", () => {
    const item = normalizeUsdaFdcFood({
      fdcId: "171477",
      description: "Chicken, broilers or fryers, breast, cooked, roasted",
      foodNutrients: [
        { nutrientNumber: "208", value: 165 },
        { nutrientNumber: "203", value: 31.02 },
        { nutrientNumber: "205", value: 0 },
        { nutrientNumber: "204", value: 3.57 },
        { nutrientNumber: "291", value: 0 },
      ],
    });

    expect(item).not.toBeNull();
    expect(item).toMatchObject({
      id: "usda-fdc-171477",
      source: "usda_api",
      kcalPer100g: 165,
      proteinPer100g: 31,
      carbsPer100g: 0,
      fatPer100g: 3.6,
      fiberPer100g: 0,
    });
  });

  it("rejects USDA items with missing description or no macro nutrients", () => {
    expect(
      normalizeUsdaFdcFood({
        fdcId: 999,
        description: "",
        foodNutrients: [{ nutrientId: 1008, value: 100 }],
      })
    ).toBeNull();

    expect(
      normalizeUsdaFdcFood({
        fdcId: 999,
        description: "Mineral supplement",
        foodNutrients: [{ nutrientId: 1087, unitName: "MG", value: 300 }],
      })
    ).toBeNull();
  });
});

describe("GET /api/nutrition/search Route Handler", () => {
  const originalUsdaKey = process.env.USDA_API_KEY;
  const originalPublicUsdaKey = process.env.NEXT_PUBLIC_USDA_API_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalUsdaKey === undefined) {
      delete process.env.USDA_API_KEY;
    } else {
      process.env.USDA_API_KEY = originalUsdaKey;
    }
    if (originalPublicUsdaKey === undefined) {
      delete process.env.NEXT_PUBLIC_USDA_API_KEY;
    } else {
      process.env.NEXT_PUBLIC_USDA_API_KEY = originalPublicUsdaKey;
    }
  });

  it("returns 400 when neither valid q (>= 2 chars) nor valid barcode is provided", async () => {
    const emptyRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search")
    );
    expect(emptyRes.status).toBe(400);

    const shortQRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=a")
    );
    expect(shortQRes.status).toBe(400);

    const badBarcodeRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search?barcode=abc123")
    );
    expect(badBarcodeRes.status).toBe(400);
  });

  it("fetches Open Food Facts barcode v2 endpoint preserving leading zero and custom User-Agent", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 1,
          code: "012345678905",
          product: {
            product_name_es: "Avena Instantánea",
            product_name_en: "Instant Oats",
            brands: "Quaker",
            nutriscore_grade: "a",
            serving_quantity: 40,
            nutriments: {
              "energy-kcal_100g": 375,
              proteins_100g: 13.2,
              carbohydrates_100g: 64.0,
              fat_100g: 6.5,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(
      new Request(
        "http://localhost:3000/api/nutrition/search?barcode=012345678905&locale=en"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toContain(
      "https://ar.openfoodfacts.org/api/v2/product/012345678905.json"
    );
    expect((calledInit as RequestInit).headers).toMatchObject({
      "User-Agent": MOB_NUTRITION_USER_AGENT,
    });

    expect(body.sourceUsed).toBe("open_food_facts_barcode");
    expect(body.items).toHaveLength(1);
    expect(body.items[0].barcode).toBe("012345678905");
    expect(body.items[0].name).toBe("Instant Oats");
    expect(body.items[0].portions[0].label).toBe("1 serving (40 g)");
    expect(body.message).toBeUndefined();
  });

  it("returns friendly message with empty items when barcode is not found in Open Food Facts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 0 }), { status: 404 })
      )
    );

    const res = await GET(
      new Request("http://localhost:3000/api/nutrition/search?barcode=7799999999999")
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toEqual({
      items: [],
      sourceUsed: "open_food_facts_barcode",
      message: "No se encontró ese código de barras en Open Food Facts.",
    });
  });

  it("queries ar.openfoodfacts.org, world.openfoodfacts.org, and USDA FDC in parallel and ranks Argentine hits first", async () => {
    process.env.USDA_API_KEY = "test-usda-key";

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("ar.openfoodfacts.org")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              products: [
                {
                  code: "7791234567890",
                  product_name_es: "Atún en lomitos al natural",
                  product_name_en: "Chunk Light Tuna in Water",
                  brands: "La Campagnola",
                  nutriments: {
                    "energy-kcal_100g": 112,
                    proteins_100g: 25,
                    carbohydrates_100g: 0,
                    fat_100g: 1,
                  },
                },
              ],
            }),
            { status: 200 }
          )
        );
      }
      if (url.includes("world.openfoodfacts.org")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              products: [
                {
                  code: "3012345678901",
                  product_name: "Thon au naturel",
                  brands: "Petit Navire",
                  nutriments: {
                    "energy-kcal_100g": 110,
                    proteins_100g: 24,
                    carbohydrates_100g: 0,
                    fat_100g: 1,
                  },
                },
              ],
            }),
            { status: 200 }
          )
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            foods: [
              {
                fdcId: 175158,
                description: "Fish, tuna, light, canned in water, drained solids",
                foodNutrients: [
                  { nutrientId: 1008, value: 116 },
                  { nutrientId: 1003, value: 25.5 },
                  { nutrientId: 1005, value: 0 },
                  { nutrientId: 1004, value: 0.8 },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=atun")
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(body.sourceUsed).toBe("open_food_facts+usda_api");
    expect(body.items).toHaveLength(3);
    expect(body.items[0].source).toBe("open_food_facts_ar");
    expect(body.items[0].barcode).toBe("7791234567890");
    expect(body.items[1].source).toBe("usda_api");
    expect(body.items[2].source).toBe("open_food_facts");
  });

  it("degrades gracefully to offline_fallback with localized status 200 message when upstream times out or rejects", async () => {
    delete process.env.USDA_API_KEY;
    delete process.env.NEXT_PUBLIC_USDA_API_KEY;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("Timeout", "TimeoutError"))
    );

    const esRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=yogur")
    );
    expect(esRes.status).toBe(200);
    expect(await esRes.json()).toEqual({
      items: [],
      sourceUsed: "offline_fallback",
      message:
        "Sin respuesta externa momentánea; usa los resultados base USDA instantáneos o crea el alimento manual.",
    });

    const enRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=yogurt&locale=en")
    );
    expect(enRes.status).toBe(200);
    expect(await enRes.json()).toEqual({
      items: [],
      sourceUsed: "offline_fallback",
      message:
        "External nutrition service temporarily unavailable; use instant base foods or add a custom item.",
    });
  });

  it("blocks cross-site Fetch Metadata requests with 403 and sets Vary header", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=avena", {
        headers: { "sec-fetch-site": "cross-site" },
      })
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("vary")).toContain("Sec-Fetch-Site");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects queries longer than 80 characters with 400 and enforces per-IP rate limiting", async () => {
    const longQ = "a".repeat(85);
    const longRes = await GET(
      new Request(`http://localhost:3000/api/nutrition/search?q=${longQ}`, {
        headers: { "cf-connecting-ip": "203.0.113.9" },
      })
    );
    expect(longRes.status).toBe(400);

    // Exhaust 20-req/min bucket for a dedicated test IP
    const rateIp = "198.51.100.77";
    let lastStatus = 200;
    for (let i = 0; i < 21; i++) {
      const r = await GET(
        new Request("http://localhost:3000/api/nutrition/search?q=a", {
          headers: { "cf-connecting-ip": rateIp },
        })
      );
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("degrades cleanly to offline_fallback when upstream returns non-JSON HTML error pages and rejects whitespace queries", async () => {
    const wsRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=%20%20%20", {
        headers: {
          "cf-connecting-ip": "203.0.113.41",
          "sec-fetch-site": "same-origin",
        },
      })
    );
    expect(wsRes.status).toBe(400);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<html><body>502 Bad Gateway</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        })
      )
    );

    const htmlRes = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=milanesa", {
        headers: {
          "cf-connecting-ip": "203.0.113.42",
          "sec-fetch-site": "same-origin",
        },
      })
    );
    expect(htmlRes.status).toBe(200);
    const body = await htmlRes.json();
    expect(body.sourceUsed).toBe("offline_fallback");
    expect(body.items).toEqual([]);
  });
});
