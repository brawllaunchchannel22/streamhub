# StreamHub v3.1.4 — Release Notes

## Sicherheit & F-Droid Code Quality
- **Cleartext-Traffic deaktiviert**: `android:usesCleartextTraffic="false"` in `AndroidManifest.xml` sowie `cleartext: false` und `allowMixedContent: false` in `capacitor.config.ts`.
- **Fastlane-Metadaten**:
  - Neue Handy-Screenshots für `de-DE` und `en-US` unter `fastlane/metadata/android/*/images/phoneScreenshots/` hinzugefügt.
  - Changelogs (`13.txt` & `14.txt`) auf unter 500 Zeichen gekürzt.

## Übersetzungen & Feinschliff
- Das **Wrapped-Banner-Badge** (`NEU · 2026`) wird nun in allen 5 Sprachen übersetzt (`DE`, `EN`, `FR`, `ES`, `IT`).
- **Live-TV-Tageslabels** (`getBerlinDayLabel`) richten sich nun nach der aktiven App-Sprache statt festem `de-DE`.

## Pakete
- `streamhub-3.1.4.apk` (Android, signiertes R8-Release)
- `streamhub_3.1.4_amd64.deb` (Debian / Ubuntu / Linux Mint)
- `StreamHub-3.1.4.AppImage` (Linux portabel)
- `StreamHub-3.1.4.flatpak` (Flatpak)
