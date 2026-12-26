/**
 * ============================================================================
 * StreamHub — Datenspeicher & Listen-Verwaltung (js/storage.js)
 * ============================================================================
 * Verwaltet localStorage mit Quota-Schutz sowie profilgetrennte Listen:
 * Verlauf (inkl. Einzel-/Mehrfachlöschung), Suchverlauf, Videofortschritt,
 * Merkliste, Später ansehen, Playlists, Abonnements und Downloads.
 */

// ── localStorage Quota-Schutz ─────────────────────────────────────────────────

/** Löscht zwischengespeicherte Vorschaubilder, um Speicherplatz freizugeben */
function _clearThumbnailCache() {
    let cleared = 0;
    const toDelete = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('t_') || k.startsWith('vod_'))) toDelete.push(k);
    }
    toDelete.forEach(k => { try { localStorage.removeItem(k); cleared++; } catch (e) {} });
    console.warn('[Storage] Cleared ' + cleared + ' thumbnail cache entries to free space');
    return cleared;
}

/** Schreibt sicher in localStorage; räumt bei vollem Speicher zuerst Cache auf */
function _safeSetItem(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (e) {
        if (e && e.name === 'QuotaExceededError') {
            console.warn('[Storage] QuotaExceeded for ' + key + ', clearing thumbnail cache...');
            _clearThumbnailCache();
            try {
                localStorage.setItem(key, value);
            } catch (e2) {
                console.error('[Storage] Still quota exceeded after cleanup for ' + key);
            }
        } else {
            throw e;
        }
    }
}

// ── Eindeutiger Schlüssel pro Video ───────────────────────────────────────────

/** Liefert einen stabilen Identifikations-Schlüssel für ein Video-Objekt */
function getVideoProgressKey(item) {
    if (!item) return '';
    if (item._uid) return item._uid;
    if (item._isYoutube && item.videoId) return `yt_${item.videoId}`;
    if (item.videoId) return `yt_${item.videoId}`;
    if (item.id) return `id_${item.id}`;
    const url = item.url_video_hd || item.url_video || item.url_video_low || item.url_website || item.url;
    if (url && url.length > 5) return url;
    const title = item.title || '';
    const channel = item.channel || '';
    const timestamp = item.timestamp || item.date || item.duration || '';
    if (title || channel) {
        return `${channel}_${timestamp}_${title}`;
    }
    try { return JSON.stringify(item); } catch (e) { return String(Math.random()); }
}

/** Erzeugt einen eindeutigen Schlüssel für Verlaufseinträge (auch für Mehrfachauswahl) */
function getHistoryItemKey(item) {
    if (!item) return '';
    return getVideoProgressKey(item) || `${item.title || ''}_${item.channel || ''}_${item.watchedAt || ''}`;
}

// ── Verlauf (Recently Watched / History) ──────────────────────────────────────

function getRecentlyWatched() {
    try {
        return JSON.parse(localStorage.getItem(getProfileKey('recentlyWatched')) || '[]');
    } catch (e) {
        return [];
    }
}

function saveRecentlyWatched(recent) {
    try {
        _safeSetItem(getProfileKey('recentlyWatched'), JSON.stringify(recent));
    } catch (e) {
        console.error('saveRecentlyWatched error:', e);
    }
}

/**
 * Entfernt ein einzelnes Video aus dem Verlauf anhand seines Schlüssels.
 * @param {Object|string} itemOrKey - Video-Objekt oder dessen History-Key
 * @returns {Array} Aktualisierte Verlaufsliste
 */
function removeHistoryItem(itemOrKey) {
    const targetKey = typeof itemOrKey === 'string' ? itemOrKey : getHistoryItemKey(itemOrKey);
    const updated = getRecentlyWatched().filter(entry => getHistoryItemKey(entry) !== targetKey);
    saveRecentlyWatched(updated);
    return updated;
}

/**
 * Entfernt mehrere ausgewählte Videos auf einmal aus dem Verlauf.
 * @param {Iterable<string>|Set<string>} keysCollection
 * @returns {{ updated: Array, removedCount: number }}
 */
function removeMultipleHistoryItems(keysCollection) {
    const keySet = keysCollection instanceof Set ? keysCollection : new Set(keysCollection || []);
    const current = getRecentlyWatched();
    const updated = current.filter(entry => !keySet.has(getHistoryItemKey(entry)));
    saveRecentlyWatched(updated);
    return {
        updated,
        removedCount: current.length - updated.length
    };
}

// ── Suchverlauf (Search History) ──────────────────────────────────────────────

function getSearchHistory() {
    try {
        return JSON.parse(localStorage.getItem(getProfileKey('streamhubSearchHistory')) || '[]');
    } catch (e) {
        return [];
    }
}

function saveSearchQuery(query) {
    if (!query || !query.trim()) return;
    const cleanQuery = query.trim();
    try {
        let history = getSearchHistory();
        history = history.filter(item => item.toLowerCase() !== cleanQuery.toLowerCase());
        history.unshift(cleanQuery);
        if (history.length > 10) {
            history = history.slice(0, 10);
        }
        _safeSetItem(getProfileKey('streamhubSearchHistory'), JSON.stringify(history));
    } catch (e) {
        console.error('Error saving search query:', e);
    }
}

function removeSearchQuery(query) {
    try {
        let history = getSearchHistory();
        history = history.filter(item => item.toLowerCase() !== query.toLowerCase());
        _safeSetItem(getProfileKey('streamhubSearchHistory'), JSON.stringify(history));
    } catch (e) {
        console.error('Error removing search query:', e);
    }
}

function showSearchHistoryDropdown() {
    const dropdown = document.getElementById('searchHistoryDropdown');
    if (!dropdown) return;

    const history = getSearchHistory();
    if (history.length === 0) {
        dropdown.style.display = 'none';
        return;
    }

    dropdown.innerHTML = '';
    history.forEach(query => {
        const item = document.createElement('div');
        item.className = 'history-item';
        item.innerHTML = `
            <i class="fas fa-history"></i>
            <span class="history-text" style="flex: 1;">${query}</span>
            <button class="delete-history-btn" style="background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; transition: color 0.2s;" title="Löschen">
                <i class="fas fa-times"></i>
            </button>
        `;

        const histTextEl = item.querySelector('.history-text');
        const onPickQuery = () => {
            if (searchInput) searchInput.value = query;
            performSearch(query);
            hideSearchHistoryDropdown();
        };
        if (typeof bindSafeTap === 'function') {
            bindSafeTap(histTextEl, onPickQuery, { stopPropagation: true });
        } else {
            histTextEl.addEventListener('click', onPickQuery);
        }

        const delHistBtn = item.querySelector('.delete-history-btn');
        const onDelQuery = () => {
            removeSearchQuery(query);
            showSearchHistoryDropdown();
        };
        if (typeof bindSafeTap === 'function') {
            bindSafeTap(delHistBtn, onDelQuery, { stopPropagation: true });
        } else {
            delHistBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                onDelQuery();
            });
        }

        dropdown.appendChild(item);
    });

    dropdown.style.display = 'block';
}

function hideSearchHistoryDropdown() {
    const dropdown = document.getElementById('searchHistoryDropdown');
    if (dropdown) {
        dropdown.style.display = 'none';
    }
}

// ── Smarte Tippfehler-Erkennung & Google-Autocomplete-Vorschläge ──────────────

const _KNOWN_SEARCH_TERMS = [
    'Tagesschau', 'Tagesthemen', 'heute journal', 'heute-show', 'ZDF Magazin Royale',
    'Terra X', 'Quarks', 'MaiLab', 'MAITHINK X', 'Kurzgesagt', 'Simplicissimus',
    'Tatort', 'Polizeiruf 110', 'Wilsberg', 'Der Bergdoktor', 'Die Rosenheim-Cops',
    'SOKO Leipzig', 'SOKO Stuttgart', 'Hubert ohne Staller', 'Morden im Norden',
    'Markus Lanz', 'Maybrit Illner', 'Anne Will', 'Maischberger', 'Hart aber fair',
    'Sportschau', 'Das aktuelle Sportstudio', 'Bundestag', 'Panorama', 'Monitor',
    'Sendung mit der Maus', 'Wissen macht Ah!', 'Checker Tobi', 'Logo!', 'Löwenzahn',
    'Bibi Blocksberg', 'Bibi und Tina', 'H2O Plötzlich Meerjungfrau', 'Mako Einfach Meerjungfrau',
    'Miraculous', 'Mia and Me', 'Robin Hood', 'Die Pfefferkörner', 'Schloss Einstein',
    'KiKA', 'ARD', 'ZDF', 'ARTE', '3sat', 'WDR', 'NDR', 'BR', 'SWR', 'MDR', 'HR', 'RBB', 'SR',
    'Dokumentation', 'Reportage', 'Spielfilm', 'Krimi', 'Nachrichten', 'Wissenschaft',
    'Geschichte', 'Natur', 'Weltraum', 'Klima', 'Kultur', 'Musik', 'Comedy', 'Sport',
    'Sturm der Liebe', 'Rote Rosen', 'In aller Freundschaft', 'Babylon Berlin', 'Charité',
    'Nord bei Nordwest', 'Der Alte', 'Frontal', 'ZDFinfo', 'ARTE Doku', 'NDR Doku',
    'WDR Doku', 'SWR Doku', 'STRG_F', 'Y-Kollektiv', 'Die Frage', 'PULS Reportage',
    'MrWissen2go', 'Breaking Lab', 'Dinge Erklärt', 'Doktor Whatson', 'World Wide Wohnzimmer',
    'LoFi Hip Hop Radio', 'Konzert', 'Oper', 'Theater', 'Reisen', 'Kochen', 'Technik'
];

function _levenshtein(a, b) {
    const s = String(a || '').toLowerCase();
    const t = String(b || '').toLowerCase();
    if (s === t) return 0;
    if (!s.length) return t.length;
    if (!t.length) return s.length;
    const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
    for (let i = 1; i <= s.length; i++) {
        let diag = prev[0];
        prev[0] = i;
        for (let j = 1; j <= t.length; j++) {
            const tmp = prev[j];
            const cost = s[i - 1] === t[j - 1] ? 0 : 1;
            prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
            diag = tmp;
        }
    }
    return prev[t.length];
}

function _getFuzzySearchPool() {
    const pool = new Set(_KNOWN_SEARCH_TERMS);
    try { getSearchHistory().forEach(q => q && pool.add(q)); } catch (_) {}
    try {
        getRecentlyWatched().forEach(it => {
            if (it?.topic && it.topic.length > 2) pool.add(it.topic);
            if (it?.title && it.title.length > 2 && it.title.length < 48) pool.add(it.title);
        });
    } catch (_) {}
    if (typeof currentResults !== 'undefined' && Array.isArray(currentResults)) {
        currentResults.slice(0, 60).forEach(it => {
            if (it?.topic && it.topic.length > 2) pool.add(it.topic);
        });
    }
    return Array.from(pool);
}

/** Findet bei Tippfehlern den wahrscheinlichsten korrekten Suchbegriff (wie Googles "Meintest du …?") */
function findTypoSuggestion(query, candidatePool = null) {
    const q = String(query || '').trim();
    const qLow = q.toLowerCase();
    if (qLow.length < 3) return null;
    const pool = Array.isArray(candidatePool) && candidatePool.length > 0
        ? [...candidatePool, ..._getFuzzySearchPool()]
        : _getFuzzySearchPool();

    let best = null;
    let bestScore = Infinity;
    const maxAllowed = qLow.length <= 4 ? 1 : (qLow.length <= 8 ? 2 : 3);

    for (const term of pool) {
        const tClean = String(term || '').trim();
        const tLow = tClean.toLowerCase();
        if (!tLow || tLow === qLow) continue;

        // Voller String-Abstand
        const dist = _levenshtein(qLow, tLow);
        if (dist > 0 && dist <= maxAllowed && dist < bestScore) {
            bestScore = dist;
            best = tClean;
            continue;
        }
        // Wortweiser Vergleich (z. B. "mako merjungfrau" -> "Mako Einfach Meerjungfrau")
        if (tLow.length > qLow.length + 2) {
            const words = tLow.split(/\s+/);
            for (const w of words) {
                if (w.length < 4) continue;
                const wd = _levenshtein(qLow, w);
                const wMax = qLow.length <= 5 ? 1 : 2;
                if (wd > 0 && wd <= wMax && (wd + 0.5) < bestScore) {
                    bestScore = wd + 0.5;
                    best = tClean;
                }
            }
        }
    }
    return best;
}

let _suggestReqId = 0;
let _suggestDebounce = null;

async function fetchAutocompleteSuggestions(query) {
    const q = String(query || '').trim();
    if (q.length < 2) return [];
    const lang = (typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de') || 'de';

    // 1) Electron IPC (zero CORS, zuverlässigster Weg)
    if (window.electronAPI?.getSearchSuggestions) {
        try {
            const list = await window.electronAPI.getSearchSuggestions(q, lang);
            if (Array.isArray(list) && list.length > 0) return list;
        } catch (_) {}
    }

    // 2) Android Native Fetch (zero CORS)
    if (window.AndroidNativeTheme?.fetchUrl && typeof _fetchUrlAndroid === 'function') {
        try {
            const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`;
            const text = await _fetchUrlAndroid(url);
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed?.[1])) return parsed[1].filter(s => typeof s === 'string').slice(0, 8);
        } catch (_) {}
    }

    // 3) Direkter Fetch (Fallback)
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2500);
        const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`;
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
            const parsed = await res.json();
            if (Array.isArray(parsed?.[1])) return parsed[1].filter(s => typeof s === 'string').slice(0, 8);
        }
    } catch (_) {}

    return [];
}

function showSearchSuggestionsDropdown(query) {
    const dropdown = document.getElementById('searchHistoryDropdown');
    if (!dropdown) return;
    const q = String(query || '').trim();
    if (q.length < 2) {
        showSearchHistoryDropdown();
        return;
    }

    const qLow = q.toLowerCase();
    const historyMatches = getSearchHistory().filter(h => h.toLowerCase().includes(qLow)).slice(0, 3);
    const localMatches = _getFuzzySearchPool()
        .filter(term => term.toLowerCase().includes(qLow) && !historyMatches.some(h => h.toLowerCase() === term.toLowerCase()))
        .slice(0, 5);
    const typoMatch = findTypoSuggestion(q);

    const renderList = (remoteList = []) => {
        const seen = new Set();
        const rows = [];

        const pushRow = (text, icon, isHist = false) => {
            const clean = String(text || '').trim();
            const key = clean.toLowerCase();
            if (!clean || seen.has(key)) return;
            seen.add(key);
            rows.push({ text: clean, icon, isHist });
        };

        historyMatches.forEach(h => pushRow(h, 'fa-history', true));
        remoteList.forEach(r => pushRow(r, 'fa-search', false));
        localMatches.forEach(l => pushRow(l, 'fa-search', false));

        if (!typoMatch && rows.length === 0) {
            dropdown.style.display = 'none';
            return;
        }

        dropdown.innerHTML = '';

        // Tippfehler-Korrektur ("Meintest du …?")
        const effectiveTypo = (typoMatch && !rows.some(r => r.text.toLowerCase() === typoMatch.toLowerCase()))
            ? typoMatch
            : (remoteList.length > 0 && _levenshtein(qLow, remoteList[0].toLowerCase()) > 0 && _levenshtein(qLow, remoteList[0].toLowerCase()) <= 2 && !remoteList[0].toLowerCase().startsWith(qLow)
                ? remoteList[0]
                : null);

        if (effectiveTypo) {
            const typoEl = document.createElement('div');
            typoEl.className = 'search-suggest-typo';
            const dymLabel = typeof t === 'function' ? t('search_did_you_mean') : 'Meintest du';
            typoEl.innerHTML = `<i class="fas fa-magic" style="color:#818cf8;margin-right:6px;"></i>${dymLabel} <strong>${effectiveTypo}</strong>?`;
            typoEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (searchInput) searchInput.value = effectiveTypo;
                hideSearchHistoryDropdown();
                if (typeof performSearch === 'function') performSearch(effectiveTypo);
            });
            dropdown.appendChild(typoEl);
        }

        rows.slice(0, 8).forEach(row => {
            const el = document.createElement('div');
            el.className = 'search-suggest-item';
            el.dataset.suggestValue = row.text;
            el.innerHTML = `<i class="fas ${row.icon}"></i><span>${row.text}</span>`;
            el.addEventListener('click', (e) => {
                e.stopPropagation();
                if (searchInput) searchInput.value = row.text;
                hideSearchHistoryDropdown();
                if (typeof performSearch === 'function') performSearch(row.text);
            });
            dropdown.appendChild(el);
        });

        dropdown.style.display = 'block';
    };

    // Sofort lokale Treffer & Tippfehler zeigen (ohne Wartezeit)
    renderList([]);

    // Dann Google/YouTube-Vorschläge debounced nachladen
    clearTimeout(_suggestDebounce);
    const reqId = ++_suggestReqId;
    _suggestDebounce = setTimeout(async () => {
        const remote = await fetchAutocompleteSuggestions(q);
        if (reqId !== _suggestReqId) return;
        if (!searchInput || searchInput.value.trim() !== q) return;
        renderList(remote);
    }, 180);
}
if (typeof window !== 'undefined') {
    window.findTypoSuggestion = findTypoSuggestion;
    window.showSearchSuggestionsDropdown = showSearchSuggestionsDropdown;
    window.fetchAutocompleteSuggestions = fetchAutocompleteSuggestions;
}

// ── Wiedergabe-Fortschritt (Video Progress) ───────────────────────────────────

function saveVideoProgress(url, currentTime, duration) {
    try {
        const key = getProfileKey('videoProgressMap');
        const progressMap = JSON.parse(localStorage.getItem(key) || '{}');
        progressMap[url] = {
            currentTime,
            duration,
            percent: Math.round((currentTime / duration) * 100),
            timestamp: Date.now()
        };
        const keys = Object.keys(progressMap);
        if (keys.length > 50) {
            const sorted = keys.sort((a, b) => progressMap[a].timestamp - progressMap[b].timestamp);
            for (let i = 0; i < keys.length - 50; i++) delete progressMap[sorted[i]];
        }
        _safeSetItem(key, JSON.stringify(progressMap));
    } catch (e) {
        console.error('Error saving progress: ' + e.name);
    }
}

function getVideoProgress(url) {
    try {
        const key = getProfileKey('videoProgressMap');
        const progressMap = JSON.parse(localStorage.getItem(key) || '{}');
        return progressMap[url] || null;
    } catch (e) {
        return null;
    }
}

function removeVideoProgress(url) {
    try {
        const key = getProfileKey('videoProgressMap');
        const progressMap = JSON.parse(localStorage.getItem(key) || '{}');
        if (progressMap[url]) {
            delete progressMap[url];
            _safeSetItem(key, JSON.stringify(progressMap));
        }
    } catch (e) {}
}

// ── Merkliste (Watchlist) ─────────────────────────────────────────────────────

function getWatchlist() {
    try {
        return JSON.parse(localStorage.getItem(getProfileKey('streamhubWatchlist')) || '[]');
    } catch (e) {
        return [];
    }
}

function isInWatchlist(item) {
    const key = getVideoProgressKey(item);
    return getWatchlist().some(i => getVideoProgressKey(i) === key);
}

function toggleWatchlist(item, btnEl) {
    const now = Date.now();
    if (btnEl && btnEl._lastToggle && (now - btnEl._lastToggle) < 400) {
        return;
    }
    if (btnEl) btnEl._lastToggle = now;
    try {
        let list = getWatchlist();
        const key = getVideoProgressKey(item);
        const idx = list.findIndex(i => getVideoProgressKey(i) === key);
        const adding = idx === -1;
        if (adding) {
            list.unshift({ ...item, watchlistedAt: Date.now() });
        } else {
            list.splice(idx, 1);
        }
        _safeSetItem(getProfileKey('streamhubWatchlist'), JSON.stringify(list));
        if (btnEl) {
            btnEl.classList.toggle('watchlist-active', adding);
            btnEl.title = adding ? 'Von Merkliste entfernen' : 'Zur Merkliste hinzufügen';
            btnEl.classList.remove('watchlist-bounce');
            void btnEl.offsetWidth;
            btnEl.classList.add('watchlist-bounce');
        }
        if (typeof window !== 'undefined' && window._haptic) {
            adding ? window._haptic.heavy() : window._haptic.tick();
        }
    } catch (e) {
        console.error('toggleWatchlist error: ' + e);
    }
}

// ── Später ansehen (Watch Later) ──────────────────────────────────────────────

function getWatchLater() {
    try { return JSON.parse(localStorage.getItem(getProfileKey('streamhubWatchLater')) || '[]'); }
    catch (e) { return []; }
}

function isInWatchLater(item) {
    const key = getVideoProgressKey(item);
    return getWatchLater().some(i => getVideoProgressKey(i) === key);
}

function toggleWatchLater(item, btnEl) {
    const now = Date.now();
    if (btnEl && btnEl._lastToggle && (now - btnEl._lastToggle) < 400) {
        return;
    }
    if (btnEl) btnEl._lastToggle = now;
    try {
        let list = getWatchLater();
        const key = getVideoProgressKey(item);
        const idx = list.findIndex(i => getVideoProgressKey(i) === key);
        const adding = idx === -1;
        if (adding) {
            list.unshift({ ...item, watchLaterAt: Date.now() });
            showNotification('⏰ Zu „Später ansehen" hinzugefügt', 'success');
        } else {
            list.splice(idx, 1);
            showNotification('Aus „Später ansehen" entfernt', 'info');
        }
        _safeSetItem(getProfileKey('streamhubWatchLater'), JSON.stringify(list));
        if (btnEl) {
            btnEl.classList.toggle('watchlater-active', adding);
            btnEl.title = adding ? 'Aus „Später ansehen" entfernen' : 'Zu „Später ansehen" hinzufügen';
            const icon = btnEl.querySelector('i');
            if (icon) {
                icon.className = adding ? 'fas fa-clock' : 'far fa-clock';
            }
        }
        if (typeof window !== 'undefined' && window._haptic) {
            adding ? window._haptic.heavy() : window._haptic.tick();
        }
    } catch (e) {
        console.error('toggleWatchLater error: ' + e);
    }
}

// ── Playlists ─────────────────────────────────────────────────────────────────

function getPlaylists() {
    try { return JSON.parse(localStorage.getItem(getProfileKey('streamhubPlaylists')) || '[]'); }
    catch (e) { return []; }
}

function savePlaylists(playlists) {
    _safeSetItem(getProfileKey('streamhubPlaylists'), JSON.stringify(playlists));
}

function createPlaylist(title) {
    if (!title || !title.trim()) return null;
    const playlists = getPlaylists();
    const newPl = { id: 'pl_' + Date.now(), title: title.trim(), createdAt: Date.now(), items: [] };
    playlists.push(newPl);
    savePlaylists(playlists);
    const msg = typeof t === 'function' ? t('pl_created').replace('{title}', newPl.title) : `Playlist „${newPl.title}“ erstellt`;
    showNotification(msg, 'success');
    setTimeout(() => {
        if (currentPage === 'playlists' && typeof loadPlaylistsPage === 'function') loadPlaylistsPage();
    }, 0);
    return newPl;
}

function addToPlaylist(playlistId, item) {
    const playlists = getPlaylists();
    const pl = playlists.find(p => p.id === playlistId);
    if (!pl) return;
    if (!pl.items) pl.items = pl.videos || [];
    const key = getVideoProgressKey(item);
    if (!pl.items.some(i => getVideoProgressKey(i) === key)) {
        pl.items.unshift(item);
        savePlaylists(playlists);
        showNotification(`Zu Playlist „${pl.title}“ hinzugefügt`, 'success');
        if (currentPage === 'playlists' && typeof loadPlaylistsPage === 'function') loadPlaylistsPage();
    } else {
        showNotification(`Bereits in Playlist „${pl.title}“ enthalten`, 'info');
    }
}

function showCreatePlaylistDialog(callback) {
    const modal = document.getElementById('newPlaylistModal');
    const input = document.getElementById('newPlaylistNameInput');
    const cancelBtn = document.getElementById('cancelNewPlaylistBtn');
    const confirmBtn = document.getElementById('confirmNewPlaylistBtn');
    const backdrop = document.getElementById('closeNewPlaylistBackdrop');
    if (!modal || !input) return;

    input.value = '';
    modal.style.display = 'flex';
    modal.classList.add('active');
    setTimeout(() => input.focus(), 150);

    const close = () => {
        modal.style.display = 'none';
        modal.classList.remove('active');
    };

    const submit = () => {
        input.blur();
        setTimeout(() => {
            const val = input.value.trim();
            if (val) {
                close();
                const pl = createPlaylist(val);
                if (callback && pl) callback(pl);
            }
        }, 50);
    };

    if (cancelBtn) cancelBtn.onclick = close;
    if (backdrop) backdrop.onclick = close;
    if (confirmBtn) confirmBtn.onclick = submit;
    input.onkeydown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            submit();
        }
    };
}

// ── Abonnements (Abos) ────────────────────────────────────────────────────────

function getAbos() {
    try { return JSON.parse(localStorage.getItem(getProfileKey('streamhub_abos')) || '[]'); }
    catch { return []; }
}

function saveAbos(abos) {
    _safeSetItem(getProfileKey('streamhub_abos'), JSON.stringify(abos));
}

// ── Download-Manager-Speicher ─────────────────────────────────────────────────

function getDownloads() {
    try { return JSON.parse(localStorage.getItem(DL_STORAGE_KEY) || '[]'); }
    catch { return []; }
}

function saveDownloads(list) {
    localStorage.setItem(DL_STORAGE_KEY, JSON.stringify(list));
}

function generateDlId() {
    return 'dl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}
