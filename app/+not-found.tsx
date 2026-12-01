import { ArabicText } from "@/components/ui/ArabicText";
import { PaperBackground } from "@/components/ui/PaperBackground";
import { palette } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { TouchableOpacity, View } from "react-native";

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <PaperBackground>
      <View className="flex-1 justify-center items-center px-6">
        <View className="w-full max-w-[340px] bg-parchmentLight border border-warmGold/20 rounded-3xl p-6 items-center shadow-sm">
          <View className="w-14 h-14 rounded-full bg-warmGold/15 items-center justify-center mb-4">
            <Ionicons
              name="compass-outline"
              size={28}
              color={palette.warmGold}
            />
          </View>
          <ArabicText
            align="center"
            className="font-tajawal-bold text-xl text-warmBrown mb-2"
          >
            الصفحة غير موجودة
          </ArabicText>
          <ArabicText
            align="center"
            className="font-tajawal text-sm text-warmBrownLight leading-6 mb-6"
          >
            الرابط الذي فتحته غير متوفر داخل التطبيق.
          </ArabicText>
          <TouchableOpacity
            onPress={() => router.replace("/(tabs)")}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="العودة للرئيسية"
            className="w-full bg-warmGold py-3.5 rounded-2xl items-center justify-center"
          >
            <ArabicText
              align="center"
              className="font-tajawal-bold text-white text-base"
            >
              العودة للرئيسية
            </ArabicText>
          </TouchableOpacity>
        </View>
      </View>
    </PaperBackground>
  );
}
