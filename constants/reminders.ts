import { ClockReminder, PrayerName, PrayerReminder } from "@/types";

export const PRAYERS: readonly PrayerName[] = [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "ishaa",
];

/** Clock times used for a prayer when its real time cannot be calculated. */
export const FALLBACK_PRAYER_TIMES: Record<
  PrayerName,
  { hour: number; minute: number }
> = {
  fajr: { hour: 5, minute: 0 },
  dhuhr: { hour: 12, minute: 30 },
  asr: { hour: 15, minute: 30 },
  maghrib: { hour: 18, minute: 30 },
  ishaa: { hour: 20, minute: 0 },
};

const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: "الفجر",
  dhuhr: "الظهر",
  asr: "العصر",
  maghrib: "المغرب",
  ishaa: "العشاء",
};

// Adhan apps play the adhan at the prayer time itself, so no reminder is set
// for that exact minute.

/** Arrives before the adhan, titled "اقترب أذان ...". */
export function beforeAdhan(
  prayer: PrayerName,
  minutes: number,
  title?: string,
): PrayerReminder {
  return {
    prayer,
    offsetMinutes: -minutes,
    title: title ?? `اقترب أذان ${PRAYER_LABELS[prayer]}`,
    ...(prayer === "dhuhr" && !title
      ? { friday: { title: "اقترب أذان الجمعة" } }
      : {}),
  };
}

/**
 * Arrives after the adhan. The default title is "صلاة ...". After Dhuhr's adhan
 * on a Friday comes the khutbah, when a phone must not ring, so a Dhuhr reminder
 * needs a `friday` time clear of it.
 */
export function afterAdhan(
  prayer: PrayerName,
  minutes: number,
  {
    title = `صلاة ${PRAYER_LABELS[prayer]}`,
    friday,
  }: Pick<Partial<PrayerReminder>, "title" | "friday"> = {},
): PrayerReminder {
  return { prayer, offsetMinutes: minutes, title, ...(friday && { friday }) };
}

/** Mid-morning, 2.5 hours after Fajr. */
export function morning(title: string): PrayerReminder {
  return { prayer: "fajr", offsetMinutes: 150, title };
}

export function atTime(
  hour: number,
  minute: number,
  title: string,
): ClockReminder {
  return { hour, minute, title };
}

/** A reminder this close to the previous one of the same day is skipped. */
export const MIN_REMINDER_GAP_MINUTES = 30;

/** Days ahead that get the full reminders. Opening the app renews them. */
export const FULL_REMINDER_DAYS = 7;
/** After those, one gentle reminder a day until this many days ahead. */
export const COMEBACK_UNTIL_DAY = 30;

export const COMEBACK_REMINDER = {
  ...afterAdhan("maghrib", 30, { title: "سننك في انتظارك" }),
  body: "ابدأ من جديد اليوم، ولو بسنّة واحدة",
};
