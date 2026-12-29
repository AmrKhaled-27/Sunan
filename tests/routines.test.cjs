const assert = require("node:assert/strict");
const { mock, test } = require("node:test");
const { createLoader } = require("./load-ts.cjs");
const load = createLoader();
const { SUNNAHS } = load("@/constants/sunnahs");
const { ROUTINES } = load("@/constants/routines");
const { validateCatalog, routineMembers, remainingMembers, nextRoutineId } =
  load("@/utils/routine");
const { freshState, recoverState, transitionRoutine } = load(
  "@/utils/routineState",
);
const { todayStr } = load("@/utils/date");
const today = todayStr();
function day(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("fifteen routines cover 49 Sunnahs once in agreed order with expected reminder times", () => {
  validateCatalog(SUNNAHS, ROUTINES);
  assert.equal(ROUTINES.length, 15);
  assert.equal(new Set(ROUTINES.flatMap((r) => r.sunnahIds)).size, 49);
  assert.deepEqual(
    ROUTINES.map((r) => r.sunnahIds),
    [
      ["1", "3", "4", "2"],
      ["6", "5", "7"],
      ["27", "28"],
      ["29", "46", "30"],
      ["14", "15"],
      ["31", "32", "33", "34"],
      ["39", "40", "49", "42"],
      ["43", "44"],
      ["16", "17"],
      ["8", "9"],
      ["41", "47", "48", "45"],
      ["36", "50", "37", "38"],
      ["18", "10", "11", "24"],
      ["20", "21", "12", "19", "22"],
      ["13", "23", "25", "26"],
    ],
  );
  const each = (offset) =>
    ["fajr", "dhuhr", "asr", "maghrib", "ishaa"].map((p) => `${p}${offset}`);
  const adhkar = ["fajr+10", "dhuhr+10", "asr+10", "maghrib+5", "ishaa+10"];
  const night = ["ishaa+40", "22:30"];
  const expectedTimes = [
    adhkar,
    adhkar,
    ["fajr+5", "dhuhr+5"],
    ["maghrib+5", "ishaa+5"],
    each("-2"),
    each("-5"),
    ["fajr+5", "fajr+150"],
    ["fajr+150", "asr-5"],
    ["fajr+150", "asr+30", "maghrib+30"],
    ["fajr+150", ...each("-5")],
    ["fajr+150", ...each("-5")],
    night,
    night,
    night,
    night,
  ];
  for (const [index, r] of ROUTINES.entries()) {
    assert.deepEqual(
      r.notificationSchedule.reminders.map((m) =>
        m.prayer
          ? `${m.prayer}${m.offsetMinutes > 0 ? "+" : ""}${m.offsetMinutes}`
          : `${m.hour}:${m.minute}`,
      ),
      expectedTimes[index],
    );
    assert.equal(r.notificationSchedule.endOfDayCheckIn, true);
    assert.deepEqual(
      routineMembers(r).map((s) => s.id),
      r.sunnahIds,
    );
  }
});

test("catalog validation rejects malformed IDs, memberships and schedules", () => {
  const mutations = [
    (s) => s.push(s[0]),
    (_, r) => r.push(r[0]),
    (_, r) => r[0].sunnahIds.push("unknown"),
    (_, r) => {
      r[0].sunnahIds = [];
    },
    (_, r) => r[0].sunnahIds.push(r[0].sunnahIds[0]),
    (_, r) =>
      r[0].notificationSchedule.reminders.push({
        prayer: "invalid",
        offsetMinutes: 0,
        title: "",
      }),
    (_, r) =>
      r[0].notificationSchedule.reminders.push(
        r[0].notificationSchedule.reminders[0],
      ),
    (_, r) => r[0].sunnahIds.pop(),
    (_, r) => r[1].sunnahIds.push(r[0].sunnahIds[0]),
  ];
  for (const mutate of mutations) {
    const s = structuredClone(SUNNAHS),
      r = structuredClone(ROUTINES);
    mutate(s, r);
    assert.throws(() => validateCatalog(s, r));
  }
  assert.throws(() =>
    routineMembers({ ...ROUTINES[0], sunnahIds: ["missing"] }),
  );
});

test("rotation prioritizes unpostponed routines, then cycles postponed-only routines", () => {
  assert.equal(nextRoutineId(null, [], []), ROUTINES[0].id);
  assert.equal(
    nextRoutineId(ROUTINES[0].id, [], [ROUTINES[0].id]),
    ROUTINES[1].id,
  );
  const postponed = ROUTINES.map((r) => r.id);
  assert.equal(nextRoutineId(ROUTINES[0].id, [], postponed), ROUTINES[1].id);
  const lastRoutine = ROUTINES[ROUTINES.length - 1];
  assert.equal(nextRoutineId(lastRoutine.id, [], postponed), ROUTINES[0].id);
  const lastSunnahId = lastRoutine.sunnahIds[lastRoutine.sunnahIds.length - 1];
  const allButLast = SUNNAHS.filter((s) => s.id !== lastSunnahId).map(
    (s) => s.id,
  );
  assert.equal(
    nextRoutineId(lastRoutine.id, allButLast, postponed),
    lastRoutine.id,
  );
  assert.equal(
    nextRoutineId(
      null,
      SUNNAHS.map((s) => s.id),
      [],
    ),
    null,
  );
});

test("deprecated members and routines do not block rotation", () => {
  const recitationRoutine = ROUTINES.find((r) => r.id === "sleep_recitation");
  const member = SUNNAHS.find((s) => s.id === "21");
  try {
    member.deprecated = true;
    assert.deepEqual(
      remainingMembers(recitationRoutine, ["20", "12", "19", "22"]),
      [],
    );
    assert.equal(
      nextRoutineId(
        null,
        SUNNAHS.filter((s) => s.id !== "21").map((s) => s.id),
        [],
      ),
      null,
    );
    ROUTINES[0].deprecated = true;
    assert.equal(nextRoutineId(null, [], []), ROUTINES[1].id);
  } finally {
    member.deprecated = false;
    delete ROUTINES[0].deprecated;
  }
});

test("daily mark is idempotent; seventh day credits four members and next routine can mark today", () => {
  const initial = freshState();
  const marked = transitionRoutine(initial, "mark");
  assert.deepEqual(marked.streakDates, [today]);
  assert.equal(marked.longestStreak, 1);
  assert.equal(transitionRoutine(marked, "mark"), marked);
  assert.equal(transitionRoutine(marked, "mark", initial), marked);
  const six = { ...initial, streakDates: [-6, -5, -4, -3, -2, -1].map(day) };
  const complete = transitionRoutine(six, "mark");
  assert.deepEqual(complete.accomplishedIds, ["1", "3", "4", "2"]);
  assert.equal(complete.totalCompleted, 4);
  assert.equal(complete.longestStreak, 7);
  assert.deepEqual(complete.streakDates, []);
  assert.equal(complete.currentRoutineId, ROUTINES[1].id);
  assert.ok(
    complete.accomplishedRecords.every(
      (r) =>
        r.completedAt === today &&
        r.method === "streak" &&
        r.routineId === ROUTINES[0].id,
    ),
  );
  assert.equal(transitionRoutine(complete, "mark", six), complete);
  assert.deepEqual(transitionRoutine(complete, "mark").streakDates, [today]);
});

test("already doing credits remaining members once, and stale action cannot advance twice", () => {
  const original = freshState();
  const initial = {
    ...original,
    accomplishedIds: ["1"],
    accomplishedRecords: [{ id: "1", completedAt: day(-8), method: "streak" }],
    totalCompleted: 1,
  };
  const complete = transitionRoutine(initial, "already_doing");
  assert.equal(complete.totalCompleted, 4);
  assert.equal(complete.accomplishedRecords.length, 4);
  assert.equal(
    complete.accomplishedRecords.filter((r) => r.method === "already_doing")
      .length,
    3,
  );
  assert.equal(transitionRoutine(complete, "already_doing", initial), complete);
  assert.deepEqual(complete.streakDates, []);
});

test("postpone resets streak, avoids duplicate IDs and preserves last-routine self-selection", () => {
  const initial = { ...freshState(), streakDates: [today] };
  const skipped = transitionRoutine(initial, "postpone");
  assert.equal(skipped.currentRoutineId, ROUTINES[1].id);
  assert.deepEqual(skipped.streakDates, []);
  assert.deepEqual(skipped.skippedRoutineIds, [ROUTINES[0].id]);
  assert.equal(transitionRoutine(skipped, "postpone", initial), skipped);
  const lastRoutine = ROUTINES[ROUTINES.length - 1];
  const lastSunnahId = lastRoutine.sunnahIds[lastRoutine.sunnahIds.length - 1];
  const last = {
    ...freshState(),
    currentRoutineId: lastRoutine.id,
    accomplishedIds: SUNNAHS.filter((s) => s.id !== lastSunnahId).map(
      (s) => s.id,
    ),
    skippedRoutineIds: [lastRoutine.id],
    streakDates: [today],
  };
  const postponed = transitionRoutine(last, "postpone");
  assert.equal(postponed.currentRoutineId, lastRoutine.id);
  assert.deepEqual(postponed.skippedRoutineIds, [lastRoutine.id]);
  assert.deepEqual(postponed.streakDates, []);
  const complete = transitionRoutine(postponed, "already_doing");
  assert.equal(complete.currentRoutineId, null);
  assert.equal(complete.totalCompleted, SUNNAHS.length);
  assert.equal(transitionRoutine(complete, "mark"), complete);
});

test("missed day resets continuity both on mark and reload; yesterday remains valid", () => {
  const old = { ...freshState(), streakDates: [day(-3), day(-2)] };
  assert.deepEqual(transitionRoutine(old, "mark").streakDates, [today]);
  assert.equal(recoverState(old).streakBroken, true);
  assert.deepEqual(recoverState(old).state.streakDates, []);
  const yesterday = { ...freshState(), streakDates: [day(-1)] };
  assert.deepEqual(recoverState(yesterday).state.streakDates, [day(-1)]);
  assert.deepEqual(transitionRoutine(yesterday, "mark").streakDates, [
    day(-1),
    today,
  ]);
});

test("local day watcher refreshes at midnight, rearms and cleans up", () => {
  const { watchLocalDay } = load("@/utils/dayBoundary");
  let now = new Date(2026, 9, 24, 23, 59, 59, 500);
  let pending, delay, cleared;
  let refreshes = 0;
  const stop = watchLocalDay(
    () => {
      refreshes++;
    },
    () => now,
    (callback, milliseconds) => {
      pending = callback;
      delay = milliseconds;
      return 7;
    },
    (timer) => {
      cleared = timer;
    },
  );
  assert.equal(delay, 500);
  now = new Date(2026, 9, 25, 0, 0, 0);
  pending();
  assert.equal(refreshes, 1);
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  assert.equal(delay, tomorrow.getTime() - now.getTime());
  stop();
  assert.equal(cleared, 7);
  pending();
  assert.equal(refreshes, 1);
});

test("v3 recovery filters wrong catalog IDs and duplicate records, recovers selection without inheriting streak", () => {
  assert.deepEqual(recoverState(null).state, freshState());
  assert.deepEqual(
    recoverState({ version: 2, accomplishedIds: ["1"] }).state,
    freshState(),
  );
  const malformed = {
    ...freshState(),
    currentRoutineId: "1",
    streakDates: [today],
    accomplishedIds: ["1", "1", "unknown", "eating"],
    skippedRoutineIds: ["1", "eating", "eating"],
    accomplishedRecords: [
      { id: "1", method: "streak", completedAt: today },
      { id: "1" },
      { id: "unknown" },
    ],
    totalCompleted: 99,
  };
  const recovered = recoverState(malformed).state;
  assert.deepEqual(recovered.accomplishedIds, ["1"]);
  assert.deepEqual(recovered.skippedRoutineIds, ["eating"]);
  assert.equal(recovered.accomplishedRecords.length, 1);
  assert.equal(recovered.totalCompleted, 1);
  assert.equal(recovered.currentRoutineId, ROUTINES[0].id);
  assert.deepEqual(recovered.streakDates, []);
  const done = recoverState({
    ...freshState(),
    accomplishedIds: ROUTINES[0].sunnahIds,
    streakDates: [today],
  }).state;
  assert.equal(done.currentRoutineId, ROUTINES[1].id);
  assert.deepEqual(done.streakDates, []);
  assert.deepEqual(
    recoverState({ ...freshState(), streakDates: ["2026-99-99"] }).state
      .streakDates,
    [],
  );
});

test("storage ignores existing v2 key, persists and reloads v3, orders writes and resets", async () => {
  const memory = new Map([
    [
      "@sonan_state_v2",
      JSON.stringify({
        accomplishedIds: ["1"],
        settings: { notificationsEnabled: false },
      }),
    ],
  ]);
  const reads = [];
  const storage = createLoader({
    "@react-native-async-storage/async-storage": {
      getItem: async (key) => {
        reads.push(key);
        return memory.get(key) ?? null;
      },
      setItem: async (key, value) => {
        await new Promise((resolve) => setTimeout(resolve, 2));
        memory.set(key, value);
      },
      removeItem: async (key) => {
        memory.delete(key);
      },
    },
  })("@/services/storage");
  assert.deepEqual((await storage.loadPersistedState()).state, freshState());
  assert.deepEqual(reads, ["@sonan_state_v3"]);
  const marked = transitionRoutine(freshState(), "already_doing");
  await Promise.all([
    storage.savePersistedState(freshState()),
    storage.savePersistedState(marked),
  ]);
  assert.deepEqual((await storage.loadPersistedState()).state, marked);
  await storage.clearPersistedState();
  assert.deepEqual((await storage.loadPersistedState()).state, freshState());
  assert.ok(memory.has("@sonan_state_v2"));
});

test("storage retains loaded progress when normalization or a previous write fails", async () => {
  const progress = transitionRoutine(freshState(), "already_doing");
  const serialized = JSON.stringify(progress);
  const storage = createLoader({
    "@react-native-async-storage/async-storage": {
      getItem: async () => serialized,
      setItem: async () => {
        throw Error("disk full");
      },
    },
  })("@/services/storage");
  const originalError = console.error;
  const errors = [];
  console.error = (...args) => {
    errors.push(args);
  };
  try {
    await assert.rejects(storage.savePersistedState(freshState()), /disk full/);
    assert.deepEqual((await storage.loadPersistedState()).state, progress);
    assert.deepEqual((await storage.loadPersistedState()).state, progress);
    assert.equal(errors.length, 2);
  } finally {
    console.error = originalError;
  }
});

function notificationHarness(os = "android") {
  const scheduled = new Map();
  let permission = true,
    onSchedule = null;
  const api = {
    getPermissionsAsync: async () => ({
      status: permission ? "granted" : "denied",
    }),
    requestPermissionsAsync: async () => ({
      status: permission ? "granted" : "denied",
    }),
    cancelAllScheduledNotificationsAsync: async () => {
      scheduled.clear();
    },
    scheduleNotificationAsync: async (n) => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      scheduled.set(n.identifier, n);
      if (onSchedule) {
        const fn = onSchedule;
        onSchedule = null;
        fn();
      }
    },
    SchedulableTriggerInputTypes: { DATE: "date" },
  };
  const service = createLoader({
    "expo-notifications": api,
    "react-native": { Platform: { OS: os } },
    "@/services/prayerTimes": {
      calculatePrayerTimes: () => {
        throw Error("unexpected calculation");
      },
    },
  })("@/services/notifications");
  return {
    service,
    scheduled,
    setPermission: (value) => {
      permission = value;
    },
    onSchedule: (fn) => {
      onSchedule = fn;
    },
  };
}

test("notifications use routine payload, slot union, daily suppression and fixed bedtime", async () => {
  const { service, scheduled } = notificationHarness();
  await service.scheduleRoutineNotifications(
    ROUTINES[0],
    23,
    15,
    3,
    true,
    null,
  );
  const all = [...scheduled.values()];
  const comeback = all.filter((n) => n.identifier.startsWith("comeback_"));
  const entries = all.filter((n) => !comeback.includes(n));
  // One gentle reminder a day for days 8 to 30.
  assert.deepEqual(
    comeback.map((n) => n.identifier),
    Array.from({ length: 23 }, (_, i) => `comeback_day${i + 7}`),
  );
  assert.equal(entries.length, 6 * 6 + 1); // 5 slots + check-in on six future dates, plus 1 streak alert on day1
  assert.deepEqual(
    entries
      .filter((n) => n.identifier.startsWith("streak_"))
      .map((n) => n.identifier),
    ["streak_day1"],
  );
  assert.ok(
    entries.every(
      (n) =>
        !n.identifier.endsWith("day0") &&
        n.content.data.routineId === ROUTINES[0].id &&
        !("sunnahId" in n.content.data),
    ),
  );
  assert.equal(new Set(entries.map((n) => n.identifier)).size, entries.length);
  await service.scheduleRoutineNotifications(
    ROUTINES[0],
    23,
    59,
    3,
    false,
    null,
  );
  const notDoneStreakIds = [...scheduled.keys()].filter((id) =>
    id.startsWith("streak_"),
  );
  assert.ok(
    notDoneStreakIds.every((id) => id === "streak_day0"),
    `expected streak protection only on day0 when not done today, got ${notDoneStreakIds.join(",")}`,
  );
  await service.scheduleRoutineNotifications(
    ROUTINES.find((r) => r.id === "sleep_prep"),
    23,
    15,
    0,
    true,
    null,
  );
  const sleep = scheduled.get("reminder_1_day1");
  assert.equal(sleep.trigger.date.getHours(), 22);
  assert.equal(sleep.trigger.date.getMinutes(), 30);
  assert.equal(scheduled.get("checkin_day1").trigger.date.getHours(), 23);
  assert.equal(scheduled.get("checkin_day1").trigger.date.getMinutes(), 15);
});

test("overlapping reschedules leave only latest routine; disabled, denied and all-complete cancel reminders", async () => {
  const h = notificationHarness();
  let later;
  h.scheduled.set("legacy-v2", { content: { data: { sunnahId: "1" } } });
  h.onSchedule(() => {
    later = h.service.scheduleRoutineNotifications(
      ROUTINES[1],
      22,
      0,
      0,
      false,
      null,
    );
  });
  await h.service.scheduleRoutineNotifications(
    ROUTINES[0],
    22,
    0,
    0,
    false,
    null,
  );
  await later;
  assert.ok(h.scheduled.size > 0);
  assert.ok(
    [...h.scheduled.values()].every(
      (n) => n.content.data.routineId === ROUTINES[1].id,
    ),
  );
  await h.service.scheduleRoutineNotifications(
    ROUTINES[1],
    22,
    0,
    0,
    false,
    null,
    false,
  );
  assert.equal(h.scheduled.size, 0);
  await h.service.scheduleRoutineNotifications(
    ROUTINES[8],
    22,
    0,
    0,
    false,
    null,
  );
  await h.service.scheduleRoutineNotifications(null, 22, 0, 0, false, null);
  assert.equal(h.scheduled.size, 0);
  h.setPermission(false);
  h.scheduled.set("legacy-v2", {});
  await h.service.scheduleRoutineNotifications(
    ROUTINES[0],
    22,
    0,
    0,
    false,
    null,
  );
  assert.equal(h.scheduled.size, 0);
});

const at = (hour, minute) => ({ hour, minute });
const TIMES = {
  source: "calc",
  fajr: at(5, 2),
  dhuhr: at(12, 0),
  asr: at(15, 30),
  maghrib: at(18, 4),
  ishaa: at(21, 45),
  fetchedAt: null,
};
const scheduleFor = (h, id) =>
  h.service.scheduleRoutineNotifications(
    ROUTINES.find((r) => r.id === id),
    22,
    0,
    3,
    true,
    TIMES,
  );
/** Freezes the clock at 01:00 on a day of July 2026; the 3rd is a Friday. */
function freezeAt(t, dayOfMonth) {
  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 6, dayOfMonth, 1) });
  t.after(() => mock.timers.reset());
}
const seen = (h, day) =>
  byIndex(h, day).map(({ content, trigger: { date } }) => [
    content.title,
    `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`,
  ]);
const byIndex = (h, day) =>
  [...h.scheduled.values()].filter((n) =>
    new RegExp(`^reminder_\\d+_day${day}$`).test(n.identifier),
  );

test("reminders follow each prayer with their own offset and name it", async (t) => {
  freezeAt(t, 5);
  const h = notificationHarness();
  await scheduleFor(h, "adhan");
  assert.deepEqual(seen(h, 1), [
    ["اقترب أذان الفجر", "5:00"],
    ["اقترب أذان الظهر", "11:58"],
    ["اقترب أذان العصر", "15:28"],
    ["اقترب أذان المغرب", "18:02"],
    ["اقترب أذان العشاء", "21:43"],
  ]);
  await scheduleFor(h, "after_prayer_core");
  assert.deepEqual(seen(h, 1).slice(2, 4), [
    ["صلاة العصر", "15:40"],
    ["صلاة المغرب", "18:09"],
  ]);
  await scheduleFor(h, "sleep_dhikr");
  assert.deepEqual(seen(h, 1), [
    ["قبل أن تنام", "22:25"], // 22:30 would be only 5 minutes later
  ]);
});

test("no evening check-in on the day a routine replaces another", async (t) => {
  freezeAt(t, 2);
  const today = todayStr();
  const first = freshState();
  assert.equal(first.routineStartedOn, undefined);
  const six = { ...first, streakDates: [-6, -5, -4, -3, -2, -1].map(day) };
  for (const [state, action] of [
    [six, "mark"],
    [first, "already_doing"],
    [first, "postpone"],
  ]) {
    const next = transitionRoutine(state, action);
    assert.equal(next.routineStartedOn, today);
    assert.deepEqual(recoverState(next).state, next); // survives a restart
  }
  assert.equal(transitionRoutine(first, "mark").routineStartedOn, undefined);

  const h = notificationHarness();
  const schedule = (startedToday) =>
    h.service.scheduleRoutineNotifications(
      ROUTINES.find((r) => r.id === "after_prayer_core"),
      22,
      0,
      0,
      false,
      TIMES,
      true,
      startedToday,
    );
  await schedule(false);
  assert.ok(h.scheduled.has("checkin_day0"));
  const reminders = byIndex(h, 0).length;
  await schedule(true);
  assert.ok(!h.scheduled.has("checkin_day0"));
  assert.ok(h.scheduled.has("checkin_day1"));
  assert.equal(byIndex(h, 0).length, reminders); // today's reminders stay
});

test("on Friday, Dhuhr reminders name Jumu'ah and stay clear of the khutbah", async (t) => {
  freezeAt(t, 2);
  const h = notificationHarness();
  const RAWATIB = "ركعتان بعد الجمعة في بيتك، أو أربع";

  await scheduleFor(h, "rawatib_day");
  assert.deepEqual(seen(h, 1)[1], ["راتبة الجمعة", "13:00"]);
  assert.equal(byIndex(h, 1)[1].content.body, RAWATIB);
  assert.deepEqual(seen(h, 2)[1], ["راتبة الظهر", "12:05"]);
  assert.notEqual(byIndex(h, 2)[1].content.body, RAWATIB);

  await scheduleFor(h, "after_prayer_core");
  assert.deepEqual(seen(h, 1)[1], ["صلاة الجمعة", "11:50"]);
  await scheduleFor(h, "wudu");
  assert.deepEqual(seen(h, 1)[1], ["اقترب أذان الجمعة", "11:55"]);
  await scheduleFor(h, "toilet");
  assert.deepEqual(seen(h, 1)[2], ["اقترب أذان الجمعة", "11:55"]);

  // No group may ring between the Friday adhan and 60 minutes after it.
  for (const routine of ROUTINES) {
    await scheduleFor(h, routine.id);
    for (const { trigger } of byIndex(h, 1)) {
      const minutes = trigger.date.getHours() * 60 + trigger.date.getMinutes();
      assert.ok(minutes < 720 || minutes >= 780, routine.id);
    }
  }
});

test("every reminder body is its routine's own text", async () => {
  const h = notificationHarness();
  for (const routine of ROUTINES) {
    assert.ok(routine.reminderText);
    assert.ok(!routine.reminderText.includes("تذكير"));
  }
  await scheduleFor(h, "wudu");
  assert.deepEqual(
    [...new Set(byIndex(h, 1).map((n) => n.content.body))],
    ["التسمية، إسباغ الوضوء، الذكر بعده، وركعتا الطهور"],
  );
  assert.ok(
    [...h.scheduled.values()].every((n) => !n.content.body.includes("روتين")),
  );
});

test("iOS never goes over its 64 pending notifications", async () => {
  const h = notificationHarness("ios");
  await scheduleFor(h, "siwak");
  assert.equal(h.scheduled.size, 64);
});
