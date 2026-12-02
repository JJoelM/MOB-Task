import {
  Achievement,
  AppLocale,
  AttributeKey,
  FlashEvent,
  MealSlot,
  MeasurementZone,
  MedalTier,
  MobEmotionId,
  MorphologicalProfileId,
  NavSection,
  NutritionFoodSource,
  NutritionGoalIntent,
  TimeOfDay,
} from "@/types/mob";
import {
  ACHIEVEMENTS_CATALOG,
  ATTRIBUTE_META,
  FLASH_EVENTS_POOL,
  HabitTemplate,
  STARTER_HABIT_TEMPLATES,
} from "@/lib/templates";
import {
  DUO_OPERATION_TEMPLATES,
  DuoOperationTemplate,
  MOB_EMOTION_META,
} from "@/lib/mob-meter-domain";
import { MORPHOLOGICAL_PROFILES } from "@/lib/fitness-domain";
import { MEASUREMENT_GUIDES, MeasurementGuide } from "@/lib/measurement-guides";

export const SUPPORTED_LOCALES: readonly AppLocale[] = ["es", "en"] as const;

export function normalizeAppLocale(raw: unknown): AppLocale {
  if (raw === "en" || raw === "es") return raw;
  if (typeof raw === "string" && raw.trim().toLowerCase().startsWith("en")) {
    return "en";
  }
  return "es";
}

export function tr(locale: AppLocale, esText: string, enText: string): string {
  return locale === "en" ? enText : esText;
}

export function formatLocalizedDate(
  dateKey: string,
  locale: AppLocale,
  options?: Intl.DateTimeFormatOptions
): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y || 2026, (m || 1) - 1, d || 1);
  if (Number.isNaN(date.getTime())) return dateKey;
  const intlTag = locale === "en" ? "en-US" : "es-AR";
  return new Intl.DateTimeFormat(
    intlTag,
    options ?? {
      weekday: "short",
      day: "numeric",
      month: "short",
    }
  ).format(date);
}

export function formatIsoHumanDate(isoString: string, locale: AppLocale): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  const intlTag = locale === "en" ? "en-US" : "es-AR";
  return new Intl.DateTimeFormat(intlTag, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(parsed);
}

export function getNavLabel(id: NavSection, locale: AppLocale): string {
  const map: Record<NavSection, { es: string; en: string }> = {
    today: { es: "Hoy", en: "Today" },
    plan: { es: "Planificar", en: "Plan" },
    nutrition: { es: "Nutrición", en: "Nutrition" },
    progress: { es: "Progreso", en: "Progress" },
    bonds: { es: "Vínculos", en: "Bonds" },
  };
  return map[id][locale];
}

export function getNavShortLabel(id: NavSection, locale: AppLocale): string {
  const map: Record<NavSection, { es: string; en: string }> = {
    today: { es: "Hoy", en: "Today" },
    plan: { es: "Plan", en: "Plan" },
    nutrition: { es: "Nutrición", en: "Food" },
    progress: { es: "Progreso", en: "Stats" },
    bonds: { es: "Vínculos", en: "Crew" },
  };
  return map[id][locale];
}

export function getMedalLabel(tier: MedalTier, locale: AppLocale): string {
  const map: Record<MedalTier, { es: string; en: string }> = {
    bronze: { es: "Bronce", en: "Bronze" },
    silver: { es: "Plata", en: "Silver" },
    gold: { es: "Oro", en: "Gold" },
  };
  return map[tier][locale];
}

export function getAttributeMeta(
  locale: AppLocale
): Record<AttributeKey, { label: string; shortDesc: string; colorVar: string }> {
  if (locale === "es") return ATTRIBUTE_META;
  return {
    energia: {
      label: "Energy",
      shortDesc: "Daily vitality, movement, and rest",
      colorVar: ATTRIBUTE_META.energia.colorVar,
    },
    fuerza: {
      label: "Strength",
      shortDesc: "Physical capacity and training output",
      colorVar: ATTRIBUTE_META.fuerza.colorVar,
    },
    enfoque: {
      label: "Focus",
      shortDesc: "Sustained attention without distractions",
      colorVar: ATTRIBUTE_META.enfoque.colorVar,
    },
    disciplina: {
      label: "Discipline",
      shortDesc: "Consistency, order, and follow-through",
      colorVar: ATTRIBUTE_META.disciplina.colorVar,
    },
  };
}

export function getTimeOfDayMeta(
  locale: AppLocale
): Record<TimeOfDay, { label: string; hint: string }> {
  if (locale === "es") {
    return {
      morning: { label: "Mañana", hint: "Arranque del día" },
      afternoon: { label: "Tarde", hint: "Ritmo sostenido" },
      evening: { label: "Noche", hint: "Cierre y calma" },
      anytime: { label: "Libre", hint: "En cualquier hueco" },
    };
  }
  return {
    morning: { label: "Morning", hint: "Start of the day" },
    afternoon: { label: "Afternoon", hint: "Steady pace" },
    evening: { label: "Evening", hint: "Wind down & close" },
    anytime: { label: "Anytime", hint: "Flexible slot" },
  };
}

export function getMealSlotMeta(
  locale: AppLocale
): Record<MealSlot, { label: string; hint: string }> {
  if (locale === "es") {
    return {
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
        hint: "Mate, puente saciante o pre/post-entreno",
      },
      dinner: {
        label: "Cena",
        hint: "Recuperación tranquila y cierre del día",
      },
    };
  }
  return {
    breakfast: {
      label: "Breakfast",
      hint: "Morning energy and early protein",
    },
    lunch: {
      label: "Lunch",
      hint: "Main meal to sustain the afternoon",
    },
    snack: {
      label: "Snack / Merienda",
      hint: "Mate, satiety bridge, or pre/post-workout",
    },
    dinner: {
      label: "Dinner",
      hint: "Calm recovery and evening fuel",
    },
  };
}

export function getNutritionIntentMeta(
  locale: AppLocale
): Record<NutritionGoalIntent, { label: string; summary: string }> {
  if (locale === "es") {
    return {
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
  }
  return {
    recomp: {
      label: "Maintain / Recomp",
      summary:
        "Flexible maintenance energy (±10%) with solid protein to support lean mass and vitality.",
    },
    cut: {
      label: "Gentle Cut",
      summary:
        "Moderate deficit (-14%) without extreme hunger and reinforced protein to protect lean mass.",
    },
    bulk: {
      label: "Lean Bulk",
      summary:
        "Clean surplus (+10%) focused on recovery and measurable strength gains.",
    },
  };
}

export function getFoodSourceBadge(
  source: NutritionFoodSource,
  locale: AppLocale
): string {
  const map: Record<NutritionFoodSource, { es: string; en: string }> = {
    argenfoods_base: { es: "ARGENFOODS / SARA", en: "ARGENFOODS (AR)" },
    usda_base: { es: "USDA Base", en: "USDA Base" },
    open_food_facts_ar: { es: "OFF Argentina", en: "OFF Argentina" },
    open_food_facts: { es: "Open Food Facts", en: "Open Food Facts" },
    usda_api: { es: "USDA FDC", en: "USDA FDC" },
    custom: { es: "Manual", en: "Custom" },
  };
  return map[source][locale];
}

export function getEmotionShortName(
  emotion: MobEmotionId,
  locale: AppLocale
): string {
  const map: Record<MobEmotionId, { es: string; en: string }> = {
    determinacion: { es: "Determinación", en: "Determination" },
    coraje: { es: "Coraje", en: "Courage" },
    vinculo: { es: "Vínculo", en: "Bond" },
    claridad: { es: "Claridad", en: "Clarity" },
  };
  return map[emotion][locale];
}

export function getMobEmotionMeta(
  locale: AppLocale
): Record<
  MobEmotionId,
  { id: MobEmotionId; title: string; subtitle: string; boostSummary: string }
> {
  if (locale === "es") return MOB_EMOTION_META;
  return {
    determinacion: {
      id: "determinacion",
      title: "100% Determination",
      subtitle:
        "You held your minimum floor day after day until the meter overflowed. Quiet consistency beat all-or-nothing.",
      boostSummary:
        "24h Momentum Shield active · +5% boost to your Duo · +2 medals for the Crew",
    },
    coraje: {
      id: "coraje",
      title: "100% Courage",
      subtitle:
        "You stepped forward right where friction lived. Starting small disarmed resistance.",
      boostSummary:
        "24h Momentum Shield active · +5% boost to your Duo · +2 medals for the Crew",
    },
    vinculo: {
      id: "vinculo",
      title: "100% Bond",
      subtitle:
        "Shared effort multiplies rhythm. Your push lifted both your day and your team's.",
      boostSummary:
        "24h Momentum Shield active · +5% boost to your Duo · +2 medals for the Crew",
    },
    claridad: {
      id: "claridad",
      title: "100% Clarity",
      subtitle:
        "You separated noise from essentials and closed your top priorities with clean focus.",
      boostSummary:
        "24h Momentum Shield active · +5% boost to your Duo · +2 medals for the Crew",
    },
  };
}

export function getStarterHabitTemplates(locale: AppLocale): HabitTemplate[] {
  if (locale === "es") return STARTER_HABIT_TEMPLATES;
  const enMap: Record<
    string,
    {
      title: string;
      summary: string;
      bronze: string;
      silver: string;
      gold: string;
    }
  > = {
    "tpl-walk": {
      title: "Go for a walk",
      summary: "Clear your mind and activate circulation",
      bronze: "Around the block (8 min)",
      silver: "Brisk walk (20 min)",
      gold: "Long walk (40 min)",
    },
    "tpl-workout": {
      title: "Body training",
      summary: "Strength, mobility, or cardio at your pace",
      bronze: "Express activation (5 min)",
      silver: "Solid session (25 min)",
      gold: "Full workout (45 min)",
    },
    "tpl-deepwork": {
      title: "Phone-free focus block",
      summary: "Advance on what matters without tab-hopping",
      bronze: "Clean start (10 min)",
      silver: "Medium immersion (25 min)",
      gold: "Deep block (50 min)",
    },
    "tpl-read": {
      title: "Reading or study",
      summary: "Sharpen thinking and wind down",
      bronze: "2 pages (4 min)",
      silver: "Short chapter (15 min)",
      gold: "Immersive reading (30 min)",
    },
    "tpl-tidy": {
      title: "Home tidy reset",
      summary: "Clear space = clear mind",
      bronze: "Clear desk (3 min)",
      silver: "Key zone tidy (10 min)",
      gold: "Full reset (20 min)",
    },
    "tpl-duo-walk": {
      title: "Catch up as a Duo",
      summary: "Walk or talk screen-free with your partner/friend",
      bronze: "Honest check-in (5 min)",
      silver: "Screen-free chat (15 min)",
      gold: "Walk or hangout together (35 min)",
    },
  };

  return STARTER_HABIT_TEMPLATES.map((tpl) => {
    const trTpl = enMap[tpl.id];
    if (!trTpl) return tpl;
    return {
      ...tpl,
      title: trTpl.title,
      summary: trTpl.summary,
      tiers: {
        bronze: { ...tpl.tiers.bronze, label: trTpl.bronze },
        silver: { ...tpl.tiers.silver, label: trTpl.silver },
        gold: { ...tpl.tiers.gold, label: trTpl.gold },
      },
    };
  });
}

export function getFlashEventsPool(locale: AppLocale): FlashEvent[] {
  if (locale === "es") return FLASH_EVENTS_POOL;
  const enMap: Record<string, { title: string; actionHint: string }> = {
    "flash-postura": {
      title: "Flash Encounter: Physical reset",
      actionHint:
        "Stand up, roll your shoulders, and drink a glass of water before continuing.",
    },
    "flash-mesa": {
      title: "Flash Encounter: Clear surface",
      actionHint: "Put away 5 out-of-place items in your line of sight in 3 minutes.",
    },
    "flash-microavance": {
      title: "Flash Encounter: Break the ice",
      actionHint: "Open that avoided task and do solely the very first line or step.",
    },
    "flash-activacion": {
      title: "Flash Encounter: Active pulse",
      actionHint: "20 squats or 3 minutes of brisk walking to wake up your focus.",
    },
  };
  return FLASH_EVENTS_POOL.map((ev) => {
    const item = enMap[ev.id];
    return item ? { ...ev, title: item.title, actionHint: item.actionHint } : ev;
  });
}

export function getAchievementsCatalog(locale: AppLocale): Achievement[] {
  if (locale === "es") return ACHIEVEMENTS_CATALOG;
  const enMap: Record<string, { title: string; description: string }> = {
    "ach-first-step": {
      title: "First Pulse",
      description: "Completed your first action in MOB.",
    },
    "ach-bronze-shield": {
      title: "Minimum Floor",
      description:
        "Saved a tough day by securing at least one Bronze. Zero all-or-nothing.",
    },
    "ach-main-mission": {
      title: "Main Mission Cleared",
      description: "Closed a key priority of the day without pushing it to tomorrow.",
    },
    "ach-anti-procrastination": {
      title: "Friction Defeated",
      description:
        "Turned an attempt to postpone into a 2-minute start or micro-steps.",
    },
    "ach-gold-medal": {
      title: "Gold Standard",
      description: "Reached Gold tier on a daily habit.",
    },
    "ach-duo-sync": {
      title: "Duo Sync",
      description: "Interacted or completed a team objective with your Duo.",
    },
    "ach-momentum-75": {
      title: "High Momentum (75%)",
      description: "Built sustained non-punitive momentum above 75%.",
    },
    "ach-gym-pr": {
      title: "New Personal Record",
      description: "Beat your best estimated 1RM in a strength lift.",
    },
    "ach-body-checkin": {
      title: "Mindful Check-in",
      description: "Logged body measurements to track real trends without obsession.",
    },
    "ach-nutrition-gold": {
      title: "Clean Fuel",
      description:
        "Earned a daily Nutrition Gold medal hitting protein and flexible energy targets.",
    },
    "ach-mob-100": {
      title: "100% Release",
      description: "Accumulated steady effort until triggering 100% on your MOB meter.",
    },
  };
  return ACHIEVEMENTS_CATALOG.map((ach) => {
    const item = enMap[ach.id];
    return item
      ? { ...ach, title: item.title, description: item.description }
      : ach;
  });
}

export function getDuoOperationTemplates(
  locale: AppLocale
): DuoOperationTemplate[] {
  if (locale === "es") return DUO_OPERATION_TEMPLATES;
  const enMap: Record<
    string,
    {
      title: string;
      subtitle: string;
      stages: Record<string, { title: string; hint: string }>;
    }
  > = {
    "op-doble-turno": {
      title: "Double Shift Operation",
      subtitle:
        "24h tactical relay: one opens the path early and the other locks in the evening close.",
      stages: {
        "dt-stage-1": {
          title: "Open morning breach",
          hint: "Your Duo completes the first habit or priority before noon.",
        },
        "dt-stage-2": {
          title: "Secure Main Mission",
          hint: "Complete your #1 priority of the day without postponing.",
        },
        "dt-stage-3": {
          title: "Hold afternoon relay",
          hint: "Your Duo adds a Silver or Gold medal to the day.",
        },
        "dt-stage-4": {
          title: "Seal the night shift",
          hint: "Close a tidy/reading habit or the evening debrief.",
        },
      },
    },
    "op-constancia-48h": {
      title: "Zero Excuses 48h Strike",
      subtitle:
        "Two straight days securing at least the minimum floor and clearing stuck tasks.",
      stages: {
        "ce-stage-1": {
          title: "Break the ice in 2 minutes",
          hint: "Unlock a task with micro-steps or secure a quick Bronze.",
        },
        "ce-stage-2": {
          title: "Cover the shared flank",
          hint: "Your Duo finishes their key mission on day one.",
        },
        "ce-stage-3": {
          title: "Keep rhythm next day",
          hint: "Log at least two real actions without leaving zero-days.",
        },
        "ce-stage-4": {
          title: "Confirm 48h extraction",
          hint: "Your Duo validates the joint close on day two.",
        },
      },
    },
    "op-cuerpo-mente": {
      title: "Body & Mind Sync",
      subtitle:
        "3-day balance combining strength training, deep focus, and real recovery.",
      stages: {
        "cm-stage-1": {
          title: "Strength or movement session",
          hint: "Log Gym sets or complete a physical habit.",
        },
        "cm-stage-2": {
          title: "Distraction-free focus block",
          hint: "Your Duo completes a deep work or study block.",
        },
        "cm-stage-3": {
          title: "Hydration & mindful fuel",
          hint: "Reach your daily protein or hydration floor.",
        },
        "cm-stage-4": {
          title: "Shared screen-free close",
          hint: "Catch up or rest without screens to seal the operation.",
        },
      },
    },
  };

  return DUO_OPERATION_TEMPLATES.map((op) => {
    const trOp = enMap[op.id];
    if (!trOp) return op;
    return {
      ...op,
      title: trOp.title,
      subtitle: trOp.subtitle,
      stages: op.stages.map((st) => {
        const trSt = trOp.stages[st.id];
        return trSt ? { ...st, title: trSt.title, hint: trSt.hint } : st;
      }),
    };
  });
}

export function getMorphologicalProfiles(
  locale: AppLocale
): typeof MORPHOLOGICAL_PROFILES {
  if (locale === "es") return MORPHOLOGICAL_PROFILES;
  const enProfiles: Record<
    MorphologicalProfileId,
    { label: string; summary: string; cadenceHint: string }
  > = {
    "athletic-meso": {
      label: "Athletic V-Frame Structure",
      summary:
        "Compact waist-to-height ratio and solid shoulder-to-waist proportion, reflecting active lean mass.",
      cadenceHint:
        "Prioritize progressive overload on compound lifts and sustain daily protein intake.",
    },
    "lean-agile": {
      label: "Lean & Agile Structure",
      summary:
        "Light frame with favorable metabolic ratio and high relative efficiency in movement.",
      cadenceHint:
        "Focus on multi-joint strength volume and a gentle caloric surplus if seeking hypertrophy.",
    },
    "power-enduro": {
      label: "Power & Recomposition Base",
      summary:
        "Solid structural base with strong potential for absolute strength and gradual metabolic recomposition.",
      cadenceHint:
        "Combine heavy strength work with steady daily steps (Bronze/Silver) and high-satiety protein.",
    },
    balanced: {
      label: "Balanced Functional Frame",
      summary:
        "Harmonious proportions within healthy waist-to-height ranges, ready for steady all-around progress.",
      cadenceHint:
        "Alternate 2–3 weekly strength sessions with daily mobility and consistent recovery.",
    },
  };

  return {
    "athletic-meso": {
      ...MORPHOLOGICAL_PROFILES["athletic-meso"],
      ...enProfiles["athletic-meso"],
    },
    "lean-agile": {
      ...MORPHOLOGICAL_PROFILES["lean-agile"],
      ...enProfiles["lean-agile"],
    },
    "power-enduro": {
      ...MORPHOLOGICAL_PROFILES["power-enduro"],
      ...enProfiles["power-enduro"],
    },
    balanced: {
      ...MORPHOLOGICAL_PROFILES.balanced,
      ...enProfiles.balanced,
    },
  };
}

export function getMeasurementGuides(locale: AppLocale): MeasurementGuide[] {
  if (locale === "es") return MEASUREMENT_GUIDES;
  const enZones: Record<
    MeasurementZone,
    Omit<MeasurementGuide, "zone" | "tier">
  > = {
    neck: {
      label: "Neck",
      shortLabel: "Neck",
      landmark:
        "Just below the Adam's apple (laryngeal prominence), tape perpendicular to the neck axis.",
      soloCues: [
        "Look straight ahead with relaxed shoulders and check in a side mirror that the tape doesn't ride up the back.",
        "Hold the zero mark in front without compressing skin: one fingertip should fit without slack.",
      ],
      assistedCues: [
        "Keep a horizontal gaze and arms relaxed at your sides without shrugging your traps.",
        "Your partner stands to the side and reads at eye level confirming a horizontal plane.",
      ],
      duoTip:
        "Ask your partner to confirm from the side that the tape stays level below the larynx while breathing normally.",
    },
    waist: {
      label: "Waist",
      shortLabel: "Waist",
      landmark:
        "At navel level (or midpoint between lowest rib and iliac crest—always use the same spot).",
      soloCues: [
        "Wrap bare abdomen and check in a side mirror that the tape doesn't dip along the lower back.",
        "Inhale normally, exhale gently, and read at the end of a relaxed exhale without sucking in.",
      ],
      assistedCues: [
        "Slightly lift arms to pass the tape, then relax them down before taking the reading.",
        "Your partner checks from the side that the tape edge stays parallel to the floor.",
      ],
      duoTip:
        "Chatting for two seconds before reading helps release involuntary abdominal tension.",
    },
    hip: {
      label: "Hips",
      shortLabel: "Hips",
      landmark:
        "Horizontal perimeter across the widest backward projection of the glutes.",
      soloCues: [
        "Stand with feet together, even weight, and use a side mirror to locate peak glute projection.",
        "Slide the tape snug without indenting soft tissue and confirm front and back sit level.",
      ],
      assistedCues: [
        "Stand tall with feet together and relaxed glutes; your partner always stands to the side.",
        "Your partner aligns the tape over peak posterior projection and reads from the side.",
      ],
      duoTip:
        "Standing at the side is more comfortable for both and ensures a clean horizontal line.",
    },
    shoulders: {
      label: "Shoulders",
      shortLabel: "Shoulders",
      landmark:
        "Widest outer contour across the lateral prominence of both deltoids.",
      soloCues: [
        "Loop the tape around both deltoids facing a mirror, drop elbows to your sides, and relax your chest.",
        "Avoid puffing your chest or arching your back; measure on calm breathing for repeatable data.",
      ],
      assistedCues: [
        "Let both arms hang naturally while your partner positions the tape across peak deltoids.",
        "Your partner checks that the tape doesn't slip down the upper back before reading.",
      ],
      duoTip:
        "Shoulders benefit most from a Duo partner—it prevents tensing one arm to hold the tape.",
    },
    chest: {
      label: "Chest / Torso",
      shortLabel: "Chest",
      landmark:
        "Mid-sternal line (fourth intercostal space), passing smoothly under the armpits.",
      soloCues: [
        "Pass the tape under the armpits, lower arms to your sides, and check level in the mirror.",
        "Read at the end of a calm exhale without expanding the ribcage.",
      ],
      assistedCues: [
        "Raise arms only to pass the tape, then let them hang relaxed before measuring.",
        "Your partner levels the back span across the shoulder blades and reads from the side.",
      ],
      duoTip:
        "Have them check the tape isn't pinched in the axillary fold when you lower your arms.",
    },
    biceps: {
      label: "Biceps",
      shortLabel: "Biceps",
      landmark:
        "Exact midpoint between shoulder acromion and elbow crease (always measure the same arm).",
      soloCues: [
        "Find the midpoint between shoulder and elbow in the mirror and wrap perpendicular to the arm.",
        "Always measure the same way (relaxed hanging arm or 90° flex) on your dominant side.",
      ],
      assistedCues: [
        "Let your arm hang relaxed at your side for a clean, repeatable perimeter.",
        "Your partner locates mid-humerus and wraps perpendicular to the arm axis.",
      ],
      duoTip:
        "A relaxed hanging arm with assisted reading eliminates flexion-angle variance.",
    },
    thigh: {
      label: "Mid-Thigh",
      shortLabel: "Thigh",
      landmark:
        "Halfway between the inguinal crease and the top border of the kneecap.",
      soloCues: [
        "Stand 50/50 on both feet and wrap the thigh without locking your knee.",
        "Check in a side mirror that the tape doesn't sag down the hamstring.",
      ],
      assistedCues: [
        "Keep legs shoulder-width apart with relaxed quadriceps and balanced weight.",
        "Your partner measures midpoint height from the side and reads perpendicular to the femur.",
      ],
      duoTip:
        "Unweighting the measured leg changes muscle tone—keep weight 50/50 on both feet.",
    },
    calf: {
      label: "Calf",
      shortLabel: "Calf",
      landmark:
        "Horizontal perimeter around the widest point of the gastrocnemius.",
      soloCues: [
        "Place your foot flat on a sturdy chair or step without rising onto your toes, and find peak width.",
        "Take two readings 1 cm apart to confirm you captured the true maximum perimeter.",
      ],
      assistedCues: [
        "Stand barefoot on flat ground with heels down and weight evenly split.",
        "Your partner slides the tape slightly up and down to capture the widest point.",
      ],
      duoTip:
        "Standing flat on the floor while your partner measures avoids calf contraction from bending over.",
    },
  };

  return MEASUREMENT_GUIDES.map((g) => ({
    ...g,
    ...enZones[g.zone],
  }));
}
