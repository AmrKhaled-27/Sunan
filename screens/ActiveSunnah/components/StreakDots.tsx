import { ArabicText } from "@/components/ui/ArabicText";
import React from "react";
import { View } from "react-native";

export const StreakDots = React.forwardRef<
  View,
  { count: number; total?: number }
>(function StreakDots({ count, total = 7 }, ref) {
  return (
    <View
      ref={ref}
      collapsable={false}
      accessible
      accessibilityLabel={`أتممت ${count} من ${total} أيام متتالية`}
      className="w-full flex-row justify-center items-center"
      style={{ direction: "rtl" }}
    >
      {Array.from({ length: total }).map((_, i) => {
        const filled = i < count;
        const current = i === count;
        return (
          <React.Fragment key={i}>
            <View
              className={[
                "items-center justify-center rounded-full",
                filled
                  ? "w-7 h-7 bg-warmGold"
                  : current
                    ? "w-8 h-8 bg-warmGold/15 border-2 border-warmGold"
                    : "w-7 h-7 bg-warmGold/15 border border-warmGold/30",
              ].join(" ")}
            >
              <ArabicText
                align="center"
                className={[
                  "font-tajawal-bold text-[11px]",
                  filled
                    ? "text-white"
                    : current
                      ? "text-warmGold"
                      : "text-warmGold/50",
                ].join(" ")}
              >
                {filled ? "✓" : (i + 1).toLocaleString("ar-EG")}
              </ArabicText>
            </View>
            {i < total - 1 && (
              <View
                className={`flex-1 max-w-[12px] min-w-[4px] h-[2px] mx-0.5 rounded-full ${
                  i < count - 1 ? "bg-warmGold" : "bg-warmGold/25"
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
});
