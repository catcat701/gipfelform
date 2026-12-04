// Erzeugt bzw. aktualisiert das Xcode-Projekt der iOS-App (Capacitor) und trägt
// ein, was iOS für Gipfelform braucht: Standort im Hintergrund (Ski-Aufzeichnung
// bei gesperrtem iPhone), Kamera (Barcode, Etikett, Foto), Hochformat, App-Icon.
// Läuft auf einem Mac (lokal oder im GitHub-Workflow „iOS-App“), braucht Node 24.
// Aufruf: npm run build:native && npm run ios:setup
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { patchInfoPlist } from './ios-plist.mjs';

const run = (...args) => execFileSync('npx', ['cap', ...args], { stdio: 'inherit' });

if (!existsSync('dist-native/index.html')) {
  console.error('Zuerst bauen: npm run build:native');
  process.exit(1);
}
if (!existsSync('ios/App')) run('add', 'ios');
run('sync', 'ios');

const plistPath = 'ios/App/App/Info.plist';
writeFileSync(plistPath, patchInfoPlist(readFileSync(plistPath, 'utf8')));

copyFileSync('resources/icon-1024.png', 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
console.log('iOS-Projekt bereit: ios/App (Info.plist und App-Icon aktualisiert)');
