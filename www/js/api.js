/**
 * ============================================================================
 * StreamHub — API-Anfragen, Suche, Filter, TMDB & EPG (js/api.js)
 * ============================================================================
 * Kapselt alle externen Netzwerk-Abfragen:
 *  - MediathekViewWeb Such-API & Empfehlungen ("Für dich empfohlen")
 *  - Erweiterte Filter- & Sortierlogik
 *  - TMDB-Serien-/Episoden-Metadaten & Trailer-Suche
 *  - P1: Opt-in In-App-Update-Check (GitHub Releases)
 *  (EPG wurde nach js/epg.js ausgelagert)
 *  - Abonnement-Benachrichtigungen auf neue Sendungen
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, profiles.js
 */

'use strict';

// ── Empfehlungen & Personalisierte Startseite ───────────────────────────────

/** Escapt Text sicher für HTML-Ausgaben und Attribute (XSS-Schutz) */
function _apiEscHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ── Offline Auto-Retry Countdown (10 s) ───────────────────────────────────────
let _autoRetryTimer = null;
let _autoRetryOnlineHandler = null;

function _clearAutoRetry() {
    if (_autoRetryTimer) {
        clearInterval(_autoRetryTimer);
        _autoRetryTimer = null;
    }
    if (_autoRetryOnlineHandler) {
        window.removeEventListener('online', _autoRetryOnlineHandler);
        _autoRetryOnlineHandler = null;
    }
}

/** Startet einen automatischen Wiederversuch-Countdown (Standard: 10 Sek.) und reagiert sofort auf 'online' */
function _startAutoRetryCountdown(seconds, retryFn, countdownElId) {
    _clearAutoRetry();
    let remaining = Math.max(1, Number(seconds) || 10);
    const updateLabel = () => {
        const el = countdownElId ? document.getElementById(countdownElId) : null;
        if (!el) return;
        const tpl = typeof t === 'function' ? t('err_retry_in') : 'Automatischer Versuch in {s}s…';
        el.textContent = tpl.replace('{s}', String(remaining));
    };
    updateLabel();
    _autoRetryTimer = setInterval(() => {
        remaining--;
        if (remaining <= 0) {
            _clearAutoRetry();
            retryFn();
            return;
        }
        updateLabel();
    }, 1000);
    _autoRetryOnlineHandler = () => {
        _clearAutoRetry();
        retryFn();
    };
    window.addEventListener('online', _autoRetryOnlineHandler, { once: true });
}
if (typeof window !== 'undefined') window._clearAutoRetry = _clearAutoRetry;

/** Hilfsfunktion: MediathekViewWeb POST mit Timeout & automatischem Retry */
async function fetchMediathekWithRetry(payload, retries = 2, timeoutMs = 12000) {
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            const opts = {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(payload)
            };
            if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
                opts.signal = AbortSignal.timeout(timeoutMs);
            }
            const res = await fetch(API_URL, opts);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return await res.json();
        } catch (err) {
            lastError = err;
            if (attempt < retries) {
                await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
            }
        }
    }
    throw lastError;
}

/** Lädt personalisierte bzw. Kinder-Empfehlungen auf der Startseite */
async function loadDefaultContent() {
    try {
        console.log('[API] loadDefaultContent()');
        currentPage = 'home';
        currentQuery = '';
        currentCategory = '';
        const sortBtns = document.getElementById('sortButtons');
        const chipsRow = document.getElementById('searchChipsRow');
        const srcTabs  = document.getElementById('searchSourceTabs');
        const ytBox    = document.getElementById('ytIntegratedResults');
        if (sortBtns) sortBtns.style.display = 'none';
        if (chipsRow) chipsRow.style.display = 'none';
        if (srcTabs)  srcTabs.style.display  = 'none';
        if (ytBox)    ytBox.style.display    = 'none';
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('streamhub:home'));

        // Never run recommendation loader or show "Lade Inhalte..." while the Live tab is active!
        if (localStorage.getItem('streamhub_home_tab') === 'live') {
            showLoading(false);
            showEmpty(false);
            return;
        }
        const isKids = getActiveProfile().isKids;
        if (sectionTitle) {
            const recTitle = typeof t === 'function' ? t('recommended_title') : 'Für dich empfohlen';
            const recKids  = typeof t === 'function' ? t('recommended_kids')  : 'Für dich empfohlen (Kinder-Modus)';
            const titleHtml = isKids
                ? `<i class="fas fa-child" style="color:#10b981;"></i> ${recKids}`
                : `<i class="fas fa-fire"></i> ${recTitle}`;
            sectionTitle.innerHTML = `${titleHtml} <button id="fypRefreshBtn" onclick="loadDefaultContent()" title="Aktualisieren" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;margin-left:8px;font-size:0.9rem;"><i class="fas fa-sync-alt"></i></button>`;
        }
        await loadRecommendations();
    } catch (error) {
        console.error('[API] loadDefaultContent error:', error);
    }
}

/** Erzeugt anhand der letzten 30 Verlaufs-Einträge einen passenden Suchbegriff */
function buildPersonalizedQuery() {
    try {
        const history = getRecentlyWatched();
        if (history.length < 3) return null;
        const recent = history.slice(0, 30);
        const skip = new Set([
            'der', 'die', 'das', 'ein', 'eine', 'und', 'mit', 'im', 'in', 'auf',
            'zu', 'von', 'an', 'am', 'ist', 'für', 'bei', 'wie', 'aus', 'was',
            'ich', 'du', 'wir', 'sie', 'es', 'er', 'aber', 'oder', 'nicht',
            'noch', 'auch', 'schon', 'mal', 'sehr', 'mehr', 'dem', 'den', 'des',
            'wird', 'nach', 'beim', 'über', 'alle', 'als', 'hat', 'war'
        ]);
        const freq = {};
        recent.forEach(item => {
            ((item.title || '') + ' ' + (item.topic || '')).toLowerCase()
                .split(/[\s,!?.\-:]+/)
                .forEach(w => {
                    w = w.replace(/[^a-züöäß]/g, '');
                    if (w.length > 4 && !skip.has(w)) freq[w] = (freq[w] || 0) + 1;
                });
        });
        const topWords = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
        if (topWords.length > 0) {
            return topWords[Math.floor(Math.random() * topWords.length)];
        }
        return null;
    } catch {
        return null;
    }
}

/** Lädt den Empfehlungs-Feed (Kinderprofil: KiKA-Katalog; Standard: Verlauf + Themen-Mix) */
let _loadingRecommendations = false;
let _homeReqId = 0;
let _searchReqId = 0;

async function loadRecommendations() {
    _clearAutoRetry();
    const reqId = ++_homeReqId;
    _loadingRecommendations = true;
    showLoading(true);
    try {
        currentCategory = '';
        const isKids = getActiveProfile().isKids;
        const allCategories = ['Dokumentation', 'Spielfilm', 'Tatort', 'Reportage', 'Krimi',
                               'Terra X', 'Comedy', 'Natur', 'Kultur', 'Geschichte', 'Wissen'];

        let results = [];

        if (isKids) {
            // KiKA: zwei verschiedene Offsets parallel laden
            const offA = Math.floor(Math.random() * 5) * 30;
            const offB = offA + 30;
            const kidsPayload = (offset) => ({
                queries: [{ fields: ['channel'], query: 'KiKA' }],
                sortBy: 'timestamp', sortOrder: 'desc', future: true, offset, size: 100
            });
            const [settledA, settledB] = await Promise.allSettled([
                fetchMediathekWithRetry(kidsPayload(offA)),
                fetchMediathekWithRetry(kidsPayload(offB))
            ]);
            const dataA = settledA.status === 'fulfilled' ? settledA.value : null;
            const dataB = settledB.status === 'fulfilled' ? settledB.value : null;
            results = [...(dataA?.result?.results || []), ...(dataB?.result?.results || [])];
            results = filterKidsSafe(results);
        } else {
            // Standard: personalisierte Anfrage + zufällige Kategorie parallel
            const personalQuery = buildPersonalizedQuery();
            const usedCats = new Set();
            const pickCat = () => {
                let cat;
                do { cat = allCategories[Math.floor(Math.random() * allCategories.length)]; } while (usedCats.has(cat));
                usedCats.add(cat);
                return cat;
            };
            const catA = (personalQuery && Math.random() > 0.3) ? personalQuery : pickCat();
            const catB = pickCat();

            const makePayload = (q, offset = 0) => ({
                queries: [{ fields: ['title', 'topic', 'description'], query: q }],
                sortBy: 'timestamp', sortOrder: 'desc', future: true, offset, size: 100
            });

            const [settledA, settledB] = await Promise.allSettled([
                fetchMediathekWithRetry(makePayload(catA)),
                fetchMediathekWithRetry(makePayload(catB))
            ]);
            const dataA = settledA.status === 'fulfilled' ? settledA.value : null;
            const dataB = settledB.status === 'fulfilled' ? settledB.value : null;
            results = [...(dataA?.result?.results || []), ...(dataB?.result?.results || [])];
        }

        // Stale-Check: Wenn inzwischen eine Suche oder ein neueres Laden gestartet wurde, abbrechen!
        if (reqId !== _homeReqId || _searchInProgress || (currentQuery || '').trim()) {
            return;
        }

        // Stiller interner Fallback OHNE die Suchleiste auf "Dokumentation" zu überschreiben!
        if (results.length === 0) {
            try {
                const fallbackPayload = isKids
                    ? { queries: [{ fields: ['channel'], query: 'KiKA' }], sortBy: 'timestamp', sortOrder: 'desc', future: true, offset: 0, size: 100 }
                    : { queries: [{ fields: ['title', 'topic'], query: 'ARD' }], sortBy: 'timestamp', sortOrder: 'desc', future: true, offset: 0, size: 100 };
                const fb = await fetchMediathekWithRetry(fallbackPayload, 1, 8000);
                results = fb?.result?.results || [];
                if (isKids) results = filterKidsSafe(results);
            } catch (_) {}
        }

        if (reqId !== _homeReqId || _searchInProgress || (currentQuery || '').trim()) {
            return;
        }

        if (results.length > 0) {
            // Duplikate nach URL entfernen (beide Fetches können gleiche Items liefern)
            const seen = new Set();
            results = results.filter(item => {
                const key = item.url_video || `${item.title}_${item.timestamp}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

            // Serien-Einträge mischen, damit nicht eine einzige Serie alles dominiert
            const topicCount = {};
            const headList = [];
            const tailList = [];
            results.forEach(item => {
                const t = (item.topic || item.title || '').trim().toLowerCase();
                topicCount[t] = (topicCount[t] || 0) + 1;
                if (topicCount[t] <= 3) headList.push(item);
                else tailList.push(item);
            });
            results = [...headList, ...tailList];

            currentResults = results;
            originalResults = [...currentResults];
            displayResults();
            showLoading(false);
            return;
        }

        // Keine Treffer (z. B. offline): sauberen Fehlerstatus + 10s Auto-Retry zeigen
        showEmpty(true);
        if (emptyState) {
            const errTitle = typeof t === 'function' ? t('rec_error_title') : 'Empfehlungen konnten nicht geladen werden';
            const errSub   = typeof t === 'function' ? t('rec_error_sub') : 'Prüfe deine Internetverbindung oder suche direkt oben nach einem Titel.';
            const retryLbl = typeof t === 'function' ? t('err_retry_btn') : 'Erneut versuchen';
            emptyState.innerHTML = `
                <i class="fas fa-wifi" style="font-size:1.6rem;opacity:0.65;"></i>
                <h3>${_apiEscHtml(errTitle)}</h3>
                <p>${_apiEscHtml(errSub)}</p>
                <p id="autoRetryCountdown" style="font-size:0.84rem;color:var(--primary-color);margin-top:4px;"></p>
                <button class="btn-primary-inline" style="margin-top:12px;" id="recRetryNowBtn">
                    <i class="fas fa-redo"></i> ${_apiEscHtml(retryLbl)}
                </button>
            `;
            const rb = document.getElementById('recRetryNowBtn');
            if (rb) rb.addEventListener('click', () => { _clearAutoRetry(); loadDefaultContent(); });
            _startAutoRetryCountdown(10, () => loadDefaultContent(), 'autoRetryCountdown');
        }
    } catch (error) {
        console.warn('[API] Recommendations error:', error);
        if (reqId === _homeReqId && !_searchInProgress) {
            showEmpty(true);
            if (emptyState) {
                const errTitle = typeof t === 'function' ? t('err_load_title') : 'Fehler beim Laden';
                const errMsg   = typeof t === 'function' ? t('err_offline_msg') : 'Verbindung zur Mediathek fehlgeschlagen';
                const retryLbl = typeof t === 'function' ? t('err_retry_btn') : 'Erneut versuchen';
                emptyState.innerHTML = `
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>${_apiEscHtml(errTitle)}</h3>
                    <p>${_apiEscHtml(errMsg)} (${_apiEscHtml(error.message || 'Offline')}).</p>
                    <p id="autoRetryCountdown" style="font-size:0.84rem;color:var(--primary-color);margin-top:4px;"></p>
                    <button class="btn-primary-inline" style="margin-top:12px;" id="recErrRetryNowBtn">
                        <i class="fas fa-redo"></i> ${_apiEscHtml(retryLbl)}
                    </button>
                `;
                const rb = document.getElementById('recErrRetryNowBtn');
                if (rb) rb.addEventListener('click', () => { _clearAutoRetry(); loadDefaultContent(); });
                _startAutoRetryCountdown(10, () => loadDefaultContent(), 'autoRetryCountdown');
            }
        }
    } finally {
        if (reqId === _homeReqId) {
            _loadingRecommendations = false;
            if (!_searchInProgress) showLoading(false);
        }
    }
}

// ── Hauptsuche & Filter ───────────────────────────────────────────────────────

/** Führt eine Mediathek-Suche aus und zeigt die Ergebnisse auf der Startseite */
async function performSearch(query) {
    if (!query) return;

    if (typeof closeVideoModal === 'function') closeVideoModal();
    _clearAutoRetry();

    const reqId = ++_searchReqId;
    _homeReqId++; // invalidate any in-flight recommendation load
    _loadingRecommendations = false;
    _searchInProgress = true;
    currentQuery = query;
    currentCategory = query;
    currentOffset = 0;
    displayedResults = [];

    if (typeof navigateToPage === 'function') navigateToPage('home');
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('streamhub:search'));

    try {
        console.log('[API] Searching for:', query);

        const skipHistory = new Set(['Tatort', 'Dokumentation', 'Spielfilm', 'Nachrichten', 'Sport', 'Kinder', 'KiKA', 'Reportage']);
        if (!skipHistory.has(query)) {
            saveSearchQuery(query);
        }
        hideSearchHistoryDropdown();

        if (recentlyWatched) recentlyWatched.style.display = 'none';
        const homeLiveGrid = document.getElementById('homeLiveGrid');
        const tabRec = document.getElementById('tabRecommendations');
        const tabLive = document.getElementById('tabLive');
        if (homeLiveGrid) homeLiveGrid.style.display = 'none';
        if (videoGrid) {
            videoGrid.innerHTML = '';
            videoGrid.style.display = 'grid';
        }
        if (loadMore) loadMore.style.display = 'none';
        if (resultsCount) resultsCount.textContent = '';
        if (tabRec) tabRec.classList.add('active');
        if (tabLive) tabLive.classList.remove('active');
        if (searchInput) searchInput.value = query;
        if (sectionTitle) {
            sectionTitle.innerHTML = '<i class="fas fa-search"></i> ';
            sectionTitle.appendChild(document.createTextNode(query));
        }

        // YouTube & Playlists sofort parallel mitdurchsuchen (nicht erst nach Mediathek warten!)
        if (typeof _updateIntegratedYoutubeSearch === 'function') {
            _updateIntegratedYoutubeSearch(query, { reset: true });
        }

        showLoading(true);

        const qLower = query.trim().toLowerCase();
        const payload = (qLower === 'kinder' || qLower === 'kika')
            ? {
                queries: [{ fields: ['channel'], query: 'KiKA' }],
                sortBy: 'timestamp',
                sortOrder: 'desc',
                future: true,
                offset: 0,
                size: 200
            }
            : {
                queries: [{ fields: ['title', 'topic', 'description'], query }],
                sortBy: 'timestamp',
                sortOrder: 'desc',
                future: true,
                offset: 0,
                size: 200
            };

        const data = await fetchMediathekWithRetry(payload);
        if (reqId !== _searchReqId) return; // superseded by newer search

        let rawResults = data.result?.results || [];
        if (getActiveProfile().isKids) {
            rawResults = filterKidsSafe(rawResults);
        }
        currentResults = rawResults;
        originalResults = [...currentResults];

        window.scrollTo({ top: 0, behavior: 'instant' });
        const mc = document.querySelector('.main-content');
        if (mc) mc.scrollTop = 0;

        if (currentResults.length === 0) {
            const typo = (typeof findTypoSuggestion === 'function') ? findTypoSuggestion(query) : null;
            const ytState = (typeof _ytIntegratedState !== 'undefined') ? _ytIntegratedState : null;
            const ytPendingOrHas = Boolean(ytState && (ytState.loading || ytState.videos.length > 0 || ytState.playlists.length > 0));
            if (ytPendingOrHas) {
                showEmpty(false);
            } else {
                showEmpty(true);
                if (emptyState) {
                    const noResTxt = typeof t === 'function' ? t('search_no_mediathek') : 'Keine Treffer für';
                    const subTxt = typeof t === 'function' ? t('search_no_mediathek_sub') : 'Versuche einen anderen Suchbegriff oder prüfe die Rechtschreibung.';
                    const dymTxt = typeof t === 'function' ? t('search_did_you_mean') : 'Meintest du';
                    const typoHtml = typo
                        ? `<div class="yt-did-you-mean" style="justify-content:center;margin-top:14px;">
                               <i class="fas fa-magic" style="color:#818cf8;"></i> ${dymTxt}
                               <button type="button" id="searchTypoRetryBtn">${_apiEscHtml(typo)}</button>?
                           </div>`
                        : '';
                    emptyState.innerHTML = `
                        <i class="fas fa-search" style="font-size:1.6rem;opacity:0.65;"></i>
                        <h3>${noResTxt} „${_apiEscHtml(query)}“</h3>
                        <p>${subTxt}</p>
                        ${typoHtml}
                    `;
                    const typoBtn = document.getElementById('searchTypoRetryBtn');
                    if (typoBtn && typo) typoBtn.addEventListener('click', () => performSearch(typo));
                }
            }
            if (typeof _syncSearchSourceView === 'function') _syncSearchSourceView();
        } else {
            showEmpty(false);
            displayResults();
            if (typeof _syncSearchSourceView === 'function') _syncSearchSourceView();
        }
    } catch (error) {
        if (reqId !== _searchReqId) return;
        console.error('[API] Search error:', error);
        showEmpty(true);
        if (emptyState) {
            const errTitle = typeof t === 'function' ? t('err_load_title') : 'Fehler beim Laden';
            const errMsg   = typeof t === 'function' ? t('err_offline_msg') : 'Verbindung zur Mediathek fehlgeschlagen';
            const retryLbl = typeof t === 'function' ? t('err_retry_btn') : 'Erneut versuchen';
            emptyState.innerHTML = `
                <i class="fas fa-exclamation-triangle"></i>
                <h3>${_apiEscHtml(errTitle)}</h3>
                <p>${_apiEscHtml(errMsg)} (${_apiEscHtml(error.message || 'Offline')}).</p>
                <p id="autoRetryCountdown" style="font-size:0.84rem;color:var(--primary-color);margin-top:4px;"></p>
                <button class="btn-primary-inline" style="margin-top:12px;" id="searchErrorRetryBtn">
                    <i class="fas fa-redo"></i> ${_apiEscHtml(retryLbl)}
                </button>
            `;
            const retryBtn = document.getElementById('searchErrorRetryBtn');
            if (retryBtn) retryBtn.addEventListener('click', () => { _clearAutoRetry(); performSearch(query); });
            _startAutoRetryCountdown(10, () => performSearch(query), 'autoRetryCountdown');
        }
    } finally {
        if (reqId === _searchReqId) {
            showLoading(false);
            _searchInProgress = false;
        }
    }
}

/** Wendet Sender-, Genre-, Längen-, Hörfassungs- und Sortier-Filter auf die Ergebnisse an */
function applyFilters() {
    const channel = document.getElementById('channelFilter')?.value;
    const genre = document.getElementById('genreFilter')?.value;
    const minDuration = parseInt(document.getElementById('durationFilter')?.value || '0', 10);
    const sortBy = document.getElementById('sortFilter')?.value;

    let filtered = [...(originalResults.length > 0 ? originalResults : currentResults)];

    if (channel) {
        filtered = filtered.filter(item => item.channel === channel);
    }

    if (genre) {
        const sg = genre.toLowerCase();
        filtered = filtered.filter(item =>
            (item.title || '').toLowerCase().includes(sg) ||
            (item.topic || '').toLowerCase().includes(sg) ||
            (item.description || '').toLowerCase().includes(sg)
        );
    }

    if (minDuration > 0) {
        filtered = filtered.filter(item => Math.round(item.duration / 60) >= minDuration);
    }

    const hideAD = document.getElementById('hideAudioDescriptionToggle')?.checked;
    if (hideAD) {
        filtered = filtered.filter(item => !isAudioDescription(item));
    }

    if (sortBy === 'duration') {
        filtered.sort((a, b) => b.duration - a.duration);
    } else if (sortBy === 'title') {
        filtered.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'episode') {
        const extractEpisode = (title) => {
            const sxex = title.match(/S(\d+)E(\d+)/i);
            if (sxex) return parseInt(sxex[1], 10) * 1000 + parseInt(sxex[2], 10);
            const sf = title.match(/Staffel\s*(\d+).*?Folge\s*(\d+)/i);
            if (sf) return parseInt(sf[1], 10) * 1000 + parseInt(sf[2], 10);
            const folge = title.match(/(?:Folge|Episode|Ep\.?)\s*(\d+)/i);
            if (folge) return parseInt(folge[1], 10);
            const dot = title.match(/^(\d+)\.\s/);
            if (dot) return parseInt(dot[1], 10);
            const paren = title.match(/\((\d+)\)/);
            if (paren) return parseInt(paren[1], 10);
            const dash = title.match(/^(\d{1,3})\s*-\s/);
            if (dash) return parseInt(dash[1], 10);
            const staffel = title.match(/Staffel\s*(\d+)/i);
            if (staffel) return parseInt(staffel[1], 10) * 1000;
            const any = title.match(/\d+/);
            return any ? parseInt(any[0], 10) : 0;
        };
        filtered.sort((a, b) => {
            const diff = extractEpisode(a.title) - extractEpisode(b.title);
            return diff !== 0 ? diff : a.title.localeCompare(b.title);
        });
    } else if (sortBy === 'date') {
        filtered.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }

    currentResults = filtered;
    currentOffset = 0;
    displayedResults = [];
    if (videoGrid) videoGrid.innerHTML = '';

    if (filtered.length === 0) {
        showEmpty(true);
        if (emptyState) {
            emptyState.innerHTML = `
                <i class="fas fa-filter"></i>
                <h3>Keine Ergebnisse</h3>
                <p>Keine Videos mit diesen Filtern gefunden. Versuche andere Filter.</p>
            `;
        }
    } else {
        showEmpty(false);
        displayResults();
    }

    if (filterSidebar) filterSidebar.classList.remove('active');
}

// ── TMDB API-Integration ──────────────────────────────────────────────────────

/** Verfeinert generische Serientitel anhand von Episoden-Beschreibungen für TMDB */
function findBestSeriesSearchQuery(seriesName, episodes = []) {
    if (!seriesName) return '';
    if (!episodes || episodes.length === 0) return seriesName;

    for (const ep of episodes.slice(0, 15)) {
        const combo = `${(ep.title || '').trim()} ${(ep.description || '').trim()}`;
        if (/^mako$/i.test(seriesName) || /^mako\b/i.test(seriesName)) {
            if (/meerjungfrau/i.test(combo)) return 'Mako - Einfach Meerjungfrau';
        }
        if (/^h2o$/i.test(seriesName) || /^h2o\b/i.test(seriesName)) {
            if (/meerjungfrau/i.test(combo)) return 'H2O - Plötzlich Meerjungfrau';
        }
        if (/robin\s*hood/i.test(seriesName)) {
            if (ep.channel === 'KiKA' || /sherwood|schlitzohr/i.test(combo)) {
                return 'Robin Hood - Schlitzohr von Sherwood';
            }
        }
        if (/musketiere/i.test(seriesName) && /drei musketiere/i.test(combo)) {
            return 'Die drei Musketiere';
        }
    }
    return seriesName;
}

/** Sucht eine Serie auf TMDB mit Kontext-Gewichtung (z. B. Kinder-Genre-Boost) */
async function searchTMDBSeries(seriesName, sampleItem = null) {
    TMDB_API_KEY = localStorage.getItem('tmdbApiKey') || '';
    if (!TMDB_API_KEY || !seriesName) return null;

    const channel = sampleItem ? (sampleItem.channel || '') : '';
    const isKidsContext = (typeof getActiveProfile === 'function' && getActiveProfile().isKids) ||
        channel === 'KiKA' ||
        (sampleItem && sampleItem.duration && sampleItem.duration <= 1200);

    const cacheKey = `search_${seriesName.toLowerCase()}_${isKidsContext ? 'kids' : 'all'}`;
    if (tmdbSeriesCache.has(cacheKey)) return tmdbSeriesCache.get(cacheKey);

    const cleanSpace = seriesName.replace(/[\-–—:_]/g, ' ').replace(/\s+/g, ' ').trim();
    const cleanNoBrackets = cleanSpace.replace(/\s*[\(\[].*?[\)\]]/g, '').trim();
    const firstWord = cleanNoBrackets.split(' ')[0] || '';
    const queries = [cleanSpace, cleanNoBrackets, seriesName.trim()];
    if (firstWord.length >= 3 && firstWord !== cleanNoBrackets) queries.push(firstWord);

    const uniqueQueries = queries.filter((q, idx, arr) => q && q.length >= 2 && arr.indexOf(q) === idx);
    const candidatesMap = new Map();

    for (const q of uniqueQueries) {
        try {
            const url = `${TMDB_BASE_URL}/search/tv?api_key=${TMDB_API_KEY}&language=de-DE&query=${encodeURIComponent(q)}`;
            const response = await fetch(url);
            if (response.ok) {
                const data = await response.json();
                (data.results || []).forEach(r => {
                    if (r && r.id && !candidatesMap.has(r.id)) candidatesMap.set(r.id, r);
                });
            }
        } catch (e) {}
    }

    const candidates = Array.from(candidatesMap.values());
    if (candidates.length === 0) return null;

    const scoreCandidate = (candidate) => {
        const clean = s => (s || '').toLowerCase()
            .replace(/[–—:\-_,!?.\'\"\(\)\[\]\/]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        const qClean = clean(seriesName);
        const nameClean = clean(candidate.name);
        const origClean = clean(candidate.original_name);

        if (nameClean === qClean || origClean === qClean) return 1.0;

        if (nameClean.startsWith(qClean) || origClean.startsWith(qClean) || qClean.startsWith(nameClean)) {
            let s = 0.85;
            if (isKidsContext && candidate.genre_ids &&
                (candidate.genre_ids.includes(16) || candidate.genre_ids.includes(10762) ||
                 candidate.genre_ids.includes(10751) || candidate.genre_ids.includes(10765))) {
                s += 0.15;
            }
            return Math.min(1.0, s);
        }

        const stopWords = new Set(['die', 'der', 'das', 'und', 'von', 'mit', 'im', 'in', 'aus', 'auf', 'zu', 'ein', 'eine', 'einer', 'eines']);
        const qWords = qClean.split(' ').filter(w => w.length > 1 && !stopWords.has(w));
        const cWords = `${nameClean} ${origClean}`.split(' ').filter(w => w.length > 1);
        if (qWords.length === 0 || cWords.length === 0) return 0;

        let matchedWords = 0;
        qWords.forEach(qw => {
            if (cWords.some(cw => cw === qw || (qw.length >= 4 && cw.includes(qw)))) matchedWords++;
        });
        const overlap = matchedWords / qWords.length;
        if (overlap < 0.5) return 0;

        let score = overlap * 0.8;
        if (isKidsContext) {
            if (candidate.genre_ids &&
                (candidate.genre_ids.includes(16) || candidate.genre_ids.includes(10762) ||
                 candidate.genre_ids.includes(10751) || candidate.genre_ids.includes(10765))) {
                score += 0.15;
            }
            if (candidate.first_air_date) {
                const year = parseInt(candidate.first_air_date.split('-')[0], 10);
                if (year < 1980 && !qClean.includes('1970')) score -= 0.4;
            }
        }
        return Math.min(1.0, score);
    };

    let bestMatch = null;
    let highestScore = 0;
    candidates.forEach(cand => {
        const s = scoreCandidate(cand);
        if (s > highestScore) { highestScore = s; bestMatch = cand; }
    });

    if (bestMatch && highestScore >= 0.6) {
        tmdbSeriesCache.set(cacheKey, bestMatch);
        return bestMatch;
    }
    return null;
}

/** Holt Detailinformationen zu einer TMDB-Serie (mit Cache) */
async function getTMDBSeriesDetails(seriesId) {
    TMDB_API_KEY = localStorage.getItem('tmdbApiKey') || '';
    if (!TMDB_API_KEY) return null;

    const cacheKey = `details_${seriesId}`;
    if (tmdbSeriesCache.has(cacheKey)) return tmdbSeriesCache.get(cacheKey);

    try {
        const url = `${TMDB_BASE_URL}/tv/${seriesId}?api_key=${TMDB_API_KEY}&language=de-DE`;
        const response = await fetch(url);
        if (!response.ok) return null;
        const data = await response.json();
        tmdbSeriesCache.set(cacheKey, data);
        return data;
    } catch {
        return null;
    }
}

function getTMDBPosterURL(posterPath, size = 'w500') {
    if (!posterPath) return null;
    return `${TMDB_IMAGE_BASE}/${size}${posterPath}`;
}

function getTMDBBackdropURL(backdropPath, size = 'w1280') {
    if (!backdropPath) return null;
    return `${TMDB_IMAGE_BASE}/${size}${backdropPath}`;
}

// ── Trailer-Suche (TMDB / YouTube-Fallback) ───────────────────────────────────

/** Ermittelt einen einbettbaren YouTube-Trailer über TMDB (bevorzugt Sprache & offizielle Quelle) */
async function fetchTrailerUrl(title, channel) {
    TMDB_API_KEY = localStorage.getItem('tmdbApiKey') || TMDB_API_KEY || '';
    if (!TMDB_API_KEY || TMDB_API_KEY === 'YOUR_API_KEY_HERE') return 'youtube_search';

    const localeMap = { de: 'de-DE', en: 'en-US', fr: 'fr-FR', es: 'es-ES', it: 'it-IT' };
    const uiLang = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de';
    const tmdbLang = localeMap[uiLang] || 'de-DE';

    try {
        const cleanTitle = _cleanTitleForTmdb(title);

        const _bestMatch = (results, nameKey) => {
            if (!results || results.length === 0) return null;
            const scored = results.map(r => ({ r, score: _titleSimilarity(cleanTitle, r[nameKey] || '') }));
            scored.sort((a, b) => b.score - a.score);
            if (scored[0].score > 0) return scored[0].r;
            const words = cleanTitle.toLowerCase().split(/\s+/).filter(w => w.length > 3);
            return results.find(r => words.some(w => (r[nameKey] || '').toLowerCase().includes(w))) || null;
        };

        let id = null;
        let isTV = true;

        let res = await fetch(`${TMDB_BASE_URL}/search/tv?api_key=${TMDB_API_KEY}&language=${tmdbLang}&query=${encodeURIComponent(cleanTitle)}`);
        let data = await res.json();
        const tvMatch = _bestMatch(data.results, 'name');
        if (tvMatch) id = tvMatch.id;

        if (!id) {
            res = await fetch(`${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&language=${tmdbLang}&query=${encodeURIComponent(cleanTitle)}`);
            data = await res.json();
            const movieMatch = _bestMatch(data.results, 'title');
            if (movieMatch) { id = movieMatch.id; isTV = false; }
        }

        if (!id) return 'youtube_search';

        const typeStr = isTV ? 'tv' : 'movie';
        const pickBest = (list) => {
            const yt = (list || []).filter(v => v.site === 'YouTube' && v.key && !/shorts/i.test(v.name || ''));
            return (
                yt.find(v => v.type === 'Trailer' && v.official) ||
                yt.find(v => v.type === 'Trailer') ||
                yt.find(v => v.type === 'Teaser' && v.official) ||
                yt.find(v => v.type === 'Teaser') ||
                null
            );
        };

        // 1) Active UI language
        res = await fetch(`${TMDB_BASE_URL}/${typeStr}/${id}/videos?api_key=${TMDB_API_KEY}&language=${tmdbLang}`);
        data = await res.json();
        let youtubeTrailer = pickBest(data.results);

        // 2) Fallback: English official trailer, then any language
        if (!youtubeTrailer && tmdbLang !== 'en-US') {
            res = await fetch(`${TMDB_BASE_URL}/${typeStr}/${id}/videos?api_key=${TMDB_API_KEY}&language=en-US`);
            data = await res.json();
            youtubeTrailer = pickBest(data.results);
        }
        if (!youtubeTrailer) {
            res = await fetch(`${TMDB_BASE_URL}/${typeStr}/${id}/videos?api_key=${TMDB_API_KEY}`);
            data = await res.json();
            youtubeTrailer = pickBest(data.results);
        }

        return youtubeTrailer
            ? `https://www.youtube-nocookie.com/embed/${youtubeTrailer.key}?autoplay=1`
            : 'youtube_search';
    } catch (e) {
        console.error('[API] fetchTrailerUrl error:', e);
        return 'youtube_search';
    }
}

// ── Abonnement-Update-Prüfung ─────────────────────────────────────────────────

/** Prüft einmal pro Sitzung alle Abos auf neue Sendungen und zeigt das Benachrichtigungsbanner */
async function checkAbosForNewContent() {
    const abos = getAbos();
    if (abos.length === 0) return;

    const banner = document.getElementById('aboNotifications');
    if (window._abosChecked) return;
    window._abosChecked = true;

    const results = [];
    for (const abo of abos) {
        try {
            const url = `https://mediathekviewweb.de/api/query?queries=%5B%7B%22fields%22%3A%5B%22title%22%2C%22topic%22%5D%2C%22query%22%3A%22${encodeURIComponent(abo.term)}%22%7D%5D&sortBy=timestamp&sortOrder=desc&future=false&offset=0&size=3`;
            const res = await fetch(url);
            const data = await res.json();
            const items = data.result?.results || [];
            if (items.length === 0) continue;

            const newest = items[0];
            const newestTs = newest.timestamp || 0;
            const lastSeen = abo.lastSeen || 0;

            if (newestTs > lastSeen) {
                results.push({ term: abo.term, count: items.length, title: newest.title });
            }
            abo.lastSeen = newestTs;
        } catch { /* Netzwerkfehler pro Abo ignorieren */ }
    }

    saveAbos(abos);

    if (results.length > 0 && banner) {
        banner.style.display = 'flex';
        banner.innerHTML = '';
        results.forEach(r => {
            const div = document.createElement('div');
            div.className = 'abo-notification-banner';
            div.innerHTML = `
                <i class="fas fa-bell"></i>
                <span>Neu bei <strong>"${_apiEscHtml(r.term)}"</strong>: ${Number(r.count) || 0} neue Inhalte — z.B. „${_apiEscHtml(r.title)}"</span>
            `;
            banner.appendChild(div);
        });
    }
}


// ── P1: In-App Update Checker ─────────────────────────────────────────────────

function _compareSemver(a, b) {
    const pa = String(a || '').replace(/^v/i, '').split(/[.+-]/).map(x => parseInt(x, 10) || 0);
    const pb = String(b || '').replace(/^v/i, '').split(/[.+-]/).map(x => parseInt(x, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
        const na = pa[i] || 0;
        const nb = pb[i] || 0;
        if (na > nb) return 1;
        if (na < nb) return -1;
    }
    return 0;
}

async function _fetchLatestGithubRelease() {
    const urls = [
        'https://api.github.com/repos/brawllaunchchannel22/streamhub/releases/latest',
        'https://api.github.com/repos/brawllaunchchannel22/streamhub/releases?per_page=1'
    ];
    for (const url of urls) {
        try {
            let data = null;
            if (window.AndroidNativeTheme?.fetchUrl && typeof _fetchUrlAndroid === 'function') {
                const raw = await _fetchUrlAndroid(url);
                if (raw) data = JSON.parse(raw);
            } else {
                const res = await fetch(url, {
                    headers: { Accept: 'application/vnd.github+json' },
                    signal: AbortSignal.timeout(10000)
                });
                if (!res.ok) continue;
                data = await res.json();
            }
            const rel = Array.isArray(data) ? data[0] : data;
            if (rel && rel.tag_name) return rel;
        } catch (_) {}
    }
    return null;
}

async function checkForUpdate(silent = false) {
    if (silent && localStorage.getItem('streamhub_auto_update_check') !== 'true') return;
    const btn = document.getElementById('checkUpdateBtn');
    const spinner = document.getElementById('updateSpinner');
    const statusText = document.getElementById('updateStatusText');
    const availableBox = document.getElementById('updateAvailableBox');
    if (!silent && btn) btn.disabled = true;
    if (!silent && spinner) spinner.style.display = 'inline';
    if (!silent && availableBox) availableBox.style.display = 'none';
    try {
        const data = await _fetchLatestGithubRelease();
        if (!data) throw new Error('Kein Release erreichbar');
        const latestTag = String(data.tag_name || '').replace(/^v/i, '').trim();
        const currentVer = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '3.1.4';
        const curVerEl = document.getElementById('updateCurrentVersion');
        if (curVerEl) curVerEl.textContent = currentVer;
        const isNewer = latestTag && _compareSemver(latestTag, currentVer) > 0;
        if (isNewer) {
            const apkAsset = (data.assets || []).find(a => (a.name || '').endsWith('.apk'));
            const downloadUrl = apkAsset ? apkAsset.browser_download_url : (data.html_url || 'https://github.com/brawllaunchchannel22/streamhub/releases/latest');
            const openUrl = data.html_url || downloadUrl;
            const newVerEl = document.getElementById('updateNewVersion');
            if (newVerEl) newVerEl.textContent = 'v' + latestTag;
            const cl = data.body ? data.body.substring(0, 400) + (data.body.length > 400 ? '…' : '') : '';
            const clEl = document.getElementById('updateChangelog');
            if (clEl) clEl.textContent = cl;
            if (availableBox) availableBox.style.display = 'block';
            if (statusText) statusText.innerHTML = 'Update verfügbar! Aktuelle Version: <strong>' + currentVer + '</strong> → Neu: <strong>v' + latestTag + '</strong>';
            const dlBtn = document.getElementById('downloadUpdateBtn');
            if (dlBtn) {
                dlBtn.onclick = () => {
                    const isAndroid = /android/i.test(navigator.userAgent) || typeof Capacitor !== 'undefined';
                    const target = (isAndroid && apkAsset) ? downloadUrl : openUrl;
                    if (window.electronAPI?.openExternal) window.electronAPI.openExternal(target);
                    else window.open(target, '_blank');
                };
            }
            // Push-Benachrichtigung auf Android (nur 1x pro Release-Tag automatisch)
            const notifiedKey = 'streamhub_last_notified_ver';
            const alreadyNotified = silent && localStorage.getItem(notifiedKey) === latestTag;
            if (!alreadyNotified) {
                try { localStorage.setItem(notifiedKey, latestTag); } catch (_) {}
                if (typeof showNotification === 'function') {
                    showNotification(`🆕 StreamHub v${latestTag} ist verfügbar!`, 'info', {
                        text: 'Öffnen',
                        callback: () => {
                            const isAndroid = /android/i.test(navigator.userAgent) || typeof Capacitor !== 'undefined';
                            const target = (isAndroid && apkAsset) ? downloadUrl : openUrl;
                            if (window.electronAPI?.openExternal) window.electronAPI.openExternal(target);
                            else window.open(target, '_blank');
                        }
                    });
                }
                if (window.AndroidNativeTheme?.showUpdateNotification) {
                    try {
                        window.AndroidNativeTheme.showUpdateNotification(
                            `StreamHub v${latestTag} verfügbar`,
                            'Tippen, um die neueste Version herunterzuladen.',
                            apkAsset ? downloadUrl : openUrl
                        );
                    } catch (_) {}
                }
            }
        } else if (!silent) {
            const ghInfo = latestTag ? ` — GitHub-Release: v${latestTag}` : '';
            if (statusText) statusText.innerHTML = '✅ Du verwendest die aktuellste Version (<strong>' + currentVer + '</strong>' + ghInfo + ').';
            if (availableBox) availableBox.style.display = 'none';
        }
    } catch (e) {
        if (!silent && statusText) statusText.innerHTML = '⚠️ Update-Prüfung fehlgeschlagen: ' + (e.message || e);
        console.warn('[update] checkForUpdate error:', e);
    } finally {
        if (!silent && btn) btn.disabled = false;
        if (!silent && spinner) spinner.style.display = 'none';
    }
}
if (typeof window !== 'undefined') window.checkForUpdate = checkForUpdate;

console.log('[api.js] loaded');
