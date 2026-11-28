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
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('streamhub:home'));
        const isKids = getActiveProfile().isKids;
        if (sectionTitle) {
            const titleHtml = isKids
                ? '<i class="fas fa-child" style="color:#10b981;"></i> Für dich empfohlen (Kinder-Modus)'
                : '<i class="fas fa-fire"></i> Für dich empfohlen';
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
        if (searchInput) searchInput.value = query;
        if (sectionTitle) sectionTitle.innerHTML = `<i class="fas fa-search"></i> ${query}`;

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

        if (currentResults.length === 0) showEmpty(true);
        else displayResults();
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

/** Ermittelt einen einbettbaren YouTube-Trailer über TMDB (oder gibt 'youtube_search' zurück) */
async function fetchTrailerUrl(title, channel) {
    TMDB_API_KEY = localStorage.getItem('tmdbApiKey') || TMDB_API_KEY || '';
    if (!TMDB_API_KEY || TMDB_API_KEY === 'YOUR_API_KEY_HERE') return 'youtube_search';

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

        let res = await fetch(`${TMDB_BASE_URL}/search/tv?api_key=${TMDB_API_KEY}&language=de-DE&query=${encodeURIComponent(cleanTitle)}`);
        let data = await res.json();
        const tvMatch = _bestMatch(data.results, 'name');
        if (tvMatch) id = tvMatch.id;

        if (!id) {
            res = await fetch(`${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&language=de-DE&query=${encodeURIComponent(cleanTitle)}`);
            data = await res.json();
            const movieMatch = _bestMatch(data.results, 'title');
            if (movieMatch) { id = movieMatch.id; isTV = false; }
        }

        if (!id) return 'youtube_search';

        const typeStr = isTV ? 'tv' : 'movie';
        res = await fetch(`${TMDB_BASE_URL}/${typeStr}/${id}/videos?api_key=${TMDB_API_KEY}&language=de-DE`);
        data = await res.json();
        let videos = data.results || [];

        if (videos.length === 0) {
            res = await fetch(`${TMDB_BASE_URL}/${typeStr}/${id}/videos?api_key=${TMDB_API_KEY}`);
            data = await res.json();
            videos = data.results || [];
        }

        const youtubeTrailer =
            videos.find(v => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
            videos.find(v => v.site === 'YouTube' && v.type === 'Trailer') ||
            videos.find(v => v.site === 'YouTube' && v.type === 'Teaser');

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

/**
 * TVSpielfilm-Sender-ID-Mapping (channel.name → TVS-API-ID)
 * API: https://live.tvspielfilm.de/static/broadcast/list/{ID}/{YYYY-MM-DD}
 */
const TVS_CHANNEL_IDS = {
    'Das Erste HD':  'DASERSTE',
    'ZDF HD':        'ZDF',
    'ONE HD':        'ARDONE',
    'Phoenix HD':    'PHOENIX',
    'ARD alpha':     'ARDALPHA',
    'KiKA HD':       'KIKA',
    'tagesschau24':  'TAGESSCHAU24',
    'ZDFneo':        'ZDFNEO',
    'ZDFinfo':       'ZDFINFO',
    '3sat HD':       '3SAT',
    'ARTE Deutsch':  'ARTE',
    'BR Fernsehen':  'BR',
    'hr-fernsehen':  'HR',
    'MDR Sachsen':   'MDR',
    'NDR Fernsehen': 'NDR',
    'SWR BW HD':     'SWR',
    'WDR HD':        'WDR',
    'rbb Fernsehen': 'RBB-B'
};

/** CORS-freier HTTP-GET über native Android-Bridge (Fallback: browser fetch) */
function _fetchJsonCorsFree(url, userAgent) {
    return new Promise((resolve) => {
        if (typeof window !== 'undefined' && window.AndroidNativeTheme && typeof window.AndroidNativeTheme.fetchUrl === 'function') {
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
                        const text = new TextDecoder('utf-8').decode(bytes);
                        cb(JSON.parse(text));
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
                window.AndroidNativeTheme.fetchUrl(reqId, url, userAgent || 'StreamHub/3.0.8');
            } catch { clearTimeout(timer); resolve(null); }
        } else {
            fetch(url, {
                signal: AbortSignal.timeout(8000),
                headers: userAgent ? { 'User-Agent': userAgent } : {}
            })
                .then(r => r.ok ? r.json() : null)
                .then(resolve)
                .catch(() => resolve(null));
        }
    });
}

/** Lädt das aktuelle TV-Programm über TV Spielfilm (öffentlich, kein API-Key) */
async function loadEPG(silent = false) {
    const epgContainer = document.getElementById('liveEpgContainer');
    if (!silent && !epgContainer) return;

    if (!silent && epgContainer) {
        epgContainer.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;padding:0.5rem 0;"><i class="fas fa-spinner fa-spin"></i> Lade Programm...</p>';
    }

    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const nowSec = Math.floor(now.getTime() / 1000);

    // TV Spielfilm Android-User-Agent (nötig für die inoffizielle API)
    const TVS_UA = 'okhttp/4.9.2';

    const channelNames = Object.keys(TVS_CHANNEL_IDS);

    /**
     * Extrahiert Unix-Sekunden-Timestamp aus einem TVS-Broadcast-Objekt.
     * TVS verwendet unterschiedliche Feldnamen je nach API-Version.
     */
    function _tvsTime(p, startOrEnd) {
        if (startOrEnd === 'start') {
            const v = p.timestart ?? p.start_time ?? p.startTime ?? p.start ?? p.from ?? null;
            if (v === null) return 0;
            const n = Number(v);
            // Wenn Millisekunden (> Jahr 2000 in ms), umrechnen
            return n > 1e12 ? Math.floor(n / 1000) : n;
        } else {
            const v = p.timeend ?? p.end_time ?? p.endTime ?? p.end ?? p.to ?? null;
            if (v === null) return 0;
            const n = Number(v);
            return n > 1e12 ? Math.floor(n / 1000) : n;
        }
    }

    const fetched = await Promise.allSettled(channelNames.map(async (chName) => {
        const tvsId = TVS_CHANNEL_IDS[chName];
        const url = `https://live.tvspielfilm.de/static/broadcast/list/${tvsId}/${todayStr}`;
        const data = await _fetchJsonCorsFree(url, TVS_UA);
        if (!data) return null;

        // TVS antwortet mit: { broadcasts: [...] } oder direkt Array oder { data: [...] }
        let list = Array.isArray(data) ? data
                 : (data.broadcasts || data.items || data.data || data.result || []);
        // Manchmal ist es ein Objekt mit einem einzigen Array-Wert
        if (!Array.isArray(list)) {
            const vals = Object.values(data).find(v => Array.isArray(v));
            list = vals || [];
        }
        if (!list.length) {
            console.warn(`[EPG] ${chName}: Leere Liste. Rohdaten:`, JSON.stringify(data).slice(0, 200));
            return null;
        }

        // Finde laufende Sendung
        const current = list.find(p => {
            const s = _tvsTime(p, 'start');
            const e = _tvsTime(p, 'end');
            return s > 0 && e > 0 && nowSec >= s && nowSec < e;
        });

        if (!current) {
            // Debug: Ersten Eintrag loggen um Feldnamen zu sehen
            console.warn(`[EPG] ${chName}: Keine laufende Sendung gefunden. Erstes Item:`, JSON.stringify(list[0]).slice(0, 300));
            return null;
        }

        const currentIdx = list.indexOf(current);
        const next = list[currentIdx + 1] || null;
        return { chName, current, next };
    }));

    const pad2 = n => String(n).padStart(2, '0');
    const unixToTime = (sec) => {
        if (!sec) return '';
        const d = new Date(Number(sec) * 1000);
        return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    };

    let rows = '';
    let fetchedAny = false;

    for (const item of fetched) {
        if (item.status !== 'fulfilled' || !item.value) continue;
        const { chName, current, next } = item.value;
        fetchedAny = true;

        const nowTitle  = current.title || current.name || current.show_title || current.showTitle || '';
        const nowStart  = _tvsTime(current, 'start');
        const nowEnd    = _tvsTime(current, 'end');
        const nextTitle = next ? (next.title || next.name || next.show_title || next.showTitle || '') : '';
        const nextStart = next ? _tvsTime(next, 'start') : 0;

        // P3: EPG-Cache für Live-Kacheln befüllen (Timestamps in ms für Progressbar)
        if (typeof window._epgCache !== 'undefined') {
            window._epgCache[chName] = {
                nowTitle,
                nowStart:  nowStart  ? nowStart  * 1000 : null,
                nowEnd:    nowEnd    ? nowEnd    * 1000 : null,
                nextTitle,
                nextStart: nextStart ? nextStart * 1000 : null
            };
        }

        const timeStr = unixToTime(nowStart) + (nowEnd ? ' – ' + unixToTime(nowEnd) : '');
        const nextTimeStr = nextStart ? ` (${unixToTime(nextStart)})` : '';

        rows += `
            <div class="epg-row">
                <div class="epg-channel-name">${chName}</div>
                <div class="epg-now">
                    <div class="epg-title">${nowTitle || '–'}</div>
                    <div class="epg-time"><i class="fas fa-circle" style="font-size:0.5rem;vertical-align:middle;color:#22c55e;"></i> ${timeStr}</div>
                </div>
                <div class="epg-next">${nextTitle ? `<i class="fas fa-arrow-right" style="font-size:0.7rem;margin-right:4px;opacity:0.5;"></i>${nextTitle}${nextTimeStr}` : ''}</div>
            </div>`;
    }

    if (epgContainer) {
        if (!fetchedAny) {
            epgContainer.innerHTML = '<p style="color:var(--text-secondary);font-size:0.85rem;padding:0.5rem 0;">Programmdaten konnten nicht geladen werden.</p>';
        } else {
            epgContainer.innerHTML = `
                <h3 style="font-size:0.9rem;font-weight:600;margin-bottom:0.75rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.05em;">
                    <i class="fas fa-tv" style="color:var(--primary-color);margin-right:0.4rem;"></i>Jetzt im TV
                </h3>
                <div class="epg-strip">${rows}</div>
            `;
        }
    }

    // P3: Live-Kacheln und Senderliste mit frischen EPG-Daten aktualisieren
    if (typeof updateLiveCardsWithEPG === 'function') updateLiveCardsWithEPG();
    if (typeof updateHomeLiveCardsWithEPG === 'function') updateHomeLiveCardsWithEPG();
    // Senderliste-Zeilen neu rendern, damit EPG-Texte erscheinen
    if (typeof _renderSenderListe === 'function') _renderSenderListe();
}

// EPG alle 5 Minuten automatisch aktualisieren (Progressbar + Sendungswechsel)
if (typeof window !== 'undefined' && !window._epgRefreshInterval) {
    window._epgRefreshInterval = setInterval(() => {
        // Nur aktualisieren wenn Live-Seite oder Home aktiv ist
        if (typeof currentPage !== 'undefined' && (currentPage === 'live' || currentPage === 'home')) {
            loadEPG(true);
        }
    }, 5 * 60 * 1000); // 5 Minuten
}

// Progressbar jede Minute neu rendern (ohne Netzwerkanfrage)
if (typeof window !== 'undefined' && !window._epgProgressInterval) {
    window._epgProgressInterval = setInterval(() => {
        if (typeof updateLiveCardsWithEPG === 'function') updateLiveCardsWithEPG();
        if (typeof updateHomeLiveCardsWithEPG === 'function') updateHomeLiveCardsWithEPG();
        if (typeof updateLiveCardsWithEPG === 'function') {
            const list = document.getElementById('liveChannelsList');
            if (list && list.style.display !== 'none' && typeof _renderSenderListe === 'function') {
                _renderSenderListe();
            }
        }
    }, 60 * 1000); // 1 Minute
}

console.log('[api.js] loaded');

// ── P1: In-App Update Checker ─────────────────────────────────────────────────

async function checkForUpdate() {
    const btn = document.getElementById('checkUpdateBtn');
    const spinner = document.getElementById('updateSpinner');
    const statusText = document.getElementById('updateStatusText');
    const availableBox = document.getElementById('updateAvailableBox');
    if (!btn) return;
    btn.disabled = true;
    if (spinner) spinner.style.display = 'inline';
    if (availableBox) availableBox.style.display = 'none';
    try {
        const res = await fetch(
            'https://api.github.com/repos/brawllaunchchannel22/streamhub/releases/latest',
            { signal: AbortSignal.timeout(10000) }
        );
        if (!res.ok) throw new Error('GitHub API: ' + res.status);
        const data = await res.json();
        const latestTag = (data.tag_name || '').replace(/^v/, '');
        const currentVer = (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '3.0.8';
        const curVerEl = document.getElementById('updateCurrentVersion');
        if (curVerEl) curVerEl.textContent = currentVer;
        const isNewer = latestTag && latestTag !== currentVer &&
            latestTag.localeCompare(currentVer, undefined, { numeric: true }) > 0;
        if (isNewer) {
            const apkAsset = (data.assets || []).find(a => a.name.endsWith('.apk'));
            const newVerEl = document.getElementById('updateNewVersion');
            if (newVerEl) newVerEl.textContent = 'v' + latestTag;
            const cl = data.body ? data.body.substring(0, 400) + (data.body.length > 400 ? '…' : '') : '';
            const clEl = document.getElementById('updateChangelog');
            if (clEl) clEl.textContent = cl;
            if (availableBox) availableBox.style.display = 'block';
            if (statusText) statusText.innerHTML = 'Update verfügbar! Aktuelle Version: <strong>' + currentVer + '</strong>';
            const dlBtn = document.getElementById('downloadUpdateBtn');
            if (dlBtn) {
                dlBtn.onclick = () => {
                    const url = data.html_url || (apkAsset ? apkAsset.browser_download_url : 'https://github.com/brawllaunchchannel22/streamhub/releases/latest');
                    window.open(url, '_blank');
                };
            }
        } else {
            const ghInfo = latestTag ? ` — GitHub-Release: v${latestTag}` : '';
            if (statusText) statusText.innerHTML = '✅ Du verwendest die aktuellste Version (<strong>' + currentVer + '</strong>' + ghInfo + ').';
            if (availableBox) availableBox.style.display = 'none';
        }
    } catch (e) {
        if (statusText) statusText.innerHTML = '⚠️ Update-Prüfung fehlgeschlagen: ' + (e.message || e);
        console.warn('[update] checkForUpdate error:', e);
    } finally {
        if (btn) btn.disabled = false;
        if (spinner) spinner.style.display = 'none';
    }
}
if (typeof window !== 'undefined') window.checkForUpdate = checkForUpdate;

// ── P3: EPG data cache (populated by loadEPG, used by live channel cards) ────

window._epgCache = {};   // key: channel.name → { nowTitle, nowStart, nowEnd, nextTitle, nextStart }

/** Gibt "HH:MM" für einen ms-Timestamp zurück */
function _epgFormatTime(msOrStr) {
    if (!msOrStr) return '';
    try {
        const d = new Date(Number(msOrStr));
        return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
    } catch { return ''; }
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

/** Shared helper to apply EPG overlay on thumbnail + info below (with progress bar) */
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
        const pct = _epgProgressPct(epg.nowStart, epg.nowEnd);
        const progressHtml = pct !== null
            ? `<div class="live-epg-progress"><div class="live-epg-progress-bar" style="width:${pct}%"></div></div>`
            : '';

        // 1. Directly on the thumbnail
        const thumb = card.querySelector('.live-channel-thumbnail');
        if (thumb) {
            let thumbEpg = thumb.querySelector('.live-thumb-epg');
            if (!thumbEpg) {
                thumbEpg = document.createElement('div');
                thumbEpg.className = 'live-thumb-epg';
                thumb.appendChild(thumbEpg);
            }
            thumbEpg.innerHTML =
                `<div class="live-thumb-epg-title">${epg.nowTitle}</div>` +
                (timeRange ? `<div class="live-thumb-epg-time">${timeRange}</div>` : '');
        }

        // 2. Directly under thumbnail / title (visible before clicking!)
        let infoEl = card.querySelector('.live-epg-info');
        if (!infoEl) {
            infoEl = document.createElement('div');
            infoEl.className = 'live-epg-info';
            const infoParent = card.querySelector('.live-channel-info');
            if (infoParent) infoParent.appendChild(infoEl);
        }
        infoEl.innerHTML =
            `<div class="epg-now-title">${epg.nowTitle}</div>` +
            (timeRange ? `<div class="epg-time-range"><i class="fas fa-circle" style="font-size:0.45rem;color:#22c55e;vertical-align:middle;margin-right:4px;"></i>${timeRange}</div>` : '') +
            progressHtml +
            (epg.nextTitle ? `<div class="epg-next-label"><i class="fas fa-arrow-right" style="font-size:0.65rem;opacity:0.5;margin-right:3px;"></i>Danach: ${epg.nextTitle}${epg.nextStart ? ' (' + _epgFormatTime(epg.nextStart) + ')' : ''}</div>` : '');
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
                const pct = _epgProgressPct(epg.nowStart, epg.nowEnd);
                const progressHtml = pct !== null
                    ? `<div class="live-epg-progress"><div class="live-epg-progress-bar" style="width:${pct}%"></div></div>`
                    : '';
                epgEl.innerHTML =
                    `<strong>${epg.nowTitle}</strong>${timeRange ? ` <span style="opacity:0.8;">(${timeRange})</span>` : ''}` +
                    progressHtml +
                    (epg.nextTitle ? `<span style="font-size:0.74rem;opacity:0.75;">Danach: ${epg.nextTitle}${epg.nextStart ? ' (' + _epgFormatTime(epg.nextStart) + ')' : ''}</span>` : '');
            } else {
                epgEl.textContent = 'Kein EPG verfügbar';
            }
        });
    }
}

/** Same for the homeLiveGrid (P2) */
function updateHomeLiveCardsWithEPG() {
    _applyEpgToGrid(document.getElementById('homeLiveGrid'));
}
