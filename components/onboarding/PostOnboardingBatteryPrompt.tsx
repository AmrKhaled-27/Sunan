import { useOnboarding } from "@/context/OnboardingContext";
import { BatteryModal } from "@/screens/Settings/components/BatteryModal";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

const BATTERY_PROMPT_KEY = "@sonan_battery_prompt_seen";
const PROMPT_DELAY_MS = 350;

/** Shows Android's battery-optimization guidance once right after the first onboarding tour. */
export function PostOnboardingBatteryPrompt() {
  const { isActive } = useOnboarding();
  const [visible, setVisible] = useState(false);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const justFinished = wasActiveRef.current && !isActive;
    wasActiveRef.current = isActive;
    if (!justFinished) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    AsyncStorage.getItem(BATTERY_PROMPT_KEY)
      .then((seen) => {
        if (cancelled || seen === "done") return;
        timer = setTimeout(() => {
          if (!cancelled) setVisible(true);
        }, PROMPT_DELAY_MS);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isActive]);

  if (Platform.OS !== "android") return null;

  const handleClose = () => {
    setVisible(false);
    AsyncStorage.setItem(BATTERY_PROMPT_KEY, "done").catch(() => {});
  };

  return <BatteryModal visible={visible} onClose={handleClose} />;
}
