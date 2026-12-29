import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import {
  COMEBACK_REMINDER,
  COMEBACK_UNTIL_DAY,
  FALLBACK_PRAYER_TIMES,
  FULL_REMINDER_DAYS,
  MIN_REMINDER_GAP_MINUTES,
} from "@/constants/reminders";
import { palette } from "@/constants/theme";
import { calculatePrayerTimes } from "@/services/prayerTimes";
import { PrayerTimesResult, Reminder, Routine } from "@/types";

// ─── Notification Handler ─────────────────────────────────────────────────────
// Must be called once after the native bridge is ready (from a useEffect),
// NOT at module level — some devices crash if the bridge isn't initialised yet.
let handlerInitialized = false;

export function initNotificationHandler() {
  if (handlerInitialized) return;
  handlerInitialized = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (e) {
    handlerInitialized = false;
    console.warn("Failed to set notification handler:", e);
  }
}

// ─── Sound & Channel IDs ──────────────────────────────────────────────────────
// Base filename registered via the expo-notifications config plugin in app.json.
const REMINDER_SOUND = "reminder.wav";

// Android locks a channel's sound and importance once created on a device, so
// we use v2 IDs and delete the legacy v1 channels during setup.
const LEGACY_CHANNELS = ["sunnah_reminders", "sunnah_checkin", "sunnah_streak"];
const CHANNEL_REMINDERS = "sunnah_reminders_v2";
const CHANNEL_CHECKIN = "sunnah_checkin_v2";
const CHANNEL_STREAK = "sunnah_streak_v2";

// ─── Notification identifier prefixes ────────────────────────────────────────
const PREFIX_REMINDER = "reminder";
const PREFIX_CHECKIN = "checkin";
const PREFIX_STREAK = "streak";
const PREFIX_COMEBACK = "comeback";

/** iOS keeps only the 64 soonest pending notifications of an app. */
const IOS_PENDING_LIMIT = 64;

// ─── Setup ────────────────────────────────────────────────────────────────────

export async function setupAndroidChannels() {
  if (Platform.OS !== "android") return;

  await Promise.all(
    LEGACY_CHANNELS.map((id) =>
      Notifications.deleteNotificationChannelAsync(id).catch(() => {}),
    ),
  );

  await Notifications.setNotificationChannelAsync(CHANNEL_REMINDERS, {
    name: "تذكيرات السنن",
    importance: Notifications.AndroidImportance.HIGH,
    sound: REMINDER_SOUND,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: palette.warmGold,
  });

  await Notifications.setNotificationChannelAsync(CHANNEL_CHECKIN, {
    name: "مراجعة اليوم",
    importance: Notifications.AndroidImportance.HIGH,
    sound: REMINDER_SOUND,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: palette.warmGold,
  });

  await Notifications.setNotificationChannelAsync(CHANNEL_STREAK, {
    name: "حماية السلسلة",
    importance: Notifications.AndroidImportance.HIGH,
    sound: REMINDER_SOUND,
    vibrationPattern: [0, 400, 200, 400],
    lightColor: palette.warmGold,
  });
}

/** Whether notifications are already allowed. Never shows a system dialog. */
export async function hasPermissions(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
}

// ─── Reminder time ───────────────────────────────────────────────────

/** When a reminder fires on the day `dayOffset` days after `now`. */
function reminderDate(
  reminder: Reminder,
  now: Date,
  dayOffset: number,
  prayerTimes?: PrayerTimesResult | null,
): Date {
  const date = new Date(now);
  date.setDate(now.getDate() + dayOffset);
  if (!("prayer" in reminder)) {
    date.setHours(reminder.hour, reminder.minute, 0, 0);
    return date;
  }
  const { latitude, longitude } = prayerTimes ?? {};
  const times =
    latitude != null && longitude != null
      ? calculatePrayerTimes(latitude, longitude, date)
      : (prayerTimes ?? FALLBACK_PRAYER_TIMES);
  const { hour, minute } = times[reminder.prayer];
  const offsetMinutes =
    fridayChange(reminder, date)?.offsetMinutes ?? reminder.offsetMinutes;
  date.setHours(hour, minute + offsetMinutes, 0, 0);
  return date;
}

function fridayChange(reminder: Reminder, date: Date) {
  return "prayer" in reminder && date.getDay() === 5
    ? reminder.friday
    : undefined;
}

/**
 * A day's reminders in time order, leaving out any that would come right after
 * the previous one, such as the bedtime reminder when Isha is late in summer.
 */
function remindersForDay(
  routine: Routine,
  now: Date,
  dayOffset: number,
  prayerTimes?: PrayerTimesResult | null,
) {
  const day = new Date(now);
  day.setDate(now.getDate() + dayOffset);
  const minGap = MIN_REMINDER_GAP_MINUTES * 60 * 1000;
  let previous = -Infinity;
  return routine.notificationSchedule.reminders
    .map((reminder, index) => {
      const friday = fridayChange(reminder, day);
      return {
        index,
        date: reminderDate(reminder, now, dayOffset, prayerTimes),
        title: friday?.title ?? reminder.title,
        body: friday?.text ?? routine.reminderText,
      };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .filter(({ date }) => {
      if (date.getTime() - previous < minGap) return false;
      previous = date.getTime();
      return true;
    });
}

// ─── Schedule notifications for an active sunnah ─────────────────────────────

async function scheduleRoutineSnapshot(
  routine: Routine,
  endOfDayHour: number,
  endOfDayMinute: number,
  streakCount: number,
  isDoneToday: boolean,
  startedToday: boolean,
  prayerTimes?: PrayerTimesResult | null,
  isCurrent: () => boolean = () => true,
) {
  // Always cancel old notifications first
  // Cancellation and permissions are handled by the serialized public entry point.

  const now = new Date();
  let scheduledCount = 0;

  for (let offset = 0; offset < FULL_REMINDER_DAYS; offset++) {
    if (!isCurrent()) return;
    // If done today, skip all notifications for today (offset 0)
    if (isDoneToday && offset === 0) continue;

    // 1. Contextual reminder notifications
    for (const reminder of remindersForDay(routine, now, offset, prayerTimes)) {
      if (!isCurrent()) return;

      // Only schedule if the time hasn't passed
      if (reminder.date > now) {
        await Notifications.scheduleNotificationAsync({
          identifier: `${PREFIX_REMINDER}_${reminder.index}_day${offset}`,
          content: {
            title: reminder.title,
            subtitle: routine.title,
            body: reminder.body,
            data: { type: "reminder", routineId: routine.id },
            sound: REMINDER_SOUND,
            interruptionLevel: "timeSensitive",
            color: palette.warmGold,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.date,
            channelId: CHANNEL_REMINDERS,
          },
        });
        scheduledCount++;
      }
    }

    // 2. End-of-day check-in. Not on the day this routine replaced another one:
    //    its time may already have passed by then.
    if (!isCurrent()) return;
    if (
      routine.notificationSchedule.endOfDayCheckIn &&
      !(startedToday && offset === 0)
    ) {
      const checkInDate = new Date(now);
      checkInDate.setDate(now.getDate() + offset);
      checkInDate.setHours(endOfDayHour, endOfDayMinute, 0, 0);

      if (checkInDate > now) {
        await Notifications.scheduleNotificationAsync({
          identifier: `${PREFIX_CHECKIN}_day${offset}`,
          content: {
            title: "كيف كان يومك؟",
            subtitle: "مراجعة اليوم",
            body: `هل التزمت اليوم بـ«${routine.title}»؟`,
            data: { type: "checkin", routineId: routine.id },
            sound: REMINDER_SOUND,
            interruptionLevel: "timeSensitive",
            color: palette.warmGold,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: checkInDate,
            channelId: CHANNEL_CHECKIN,
          },
        });
        scheduledCount++;
      }
    }

    // 3. Streak protection (30 min before end-of-day check-in, only on the next
    //    at-risk day: today if not done yet, or tomorrow if already done today)
    if (!isCurrent()) return;
    const streakProtectionOffset = isDoneToday ? 1 : 0;
    if (streakCount > 0 && offset === streakProtectionOffset) {
      const checkInAnchor = new Date(now);
      checkInAnchor.setDate(now.getDate() + offset);
      checkInAnchor.setHours(endOfDayHour, endOfDayMinute, 0, 0);
      const streakDate = new Date(checkInAnchor.getTime() - 30 * 60 * 1000);

      if (streakDate > now) {
        await Notifications.scheduleNotificationAsync({
          identifier: `${PREFIX_STREAK}_day${offset}`,
          content: {
            title: "لا تكسر سلسلتك!",
            subtitle: "حماية السلسلة",
            body: `أنت في اليوم ${(streakCount + 1).toLocaleString("ar-EG")} من ${(routine.streakDays ?? 7).toLocaleString("ar-EG")} مع «${routine.title}»`,
            data: { type: "streak", routineId: routine.id },
            sound: REMINDER_SOUND,
            interruptionLevel: "timeSensitive",
            color: palette.warmGold,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: streakDate,
            channelId: CHANNEL_STREAK,
          },
        });
        scheduledCount++;
      }
    }
  }

  // 4. Someone who has not opened the app for a week gets one gentle reminder
  //    a day instead of silence.
  for (let offset = FULL_REMINDER_DAYS; offset < COMEBACK_UNTIL_DAY; offset++) {
    if (!isCurrent()) return;
    if (Platform.OS === "ios" && scheduledCount >= IOS_PENDING_LIMIT) return;
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX_COMEBACK}_day${offset}`,
      content: {
        title: COMEBACK_REMINDER.title,
        subtitle: routine.title,
        body: COMEBACK_REMINDER.body,
        data: { type: "comeback", routineId: routine.id },
        sound: REMINDER_SOUND,
        color: palette.warmGold,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate(COMEBACK_REMINDER, now, offset, prayerTimes),
        channelId: CHANNEL_REMINDERS,
      },
    });
    scheduledCount++;
  }
}

let notificationWork = Promise.resolve();
let latestRequest = 0;

/** All cancellation, permission checks and scheduling share one queue. A newer
 * snapshot always cancels the previous snapshot, including legacy v2 reminders. */
export function scheduleRoutineNotifications(
  routine: Routine | null,
  endOfDayHour: number,
  endOfDayMinute: number,
  streakCount: number,
  isDoneToday: boolean,
  prayerTimes?: PrayerTimesResult | null,
  enabled = true,
  startedToday = false,
): Promise<void> {
  const request = ++latestRequest;
  notificationWork = notificationWork
    .catch(() => {})
    .then(async () => {
      if (request !== latestRequest) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!enabled || !routine || request !== latestRequest) return;
      // Scheduling runs in the background, so it must never raise the system
      // permission dialog; that is left to the setup page and Settings.
      if (!(await hasPermissions()) || request !== latestRequest) return;
      try {
        await scheduleRoutineSnapshot(
          routine,
          endOfDayHour,
          endOfDayMinute,
          streakCount,
          isDoneToday,
          startedToday,
          prayerTimes,
          () => request === latestRequest,
        );
      } catch (error) {
        await Notifications.cancelAllScheduledNotificationsAsync();
        throw error;
      }
    });
  return notificationWork;
}

export function cancelAllNotifications() {
  return scheduleRoutineNotifications(null, 22, 0, 0, false, null, false);
}
