import { BaseModal } from "@/components/ui/BaseModal";
import { formatTime12h } from "@/utils/date";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { palette } from "@/constants/theme";
import {
  Keyboard,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

/** How long a button is held before the value starts changing on its own. */
const HOLD_DELAY_MS = 350;
/** Pause between steps while a button is held. */
const HOLD_REPEAT_MS = 90;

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

/** Keyboards set to Arabic can type Arabic-Indic digits; read both kinds. */
function parseDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^0-9]/g, "");
}

/**
 * The hour or minute number. Tapping it opens the number keyboard so the
 * value can be typed; every valid entry is applied at once, so confirming
 * never depends on the field losing focus first.
 */
function NumberField({
  value,
  min,
  max,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  label: string;
  onChange: (next: number) => void;
}) {
  // Holds what is being typed; null while the field is not being edited.
  const [draft, setDraft] = useState<string | null>(null);

  // The + and − buttons can change the value while the field is focused;
  // the typed text then follows it instead of showing the old number.
  useEffect(() => {
    setDraft((current) =>
      current === null || Number(current) === value ? current : pad(value),
    );
  }, [value]);

  return (
    <TextInput
      value={draft ?? pad(value)}
      onFocus={() => setDraft(pad(value))}
      onBlur={() => setDraft(null)}
      onChangeText={(text) => {
        const digits = parseDigits(text).slice(0, 2);
        const next = Number(digits);
        const inRange = digits !== "" && next >= min && next <= max;
        // A keystroke that would take the value out of range is ignored, so
        // the field never shows a number the time above it does not match.
        // An empty field or a leading zero is still on its way to a value.
        if (!inRange && digits !== "" && digits !== "0") return;
        setDraft(digits);
        if (inRange) onChange(next);
      }}
      keyboardType="number-pad"
      returnKeyType="done"
      maxLength={2}
      selectTextOnFocus
      accessibilityLabel={label}
      selectionColor={palette.warmGold}
      style={{ textAlign: "center", paddingVertical: 0 }}
      className="font-tajawal-bold text-warmBrown text-2xl w-12 h-11 rounded-xl bg-white/50 border border-warmGold/20"
    />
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

  // Lifts the card clear of the number keyboard while a value is typed.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", (event) =>
      setKeyboardHeight(event.endCoordinates.height),
    );
    const hidden = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardHeight(0),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  // Sync internal state with props whenever the modal is shown
  useEffect(() => {
    if (visible) {
      setH(hour);
      setM(minute);
    } else {
      // Closing with the keyboard open may not report it hiding.
      setKeyboardHeight(0);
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
    <BaseModal
      visible={visible}
      onClose={onClose}
      style={{ marginBottom: keyboardHeight }}
    >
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
            <NumberField
              value={h12}
              min={1}
              max={12}
              label="الساعة"
              onChange={(next) =>
                setH((prev) => (next % 12) + (prev >= 12 ? 12 : 0))
              }
            />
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
            <NumberField
              value={m}
              min={0}
              max={59}
              label="الدقيقة"
              onChange={setM}
            />
            <StepButton
              symbol="+"
              label="زيادة الدقائق"
              onStep={() => adjustMinute(1)}
            />
          </View>
        </View>
      </View>

      <Text className="font-tajawal text-warmBrownMuted text-xs text-center">
        اضغط على الرقم لكتابته، أو مطوّلاً على + أو − للتغيير السريع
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
