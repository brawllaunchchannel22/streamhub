# StreamHub v3.1.3 — Release Notes

## Neu & Verbessert
- **Echte Android-Downloads (Streaming direkt nach `Downloads/`)**: Die alte WebView-Blob-Logik wurde durch einen nativen Android-Streaming-Downloader (`HttpURLConnection` mit 64-KB-Puffer + `MediaStore.Downloads` ab Android 10) ersetzt. Filme jeder Größe werden jetzt zuverlässig ohne RAM-Limit im öffentlichen Downloads-Ordner gespeichert — inklusive Live-Fortschritt, Geschwindigkeit, System-Benachrichtigung, Abbrechen und direktem Öffnen.
- **F-Droid-konformer Opt-in Update-Check**: Die automatische GitHub-API-Abfrage beim App-Start ist ab sofort **standardmäßig deaktiviert** und kann optional in den Einstellungen aktiviert werden — inklusive klarem Hinweis, dass direkte GitHub-APKs F-Droids Prüfungen und Updates umgehen.
- **YouTube-Videos wie normale StreamHub-Videos**: YouTube-Treffer in der Suche und im YouTube-Tab nutzen jetzt reguläre Videokarten (Merkliste, Später ansehen, Kontextmenü, Playlists, Verlauf & Download). Im YouTube-Player gibt es unterhalb des Videos eine übersichtliche Material-3-Actionbar (`Merkliste`, `Später`, `Download`, `Zoom`, `Extern`).
- **YouTube in StreamHub Wrapped**: StreamHub Wrapped berücksichtigt jetzt auch angesehene YouTube-Videos inklusive korrekter Laufzeit-Erkennung (`MM:SS` / `HH:MM:SS` und Sekunden), eigener Aufschlüsselung und Markierung in den Top-Videos.
- **Material-3-Expressive-Feinschliff für Android**: Kompaktes 2-Spalten-Raster für YouTube-Suchergebnisse (Standard: erste 6 Karten + „Alle N anzeigen“-Button), breitere Hamburger-Sidebar ohne abgeschnittene Labels, sauberer Filter-Drawer, kompakter Mobile-Footer (im Player-Fokusmodus ausgeblendet) und größere Touch-Ziele.
- **Offline Auto-Retry (10 s)**: Bei Verbindungsfehlern läuft automatisch ein 10-Sekunden-Countdown mit sofortiger Reaktion, sobald wieder Internet verfügbar ist.
- **R8 Code- & Resource-Shrinking aktiviert**: Release-APK ist jetzt spürbar schlanker und optimiert (`minifyEnabled true`, `shrinkResources true`) mit vollständigen ProGuard-Regeln für Capacitor & `JavascriptInterface`.
- **Saubere Modul-Architektur**: Große JS-Dateien wurden in 21 klar getrennte, kommentierte Module aufgeteilt (`live-tv.js`, `local-videos.js`, `settings.js`, `downloads.js`, `explore.js`, `epg.js`, `player-controls.js`).
- **Fastlane-Metadaten & vollständige Übersetzungen**: Aktualisierte deutsche und englische Beschreibungen, 512×512 Fastlane-Icons und vollständige `i18n`-Strings für alle 5 Sprachen (`de`, `en`, `fr`, `es`, `it`).

## Fehlerbehebungen
- **YouTube-Zurück-Navigation repariert**: „Zurück“ im YouTube-Player oder bei reinen YouTube-Suchergebnissen springt nicht mehr fälschlich auf die Startseite, sondern zurück zu den Suchergebnissen bzw. der aktiven Playlist.
- **„Lade Inhalte…“ im Live-Tab & über geladenen Videos behoben**: Der Lade-Spinner bleibt weder im Live-Tab noch über bereits gerenderten Mediathek-/YouTube-Ergebnissen stehen.
- **Kein ungewolltes Default auf „Dokumentation“**: Bei leeren oder fehlgeschlagenen Empfehlungen wird die Suchleiste nicht mehr automatisch auf „Dokumentation“ gesetzt.
- **EPG-Abruf auf Android gehärtet**: Neue `fetchUrlWithHeader`-Bridge überträgt den ZDF-Bearer-Token beim nativen Fallback; zusätzlich werden `3sat`, `arte`, `phoenix` und `KI.KA` abgefragt.
- **Startseite setzt Suche sauber zurück**: Klick auf Startseite, Logo oder im Hamburger-Menü leert die Suchleiste, löst den Fokus und schließt das Dropdown.
- **YouTube-Thumbnails & HTML-Escaping**: Eager Loading + `referrerpolicy="no-referrer"` + Logo-Ausblendung nach Laden; sicheres HTML-Escaping in Such-, Fehler-, Abo- und Download-Texten.

## Pakete
- `streamhub-3.1.3.apk` (Android, signiertes R8-Release)
- `streamhub_3.1.3_amd64.deb` (Debian / Ubuntu / Linux Mint)
- `StreamHub-3.1.3.AppImage` (Linux portabel)
- `StreamHub-3.1.3.flatpak` (Flatpak)
