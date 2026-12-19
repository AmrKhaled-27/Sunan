import { palette } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const INTRO_PAGE_COUNT = 2;
const CONTENT_MAX_WIDTH = 520;

interface IntroPageProps {
  /** Zero-based position of this page, shown in the progress dots. */
  pageIndex: number;
  /** Shows a back button in the header when provided. */
  onBack?: () => void;
  /** Pinned below the scrolling content so the main action is always visible. */
  footer: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared shell for the full-screen intro pages: an optional back button, a
 * scrolling body that stays usable with large system fonts, and a pinned
 * footer carrying the primary action and progress dots.
 */
export function IntroPage({
  pageIndex,
  onBack,
  footer,
  children,
}: IntroPageProps) {
  const insets = useSafeAreaInsets();
  const sidePadding = Math.max(24, insets.left, insets.right);

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        paddingBottom: Math.max(insets.bottom, 16),
      }}
    >
      <View className="h-12 flex-row items-center px-3">
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            hitSlop={8}
            className="w-11 h-11 rounded-full items-center justify-center bg-parchmentLight/80 border border-warmGold/30"
          >
            <Ionicons
              name="chevron-forward"
              size={22}
              color={palette.warmBrownLight}
            />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          width: "100%",
          maxWidth: CONTENT_MAX_WIDTH,
          alignSelf: "center",
          paddingHorizontal: sidePadding,
          paddingBottom: 16,
        }}
      >
        {children}
      </ScrollView>

      <View
        style={{
          width: "100%",
          maxWidth: CONTENT_MAX_WIDTH,
          alignSelf: "center",
          paddingHorizontal: sidePadding,
          paddingTop: 8,
        }}
      >
        {footer}
        <View
          className="flex-row justify-center items-center gap-2 mt-1"
          accessible
          accessibilityLabel={`الصفحة ${pageIndex + 1} من ${INTRO_PAGE_COUNT}`}
        >
          {Array.from({ length: INTRO_PAGE_COUNT }).map((_, index) => (
            <View
              key={index}
              className={
                index === pageIndex
                  ? "w-6 h-2 rounded-full bg-warmGold"
                  : "w-2 h-2 rounded-full bg-warmGold/35"
              }
            />
          ))}
        </View>
      </View>
    </View>
  );
}
