// Trägt in die Info.plist der iOS-App ein, was Gipfelform braucht (siehe ios-setup.mjs).
const str = (s) => `<string>${s}</string>`;
const arr = (...items) => `<array>\n${items.map((i) => `\t\t<string>${i}</string>`).join('\n')}\n\t</array>`;

export function patchInfoPlist(xml) {
  let plist = xml;
  /** Setzt einen Schlüssel (ersetzt einen vorhandenen) direkt vor dem schließenden </dict>. */
  const setKey = (key, valueXml) => {
    const re = new RegExp(`\\s*<key>${key}</key>\\s*(<string>[^<]*</string>|<array>[\\s\\S]*?</array>|<true/>|<false/>)`);
    plist = plist.replace(re, '');
    const end = plist.lastIndexOf('</dict>');
    plist = `${plist.slice(0, end)}\t<key>${key}</key>\n\t${valueXml}\n${plist.slice(end)}`;
  };
  setKey('CFBundleDisplayName', str('Gipfelform'));
  setKey('CFBundleDevelopmentRegion', str('de'));
  setKey(
    'NSLocationWhenInUseUsageDescription',
    str('Gipfelform zeichnet deine Skitage auf: Lifte, Abfahrten, Tempo und Höhenmeter. Die Daten bleiben auf deinem iPhone.'),
  );
  setKey(
    'NSLocationAlwaysAndWhenInUseUsageDescription',
    str('Damit die Ski-Aufzeichnung auch bei gesperrtem iPhone weiterläuft. Die Daten bleiben auf deinem iPhone.'),
  );
  setKey('UIBackgroundModes', arr('location'));
  setKey('NSCameraUsageDescription', str('Für Barcodes, Nährwert-Etiketten und Fotos deiner Mahlzeiten. Bilder bleiben auf dem iPhone.'));
  setKey('NSPhotoLibraryAddUsageDescription', str('Zum Sichern deiner Skitag-Bilder in der Fotomediathek.'));
  setKey('UISupportedInterfaceOrientations', arr('UIInterfaceOrientationPortrait'));
  setKey('ITSAppUsesNonExemptEncryption', '<false/>');
  return plist;
}
