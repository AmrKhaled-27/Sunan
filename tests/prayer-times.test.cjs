const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const { createLoader } = require("./load-ts.cjs");

// adhan is published as an ES module package, so its CommonJS build cannot be
// require()d from Node; evaluate its UMD bundle instead.
const adhan = (() => {
  const mod = { exports: {} };
  new Function(
    "module",
    "exports",
    fs.readFileSync(
      path.resolve(__dirname, "../node_modules/adhan/lib/bundles/adhan.umd.js"),
      "utf8",
    ),
  )(mod, mod.exports);
  return mod.exports;
})();

function loadService({ permission = "denied", stored = {} } = {}) {
  return createLoader({
    adhan,
    "expo-location": {
      getForegroundPermissionsAsync: async () => ({ status: permission }),
      requestForegroundPermissionsAsync: async () => {
        throw Error("unexpected permission prompt");
      },
      getCurrentPositionAsync: async () => {
        throw Error("unexpected position request");
      },
      Accuracy: { Lowest: 1 },
    },
    "@react-native-async-storage/async-storage": {
      getItem: async (key) => stored[key] ?? null,
      setItem: async () => {},
    },
  })("@/services/prayerTimes");
}

const { TIMEZONE_COORDINATES, TIMEZONE_ALIASES } = createLoader()(
  "@/constants/timezoneCoordinates",
);

const minutes = (t) => t.hour * 60 + t.minute;

test("time zone estimate gives prayer times for the zone's main city", () => {
  const { getFallbackTimes, calculatePrayerTimes } = loadService();
  const estimated = getFallbackTimes("Africa/Cairo");
  const cairo = calculatePrayerTimes(30.04, 31.24, new Date());

  assert.equal(estimated.source, "timezone");
  assert.equal(estimated.latitude, 30.04);
  assert.equal(estimated.longitude, 31.24);
  for (const slot of ["fajr", "dhuhr", "asr", "maghrib", "ishaa"]) {
    assert.deepEqual(estimated[slot], cairo[slot]);
  }
  assert.ok(minutes(estimated.fajr) < minutes(estimated.dhuhr));
  assert.ok(minutes(estimated.dhuhr) < minutes(estimated.asr));
  assert.ok(minutes(estimated.asr) < minutes(estimated.maghrib));
  assert.ok(minutes(estimated.maghrib) < minutes(estimated.ishaa));
});

test("legacy zone IDs resolve through aliases", () => {
  const { estimateCoordinatesFromTimeZone } = loadService();
  assert.deepEqual(estimateCoordinatesFromTimeZone("Asia/Calcutta"), {
    latitude: 22.57,
    longitude: 88.36,
  });
});

test("unknown or missing time zone falls back to fixed clock times", () => {
  const { getFallbackTimes } = loadService();
  for (const zone of ["Etc/UTC", "Not/AZone", null]) {
    const result = getFallbackTimes(zone);
    assert.equal(result.source, "fallback");
    assert.equal(result.latitude, undefined);
    assert.deepEqual(result.fajr, { hour: 5, minute: 0 });
  }
});

test("denied location permission uses the time zone estimate", async () => {
  const { getPrayerTimes, getFallbackTimes } = loadService({
    permission: "denied",
  });
  const result = await getPrayerTimes();
  assert.equal(result.source, getFallbackTimes().source);
});

test("cached coordinates still win over the time zone estimate", async () => {
  const { getPrayerTimes } = loadService({
    stored: {
      "@sonan_user_coords": JSON.stringify({
        latitude: 21.42,
        longitude: 39.83,
      }),
    },
  });
  const result = await getPrayerTimes(false, { cachedOnly: true });
  assert.equal(result.source, "calc");
  assert.equal(result.latitude, 21.42);
});

test("every zone is a real IANA zone whose longitude matches its UTC offset", () => {
  const now = new Date();
  for (const [zone, [latitude, longitude]] of Object.entries(
    TIMEZONE_COORDINATES,
  )) {
    assert.ok(Math.abs(latitude) <= 66, `${zone} latitude`);
    assert.ok(Math.abs(longitude) <= 180, `${zone} longitude`);

    // Throws RangeError for an invalid zone name.
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      timeZoneName: "longOffset",
    }).formatToParts(now);
    const label = parts.find((p) => p.type === "timeZoneName").value;
    const match = /GMT(?:([+-])(\d{2}):(\d{2}))?/.exec(label);
    const offsetHours = match[1]
      ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) + Number(match[3]) / 60)
      : 0;

    // Solar time (longitude / 15) should sit within a few hours of clock time.
    assert.ok(
      Math.abs(longitude / 15 - offsetHours) <= 2.5,
      `${zone}: longitude ${longitude} vs UTC offset ${offsetHours}`,
    );
  }
});

test("every alias points at a zone in the table", () => {
  for (const [alias, target] of Object.entries(TIMEZONE_ALIASES)) {
    assert.ok(TIMEZONE_COORDINATES[target], `${alias} -> ${target}`);
  }
});
