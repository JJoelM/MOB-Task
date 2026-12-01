import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MOB_NUTRITION_USER_AGENT,
  normalizeOpenFoodFactsProduct,
  normalizeUsdaFdcFood,
  sanitizeBarcode,
} from "@/lib/nutrition-api";
import { GET } from "@/app/api/nutrition/search/route";

describe("sanitizeBarcode", () => {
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
});

describe("normalizeOpenFoodFactsProduct", () => {
  it("prioritizes Spanish product name, parses Nutri-Score, and builds serving_size portion", () => {
    const item = normalizeOpenFoodFactsProduct({
      code: "7791337601016",
      product_name: "Greek Yogurt Natural",
      product_name_es: "Yogur Griego Natural Sin Azúcar",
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
      source: "open_food_facts",
      externalId: "7791337601016",
      barcode: "7791337601016",
      name: "Yogur Griego Natural Sin Azúcar",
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
  });

  it("converts energy-kj_100g to kcal when energy-kcal_100g is missing and formats numeric serving_quantity", () => {
    const item = normalizeOpenFoodFactsProduct({
      code: "8410076472113",
      product_name: "Tortitas de avena",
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
    expect(item?.kcalPer100g).toBe(400);
    expect(item?.nutriScore).toBeUndefined();
    expect(item?.fiberPer100g).toBe(6.8);
    expect(item?.portions).toEqual([
      { label: "1 porción (30 g)", grams: 30 },
      { label: "100 g", grams: 100 },
      { label: "Media porción (50 g)", grams: 50 },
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

describe("normalizeUsdaFdcFood", () => {
  it("normalizes modern USDA FDC nutrient IDs (1008, 1003, 1005, 1004, 1079)", () => {
    const item = normalizeUsdaFdcFood({
      fdcId: 2262074,
      description: "Cottage cheese, lowfat, 1% milkfat",
      brandOwner: "USDA Foundation",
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
      brand: "USDA Foundation",
      kcalPer100g: 72,
      proteinPer100g: 12.4,
      carbsPer100g: 2.7,
      fatPer100g: 1.0,
      fiberPer100g: 0,
    });
    expect(item?.portions.length).toBeGreaterThanOrEqual(2);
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
        "http://localhost:3000/api/nutrition/search?barcode=012345678905"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toContain("/api/v2/product/012345678905.json");
    expect((calledInit as RequestInit).headers).toMatchObject({
      "User-Agent": MOB_NUTRITION_USER_AGENT,
    });

    expect(body.sourceUsed).toBe("open_food_facts_barcode");
    expect(body.items).toHaveLength(1);
    expect(body.items[0].barcode).toBe("012345678905");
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

  it("combines Open Food Facts and USDA FDC search results in parallel when USDA_API_KEY is configured", async () => {
    process.env.USDA_API_KEY = "test-usda-key";

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("openfoodfacts.org")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              products: [
                {
                  code: "7791234567890",
                  product_name_es: "Atún en lomitos al natural",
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

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(body.sourceUsed).toBe("open_food_facts+usda_api");
    expect(body.items).toHaveLength(2);
    expect(body.items[0].source).toBe("open_food_facts");
    expect(body.items[1].source).toBe("usda_api");
  });

  it("degrades gracefully to offline_fallback with status 200 when upstream times out or rejects", async () => {
    delete process.env.USDA_API_KEY;
    delete process.env.NEXT_PUBLIC_USDA_API_KEY;

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("Timeout", "TimeoutError"))
    );

    const res = await GET(
      new Request("http://localhost:3000/api/nutrition/search?q=yogur")
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body).toEqual({
      items: [],
      sourceUsed: "offline_fallback",
      message:
        "Sin respuesta externa momentánea; usa los resultados base USDA instantáneos o crea el alimento manual.",
    });
  });
});
