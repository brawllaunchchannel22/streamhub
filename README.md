# StreamHub 📺

**Dein kostenloser Mediathek- und Live-TV-Player für Linux, Android und den Browser.**

Mit StreamHub schaust du Sendungen, Dokus, Filme und Live-TV der öffentlich-rechtlichen Sender an einem Ort — ohne Werbung, ohne Konto und ohne Tracking.

[![Version](https://img.shields.io/badge/Version-3.0.9-6366f1?style=flat-square)](https://github.com/brawllaunchchannel22/streamhub/releases)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-10b981?style=flat-square)](LICENSE)
[![Linux](https://img.shields.io/badge/Linux-.deb%20%7C%20AppImage-f97316?style=flat-square)](#installation)
[![Android](https://img.shields.io/badge/Android-APK-3ddc84?style=flat-square)](#installation)

---

## Was kann StreamHub?

- **Live TV & Programmguide:** ARD, ZDF, 3sat, ARTE, KiKA, DW, WELT, n-tv und viele internationale Sender direkt live ansehen — inklusive aktuellem TV-Programm.
- **Mediatheken durchsuchen:** Finde schnell Dokus, Krimis, Serien, Filme oder Nachrichten und schau genau da weiter, wo du aufgehört hast.
- **StreamHub Wrapped:** Dein persönlicher Jahresrückblick mit deiner Sehzeit, deinen Lieblingssendern, Musik und einem Bild zum Teilen.
- **Praktischer Video-Player:** Reinzoomen per Finger oder Button, Bild-in-Bild, Wiedergabetempo anpassen, Untertitel und eigene Video-Ordner abspielen.
- **Für die ganze Familie:** Eigene Profile (auch mit Kinder-Modus), Merkliste, „Später ansehen“, Playlists, Downloads und einfaches Backup als Datei.
- **In deiner Sprache:** Deutsch, English, Français, Español und Italiano — jederzeit umschaltbar.
- **Eigene Optik:** Mehrere dunkle und helle Farbthemes zur Auswahl.

---

## Installation

### Linux (Ubuntu, Linux Mint, Debian & Co.)
Am einfachsten über das PPA:
```bash
sudo add-apt-repository ppa:brawllaunchchannel/streamhub
sudo apt update
sudo apt install streamhub
```

Alternativ kannst du bei den [Releases](https://github.com/brawllaunchchannel22/streamhub/releases) direkt die **`.deb`**-Datei oder das **`.AppImage`** herunterladen:
```bash
sudo dpkg -i streamhub_3.0.9_amd64.deb
sudo apt-get install -f
```

### Android
Lade die aktuelle **`.apk`** aus den [Releases](https://github.com/brawllaunchchannel22/streamhub/releases) herunter und installiere sie direkt auf deinem Handy oder Tablet.

---

## Für Entwickler

Falls du StreamHub selbst aus dem Quellcode starten oder bauen möchtest (benötigt Node.js 18+):

```bash
git clone git@github.com:brawllaunchchannel22/streamhub.git
cd streamhub
npm install
npm start
```

- Tests ausführen: `npm test`
- Linux-Pakete bauen: `npm run build`
- Android-Dateien synchronisieren: `python3 sync.py`

---

## Hinweis

StreamHub nutzt öffentlich zugängliche Streams und die öffentliche API von MediathekViewWeb. Das Projekt ist inoffiziell und steht in keiner Verbindung zu den Sendern. Alle Inhalte und Marken gehören den jeweiligen Rundfunkanstalten.
