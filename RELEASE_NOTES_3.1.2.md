# StreamHub v3.1.2 — Release Notes

## Neu & Verbessert
- **Smarte Suche mit Tippfehler-Erkennung & Autocomplete**: Live-Suchvorschläge (wie bei Google/YouTube) direkt beim Tippen inkl. Tastaturnavigation (`↑` / `↓` / `Enter` / `Esc`) und „Meintest du …?“-Korrektur bei Tippfehlern — sowohl in Electron (CORS-frei via IPC) als auch unter Android.
- **Ladebalken für YouTube-Videos**: Animierter Ladebalken über dem eingebetteten YouTube-Player, der erst ausgeblendet wird, sobald das Video tatsächlich spielbereit ist (`readyState >= 2`).
- **YouTube-Videos im Verlauf (Watch History)**: Abgespielte YouTube-Videos werden jetzt genau wie normale Mediathek-Videos inkl. Thumbnail, Kanal und Dauer in „Zuletzt angesehen“ gespeichert und lassen sich auch direkt nach einem App-Neustart wieder im YouTube-Player starten.
- **Kein kurzes „Keine Ergebnisse“ mehr vor YouTube-Treffern**: Bei Suchen ohne Mediathek-Treffer wird der Leerzustand erst angezeigt, wenn auch YouTube fertig geladen ist und 0 Treffer liefert. Außerdem kein `YouTube (0) Suche…`-Aufblitzen mehr.
- **Downloads nach App-Neustart fortsetzen**: Ordnerbasierte Electron-Downloads werden mit `folderPath` / `savePath` gespeichert und beim nächsten Start per HTTP `Range`-Resume (`206 Partial Content`) automatisch fortgesetzt. Ein Dialog-Mutex verhindert, dass mehrere Speichern-Dialoge gleichzeitig aufgehen und die App einfrieren.
- **Verbesserter Update-Checker & Android Push-Benachrichtigung**: Echter numerischer SemVer-Vergleich, Fallback auf `/releases?per_page=1`, automatischer stiller Check beim Start und native Android-Benachrichtigung (`showUpdateNotification`), die direkt zum neuesten Release/APK führt.
- **Vollständige Backups (`schemaVersion: 4`)**: Export & Import sichern jetzt zusätzlich zu allen Profilen und Verläufen auch Downloads, Browser-Verlauf, lokale Ordner, Sprache, Home-Tab, Kartengröße, Autoplay, Standard-Player, Hörfassungs-Filter und PiP-Einstellungen.
- **Vollständige Übersetzungen (`i18n`)**: Alle neuen Texte (Suche, Downloads, Kontextmenü, YouTube-Player, Zoom-Tooltips) in allen 5 Sprachen (`de`, `en`, `fr`, `es`, `it`).

## Fehlerbehebungen
- **YouTube-Hänger bei Mid-Roll-Stellen behoben**: Das harte Abbrechen von `/youtubei/v1/player/ad_break` und `/get_midroll_info` sowie das Entfernen von `adBreakHeartbeatParams` wurde behoben, sodass YouTube-Videos nicht mehr endlos auf dem Ladespinner hängen bleiben.
- **YouTube-Vollbildleiste repariert**: Die rote Fortschrittsleiste unten spannt im Vollbild wieder sauber über die volle Breite.
- **YouTube-Zoom & Panning**: Direkter Zoom (`Ctrl/Alt + Mausrad` bis **8.0×**, Panning per Mausziehen, Header-Buttons `-`/`+`/Reset) nur auf das Video-Bild — die YouTube-Kontrollleiste bleibt immer an ihrem Platz.
- **Player-Zoom-Aufräumung**: Doppelte Navigationsleisten und der Vollbild-Hänger wurden entfernt; `3.0×`-Limit auf **`8.0×`** erhöht; `Escape` beendet Vollbild und Zoom sofort.
- **YouTube-Wiedergabe aus Verlauf direkt nach App-Start**: `initExplorePage()` wird vor `_playYoutubeDirect()` aufgerufen, sodass keine fälschliche „kein direkter Video-Stream verfügbar“-Meldung mehr erscheint.

## Pakete
- `streamhub-3.1.2.apk` (Android, signiertes Release)
- `streamhub_3.1.2_amd64.deb` (Debian / Ubuntu / Linux Mint)
- `StreamHub-3.1.2.AppImage` (Linux portabel)
- `StreamHub-3.1.2.flatpak` (Flatpak)
