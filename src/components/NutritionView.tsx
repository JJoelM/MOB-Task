"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { motion } from "motion/react";
import {
  Award,
  Camera,
  Check,
  Droplets,
  Dumbbell,
  Flame,
  Loader2,
  Lock,
  Minus,
  Plus,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  AppLocale,
  FoodCatalogItem,
  MealSlot,
  MedalTier,
  NutritionGoalIntent,
  NutritionPortionPreset,
} from "@/types/mob";
import { useMob } from "@/context/MobContext";
import {
  DEFAULT_NUTRITION_COMBOS,
  evaluateDailyNutritionMedal,
  scaleFoodMacros,
  searchLocalFoodCatalog,
  summarizeDailyNutrition,
} from "@/lib/nutrition-domain";
import {
  formatLocalizedDate,
  getFoodSourceBadge,
  getMealSlotMeta,
  getMedalLabel,
  getNutritionIntentMeta,
  tr,
} from "@/lib/i18n";
import { ModalDialog } from "@/components/ui/ModalDialog";

type NutritionEntryMode = "search" | "barcode" | "manual";

interface NutritionSearchApiResponse {
  items?: FoodCatalogItem[];
  message?: string;
}

interface DetectedBarcode {
  rawValue: string;
  format?: string;
}

interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

const GOAL_INTENT_ORDER: NutritionGoalIntent[] = ["recomp", "cut", "bulk"];
const MEAL_SLOT_ORDER: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];

function getSlotShortLabels(locale: AppLocale): Record<MealSlot, string> {
  if (locale === "en") {
    return {
      breakfast: "Breakfast",
      lunch: "Lunch",
      snack: "Snack",
      dinner: "Dinner",
    };
  }
  return {
    breakfast: "Desayuno",
    lunch: "Almuerzo",
    snack: "Merienda",
    dinner: "Cena",
  };
}

function getEntryModeOptions(locale: AppLocale): Array<{
  id: NutritionEntryMode;
  label: string;
  hint: string;
}> {
  if (locale === "en") {
    return [
      {
        id: "search",
        label: "Search food",
        hint: "0ms AR/USDA + Supermarket",
      },
      {
        id: "barcode",
        label: "Barcode (EAN / UPC)",
        hint: "8–14 digits or camera",
      },
      {
        id: "manual",
        label: "Custom food",
        hint: "Quick manual entry",
      },
    ];
  }
  return [
    {
      id: "search",
      label: "Buscar alimento",
      hint: "ARGENFOODS/USDA 0ms + Súper",
    },
    {
      id: "barcode",
      label: "Código de barras (EAN)",
      hint: "8–14 dígitos o cámara",
    },
    {
      id: "manual",
      label: "Alimento manual",
      hint: "Carga libre rápida",
    },
  ];
}

const DEFAULT_COMBO_IDS = new Set(DEFAULT_NUTRITION_COMBOS.map((c) => c.id));

const DEFAULT_COMBO_EN_TITLES: Record<string, string> = {
  "combo-eggs-toast": "Scrambled eggs + whole-wheat toast",
  "combo-chicken-rice": "Grilled chicken breast + rice & salad",
  "combo-yogurt-oats": "Plain yogurt + oats & banana",
  "combo-tuna-avocado": "Canned tuna + avocado & rice",
  "combo-mate-toast": "Mate + toast with light cream cheese & eggs",
  "combo-milanesa-salad": "Baked beef milanesa + tomato salad",
};

function getLocalizedComboTitle(
  combo: { id: string; title: string },
  locale: AppLocale
): string {
  if (locale === "en" && DEFAULT_COMBO_EN_TITLES[combo.id]) {
    return DEFAULT_COMBO_EN_TITLES[combo.id];
  }
  return combo.title;
}

const MEDAL_BADGE_STYLES: Record<
  MedalTier,
  { bgVar: string; textClass: string }
> = {
  bronze: {
    bgVar: "var(--medal-bronze)",
    textClass: "text-white",
  },
  silver: {
    bgVar: "var(--medal-silver)",
    textClass: "text-white",
  },
  gold: {
    bgVar: "var(--medal-gold)",
    textClass: "text-white",
  },
};

const MEDAL_RANK: Record<MedalTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
};

function getCurrentHourMealSlot(): MealSlot {
  const hour = new Date().getHours();
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 19) return "snack";
  return "dinner";
}

function formatMacroValue(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function parseNonNegativeDecimal(raw: string): number {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function resolveLocalizedFood(
  item: FoodCatalogItem,
  locale: AppLocale
): {
  displayFoodName: string;
  displayPortions: NutritionPortionPreset[];
} {
  const displayFoodName =
    locale === "en" && item.nameEn ? item.nameEn : item.name;
  const displayPortions =
    locale === "en" && item.portionsEn ? item.portionsEn : item.portions;
  return { displayFoodName, displayPortions };
}

function getEffectivePortions(
  food: FoodCatalogItem,
  locale: AppLocale
): NutritionPortionPreset[] {
  const { displayPortions } = resolveLocalizedFood(food, locale);
  const base =
    Array.isArray(displayPortions) && displayPortions.length > 0
      ? displayPortions
      : locale === "en"
      ? [
          { label: "1 serving", grams: 150 },
          { label: "1 cup", grams: 200 },
        ]
      : [
          { label: "1 porción", grams: 150 },
          { label: "1 taza", grams: 200 },
        ];
  const has100g = base.some((p) => Math.round(p.grams) === 100);
  return has100g ? base : [...base, { label: "100 g", grams: 100 }];
}

function NutriScoreBadge({ score }: { score?: FoodCatalogItem["nutriScore"] }) {
  if (!score) return null;
  const upper = score.toUpperCase();

  let toneClasses =
    "border-[var(--border-strong)] bg-[var(--bg-muted)] text-[var(--text-primary)]";
  if (score === "a" || score === "b") {
    toneClasses =
      "border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)] text-[var(--accent-sage)]";
  } else if (score === "d" || score === "e") {
    toneClasses =
      "border-[var(--medal-bronze)]/40 bg-[var(--accent-action-soft)] text-[var(--medal-bronze)]";
  }

  return (
    <span
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${toneClasses}`}
      aria-label={`Nutri-Score ${upper}`}
    >
      Nutri-Score {upper}
    </span>
  );
}

export function NutritionView() {
  const {
    state,
    locale,
    todayKey,
    nutritionTargets,
    setNutritionIntent,
    logNutritionEntry,
    logNutritionCombo,
    deleteNutritionEntry,
    saveNutritionCombo,
    deleteNutritionCombo,
    addWaterMl,
  } = useMob();

  const slotShortLabels = useMemo(() => getSlotShortLabels(locale), [locale]);
  const mealSlotMeta = useMemo(() => getMealSlotMeta(locale), [locale]);
  const nutritionIntentMeta = useMemo(
    () => getNutritionIntentMeta(locale),
    [locale]
  );
  const entryModeOptions = useMemo(() => getEntryModeOptions(locale), [locale]);

  // Active meal slot & entry mode (SSR-safe default, synced to local hour on mount)
  const [activeMealSlot, setActiveMealSlot] = useState<MealSlot>("breakfast");
  const [entryMode, setEntryMode] = useState<NutritionEntryMode>("search");

  // Search state (local 0ms ARGENFOODS/USDA + remote Open Food Facts)
  const [foodQuery, setFoodQuery] = useState("");
  const [foodQueryError, setFoodQueryError] = useState<string | null>(null);
  const [remoteResults, setRemoteResults] = useState<FoodCatalogItem[]>([]);
  const [remoteMessage, setRemoteMessage] = useState<string | null>(null);
  const [hasSearchedRemote, setHasSearchedRemote] = useState(false);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);

  // Barcode lookup state
  const [barcodeStr, setBarcodeStr] = useState("");
  const [barcodeEdited, setBarcodeEdited] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [barcodeResults, setBarcodeResults] = useState<FoodCatalogItem[]>([]);
  const [barcodeMessage, setBarcodeMessage] = useState<string | null>(null);
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);

  // Progressive BarcodeDetector camera support
  const [supportsBarcodeCamera, setSupportsBarcodeCamera] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraStatusMessage, setCameraStatusMessage] = useState<string | null>(
    null
  );

  // Manual food entry state
  const [manualName, setManualName] = useState("");
  const [manualPortionLabel, setManualPortionLabel] = useState(() =>
    locale === "en" ? "1 serving" : "1 porción"
  );
  const [manualGramsStr, setManualGramsStr] = useState("100");
  const [manualKcalStr, setManualKcalStr] = useState("");
  const [manualProteinStr, setManualProteinStr] = useState("");
  const [manualCarbsStr, setManualCarbsStr] = useState("0");
  const [manualFatStr, setManualFatStr] = useState("0");
  const [manualError, setManualError] = useState<string | null>(null);

  // Portion & Gram Selector Modal state
  const [selectedFood, setSelectedFood] = useState<FoodCatalogItem | null>(null);
  const [portionGramsStr, setPortionGramsStr] = useState("100");
  const [selectedPortionLabel, setSelectedPortionLabel] = useState("100 g");
  const [portionModalSlot, setPortionModalSlot] =
    useState<MealSlot>("breakfast");
  const [portionError, setPortionError] = useState<string | null>(null);

  // Save current meal as Combo Modal state
  const [isComboModalOpen, setIsComboModalOpen] = useState(false);
  const [newComboTitle, setNewComboTitle] = useState("");
  const [newComboError, setNewComboError] = useState<string | null>(null);

  // Accessible IDs
  const baseId = useId();
  const searchHeadingId = `${baseId}-search-heading`;
  const foodQueryInputId = `${baseId}-food-query`;
  const foodQueryErrorId = `${baseId}-food-query-error`;
  const barcodeInputId = `${baseId}-barcode-input`;
  const barcodeHelpId = `${baseId}-barcode-help`;
  const barcodeErrorId = `${baseId}-barcode-error`;
  const manualFormHeadingId = `${baseId}-manual-heading`;
  const manualNameId = `${baseId}-manual-name`;
  const manualPortionId = `${baseId}-manual-portion`;
  const manualGramsId = `${baseId}-manual-grams`;
  const manualKcalId = `${baseId}-manual-kcal`;
  const manualProteinId = `${baseId}-manual-protein`;
  const manualCarbsId = `${baseId}-manual-carbs`;
  const manualFatId = `${baseId}-manual-fat`;
  const manualErrorId = `${baseId}-manual-error`;
  const portionGramsInputId = `${baseId}-portion-grams`;
  const portionErrorId = `${baseId}-portion-error`;
  const comboTitleInputId = `${baseId}-combo-title`;
  const comboErrorId = `${baseId}-combo-error`;

  // Refs for focus management & camera
  const searchSectionRef = useRef<HTMLElement>(null);
  const foodQueryInputRef = useRef<HTMLInputElement>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);
  const manualNameInputRef = useRef<HTMLInputElement>(null);
  const manualKcalInputRef = useRef<HTMLInputElement>(null);
  const portionGramsInputRef = useRef<HTMLInputElement>(null);
  const comboTitleInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Feature-detect BarcodeDetector & sync initial meal slot safely on client mount
  useEffect(() => {
    setActiveMealSlot(getCurrentHourMealSlot());
    const supported =
      typeof window !== "undefined" &&
      "BarcodeDetector" in window &&
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia);
    setSupportsBarcodeCamera(supported);
  }, []);

  // Keep default untouched manual portion label synced when user toggles language
  useEffect(() => {
    setManualPortionLabel((prev) => {
      if (locale === "en" && prev === "1 porción") return "1 serving";
      if (locale === "es" && prev === "1 serving") return "1 porción";
      return prev;
    });
  }, [locale]);

  // Daily summary, medal, and water metrics
  const todaySummary = useMemo(
    () => summarizeDailyNutrition(state.nutritionLogs, todayKey),
    [state.nutritionLogs, todayKey]
  );

  const liveEvaluatedMedal = useMemo(
    () =>
      evaluateDailyNutritionMedal({
        kcal: todaySummary.kcal,
        proteinG: todaySummary.proteinG,
        entryCount: todaySummary.logsForDay.length,
        targets: nutritionTargets,
      }),
    [todaySummary, nutritionTargets]
  );

  const todayMedal: MedalTier | undefined = useMemo(() => {
    const stored = state.nutritionMedalByDate[todayKey];
    if (!stored) return liveEvaluatedMedal;
    if (!liveEvaluatedMedal) return stored;
    return MEDAL_RANK[liveEvaluatedMedal] >= MEDAL_RANK[stored]
      ? liveEvaluatedMedal
      : stored;
  }, [state.nutritionMedalByDate, todayKey, liveEvaluatedMedal]);

  const todayWaterMl = state.waterByDate[todayKey] ?? 0;
  const waterGlasses = Math.round(todayWaterMl / 250);
  const waterPct = Math.min(
    100,
    Math.round(
      (todayWaterMl / Math.max(1, nutritionTargets.waterTargetMl)) * 100
    )
  );

  const proteinPct = Math.min(
    100,
    Math.round(
      (todaySummary.proteinG / Math.max(1, nutritionTargets.proteinTargetG)) *
        100
    )
  );

  const isAboveKcalMax = todaySummary.kcal > nutritionTargets.kcalMax;
  const isWithinKcalZone =
    todaySummary.kcal >= nutritionTargets.kcalMin &&
    todaySummary.kcal <= nutritionTargets.kcalMax;

  const energyBarPct = Math.min(
    100,
    Math.round(
      (todaySummary.kcal / Math.max(1, nutritionTargets.kcalMax)) * 100
    )
  );

  const energyBarColor = isAboveKcalMax
    ? "var(--medal-gold)"
    : isWithinKcalZone
    ? "var(--accent-sage)"
    : "var(--accent-focus)";

  // Grouped logs by meal slot for today
  const logsByMealSlot = useMemo(() => {
    const grouped: Record<MealSlot, typeof todaySummary.logsForDay> = {
      breakfast: [],
      lunch: [],
      snack: [],
      dinner: [],
    };
    for (const entry of todaySummary.logsForDay) {
      grouped[entry.mealSlot].push(entry);
    }
    return grouped;
  }, [todaySummary.logsForDay]);

  const activeSlotLogs = logsByMealSlot[activeMealSlot];

  // Instant 0ms local ARGENFOODS / USDA search results
  const localUsdaMatches = useMemo(
    () => searchLocalFoodCatalog(foodQuery, locale, 10),
    [foodQuery, locale]
  );

  // Open Portion & Gram Drawer for a selected FoodCatalogItem
  const openPortionDrawer = useCallback(
    (food: FoodCatalogItem) => {
      const portions = getEffectivePortions(food, locale);
      const firstPreset = portions[0] ?? { label: "100 g", grams: 100 };
      setSelectedFood(food);
      setPortionGramsStr(String(firstPreset.grams));
      setSelectedPortionLabel(firstPreset.label);
      setPortionModalSlot(activeMealSlot);
      setPortionError(null);
    },
    [activeMealSlot, locale]
  );

  // Barcode API lookup helper (reused by form submit & camera scan)
  const executeBarcodeLookup = useCallback(
    async (cleanCode: string) => {
      setIsLookingUpBarcode(true);
      setBarcodeError(null);
      setBarcodeMessage(null);

      try {
        const res = await fetch(
          `/api/nutrition/search?barcode=${encodeURIComponent(cleanCode)}&locale=${encodeURIComponent(locale)}`,
          { method: "GET" }
        );
        const data = (await res
          .json()
          .catch(() => ({}))) as NutritionSearchApiResponse;

        if (!res.ok) {
          setBarcodeResults([]);
          setBarcodeMessage(
            data.message ??
              tr(
                locale,
                "No pudimos consultar el código en este momento. Puedes usar búsqueda base o carga manual.",
                "Couldn't look up that barcode right now. You can use base search or custom food entry."
              )
          );
          return;
        }

        const items = Array.isArray(data.items) ? data.items : [];
        setBarcodeResults(items);
        setBarcodeMessage(
          data.message ??
            (items.length === 0
              ? tr(
                  locale,
                  `Sin coincidencias para el código ${cleanCode}. Puedes cargarlo en Alimento manual.`,
                  `No matches found for barcode ${cleanCode}. You can add it via Custom food.`
                )
              : null)
        );

        if (items.length === 1) {
          openPortionDrawer(items[0]);
        }
      } catch {
        setBarcodeResults([]);
        setBarcodeMessage(
          tr(
            locale,
            "Sin conexión con el catálogo de códigos ahora mismo. El catálogo base y carga manual siguen activos.",
            "Barcode catalog offline right now. Instant base catalog and custom food entry remain active."
          )
        );
      } finally {
        setIsLookingUpBarcode(false);
      }
    },
    [locale, openPortionDrawer]
  );

  // Camera lifecycle when camera modal opens/closes
  useEffect(() => {
    if (!isCameraModalOpen || !supportsBarcodeCamera) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let scanTimer: ReturnType<typeof setTimeout> | null = null;

    const startScanner = async () => {
      setCameraStatusMessage(
        tr(
          locale,
          "Apunta la cámara al código de barras del envase…",
          "Point your camera at the package barcode…"
        )
      );
      try {
        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
        ).BarcodeDetector;
        if (!DetectorCtor) {
          setCameraStatusMessage(
            tr(
              locale,
              "El lector nativo no está disponible en este navegador.",
              "Native barcode scanner is not available in this browser."
            )
          );
          return;
        }

        const detector = new DetectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
        });

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => undefined);
        }

        const tick = async () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2) {
            try {
              const detected = await detector.detect(v);
              const hit = detected.find((d) =>
                /^[0-9]{8,14}$/.test((d.rawValue ?? "").trim())
              );
              if (hit) {
                const code = hit.rawValue.trim();
                setBarcodeStr(code);
                setBarcodeEdited(true);
                setBarcodeError(null);
                setIsCameraModalOpen(false);
                void executeBarcodeLookup(code);
                return;
              }
            } catch {
              // Ignore transient frame decode errors while focusing
            }
          }
          scanTimer = setTimeout(tick, 260);
        };

        scanTimer = setTimeout(tick, 300);
      } catch {
        if (!cancelled) {
          setCameraStatusMessage(
            tr(
              locale,
              "No se pudo acceder a la cámara. Revisa los permisos o escribe el código EAN manualmente.",
              "Could not access the camera. Check permissions or type the EAN/UPC code manually."
            )
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      if (scanTimer) clearTimeout(scanTimer);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [isCameraModalOpen, supportsBarcodeCamera, executeBarcodeLookup, locale]);

  // Remote Open Food Facts search handler
  const handleRemoteFoodSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = foodQuery.trim();
    if (trimmed.length < 2) {
      setFoodQueryError(
        tr(
          locale,
          "Escribe al menos 2 letras para buscar marcas o productos de supermercado.",
          "Type at least 2 characters to search brands or supermarket products."
        )
      );
      foodQueryInputRef.current?.focus();
      return;
    }

    setFoodQueryError(null);
    setIsSearchingRemote(true);
    setHasSearchedRemote(true);
    setRemoteMessage(null);

    try {
      const res = await fetch(
        `/api/nutrition/search?q=${encodeURIComponent(trimmed)}&locale=${encodeURIComponent(locale)}`,
        { method: "GET" }
      );
      const data = (await res
        .json()
        .catch(() => ({}))) as NutritionSearchApiResponse;

      if (!res.ok) {
        setRemoteResults([]);
        setRemoteMessage(
          data.message ??
            tr(
              locale,
              "El catálogo remoto tardó en responder. Tus resultados base siguen listos arriba.",
              "Remote catalog took too long to respond. Your instant base results remain ready above."
            )
        );
        return;
      }

      const items = Array.isArray(data.items) ? data.items : [];
      setRemoteResults(items);
      setRemoteMessage(
        data.message ??
          (items.length === 0
            ? tr(
                locale,
                `No encontramos marcas externas para "${trimmed}". Puedes elegir un alimento base arriba o cargarlo manualmente.`,
                `No external brands found for "${trimmed}". Pick a base food above or enter it manually.`
              )
            : null)
      );
    } catch {
      setRemoteResults([]);
      setRemoteMessage(
        tr(
          locale,
          "Modo sin conexión remota: usa los resultados instantáneos ARGENFOODS/USDA o Alimento manual.",
          "Offline mode: use instant ARGENFOODS/USDA results above or Custom food."
        )
      );
    } finally {
      setIsSearchingRemote(false);
    }
  };

  // Validate barcode string (8-14 digits, preserving leading zeros)
  const validateBarcode = (value: string): string | null => {
    const clean = value.trim();
    if (!/^[0-9]{8,14}$/.test(clean)) {
      return tr(
        locale,
        "Ingresa entre 8 y 14 dígitos numéricos (EAN / UPC, incluyendo ceros iniciales).",
        "Enter 8 to 14 numeric digits (EAN / UPC, including leading zeros)."
      );
    }
    return null;
  };

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBarcodeEdited(true);
    const err = validateBarcode(barcodeStr);
    if (err) {
      setBarcodeError(err);
      barcodeInputRef.current?.focus();
      return;
    }
    await executeBarcodeLookup(barcodeStr.trim());
  };

  // Manual food entry submit
  const handleManualFoodSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = manualName.trim();
    if (cleanName.length < 2) {
      setManualError(
        tr(
          locale,
          "Escribe el nombre del alimento (mínimo 2 caracteres).",
          "Enter the food name (at least 2 characters)."
        )
      );
      manualNameInputRef.current?.focus();
      return;
    }

    const grams = Math.round(parseNonNegativeDecimal(manualGramsStr));
    const kcal = Math.round(parseNonNegativeDecimal(manualKcalStr));
    const proteinG = Number(
      parseNonNegativeDecimal(manualProteinStr).toFixed(1)
    );
    const carbsG = Number(parseNonNegativeDecimal(manualCarbsStr).toFixed(1));
    const fatG = Number(parseNonNegativeDecimal(manualFatStr).toFixed(1));

    if (grams <= 0 || (kcal <= 0 && proteinG <= 0)) {
      setManualError(
        tr(
          locale,
          "Indica gramos mayores a 0 y al menos calorías o gramos de proteína.",
          "Enter grams greater than 0 and at least calories or protein grams."
        )
      );
      manualKcalInputRef.current?.focus();
      return;
    }

    setManualError(null);
    const label = manualPortionLabel.trim() || `${grams} g`;

    logNutritionEntry({
      date: todayKey,
      mealSlot: activeMealSlot,
      foodName: cleanName,
      source: "custom",
      grams,
      portionLabel: label,
      kcal,
      proteinG,
      carbsG,
      fatG,
    });

    setManualName("");
    setManualKcalStr("");
    setManualProteinStr("");
    setManualCarbsStr("0");
    setManualFatStr("0");
    setManualPortionLabel(locale === "en" ? "1 serving" : "1 porción");
    setManualGramsStr("100");
  };

  // Portion Drawer computed values & handlers
  const parsedPortionGrams = useMemo(() => {
    const val = parseNonNegativeDecimal(portionGramsStr);
    return val > 0 ? Math.round(val) : 0;
  }, [portionGramsStr]);

  const scaledPreview = useMemo(() => {
    if (!selectedFood) {
      return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    }
    return scaleFoodMacros(selectedFood, parsedPortionGrams);
  }, [selectedFood, parsedPortionGrams]);

  const effectivePortions = useMemo(
    () => (selectedFood ? getEffectivePortions(selectedFood, locale) : []),
    [selectedFood, locale]
  );

  const selectedFoodDisplayName = useMemo(() => {
    if (!selectedFood) return "";
    const { displayFoodName } = resolveLocalizedFood(selectedFood, locale);
    return displayFoodName;
  }, [selectedFood, locale]);

  const handleSelectPortionPreset = (preset: NutritionPortionPreset) => {
    setPortionError(null);
    setPortionGramsStr(String(preset.grams));
    setSelectedPortionLabel(preset.label);
  };

  const adjustPortionGrams = (delta: number) => {
    setPortionError(null);
    const next = Math.max(5, (parsedPortionGrams || 100) + delta);
    setPortionGramsStr(String(next));
    setSelectedPortionLabel(`${next} g`);
  };

  const handleConfirmPortionLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFood) return;

    if (parsedPortionGrams <= 0) {
      setPortionError(
        tr(
          locale,
          "Ingresa una cantidad mayor a 0 gramos.",
          "Enter an amount greater than 0 grams."
        )
      );
      portionGramsInputRef.current?.focus();
      return;
    }

    const cleanLabel =
      selectedPortionLabel.trim() || `${parsedPortionGrams} g`;
    const { displayFoodName } = resolveLocalizedFood(selectedFood, locale);

    logNutritionEntry({
      date: todayKey,
      mealSlot: portionModalSlot,
      foodName: displayFoodName,
      brand: selectedFood.brand,
      source: selectedFood.source,
      grams: parsedPortionGrams,
      portionLabel: cleanLabel,
      kcal: scaledPreview.kcal,
      proteinG: scaledPreview.proteinG,
      carbsG: scaledPreview.carbsG,
      fatG: scaledPreview.fatG,
    });

    setActiveMealSlot(portionModalSlot);
    setSelectedFood(null);
  };

  // Save current active meal slot items as a reusable 1-tap Combo
  const openSaveComboModal = () => {
    if (activeSlotLogs.length === 0) return;
    const suggestedTitle = `${slotShortLabels[activeMealSlot]}: ${activeSlotLogs
      .slice(0, 2)
      .map((i) => i.foodName.split(" ")[0])
      .join(" + ")}`;
    setNewComboTitle(suggestedTitle);
    setNewComboError(null);
    setIsComboModalOpen(true);
  };

  const handleSaveCurrentMealAsCombo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComboTitle.trim();
    if (trimmed.length < 2) {
      setNewComboError(
        tr(
          locale,
          "Escribe un nombre corto para identificar tu combo.",
          "Enter a short name to identify your combo."
        )
      );
      comboTitleInputRef.current?.focus();
      return;
    }
    if (activeSlotLogs.length === 0) {
      setIsComboModalOpen(false);
      return;
    }

    saveNutritionCombo({
      title: trimmed,
      mealSlot: activeMealSlot,
      items: activeSlotLogs.map((item) => ({
        foodName: item.foodName,
        grams: item.grams,
        portionLabel: item.portionLabel,
        kcal: item.kcal,
        proteinG: item.proteinG,
        carbsG: item.carbsG,
        fatG: item.fatG,
      })),
    });

    setIsComboModalOpen(false);
    setNewComboTitle("");
    setNewComboError(null);
  };

  const jumpToSlotSearch = (slot: MealSlot) => {
    setActiveMealSlot(slot);
    searchSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    if (entryMode === "search") {
      foodQueryInputRef.current?.focus();
    } else if (entryMode === "barcode") {
      barcodeInputRef.current?.focus();
    } else {
      manualNameInputRef.current?.focus();
    }
  };

  return (
    <div className="space-y-6">
      {/* =====================================================================
       * 1. 1-SECOND SCANNABLE HEADER + GOAL INTENT + DUAL PROGRESS + WATER
       * ===================================================================== */}
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] capitalize">
              {formatLocalizedDate(todayKey, locale)}
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              {tr(locale, "Nutrición Consciente", "Mindful Nutrition")}
            </h1>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Lock
              className="w-3.5 h-3.5 text-[var(--accent-sage)] shrink-0"
              aria-hidden="true"
            />
            <span>
              {tr(
                locale,
                "100% privado · Calibrado con tu cuerpo",
                "100% private · Calibrated to your body"
              )}
            </span>
          </div>
        </div>

        {/* Goal Intent Switcher + Calibration Badges */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 font-semibold text-[var(--text-primary)]">
                {nutritionTargets.leanBodyMassKg !== undefined
                  ? tr(
                      locale,
                      `Masa magra ref.: ${formatMacroValue(
                        nutritionTargets.leanBodyMassKg
                      )} kg`,
                      `Ref. lean mass: ${formatMacroValue(
                        nutritionTargets.leanBodyMassKg
                      )} kg`
                    )
                  : tr(
                      locale,
                      `Peso ref.: ${formatMacroValue(
                        nutritionTargets.referenceWeightKg
                      )} kg`,
                      `Ref. weight: ${formatMacroValue(
                        nutritionTargets.referenceWeightKg
                      )} kg`
                    )}
              </span>

              {nutritionTargets.trainedToday && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)] px-3 py-1 font-bold text-[var(--accent-sage)]">
                  <Dumbbell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {tr(
                      locale,
                      `+${nutritionTargets.trainingBonusKcal} kcal recuperación de entreno activa`,
                      `+${nutritionTargets.trainingBonusKcal} kcal workout recovery active`
                    )}
                  </span>
                </span>
              )}
            </div>

            <span className="text-xs text-[var(--text-secondary)]">
              {nutritionIntentMeta[state.nutritionIntent].summary}
            </span>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {tr(locale, "Enfoque nutricional actual", "Current nutrition goal")}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
              {GOAL_INTENT_ORDER.map((intent) => {
                const radioId = `${baseId}-intent-${intent}`;
                const isSelected = state.nutritionIntent === intent;
                return (
                  <div key={intent} className="relative min-w-0">
                    <input
                      type="radio"
                      id={radioId}
                      name="nutritionGoalIntent"
                      value={intent}
                      checked={isSelected}
                      onChange={() => setNutritionIntent(intent)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={radioId}
                      className={`min-h-12 flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 cursor-pointer transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent-action)] peer-focus-visible:outline-offset-2 ${
                        isSelected
                          ? "border-[var(--accent-sage)] bg-[var(--accent-sage-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="min-w-0 truncate text-sm font-bold">
                        {nutritionIntentMeta[intent].label}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-[var(--accent-sage)] bg-[var(--accent-sage)] text-white"
                            : "border-[var(--border-strong)] bg-[var(--bg-card)]"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>
        </div>

        {/* Dual Non-Punitive Progress Card + Hydration Card Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Dual Non-Punitive Progress Card */}
          <section
            aria-label={tr(
              locale,
              "Progreso nutricional del día",
              "Daily nutrition progress"
            )}
            className="min-w-0 lg:col-span-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame
                  className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {tr(
                    locale,
                    "Balance Nutricional de Hoy",
                    "Today's Nutrition Balance"
                  )}
                </h2>
              </div>

              {/* Earned Daily Nutrition Medal */}
              {todayMedal ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-2xs ${MEDAL_BADGE_STYLES[todayMedal].textClass}`}
                  style={{ backgroundColor: MEDAL_BADGE_STYLES[todayMedal].bgVar }}
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {tr(locale, "Medalla Nutricional", "Nutrition Medal")}:{" "}
                    {getMedalLabel(todayMedal, locale)}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                  <Award
                    className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {tr(locale, "Medalla: Por desbloquear", "Medal: Yet to unlock")}
                  </span>
                </span>
              )}
            </div>

            {/* Bar 1: Proteína */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {tr(locale, "Proteína saciante", "Satiating protein")}
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatMacroValue(todaySummary.proteinG)} /{" "}
                  {nutritionTargets.proteinTargetG} g
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={tr(
                  locale,
                  "Progreso diario de proteína",
                  "Daily protein progress"
                )}
                aria-valuenow={Math.round(todaySummary.proteinG)}
                aria-valuemin={0}
                aria-valuemax={nutritionTargets.proteinTargetG}
                className="h-3 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden"
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: "var(--accent-sage)" }}
                  initial={false}
                  animate={{ width: `${proteinPct}%` }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                />
              </div>
            </div>

            {/* Bar 2: Zona Saludable de Energía */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {tr(locale, "Zona Saludable de Energía", "Healthy Energy Zone")}
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {todaySummary.kcal} kcal{" "}
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    · {tr(locale, "Rango", "Range")} {nutritionTargets.kcalMin}–
                    {nutritionTargets.kcalMax} kcal
                  </span>
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={tr(
                  locale,
                  "Zona saludable de energía diaria",
                  "Daily healthy energy zone"
                )}
                aria-valuenow={todaySummary.kcal}
                aria-valuemin={0}
                aria-valuemax={nutritionTargets.kcalMax}
                className="h-3 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden"
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: energyBarColor }}
                  initial={false}
                  animate={{ width: `${energyBarPct}%` }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                />
              </div>

              {isAboveKcalMax ? (
                <p
                  role="status"
                  className="text-xs font-semibold text-[var(--medal-gold)] pt-0.5"
                >
                  {tr(
                    locale,
                    "Energía alta hoy · Sin culpa, enfócate en hidratación y saciedad",
                    "Higher energy today · Zero guilt—focus on hydration and satiety"
                  )}
                </p>
              ) : isWithinKcalZone ? (
                <p className="text-xs font-medium text-[var(--accent-sage)] pt-0.5">
                  {tr(
                    locale,
                    "En zona saludable y flexible (±10% de tu objetivo)",
                    "Within flexible healthy zone (±10% of your target)"
                  )}
                </p>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] pt-0.5 tabular-nums">
                  {tr(
                    locale,
                    `Referencia central: ${nutritionTargets.kcalTarget} kcal · Suma energía a tu ritmo`,
                    `Center target: ${nutritionTargets.kcalTarget} kcal · Fuel up at your pace`
                  )}
                </p>
              )}
            </div>

            {/* Guide Macro Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-subtle)] tabular-nums">
              <span className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                {tr(locale, "Carbos", "Carbs")} ~{formatMacroValue(todaySummary.carbsG)}/
                {nutritionTargets.carbsGuideG}g
              </span>
              <span className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                {tr(locale, "Grasas", "Fats")} ~{formatMacroValue(todaySummary.fatG)}/
                {nutritionTargets.fatGuideG}g
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)] ml-auto">
                {todaySummary.logsForDay.length}{" "}
                {todaySummary.logsForDay.length === 1
                  ? tr(locale, "registro hoy", "entry today")
                  : tr(locale, "registros hoy", "entries today")}
              </span>
            </div>
          </section>

          {/* Hidratación en 1 Toque Card */}
          <section
            aria-label={tr(locale, "Hidratación en 1 toque", "1-tap hydration")}
            className="min-w-0 lg:col-span-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Droplets
                    className="w-4 h-4 text-[var(--accent-focus)] shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-bold text-[var(--text-primary)] truncate">
                    {tr(locale, "Hidratación en 1 Toque", "1-Tap Hydration")}
                  </h2>
                </div>
                <span className="shrink-0 rounded-xl bg-[var(--accent-focus-soft)] px-2.5 py-1 text-xs font-bold tabular-nums text-[var(--accent-focus)]">
                  {waterGlasses}{" "}
                  {waterGlasses === 1
                    ? tr(locale, "vaso", "glass")
                    : tr(locale, "vasos", "glasses")}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-lg font-bold text-[var(--text-primary)]">
                    {todayWaterMl} / {nutritionTargets.waterTargetMl} ml
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {waterPct}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={tr(
                    locale,
                    "Progreso diario de hidratación",
                    "Daily hydration progress"
                  )}
                  aria-valuenow={todayWaterMl}
                  aria-valuemin={0}
                  aria-valuemax={nutritionTargets.waterTargetMl}
                  className="h-3 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden"
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      backgroundColor:
                        todayWaterMl >= nutritionTargets.waterTargetMl
                          ? "var(--accent-sage)"
                          : "var(--accent-focus)",
                    }}
                    initial={false}
                    animate={{ width: `${waterPct}%` }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => addWaterMl(250)}
                className="min-w-0 min-h-12 rounded-2xl border border-[var(--accent-focus)]/40 bg-[var(--accent-focus-soft)] px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-bold leading-tight text-center text-[var(--accent-focus)] hover:border-[var(--accent-focus)] transition-colors cursor-pointer tabular-nums"
              >
                {tr(locale, "+250 ml (Vaso)", "+250 ml (Glass)")}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => addWaterMl(500)}
                className="min-w-0 min-h-12 rounded-2xl border border-[var(--accent-sage)]/40 bg-[var(--accent-sage-soft)] px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-bold leading-tight text-center text-[var(--accent-sage)] hover:border-[var(--accent-sage)] transition-colors cursor-pointer tabular-nums"
              >
                {tr(locale, "+500 ml (Botella)", "+500 ml (Bottle)")}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => addWaterMl(-250)}
                disabled={todayWaterMl <= 0}
                aria-label={tr(
                  locale,
                  "Deshacer 250 ml de agua",
                  "Undo 250 ml of water"
                )}
                className="min-w-0 min-h-12 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-semibold leading-tight text-center text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer tabular-nums"
              >
                -250 ml
              </motion.button>
            </div>
          </section>
        </div>
      </header>

      {/* =====================================================================
       * 2. COMBOS FRECUENTES EN 1 TOQUE
       * ===================================================================== */}
      <section
        aria-label={tr(
          locale,
          "Combos frecuentes en 1 toque",
          "1-tap frequent meal combos"
        )}
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="w-4 h-4 text-[var(--accent-action)] shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {tr(
                  locale,
                  "Combos Frecuentes en 1 Toque",
                  "1-Tap Meal Combos"
                )}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {tr(locale, "Se suman directo a ", "Added directly to ")}
              <strong className="text-[var(--text-primary)]">
                {slotShortLabels[activeMealSlot]}
              </strong>{" "}
              {tr(locale, "(puedes cambiar el bloque abajo)", "(switch meal slot below)")}
            </p>
          </div>

          {activeSlotLogs.length > 0 && (
            <button
              type="button"
              onClick={openSaveComboModal}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-2xl border border-[var(--accent-action)]/45 bg-[var(--accent-action-soft)] px-3.5 py-2 text-xs font-bold text-[var(--accent-action)] hover:border-[var(--accent-action)] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  locale,
                  "+ Guardar comida actual como Combo",
                  "+ Save current meal as Combo"
                )}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {state.nutritionCombos.map((combo) => {
            const totals = combo.items.reduce(
              (acc, item) => ({
                kcal: acc.kcal + (Number(item.kcal) || 0),
                proteinG: acc.proteinG + (Number(item.proteinG) || 0),
              }),
              { kcal: 0, proteinG: 0 }
            );
            const isCustomCombo = !DEFAULT_COMBO_IDS.has(combo.id);
            const comboDisplayTitle = getLocalizedComboTitle(combo, locale);

            return (
              <div
                key={combo.id}
                className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                    {comboDisplayTitle}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-[var(--text-secondary)]">
                    <span className="font-bold text-[var(--accent-sage)]">
                      {formatMacroValue(Number(totals.proteinG.toFixed(1)))} g
                      prot
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {Math.round(totals.kcal)} kcal
                    </span>
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      ({combo.items.length} {tr(locale, "alim.", "items")})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isCustomCombo && (
                    <button
                      type="button"
                      onClick={() => deleteNutritionCombo(combo.id)}
                      aria-label={tr(
                        locale,
                        `Eliminar combo personalizado ${comboDisplayTitle}`,
                        `Delete custom combo ${comboDisplayTitle}`
                      )}
                      className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-[var(--text-tertiary)] hover:text-[var(--accent-action)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => logNutritionCombo(combo.id, activeMealSlot)}
                    aria-label={tr(
                      locale,
                      `Sumar combo ${comboDisplayTitle} en ${slotShortLabels[activeMealSlot]}`,
                      `Add combo ${comboDisplayTitle} to ${slotShortLabels[activeMealSlot]}`
                    )}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-action)] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{tr(locale, "Sumar", "Add")}</span>
                  </motion.button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
       * 3. TRIPLE SEARCH ENGINE + BARCODE (<search>) + MANUAL ENTRY
       * ===================================================================== */}
      <section
        ref={searchSectionRef}
        aria-labelledby={searchHeadingId}
        className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 sm:p-5 shadow-2xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-sage)]">
              {tr(
                locale,
                "Buscador Triple · ARGENFOODS + OFF AR + USDA",
                "Triple Search · ARGENFOODS + OFF AR + USDA"
              )}
            </span>
            <h2
              id={searchHeadingId}
              className="text-lg sm:text-xl font-bold text-[var(--text-primary)] mt-0.5"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              {tr(locale, "Sumar alimento a tu día", "Add food to your day")}
            </h2>
          </div>

          <span className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            {tr(locale, "Destino activo:", "Active slot:")}{" "}
            <strong className="text-[var(--text-primary)]">
              {slotShortLabels[activeMealSlot]}
            </strong>
          </span>
        </div>

        {/* Accessible Meal Slot Radio Group (4 mutually exclusive options) */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {tr(
              locale,
              "Bloque de comida donde se registrará",
              "Meal slot to log into"
            )}
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
            {MEAL_SLOT_ORDER.map((slot) => {
              const slotRadioId = `${baseId}-active-slot-${slot}`;
              const isSelected = activeMealSlot === slot;
              const count = logsByMealSlot[slot].length;
              return (
                <div key={slot} className="relative min-w-0">
                  <input
                    type="radio"
                    id={slotRadioId}
                    name="activeMealSlot"
                    value={slot}
                    checked={isSelected}
                    onChange={() => setActiveMealSlot(slot)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={slotRadioId}
                    className={`min-h-12 flex items-center justify-between gap-1.5 rounded-2xl border px-3 py-2 cursor-pointer transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent-action)] peer-focus-visible:outline-offset-2 ${
                      isSelected
                        ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="min-w-0 truncate text-sm font-bold">
                      {slotShortLabels[slot]}
                    </span>
                    <span
                      className={`shrink-0 text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        isSelected
                          ? "bg-[var(--accent-action)] text-white"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {count}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* Entry Mode Switcher (3 mutually exclusive options) */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {tr(locale, "Modo de búsqueda o carga", "Search or entry mode")}
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
            {entryModeOptions.map((mode) => {
              const modeRadioId = `${baseId}-mode-${mode.id}`;
              const isSelected = entryMode === mode.id;
              return (
                <div key={mode.id} className="relative min-w-0">
                  <input
                    type="radio"
                    id={modeRadioId}
                    name="nutritionEntryMode"
                    value={mode.id}
                    checked={isSelected}
                    onChange={() => setEntryMode(mode.id)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={modeRadioId}
                    className={`min-h-12 flex flex-col justify-center rounded-2xl border px-3.5 py-2 cursor-pointer transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent-action)] peer-focus-visible:outline-offset-2 ${
                      isSelected
                        ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="min-w-0 truncate text-sm font-bold leading-tight">
                      {mode.label}
                    </span>
                    <span
                      className={`min-w-0 truncate text-[11px] leading-tight mt-0.5 ${
                        isSelected
                          ? "text-[var(--bg-canvas)]/80"
                          : "text-[var(--text-tertiary)]"
                      }`}
                    >
                      {mode.hint}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* Semantic <search> Landmark for Food & Barcode Search */}
        {entryMode !== "manual" && (
          <search
            aria-label={tr(
              locale,
              "Buscar alimentos por nombre o código de barras",
              "Search foods by name or barcode"
            )}
          >
            {entryMode === "search" ? (
              <div className="space-y-4">
                <form
                  method="GET"
                  action="/api/nutrition/search"
                  aria-labelledby={searchHeadingId}
                  onSubmit={handleRemoteFoodSearch}
                  className="space-y-2.5"
                  noValidate
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor={foodQueryInputId}
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      {tr(
                        locale,
                        "Alimento, plato casero, corte o marca",
                        "Food, dish, cut, or brand"
                      )}
                    </label>
                    <div className="relative flex items-center min-w-0">
                      <Search
                        className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        ref={foodQueryInputRef}
                        id={foodQueryInputId}
                        name="q"
                        type="search"
                        enterKeyHint="search"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={foodQuery}
                        aria-invalid={foodQueryError ? "true" : undefined}
                        aria-describedby={
                          foodQueryError ? foodQueryErrorId : undefined
                        }
                        onChange={(e) => {
                          setFoodQueryError(null);
                          setFoodQuery(e.target.value);
                        }}
                        placeholder={tr(
                          locale,
                          "Ej. milanesa, vacío, mate, yogur, palta...",
                          "E.g. milanesa, steak, yogurt, avocado, oatmeal..."
                        )}
                        className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                        style={{ fontSize: "max(1rem, 1em)" }}
                      />
                    </div>
                    {foodQueryError && (
                      <p
                        id={foodQueryErrorId}
                        role="alert"
                        className="text-xs font-medium text-[var(--accent-action)]"
                      >
                        {foodQueryError}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSearchingRemote}
                    className="min-h-12 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:border-[var(--accent-action)] hover:text-[var(--accent-action)] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {isSearchingRemote ? (
                      <Loader2
                        className="w-4 h-4 animate-spin shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {tr(
                        locale,
                        "Buscar marcas / supermercado (OFF Argentina)",
                        "Search brands / supermarket (OFF Argentina)"
                      )}
                    </span>
                  </button>
                </form>

                {/* Instant 0ms Local Catalog Results */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-sage)]">
                      {tr(
                        locale,
                        "ARGENFOODS / USDA · Respuesta instantánea (0ms)",
                        "ARGENFOODS / USDA · Instant catalog (0ms)"
                      )}
                    </span>
                    <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                      {localUsdaMatches.length}{" "}
                      {tr(locale, "sugerencias", "matches")}
                    </span>
                  </div>

                  {localUsdaMatches.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)]">
                      {tr(
                        locale,
                        `No hay alimentos base con "${foodQuery}". Pulsa `,
                        `No base foods matching "${foodQuery}". Tap `
                      )}
                      <strong className="text-[var(--text-primary)]">
                        {tr(
                          locale,
                          "Buscar marcas / supermercado (OFF Argentina)",
                          "Search brands / supermarket (OFF Argentina)"
                        )}
                      </strong>{" "}
                      {tr(
                        locale,
                        "para buscar en el catálogo ampliado.",
                        "to search the extended catalog."
                      )}
                    </div>
                  ) : (
                    <ul
                      role="list"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                    >
                      {localUsdaMatches.map((item) => {
                        const displayFoodName =
                          locale === "en" && item.nameEn
                            ? item.nameEn
                            : item.name;
                        const displayPortions =
                          locale === "en" && item.portionsEn
                            ? item.portionsEn
                            : item.portions;
                        const defaultPreset = displayPortions[0];

                        return (
                          <li key={item.id} className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openPortionDrawer(item)}
                              className="min-h-14 w-full text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-sage)] px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                                    {displayFoodName}
                                  </span>
                                  <NutriScoreBadge score={item.nutriScore} />
                                  <span className="rounded-md bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                                    {getFoodSourceBadge(item.source, locale)}
                                  </span>
                                </div>
                                <div className="text-xs tabular-nums text-[var(--text-secondary)]">
                                  100 g:{" "}
                                  <strong className="text-[var(--accent-sage)]">
                                    {formatMacroValue(item.proteinPer100g)}g
                                    prot
                                  </strong>{" "}
                                  · {Math.round(item.kcalPer100g)} kcal
                                  {defaultPreset
                                    ? ` · ${tr(locale, "Ej", "E.g.")}: ${
                                        defaultPreset.label
                                      }`
                                    : ""}
                                </div>
                              </div>
                              <span className="min-h-9 min-w-9 rounded-xl bg-[var(--accent-sage-soft)] text-[var(--accent-sage)] inline-flex items-center justify-center shrink-0">
                                <Plus className="w-4 h-4" aria-hidden="true" />
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Remote Open Food Facts / USDA API Results */}
                {hasSearchedRemote && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="space-y-2 pt-2 border-t border-[var(--border-subtle)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-focus)]">
                        {tr(
                          locale,
                          "Marcas y Supermercado (OFF Argentina + Global)",
                          "Brands & Supermarket (OFF Argentina + Global)"
                        )}
                      </span>
                      {!isSearchingRemote && (
                        <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                          {remoteResults.length}{" "}
                          {tr(locale, "resultados", "results")}
                        </span>
                      )}
                    </div>

                    {remoteMessage && (
                      <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                        {remoteMessage}
                      </p>
                    )}

                    {remoteResults.length > 0 && (
                      <ul
                        role="list"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                      >
                        {remoteResults.map((item) => {
                          const displayFoodName =
                            locale === "en" && item.nameEn
                              ? item.nameEn
                              : item.name;
                          return (
                            <li key={item.id} className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openPortionDrawer(item)}
                                className="min-h-14 w-full text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-focus)] px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-bold text-[var(--text-primary)] line-clamp-1">
                                      {displayFoodName}
                                    </span>
                                    {item.brand && (
                                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                                        · {item.brand}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-[var(--text-secondary)]">
                                    <span className="font-bold text-[var(--accent-sage)]">
                                      {formatMacroValue(item.proteinPer100g)}g
                                      prot
                                    </span>
                                    <span>·</span>
                                    <span>
                                      {Math.round(item.kcalPer100g)} kcal / 100g
                                    </span>
                                    <NutriScoreBadge score={item.nutriScore} />
                                    <span className="rounded-md bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                                      {getFoodSourceBadge(item.source, locale)}
                                    </span>
                                  </div>
                                </div>
                                <span className="min-h-9 min-w-9 rounded-xl bg-[var(--accent-focus-soft)] text-[var(--accent-focus)] inline-flex items-center justify-center shrink-0">
                                  <Plus className="w-4 h-4" aria-hidden="true" />
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Barcode Lookup Mode (EAN / UPC) */
              <div className="space-y-4">
                <form
                  method="GET"
                  action="/api/nutrition/search"
                  aria-labelledby={searchHeadingId}
                  onSubmit={handleBarcodeSubmit}
                  className="space-y-3"
                  noValidate
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor={barcodeInputId}
                      className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      {tr(
                        locale,
                        "Código de barras EAN / UPC (8 a 14 dígitos)",
                        "EAN / UPC barcode (8 to 14 digits)"
                      )}
                    </label>
                    <input
                      ref={barcodeInputRef}
                      id={barcodeInputId}
                      name="barcode"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{8,14}"
                      enterKeyHint="search"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={barcodeStr}
                      aria-invalid={barcodeError ? "true" : undefined}
                      aria-describedby={
                        barcodeError
                          ? `${barcodeHelpId} ${barcodeErrorId}`
                          : barcodeHelpId
                      }
                      onChange={(e) => {
                        setBarcodeError(null);
                        setBarcodeEdited(true);
                        setBarcodeStr(e.target.value);
                      }}
                      onBlur={() => {
                        if (barcodeEdited && barcodeStr.trim().length > 0) {
                          setBarcodeError(validateBarcode(barcodeStr));
                        }
                      }}
                      placeholder={tr(
                        locale,
                        "Ej. 7790895000997",
                        "E.g. 7790895000997"
                      )}
                      className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-base font-semibold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                      style={{ fontSize: "max(1rem, 1em)" }}
                    />
                    <p
                      id={barcodeHelpId}
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      {tr(
                        locale,
                        "Escribe los números debajo de las barras (prioriza EAN 779 de Argentina y conserva ceros iniciales).",
                        "Type the numbers printed below the barcode (prioritizes Argentine EAN 779 and preserves leading zeros)."
                      )}
                    </p>
                    {barcodeError && (
                      <p
                        id={barcodeErrorId}
                        role="alert"
                        className="text-xs font-medium text-[var(--accent-action)]"
                      >
                        {barcodeError}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={isLookingUpBarcode}
                      className="min-h-12 inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-action)] px-5 py-2.5 text-sm font-bold text-white hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                    >
                      {isLookingUpBarcode ? (
                        <Loader2
                          className="w-4 h-4 animate-spin shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <ScanLine
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{tr(locale, "Consultar EAN", "Look up EAN")}</span>
                    </button>

                    {supportsBarcodeCamera && (
                      <button
                        type="button"
                        onClick={() => setIsCameraModalOpen(true)}
                        className="min-h-12 inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-bold text-[var(--text-primary)] hover:border-[var(--accent-focus)] hover:text-[var(--accent-focus)] transition-colors cursor-pointer"
                      >
                        <Camera
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {tr(
                            locale,
                            "Escanear con cámara",
                            "Scan with camera"
                          )}
                        </span>
                      </button>
                    )}
                  </div>
                </form>

                {/* Barcode Lookup Results */}
                {(barcodeMessage || barcodeResults.length > 0) && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="space-y-2 pt-2 border-t border-[var(--border-subtle)]"
                  >
                    {barcodeMessage && (
                      <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                        {barcodeMessage}
                      </p>
                    )}

                    {barcodeResults.length > 0 && (
                      <ul role="list" className="space-y-2">
                        {barcodeResults.map((item) => {
                          const displayFoodName =
                            locale === "en" && item.nameEn
                              ? item.nameEn
                              : item.name;
                          return (
                            <li key={item.id} className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openPortionDrawer(item)}
                                className="min-h-14 w-full text-left rounded-2xl border border-[var(--accent-sage)]/50 bg-[var(--accent-sage-soft)]/40 hover:border-[var(--accent-sage)] px-4 py-3 transition-colors cursor-pointer flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-bold text-[var(--text-primary)]">
                                      {displayFoodName}
                                    </span>
                                    {item.brand && (
                                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                                        · {item.brand}
                                      </span>
                                    )}
                                    <NutriScoreBadge score={item.nutriScore} />
                                    <span className="rounded-md bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                                      {getFoodSourceBadge(item.source, locale)}
                                    </span>
                                  </div>
                                  <div className="text-xs tabular-nums text-[var(--text-secondary)]">
                                    100 g:{" "}
                                    <strong className="text-[var(--accent-sage)]">
                                      {formatMacroValue(item.proteinPer100g)}g
                                      prot
                                    </strong>{" "}
                                    · {Math.round(item.kcalPer100g)} kcal
                                    {item.barcode ? ` · EAN ${item.barcode}` : ""}
                                  </div>
                                </div>
                                <span className="rounded-xl bg-[var(--accent-sage)] px-3 py-1.5 text-xs font-bold text-white shrink-0">
                                  {tr(locale, "Elegir porción", "Pick portion")}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </search>
        )}

        {/* Manual Food Entry Form (outside <search> as direct mutation form) */}
        {entryMode === "manual" && (
          <form
            method="POST"
            action="#manual-nutrition-entry"
            aria-labelledby={manualFormHeadingId}
            onSubmit={handleManualFoodSubmit}
            className="space-y-3.5"
            noValidate
          >
            <h3
              id={manualFormHeadingId}
              className="text-sm font-bold text-[var(--text-primary)]"
            >
              {tr(
                locale,
                "Registro rápido de plato o receta casera",
                "Quick log for homemade dish or custom food"
              )}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="min-w-0 sm:col-span-2 space-y-1">
                <label
                  htmlFor={manualNameId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Nombre del alimento", "Food name")}{" "}
                  <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={manualNameInputRef}
                  id={manualNameId}
                  name="foodName"
                  type="text"
                  required
                  enterKeyHint="next"
                  value={manualName}
                  aria-invalid={manualError ? "true" : undefined}
                  aria-describedby={manualError ? manualErrorId : undefined}
                  onChange={(e) => {
                    setManualError(null);
                    setManualName(e.target.value);
                  }}
                  onBlur={() => {
                    if (
                      manualName.length > 0 &&
                      manualName.trim().length < 2
                    ) {
                      setManualError(
                        tr(
                          locale,
                          "Escribe el nombre del alimento (mínimo 2 caracteres).",
                          "Enter the food name (at least 2 characters)."
                        )
                      );
                    }
                  }}
                  placeholder={tr(
                    locale,
                    "Ej. Omelette casero de queso y espinaca",
                    "E.g. Homemade spinach & cheese omelette"
                  )}
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={manualPortionId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Etiqueta de porción", "Portion label")}
                </label>
                <input
                  id={manualPortionId}
                  name="portionLabel"
                  type="text"
                  enterKeyHint="next"
                  value={manualPortionLabel}
                  onChange={(e) => setManualPortionLabel(e.target.value)}
                  placeholder={tr(locale, "Ej. 1 plato", "E.g. 1 plate")}
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={manualGramsId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Gramos (g)", "Grams (g)")}
                </label>
                <input
                  id={manualGramsId}
                  name="grams"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="next"
                  value={manualGramsStr}
                  onChange={(e) => {
                    setManualError(null);
                    setManualGramsStr(e.target.value);
                  }}
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={manualKcalId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Energía (kcal)", "Energy (kcal)")}{" "}
                  <span aria-hidden="true">*</span>
                </label>
                <input
                  ref={manualKcalInputRef}
                  id={manualKcalId}
                  name="kcal"
                  type="text"
                  inputMode="numeric"
                  required
                  enterKeyHint="next"
                  value={manualKcalStr}
                  onChange={(e) => {
                    setManualError(null);
                    setManualKcalStr(e.target.value);
                  }}
                  placeholder="320"
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-bold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={manualProteinId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--accent-sage)]"
                >
                  {tr(locale, "Proteína (g)", "Protein (g)")}{" "}
                  <span aria-hidden="true">*</span>
                </label>
                <input
                  id={manualProteinId}
                  name="proteinG"
                  type="text"
                  inputMode="decimal"
                  required
                  enterKeyHint="next"
                  value={manualProteinStr}
                  onChange={(e) => {
                    setManualError(null);
                    setManualProteinStr(e.target.value);
                  }}
                  placeholder="28"
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-bold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={manualCarbsId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Carbos (g)", "Carbs (g)")}
                </label>
                <input
                  id={manualCarbsId}
                  name="carbsG"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="next"
                  value={manualCarbsStr}
                  onChange={(e) => setManualCarbsStr(e.target.value)}
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-semibold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={manualFatId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  {tr(locale, "Grasas (g)", "Fats (g)")}
                </label>
                <input
                  id={manualFatId}
                  name="fatG"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={manualFatStr}
                  onChange={(e) => setManualFatStr(e.target.value)}
                  className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-semibold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>
            </div>

            {manualError && (
              <p
                id={manualErrorId}
                role="alert"
                className="text-xs font-medium text-[var(--accent-action)]"
              >
                {manualError}
              </p>
            )}

            <button
              type="submit"
              className="min-h-12 inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-action)] px-5 py-3 text-sm font-bold text-white hover:opacity-95 transition-opacity cursor-pointer shadow-2xs"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  locale,
                  `Registrar en ${slotShortLabels[activeMealSlot]}`,
                  `Log in ${slotShortLabels[activeMealSlot]}`
                )}
              </span>
            </button>
          </form>
        )}
      </section>

      {/* =====================================================================
       * 4. 4 BLOQUES DE COMIDA DE HOY (Desayuno, Almuerzo, Merienda, Cena)
       * ===================================================================== */}
      <section
        aria-label={tr(
          locale,
          "Comidas registradas hoy",
          "Meals logged today"
        )}
        className="space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Utensils
              className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {tr(locale, "Tus 4 Bloques de Hoy", "Your 4 Meal Slots Today")}
            </h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {tr(locale, "Total hoy", "Today's total")}:{" "}
            {formatMacroValue(todaySummary.proteinG)} g prot ·{" "}
            {todaySummary.kcal} kcal
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MEAL_SLOT_ORDER.map((slot) => {
            const items = logsByMealSlot[slot];
            const slotTotals = items.reduce(
              (acc, item) => ({
                kcal: acc.kcal + (Number(item.kcal) || 0),
                proteinG: acc.proteinG + (Number(item.proteinG) || 0),
              }),
              { kcal: 0, proteinG: 0 }
            );
            const isActiveTarget = activeMealSlot === slot;

            return (
              <article
                key={slot}
                className={`min-w-0 rounded-3xl border bg-[var(--bg-card)] p-4 sm:p-5 space-y-3 transition-colors ${
                  isActiveTarget
                    ? "border-[var(--accent-action)]/60"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[var(--text-primary)]">
                        {slotShortLabels[slot]}
                      </h3>
                      {isActiveTarget && (
                        <span className="rounded-md bg-[var(--accent-action-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-action)]">
                          {tr(locale, "Activo", "Active")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {mealSlotMeta[slot].hint}
                    </p>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-xs font-bold text-[var(--accent-sage)]">
                      {formatMacroValue(Number(slotTotals.proteinG.toFixed(1)))}{" "}
                      g prot
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">
                      {Math.round(slotTotals.kcal)} kcal
                    </div>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-canvas)] px-3.5 py-3">
                    <span className="min-w-0 text-xs text-[var(--text-tertiary)]">
                      {tr(
                        locale,
                        `Sin registros en ${slotShortLabels[slot].toLowerCase()} aún`,
                        `No entries in ${slotShortLabels[slot].toLowerCase()} yet`
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToSlotSearch(slot)}
                      className="shrink-0 min-h-9 inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-action)] hover:text-[var(--accent-action)] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{tr(locale, "Elegir bloque", "Select slot")}</span>
                    </button>
                  </div>
                ) : (
                  <ul role="list" className="space-y-2">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                            {item.foodName}
                            {item.brand ? (
                              <span className="font-normal text-xs text-[var(--text-secondary)]">
                                {" "}
                                · {item.brand}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums text-[var(--text-secondary)]">
                            <span>{item.portionLabel}</span>
                            <span>·</span>
                            <strong className="text-[var(--accent-sage)]">
                              {formatMacroValue(item.proteinG)} g prot
                            </strong>
                            <span>·</span>
                            <span className="font-semibold text-[var(--text-primary)]">
                              {item.kcal} kcal
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => deleteNutritionEntry(item.id)}
                          aria-label={tr(
                            locale,
                            `Eliminar ${item.foodName} (${item.portionLabel}) de ${slotShortLabels[slot]}`,
                            `Delete ${item.foodName} (${item.portionLabel}) from ${slotShortLabels[slot]}`
                          )}
                          className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-[var(--text-tertiary)] hover:text-[var(--accent-action)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
       * MODAL 1: PORTION & GRAM SELECTOR DRAWER
       * ===================================================================== */}
      <ModalDialog
        open={Boolean(selectedFood)}
        onClose={() => setSelectedFood(null)}
        title={
          selectedFood
            ? selectedFoodDisplayName
            : tr(locale, "Seleccionar porción", "Select portion")
        }
        subtitle={
          selectedFood
            ? `${
                selectedFood.brand ? `${selectedFood.brand} · ` : ""
              }${getFoodSourceBadge(selectedFood.source, locale)}`
            : undefined
        }
      >
        {selectedFood && (
          <form
            method="POST"
            action="#log-nutrition-portion"
            onSubmit={handleConfirmPortionLog}
            className="space-y-4"
            noValidate
          >
            {/* Household Portion Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {tr(
                    locale,
                    "Porciones caseras rápidas",
                    "Quick household portions"
                  )}
                </span>
                <NutriScoreBadge score={selectedFood.nutriScore} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {effectivePortions.map((preset) => {
                  const isActivePreset =
                    selectedPortionLabel === preset.label &&
                    parsedPortionGrams === Math.round(preset.grams);
                  return (
                    <button
                      key={`${preset.label}-${preset.grams}`}
                      type="button"
                      aria-pressed={isActivePreset}
                      onClick={() => handleSelectPortionPreset(preset)}
                      className={`min-w-0 min-h-12 rounded-2xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                        isActivePreset
                          ? "border-[var(--accent-sage)] bg-[var(--accent-sage-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {preset.label}
                      </div>
                      <div className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {preset.grams} g
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Grams Input + Tactile Steppers */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2">
              <label
                htmlFor={portionGramsInputId}
                className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
              >
                {tr(
                  locale,
                  "Cantidad exacta en gramos",
                  "Exact amount in grams"
                )}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustPortionGrams(-15)}
                  aria-label={tr(locale, "Restar 15 gramos", "Subtract 15 grams")}
                  className="min-h-12 min-w-14 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs font-bold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer inline-flex items-center justify-center gap-0.5"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  15g
                </button>

                <input
                  ref={portionGramsInputRef}
                  id={portionGramsInputId}
                  name="grams"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={portionGramsStr}
                  aria-invalid={portionError ? "true" : undefined}
                  aria-describedby={portionError ? portionErrorId : undefined}
                  onChange={(e) => {
                    setPortionError(null);
                    const raw = e.target.value;
                    setPortionGramsStr(raw);
                    const numeric = Math.round(parseNonNegativeDecimal(raw));
                    setSelectedPortionLabel(
                      numeric > 0
                        ? `${numeric} g`
                        : tr(locale, "Porción personalizada", "Custom portion")
                    );
                  }}
                  onBlur={() => {
                    if (
                      portionGramsStr.trim().length > 0 &&
                      parsedPortionGrams <= 0
                    ) {
                      setPortionError(
                        tr(
                          locale,
                          "Ingresa una cantidad mayor a 0 gramos.",
                          "Enter an amount greater than 0 grams."
                        )
                      );
                    }
                  }}
                  className="min-h-12 min-w-0 w-full flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center text-lg font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1.125rem)" }}
                />

                <button
                  type="button"
                  onClick={() => adjustPortionGrams(15)}
                  aria-label={tr(locale, "Sumar 15 gramos", "Add 15 grams")}
                  className="min-h-12 min-w-14 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-xs font-bold tabular-nums text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer inline-flex items-center justify-center gap-0.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  15g
                </button>
              </div>
              {portionError && (
                <p
                  id={portionErrorId}
                  role="alert"
                  className="text-xs font-medium text-[var(--accent-action)]"
                >
                  {portionError}
                </p>
              )}
            </div>

            {/* Live Scaled Macros Preview */}
            <div
              role="status"
              aria-live="polite"
              className="grid grid-cols-4 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)]/70 p-3 text-center tabular-nums"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)] truncate">
                  {tr(locale, "Energía", "Energy")}
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {scaledPreview.kcal} kcal
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[var(--accent-sage)] truncate">
                  {tr(locale, "Proteína", "Protein")}
                </div>
                <div className="text-sm font-bold text-[var(--accent-sage)]">
                  {formatMacroValue(scaledPreview.proteinG)} g
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)] truncate">
                  {tr(locale, "Carbos", "Carbs")}
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {formatMacroValue(scaledPreview.carbsG)} g
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)] truncate">
                  {tr(locale, "Grasas", "Fats")}
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {formatMacroValue(scaledPreview.fatG)} g
                </div>
              </div>
            </div>

            {/* Confirm / Adjust MealSlot Radio Group */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {tr(locale, "Confirmar comida destino", "Confirm target meal")}
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {MEAL_SLOT_ORDER.map((slot) => {
                  const modalSlotId = `${baseId}-modal-slot-${slot}`;
                  const checked = portionModalSlot === slot;
                  return (
                    <div key={slot} className="relative min-w-0">
                      <input
                        type="radio"
                        id={modalSlotId}
                        name="portionModalMealSlot"
                        value={slot}
                        checked={checked}
                        onChange={() => setPortionModalSlot(slot)}
                        className="peer sr-only"
                      />
                      <label
                        htmlFor={modalSlotId}
                        className={`min-h-11 flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent-action)] ${
                          checked
                            ? "border-[var(--accent-action)] bg-[var(--accent-action-soft)] text-[var(--accent-action)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate">{slotShortLabels[slot]}</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedFood(null)}
                className="min-h-12 px-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {tr(locale, "Cancelar", "Cancel")}
              </button>
              <button
                type="submit"
                className="min-h-12 px-5 rounded-2xl bg-[var(--accent-action)] text-white text-sm font-bold hover:opacity-95 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{tr(locale, "Registrar alimento", "Log food")}</span>
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      {/* =====================================================================
       * MODAL 2: SAVE CURRENT MEAL AS REUSABLE COMBO
       * ===================================================================== */}
      <ModalDialog
        open={isComboModalOpen}
        onClose={() => setIsComboModalOpen(false)}
        title={tr(
          locale,
          "Guardar comida actual como Combo",
          "Save current meal as Combo"
        )}
        subtitle={tr(
          locale,
          `Guarda los ${activeSlotLogs.length} alimentos de ${slotShortLabels[activeMealSlot]} para sumarlos en 1 toque cuando quieras.`,
          `Save all ${activeSlotLogs.length} items from ${slotShortLabels[activeMealSlot]} for 1-tap logging anytime.`
        )}
      >
        <form
          method="POST"
          action="#save-nutrition-combo"
          onSubmit={handleSaveCurrentMealAsCombo}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <label
              htmlFor={comboTitleInputId}
              className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              {tr(locale, "Nombre del combo", "Combo name")}{" "}
              <span aria-hidden="true">*</span>
            </label>
            <input
              ref={comboTitleInputRef}
              id={comboTitleInputId}
              name="comboTitle"
              type="text"
              required
              enterKeyHint="done"
              value={newComboTitle}
              aria-invalid={newComboError ? "true" : undefined}
              aria-describedby={newComboError ? comboErrorId : undefined}
              onChange={(e) => {
                setNewComboError(null);
                setNewComboTitle(e.target.value);
              }}
              onBlur={() => {
                if (
                  newComboTitle.length > 0 &&
                  newComboTitle.trim().length < 2
                ) {
                  setNewComboError(
                    tr(
                      locale,
                      "Escribe un nombre corto para identificar tu combo.",
                      "Enter a short name to identify your combo."
                    )
                  );
                }
              }}
              placeholder={tr(
                locale,
                "Ej. Mi desayuno post-entreno",
                "E.g. Post-workout breakfast"
              )}
              className="min-h-12 min-w-0 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
              style={{ fontSize: "max(1rem, 1em)" }}
            />
            {newComboError && (
              <p
                id={comboErrorId}
                role="alert"
                className="text-xs font-medium text-[var(--accent-action)]"
              >
                {newComboError}
              </p>
            )}
          </div>

          <ul
            role="list"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] divide-y divide-[var(--border-subtle)]"
          >
            {activeSlotLogs.map((item) => (
              <li
                key={item.id}
                className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs tabular-nums"
              >
                <span className="min-w-0 font-semibold text-[var(--text-primary)] truncate">
                  {item.foodName} ({item.portionLabel})
                </span>
                <span className="text-[var(--text-secondary)] shrink-0">
                  {formatMacroValue(item.proteinG)}g prot · {item.kcal} kcal
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsComboModalOpen(false)}
              className="min-h-12 px-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {tr(locale, "Cancelar", "Cancel")}
            </button>
            <button
              type="submit"
              className="min-h-12 px-5 rounded-2xl bg-[var(--accent-action)] text-white text-sm font-bold hover:opacity-95 cursor-pointer"
            >
              {tr(locale, "Guardar Combo", "Save Combo")}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* =====================================================================
       * MODAL 3: PROGRESSIVE BARCODE DETECTOR CAMERA PREVIEW
       * ===================================================================== */}
      <ModalDialog
        open={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        title={tr(locale, "Escanear código de barras", "Scan barcode")}
        subtitle={tr(
          locale,
          "Lectura local EAN-13 / EAN-8 / UPC-A sin subir imágenes.",
          "Local EAN-13 / EAN-8 / UPC-A scan without uploading images."
        )}
      >
        <div className="space-y-3.5">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] aspect-4/3 flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              width={640}
              height={480}
              aria-label={tr(
                locale,
                "Vista previa de cámara para escanear código de barras",
                "Camera preview for scanning barcodes"
              )}
              className="w-full h-full object-cover"
            />
          </div>

          {cameraStatusMessage && (
            <p
              role="status"
              aria-live="polite"
              className="text-xs text-center text-[var(--text-secondary)]"
            >
              {cameraStatusMessage}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setIsCameraModalOpen(false)}
              className="min-h-11 px-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer"
            >
              {tr(locale, "Usar teclado numérico", "Use numeric keypad")}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

export default NutritionView;
