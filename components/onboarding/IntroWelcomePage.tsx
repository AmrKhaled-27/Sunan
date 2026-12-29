import { IntroPage } from "@/components/onboarding/IntroPage";
import { ArabicText } from "@/components/ui/ArabicText";
import { Button } from "@/components/ui/Button";
import { palette } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const HIGHLIGHTS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "leaf-outline",
    title: "سنن قليلة في كلّ مرة",
    body: "مجموعة صغيرة واضحة، مع شرحها وفضلها ودليلها.",
  },
  {
    icon: "calendar-outline",
    title: "سبعة أيام متتالية",
    body: "تُداوم عليها أسبوعاً حتى تثبت في يومك، ثم تنتقل لغيرها.",
  },
  {
    icon: "notifications-outline",
    title: "تذكير في وقته",
    body: "نُذكّرك مع أوقات الصلاة وفي مواضع يومك حتى لا تفوتك السنّة.",
  },
];

export function IntroWelcomePage({ onStart }: { onStart: () => void }) {
  return (
    <IntroPage
      pageIndex={0}
      footer={
        <Button
          title="ابدأ"
          onPress={onStart}
          color={palette.oliveGreen}
          colorEnd={palette.oliveGreenDark}
          textStyle={{ fontSize: 20 }}
          accessibilityHint="الانتقال إلى إعداد التذكيرات"
        />
      }
    >
      <View className="flex-1 justify-center py-2">
        <View className="items-center">
          <View style={styles.iconFrame}>
            <Image
              source={require("@/assets/images/app-icon.png")}
              style={styles.icon}
              contentFit="cover"
              accessible={false}
            />
          </View>

          <ArabicText
            align="center"
            accessibilityRole="header"
            className="font-amiri-bold text-warmBrown mt-4"
            style={styles.title}
          >
            سنن
          </ArabicText>
          <ArabicText
            align="center"
            className="font-amiri text-warmBrownLight text-xl leading-9"
          >
            نُحيي السنّة حتى تصير عادة
          </ArabicText>
        </View>

        <View className="flex-row items-center justify-center gap-3 my-6">
          <View className="h-[1px] w-14 bg-warmGold/45" />
          <View style={styles.diamond} />
          <View className="h-[1px] w-14 bg-warmGold/45" />
        </View>

        <View className="gap-5">
          {HIGHLIGHTS.map((item) => (
            <View key={item.title} className="flex-row items-center gap-4">
              <View className="w-12 h-12 rounded-full bg-warmGold/15 border border-warmGold/35 items-center justify-center">
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={palette.oliveGreenDark}
                />
              </View>
              <View className="flex-1">
                <ArabicText className="font-tajawal-bold text-warmBrown text-[17px] leading-7">
                  {item.title}
                </ArabicText>
                <ArabicText className="font-tajawal text-warmBrownLight text-[15px] leading-6">
                  {item.body}
                </ArabicText>
              </View>
            </View>
          ))}
        </View>
      </View>
    </IntroPage>
  );
}

const styles = StyleSheet.create({
  iconFrame: {
    width: 104,
    height: 104,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: palette.parchmentLight,
    borderWidth: 1.5,
    borderColor: palette.warmGoldLight,
  },
  icon: { width: "100%", height: "100%" },
  // Amiri's tall diacritics are clipped unless the line box is generous.
  title: { fontSize: 46, lineHeight: 78 },
  diamond: {
    width: 8,
    height: 8,
    backgroundColor: palette.warmGold,
    transform: [{ rotate: "45deg" }],
  },
});
