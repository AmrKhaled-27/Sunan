import { BaseModal } from "@/components/ui/BaseModal";
import { formatTime12h } from "@/utils/date";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";

/** How long a button is held before the value starts changing on its own. */
const HOLD_DELAY_MS = 350;
/** Pause between steps while a button is held. */
const HOLD_REPEAT_MS = 90;
const QUICK_MINUTES = [0, 15, 30, 45];

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A −/+ button that changes the value once per tap and keeps changing it
 * while held, so any value is reachable without dozens of taps.
 */
function StepButton({
  symbol,
  label,
  onStep,
}: {
  symbol: "−" | "+";
  label: string;
  onStep: () => void;
}) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  return (
    <TouchableOpacity
      onPress={onStep}
      delayLongPress={HOLD_DELAY_MS}
      onLongPress={() => {
        stop();
        timer.current = setInterval(onStep, HOLD_REPEAT_MS);
      }}
      onPressOut={stop}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className="w-11 h-11 rounded-xl bg-warmGold/10 border border-warmGold/30 items-center justify-center"
    >
      <Text className="text-warmGold text-xl font-bold">{symbol}</Text>
    </TouchableOpacity>
  );
}

export function TimePicker({
  visible,
  hour,
  minute,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  hour: number;
  minute: number;
  onConfirm: (h: number, m: number) => void;
  onClose: () => void;
}) {
  const [h, setH] = useState(hour);
  const [m, setM] = useState(minute);

  // Sync internal state with props whenever the modal is shown
  useEffect(() => {
    if (visible) {
      setH(hour);
      setM(minute);
    }
  }, [visible, hour, minute]);

  const isPm = h >= 12;
  const h12 = h % 12 === 0 ? 12 : h % 12;

  const togglePeriod = (targetPm: boolean) => {
    if (targetPm && !isPm) {
      setH((prev) => prev + 12);
    } else if (!targetPm && isPm) {
      setH((prev) => prev - 12);
    }
  };

  const adjustHour = (delta: number) => {
    setH((prev) => {
      const currentPeriod = prev >= 12;
      const currentH12 = prev % 12;
      // Calculate new 12-hour value (0 to 11 internally)
      let nextH12 = (currentH12 + delta) % 12;
      if (nextH12 < 0) nextH12 += 12;
      return nextH12 + (currentPeriod ? 12 : 0);
    });
  };

  const adjustMinute = (delta: number) => {
    setM((prev) => (prev + delta + 60) % 60);
  };

  return (
    <BaseModal visible={visible} onClose={onClose}>
      <Text className="font-tajawal-bold text-warmBrown text-lg text-center mb-2">
        اختر وقت التذكير
      </Text>

      {/* Live 12-hour Preview Badge */}
      <View className="items-center mb-3">
        <View className="bg-warmGold/15 border border-warmGold/30 px-4 py-1.5 rounded-xl">
          <Text className="font-tajawal-bold text-warmGold text-xl">
            {formatTime12h(h, m)}
          </Text>
        </View>
      </View>

      {/* AM / PM Period Selector */}
      <View className="flex-row justify-center gap-2.5 mb-3.5">
        <TouchableOpacity
          onPress={() => togglePeriod(false)}
          accessibilityRole="button"
          accessibilityState={{ selected: !isPm }}
          className={`flex-1 py-2 rounded-xl border items-center ${
            !isPm
              ? "bg-warmGold border-warmGold"
              : "bg-warmGold/10 border-warmGold/30"
          }`}
        >
          <Text
            className={`font-tajawal-bold text-xs ${
              !isPm ? "text-white" : "text-warmBrown"
            }`}
          >
            صباحاً (ص)
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => togglePeriod(true)}
          accessibilityRole="button"
          accessibilityState={{ selected: isPm }}
          className={`flex-1 py-2 rounded-xl border items-center ${
            isPm
              ? "bg-warmGold border-warmGold"
              : "bg-warmGold/10 border-warmGold/30"
          }`}
        >
          <Text
            className={`font-tajawal-bold text-xs ${
              isPm ? "text-white" : "text-warmBrown"
            }`}
          >
            مساءً (م)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Hour & Minute adjustments side by side */}
      <View className="flex-row items-center justify-around mb-3">
        {/* Hour */}
        <View className="items-center">
          <Text className="font-tajawal text-warmBrownLight text-xs mb-1.5">
            الساعة
          </Text>
          <View className="flex-row items-center gap-1.5">
            <StepButton
              symbol="−"
              label="إنقاص الساعة"
              onStep={() => adjustHour(-1)}
            />
            <Text className="font-tajawal-bold text-warmBrown text-2xl w-10 text-center">
              {pad(h12)}
            </Text>
            <StepButton
              symbol="+"
              label="زيادة الساعة"
              onStep={() => adjustHour(1)}
            />
          </View>
        </View>

        {/* Divider */}
        <View className="w-[0.5px] h-11 bg-warmGold/25 mx-1 mt-5" />

        {/* Minute */}
        <View className="items-center">
          <Text className="font-tajawal text-warmBrownLight text-xs mb-1.5">
            الدقيقة
          </Text>
          <View className="flex-row items-center gap-1.5">
            <StepButton
              symbol="−"
              label="إنقاص الدقائق"
              onStep={() => adjustMinute(-1)}
            />
            <Text className="font-tajawal-bold text-warmBrown text-2xl w-10 text-center">
              {pad(m)}
            </Text>
            <StepButton
              symbol="+"
              label="زيادة الدقائق"
              onStep={() => adjustMinute(1)}
            />
          </View>
        </View>
      </View>

      {/* Quick minute choices */}
      <View className="flex-row justify-center gap-2 mb-2">
        {QUICK_MINUTES.map((value) => {
          const selected = m === value;
          return (
            <TouchableOpacity
              key={value}
              onPress={() => setM(value)}
              accessibilityRole="button"
              accessibilityLabel={`الدقيقة ${pad(value)}`}
              accessibilityState={{ selected }}
              className={`flex-1 py-2 rounded-xl border items-center ${
                selected
                  ? "bg-warmGold border-warmGold"
                  : "bg-warmGold/10 border-warmGold/30"
              }`}
            >
              <Text
                className={`font-tajawal-bold text-sm ${
                  selected ? "text-white" : "text-warmBrown"
                }`}
              >
                {pad(value)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text className="font-tajawal text-warmBrownMuted text-xs text-center">
        اضغط مطوّلاً على + أو − للتغيير السريع
      </Text>

      <View className="h-[0.5px] bg-warmGold/25 my-3.5" />

      <View className="flex-row items-center justify-between gap-3">
        <TouchableOpacity
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="إلغاء"
          className="py-1.5 px-1"
        >
          <Text className="font-tajawal text-warmBrownMuted text-xs underline">
            إلغاء
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onConfirm(h, m)}
          accessibilityRole="button"
          accessibilityLabel="تأكيد"
          className="bg-warmGold px-5 h-9 rounded-xl items-center justify-center shadow-sm"
        >
          <Text className="font-tajawal-bold text-white text-sm">تأكيد</Text>
        </TouchableOpacity>
      </View>
    </BaseModal>
  );
}
