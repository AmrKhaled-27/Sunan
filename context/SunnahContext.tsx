import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import { SUNNAHS } from "@/constants/sunnahs";
import { ROUTINES } from "@/constants/routines";
import { isBatteryUnrestricted } from "@/services/battery";
import {
  cancelAllNotifications,
  hasPermissions,
  scheduleRoutineNotifications,
  setupAndroidChannels,
} from "@/services/notifications";
import { getPrayerTimes } from "@/services/prayerTimes";
import { loadPersistedState, savePersistedState } from "@/services/storage";
import {
  PersistedState,
  PrayerTimesResult,
  SunnahContextType,
  UserSettings,
} from "@/types";
import { todayStr } from "@/utils/date";
import { watchLocalDay } from "@/utils/dayBoundary";
import { remainingMembers as selectRemaining } from "@/utils/routine";
import {
  freshState,
  recoverState,
  RoutineAction,
  transitionRoutine,
} from "@/utils/routineState";

export type { UserSettings, SunnahContextType };
const SunnahContext = createContext<SunnahContextType | undefined>(undefined);

export function SunnahProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(freshState);
  const stateRef = useRef(state);
  const [isLoading, setIsLoading] = useState(true);
  const [streakBrokenToday, setStreakBrokenToday] = useState(false);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResult | null>(
    null,
  );
  // Tracked so reminders are scheduled as soon as the permission is granted,
  // wherever that happens (setup page, Settings, or the system settings).
  const [notificationsAllowed, setNotificationsAllowed] = useState<
    boolean | null
  >(null);
  // Alarms only become exact once the app is battery-unrestricted, so the
  // reminders are rescheduled when that setting changes.
  const [batteryUnrestricted, setBatteryUnrestricted] = useState<
    boolean | null
  >(null);
  const [currentDay, setCurrentDay] = useState(todayStr);
  const currentDayRef = useRef(currentDay);

  const commit = useCallback((next: PersistedState) => {
    stateRef.current = next;
    setState(next);
    void savePersistedState(next).catch((error) =>
      console.error("Failed to save progress", error),
    );
  }, []);

  const refreshPrayerTimes = useCallback(async () => {
    try {
      setPrayerTimes(await getPrayerTimes(true, { requestPermission: true }));
    } catch (error) {
      console.warn("Failed to fetch prayer times", error);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        await cancelAllNotifications();
        await setupAndroidChannels();
      } catch (error) {
        console.warn("Failed to set up notification channels", error);
      }
      const loaded = await loadPersistedState();
      if (!mounted) return;
      stateRef.current = loaded.state;
      setState(loaded.state);
      setStreakBrokenToday(loaded.streakBroken);
      setIsLoading(false);
      try {
        const times = await getPrayerTimes();
        if (mounted) setPrayerTimes(times);
      } catch (error) {
        console.warn("Failed to fetch prayer times", error);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isLoading) return;
    let mounted = true;
    const refreshDay = () => {
      const today = todayStr();
      const dayChanged = today !== currentDayRef.current;
      const recovered = recoverState(stateRef.current);
      const stateChanged =
        JSON.stringify(recovered.state) !== JSON.stringify(stateRef.current);

      if (stateChanged) {
        commit(recovered.state);
      }
      if (dayChanged || stateChanged) {
        setStreakBrokenToday(recovered.streakBroken);
      }
      if (dayChanged) {
        currentDayRef.current = today;
        setCurrentDay(today);
        void getPrayerTimes(false, { cachedOnly: true })
          .then((times) => {
            if (mounted) setPrayerTimes(times);
          })
          .catch((error) =>
            console.warn("Failed to refresh prayer times on day change", error),
          );
      }
    };
    const stopWatchingDay = watchLocalDay(refreshDay);
    const subscription = AppState.addEventListener("change", (status) => {
      if (status !== "active") return;
      refreshDay();
    });
    return () => {
      mounted = false;
      subscription.remove();
      stopWatchingDay();
    };
  }, [isLoading, commit]);

  const refreshDeliveryStatus = useCallback(async () => {
    // Both are read before either is stored, so a change in the two together
    // (as on launch) reschedules the reminders once rather than twice.
    const [allowed, unrestricted] = await Promise.allSettled([
      hasPermissions(),
      isBatteryUnrestricted(),
    ]);
    if (allowed.status === "fulfilled") {
      setNotificationsAllowed(allowed.value);
    } else {
      console.warn("Failed to read notification permission", allowed.reason);
    }
    if (unrestricted.status === "fulfilled") {
      setBatteryUnrestricted(unrestricted.value);
    } else {
      console.warn(
        "Failed to read battery optimization state",
        unrestricted.reason,
      );
    }
  }, []);

  useEffect(() => {
    void refreshDeliveryStatus();
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") void refreshDeliveryStatus();
    });
    return () => subscription.remove();
  }, [refreshDeliveryStatus]);

  const currentRoutine =
    ROUTINES.find((r) => r.id === state.currentRoutineId) ?? null;
  useEffect(() => {
    if (isLoading) return;
    void scheduleRoutineNotifications(
      currentRoutine,
      state.settings.endOfDayHour,
      state.settings.endOfDayMinute,
      state.streakDates.length,
      state.streakDates.includes(todayStr()),
      prayerTimes,
      state.settings.notificationsEnabled,
      state.routineStartedOn === todayStr(),
    ).catch((error) =>
      console.warn("Failed to reschedule routine notifications", error),
    );
  }, [
    currentRoutine,
    state.settings,
    state.streakDates,
    state.routineStartedOn,
    isLoading,
    prayerTimes,
    currentDay,
    notificationsAllowed,
    batteryUnrestricted,
  ]);

  const act = (action: RoutineAction) => {
    if (isLoading) return null;
    const next = transitionRoutine(stateRef.current, action, state);
    if (next !== stateRef.current) {
      const completed =
        action === "mark" &&
        next.totalCompleted > stateRef.current.totalCompleted
          ? currentRoutine
          : null;
      commit(next);
      setStreakBrokenToday(false);
      return completed;
    }
    return null;
  };

  const updateSettings = useCallback(
    (partial: Partial<UserSettings>) => {
      const current = stateRef.current;
      commit({ ...current, settings: { ...current.settings, ...partial } });
      // A settings change often follows a permission dialog, which does not
      // always produce an app-state event.
      void refreshDeliveryStatus();
    },
    [commit, refreshDeliveryStatus],
  );

  const resetAllProgress = useCallback(async () => {
    const next = freshState();
    stateRef.current = next;
    setState(next);
    setStreakBrokenToday(false);
    await cancelAllNotifications();
    await savePersistedState(next);
  }, []);

  return (
    <SunnahContext.Provider
      value={{
        currentRoutine,
        remainingMembers: currentRoutine
          ? selectRemaining(currentRoutine, state.accomplishedIds)
          : [],
        streakDates: state.streakDates,
        streakCount: state.streakDates.length,
        accomplishedSunnahs: state.accomplishedIds
          .map((id) => SUNNAHS.find((s) => s.id === id)!)
          .filter(Boolean),
        accomplishedRecords: state.accomplishedRecords ?? [],
        skippedRoutines: ROUTINES.filter((r) =>
          state.skippedRoutineIds.includes(r.id),
        ),
        settings: state.settings,
        totalCompleted: state.totalCompleted,
        longestStreak: state.longestStreak,
        isLoading,
        hasMarkedToday: state.streakDates.includes(todayStr()),
        streakBrokenToday,
        markDoneToday: () => act("mark"),
        markAlreadyDoing: () => act("already_doing"),
        postponeRoutine: () => act("postpone"),
        updateSettings,
        prayerTimes,
        refreshPrayerTimes,
        batteryUnrestricted,
        resetAllProgress,
      }}
    >
      {children}
    </SunnahContext.Provider>
  );
}

export function useSunnah() {
  const context = useContext(SunnahContext);
  if (!context)
    throw new Error("useSunnah must be used within a SunnahProvider");
  return context;
}
