import { IntroSetupPage } from "@/components/onboarding/IntroSetupPage";
import { IntroWelcomePage } from "@/components/onboarding/IntroWelcomePage";
import { PaperBackground } from "@/components/ui/PaperBackground";
import { palette } from "@/constants/theme";
import { useOnboarding } from "@/context/OnboardingContext";
import React, { useEffect } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

/**
 * Full-screen pages shown once, before the spotlight tour: a welcome page and
 * a page that explains and requests what reminders need. Rendered as a
 * sibling of the navigator so it also covers the tab bar.
 */
export function IntroFlow() {
  const { introPending, introStage, setIntroStage, completeIntro } =
    useOnboarding();

  useEffect(() => {
    if (introStage !== "setup") return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setIntroStage("welcome");
        return true;
      },
    );
    return () => subscription.remove();
  }, [introStage, setIntroStage]);

  // Cover the app until the stored flags are read, so a first-time user never
  // glimpses the home screen before the welcome page.
  if (introPending) return <View style={[styles.root, styles.cover]} />;
  if (!introStage) return null;

  return (
    <Animated.View
      style={styles.root}
      exiting={FadeOut.duration(220)}
      accessibilityViewIsModal
    >
      <PaperBackground>
        <Animated.View
          key={introStage}
          entering={FadeIn.duration(260)}
          style={styles.page}
        >
          {introStage === "welcome" ? (
            <IntroWelcomePage onStart={() => setIntroStage("setup")} />
          ) : (
            <IntroSetupPage
              onBack={() => setIntroStage("welcome")}
              onDone={completeIntro}
            />
          )}
        </Animated.View>
      </PaperBackground>
    </Animated.View>
  );
}

/**
 * Wraps the navigator so screen readers cannot reach the app behind the intro
 * pages. `accessibilityViewIsModal` on the overlay only covers iOS.
 */
export function HiddenDuringIntro({ children }: { children: React.ReactNode }) {
  const { introPending, introStage } = useOnboarding();
  const hidden = introPending || introStage !== null;
  return (
    <View
      style={styles.page}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9998,
    elevation: 9998,
  },
  cover: { backgroundColor: palette.parchment },
  page: { flex: 1 },
});
