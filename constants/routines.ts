import {
  afterAdhan,
  atTime,
  beforeAdhan,
  morning,
  PRAYERS,
} from "@/constants/reminders";
import { Routine, RoutineGroup } from "@/types";

// Families of routines that are parts of one topic; shown together in the UI.
export const ROUTINE_GROUPS: RoutineGroup[] = [
  { id: "after_prayer", title: "أذكار ما بعد الصلاة" },
  { id: "rawatib", title: "السنن الرواتب" },
  { id: "sleep", title: "سنن النوم" },
];

// Array/member order is learning order, not a prescribed religious sequence.
// Each reminder's moment and offset is chosen for when its Sunnahs are practised.
export const ROUTINES: Routine[] = [
  {
    id: "after_prayer_core",
    groupId: "after_prayer",
    partTitle: "التسبيح والتهليل",
    title: "أذكار ما بعد الصلاة (١): التسبيح والتهليل",
    sunnahIds: ["1", "3", "4", "2"],
    notificationSchedule: {
      reminders: [
        afterAdhan("fajr", 10),
        afterAdhan("dhuhr", 10, {
          friday: { offsetMinutes: -10, title: "صلاة الجمعة" },
        }),
        afterAdhan("asr", 10),
        afterAdhan("maghrib", 5), // its prayer starts sooner after the adhan
        afterAdhan("ishaa", 10),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "الاستغفار، والتهليل، والتسبيح دبر كل صلاة",
  },
  {
    id: "after_prayer_recitation",
    groupId: "after_prayer",
    partTitle: "الآيات والدعاء",
    title: "أذكار ما بعد الصلاة (٢): الآيات والدعاء",
    sunnahIds: ["6", "5", "7"],
    notificationSchedule: {
      reminders: [
        afterAdhan("fajr", 10),
        afterAdhan("dhuhr", 10, {
          friday: { offsetMinutes: -10, title: "صلاة الجمعة" },
        }),
        afterAdhan("asr", 10),
        afterAdhan("maghrib", 5), // its prayer starts sooner after the adhan
        afterAdhan("ishaa", 10),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "قراءة آية الكرسي والمعوذات والدعاء دبر كل صلاة",
  },
  {
    id: "rawatib_day",
    groupId: "rawatib",
    partTitle: "الفجر والظهر",
    title: "السنن الرواتب (١): الفجر والظهر",
    sunnahIds: ["27", "28"],
    notificationSchedule: {
      reminders: [
        afterAdhan("fajr", 5, { title: "راتبة الفجر" }),
        afterAdhan("dhuhr", 5, {
          title: "راتبة الظهر",
          friday: {
            offsetMinutes: 60, // most people have finished Jumu'ah by then
            title: "راتبة الجمعة",
            text: "ركعتان بعد الجمعة في بيتك، أو أربع",
          },
        }),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "ركعتا الفجر وأربع ركعات قبل الظهر وركعتان بعدها",
  },
  {
    id: "rawatib_night",
    groupId: "rawatib",
    partTitle: "المغرب والعشاء",
    title: "السنن الرواتب (٢): المغرب والعشاء",
    sunnahIds: ["29", "46", "30"],
    notificationSchedule: {
      reminders: [
        afterAdhan("maghrib", 5, {
          title: "راتبة المغرب",
        }),
        afterAdhan("ishaa", 5, {
          title: "راتبة العشاء",
        }),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "ركعتان بعد المغرب وركعتان بعد العشاء وأداؤهما في البيت",
  },
  {
    id: "adhan",
    title: "سنن الأذان",
    sunnahIds: ["14", "15"],
    notificationSchedule: {
      reminders: PRAYERS.map((prayer) => beforeAdhan(prayer, 2)),
      endOfDayCheckIn: true,
    },
    reminderText: "الترديد خلف المؤذن والصلاة على النبي ﷺ والدعاء بعده",
  },
  {
    id: "wudu",
    title: "سنن الوضوء",
    sunnahIds: ["31", "32", "33", "34"],
    notificationSchedule: {
      reminders: PRAYERS.map((prayer) => beforeAdhan(prayer, 5)),
      endOfDayCheckIn: true,
    },
    reminderText: "التسمية، إسباغ الوضوء، الذكر بعده، وركعتا الطهور",
  },
  {
    id: "waking_up",
    title: "سنن الاستيقاظ من النوم",
    sunnahIds: ["39", "40", "49", "42"],
    notificationSchedule: {
      reminders: [
        afterAdhan("fajr", 5, { title: "عند استيقاظك من النوم" }),
        morning("عند استيقاظك من النوم"),
      ],
      endOfDayCheckIn: true,
    },
    reminderText:
      "مسح النوم عن الوجه، دعاء اليقظة، قراءة خواتيم آل عمران، وإسباغ الطهارة",
  },
  {
    id: "home_in_out",
    title: "سنن الخروج من المنزل ودخوله",
    sunnahIds: ["43", "44"],
    notificationSchedule: {
      reminders: [morning("سنن المنزل"), beforeAdhan("asr", 5, "سنن المنزل")],
      endOfDayCheckIn: true,
    },
    reminderText: "دعاء الخروج، وذكر الله عند الدخول",
  },
  {
    id: "eating",
    title: "سنن الطعام",
    sunnahIds: ["16", "17"],
    notificationSchedule: {
      reminders: [
        morning("سنن الطعام"),
        atTime(15, 30, "سنن الطعام"),
        afterAdhan("maghrib", 30, { title: "سنن الطعام" }),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "التسمية والأكل باليمين ومما يليك، وحمد الله بعد الفراغ",
  },
  {
    id: "toilet",
    title: "آداب الخلاء",
    sunnahIds: ["8", "9"],
    notificationSchedule: {
      reminders: [
        morning("آداب الخلاء"),
        beforeAdhan("dhuhr", 5, "آداب الخلاء"),
        atTime(15, 30, "آداب الخلاء"),
        afterAdhan("maghrib", 30, { title: "آداب الخلاء" }),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "دعاء الدخول ودعاء الخروج",
  },
  {
    id: "siwak",
    title: "سنن السواك",
    sunnahIds: ["41", "47", "48", "45"],
    notificationSchedule: {
      reminders: [
        morning("سنن السواك"),
        ...PRAYERS.map((prayer) => beforeAdhan(prayer, 5)),
      ],
      endOfDayCheckIn: true,
    },
    reminderText:
      "السواك عند الاستيقاظ، وعند الوضوء، وعند الصلاة، وعند دخول البيت",
  },
  {
    id: "qiyam_al_layl",
    title: "قيام الليل وصلاة الوتر",
    sunnahIds: ["36", "50", "37", "38"],
    notificationSchedule: {
      reminders: [
        afterAdhan("ishaa", 40, { title: "قيام الليل والوتر" }),
        atTime(22, 30, "قيام الليل والوتر"),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "اجعل آخر صلاتك وترًا، واستحضر القنوت والتسبيح",
  },
  {
    id: "sleep_prep",
    groupId: "sleep",
    partTitle: "الوضوء وآداب المضجع",
    title: "سنن النوم (١): الوضوء وآداب المضجع",
    sunnahIds: ["18", "10", "11", "24"],
    notificationSchedule: {
      reminders: [
        afterAdhan("ishaa", 40, { title: "قبل أن تنام" }),
        atTime(22, 30, "قبل أن تنام"),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "الوضوء، ونفض الفراش، والاضطجاع على الشق الأيمن",
  },
  {
    id: "sleep_recitation",
    groupId: "sleep",
    partTitle: "السور والآيات قبل النوم",
    title: "سنن النوم (٢): السور والآيات قبل النوم",
    sunnahIds: ["20", "21", "12", "19", "22"],
    notificationSchedule: {
      reminders: [
        afterAdhan("ishaa", 40, { title: "قبل أن تنام" }),
        atTime(22, 30, "قبل أن تنام"),
      ],
      endOfDayCheckIn: true,
    },
    reminderText:
      "آخر البقرة، والسجدة والملك، وآية الكرسي، والمعوذات، والكافرون",
  },
  {
    id: "sleep_dhikr",
    groupId: "sleep",
    partTitle: "التسبيح وأذكار المنام",
    title: "سنن النوم (٣): التسبيح وأذكار المنام",
    sunnahIds: ["13", "23", "25", "26"],
    notificationSchedule: {
      reminders: [
        afterAdhan("ishaa", 40, { title: "قبل أن تنام" }),
        atTime(22, 30, "قبل أن تنام"),
      ],
      endOfDayCheckIn: true,
    },
    reminderText: "التسبيح وأذكار الإيواء إلى الفراش وخاتمة أذكار النوم",
  },
];
