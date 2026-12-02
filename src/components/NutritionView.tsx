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
  FoodCatalogItem,
  MealSlot,
  MedalTier,
  NutritionFoodSource,
  NutritionGoalIntent,
  NutritionPortionPreset,
} from "@/types/mob";
import { useMob } from "@/context/MobContext";
import {
  DEFAULT_NUTRITION_COMBOS,
  evaluateDailyNutritionMedal,
  MEAL_SLOT_META,
  NUTRITION_INTENT_META,
  scaleFoodMacros,
  searchLocalUsdaCatalog,
  summarizeDailyNutrition,
} from "@/lib/nutrition-domain";
import { formatHumanDate } from "@/lib/templates";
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

const SLOT_SHORT_LABELS: Record<MealSlot, string> = {
  breakfast: "Desayuno",
  lunch: "Almuerzo",
  snack: "Merienda",
  dinner: "Cena",
};

const ENTRY_MODE_OPTIONS: Array<{
  id: NutritionEntryMode;
  label: string;
  hint: string;
}> = [
  {
    id: "search",
    label: "Buscar alimento",
    hint: "USDA 0ms + Supermercado",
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

const DEFAULT_COMBO_IDS = new Set(DEFAULT_NUTRITION_COMBOS.map((c) => c.id));

const MEDAL_BADGE_META: Record<
  MedalTier,
  { label: string; bgVar: string; textClass: string }
> = {
  bronze: {
    label: "Bronce",
    bgVar: "var(--medal-bronze)",
    textClass: "text-white",
  },
  silver: {
    label: "Plata",
    bgVar: "var(--medal-silver)",
    textClass: "text-white",
  },
  gold: {
    label: "Oro",
    bgVar: "var(--medal-gold)",
    textClass: "text-white",
  },
};

const MEDAL_RANK: Record<MedalTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
};

const SOURCE_LABELS: Record<NutritionFoodSource, string> = {
  argenfoods_base: "ARGENFOODS / SARA",
  usda_base: "USDA Base Español",
  open_food_facts_ar: "Open Food Facts AR",
  open_food_facts: "Open Food Facts",
  usda_api: "USDA FoodData",
  custom: "Personalizado",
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

function getEffectivePortions(food: FoodCatalogItem): NutritionPortionPreset[] {
  const base =
    Array.isArray(food.portions) && food.portions.length > 0
      ? food.portions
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

  // Active meal slot & entry mode (SSR-safe default, synced to local hour on mount)
  const [activeMealSlot, setActiveMealSlot] = useState<MealSlot>("breakfast");
  const [entryMode, setEntryMode] = useState<NutritionEntryMode>("search");

  // Search state (local 0ms USDA + remote Open Food Facts)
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
  const [manualPortionLabel, setManualPortionLabel] = useState("1 porción");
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

  // Instant 0ms local USDA search results
  const localUsdaMatches = useMemo(
    () => searchLocalUsdaCatalog(foodQuery, 8),
    [foodQuery]
  );

  // Open Portion & Gram Drawer for a selected FoodCatalogItem
  const openPortionDrawer = useCallback(
    (food: FoodCatalogItem) => {
      const portions = getEffectivePortions(food);
      const firstPreset = portions[0] ?? { label: "100 g", grams: 100 };
      setSelectedFood(food);
      setPortionGramsStr(String(firstPreset.grams));
      setSelectedPortionLabel(firstPreset.label);
      setPortionModalSlot(activeMealSlot);
      setPortionError(null);
    },
    [activeMealSlot]
  );

  // Barcode API lookup helper (reused by form submit & camera scan)
  const executeBarcodeLookup = useCallback(
    async (cleanCode: string) => {
      setIsLookingUpBarcode(true);
      setBarcodeError(null);
      setBarcodeMessage(null);

      try {
        const res = await fetch(
          `/api/nutrition/search?barcode=${encodeURIComponent(cleanCode)}`,
          { method: "GET" }
        );
        const data = (await res
          .json()
          .catch(() => ({}))) as NutritionSearchApiResponse;

        if (!res.ok) {
          setBarcodeResults([]);
          setBarcodeMessage(
            data.message ??
              "No pudimos consultar el código en este momento. Puedes usar búsqueda base o carga manual."
          );
          return;
        }

        const items = Array.isArray(data.items) ? data.items : [];
        setBarcodeResults(items);
        setBarcodeMessage(
          data.message ??
            (items.length === 0
              ? `Sin coincidencias para el código ${cleanCode}. Puedes cargarlo en Alimento manual.`
              : null)
        );

        if (items.length === 1) {
          openPortionDrawer(items[0]);
        }
      } catch {
        setBarcodeResults([]);
        setBarcodeMessage(
          "Sin conexión con el catálogo de códigos ahora mismo. El catálogo base y carga manual siguen activos."
        );
      } finally {
        setIsLookingUpBarcode(false);
      }
    },
    [openPortionDrawer]
  );

  // Camera lifecycle when camera modal opens/closes
  useEffect(() => {
    if (!isCameraModalOpen || !supportsBarcodeCamera) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let scanTimer: ReturnType<typeof setTimeout> | null = null;

    const startScanner = async () => {
      setCameraStatusMessage("Apunta la cámara al código de barras del envase…");
      try {
        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
        ).BarcodeDetector;
        if (!DetectorCtor) {
          setCameraStatusMessage(
            "El lector nativo no está disponible en este navegador."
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
            "No se pudo acceder a la cámara. Revisa los permisos o escribe el código EAN manualmente."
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
  }, [isCameraModalOpen, supportsBarcodeCamera, executeBarcodeLookup]);

  // Remote Open Food Facts search handler
  const handleRemoteFoodSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = foodQuery.trim();
    if (trimmed.length < 2) {
      setFoodQueryError(
        "Escribe al menos 2 letras para buscar marcas o productos de supermercado."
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
        `/api/nutrition/search?q=${encodeURIComponent(trimmed)}`,
        { method: "GET" }
      );
      const data = (await res
        .json()
        .catch(() => ({}))) as NutritionSearchApiResponse;

      if (!res.ok) {
        setRemoteResults([]);
        setRemoteMessage(
          data.message ??
            "El catálogo remoto tardó en responder. Tus resultados USDA Base siguen listos arriba."
        );
        return;
      }

      const items = Array.isArray(data.items) ? data.items : [];
      setRemoteResults(items);
      setRemoteMessage(
        data.message ??
          (items.length === 0
            ? `No encontramos marcas externas para "${trimmed}". Puedes elegir un alimento base arriba o cargarlo manualmente.`
            : null)
      );
    } catch {
      setRemoteResults([]);
      setRemoteMessage(
        "Modo sin conexión remota: usa los resultados instantáneos USDA Base o Alimento manual."
      );
    } finally {
      setIsSearchingRemote(false);
    }
  };

  // Validate barcode string (8-14 digits, preserving leading zeros)
  const validateBarcode = (value: string): string | null => {
    const clean = value.trim();
    if (!/^[0-9]{8,14}$/.test(clean)) {
      return "Ingresa entre 8 y 14 dígitos numéricos (EAN / UPC, incluyendo ceros iniciales).";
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
      setManualError("Escribe el nombre del alimento (mínimo 2 caracteres).");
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
        "Indica gramos mayores a 0 y al menos calorías o gramos de proteína."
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
    setManualPortionLabel("1 porción");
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
    () => (selectedFood ? getEffectivePortions(selectedFood) : []),
    [selectedFood]
  );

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
      setPortionError("Ingresa una cantidad mayor a 0 gramos.");
      portionGramsInputRef.current?.focus();
      return;
    }

    const cleanLabel =
      selectedPortionLabel.trim() || `${parsedPortionGrams} g`;

    logNutritionEntry({
      date: todayKey,
      mealSlot: portionModalSlot,
      foodName: selectedFood.name,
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
    const suggestedTitle = `${SLOT_SHORT_LABELS[activeMealSlot]}: ${activeSlotLogs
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
      setNewComboError("Escribe un nombre corto para identificar tu combo.");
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
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] capitalize">
              {formatHumanDate(todayKey)}
            </span>
            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-0.5"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Nutrición Consciente
            </h1>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <Lock
              className="w-3.5 h-3.5 text-[var(--accent-sage)] shrink-0"
              aria-hidden="true"
            />
            <span>100% privado · Calibrado con tu cuerpo</span>
          </div>
        </div>

        {/* Goal Intent Switcher + Calibration Badges */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 font-semibold text-[var(--text-primary)]">
                {nutritionTargets.leanBodyMassKg !== undefined
                  ? `Masa magra ref.: ${formatMacroValue(
                      nutritionTargets.leanBodyMassKg
                    )} kg`
                  : `Peso ref.: ${formatMacroValue(
                      nutritionTargets.referenceWeightKg
                    )} kg`}
              </span>

              {nutritionTargets.trainedToday && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-sage)]/35 bg-[var(--accent-sage-soft)] px-3 py-1 font-bold text-[var(--accent-sage)]">
                  <Dumbbell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    +{nutritionTargets.trainingBonusKcal} kcal recuperación de
                    entreno activa
                  </span>
                </span>
              )}
            </div>

            <span className="text-xs text-[var(--text-secondary)]">
              {NUTRITION_INTENT_META[state.nutritionIntent].summary}
            </span>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Enfoque nutricional actual
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
              {GOAL_INTENT_ORDER.map((intent) => {
                const radioId = `${baseId}-intent-${intent}`;
                const isSelected = state.nutritionIntent === intent;
                return (
                  <div key={intent} className="relative">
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
                      <span className="text-sm font-bold">
                        {NUTRITION_INTENT_META[intent].label}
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
            aria-label="Progreso nutricional del día"
            className="lg:col-span-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame
                  className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Balance Nutricional de Hoy
                </h2>
              </div>

              {/* Earned Daily Nutrition Medal */}
              {todayMedal ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-2xs ${MEDAL_BADGE_META[todayMedal].textClass}`}
                  style={{ backgroundColor: MEDAL_BADGE_META[todayMedal].bgVar }}
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Medalla Nutricional: {MEDAL_BADGE_META[todayMedal].label}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                  <Award
                    className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Medalla: Por desbloquear</span>
                </span>
              )}
            </div>

            {/* Bar 1: Proteína */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Proteína saciante
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatMacroValue(todaySummary.proteinG)} /{" "}
                  {nutritionTargets.proteinTargetG} g
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Progreso diario de proteína"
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
                  Zona Saludable de Energía
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {todaySummary.kcal} kcal{" "}
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    · Rango {nutritionTargets.kcalMin}–{nutritionTargets.kcalMax}{" "}
                    kcal
                  </span>
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Zona saludable de energía diaria"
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
                  Energía alta hoy · Sin culpa, enfócate en hidratación y
                  saciedad
                </p>
              ) : isWithinKcalZone ? (
                <p className="text-xs font-medium text-[var(--accent-sage)] pt-0.5">
                  En zona saludable y flexible (±10% de tu objetivo)
                </p>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] pt-0.5 tabular-nums">
                  Referencia central: {nutritionTargets.kcalTarget} kcal · Suma
                  energía a tu ritmo
                </p>
              )}
            </div>

            {/* Guide Macro Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-subtle)] tabular-nums">
              <span className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                Carbos ~{formatMacroValue(todaySummary.carbsG)}/
                {nutritionTargets.carbsGuideG}g
              </span>
              <span className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                Grasas ~{formatMacroValue(todaySummary.fatG)}/
                {nutritionTargets.fatGuideG}g
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)] ml-auto">
                {todaySummary.logsForDay.length}{" "}
                {todaySummary.logsForDay.length === 1
                  ? "registro hoy"
                  : "registros hoy"}
              </span>
            </div>
          </section>

          {/* Hidratación en 1 Toque Card */}
          <section
            aria-label="Hidratación en 1 toque"
            className="lg:col-span-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Droplets
                    className="w-4 h-4 text-[var(--accent-focus)] shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Hidratación en 1 Toque
                  </h2>
                </div>
                <span className="rounded-xl bg-[var(--accent-focus-soft)] px-2.5 py-1 text-xs font-bold tabular-nums text-[var(--accent-focus)]">
                  {waterGlasses} {waterGlasses === 1 ? "vaso" : "vasos"}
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
                  aria-label="Progreso diario de hidratación"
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
                +250 ml (Vaso)
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => addWaterMl(500)}
                className="min-w-0 min-h-12 rounded-2xl border border-[var(--accent-sage)]/40 bg-[var(--accent-sage-soft)] px-1.5 sm:px-2.5 py-2 text-[11px] sm:text-xs font-bold leading-tight text-center text-[var(--accent-sage)] hover:border-[var(--accent-sage)] transition-colors cursor-pointer tabular-nums"
              >
                +500 ml (Botella)
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => addWaterMl(-250)}
                disabled={todayWaterMl <= 0}
                aria-label="Deshacer 250 ml de agua"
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
        aria-label="Combos frecuentes en 1 toque"
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="w-4 h-4 text-[var(--accent-action)] shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Combos Frecuentes en 1 Toque
              </h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Se suman directo a{" "}
              <strong className="text-[var(--text-primary)]">
                {SLOT_SHORT_LABELS[activeMealSlot]}
              </strong>{" "}
              (puedes cambiar el bloque abajo)
            </p>
          </div>

          {activeSlotLogs.length > 0 && (
            <button
              type="button"
              onClick={openSaveComboModal}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-2xl border border-[var(--accent-action)]/45 bg-[var(--accent-action-soft)] px-3.5 py-2 text-xs font-bold text-[var(--accent-action)] hover:border-[var(--accent-action)] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>+ Guardar comida actual como Combo</span>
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

            return (
              <div
                key={combo.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
                    {combo.title}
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
                      ({combo.items.length} alim.)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isCustomCombo && (
                    <button
                      type="button"
                      onClick={() => deleteNutritionCombo(combo.id)}
                      aria-label={`Eliminar combo personalizado ${combo.title}`}
                      className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-[var(--text-tertiary)] hover:text-[var(--accent-action)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => logNutritionCombo(combo.id, activeMealSlot)}
                    aria-label={`Sumar combo ${combo.title} en ${SLOT_SHORT_LABELS[activeMealSlot]}`}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-action)] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95 transition-opacity cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Sumar</span>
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
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-sage)]">
              Buscador Triple · Porciones Caseras y Gramos
            </span>
            <h2
              id={searchHeadingId}
              className="text-lg sm:text-xl font-bold text-[var(--text-primary)] mt-0.5"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Sumar alimento a tu día
            </h2>
          </div>

          <span className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            Destino activo:{" "}
            <strong className="text-[var(--text-primary)]">
              {SLOT_SHORT_LABELS[activeMealSlot]}
            </strong>
          </span>
        </div>

        {/* Accessible Meal Slot Radio Group (4 mutually exclusive options) */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Bloque de comida donde se registrará
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
            {MEAL_SLOT_ORDER.map((slot) => {
              const slotRadioId = `${baseId}-active-slot-${slot}`;
              const isSelected = activeMealSlot === slot;
              const count = logsByMealSlot[slot].length;
              return (
                <div key={slot} className="relative">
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
                    <span className="text-sm font-bold">
                      {SLOT_SHORT_LABELS[slot]}
                    </span>
                    <span
                      className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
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
            Modo de búsqueda o carga
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
            {ENTRY_MODE_OPTIONS.map((mode) => {
              const modeRadioId = `${baseId}-mode-${mode.id}`;
              const isSelected = entryMode === mode.id;
              return (
                <div key={mode.id} className="relative">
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
                    <span className="text-sm font-bold leading-tight">
                      {mode.label}
                    </span>
                    <span
                      className={`text-[11px] leading-tight mt-0.5 ${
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
          <search aria-label="Buscar alimentos por nombre o código de barras">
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
                      Alimento, corte o marca
                    </label>
                    <div className="relative flex items-center">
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
                        placeholder="Ej. pollo, huevo, avena, yogur, arroz, atún..."
                        className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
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
                      Buscar marcas / supermercado (Open Food Facts)
                    </span>
                  </button>
                </form>

                {/* Instant 0ms USDA Base Español Results */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-sage)]">
                      USDA Base Español · Respuesta instantánea (0ms)
                    </span>
                    <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                      {localUsdaMatches.length} sugerencias
                    </span>
                  </div>

                  {localUsdaMatches.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--text-secondary)]">
                      No hay alimentos base con &ldquo;{foodQuery}&rdquo;. Pulsa{" "}
                      <strong className="text-[var(--text-primary)]">
                        Buscar marcas / supermercado (Open Food Facts)
                      </strong>{" "}
                      para buscar en el catálogo ampliado.
                    </div>
                  ) : (
                    <ul
                      role="list"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                    >
                      {localUsdaMatches.map((food) => {
                        const defaultPreset = food.portions[0];
                        return (
                          <li key={food.id}>
                            <button
                              type="button"
                              onClick={() => openPortionDrawer(food)}
                              className="min-h-14 w-full text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-sage)] px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                                    {food.name}
                                  </span>
                                  <NutriScoreBadge score={food.nutriScore} />
                                </div>
                                <div className="text-xs tabular-nums text-[var(--text-secondary)]">
                                  100 g:{" "}
                                  <strong className="text-[var(--accent-sage)]">
                                    {formatMacroValue(food.proteinPer100g)}g
                                    prot
                                  </strong>{" "}
                                  · {Math.round(food.kcalPer100g)} kcal
                                  {defaultPreset
                                    ? ` · Ej: ${defaultPreset.label}`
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-focus)]">
                        Marcas y Supermercado (Open Food Facts)
                      </span>
                      {!isSearchingRemote && (
                        <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                          {remoteResults.length} resultados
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
                        {remoteResults.map((food) => (
                          <li key={food.id}>
                            <button
                              type="button"
                              onClick={() => openPortionDrawer(food)}
                              className="min-h-14 w-full text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--accent-focus)] px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-bold text-[var(--text-primary)] line-clamp-1">
                                    {food.name}
                                  </span>
                                  {food.brand && (
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                                      · {food.brand}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-[var(--text-secondary)]">
                                  <span className="font-bold text-[var(--accent-sage)]">
                                    {formatMacroValue(food.proteinPer100g)}g
                                    prot
                                  </span>
                                  <span>·</span>
                                  <span>
                                    {Math.round(food.kcalPer100g)} kcal / 100g
                                  </span>
                                  <NutriScoreBadge score={food.nutriScore} />
                                  <span className="rounded-md bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                                    {SOURCE_LABELS[food.source]}
                                  </span>
                                </div>
                              </div>
                              <span className="min-h-9 min-w-9 rounded-xl bg-[var(--accent-focus-soft)] text-[var(--accent-focus)] inline-flex items-center justify-center shrink-0">
                                <Plus className="w-4 h-4" aria-hidden="true" />
                              </span>
                            </button>
                          </li>
                        ))}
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
                      Código de barras EAN / UPC (8 a 14 dígitos)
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
                      placeholder="Ej. 7790895000997 o 012345678905"
                      className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-base font-semibold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                      style={{ fontSize: "max(1rem, 1em)" }}
                    />
                    <p
                      id={barcodeHelpId}
                      className="text-xs text-[var(--text-secondary)]"
                    >
                      Escribe los números debajo de las barras (se conservan los
                      ceros iniciales).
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
                      <span>Consultar EAN</span>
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
                        <span>Escanear con cámara</span>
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
                        {barcodeResults.map((food) => (
                          <li key={food.id}>
                            <button
                              type="button"
                              onClick={() => openPortionDrawer(food)}
                              className="min-h-14 w-full text-left rounded-2xl border border-[var(--accent-sage)]/50 bg-[var(--accent-sage-soft)]/40 hover:border-[var(--accent-sage)] px-4 py-3 transition-colors cursor-pointer flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-[var(--text-primary)]">
                                    {food.name}
                                  </span>
                                  {food.brand && (
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                                      · {food.brand}
                                    </span>
                                  )}
                                  <NutriScoreBadge score={food.nutriScore} />
                                </div>
                                <div className="text-xs tabular-nums text-[var(--text-secondary)]">
                                  100 g:{" "}
                                  <strong className="text-[var(--accent-sage)]">
                                    {formatMacroValue(food.proteinPer100g)}g
                                    prot
                                  </strong>{" "}
                                  · {Math.round(food.kcalPer100g)} kcal
                                  {food.barcode ? ` · EAN ${food.barcode}` : ""}
                                </div>
                              </div>
                              <span className="rounded-xl bg-[var(--accent-sage)] px-3 py-1.5 text-xs font-bold text-white shrink-0">
                                Elegir porción
                              </span>
                            </button>
                          </li>
                        ))}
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
              Registro rápido de plato o receta casera
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label
                  htmlFor={manualNameId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Nombre del alimento <span aria-hidden="true">*</span>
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
                        "Escribe el nombre del alimento (mínimo 2 caracteres)."
                      );
                    }
                  }}
                  placeholder="Ej. Omelette casero de queso y espinaca"
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={manualPortionId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Etiqueta de porción
                </label>
                <input
                  id={manualPortionId}
                  name="portionLabel"
                  type="text"
                  enterKeyHint="next"
                  value={manualPortionLabel}
                  onChange={(e) => setManualPortionLabel(e.target.value)}
                  placeholder="Ej. 1 plato"
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor={manualGramsId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Gramos (g)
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
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={manualKcalId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Energía (kcal) <span aria-hidden="true">*</span>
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
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-bold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={manualProteinId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--accent-sage)]"
                >
                  Proteína (g) <span aria-hidden="true">*</span>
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
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-bold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={manualCarbsId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Carbos (g)
                </label>
                <input
                  id={manualCarbsId}
                  name="carbsG"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="next"
                  value={manualCarbsStr}
                  onChange={(e) => setManualCarbsStr(e.target.value)}
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-semibold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1em)" }}
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={manualFatId}
                  className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Grasas (g)
                </label>
                <input
                  id={manualFatId}
                  name="fatG"
                  type="text"
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={manualFatStr}
                  onChange={(e) => setManualFatStr(e.target.value)}
                  className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-base font-semibold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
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
              <span>Registrar en {SLOT_SHORT_LABELS[activeMealSlot]}</span>
            </button>
          </form>
        )}
      </section>

      {/* =====================================================================
       * 4. 4 BLOQUES DE COMIDA DE HOY (Desayuno, Almuerzo, Merienda, Cena)
       * ===================================================================== */}
      <section aria-label="Comidas registradas hoy" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Utensils
              className="w-4 h-4 text-[var(--accent-sage)] shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Tus 4 Bloques de Hoy
            </h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            Total hoy: {formatMacroValue(todaySummary.proteinG)} g prot ·{" "}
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
                className={`rounded-3xl border bg-[var(--bg-card)] p-4 sm:p-5 space-y-3 transition-colors ${
                  isActiveTarget
                    ? "border-[var(--accent-action)]/60"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[var(--text-primary)]">
                        {SLOT_SHORT_LABELS[slot]}
                      </h3>
                      {isActiveTarget && (
                        <span className="rounded-md bg-[var(--accent-action-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-action)]">
                          Activo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {MEAL_SLOT_META[slot].hint}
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
                    <span className="text-xs text-[var(--text-tertiary)]">
                      Sin registros en {SLOT_SHORT_LABELS[slot].toLowerCase()}{" "}
                      aún
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToSlotSearch(slot)}
                      className="min-h-9 inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-action)] hover:text-[var(--accent-action)] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Elegir bloque</span>
                    </button>
                  </div>
                ) : (
                  <ul role="list" className="space-y-2">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 flex items-center justify-between gap-3"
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
                          aria-label={`Eliminar ${item.foodName} (${item.portionLabel}) de ${SLOT_SHORT_LABELS[slot]}`}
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
        title={selectedFood?.name ?? "Seleccionar porción"}
        subtitle={
          selectedFood
            ? `${
                selectedFood.brand ? `${selectedFood.brand} · ` : ""
              }${SOURCE_LABELS[selectedFood.source]}`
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
                  Porciones caseras rápidas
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
                      className={`min-h-12 rounded-2xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                        isActivePreset
                          ? "border-[var(--accent-sage)] bg-[var(--accent-sage-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--text-primary)]">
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
                Cantidad exacta en gramos
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => adjustPortionGrams(-15)}
                  aria-label="Restar 15 gramos"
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
                      numeric > 0 ? `${numeric} g` : "Porción personalizada"
                    );
                  }}
                  onBlur={() => {
                    if (portionGramsStr.trim().length > 0 && parsedPortionGrams <= 0) {
                      setPortionError("Ingresa una cantidad mayor a 0 gramos.");
                    }
                  }}
                  className="min-h-12 w-full flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-center text-lg font-bold tabular-nums text-[var(--text-primary)] focus:border-[var(--accent-action)] focus:outline-none"
                  style={{ fontSize: "max(1rem, 1.125rem)" }}
                />

                <button
                  type="button"
                  onClick={() => adjustPortionGrams(15)}
                  aria-label="Sumar 15 gramos"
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
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                  Energía
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {scaledPreview.kcal} kcal
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--accent-sage)]">
                  Proteína
                </div>
                <div className="text-sm font-bold text-[var(--accent-sage)]">
                  {formatMacroValue(scaledPreview.proteinG)} g
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                  Carbos
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {formatMacroValue(scaledPreview.carbsG)} g
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                  Grasas
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {formatMacroValue(scaledPreview.fatG)} g
                </div>
              </div>
            </div>

            {/* Confirm / Adjust MealSlot Radio Group */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Confirmar comida destino
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {MEAL_SLOT_ORDER.map((slot) => {
                  const modalSlotId = `${baseId}-modal-slot-${slot}`;
                  const checked = portionModalSlot === slot;
                  return (
                    <div key={slot} className="relative">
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
                        {SLOT_SHORT_LABELS[slot]}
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
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-12 px-5 rounded-2xl bg-[var(--accent-action)] text-white text-sm font-bold hover:opacity-95 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Registrar alimento</span>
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
        title="Guardar comida actual como Combo"
        subtitle={`Guarda los ${activeSlotLogs.length} alimentos de ${SLOT_SHORT_LABELS[activeMealSlot]} para sumarlos en 1 toque cuando quieras.`}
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
              Nombre del combo <span aria-hidden="true">*</span>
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
                    "Escribe un nombre corto para identificar tu combo."
                  );
                }
              }}
              placeholder="Ej. Mi desayuno post-entreno"
              className="min-h-12 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-action)] focus:outline-none"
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
                <span className="font-semibold text-[var(--text-primary)] truncate">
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
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-12 px-5 rounded-2xl bg-[var(--accent-action)] text-white text-sm font-bold hover:opacity-95 cursor-pointer"
            >
              Guardar Combo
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
        title="Escanear código de barras"
        subtitle="Lectura local EAN-13 / EAN-8 / UPC-A sin subir imágenes."
      >
        <div className="space-y-3.5">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] aspect-4/3 flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              width={640}
              height={480}
              aria-label="Vista previa de cámara para escanear código de barras"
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
              Usar teclado numérico
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}

export default NutritionView;
