// ─── Sunnah Types ─────────────────────────────────────────────────────────────

export type HadithGrading = "sahih" | "hasan" | "daif";

export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "ishaa";

interface ReminderBase {
  title: string; // names the moment, e.g. "اقترب أذان الظهر"
}

/** Follows the day's adhan. A negative offset arrives before it. */
export interface PrayerReminder extends ReminderBase {
  prayer: PrayerName;
  offsetMinutes: number;
  // Replaces these on Fridays, when Jumu'ah takes the place of Dhuhr.
  friday?: { offsetMinutes?: number; title?: string; text?: string };
}

/** Arrives at the same clock time every day. */
export interface ClockReminder extends ReminderBase {
  hour: number;
  minute: number;
}

export type Reminder = PrayerReminder | ClockReminder;

export interface NotificationSchedule {
  reminders: Reminder[]; // contextual reminder times
  endOfDayCheckIn: boolean; // whether to send end-of-day "did you do it?" question
}

export interface HadithEvidence {
  id?: string;
  text: string; // نص الحديث الشريف كاملاً متضمناً الصحابي الراوي
  source: string; // التخريج والمصدر (مثلاً: رواه مسلم ٣٨٥)
  grading: HadithGrading; // درجة الحديث
}

export interface Sunnah {
  id: string;
  title: string; // Arabic title name
  action: string;
  note?: string; // a special case, shown smaller under the action
  hadiths: HadithEvidence[]; // supporting hadiths & sources array
  reward?: string;
  deprecated?: boolean; // never remove; mark deprecated to hide from rotation
}

// A family of routines that are parts of one larger topic
// (e.g. أذكار ما بعد الصلاة (١) و (٢)). Used to group them in the UI.
export interface RoutineGroup {
  id: string;
  title: string;
}

export interface Routine {
  id: string;
  title: string;
  groupId?: string; // RoutineGroup.id when this routine is one part of a family
  partTitle?: string; // short label for this part, shown under the group title
  icon?: string;
  intro?: string;
  sunnahIds: string[];
  notificationSchedule: NotificationSchedule;
  reminderText: string; // body of every reminder; its title names the moment
  deprecated?: boolean;
  streakDays?: 7;
}

// ─── Prayer Times Types ───────────────────────────────────────────────────────

export interface PrayerTimesResult {
  source: "calc" | "api" | "cache" | "timezone" | "fallback";
  fajr: { hour: number; minute: number };
  dhuhr: { hour: number; minute: number };
  asr: { hour: number; minute: number };
  maghrib: { hour: number; minute: number };
  ishaa: { hour: number; minute: number };
  fetchedAt: string | null;
  latitude?: number;
  longitude?: number;
}

// ─── Settings & State Types ───────────────────────────────────────────────────

export interface UserSettings {
  endOfDayHour: number;
  endOfDayMinute: number;
  notificationsEnabled: boolean;
}

export type AccomplishedMethod = "streak" | "already_doing";

export interface AccomplishedRecord {
  id: string;
  routineId?: string;
  completedAt: string | null; // ISO date 'YYYY-MM-DD'; null for older saves
  method: AccomplishedMethod | null;
}

export interface PersistedState {
  version: 3;
  currentRoutineId: string | null;
  streakDates: string[]; // ISO date strings 'YYYY-MM-DD'
  accomplishedIds: string[];
  accomplishedRecords?: AccomplishedRecord[];
  skippedRoutineIds: string[];
  settings: UserSettings;
  totalCompleted: number;
  longestStreak: number;
  /** Day the current routine replaced another one; unset for the first. */
  routineStartedOn?: string;
}

export interface SunnahContextType {
  currentRoutine: Routine | null;
  remainingMembers: Sunnah[];
  streakDates: string[];
  streakCount: number;
  accomplishedSunnahs: Sunnah[];
  accomplishedRecords: AccomplishedRecord[];
  skippedRoutines: Routine[];
  settings: UserSettings;
  totalCompleted: number;
  longestStreak: number;
  isLoading: boolean;
  hasMarkedToday: boolean;
  streakBrokenToday: boolean;
  markDoneToday: () => Routine | null;
  markAlreadyDoing: () => void;
  postponeRoutine: () => void;
  updateSettings: (s: Partial<UserSettings>) => void;
  prayerTimes: PrayerTimesResult | null;
  refreshPrayerTimes: () => Promise<void>;
  /**
   * Whether Android lets the app run without battery restrictions, which is
   * what makes reminders arrive on time. Null until first read; always true
   * off Android.
   */
  batteryUnrestricted: boolean | null;
  resetAllProgress: () => Promise<void>;
}
