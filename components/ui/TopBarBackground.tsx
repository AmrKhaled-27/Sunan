import { palette } from "@/constants/theme";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef } from "react";
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Scroll distance over which the background fades in. */
const FADE_DISTANCE = 24;
/** Height of the soft edge below the system bar. */
const SOFT_EDGE = 14;

/** Tracks how far a page is scrolled, for its `TopBarBackground`. */
export function useTopBarScroll() {
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useRef((event: NativeSyntheticEvent<NativeScrollEvent>) =>
    scrollY.setValue(event.nativeEvent.contentOffset.y),
  ).current;
  return { scrollY, onScroll };
}

/**
 * Keeps the clock and battery readable over a scrolling page. It is invisible
 * until the page is scrolled. Render it after the scroll view.
 */
export function TopBarBackground({ scrollY }: { scrollY: Animated.Value }) {
  const insets = useSafeAreaInsets();
  if (!insets.top) return null;
  const height = insets.top + SOFT_EDGE;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bar,
        {
          height,
          opacity: scrollY.interpolate({
            inputRange: [0, FADE_DISTANCE],
            outputRange: [0, 1],
            extrapolate: "clamp",
          }),
        },
      ]}
    >
      <LinearGradient
        colors={[
          palette.parchment,
          palette.parchment,
          `${palette.parchment}00`,
        ]}
        locations={[0, insets.top / height, 1]}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", top: 0, left: 0, right: 0 },
});
