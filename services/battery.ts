import * as Battery from "expo-battery";
import { Platform } from "react-native";

/**
 * Whether Android lets the app run without battery restrictions (the
 * "Unrestricted" app battery setting). When it does, reminders are delivered
 * as exact alarms; otherwise Android may delay them by up to an hour.
 * Always true off Android, where the setting does not exist.
 */
export async function isBatteryUnrestricted(): Promise<boolean> {
  if (Platform.OS !== "android") return true;
  return !(await Battery.isBatteryOptimizationEnabledAsync());
}
