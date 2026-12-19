import { IntroPage } from "@/components/onboarding/IntroPage";
import { ArabicText } from "@/components/ui/ArabicText";
import { Button } from "@/components/ui/Button";
import { palette } from "@/constants/theme";
import { useSunnah } from "@/hooks/useSunnah";
import { isBatteryUnrestricted } from "@/services/battery";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  View,
} from "react-native";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface SetupRowProps {
  icon: IconName;
  title: string;
  description: string;
  /** Small tag beside the title, e.g. to mark a row as optional. */
  badge?: string;
  actionLabel: string;
  done: boolean;
  busy?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}

/** One thing the app needs: why it is needed, and a large target to grant it. */
function SetupRow({
  icon,
  title,
  description,
  badge,
  actionLabel,
  done,
  busy = false,
  onPress,
  children,
}: SetupRowProps) {
  const disabled = busy || done;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      accessibilityHint={done ? undefined : actionLabel}
      accessibilityState={{ disabled, checked: done }}
      className={`rounded-2xl border px-4 py-4 mb-3.5 ${
        done
          ? "bg-sageGreen/10 border-sageGreen/60"
          : "bg-parchmentLight border-warmGold/30"
      }`}
    >
      <View className="flex-row items-center gap-3.5">
        <View
          className={`w-12 h-12 rounded-full items-center justify-center border ${
            done
              ? "bg-sageGreen/20 border-sageGreen/50"
              : "bg-warmGold/15 border-warmGold/35"
          }`}
        >
          <Ionicons name={icon} size={22} color={palette.oliveGreenDark} />
        </View>

        <View className="flex-1">
          <View className="flex-row items-center flex-wrap gap-2">
            <ArabicText className="font-tajawal-bold text-warmBrown text-[17px] leading-7">
              {title}
            </ArabicText>
            {badge && (
              <View className="bg-warmGold/15 border border-warmGold/30 rounded-full px-2 py-0.5">
                <ArabicText className="font-tajawal text-warmBrownLight text-xs">
                  {badge}
                </ArabicText>
              </View>
            )}
          </View>
          <ArabicText className="font-tajawal text-warmBrownLight text-[15px] leading-6">
            {description}
          </ArabicText>
        </View>

        {done ? (
          <View className="w-10 h-10 rounded-full bg-sageGreen items-center justify-center">
            <Ionicons name="checkmark" size={22} color={palette.white} />
          </View>
        ) : busy ? (
          <View className="w-10 h-10 items-center justify-center">
            <ActivityIndicator color={palette.oliveGreenDark} />
          </View>
        ) : (
          <View className="bg-oliveGreenDark min-h-[44px] px-4 rounded-xl items-center justify-center">
            <ArabicText
              align="center"
              className="font-tajawal-bold text-white text-[15px]"
            >
              {actionLabel}
            </ArabicText>
          </View>
        )}
      </View>
      {children}
    </Pressable>
  );
}

interface IntroSetupPageProps {
  onBack: () => void;
  onDone: () => void;
}

export function IntroSetupPage({ onBack, onDone }: IntroSetupPageProps) {
  const { updateSettings, refreshPrayerTimes, prayerTimes } = useSunnah();

  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [locationGranted, setLocationGranted] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [batteryUnrestricted, setBatteryUnrestricted] = useState(false);
  // Set once the user has been to the settings page, so the card can say the
  // setting is still restricted instead of repeating the first instruction.
  const [batteryTried, setBatteryTried] = useState(false);
  const awaitingBatteryReturn = useRef(false);
  const notificationsGrantedRef = useRef(false);

  /** Records a newly granted notification permission and schedules reminders. */
  const markNotificationsGranted = useCallback(() => {
    setNotificationsGranted(true);
    if (notificationsGrantedRef.current) return;
    notificationsGrantedRef.current = true;
    // A fresh settings object re-runs the scheduler in SunnahContext.
    updateSettings({ notificationsEnabled: true });
  }, [updateSettings]);

  const refreshStatuses = useCallback(async () => {
    try {
      const perm = await Notifications.getPermissionsAsync();
      if (perm.status === "granted") markNotificationsGranted();
      else setNotificationsGranted(false);
    } catch (error) {
      console.warn("Could not read notification permission", error);
    }
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      setLocationGranted(perm.status === "granted");
    } catch (error) {
      console.warn("Could not read location permission", error);
    }
    try {
      setBatteryUnrestricted(await isBatteryUnrestricted());
    } catch (error) {
      console.warn("Could not read battery optimization state", error);
    }
  }, [markNotificationsGranted]);

  useEffect(() => {
    void refreshStatuses();
    const subscription = AppState.addEventListener("change", (status) => {
      if (status !== "active") return;
      const returnedFromBattery = awaitingBatteryReturn.current;
      awaitingBatteryReturn.current = false;
      // The setting is read first, so a user who did change it never sees
      // the "still restricted" note flash before the tick.
      void refreshStatuses().then(() => {
        if (returnedFromBattery) setBatteryTried(true);
      });
    });
    return () => subscription.remove();
  }, [refreshStatuses]);

  const openAppSettings = async () => {
    try {
      await Linking.openSettings();
    } catch (error) {
      console.warn("Could not open settings", error);
    }
  };

  const handleNotifications = async () => {
    try {
      const perm = await Notifications.getPermissionsAsync();
      if (perm.status === "granted") {
        markNotificationsGranted();
        return;
      }
      if (perm.canAskAgain) {
        const request = await Notifications.requestPermissionsAsync();
        if (request.status === "granted") markNotificationsGranted();
        return;
      }
      // Previously refused for good: only the system settings can change it.
      await openAppSettings();
    } catch (error) {
      console.warn("Could not request notification permission", error);
    }
  };

  const handleBattery = async () => {
    try {
      awaitingBatteryReturn.current = true;
      await Linking.openSettings();
    } catch (error) {
      awaitingBatteryReturn.current = false;
      console.warn("Could not open settings", error);
    }
  };

  const handleLocation = async () => {
    try {
      setLocationBusy(true);
      let perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        if (!perm.canAskAgain) {
          await openAppSettings();
          return;
        }
        perm = await Location.requestForegroundPermissionsAsync();
      }
      if (perm.status === "granted") {
        setLocationGranted(true);
        await refreshPrayerTimes();
      }
    } catch (error) {
      console.warn("Could not request location permission", error);
    } finally {
      setLocationBusy(false);
    }
  };

  // Permission alone is not enough: the position fix can still fail.
  const located =
    locationGranted &&
    (prayerTimes?.source === "calc" || prayerTimes?.source === "cache");

  return (
    <IntroPage
      pageIndex={1}
      onBack={onBack}
      footer={
        <>
          <ArabicText
            align="center"
            className={`font-tajawal text-sm leading-6 mb-3 ${
              notificationsGranted ? "text-warmBrownMuted" : "text-amber-800"
            }`}
          >
            {notificationsGranted
              ? "يمكنك تعديل ذلك في أي وقت من «الإعدادات»."
              : "بدون الإشعارات لن تصلك التذكيرات. يمكنك تفعيلها لاحقاً من «الإعدادات»."}
          </ArabicText>
          <Button
            title="متابعة"
            onPress={onDone}
            color={palette.oliveGreen}
            colorEnd={palette.oliveGreenDark}
            textStyle={{ fontSize: 20 }}
            accessibilityHint="فتح التطبيق"
          />
        </>
      }
    >
      <View className="pt-1 pb-5">
        <ArabicText
          accessibilityRole="header"
          className="font-amiri-bold text-warmBrown text-3xl leading-[52px]"
        >
          لتصلك التذكيرات
        </ArabicText>
        <ArabicText className="font-tajawal text-warmBrownLight text-base leading-7 mt-1">
          يعمل «سنن» بتذكيرك بالسنّة في وقتها. خطوات قليلة تضمن وصول التذكير
          إليك:
        </ArabicText>
      </View>

      <SetupRow
        icon="notifications-outline"
        title="الإشعارات"
        description="ليصلك تذكير السنّة عند وقتها."
        actionLabel="السماح"
        done={notificationsGranted}
        onPress={handleNotifications}
      />

      {Platform.OS === "android" && (
        <SetupRow
          icon="battery-half-outline"
          title="التذكير في وقته"
          description="بعض الهواتف تؤخّر الإشعارات لتوفير البطارية."
          actionLabel="فتح"
          done={batteryUnrestricted}
          onPress={handleBattery}
        >
          {!batteryUnrestricted && (
            <View
              className={`mt-3 border rounded-xl px-3.5 py-2.5 ${
                batteryTried
                  ? "bg-amber-500/10 border-amber-500/30"
                  : "bg-warmGold/10 border-warmGold/25"
              }`}
            >
              <ArabicText className="font-tajawal text-warmBrown text-sm leading-6">
                {batteryTried
                  ? "ما زال استخدام البطارية مقيّداً. اضغط «فتح» وابحث عن إعداد البطارية للتطبيق، ثم اختر «غير مقيّد»."
                  : "بعد الضغط على «فتح»: ادخل إعداد البطارية للتطبيق واختر «غير مقيّد». قد يختلف اسم الإعداد من هاتف لآخر."}
              </ArabicText>
            </View>
          )}
        </SetupRow>
      )}

      <SetupRow
        icon="location-outline"
        title="موقعك"
        badge="اختياري"
        description={
          located
            ? "أوقات الصلاة مضبوطة على مدينتك."
            : locationGranted
              ? "تعذّر تحديد موقعك الآن، فالأوقات تقريبية حسب منطقتك. يمكنك إعادة المحاولة."
              : "أوقات الصلاة الآن تقريبية حسب منطقتك. فعّل الموقع لضبطها على مدينتك؛ تُحسب على هاتفك ولا نجمع بياناتك."
        }
        actionLabel={locationGranted ? "إعادة" : "تفعيل"}
        done={located}
        busy={locationBusy}
        onPress={handleLocation}
      />
    </IntroPage>
  );
}
