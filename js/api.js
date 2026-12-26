/**
 * ============================================================================
 * StreamHub — API-Anfragen, Suche, Filter, TMDB & EPG (js/api.js)
 * ============================================================================
 * Kapselt alle externen Netzwerk-Abfragen:
 *  - MediathekViewWeb Such-API & Empfehlungen ("Für dich empfohlen")
 *  - Erweiterte Filter- & Sortierlogik
 *  - TMDB-Serien-/Episoden-Metadaten & Trailer-Suche
 *  - EPG ("Jetzt im TV") über xmltv.se
 *  - Abonnement-Benachrichtigungen auf neue Sendungen
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, profiles.js
 */

'use strict';

// ── Empfehlungen & Personalisierte Startseite ───────────────────────────────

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
async function loadRecommendations() {
    if (_loadingRecommendations) return;
    _loadingRecommendations = true;
    showLoading(true);
    try {
        currentCategory = '';
        const isKids = getActiveProfile().isKids;
        const allCategories = ['Dokumentation', 'Spielfilm', 'Tatort', 'Reportage', 'Krimi',
                               'Terra X', 'Comedy', 'Natur', 'Kultur', 'Geschichte', 'Wissen', 'Krimi'];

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
            // Aber: max. 3 pro Topic in headList (vorher 2) → bessere Serien-Erkennung bei groupAllResults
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
            return;
        }
    } catch (error) {
        console.warn('[API] Recommendations error:', error);
    } finally {
        _loadingRecommendations = false;
        showLoading(false);
    }

    const fallbackCategory = getActiveProfile().isKids ? 'KiKA' : 'Dokumentation';
    await performSearch(fallbackCategory);
}

// ── Hauptsuche & Filter ───────────────────────────────────────────────────────

/** Führt eine Mediathek-Suche aus und zeigt die Ergebnisse auf der Startseite */
async function performSearch(query) {
    if (!query) return;

    if (typeof closeVideoModal === 'function') closeVideoModal();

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
        if (sectionTitle) sectionTitle.innerHTML = `<i class="fas fa-search"></i> ${query}`;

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
                               <button type="button" onclick="performSearch('${String(typo).replace(/'/g, "\\'")}')">${typo}</button>?
                           </div>`
                        : '';
                    emptyState.innerHTML = `
                        <i class="fas fa-search" style="font-size:1.6rem;opacity:0.65;"></i>
                        <h3>${noResTxt} „${query}“</h3>
                        <p>${subTxt}</p>
                        ${typoHtml}
                    `;
                }
            }
            if (typeof _syncSearchSourceView === 'function') _syncSearchSourceView();
        } else {
            showEmpty(false);
            displayResults();
            if (typeof _syncSearchSourceView === 'function') _syncSearchSourceView();
        }
    } catch (error) {
        console.error('[API] Search error:', error);
        showEmpty(true);
        if (emptyState) {
            const safeQuery = String(query || '').replace(/'/g, "\\'");
            emptyState.innerHTML = `
                <i class="fas fa-exclamation-triangle"></i>
                <h3>Fehler beim Laden</h3>
                <p>Verbindung zur Mediathek fehlgeschlagen (${error.message || 'Netzwerkfehler'}).</p>
                <button class="btn-primary-inline" style="margin-top:12px;" onclick="performSearch('${safeQuery}')">
                    <i class="fas fa-redo"></i> Erneut versuchen
                </button>
            `;
        }
    } finally {
        showLoading(false);
        _searchInProgress = false;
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
                <span>Neu bei <strong>"${r.term}"</strong>: ${r.count} neue Inhalte — z.B. „${r.title}"</span>
            `;
            banner.appendChild(div);
        });
    }
}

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
    try {
        return new Intl.DateTimeFormat('de-DE', {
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
                window.AndroidNativeTheme.fetchUrl(reqId, url, 'StreamHub/3.1.2');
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
    const zdfUrl = `https://api.zdf.de/cmdm/epg/broadcasts?tvServices=ZDF,ZDFneo,ZDFinfo&from=${encodeURIComponent(fmtUtc(fromUtc))}&to=${encodeURIComponent(fmtUtc(toUtc))}&limit=200`;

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

console.log('[api.js] loaded');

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
        const currentVer = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '3.1.2';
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
