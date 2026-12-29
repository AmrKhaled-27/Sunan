import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  PolarCircleResolution,
  PrayerTimes,
} from "adhan";
import * as Location from "expo-location";
import { FALLBACK_PRAYER_TIMES } from "@/constants/reminders";
import {
  TIMEZONE_ALIASES,
  TIMEZONE_COORDINATES,
} from "@/constants/timezoneCoordinates";
import { PrayerTimesResult } from "@/types";

export type { PrayerTimesResult };

const COORDS_STORAGE_KEY = "@sonan_user_coords";
/** A position fix can hang indoors or with location services off. */
const POSITION_TIMEOUT_MS = 15000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out after ${ms}ms`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Select optimal calculation parameters based on user's geographic coordinates */
export function getCalculationParameters(latitude: number, longitude: number) {
  // Egypt and surrounding North Africa
  if (latitude >= 22 && latitude <= 32 && longitude >= 24 && longitude <= 37) {
    return CalculationMethod.Egyptian();
  }
  // Saudi Arabia & Gulf
  if (latitude >= 15 && latitude <= 33 && longitude >= 34 && longitude <= 60) {
    // UAE
    if (
      latitude >= 22 &&
      latitude <= 26.5 &&
      longitude >= 51 &&
      longitude <= 56.5
    ) {
      return CalculationMethod.Dubai();
    }
    // Qatar
    if (
      latitude >= 24.5 &&
      latitude <= 26.5 &&
      longitude >= 50.5 &&
      longitude <= 51.7
    ) {
      return CalculationMethod.Qatar();
    }
    // Kuwait
    if (
      latitude >= 28.5 &&
      latitude <= 30.5 &&
      longitude >= 46.5 &&
      longitude <= 48.5
    ) {
      return CalculationMethod.Kuwait();
    }
    return CalculationMethod.UmmAlQura();
  }
  // North America
  if (
    latitude >= 24 &&
    latitude <= 72 &&
    longitude >= -170 &&
    longitude <= -50
  ) {
    return CalculationMethod.NorthAmerica();
  }
  // South Asia (Pakistan, India, Bangladesh)
  if (latitude >= 6 && latitude <= 37 && longitude >= 60 && longitude <= 98) {
    return CalculationMethod.Karachi();
  }
  // Turkey
  if (latitude >= 35 && latitude <= 43 && longitude >= 25 && longitude <= 45) {
    return CalculationMethod.Turkey();
  }
  // Singapore & Southeast Asia
  if (latitude >= -11 && latitude <= 8 && longitude >= 95 && longitude <= 141) {
    return CalculationMethod.Singapore();
  }
  // Default worldwide standard
  return CalculationMethod.MuslimWorldLeague();
}

function isValidCoordinates(latitude: unknown, longitude: unknown): boolean {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

function toPrayerTime(
  date: Date | null | undefined,
  fallback: { hour: number; minute: number },
): { hour: number; minute: number } {
  if (!date || !Number.isFinite(date.getTime())) {
    return fallback;
  }
  return { hour: date.getHours(), minute: date.getMinutes() };
}

/** Calculate offline prayer times for a specific date given coordinates */
export function calculatePrayerTimes(
  latitude: number,
  longitude: number,
  date: Date = new Date(),
): PrayerTimesResult {
  if (!isValidCoordinates(latitude, longitude)) {
    return getFixedFallbackTimes();
  }

  const coordinates = new Coordinates(latitude, longitude);
  const params = getCalculationParameters(latitude, longitude);
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  const pt = new PrayerTimes(coordinates, date, params);

  return {
    source: "calc",
    fajr: toPrayerTime(pt.fajr, FALLBACK_PRAYER_TIMES.fajr),
    dhuhr: toPrayerTime(pt.dhuhr, FALLBACK_PRAYER_TIMES.dhuhr),
    asr: toPrayerTime(pt.asr, FALLBACK_PRAYER_TIMES.asr),
    maghrib: toPrayerTime(pt.maghrib, FALLBACK_PRAYER_TIMES.maghrib),
    ishaa: toPrayerTime(pt.isha, FALLBACK_PRAYER_TIMES.ishaa),
    fetchedAt: new Date().toISOString(),
    latitude,
    longitude,
  };
}

/**
 * Retrieve prayer times using offline calculation with cached coordinates fallback.
 * The location permission dialog is only raised when `requestPermission` is set,
 * which callers do in response to an explicit user action.
 */
export async function getPrayerTimes(
  forceRefresh = false,
  options?: { cachedOnly?: boolean; requestPermission?: boolean },
): Promise<PrayerTimesResult> {
  try {
    if (!forceRefresh) {
      // 1. Check cached coordinates
      const cached = await AsyncStorage.getItem(COORDS_STORAGE_KEY);
      if (cached) {
        const { latitude, longitude } = JSON.parse(cached);
        if (isValidCoordinates(latitude, longitude)) {
          return calculatePrayerTimes(latitude, longitude, new Date());
        }
      }
      if (options?.cachedOnly) {
        return getFallbackTimes();
      }
    }

    // 2. Check permission, asking for it only on an explicit user action
    const { status } = options?.requestPermission
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();

    if (status !== "granted") {
      return getFallbackTimes();
    }

    // 3. Get low-accuracy / city-level coordinates
    const location = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }),
      POSITION_TIMEOUT_MS,
    );

    const { latitude, longitude } = location.coords;
    if (!isValidCoordinates(latitude, longitude)) {
      return getFallbackTimes();
    }

    // Cache coordinates for instant 100% offline calculations next time
    await AsyncStorage.setItem(
      COORDS_STORAGE_KEY,
      JSON.stringify({ latitude, longitude }),
    );

    return calculatePrayerTimes(latitude, longitude, new Date());
  } catch (error) {
    console.warn(
      "Failed to calculate offline prayer times, using fallback:",
      error,
    );

    // Try using cached coordinates even on error
    try {
      const cached = await AsyncStorage.getItem(COORDS_STORAGE_KEY);
      if (cached) {
        const { latitude, longitude } = JSON.parse(cached);
        if (isValidCoordinates(latitude, longitude)) {
          const result = calculatePrayerTimes(latitude, longitude, new Date());
          return { ...result, source: "cache" };
        }
      }
    } catch {
      // Ignore cache read errors
    }

    return getFallbackTimes();
  }
}

/** Device time zone ID (e.g. "Africa/Cairo"), or null if it cannot be read. */
function getDeviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

/** Approximate coordinates of the reference city of a time zone, if known. */
export function estimateCoordinatesFromTimeZone(
  timeZone: string | null = getDeviceTimeZone(),
): { latitude: number; longitude: number } | null {
  if (!timeZone) return null;
  const coords = TIMEZONE_COORDINATES[TIMEZONE_ALIASES[timeZone] ?? timeZone];
  if (!coords) return null;
  return { latitude: coords[0], longitude: coords[1] };
}

/** Fixed clock times, used only when not even the time zone is recognised. */
export function getFixedFallbackTimes(): PrayerTimesResult {
  return {
    source: "fallback",
    fajr: FALLBACK_PRAYER_TIMES.fajr,
    dhuhr: FALLBACK_PRAYER_TIMES.dhuhr,
    asr: FALLBACK_PRAYER_TIMES.asr,
    maghrib: FALLBACK_PRAYER_TIMES.maghrib,
    ishaa: FALLBACK_PRAYER_TIMES.ishaa,
    fetchedAt: null,
  };
}

/**
 * Prayer times without the user's location: estimated from the main city of
 * the device time zone, falling back to fixed clock times for unknown zones.
 */
export function getFallbackTimes(
  timeZone: string | null = getDeviceTimeZone(),
): PrayerTimesResult {
  const estimate = estimateCoordinatesFromTimeZone(timeZone);
  if (!estimate) return getFixedFallbackTimes();
  return {
    ...calculatePrayerTimes(estimate.latitude, estimate.longitude, new Date()),
    source: "timezone",
  };
}
