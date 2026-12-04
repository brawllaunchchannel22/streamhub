<div align="center">

# 📺 StreamHub

**Moderne Open-Source Mediathek- & Live-TV-Plattform für deutsche & internationale öffentlich-rechtliche Sender**

[![Version](https://img.shields.io/badge/Version-3.0.9-6366f1?style=for-the-badge)](https://github.com/brawllaunchchannel22/streamhub/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](LICENSE)
[![Linux](https://img.shields.io/badge/Linux-deb%20%7C%20AppImage-f97316?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/brawllaunchchannel22/streamhub/releases)
[![Android](https://img.shields.io/badge/Android-APK%20%7C%20F--Droid-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/brawllaunchchannel22/streamhub/releases)
[![Web](https://img.shields.io/badge/Web%20%2F%20iPadOS-PWA%20Ready-06b6d4?style=for-the-badge&logo=safari&logoColor=white)](#)

</div>

---

## ✨ Highlights & Features

- 🔴 **Live TV & EPG (Deutschland + International):** Alle wichtigen Sender der **ARD- & ZDF-Familie**, **ARTE**, **3sat**, **KiKA**, **DW** sowie verifizierte internationale Public- & Free-TV-Streams (**WELT**, **n-tv**, **Deluxe Music**, **SRF info**, **RTS 1**, **France 24**, **TV5MONDE**, **BFM TV**, **Rai 1 / Rai News 24**, **ABC News**, **Bloomberg**, **NHK World-Japan**) inklusive Live-EPG & Tagesprogramm.
- 🎁 **StreamHub Wrapped:** Interaktiver **Spotify-Wrapped-Style Jahresrückblick** mit animierten Story-Folien, **118-BPM Web-Audio-Synth-Soundtrack**, persönlicher Streamer-Persönlichkeit, Sehzeit-Statistiken und **High-Res PNG Poster-Export** (`1080×1350`).
- 🔍 **Video-Player Zoom & Gesten:** **Pinch-to-Zoom** (1.0× – 3.0×) & Pan per Touch, **Ausfüllen (Crop)**-Modus, Preset-Tasten (`1.25×` / `1.5×` / `2.0×`), Hold-for-2×-Speed sowie optimiertes **iPad/Safari Preload & Buffering**.
- 🌍 **Mehrsprachig (i18n):** Komplette Oberfläche in **Deutsch, English, Français, Español & Italiano** — direkt umschaltbar im Menü oder in den Einstellungen.
- 🎬 **Serien-Gruppierung & TMDB:** Automatische Staffel-/Episoden-Erkennung plus optionale TMDB-Poster & Beschreibungen.
- 👤 **Profile, Kinder-Modus & Backup:** Getrennte Profile (inkl. Kinder-Filter), Merkliste, Verlauf mit Mehrfachauswahl, Playlists, Abos & JSON-Backup.
- 📁 **Lokale Videos & Downloads:** Verwaltung eigener Video-Ordner (interner HLS/MP4-Player oder extern via VLC) sowie integrierter Download-Manager.
- 🎨 **9 Farbthemes:** Dark, AMOLED, Cyberpunk, Emerald, Sunset, Ocean, Purple, Light & Android Material You.

---

## 📦 Installation

### 🐧 Linux (Debian / Ubuntu / Mint / AppImage)
- **PPA (Ubuntu / Mint):**
  ```bash
  sudo add-apt-repository ppa:brawllaunchchannel/streamhub
  sudo apt update && sudo apt install streamhub
  ```
- **`.deb`-Paket:**
  ```bash
  sudo dpkg -i dist/streamhub_3.0.9_amd64.deb
  sudo apt-get install -f
  ```
- **`.AppImage`:** `dist/StreamHub-3.0.9.AppImage` ausführbar machen und direkt starten.

### 📱 Android
- Signierte Release-APK (`dist/streamhub-3.0.9.apk`) über die [GitHub Releases](https://github.com/brawllaunchchannel22/streamhub/releases) oder per ADB installieren:
  ```bash
  adb install -r dist/streamhub-3.0.9.apk
  ```
- F-Droid-Metadaten & Changelogs liegen unter [`fastlane/metadata/android/`](fastlane/metadata/android/).

---

## 🛠️ Entwicklung & Builds

Voraussetzungen: **Node.js (v18+)**, **npm**, optional **Python 3** & **Android SDK / Java 21** für Android-Builds.

```bash
# Repository klonen
git clone git@github.com:brawllaunchchannel22/streamhub.git
cd streamhub

# Abhängigkeiten installieren & App starten
npm install
npm start

# Unit-Tests & Syntaxchecks ausführen
npm test

# Linux .deb & .AppImage bauen
npm run build

# Web-Assets nach www/ & Android Capacitor synchronisieren
python3 sync.py
```

---

## ⚖️ Rechtlicher Hinweis

StreamHub greift ausschließlich auf öffentlich zugängliche Streams und die öffentliche API von **MediathekViewWeb** zurück. Diese App ist ein inoffizieller Open-Source-Client (MIT-Lizenz) und steht in keiner Verbindung zu den öffentlich-rechtlichen Rundfunkanstalten. Alle Rechte an den Inhalten und Streams verbleiben bei den jeweiligen Sendern.
