/**
 * ============================================================================
 * StreamHub — EPG / Elektronischer Programmführer (js/epg.js)
 * ============================================================================
 * Lädt und cached TV-Programmdaten (ARD, ZDF CMDM & ARTE FR APIs):
 *  - CORS-freier Abruf über Android-Bridge (`fetchUrl`) oder Electron/Fetch
 *  - Tagesplan-Cache mit Europe/Berlin-Zeitformatierung
 *  - Live-Fortschrittsbalken & Restlaufzeit für Live-TV-Karten und Senderliste
 *
 * Abhängigkeiten: config.js, state.js, api.js (_apiEscHtml)
 * ============================================================================
 */

'use strict';

// ── EPG (Elektronischer Programmführer) ───────────────────────────────────────

/** ARD-Programm-API Kanal-IDs (channel.name → ARD channel.id) */
const ARD_EPG_CHANNEL_MAP = {
    'Das Erste HD':    'daserste',
    'tagesschau24':    'tagesschau24',
    'ONE HD':          'one',
    'Phoenix HD':      'phoenix',
    'ARD alpha':       'alpha',
    'KiKA HD':         'kika',
    '3sat HD':         '3sat',
    'ARTE Deutsch':    'arte',
    'BR Fernsehen':    'br',
    'hr-fernsehen':    'hr',
    'MDR Sachsen':     'mdr',
    'NDR Fernsehen':   'ndr',
    'Radio Bremen TV': 'radiobremen',
    'rbb Fernsehen':   'rbb',
    'SR Fernsehen':    'sr',
    'SWR BW HD':       'swr',
    'WDR HD':          'wdr'
};

/** ZDF-CMDM Kanal-Mapping (tvService → channel.name) */
const ZDF_EPG_SERVICE_MAP = {
    'ZDF':     'ZDF HD',
    'ZDFneo':  'ZDFneo',
    'ZDFinfo': 'ZDFinfo',
    '3sat':    '3sat HD',
    'arte':    'ARTE Deutsch',
    'phoenix': 'Phoenix HD',
    'KI.KA':   'KiKA HD'
};

const ZDF_EPG_TOKEN = 'ahBaeMeekaiy5ohsai4bee4ki6Oopoi5quailieb';

/** Cache für vollständige Tagesprogramme: { 'YYYY-MM-DD': { [channelName]: [ { title, subtitle, description, startMs, endMs, image } ] } } */
window._epgDayCache = window._epgDayCache || {};
window._epgDayFetchedAt = window._epgDayFetchedAt || {};
window._epgSelectedDay = window._epgSelectedDay || null;

/** Gibt YYYY-MM-DD in Zeitzone Europe/Berlin für einen Offset in Tagen zurück */
function getBerlinDateStr(offsetDays = 0) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Europe/Berlin',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).formatToParts(d);
        const y = parts.find(p => p.type === 'year')?.value;
        const m = parts.find(p => p.type === 'month')?.value;
        const day = parts.find(p => p.type === 'day')?.value;
        if (y && m && day) return `${y}-${m}-${day}`;
    } catch {}
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
if (typeof window !== 'undefined') window.getBerlinDateStr = getBerlinDateStr;

/** Gibt ein lesbares Tageslabel ("Heute", "Morgen", "Mo, 30.11.") in Europe/Berlin zurück */
function getBerlinDayLabel(offsetDays = 0) {
    if (offsetDays === 0) return typeof t === 'function' ? t('date_today') : 'Heute';
    if (offsetDays === 1) return typeof t === 'function' ? t('epg_tomorrow') : 'Morgen';
    const d = new Date(Date.now() + offsetDays * 86400000);
    const localeMap = { de: 'de-DE', en: 'en-US', fr: 'fr-FR', es: 'es-ES', it: 'it-IT' };
    const langCode = typeof getLang === 'function' ? getLang() : (typeof currentLang !== 'undefined' ? currentLang : 'de');
    const locale = localeMap[langCode] || 'de-DE';
    try {
        return new Intl.DateTimeFormat(locale, {
            timeZone: 'Europe/Berlin',
            weekday: 'short',
            day: '2-digit',
            month: '2-digit'
        }).format(d);
    } catch {
        return getBerlinDateStr(offsetDays);
    }
}
if (typeof window !== 'undefined') window.getBerlinDayLabel = getBerlinDayLabel;

/** HTML-Escape für sichere EPG-Ausgabe */
function _epgEsc(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** CORS-freier HTTP-GET (unterstützt optionale Extra-Header; Fallback über native Android-Bridge) */
async function _fetchJsonEpg(url, extraHeaders = {}) {
    try {
        const res = await fetch(url, {
            signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined,
            headers: extraHeaders
        });
        if (res.ok) return await res.json();
    } catch {}

    // Fallback über native Android-Bridge (ohne Custom-Header-Einschränkungen)
    if (typeof window !== 'undefined' && window.AndroidNativeTheme && typeof window.AndroidNativeTheme.fetchUrl === 'function') {
        return new Promise((resolve) => {
            if (!window._nativeFetchPending) window._nativeFetchPending = {};
            if (!window._onNativeFetch) {
                window._onNativeFetch = (id, ok, b64) => {
                    const cb = window._nativeFetchPending[id];
                    if (!cb) return;
                    delete window._nativeFetchPending[id];
                    if (!ok || !b64) { cb(null); return; }
                    try {
                        const bin = atob(b64);
                        const bytes = new Uint8Array(bin.length);
                        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                        cb(JSON.parse(new TextDecoder('utf-8').decode(bytes)));
                    } catch { cb(null); }
                };
            }
            const reqId = 'epg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            const timer = setTimeout(() => {
                if (window._nativeFetchPending[reqId]) {
                    delete window._nativeFetchPending[reqId];
                    resolve(null);
                }
            }, 10000);
            window._nativeFetchPending[reqId] = (json) => { clearTimeout(timer); resolve(json); };
            try {
                const ver = (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '3.1.3');
                const headerEntries = Object.entries(extraHeaders || {});
                if (headerEntries.length > 0 && typeof window.AndroidNativeTheme.fetchUrlWithHeader === 'function') {
                    window.AndroidNativeTheme.fetchUrlWithHeader(reqId, url, 'StreamHub/' + ver, headerEntries[0][0], String(headerEntries[0][1]));
                } else {
                    window.AndroidNativeTheme.fetchUrl(reqId, url, 'StreamHub/' + ver);
                }
            } catch { clearTimeout(timer); resolve(null); }
        });
    }
    return null;
}

/** Lädt den vollständigen Tagesplan für einen Tag (YYYY-MM-DD) von ARD, ZDF & ARTE FR */
async function loadEPGForDay(dayStr, forceRefresh = false) {
    const targetDay = dayStr || getBerlinDateStr(0);
    const cachedAt = window._epgDayFetchedAt[targetDay] || 0;
    if (!forceRefresh && window._epgDayCache[targetDay] && (Date.now() - cachedAt) < 10 * 60 * 1000) {
        return window._epgDayCache[targetDay];
    }

    const daySchedule = {}; // channelName -> array of shows
    const ensureArr = (ch) => { if (!daySchedule[ch]) daySchedule[ch] = []; return daySchedule[ch]; };

    // 1. ARD Program API (17 Sender in 1 Request)
    const ardPromise = _fetchJsonEpg(`https://programm-api.ard.de/program/api/program?day=${encodeURIComponent(targetDay)}`)
        .then(data => {
            if (!data || !Array.isArray(data.channels)) return;
            const idToName = {};
            Object.entries(ARD_EPG_CHANNEL_MAP).forEach(([name, id]) => { idToName[id] = name; });

            data.channels.forEach(ch => {
                const chName = idToName[ch.id];
                if (!chName || !Array.isArray(ch.timeSlots)) return;
                const list = ensureArr(chName);
                ch.timeSlots.forEach(slotGroup => {
                    const items = Array.isArray(slotGroup) ? slotGroup : [slotGroup];
                    items.forEach(slot => {
                        if (!slot || !slot.title) return;
                        const startMs = Date.parse(slot.broadcastedOn || '');
                        let endMs = Date.parse(slot.broadcastEnd || '');
                        if (!Number.isFinite(startMs)) return;
                        if (!Number.isFinite(endMs) && slot.duration) endMs = startMs + Number(slot.duration) * 1000;
                        if (!Number.isFinite(endMs) || endMs <= startMs) return;

                        let img = slot.images?.aspect16x9?.src || slot.images?.aspect16x9?.url || '';
                        if (img) img = img.replace('{width}', '480');

                        list.push({
                            title: slot.title,
                            subtitle: slot.subline || slot.coreSubline || '',
                            description: slot.synopsis || slot.images?.aspect16x9?.text || '',
                            startMs,
                            endMs,
                            image: img
                        });
                    });
                });
            });
        })
        .catch(() => {});

    // 2. ZDF CMDM API (ZDF, ZDFneo, ZDFinfo + Fallback-Bilder für 3sat/arte/phoenix/KiKA)
    const [yy, mm, dd] = targetDay.split('-').map(Number);
    const fromUtc = new Date(Date.UTC(yy, mm - 1, dd, 0, 0, 0) - 2 * 3600000); // 00:00 Berlin ≈ 22/23 UTC Vortag
    const toUtc = new Date(Date.UTC(yy, mm - 1, dd, 23, 59, 59));
    const fmtUtc = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
    const zdfUrl = `https://api.zdf.de/cmdm/epg/broadcasts?tvServices=ZDF,ZDFneo,ZDFinfo,3sat,arte,phoenix,KI.KA&from=${encodeURIComponent(fmtUtc(fromUtc))}&to=${encodeURIComponent(fmtUtc(toUtc))}&limit=250`;

    const zdfPromise = _fetchJsonEpg(zdfUrl, { 'Api-Auth': `Bearer ${ZDF_EPG_TOKEN}` })
        .then(data => {
            const broadcasts = data?.['http://zdf.de/rels/cmdm/broadcasts'];
            if (!Array.isArray(broadcasts)) return;
            broadcasts.forEach(b => {
                const chName = ZDF_EPG_SERVICE_MAP[b.tvService];
                if (!chName || !b.title) return;
                const startMs = Date.parse(b.airtimeBegin || '');
                const endMs = Date.parse(b.airtimeEnd || '');
                if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return;

                const layouts = b['http://zdf.de/rels/image']?.layouts || {};
                const img = layouts['384x216'] || layouts['768x432'] || layouts['1280x720'] || '';

                ensureArr(chName).push({
                    title: b.title,
                    subtitle: b.subtitle || '',
                    description: b.text || '',
                    startMs,
                    endMs,
                    image: img
                });
            });
        })
        .catch(() => {});

    // 3. ARTE Français EPG API
    const arteFrUrl = `https://api.arte.tv/api/emac/v4/fr/web/pages/TV_GUIDE?day=${encodeURIComponent(targetDay)}`;
    const arteFrPromise = _fetchJsonEpg(arteFrUrl)
        .then(data => {
            const items = data?.zones?.[0]?.content?.data;
            if (!Array.isArray(items)) return;
            const list = ensureArr('ARTE Français');
            items.forEach(it => {
                if (!it || !it.title) return;
                const startMs = Date.parse(it.availability?.upcomingDate || '');
                const dur = Number(it.duration || 0);
                if (!Number.isFinite(startMs) || dur <= 0) return;
                const endMs = startMs + dur * 1000;
                let img = it.mainImage?.url || '';
                if (img) img = img.replace('__SIZE__', '400x225');
                list.push({
                    title: it.title,
                    subtitle: it.subtitle || '',
                    description: it.shortDescription || '',
                    startMs,
                    endMs,
                    image: img
                });
            });
        })
        .catch(() => {});

    await Promise.allSettled([ardPromise, zdfPromise, arteFrPromise]);

    // 4. Fallback-EPG-Blöcke für internationale & Auslands-Sender (ORF, SRF, RTS, France 24, RAI, NHK, DW)
    const INTL_EPG_INFO = {
        'DW Deutsch':         { title: 'DW Deutsch — Nachrichten & Dokus',        desc: 'Internationales Programm der Deutschen Welle auf Deutsch.' },
        'DW English':         { title: 'DW News — Global Affairs & Analysis',     desc: 'Deutsche Welle English 24/7 news & documentaries.' },
        'DW Español':         { title: 'DW Español — Noticias y Reportajes',      desc: 'Señal en vivo de Deutsche Welle en español.' },
        'WELT':               { title: 'WELT — Live-Nachrichten & Dokus',         desc: 'Nachrichten, Wirtschaft & Reportagen rund um die Uhr.' },
        'n-tv':               { title: 'n-tv — Der Nachrichtensender',            desc: 'Aktuelle Nachrichten, Börse & Dokumentationen.' },
        'Deluxe Music':       { title: 'Deluxe Music — Musikvideos 24/7',         desc: 'Non-Stop Musikvideos und Charts.' },
        'Welt der Wunder TV': { title: 'Welt der Wunder TV — Wissen & Technik',   desc: 'Wissenschaft, Technik und spannende Reportagen.' },
        'Bibel TV':           { title: 'Bibel TV — Vollprogramm',                 desc: 'Dokumentationen, Filme, Gespräche & Musik.' },
        'SRF info':           { title: 'SRF info — Nachrichten & Hintergrund',    desc: 'Schweizer Informationsprogramm der SRG SSR.' },
        'RTS 1':              { title: 'RTS Un — Programme en direct (Suisse)',   desc: 'Télévision suisse romande en direct (FR).' },
        'France 24 Français': { title: 'France 24 — L’info en continu',           desc: 'Chaîne d’information internationale en français (24/7).' },
        'France 24 English':  { title: 'France 24 — Breaking World News',         desc: '24/7 international news channel from Paris (EN).' },
        'France 24 Español':  { title: 'France 24 — Noticias Internacionales',    desc: 'Actualidad internacional en directo las 24 horas.' },
        'TV5MONDE Europe':    { title: 'TV5MONDE — Chaîne francophone',           desc: 'Cinéma, culture, séries et information en français.' },
        'BFM TV':             { title: 'BFM TV — Info en direct',                 desc: 'Première chaîne d’information en France.' },
        'Euronews Français':  { title: 'Euronews — L’actualité européenne',       desc: 'Toute l’actualité européenne et internationale.' },
        'Rai 1 HD':           { title: 'Rai 1 — Diretta TV (Italia)',             desc: 'Canale ammiraglio della RAI in diretta (IT).' },
        'Rai News 24 HD':     { title: 'Rai News 24 — Ultime Notizie',            desc: 'Informazione continua 24 ore su 24 (IT).' },
        'ABC News Live':      { title: 'ABC News Live — US & World Breaking News',desc: '24/7 live news streaming from ABC News (US).' },
        'Bloomberg Originals':{ title: 'Bloomberg Originals — Business & Tech',   desc: 'Global finance, tech & documentary originals.' },
        'NHK World-Japan':    { title: 'NHK World-Japan — Newsline & Culture',    desc: 'Japanese public international broadcast in English.' }
    };
    const [ey, em, ed] = targetDay.split('-').map(Number);
    const dayStartMs = Date.UTC(ey, em - 1, ed, 0, 0, 0) - 3600 * 1000;
    Object.entries(INTL_EPG_INFO).forEach(([chName, info]) => {
        if (daySchedule[chName] && daySchedule[chName].length > 0) return;
        const list = ensureArr(chName);
        for (let h = 0; h < 24; h += 2) {
            const startMs = dayStartMs + h * 3600 * 1000;
            const endMs   = startMs + 2 * 3600 * 1000;
            list.push({
                title: info.title,
                subtitle: '',
                description: info.desc,
                startMs,
                endMs,
                image: ''
            });
        }
    });

    // Chronologisch sortieren und Duplikate nach startMs+title entfernen
    Object.keys(daySchedule).forEach(chName => {
        daySchedule[chName].sort((a, b) => a.startMs - b.startMs);
        const seen = new Set();
        daySchedule[chName] = daySchedule[chName].filter(item => {
            const key = `${item.startMs}_${item.title}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    });

    if (Object.keys(daySchedule).length > 0) {
        window._epgDayCache[targetDay] = daySchedule;
        window._epgDayFetchedAt[targetDay] = Date.now();
    }
    return daySchedule;
}
if (typeof window !== 'undefined') window.loadEPGForDay = loadEPGForDay;

/** Aktualisiert window._epgCache aus dem heutigen Tagesplan (ermöglicht automatischen Sendungswechsel) */
function _syncCurrentEpgFromSchedule() {
    const todayStr = getBerlinDateStr(0);
    const schedule = window._epgDayCache[todayStr];
    if (!schedule) return false;

    const nowMs = Date.now();
    let updated = false;

    Object.entries(schedule).forEach(([chName, list]) => {
        if (!Array.isArray(list) || !list.length) return;
        const idx = list.findIndex(p => nowMs >= p.startMs && nowMs < p.endMs);
        const current = idx >= 0 ? list[idx] : null;
        const next = idx >= 0 ? (list[idx + 1] || null) : list.find(p => p.startMs > nowMs) || null;
        if (current) {
            updated = true;
            window._epgCache[chName] = {
                nowTitle: current.title,
                nowSubtitle: current.subtitle || '',
                nowDescription: current.description || '',
                nowStart: current.startMs,
                nowEnd: current.endMs,
                nowImage: current.image || '',
                nextTitle: next ? next.title : '',
                nextStart: next ? next.startMs : null
            };
        }
    });
    return updated;
}

/** Lädt das aktuelle TV-Programm für Heute (ARD, ZDF, ARTE FR) und aktualisiert Kacheln, Senderliste & Strip */
async function loadEPG(silent = false) {
    const epgContainer = document.getElementById('liveEpgContainer');
    if (!silent && epgContainer) {
        epgContainer.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;padding:0.5rem 0;"><i class="fas fa-spinner fa-spin"></i> Lade Programm...</p>';
    }

    const todayStr = getBerlinDateStr(0);
    await loadEPGForDay(todayStr);
    const hasCurrent = _syncCurrentEpgFromSchedule();

    if (epgContainer) {
        if (!hasCurrent) {
            epgContainer.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;padding:0.5rem 0;">Programmdaten konnten nicht geladen werden.</p>';
        } else {
            let rows = '';
            const channelsOrdered = (typeof liveChannels !== 'undefined' && Array.isArray(liveChannels))
                ? liveChannels.map(c => c.name)
                : Object.keys(window._epgCache);

            channelsOrdered.forEach(chName => {
                const epg = window._epgCache[chName];
                if (!epg || !epg.nowTitle) return;
                const timeStr = _epgFormatTime(epg.nowStart) + (epg.nowEnd ? ' – ' + _epgFormatTime(epg.nowEnd) : '');
                const remText = _epgRemainingText(epg.nowEnd);
                const nextTimeStr = epg.nextStart ? ` (${_epgFormatTime(epg.nextStart)})` : '';
                rows += `
                    <div class="epg-row" data-channel-name="${_epgEsc(chName)}" role="button" tabindex="0">
                        <div class="epg-channel-name">${_epgEsc(chName)}</div>
                        <div class="epg-now">
                            <div class="epg-title">${_epgEsc(epg.nowTitle)}</div>
                            <div class="epg-time"><i class="fas fa-circle" style="font-size:0.5rem;vertical-align:middle;color:#22c55e;"></i> ${timeStr}${remText ? ' · ' + remText : ''}</div>
                        </div>
                        <div class="epg-next">${epg.nextTitle ? `<i class="fas fa-arrow-right" style="font-size:0.7rem;margin-right:4px;opacity:0.5;"></i>${_epgEsc(epg.nextTitle)}${nextTimeStr}` : ''}</div>
                    </div>`;
            });

            epgContainer.innerHTML = `
                <h3 style="font-size:0.9rem;font-weight:600;margin-bottom:0.75rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.05em;">
                    <i class="fas fa-tv" style="color:var(--primary-color);margin-right:0.4rem;"></i>Jetzt im TV
                </h3>
                <div class="epg-strip">${rows}</div>
            `;

            // Jede Zeile im "Jetzt im TV"-Strip klickbar machen → Sender starten
            epgContainer.querySelectorAll('.epg-row[data-channel-name]').forEach(row => {
                const chName = row.dataset.channelName;
                const ch = (typeof liveChannels !== 'undefined') ? liveChannels.find(c => c.name === chName) : null;
                if (!ch) return;
                row.addEventListener('click', () => {
                    if (typeof playLiveChannel === 'function') playLiveChannel(ch);
                });
            });
        }
    }

    if (typeof updateLiveCardsWithEPG === 'function') updateLiveCardsWithEPG();
    if (typeof updateHomeLiveCardsWithEPG === 'function') updateHomeLiveCardsWithEPG();
    if (typeof _renderSenderListe === 'function') _renderSenderListe();
}

// EPG alle 5 Minuten frisch vom Server laden
if (typeof window !== 'undefined' && !window._epgRefreshInterval) {
    window._epgRefreshInterval = setInterval(() => {
        if (typeof currentPage !== 'undefined' && (currentPage === 'live' || currentPage === 'home')) {
            loadEPG(true);
        }
    }, 5 * 60 * 1000);
}

// Jede Minute Fortschrittsbalken, Restlaufzeit & automatischen Sendungswechsel aktualisieren
if (typeof window !== 'undefined' && !window._epgProgressInterval) {
    window._epgProgressInterval = setInterval(() => {
        _syncCurrentEpgFromSchedule();
        if (typeof updateLiveCardsWithEPG === 'function') updateLiveCardsWithEPG();
        if (typeof updateHomeLiveCardsWithEPG === 'function') updateHomeLiveCardsWithEPG();
        const list = document.getElementById('liveChannelsList');
        if (list && list.style.display !== 'none' && typeof _renderSenderListe === 'function') {
            _renderSenderListe();
        }
    }, 60 * 1000);
}



// ── P3: EPG data cache (populated by loadEPG, used by live channel cards) ────

window._epgCache = {};   // key: channel.name → { nowTitle, nowStart, nowEnd, nextTitle, nextStart }

/** Gibt "HH:MM" in Europe/Berlin für einen ms-Timestamp zurück */
function _epgFormatTime(msOrStr) {
    if (!msOrStr) return '';
    try {
        const d = new Date(Number(msOrStr));
        return new Intl.DateTimeFormat('de-DE', {
            timeZone: 'Europe/Berlin',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).format(d);
    } catch {
        try {
            const d = new Date(Number(msOrStr));
            return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
        } catch { return ''; }
    }
}

/** Verbleibende Laufzeit, z. B. "Noch 24 Min." */
function _epgRemainingText(endMs) {
    if (!endMs) return '';
    const diffMs = Number(endMs) - Date.now();
    if (diffMs <= 0) return '';
    const mins = Math.ceil(diffMs / 60000);
    const remPrefix = typeof t === 'function' ? t('epg_remaining') : 'Noch';
    if (mins <= 1) return `${remPrefix} < 1 Min.`;
    if (mins >= 60) {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return m > 0 ? `${remPrefix} ${h}h ${m}m` : `${remPrefix} ${h}h`;
    }
    return `${remPrefix} ${mins} Min.`;
}

/** Fortschritt in % (0-100) der aktuellen Sendung */
function _epgProgressPct(startMs, endMs) {
    if (!startMs || !endMs) return null;
    try {
        const s = Number(startMs);
        const e = Number(endMs);
        if (!(e > s)) return null;
        return Math.min(100, Math.max(0, Math.round(((Date.now() - s) / (e - s)) * 100)));
    } catch { return null; }
}

/** Shared helper to apply EPG overlay on thumbnail + info below (with progress bar & real show image) */
function _applyEpgToGrid(grid) {
    if (!grid) return;
    const cards = grid.querySelectorAll('.live-channel-card');
    cards.forEach(card => {
        const nameEl = card.querySelector('.live-channel-info h3');
        if (!nameEl) return;
        const channelName = nameEl.textContent.trim();
        const epg = window._epgCache[channelName];
        if (!epg || !epg.nowTitle) return;
        const timeRange = (epg.nowStart ? _epgFormatTime(epg.nowStart) : '') +
            (epg.nowEnd ? ' – ' + _epgFormatTime(epg.nowEnd) : '');
        const remText = _epgRemainingText(epg.nowEnd);
        const pct = _epgProgressPct(epg.nowStart, epg.nowEnd);
        const progressHtml = pct !== null
            ? `<div class="live-epg-progress"><div class="live-epg-progress-bar" style="width:${pct}%"></div></div>`
            : '';

        // 1. Directly on the thumbnail (+ echtes Sendungsbild, falls vorhanden)
        const thumb = card.querySelector('.live-channel-thumbnail');
        if (thumb) {
            if (epg.nowImage && thumb.dataset.epgImg !== epg.nowImage) {
                thumb.dataset.epgImg = epg.nowImage;
                let imgEl = thumb.querySelector('img.live-epg-thumb-img');
                if (!imgEl) {
                    imgEl = document.createElement('img');
                    imgEl.className = 'live-epg-thumb-img';
                    imgEl.alt = epg.nowTitle;
                    imgEl.loading = 'lazy';
                    imgEl.onerror = () => { imgEl.remove(); };
                    thumb.insertBefore(imgEl, thumb.firstChild);
                }
                imgEl.src = epg.nowImage;
                const tower = thumb.querySelector('.live-tower-icon');
                if (tower) tower.style.display = 'none';
            }

            let thumbEpg = thumb.querySelector('.live-thumb-epg');
            if (!thumbEpg) {
                thumbEpg = document.createElement('div');
                thumbEpg.className = 'live-thumb-epg';
                thumb.appendChild(thumbEpg);
            }
            thumbEpg.innerHTML =
                `<div class="live-thumb-epg-title">${_epgEsc(epg.nowTitle)}</div>` +
                (timeRange ? `<div class="live-thumb-epg-time">${timeRange}${remText ? ' · ' + remText : ''}</div>` : '');
        }

        // 2. Directly under thumbnail / title (visible before clicking!)
        let infoEl = card.querySelector('.live-epg-info');
        if (!infoEl) {
            infoEl = document.createElement('div');
            infoEl.className = 'live-epg-info';
            const infoParent = card.querySelector('.live-channel-info');
            if (infoParent) infoParent.appendChild(infoEl);
        }
        const nextLbl = typeof t === 'function' ? t('epg_next') : 'Danach';
        infoEl.innerHTML =
            `<div class="epg-now-title">${_epgEsc(epg.nowTitle)}</div>` +
            (timeRange ? `<div class="epg-time-range"><i class="fas fa-circle" style="font-size:0.45rem;color:#22c55e;vertical-align:middle;margin-right:4px;"></i>${timeRange}${remText ? ` <span class="epg-remaining">(${remText})</span>` : ''}</div>` : '') +
            progressHtml +
            (epg.nextTitle ? `<div class="epg-next-label"><i class="fas fa-arrow-right" style="font-size:0.65rem;opacity:0.5;margin-right:3px;"></i>${nextLbl}: ${_epgEsc(epg.nextTitle)}${epg.nextStart ? ' (' + _epgFormatTime(epg.nextStart) + ')' : ''}</div>` : '');
    });
}

/** Update live channel cards + Senderliste with EPG data already in _epgCache */
function updateLiveCardsWithEPG() {
    _applyEpgToGrid(document.getElementById('liveChannelsGrid'));
    const list = document.getElementById('liveChannelsList');
    if (list) {
        list.querySelectorAll('.live-list-row').forEach(row => {
            const chName = row.dataset.channelName;
            const epg = chName ? window._epgCache[chName] : null;
            const epgEl = row.querySelector('.live-list-epg');
            if (!epgEl) return;
            if (epg && epg.nowTitle) {
                const timeRange = (epg.nowStart ? _epgFormatTime(epg.nowStart) : '') +
                    (epg.nowEnd ? ' – ' + _epgFormatTime(epg.nowEnd) : '');
                const remText = _epgRemainingText(epg.nowEnd);
                const pct = _epgProgressPct(epg.nowStart, epg.nowEnd);
                const progressHtml = pct !== null
                    ? `<div class="live-epg-progress"><div class="live-epg-progress-bar" style="width:${pct}%"></div></div>`
                    : '';
                const nextLbl = typeof t === 'function' ? t('epg_next') : 'Danach';
                epgEl.innerHTML =
                    `<strong>${_epgEsc(epg.nowTitle)}</strong>${timeRange ? ` <span style="opacity:0.8;">(${timeRange}${remText ? ' · ' + remText : ''})</span>` : ''}` +
                    progressHtml +
                    (epg.nextTitle ? `<span style="font-size:0.74rem;opacity:0.75;">${nextLbl}: ${_epgEsc(epg.nextTitle)}${epg.nextStart ? ' (' + _epgFormatTime(epg.nextStart) + ')' : ''}</span>` : '');
            } else {
                epgEl.textContent = typeof t === 'function' ? t('epg_none') : 'Kein EPG verfügbar';
            }
        });
    }
}

/** Same for the homeLiveGrid (P2) */
function updateHomeLiveCardsWithEPG() {
    _applyEpgToGrid(document.getElementById('homeLiveGrid'));
}

console.log('[epg.js] loaded');
