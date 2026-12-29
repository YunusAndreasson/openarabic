// Canonical copy: ~/Work/assistant/templates/with-android-backup-rules.js (byte-identical in every app).
//
// Keep files that can be downloaded again out of Android's backups. A cloud backup over 25 MB is
// not made at all, so one voice model on the phone cost the user the backup of everything else.
//
// ["./plugins/with-android-backup-rules.js", { "never": [...], "notInCloud": [...] }]
//   never       in no backup: not in the cloud, not when moving to a new phone
//   notInCloud  still copied when moving to a new phone
// Each entry is { "domain", "path" }: "file" is Context.getFilesDir() (expo-file-system's
// Paths.document), "external" is Context.getExternalFilesDir().
//
// Not beside expo-secure-store's own plugin, which writes the same two manifest attributes.
const fs = require('node:fs');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const excludes = (entries, indent) =>
  entries
    .map(entry => `${indent}<exclude domain="${entry.domain}" path="${entry.path}" />`)
    .join('\n');

function backupRules({ never = [], notInCloud = [] }) {
  const cloud = [...never, ...notInCloud];
  return {
    // Android 12 and later. A section left out would mean that everything in it is copied.
    data_extraction_rules: `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
${excludes(cloud, '        ')}
    </cloud-backup>
    <device-transfer>
${excludes(never, '        ')}
    </device-transfer>
</data-extraction-rules>
`,
    // Android 11 and earlier: one list for both.
    full_backup_content: `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
${excludes(cloud, '    ')}
</full-backup-content>
`,
  };
}

module.exports = function withAndroidBackupRules(config, options) {
  config = withAndroidManifest(config, android => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(android.modResults);
    application.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    application.$['android:fullBackupContent'] = '@xml/full_backup_content';
    return android;
  });
  return withDangerousMod(config, [
    'android',
    android => {
      const directory = path.join(android.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(directory, { recursive: true });
      for (const [name, xml] of Object.entries(backupRules(options))) {
        fs.writeFileSync(path.join(directory, `${name}.xml`), xml);
      }
      return android;
    },
  ]);
};
