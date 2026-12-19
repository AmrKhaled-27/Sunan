export type TourTargetKey =
  "card" | "sources" | "streakDots" | "markDone" | "routineMenu" | "tabBar";

export interface OnboardingStep {
  id: string;
  targetKey?: TourTargetKey;
  title: string;
  body: string;
  padding?: number;
}

/**
 * The spotlight tour that follows the full-screen intro pages. Kept to the
 * three things a new user must find: their progress, the content, and the
 * daily action. The welcome and permissions live in the intro pages.
 */
export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "streakDots",
    targetKey: "streakDots",
    title: "كلّ يوم خطوة",
    body: "تُضيء نقطة مع كلّ يوم تُطبّق فيه سنن المجموعة. وبعد ٧ أيام متتالية تُضاف إلى إنجازاتك وتنتقل لمجموعة جديدة.",
    padding: 6,
  },
  {
    id: "card",
    targetKey: "card",
    title: "سنن واضحة، في مكان واحد",
    body: "هنا تجد شرح كلّ سنّة وفضلها بإيجاز. مرّر لأسفل لقراءة بقية سنن المجموعة.",
    padding: 8,
  },
  {
    id: "markDone",
    targetKey: "markDone",
    title: "فعلتها اليوم",
    body: "بعد تطبيق سنن المجموعة اليوم، سجّل يومك بضغطة واحدة لتُضيء نقطة جديدة في عدّادك.",
    padding: 6,
  },
];
