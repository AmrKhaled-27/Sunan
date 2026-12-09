const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const KEEP_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@raw/reminder" />
`;

/**
 * Prevents Android R8 resource shrinking (enableShrinkResourcesInReleaseBuilds)
 * from stripping res/raw/reminder.wav, which expo-notifications resolves dynamically
 * via Resources.getIdentifier().
 */
function withKeepReminderSound(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const rawDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "raw",
      );
      fs.mkdirSync(rawDir, { recursive: true });
      fs.writeFileSync(path.join(rawDir, "keep.xml"), KEEP_XML, "utf8");
      return modConfig;
    },
  ]);
}

module.exports = withKeepReminderSound;
