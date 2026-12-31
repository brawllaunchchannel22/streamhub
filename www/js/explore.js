/**
 * ============================================================================
 * StreamHub — YouTube / NewPipe / Browser Hub (js/explore.js)
 * ============================================================================
 * Kapselt alle YouTube-, Piped- und Explore-Funktionen:
 *  - YouTube-Suche & Playlist-Parsing (Electron InnerTube + Android-Bridge)
 *  - Normalisierung von YouTube-Videos in vollwertige StreamHub-Videoobjekte
 *    (Merkliste, Später ansehen, Playlists, Verlauf, Wrapped, Kontextmenü)
 *  - YouTube-Download über Electron-Stream / Piped -> nativer DownloadManager
 *  - In-App-Player (Electron <webview> / Android & Web <iframe>) mit Zoom
 *  - Integrierte YouTube- & Playlist-Treffer in der Hauptsuche
 *
 * Abhängigkeiten: config.js, state.js, storage.js, cards.js, pages.js, downloads.js
 * ============================================================================
 */

'use strict';

// ── YouTube / NewPipe / Browser Hub ──────────────────────────────────────────

const PIPED_INSTANCES = [
    'https://pipedapi.kavin.rocks',
    'https://api.piped.private.coffee',
    'https://pipedapi.adminforge.de',
    'https://pipedapi.r4fo.com'
];

function _extractYoutubeId(input) {
    if (!input) return null;
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const m = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
}

function _openExternalUrl(url) {
    if (window.electronAPI?.openExternal) {
        window.electronAPI.openExternal(url);
    } else {
        window.open(url, '_blank', 'noopener,noreferrer');
    }
}

// ── Cross-Platform YouTube ytInitialData Fetch & Parser (Electron + Android) ──
function _ytExtractText(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (obj.content) return String(obj.content);
    if (obj.simpleText) return String(obj.simpleText);
    if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('');
    return '';
}

function _parseYtSearchData(data) {
    const videos = [];
    const playlists = [];
    const seenVids = new Set();
    const seenPls = new Set();
    if (!data || typeof data !== 'object') return { videos, playlists };

    const extractThumb = (renderer) => {
        const arr = renderer?.thumbnail?.thumbnails || renderer?.thumbnails?.[0]?.thumbnails || [];
        return arr.length ? arr[arr.length - 1].url : '';
    };

    const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents || [];

    const visit = (entry) => {
        if (!entry || typeof entry !== 'object') return;
        if (entry.videoRenderer && entry.videoRenderer.videoId && !seenVids.has(entry.videoRenderer.videoId)) {
            const vr = entry.videoRenderer;
            seenVids.add(vr.videoId);
            videos.push({
                type: 'video',
                videoId: vr.videoId,
                title: _ytExtractText(vr.title) || 'YouTube Video',
                channel: _ytExtractText(vr.ownerText) || 'YouTube',
                duration: _ytExtractText(vr.lengthText),
                views: _ytExtractText(vr.shortViewCountText),
                published: _ytExtractText(vr.publishedTimeText),
                thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
                url: `https://www.youtube.com/watch?v=${vr.videoId}`
            });
        } else if (entry.playlistRenderer && entry.playlistRenderer.playlistId && !seenPls.has(entry.playlistRenderer.playlistId)) {
            const pr = entry.playlistRenderer;
            seenPls.add(pr.playlistId);
            playlists.push({
                type: 'playlist',
                playlistId: pr.playlistId,
                title: _ytExtractText(pr.title) || 'Playlist',
                channel: _ytExtractText(pr.longBylineText) || _ytExtractText(pr.shortBylineText) || 'YouTube',
                videoCount: pr.videoCount || '',
                thumbnail: extractThumb(pr) || '',
                url: `https://www.youtube.com/playlist?list=${pr.playlistId}`
            });
        } else if (entry.lockupViewModel?.contentType === 'LOCKUP_CONTENT_TYPE_PLAYLIST') {
            const lm = entry.lockupViewModel;
            const pid = lm.contentId;
            if (pid && !seenPls.has(pid)) {
                seenPls.add(pid);
                const metaVM = lm.metadata?.lockupMetadataViewModel;
                const rows = metaVM?.metadata?.contentMetadataViewModel?.metadataRows || [];
                const primThumb = lm.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel;
                const imgSources = primThumb?.image?.sources || [];
                let videoCount = '';
                for (const ov of (primThumb?.overlays || [])) {
                    const txt = ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges?.[0]?.thumbnailBadgeViewModel?.text;
                    if (txt) { videoCount = txt; break; }
                }
                playlists.push({
                    type: 'playlist',
                    playlistId: pid,
                    title: _ytExtractText(metaVM?.title) || 'Playlist',
                    channel: _ytExtractText(rows[0]?.metadataParts?.[0]?.text) || 'YouTube',
                    videoCount,
                    thumbnail: imgSources.length ? imgSources[imgSources.length - 1].url : '',
                    url: `https://www.youtube.com/playlist?list=${pid}`
                });
            }
        }
    };

    if (contents.length > 0) {
        for (const section of contents) {
            for (const entry of (section?.itemSectionRenderer?.contents || [])) {
                visit(entry);
            }
        }
    } else {
        // Recursive fallback (handles mobile/alternate YouTube layouts)
        const walk = (node) => {
            if (!node || typeof node !== 'object' || videos.length >= 24) return;
            if (Array.isArray(node)) { node.forEach(walk); return; }
            visit(node);
            Object.values(node).forEach(walk);
        };
        walk(data);
    }

    return { videos: videos.slice(0, 24), playlists: playlists.slice(0, 12) };
}

function _parseYtPlaylistData(data, playlistId) {
    const videos = [];
    const seen = new Set();
    if (!data || typeof data !== 'object') return videos;

    const collect = (node) => {
        if (!node || typeof node !== 'object' || videos.length >= 100) return;
        if (Array.isArray(node)) { node.forEach(collect); return; }
        const lm = node.lockupViewModel;
        if (lm && lm.contentId && /^[a-zA-Z0-9_-]{11}$/.test(lm.contentId) &&
            (!lm.contentType || lm.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO')) {
            if (!seen.has(lm.contentId)) {
                seen.add(lm.contentId);
                const metaVM = lm.metadata?.lockupMetadataViewModel;
                const rows = metaVM?.metadata?.contentMetadataViewModel?.metadataRows || [];
                let duration = '';
                for (const ov of (lm.contentImage?.thumbnailViewModel?.overlays || [])) {
                    const badgeTxt = ov?.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel?.text;
                    if (badgeTxt) { duration = badgeTxt; break; }
                }
                videos.push({
                    type: 'video',
                    videoId: lm.contentId,
                    title: _ytExtractText(metaVM?.title) || 'Video',
                    channel: _ytExtractText(rows[0]?.metadataParts?.[0]?.text) || 'YouTube',
                    duration,
                    views: _ytExtractText(rows[1]?.metadataParts?.[0]?.text) || '',
                    thumbnail: `https://i.ytimg.com/vi/${lm.contentId}/hqdefault.jpg`,
                    url: `https://www.youtube.com/watch?v=${lm.contentId}&list=${encodeURIComponent(playlistId)}`
                });
            }
            return;
        }
        const pv = node.playlistVideoRenderer || node.playlistPanelVideoRenderer;
        if (pv && pv.videoId && !seen.has(pv.videoId)) {
            seen.add(pv.videoId);
            videos.push({
                type: 'video',
                videoId: pv.videoId,
                title: _ytExtractText(pv.title) || 'Video',
                channel: _ytExtractText(pv.shortBylineText) || 'YouTube',
                duration: _ytExtractText(pv.lengthText) || '',
                views: '',
                thumbnail: `https://i.ytimg.com/vi/${pv.videoId}/hqdefault.jpg`,
                url: `https://www.youtube.com/watch?v=${pv.videoId}&list=${encodeURIComponent(playlistId)}`
            });
            return;
        }
        Object.values(node).forEach(collect);
    };
    collect(data);
    return videos;
}

function _fetchYoutubeParsedAndroid(mode, queryOrId) {
    if (typeof window === 'undefined' || !window.AndroidNativeTheme || typeof window.AndroidNativeTheme.fetchYoutubeParsed !== 'function') {
        return Promise.resolve(null);
    }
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
        const reqId = 'yt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        const timer = setTimeout(() => {
            if (window._nativeFetchPending[reqId]) {
                delete window._nativeFetchPending[reqId];
                resolve(null);
            }
        }, 12000);
        window._nativeFetchPending[reqId] = (json) => { clearTimeout(timer); resolve(json); };
        try {
            const uiLang = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de';
            const acceptLang = uiLang === 'en' ? 'en-US,en;q=0.9' : `${uiLang}-${uiLang.toUpperCase()},${uiLang};q=0.9,en;q=0.7`;
            window.AndroidNativeTheme.fetchYoutubeParsed(reqId, mode, queryOrId, acceptLang);
        } catch {
            clearTimeout(timer);
            delete window._nativeFetchPending[reqId];
            resolve(null);
        }
    });
}

async function _searchYoutubeUnified(query) {
    if (window.electronAPI?.searchYoutubeVideos) {
        const res = await window.electronAPI.searchYoutubeVideos(query);
        if (Array.isArray(res)) return { videos: res, playlists: [] };
        return { videos: res?.videos || [], playlists: res?.playlists || [] };
    }
    if (window.AndroidNativeTheme?.fetchYoutubeParsed) {
        const data = await _fetchYoutubeParsedAndroid('search', query);
        if (data && typeof data === 'object') {
            return {
                videos: Array.isArray(data.videos) ? data.videos : [],
                playlists: Array.isArray(data.playlists) ? data.playlists : []
            };
        }
        return { videos: [], playlists: [] };
    }
    const piped = await _fetchPipedSearch(query);
    return { videos: piped, playlists: [] };
}

function _ytEsc(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _parseYtEpisodeInfo(rawTitle) {
    const title = String(rawTitle || '').trim();
    if (!title) return null;
    const isDe = (typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de') === 'de';
    const epChar = isDe ? 'F' : 'E';
    const seasonWord = isDe ? 'Staffel' : 'Season';
    const epWord = isDe ? 'Folge' : 'Episode';

    let season = null;
    let episode = null;
    let match = null;

    // 1) S1 F1 / S01E01 / S2.E10 / S1-F03
    match = title.match(/\bS(?:taffel|eason)?\s*0*(\d{1,2})\s*[-._/\s]?\s*(?:Folge|Episode|Ep\.?|F|E)\s*0*(\d{1,3})\b/i);
    if (match) {
        season = parseInt(match[1], 10);
        episode = parseInt(match[2], 10);
    } else {
        // 2) Standalone Folge 5 / Episode 5 / Ep. 5
        match = title.match(/\b(?:Folge|Episode|Ep\.?)\s*0*(\d{1,3})\b/i);
        if (match) {
            episode = parseInt(match[1], 10);
        }
    }
    if (episode === null || !Number.isFinite(episode)) return null;

    const badge = season !== null ? `S${season} ${epChar}${episode}` : `${epChar}${episode}`;
    const label = season !== null ? `${seasonWord} ${season} · ${epWord} ${episode}` : `${epWord} ${episode}`;

    // Clean short title so episode name isn't cut off behind redundant " | Show S1 F1 DE"
    let shortTitle = title;
    const pipeIdx = title.indexOf(' | ');
    if (pipeIdx > 0) {
        const left = title.slice(0, pipeIdx).trim();
        const right = title.slice(pipeIdx + 3).trim();
        if (/\b(?:S\s*\d+|Staffel\s*\d+|Season\s*\d+|Folge\s*\d+|Episode\s*\d+|Ep\.?\s*\d+)\b/i.test(right) && left.length >= 2) {
            shortTitle = left;
        } else if (/\b(?:S\s*\d+|Staffel\s*\d+|Season\s*\d+|Folge\s*\d+|Episode\s*\d+|Ep\.?\s*\d+)\b/i.test(left) && right.length >= 2) {
            shortTitle = right;
        }
    } else {
        const colonMatch = title.match(/^.+?\b(?:S(?:taffel|eason)?\s*\d+\s*[-._/\s]?\s*(?:Folge|Episode|Ep\.?|F|E)\s*\d+|(?:Folge|Episode|Ep\.?)\s*\d+)\s*(?:[A-Z]{2}\b)?\s*[:\-–—]\s*(.+)$/i);
        if (colonMatch && colonMatch[1].trim().length >= 2) {
            shortTitle = colonMatch[1].trim();
        }
    }

    return { season, episode, badge, label, shortTitle };
}

function _analyzeAndSortYtPlaylist(videos, sortMode = 'smart') {
    const annotated = (Array.isArray(videos) ? videos : []).map((it, idx) => ({
        ...it,
        _origIdx: idx,
        _ep: it._ep || _parseYtEpisodeInfo(it.title)
    }));

    const epItems = annotated.filter(v => v._ep);
    const epCount = epItems.length;
    const hasEpisodeOrder = epCount >= 2 && epCount >= Math.floor(annotated.length * 0.4);

    const countsBySeason = {};
    let hasUnknownSeason = false;
    for (const v of epItems) {
        if (v._ep.season !== null) {
            countsBySeason[v._ep.season] = (countsBySeason[v._ep.season] || 0) + 1;
        } else {
            hasUnknownSeason = true;
        }
    }
    const seasons = Object.keys(countsBySeason).map(Number).sort((a, b) => a - b);

    const sorted = [...annotated];
    if (sortMode === 'smart' && hasEpisodeOrder) {
        sorted.sort((a, b) => {
            const ea = a._ep;
            const eb = b._ep;
            if (ea && !eb) return -1;
            if (!ea && eb) return 1;
            if (!ea && !eb) return a._origIdx - b._origIdx;
            const sa = ea.season !== null ? ea.season : (seasons.length > 0 ? 999 : 0);
            const sb = eb.season !== null ? eb.season : (seasons.length > 0 ? 999 : 0);
            if (sa !== sb) return sa - sb;
            if (ea.episode !== eb.episode) return ea.episode - eb.episode;
            return a._origIdx - b._origIdx;
        });
    } else {
        sorted.sort((a, b) => a._origIdx - b._origIdx);
    }

    return { videos: sorted, hasEpisodeOrder, seasons, countsBySeason, hasUnknownSeason, epCount };
}

async function _getYoutubePlaylistUnified(playlistId) {
    if (window.electronAPI?.getYoutubePlaylist) {
        const vids = await window.electronAPI.getYoutubePlaylist(playlistId);
        if (Array.isArray(vids) && vids.length > 0) return vids;
    }
    if (window.AndroidNativeTheme?.fetchYoutubeParsed) {
        const vids = await _fetchYoutubeParsedAndroid('playlist', playlistId);
        return Array.isArray(vids) ? vids : [];
    }
    for (const base of PIPED_INSTANCES) {
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 5000);
            const res = await fetch(`${base}/playlists/${encodeURIComponent(playlistId)}`, { signal: ctrl.signal });
            clearTimeout(timer);
            if (!res.ok) continue;
            const pdata = await res.json();
            const rel = Array.isArray(pdata.relatedStreams) ? pdata.relatedStreams : [];
            if (rel.length > 0) {
                return rel.map(s => {
                    const vid = _extractYoutubeId(s.url) || '';
                    return {
                        type: 'video',
                        videoId: vid,
                        title: s.title || 'Video',
                        channel: s.uploaderName || 'YouTube',
                        duration: s.duration > 0 ? `${Math.floor(s.duration / 60)}:${String(s.duration % 60).padStart(2, '0')}` : '',
                        views: '',
                        thumbnail: s.thumbnail || (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : ''),
                        url: `https://www.youtube.com/watch?v=${vid}&list=${encodeURIComponent(playlistId)}`
                    };
                }).filter(v => v.videoId);
            }
        } catch (_) {}
    }
    return [];
}

async function _fetchPipedSearch(query) {
    for (const base of PIPED_INSTANCES) {
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 5000);
            const res = await fetch(`${base}/search?q=${encodeURIComponent(query)}&filter=videos`, { signal: ctrl.signal });
            clearTimeout(timer);
            if (!res.ok) continue;
            const data = await res.json();
            const items = Array.isArray(data.items) ? data.items : [];
            if (items.length > 0) {
                return items.slice(0, 24).map(it => {
                    const vid = _extractYoutubeId(it.url) || (it.url || '').split('v=')[1] || '';
                    return {
                        videoId: vid,
                        title: it.title || 'Video',
                        channel: it.uploaderName || 'YouTube',
                        duration: it.duration > 0 ? `${Math.floor(it.duration / 60)}:${String(it.duration % 60).padStart(2, '0')}` : '',
                        views: it.views > 0 ? `${it.views.toLocaleString('de-DE')} Aufrufe` : '',
                        published: it.uploadedDate || '',
                        thumbnail: it.thumbnail || (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : ''),
                        url: vid ? `https://www.youtube.com/watch?v=${vid}` : `https://piped.video${it.url || ''}`,
                        embedUrl: vid ? `https://www.youtube-nocookie.com/embed/${vid}?autoplay=1` : ''
                    };
                }).filter(x => x.videoId);
            }
        } catch (_) {}
    }
    return [];
}

async function _fetchPipedStream(videoId) {
    for (const base of PIPED_INSTANCES) {
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 5000);
            const res = await fetch(`${base}/streams/${videoId}`, { signal: ctrl.signal });
            clearTimeout(timer);
            if (!res.ok) continue;
            const data = await res.json();
            const mp4 = (data.videoStreams || [])
                .filter(s => !s.videoOnly && s.url && (s.format === 'MPEG_4' || (s.mimeType || '').includes('mp4')))
                .sort((a, b) => parseInt(b.quality || 0, 10) - parseInt(a.quality || 0, 10))[0];
            const streamUrl = data.hls || (mp4 ? mp4.url : '');
            if (streamUrl) {
                return {
                    title: data.title || 'YouTube / NewPipe Video',
                    channel: data.uploader || 'YouTube',
                    description: data.description || '',
                    duration: data.duration || 0,
                    timestamp: Math.floor(Date.now() / 1000),
                    url_video: streamUrl,
                    url_video_hd: mp4 ? mp4.url : streamUrl,
                    url_video_low: mp4 ? mp4.url : streamUrl,
                    _uid: `yt_${videoId}`
                };
            }
        } catch (_) {}
    }
    return null;
}

function _parseYtDurationSecondsGlobal(raw) {
    if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, Math.round(raw));
    const s = String(raw || '').trim();
    if (!s || !/^\d+(:\d{1,2}){1,2}$/.test(s)) return 0;
    const parts = s.split(':').map(n => parseInt(n, 10) || 0);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return parts[0] * 60 + parts[1];
}

function _normalizeYoutubeItem(item) {
    if (!item) return null;
    const vid = item.videoId || '';
    const epInfo = item._ep || (typeof _parseYtEpisodeInfo === 'function' ? _parseYtEpisodeInfo(item.title) : null);
    const rawDurText = (typeof item.duration === 'string' && item.duration && item.duration !== 'YouTube')
        ? item.duration
        : (item.durationText || '');
    const durSec = _parseYtDurationSecondsGlobal(item.duration || item.durationText);
    const thumb = item.thumbnail || (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : '');
    const watchUrl = item.url || (vid ? `https://www.youtube.com/watch?v=${vid}` : '');
    return {
        ...item,
        _uid: item._uid || (vid ? `yt_${vid}` : undefined),
        _isYoutube: true,
        videoId: vid,
        title: item.title || (vid ? `YouTube (${vid})` : 'YouTube Video'),
        channel: item.channel || 'YouTube',
        duration: durSec,
        durationText: rawDurText || (durSec > 0 ? `${Math.max(1, Math.round(durSec / 60))} Min` : 'YouTube'),
        timestamp: item.timestamp || Math.floor(Date.now() / 1000),
        topic: item.topic || (epInfo ? epInfo.label : 'YouTube'),
        description: item.description || item.views || '',
        thumbnail: thumb,
        url: watchUrl,
        views: item.views || '',
        _ep: epInfo || undefined
    };
}

function _resolveYoutubeStreamAndroid(videoId) {
    if (!window.AndroidNativeTheme?.resolveYoutubeStream) return Promise.resolve(null);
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
        const reqId = 'ytdl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        const timer = setTimeout(() => {
            if (window._nativeFetchPending[reqId]) {
                delete window._nativeFetchPending[reqId];
                resolve(null);
            }
        }, 14000);
        window._nativeFetchPending[reqId] = (json) => { clearTimeout(timer); resolve(json); };
        try {
            window.AndroidNativeTheme.resolveYoutubeStream(reqId, videoId);
        } catch {
            clearTimeout(timer);
            delete window._nativeFetchPending[reqId];
            resolve(null);
        }
    });
}

async function downloadYoutubeItem(item) {
    const norm = _normalizeYoutubeItem(item);
    if (!norm || !norm.videoId) return;
    if (typeof showNotification === 'function') {
        const prepTpl = typeof t === 'function' ? t('dl_preparing_msg') : 'Bereite Download für „{title}“ vor…';
        showNotification(`⏳ ${prepTpl.replace('{title}', norm.title)}`, 'info');
    }
    try {
        let streamItem = null;
        if (window.electronAPI?.getYoutubeStream) {
            try { streamItem = await window.electronAPI.getYoutubeStream(norm.videoId); } catch (_) {}
        }
        if (!streamItem && window.AndroidNativeTheme?.resolveYoutubeStream) {
            streamItem = await _resolveYoutubeStreamAndroid(norm.videoId);
        }
        if (!streamItem) {
            streamItem = await _fetchPipedStream(norm.videoId);
        }
        const candidates = [
            streamItem?.url_video_hd,
            streamItem?.url_video,
            streamItem?.url_video_low
        ].filter(u => u && /^https?:\/\//i.test(u) && !String(u).includes('.m3u8'));
        if (candidates.length > 0 && typeof startDownload === 'function') {
            startDownload(candidates[0], norm.title);
            const startTpl = typeof t === 'function' ? t('dl_started_msg') : 'Download gestartet: „{title}“';
            showNotification(`⬇️ ${startTpl.replace('{title}', norm.title)}`, 'success', {
                text: typeof t === 'function' ? t('nav_downloads') : 'Downloads',
                callback: () => navigateToPage('downloads')
            });
            return;
        }
    } catch (_) {}
    if (typeof showNotification === 'function') {
        const failTxt = typeof t === 'function' ? t('dl_no_mp4_msg') : 'Direkter MP4-Stream gerade nicht verfügbar — öffne das Video extern (z. B. in NewPipe).';
        const extLbl  = typeof t === 'function' ? t('dl_open_ext') : 'Extern öffnen';
        showNotification(failTxt, 'warning', {
            text: extLbl,
            callback: () => _openExternalUrl(norm.url)
        });
    }
}
if (typeof window !== 'undefined') window.downloadYoutubeItem = downloadYoutubeItem;

function initExplorePage() {
    const page = document.getElementById('explorePage');
    if (!page || page._exploreBound) return;
    page._exploreBound = true;

    let currentEmbedUrl = '';
    let currentPlayingYtItem = null;

    const _syncYtHeaderButtons = () => {
        const wlBtn = document.getElementById('ytWatchlistBtn');
        const wtBtn = document.getElementById('ytWatchLaterBtn');
        const dlBtn = document.getElementById('ytDownloadBtn');
        const hasItem = Boolean(currentPlayingYtItem);
        if (wlBtn) {
            const active = hasItem && typeof isInWatchlist === 'function' && isInWatchlist(currentPlayingYtItem);
            const lbl = typeof t === 'function' ? (active ? t('wl_saved') : t('yt_action_save')) : (active ? 'Gemerkt' : 'Merkliste');
            wlBtn.classList.toggle('active', active);
            wlBtn.innerHTML = `<i class="${active ? 'fas' : 'far'} fa-heart" style="${active ? 'color:#ec4899;' : ''}"></i> <span>${_ytEsc(lbl)}</span>`;
            wlBtn.disabled = !hasItem;
        }
        if (wtBtn) {
            const active = hasItem && typeof isInWatchLater === 'function' && isInWatchLater(currentPlayingYtItem);
            const lbl = typeof t === 'function' ? (active ? t('lat_saved') : t('yt_action_later')) : (active ? 'Gespeichert' : 'Später');
            wtBtn.classList.toggle('active', active);
            wtBtn.innerHTML = `<i class="${active ? 'fas' : 'far'} fa-clock" style="${active ? 'color:#f59e0b;' : ''}"></i> <span>${_ytEsc(lbl)}</span>`;
            wtBtn.disabled = !hasItem;
        }
        if (dlBtn) dlBtn.disabled = !hasItem;
    };

    const ytWlBtn = document.getElementById('ytWatchlistBtn');
    if (ytWlBtn) ytWlBtn.addEventListener('click', () => {
        if (!currentPlayingYtItem || typeof toggleWatchlist !== 'function') return;
        toggleWatchlist(currentPlayingYtItem, null);
        _syncYtHeaderButtons();
    });
    const ytWtBtn = document.getElementById('ytWatchLaterBtn');
    if (ytWtBtn) ytWtBtn.addEventListener('click', () => {
        if (!currentPlayingYtItem || typeof toggleWatchLater !== 'function') return;
        toggleWatchLater(currentPlayingYtItem, null);
        _syncYtHeaderButtons();
    });
    const ytDlBtn = document.getElementById('ytDownloadBtn');
    if (ytDlBtn) ytDlBtn.addEventListener('click', () => {
        if (!currentPlayingYtItem) return;
        downloadYoutubeItem(currentPlayingYtItem);
    });

    // Sub-Tab switching
    page.querySelectorAll('.explore-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            page.querySelectorAll('.explore-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const target = tab.dataset.exploreTab;
            const ytPanel = document.getElementById('exploreYoutubePanel');
            const npPanel = document.getElementById('exploreNewpipePanel');
            const brPanel = document.getElementById('exploreBrowserPanel');
            if (ytPanel) ytPanel.style.display = target === 'youtube' ? 'block' : 'none';
            if (npPanel) npPanel.style.display = target === 'newpipe' ? 'block' : 'none';
            if (brPanel) {
                brPanel.style.display = target === 'browser' ? 'block' : 'none';
                if (target === 'browser') _initBrowserView();
            }
        });
    });

    const ytGrid        = document.getElementById('ytResultsGrid');
    const ytPlGrid      = document.getElementById('ytPlaylistsGrid');
    const ytPlSection   = document.getElementById('ytPlaylistsSection');
    const ytVidSection  = document.getElementById('ytVideosSection');
    const ytPlHeader    = document.getElementById('ytPlaylistHeader');
    const ytPlBackBtn   = document.getElementById('ytPlaylistBackBtn');
    const ytPlTitleEl   = document.getElementById('ytPlaylistTitle');
    const ytPlControls  = document.getElementById('ytPlaylistControls');
    const ytVidHeading  = document.getElementById('ytVideosHeading');
    const ytEmpty       = document.getElementById('ytEmptyState');
    const ytEmbedBox    = document.getElementById('ytEmbedBox');
    const ytPlayerHost  = document.getElementById('ytPlayerHost');
    const ytEmbedTitle  = document.getElementById('ytEmbedTitle');

    let _lastYtSearchState = null;
    let _activePlaylistState = null;

    let _ytLoadTimer = null;
    let _ytLoadSafetyTimer = null;
    const _ytBar = () => document.getElementById('ytLoadingBar');
    const _ytFill = () => document.getElementById('ytLoadingBarFill');
    const startYtLoadingBar = () => {
        const bar = _ytBar();
        const fill = _ytFill();
        if (!bar || !fill) return;
        clearTimeout(_ytLoadTimer);
        clearTimeout(_ytLoadSafetyTimer);
        bar.style.display = 'block';
        bar.classList.remove('is-indeterminate');
        fill.style.opacity = '1';
        fill.style.width = '18%';
        let pct = 18;
        const step = () => {
            if (pct >= 88) return;
            pct += (pct < 55 ? 14 : (pct < 75 ? 6 : 2));
            fill.style.width = `${Math.min(88, pct)}%`;
            _ytLoadTimer = setTimeout(step, 260);
        };
        _ytLoadTimer = setTimeout(step, 160);
        // Quick visual finish cap so YouTube player never feels stuck loading
        _ytLoadSafetyTimer = setTimeout(() => finishYtLoadingBar(), 4500);
    };
    const setYtLoadingBarProgress = (pct) => {
        const fill = _ytFill();
        if (fill && pct > 0) fill.style.width = `${Math.min(95, pct)}%`;
    };
    const finishYtLoadingBar = () => {
        clearTimeout(_ytLoadTimer);
        clearTimeout(_ytLoadSafetyTimer);
        const bar = _ytBar();
        const fill = _ytFill();
        if (!bar || !fill) return;
        fill.style.width = '100%';
        setTimeout(() => {
            fill.style.opacity = '0';
            setTimeout(() => {
                bar.style.display = 'none';
                fill.style.width = '0%';
            }, 350);
        }, 180);
    };

    const playYoutubeItem = async (item, opts = {}) => {
        if (!item?.videoId) return;
        const norm = _normalizeYoutubeItem(item);
        currentPlayingYtItem = norm;
        currentEmbedUrl = norm.url || `https://www.youtube.com/watch?v=${norm.videoId}`;
        if (opts.fromHome) page._vidOpenedFromHome = true;

        // YouTube-Video sofort in Watch History / Zuletzt angesehen speichern (wie normale Videos)
        if (typeof saveToRecentlyWatched === 'function') {
            saveToRecentlyWatched(norm);
        }
        _syncYtHeaderButtons();

        // Clean focus mode: hide redundant search/tabs/chips clutter on PC, iOS & Android
        if (page.classList.contains('explore-playlist-mode') || opts.fromHome) {
            page.classList.add('explore-focus-mode');
            document.body.classList.add('yt-focus-active');
        }
        const ep = item._ep || _parseYtEpisodeInfo(item.title);
        if (ytEmbedTitle) {
            ytEmbedTitle.textContent = ep ? `${ep.badge} · ${ep.shortTitle}` : (item.title || 'YouTube Player');
        }

        // In Electron: use reliable full YouTube watch URL inside <webview> with fast yt-clean-preload.js ad pruning
        // (youtube-nocookie.com/embed stays black under Electron <webview> embed/origin checks)
        if (window.electronAPI && ytEmbedBox && ytPlayerHost) {
            ytEmbedBox.style.display = 'block';
            startYtLoadingBar();
            const watchUrl = `https://www.youtube.com/watch?v=${item.videoId}`;
            ytPlayerHost.innerHTML = `<webview id="ytCleanWebview" src="${watchUrl}" style="display:flex;width:100%;height:100%;background:#000;" allowpopups></webview>`;
            const wv = document.getElementById('ytCleanWebview');
            if (wv) {
                wv.addEventListener('did-start-loading', () => startYtLoadingBar());
                wv.addEventListener('did-navigate', () => setYtLoadingBarProgress(55));
                wv.addEventListener('dom-ready', () => {
                    setYtLoadingBarProgress(80);
                    // Erst beenden, wenn das <video> wirklich spielbereit ist (readyState >= 2)
                    wv.executeJavaScript(`new Promise((resolve) => {
                        const t0 = Date.now();
                        const chk = () => {
                            const v = document.querySelector('video.html5-main-video, video');
                            if ((v && v.readyState >= 2) || Date.now() - t0 > 9000) return resolve(true);
                            setTimeout(chk, 180);
                        };
                        chk();
                    })`, true).then(() => finishYtLoadingBar()).catch(() => finishYtLoadingBar());
                });
                wv.addEventListener('did-fail-load', () => finishYtLoadingBar());
                if (typeof window._setupCleanYoutubeWebview === 'function') {
                    window._setupCleanYoutubeWebview(wv);
                }
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        // On Web/iOS/Android: fast eager 16:9 youtube-nocookie embed directly
        if (!window.electronAPI && ytEmbedBox && ytPlayerHost) {
            ytEmbedBox.style.display = 'block';
            startYtLoadingBar();
            if (!navigator.onLine) {
                finishYtLoadingBar();
                const offlineTxt = typeof t === 'function' ? t('err_offline_msg') : 'Verbindung fehlgeschlagen';
                const extTxt = typeof t === 'function' ? t('yt_action_ext') : 'Extern';
                ytPlayerHost.innerHTML = `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:1rem;text-align:center;color:#cbd5e1;background:#09090b;">
                    <i class="fas fa-wifi" style="font-size:2rem;opacity:0.6;"></i>
                    <p style="font-size:0.9rem;margin:0;">${_ytEsc(offlineTxt)}</p>
                    <button type="button" class="yt-action-pill" onclick="window.open('${_ytEsc(currentEmbedUrl)}','_blank','noopener,noreferrer')"><i class="fas fa-external-link-alt"></i> ${_ytEsc(extTxt)}</button>
                </div>`;
                return;
            }
            ytPlayerHost.innerHTML = `<iframe id="ytEmbedIframe" loading="eager" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.videoId)}?autoplay=1&playsinline=1&rel=0&modestbranding=1" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen" style="width:100%;height:100%;border:none;background:#000;"></iframe>`;
            const frame = document.getElementById('ytEmbedIframe');
            if (frame) {
                frame.addEventListener('load', () => finishYtLoadingBar());
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
        // Fallback if needed
        const pipedItem = await _fetchPipedStream(item.videoId);
        if (pipedItem && typeof playVideo === 'function') {
            if (ytEmbedBox) ytEmbedBox.style.display = 'none';
            finishYtLoadingBar();
            playVideo(pipedItem);
        }
    };
    window._playYoutubeDirect = async (item) => {
        if (!item?.videoId) return;
        const alreadyInExplore = (typeof currentPage !== 'undefined' && currentPage === 'explore');
        const fromPlaylist = alreadyInExplore && page.classList.contains('explore-playlist-mode');
        if (!alreadyInExplore) {
            navigateToPage('explore');
            const ytTab = page.querySelector('.explore-tab[data-explore-tab="youtube"]');
            if (ytTab) ytTab.click();
        }
        page._vidOpenedFromHome = !alreadyInExplore;
        page._vidOpenedFromPlaylist = fromPlaylist;
        if (ytPlSection) ytPlSection.style.display = 'none';
        if (ytVidSection) ytVidSection.style.display = 'none';
        if (ytEmpty) ytEmpty.style.display = 'none';
        await playYoutubeItem(item, { fromHome: !alreadyInExplore });
    };

    const closeYtEmbed = (goHomeIfDirect = false) => {
        clearTimeout(_ytLoadTimer);
        clearTimeout(_ytLoadSafetyTimer);
        const bar = _ytBar();
        if (bar) bar.style.display = 'none';
        if (ytPlayerHost) ytPlayerHost.innerHTML = '';
        if (ytEmbedBox) ytEmbedBox.style.display = 'none';
        page.classList.remove('explore-focus-mode');
        document.body.classList.remove('yt-focus-active');
        const returnHome = goHomeIfDirect && page._vidOpenedFromHome;
        page._vidOpenedFromHome = false;
        page._vidOpenedFromPlaylist = false;
        if (returnHome) {
            navigateToPage('home');
            return;
        }
        // Restore YouTube search/playlist view when closing inside Explore
        if (page.classList.contains('explore-playlist-mode') || _activePlaylistState) {
            if (ytVidSection) ytVidSection.style.display = 'block';
            if (ytPlSection) ytPlSection.style.display = 'none';
        } else if (_lastYtSearchState && (_lastYtSearchState.videos.length > 0 || _lastYtSearchState.playlists.length > 0)) {
            if (ytPlSection && _lastYtSearchState.playlists.length > 0) ytPlSection.style.display = 'block';
            if (ytVidSection && _lastYtSearchState.videos.length > 0) ytVidSection.style.display = 'block';
        } else if (ytEmpty) {
            ytEmpty.style.display = 'flex';
        }
    };
    const ytEmbedBackBtn = document.getElementById('ytEmbedBackBtn');
    if (ytEmbedBackBtn) ytEmbedBackBtn.addEventListener('click', () => closeYtEmbed(true));

    // YouTube Zoom Controls (Electron <webview> + Web/Android <iframe> Fallback)
    let _ytIframeZoom = 1.0;
    const _updateYtZoomUi = (val) => {
        const badge = document.getElementById('ytZoomBadge');
        const reset = document.getElementById('ytZoomResetBtn');
        if (badge) badge.textContent = `${Number(val).toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}×`;
        if (reset) reset.style.display = val > 1.02 ? 'inline-flex' : 'none';
    };
    const _applyYtZoomAction = async (action, delta = 0) => {
        const wv = document.getElementById('ytCleanWebview');
        if (wv && typeof wv.executeJavaScript === 'function') {
            try {
                const next = await wv.executeJavaScript(`window.__shYtZoom ? window.__shYtZoom(${JSON.stringify(action)}, ${Number(delta)}) : 1`, true);
                if (typeof next === 'number') _updateYtZoomUi(next);
            } catch (_) {}
            return;
        }
        const frame = document.getElementById('ytEmbedIframe');
        if (frame) {
            if (action === 'reset') _ytIframeZoom = 1.0;
            else _ytIframeZoom = Math.max(1.0, Math.min(8.0, _ytIframeZoom + delta));
            frame.style.transformOrigin = 'center center';
            frame.style.transition = 'transform 0.14s ease-out';
            frame.style.transform = _ytIframeZoom <= 1.01 ? '' : `scale(${_ytIframeZoom.toFixed(2)})`;
            _updateYtZoomUi(_ytIframeZoom);
        }
    };
    document.getElementById('ytZoomMinusBtn')?.addEventListener('click', () => _applyYtZoomAction('delta', -0.25));
    document.getElementById('ytZoomPlusBtn')?.addEventListener('click',  () => _applyYtZoomAction('delta', 0.25));
    document.getElementById('ytZoomResetBtn')?.addEventListener('click', () => _applyYtZoomAction('reset', 0));

    const renderActivePlaylist = () => {
        if (!_activePlaylistState) return;
        const { pl, rawVideos, sortMode, seasonFilter } = _activePlaylistState;
        const isDe = (typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de') === 'de';
        const seasonWord = isDe ? 'Staffel' : 'Season';
        const info = _analyzeAndSortYtPlaylist(rawVideos, sortMode);

        let visibleVideos = info.videos;
        if (seasonFilter !== 'all') {
            const targetSeason = parseInt(seasonFilter, 10);
            visibleVideos = info.videos.filter(v => v._ep && v._ep.season === targetSeason);
        }

        if (ytPlTitleEl) {
            ytPlTitleEl.textContent = `${pl.title || 'Playlist'} (${rawVideos.length} Videos)`;
        }

        if (ytPlControls) {
            const showSeasonTabs = info.seasons.length >= 2;
            const showSortBtn = info.hasEpisodeOrder;
            if (!showSeasonTabs && !showSortBtn) {
                ytPlControls.style.display = 'none';
                ytPlControls.innerHTML = '';
            } else {
                const pills = [];
                if (showSeasonTabs) {
                    pills.push(`<button type="button" class="yt-pl-filter-chip${seasonFilter === 'all' ? ' active' : ''}" data-season="all">${isDe ? 'Alle' : 'All'} (${rawVideos.length})</button>`);
                    for (const s of info.seasons) {
                        pills.push(`<button type="button" class="yt-pl-filter-chip${seasonFilter === String(s) ? ' active' : ''}" data-season="${s}">${seasonWord} ${s} (${info.countsBySeason[s]})</button>`);
                    }
                }
                if (showSortBtn) {
                    const sortLabel = sortMode === 'smart'
                        ? (isDe ? 'Sortierung: S/F' : 'Order: S/E')
                        : (isDe ? 'Sortierung: Original' : 'Order: Original');
                    pills.push(`<button type="button" class="yt-pl-sort-btn${sortMode === 'smart' ? ' active' : ''}" id="ytPlSortToggle"><i class="fas fa-sort-numeric-down"></i> ${sortLabel}</button>`);
                }
                ytPlControls.innerHTML = pills.join('');
                ytPlControls.style.display = 'flex';
                ytPlControls.querySelectorAll('.yt-pl-filter-chip').forEach(btn => {
                    btn.addEventListener('click', () => {
                        _activePlaylistState.seasonFilter = btn.dataset.season;
                        renderActivePlaylist();
                    });
                });
                const sortBtn = document.getElementById('ytPlSortToggle');
                if (sortBtn) {
                    sortBtn.addEventListener('click', () => {
                        _activePlaylistState.sortMode = _activePlaylistState.sortMode === 'smart' ? 'original' : 'smart';
                        renderActivePlaylist();
                    });
                }
            }
        }

        renderExploreResults(ytGrid, { videos: visibleVideos, playlists: [] }, 'youtube', { inPlaylist: true });
    };

    const openPlaylistView = async (pl, savedState = null, fromHome = false) => {
        if (!pl?.playlistId) return;
        if (savedState) _lastYtSearchState = savedState;
        page._plOpenedFromHome = Boolean(fromHome);
        page.classList.add('explore-playlist-mode');
        if (ytEmpty) ytEmpty.style.display = 'none';
        if (ytPlSection) ytPlSection.style.display = 'none';
        if (ytVidSection) ytVidSection.style.display = 'block';
        if (ytPlHeader) ytPlHeader.style.display = 'flex';
        if (ytPlControls) { ytPlControls.style.display = 'none'; ytPlControls.innerHTML = ''; }
        if (ytPlTitleEl) ytPlTitleEl.textContent = pl.title || 'Playlist';
        if (ytVidHeading) ytVidHeading.style.display = 'none';
        if (ytGrid) ytGrid.innerHTML = '<div class="grid-empty-msg"><div class="spinner" style="margin:0 auto 0.75rem;"></div>Lade Playlist…</div>';

        const plVideos = await _getYoutubePlaylistUnified(pl.playlistId);
        _activePlaylistState = {
            pl,
            rawVideos: plVideos,
            sortMode: 'smart',
            seasonFilter: 'all'
        };
        renderActivePlaylist();
    };
    window._openYoutubePlaylistInExplore = async (pl) => {
        navigateToPage('explore');
        const ytTab = page.querySelector('.explore-tab[data-explore-tab="youtube"]');
        if (ytTab) ytTab.click();
        await openPlaylistView(pl, _lastYtSearchState || null, true);
    };

    if (ytPlBackBtn) {
        ytPlBackBtn.addEventListener('click', () => {
            _activePlaylistState = null;
            page.classList.remove('explore-playlist-mode');
            if (ytPlHeader) ytPlHeader.style.display = 'none';
            if (ytPlControls) { ytPlControls.style.display = 'none'; ytPlControls.innerHTML = ''; }
            if (ytVidHeading) ytVidHeading.style.display = 'flex';
            if (page._plOpenedFromHome) {
                page._plOpenedFromHome = false;
                navigateToPage('home');
                return;
            }
            if (_lastYtSearchState) {
                renderExploreResults(ytGrid, _lastYtSearchState, 'youtube');
            } else {
                if (ytVidSection) ytVidSection.style.display = 'none';
                if (ytEmpty) ytEmpty.style.display = 'flex';
            }
        });
    }

    const renderExploreResults = (gridEl, data, mode, opts = {}) => {
        const videos    = Array.isArray(data) ? data : (data?.videos || []);
        const playlists = Array.isArray(data) ? [] : (data?.playlists || []);

        if (mode === 'youtube' && !opts.inPlaylist) {
            _lastYtSearchState = { videos, playlists };
            _activePlaylistState = null;
            if (ytPlHeader) ytPlHeader.style.display = 'none';
            if (ytPlControls) { ytPlControls.style.display = 'none'; ytPlControls.innerHTML = ''; }
            if (ytVidHeading) ytVidHeading.style.display = 'flex';
        }

        if (mode === 'youtube' && ytPlSection && ytPlGrid) {
            if (playlists.length > 0 && !opts.inPlaylist) {
                ytPlSection.style.display = 'block';
                ytPlGrid.innerHTML = playlists.map((pl, idx) => `
                    <div class="video-card explore-playlist-card" data-pl-idx="${idx}">
                        <div class="video-thumbnail" style="background:#18181b;">
                            ${pl.thumbnail ? `<img class="thumbnail-image yt-history-thumb" src="${_ytEsc(pl.thumbnail)}" alt="" loading="${idx < 6 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" onload="this.style.opacity='1';" onerror="this.style.display='none';">` : ''}
                            <span class="duration-badge"><i class="fas fa-list-ul"></i> ${_ytEsc(pl.videoCount || 'Playlist')}</span>
                        </div>
                        <div class="video-card-content">
                            <h3 class="video-card-title">${_ytEsc(pl.title)}</h3>
                            <div class="video-card-meta">
                                <span class="channel-badge">${_ytEsc(pl.channel)}</span>
                                <span class="video-date">Playlist</span>
                            </div>
                        </div>
                    </div>
                `).join('');
                ytPlGrid.querySelectorAll('.explore-playlist-card').forEach(card => {
                    const pl = playlists[parseInt(card.dataset.plIdx, 10)];
                    card.addEventListener('click', () => openPlaylistView(pl, { videos, playlists }));
                });
            } else {
                ytPlSection.style.display = 'none';
                ytPlGrid.innerHTML = '';
            }
        }

        if (mode === 'youtube' && ytVidSection) {
            ytVidSection.style.display = (videos.length > 0 || opts.inPlaylist) ? 'block' : 'none';
        }
        if (!gridEl) return;
        if (videos.length === 0) {
            gridEl.innerHTML = playlists.length === 0
                ? '<p class="grid-empty-msg">Keine Videos gefunden.</p>'
                : '';
            return;
        }
        // Im YouTube-Tab normale StreamHub-Videokarten nutzen (Herz, Uhr, Kontextmenü, Playlists, Download)
        if (mode === 'youtube' && typeof createVideoCard === 'function') {
            gridEl.innerHTML = '';
            videos.forEach((rawIt, idx) => {
                const norm = _normalizeYoutubeItem(rawIt);
                if (!norm) return;
                const card = createVideoCard(norm, idx);
                card.classList.add('explore-video-card');
                if (opts.inPlaylist) card.classList.add('explore-playlist-video-card');
                gridEl.appendChild(card);
            });
            return;
        }
        gridEl.innerHTML = videos.map((it, idx) => {
            const ep = it._ep || _parseYtEpisodeInfo(it.title);
            const displayTitle = ep ? ep.shortTitle : it.title;
            return `
            <div class="video-card explore-video-card${opts.inPlaylist ? ' explore-playlist-video-card' : ''}" data-idx="${idx}" title="${_ytEsc(it.title)}">
                <div class="video-thumbnail" style="background:#111;">
                    <img class="thumbnail-image yt-history-thumb" src="${_ytEsc(it.thumbnail)}" alt="" loading="${idx < 6 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" onload="this.style.opacity='1';" onerror="this.style.display='none';">
                    ${ep ? `<span class="yt-ep-badge">${_ytEsc(ep.badge)}</span>` : ''}
                    ${it.duration ? `<span class="duration-badge">${_ytEsc(it.duration)}</span>` : ''}
                </div>
                <div class="video-card-content">
                    ${ep ? `<div class="yt-ep-eyebrow">${_ytEsc(ep.label)}</div>` : ''}
                    <h3 class="video-card-title">${_ytEsc(displayTitle)}</h3>
                    <div class="video-card-meta">
                        <span class="channel-badge">${_ytEsc(it.channel)}</span>
                        ${it.views ? `<span class="video-date">${_ytEsc(it.views)}</span>` : ''}
                    </div>
                </div>
            </div>
        `;
        }).join('');

        gridEl.querySelectorAll('.explore-video-card').forEach(card => {
            const it = videos[parseInt(card.dataset.idx, 10)];
            card.addEventListener('click', async () => {
                if (mode === 'newpipe') {
                    showNotification('Lade Stream…', 'info');
                    if (window.electronAPI?.getYoutubeStream) {
                        const s = await window.electronAPI.getYoutubeStream(it.videoId);
                        if (s && typeof playVideo === 'function') { playVideo(s); return; }
                    }
                    const streamItem = await _fetchPipedStream(it.videoId);
                    if (streamItem && typeof playVideo === 'function') {
                        playVideo(streamItem);
                    } else {
                        _openExternalUrl(it.url);
                    }
                } else {
                    playYoutubeItem(it);
                }
            });
        });
    };

    const renderYtHistoryChips = () => {
        const box = document.getElementById('ytHistoryChips');
        if (!box || typeof getSearchHistory !== 'function') return;
        const list = getSearchHistory().slice(0, 8);
        if (list.length === 0) {
            box.style.display = 'none';
            box.innerHTML = '';
            return;
        }
        box.style.display = 'flex';
        box.innerHTML = `<span style="font-size:0.78rem;color:var(--text-secondary);align-self:center;"><i class="fas fa-history"></i> ${typeof t === 'function' ? t('exp_history') : 'Verlauf'}:</span>` +
            list.map((q, idx) => `<button class="explore-chip yt-hist-chip" data-yh-idx="${idx}">${q}</button>`).join('');
        box.querySelectorAll('.yt-hist-chip').forEach(btn => {
            btn.addEventListener('click', () => {
                const val = list[parseInt(btn.dataset.yhIdx, 10)];
                const ytIn = document.getElementById('ytSearchInput');
                if (ytIn) ytIn.value = val;
                runYoutubeSearch(val, 'youtube');
            });
        });
    };
    renderYtHistoryChips();

    const runYoutubeSearch = async (query, targetMode = 'youtube') => {
        const q = (query || '').trim();
        if (!q) return;
        if (typeof saveSearchQuery === 'function' && !_extractYoutubeId(q)) {
            saveSearchQuery(q);
            renderYtHistoryChips();
        }

        const directId = _extractYoutubeId(q);
        if (directId) {
            if (targetMode === 'newpipe') {
                const streamItem = await _fetchPipedStream(directId);
                if (streamItem && typeof playVideo === 'function') {
                    playVideo(streamItem);
                    return;
                }
                _openExternalUrl(`https://www.youtube.com/watch?v=${directId}`);
                return;
            }
            playYoutubeItem({ videoId: directId, title: `YouTube (${directId})`, url: `https://www.youtube.com/watch?v=${directId}` });
            return;
        }

        const grid = targetMode === 'newpipe'
            ? document.getElementById('npResultsGrid')
            : ytGrid;
        if (ytEmpty && targetMode === 'youtube') ytEmpty.style.display = 'none';
        if (ytVidSection && targetMode === 'youtube') ytVidSection.style.display = 'block';
        if (grid) grid.innerHTML = '<div class="loading-state" style="display:flex;"><div class="spinner"></div><p>Suche läuft…</p></div>';

        const data = await _searchYoutubeUnified(q);
        renderExploreResults(grid, data, targetMode);
    };
    window._runExploreYoutubeSearch = runYoutubeSearch;

    const ytInput = document.getElementById('ytSearchInput');
    const ytBtn   = document.getElementById('ytSearchBtn');
    if (ytBtn) ytBtn.addEventListener('click', () => runYoutubeSearch(ytInput?.value, 'youtube'));
    if (ytInput) ytInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runYoutubeSearch(ytInput.value, 'youtube'); });

    page.querySelectorAll('.explore-chip[data-yt-q]').forEach(chip => {
        chip.addEventListener('click', () => {
            if (ytInput) ytInput.value = chip.dataset.ytQ;
            runYoutubeSearch(chip.dataset.ytQ, 'youtube');
        });
    });

    const ytCloseBtn = document.getElementById('ytCloseEmbedBtn');
    if (ytCloseBtn) {
        ytCloseBtn.addEventListener('click', () => closeYtEmbed(true));
    }
    const ytOpenNewpipeBtn = document.getElementById('ytOpenNewpipeBtn');
    if (ytOpenNewpipeBtn) {
        ytOpenNewpipeBtn.addEventListener('click', () => {
            if (currentEmbedUrl) _openExternalUrl(currentEmbedUrl);
        });
    }

    const npInput   = document.getElementById('npSearchInput');
    const npBtn     = document.getElementById('npSearchBtn');
    const npOpenBtn = document.getElementById('npOpenAppBtn');
    if (npBtn) npBtn.addEventListener('click', () => runYoutubeSearch(npInput?.value, 'newpipe'));
    if (npInput) npInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') runYoutubeSearch(npInput.value, 'newpipe'); });
    if (npOpenBtn) {
        npOpenBtn.addEventListener('click', () => {
            const val = (npInput?.value || '').trim();
            const vid = _extractYoutubeId(val);
            const targetUrl = vid
                ? `https://www.youtube.com/watch?v=${vid}`
                : (val.startsWith('http') ? val : `https://piped.video/results?search_query=${encodeURIComponent(val || 'Dokumentation')}`);
            _openExternalUrl(targetUrl);
        });
    }

    // Embedded Browser + Browser Search/URL History (Dropdown + Auto-Save + Chips)
    const BROWSER_HIST_KEY = 'streamhub_browser_history';
    const formatHistoryLabel = (raw) => {
        try {
            const u = new URL(raw);
            const q = u.searchParams.get('q') || u.searchParams.get('search_query');
            if (q) {
                const site = u.hostname.replace(/^www\./, '').split('.')[0];
                return `${q} (${site})`;
            }
            return (u.hostname.replace(/^www\./, '') + (u.pathname !== '/' ? u.pathname : '')).slice(0, 48);
        } catch {
            return String(raw || '').slice(0, 48);
        }
    };
    const getBrowserHistory = () => {
        try { return JSON.parse(localStorage.getItem(BROWSER_HIST_KEY) || '[]'); } catch { return []; }
    };
    const saveBrowserHistory = (entry) => {
        const clean = (entry || '').trim();
        if (!clean || clean === 'about:blank' || clean === 'https://www.duckduckgo.com/' || clean === 'https://duckduckgo.com/') return;
        const list = getBrowserHistory().filter(x => x !== clean);
        list.unshift(clean);
        localStorage.setItem(BROWSER_HIST_KEY, JSON.stringify(list.slice(0, 20)));
        renderBrowserHistory();
    };
    const removeBrowserHistory = (entry) => {
        const list = getBrowserHistory().filter(x => x !== entry);
        localStorage.setItem(BROWSER_HIST_KEY, JSON.stringify(list));
        renderBrowserHistory();
    };
    const showBrowserDropdown = (filter = '') => {
        const dd = document.getElementById('browserHistoryDropdown');
        if (!dd) return;
        const q = filter.trim().toLowerCase();
        const all = getBrowserHistory();
        const list = all.filter(x => !q || x.toLowerCase().includes(q) || formatHistoryLabel(x).toLowerCase().includes(q));
        if (list.length === 0) {
            dd.innerHTML = `<div class="history-item" style="justify-content:center;color:var(--text-secondary);font-size:0.86rem;"><i class="fas fa-history"></i> ${typeof t === 'function' ? t('exp_hist_empty') : 'Noch kein Browser-Verlauf vorhanden'}</div>`;
            dd.style.display = 'block';
            return;
        }
        dd.innerHTML = list.slice(0, 12).map((entry, idx) => `
            <div class="history-item" data-bdd-idx="${idx}">
                <i class="fas fa-history"></i>
                <span class="history-text" style="flex:1;" title="${entry}">${formatHistoryLabel(entry)}</span>
                <button class="delete-history-btn" data-bdd-del="${idx}" title="Löschen" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;padding:4px;">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('') + `<div class="history-item" id="bddClearAllBtn" style="justify-content:center;color:var(--text-secondary);font-size:0.82rem;border-top:1px solid var(--border-color);"><i class="fas fa-trash-alt"></i> ${typeof t === 'function' ? t('exp_hist_clear') : 'Browser-Verlauf löschen'}</div>`;
        dd.style.display = 'block';
        dd.querySelectorAll('.history-item[data-bdd-idx]').forEach(row => {
            const target = list[parseInt(row.dataset.bddIdx, 10)];
            row.querySelector('.history-text')?.addEventListener('click', (e) => {
                e.stopPropagation();
                dd.style.display = 'none';
                if (window._navigateInAppBrowser) window._navigateInAppBrowser(target);
            });
            row.querySelector('.delete-history-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                removeBrowserHistory(target);
                showBrowserDropdown(document.getElementById('browserUrlInput')?.value || '');
            });
        });
        document.getElementById('bddClearAllBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            localStorage.removeItem(BROWSER_HIST_KEY);
            renderBrowserHistory();
            dd.style.display = 'none';
        });
    };
    const renderBrowserHistory = () => {
        const box = document.getElementById('browserHistoryChips');
        if (!box) return;
        const list = getBrowserHistory();
        if (list.length === 0) {
            box.style.display = 'none';
            box.innerHTML = '';
            return;
        }
        box.style.display = 'flex';
        box.innerHTML = `<span style="font-size:0.78rem;color:var(--text-secondary);align-self:center;"><i class="fas fa-history"></i> Verlauf:</span>` +
            list.slice(0, 8).map((u, idx) => `<button class="explore-chip browser-hist-chip" data-bh-idx="${idx}" title="${u}">${formatHistoryLabel(u).slice(0, 28)}</button>`).join('') +
            `<button id="clearBrowserHistBtn" class="explore-chip" title="Browser-Verlauf löschen" style="opacity:0.75;"><i class="fas fa-trash-alt"></i></button>`;
        box.querySelectorAll('.browser-hist-chip').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = list[parseInt(btn.dataset.bhIdx, 10)];
                if (target && window._navigateInAppBrowser) window._navigateInAppBrowser(target);
            });
        });
        document.getElementById('clearBrowserHistBtn')?.addEventListener('click', () => {
            localStorage.removeItem(BROWSER_HIST_KEY);
            renderBrowserHistory();
        });
        renderBrowserHistoryPanel();
    };
    const renderBrowserHistoryPanel = () => {
        const panel = document.getElementById('browserHistoryPanel');
        if (!panel) return;
        const list = getBrowserHistory();
        const titleTxt = typeof t === 'function' ? t('exp_br_hist_title') : 'Browser-Verlauf';
        const clearTxt = typeof t === 'function' ? t('exp_hist_clear') : 'Browser-Verlauf löschen';
        const emptyTxt = typeof t === 'function' ? t('exp_hist_empty') : 'Noch kein Browser-Verlauf vorhanden';
        const bodyHtml = list.length === 0
            ? `<div class="history-item" style="justify-content:center;color:var(--text-secondary);font-size:0.86rem;"><i class="fas fa-history"></i> ${emptyTxt}</div>`
            : list.map((entry, idx) => `
                <div class="history-item" data-bhp-idx="${idx}">
                    <i class="fas fa-history"></i>
                    <span class="history-text" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${entry}">${formatHistoryLabel(entry)}</span>
                    <button class="delete-history-btn" data-bhp-del="${idx}" title="Löschen" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;padding:4px;">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `).join('');
        panel.innerHTML = `
            <div class="browser-history-panel-head">
                <span><i class="fas fa-history"></i> ${titleTxt} (${list.length})</span>
                <div style="display:flex;gap:0.4rem;">
                    ${list.length > 0 ? `<button id="bhpClearAllBtn" class="btn-secondary btn-sm"><i class="fas fa-trash-alt"></i> ${clearTxt}</button>` : ''}
                    <button id="bhpCloseBtn" class="btn-secondary btn-sm"><i class="fas fa-times"></i></button>
                </div>
            </div>
            <div class="browser-history-panel-list">${bodyHtml}</div>
        `;
        panel.querySelector('#bhpCloseBtn')?.addEventListener('click', () => { panel.style.display = 'none'; });
        panel.querySelector('#bhpClearAllBtn')?.addEventListener('click', () => {
            localStorage.removeItem(BROWSER_HIST_KEY);
            renderBrowserHistory();
        });
        panel.querySelectorAll('.history-item[data-bhp-idx]').forEach(row => {
            const target = list[parseInt(row.dataset.bhpIdx, 10)];
            row.querySelector('.history-text')?.addEventListener('click', () => {
                panel.style.display = 'none';
                if (window._navigateInAppBrowser) window._navigateInAppBrowser(target);
            });
            row.querySelector('.delete-history-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                removeBrowserHistory(target);
            });
        });
    };
    window._refreshExploreHistory = () => {
        renderYtHistoryChips();
        renderBrowserHistory();
    };

    let browserInitialized = false;
    function _initBrowserView() {
        renderBrowserHistory();
        if (browserInitialized) return;
        browserInitialized = true;
        const viewport = document.getElementById('browserViewport');
        const urlInput = document.getElementById('browserUrlInput');
        if (!viewport) return;

        const isElectron = Boolean(window.electronAPI);
        const startUrl = (urlInput?.value || 'https://www.duckduckgo.com').trim();

        const normalizeUrl = (raw) => {
            let u = (raw || '').trim();
            if (!u) return '';
            if (!/^https?:\/\//i.test(u)) {
                u = (u.includes('.') && !u.includes(' ')) ? `https://${u}` : `https://duckduckgo.com/?q=${encodeURIComponent(u)}`;
            }
            return u;
        };

        // Wire browser URL input dropdown + explicit History button toggling inline panel above <webview>
        const histBtn = document.getElementById('browserHistoryBtn');
        if (histBtn) {
            histBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const dd = document.getElementById('browserHistoryDropdown');
                if (dd) dd.style.display = 'none';
                const panel = document.getElementById('browserHistoryPanel');
                if (!panel) return;
                if (panel.style.display === 'block') {
                    panel.style.display = 'none';
                } else {
                    renderBrowserHistoryPanel();
                    panel.style.display = 'block';
                }
            });
        }
        if (urlInput) {
            let _bJustFocused = false;
            urlInput.addEventListener('focus', () => {
                _bJustFocused = true;
                setTimeout(() => { _bJustFocused = false; }, 220);
                showBrowserDropdown('');
            });
            urlInput.addEventListener('click', (e) => {
                e.stopPropagation();
                if (_bJustFocused) return;
                showBrowserDropdown('');
            });
            urlInput.addEventListener('input', () => {
                showBrowserDropdown(urlInput.value);
            });
            document.addEventListener('click', (e) => {
                const dd = document.getElementById('browserHistoryDropdown');
                if (dd && !urlInput.contains(e.target) && !dd.contains(e.target) && (!histBtn || !histBtn.contains(e.target))) {
                    dd.style.display = 'none';
                }
            });
        }

        if (isElectron) {
            viewport.innerHTML = `<webview id="inAppWebview" src="${startUrl}" style="display:flex;width:100%;height:70vh;min-height:480px;border:none;" allowpopups></webview>`;
            const wv = document.getElementById('inAppWebview');
            const navigateWv = (raw) => {
                const u = normalizeUrl(raw);
                if (!u) return;
                saveBrowserHistory(u);
                const dd = document.getElementById('browserHistoryDropdown');
                if (dd) dd.style.display = 'none';
                if (urlInput) urlInput.value = u;
                if (wv) wv.src = u;
            };
            window._navigateInAppBrowser = navigateWv;
            if (wv) {
                wv.addEventListener('did-navigate', (e) => {
                    if (urlInput) urlInput.value = e.url;
                    saveBrowserHistory(e.url);
                });
                wv.addEventListener('did-navigate-in-page', (e) => {
                    if (e.isMainFrame) {
                        if (urlInput) urlInput.value = e.url;
                        saveBrowserHistory(e.url);
                    }
                });
                wv.addEventListener('did-stop-loading', () => {
                    try {
                        const u = wv.getURL();
                        if (u) {
                            if (urlInput) urlInput.value = u;
                            saveBrowserHistory(u);
                        }
                    } catch (_) {}
                });
            }
            document.getElementById('browserBackBtn')?.addEventListener('click', () => { if (wv?.canGoBack()) wv.goBack(); });
            document.getElementById('browserFwdBtn')?.addEventListener('click', () => { if (wv?.canGoForward()) wv.goForward(); });
            document.getElementById('browserReloadBtn')?.addEventListener('click', () => { wv?.reload(); });
            document.getElementById('browserGoBtn')?.addEventListener('click', () => navigateWv(urlInput?.value));
            urlInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') navigateWv(urlInput.value); });
            document.getElementById('browserExtBtn')?.addEventListener('click', () => _openExternalUrl(urlInput?.value || startUrl));
            page.querySelectorAll('.explore-chip[data-browser-url]').forEach(chip => {
                chip.addEventListener('click', () => navigateWv(chip.dataset.browserUrl));
            });
        } else {
            viewport.innerHTML = `<iframe id="inAppBrowserFrame" src="${startUrl}" style="width:100%;height:100%;border:none;background:#fff;"></iframe>`;
            const frame = document.getElementById('inAppBrowserFrame');
            const navigateFrame = (raw) => {
                const u = normalizeUrl(raw);
                if (!u) return;
                saveBrowserHistory(u);
                const dd = document.getElementById('browserHistoryDropdown');
                if (dd) dd.style.display = 'none';
                if (urlInput) urlInput.value = u;
                if (frame) frame.src = u;
            };
            window._navigateInAppBrowser = navigateFrame;
            document.getElementById('browserReloadBtn')?.addEventListener('click', () => { if (frame) frame.src = frame.src; });
            document.getElementById('browserGoBtn')?.addEventListener('click', () => navigateFrame(urlInput?.value));
            urlInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') navigateFrame(urlInput.value); });
            document.getElementById('browserExtBtn')?.addEventListener('click', () => _openExternalUrl(urlInput?.value || startUrl));
            page.querySelectorAll('.explore-chip[data-browser-url]').forEach(chip => {
                chip.addEventListener('click', () => navigateFrame(chip.dataset.browserUrl));
            });
        }
    }

    if (ytEmpty) ytEmpty.style.display = 'flex';
}
if (typeof window !== 'undefined') window.initExplorePage = initExplorePage;

// ── Integrierte YouTube- & Playlist-Ergebnisse in der normalen Suche ─────────
let _ytIntegratedReqId = 0;
let _ytIntegratedState = { query: '', videos: [], playlists: [], loading: false };
let _ytIntegratedExpanded = false;
const YT_INITIAL_LIMIT = 6;
let _activeSearchSource = 'all'; // 'all' | 'mediathek' | 'youtube' | 'playlists'

function _bindSearchSourceTabs() {
    const bar = document.getElementById('searchSourceTabs');
    if (!bar || bar._bound) return;
    bar._bound = true;
    bar.querySelectorAll('.source-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            _activeSearchSource = btn.dataset.source || 'all';
            bar.querySelectorAll('.source-tab').forEach(b => b.classList.toggle('active', b === btn));
            _syncSearchSourceView();
        });
    });
}

function _syncSearchSourceView() {
    const tabsBar   = document.getElementById('searchSourceTabs');
    const ytBox     = document.getElementById('ytIntegratedResults');
    const ytGrid    = document.getElementById('ytIntegratedGrid');
    const ytHeading = document.getElementById('ytIntegratedHeading');
    const moreBtn   = document.getElementById('ytIntegratedMoreBtn');
    const vGrid     = document.getElementById('videoGrid');
    const emptyEl   = document.getElementById('emptyState');

    // Default ist immer "Alle" — keine überladenen Extra-Tabs auf Startseite oder Suche
    if (tabsBar) tabsBar.style.display = 'none';
    if (moreBtn) moreBtn.style.display = 'none';

    const hasQuery = Boolean((currentQuery || '').trim());
    if (!hasQuery) {
        if (ytBox) ytBox.style.display = 'none';
        if (vGrid) vGrid.style.display = 'grid';
        return;
    }

    const mCnt = Array.isArray(currentResults) ? currentResults.length : 0;
    const yCnt = _ytIntegratedState.videos.length;
    const pCnt = _ytIntegratedState.playlists.length;

    if (vGrid) vGrid.style.display = (mCnt > 0) ? 'grid' : 'none';
    // Always hide main loading spinner once ANY results (Mediathek or YouTube) are rendered
    if (mCnt > 0 || yCnt > 0 || pCnt > 0) {
        const loader = document.getElementById('loadingState');
        if (loader) loader.style.display = 'none';
    }
    if (emptyEl) {
        if (mCnt === 0 && !_searchInProgress && !_ytIntegratedState.loading && yCnt === 0 && pCnt === 0) {
            emptyEl.style.display = 'flex';
            const noResTxt = typeof t === 'function' ? t('search_no_mediathek') : 'Keine Treffer für';
            const subTxt = typeof t === 'function' ? t('search_no_mediathek_sub') : 'Versuche einen anderen Suchbegriff oder prüfe die Rechtschreibung.';
            const dymTxt = typeof t === 'function' ? t('search_did_you_mean') : 'Meintest du';
            const typo = (typeof findTypoSuggestion === 'function') ? findTypoSuggestion(currentQuery) : null;
            const typoHtml = typo
                ? `<div class="yt-did-you-mean" style="justify-content:center;margin-top:14px;">
                       <i class="fas fa-magic" style="color:#818cf8;"></i> ${dymTxt}
                       <button type="button" id="ytTypoRetryBtn">${_ytEsc(typo)}</button>?
                   </div>`
                : '';
            emptyEl.innerHTML = `
                <i class="fas fa-search" style="font-size:1.6rem;opacity:0.65;"></i>
                <h3>${noResTxt} „${_ytEsc(currentQuery)}“</h3>
                <p>${subTxt}</p>
                ${typoHtml}
            `;
            const typoBtn = document.getElementById('ytTypoRetryBtn');
            if (typoBtn && typo) typoBtn.addEventListener('click', () => performSearch(typo));
        } else if (mCnt > 0 || yCnt > 0 || pCnt > 0 || _ytIntegratedState.loading || _searchInProgress) {
            emptyEl.style.display = 'none';
        }
    }

    if (!ytBox || !ytGrid) return;

    // Compact M3 default: show first 6 cards so YouTube never floods the whole phone screen.
    // Toggle button reveals ALL items cleanly.
    const allItems = [..._ytIntegratedState.playlists, ..._ytIntegratedState.videos];
    const items = _ytIntegratedExpanded ? allItems : allItems.slice(0, YT_INITIAL_LIMIT);

    if (ytHeading) {
        ytHeading.textContent = (_ytIntegratedState.loading && allItems.length === 0)
            ? 'YouTube'
            : `YouTube (${allItems.length})`;
    }
    if (moreBtn) {
        if (allItems.length > YT_INITIAL_LIMIT) {
            moreBtn.style.display = 'inline-flex';
            const showAllTpl = typeof t === 'function' ? t('yt_show_all') : 'Alle {n} anzeigen';
            const showLessLbl = typeof t === 'function' ? t('yt_show_less') : 'Weniger anzeigen';
            moreBtn.textContent = _ytIntegratedExpanded
                ? showLessLbl
                : showAllTpl.replace('{n}', String(allItems.length));
            if (!moreBtn._ytExpandBound) {
                moreBtn._ytExpandBound = true;
                moreBtn.addEventListener('click', () => {
                    _ytIntegratedExpanded = !_ytIntegratedExpanded;
                    _syncSearchSourceView();
                });
            }
        } else {
            moreBtn.style.display = 'none';
        }
    }
    ytBox.classList.toggle('yt-integrated-compact', mCnt > 0);

    if (_ytIntegratedState.loading && items.length === 0) {
        // Während Mediathek noch lädt oder bereits Treffer hat, KEIN störendes "YouTube (0) Suche..." anzeigen!
        if (_searchInProgress || mCnt > 0) {
            ytBox.style.display = 'none';
            ytGrid.innerHTML = '';
            return;
        }
        ytBox.style.display = 'block';
        const sLbl = typeof t === 'function' ? t('search_loading') : 'Suche…';
        ytGrid.innerHTML = `<div style="padding:0.5rem 0;color:var(--text-secondary);font-size:0.88rem;"><i class="fas fa-spinner fa-spin"></i> ${sLbl}</div>`;
        return;
    }
    if (items.length === 0) {
        ytBox.style.display = 'none';
        ytGrid.innerHTML = '';
        return;
    }

    ytBox.style.display = 'block';
    ytGrid.innerHTML = '';
    items.forEach((it, idx) => {
        if (it.type === 'playlist') {
            const card = document.createElement('div');
            card.className = 'video-card yt-int-card';
            card.title = it.title || 'Playlist';
            card.innerHTML = `
                <div class="video-thumbnail" style="background:linear-gradient(135deg,#18181b,#27272a);">
                    ${it.thumbnail ? `<img class="thumbnail-image yt-history-thumb" src="${_ytEsc(it.thumbnail)}" alt="" loading="${idx < 6 ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" onload="this.style.opacity='1';" onerror="this.style.display='none';">` : ''}
                    <span class="duration-badge"><i class="fas fa-list-ul"></i> ${_ytEsc(it.videoCount || 'Playlist')}</span>
                </div>
                <div class="video-card-content">
                    <h3 class="video-card-title">${_ytEsc(it.title)}</h3>
                    <div class="video-card-meta">
                        <span class="channel-badge">${_ytEsc(it.channel)}</span>
                        <span class="video-date">Playlist</span>
                    </div>
                </div>
            `;
            card.addEventListener('click', () => {
                if (typeof initExplorePage === 'function') initExplorePage();
                if (typeof window._openYoutubePlaylistInExplore === 'function') {
                    window._openYoutubePlaylistInExplore(it);
                } else {
                    _openExternalUrl(it.url);
                }
            });
            ytGrid.appendChild(card);
            return;
        }
        const norm = _normalizeYoutubeItem(it);
        if (!norm) return;
        if (typeof createVideoCard === 'function') {
            const card = createVideoCard(norm, idx);
            card.classList.add('yt-int-card');
            ytGrid.appendChild(card);
        }
    });
}

async function _updateIntegratedYoutubeSearch(query, opts = {}) {
    const q = (query || '').trim();
    if (!q) {
        _ytIntegratedState = { query: '', videos: [], playlists: [], loading: false };
        _activeSearchSource = 'all';
        _syncSearchSourceView();
        return;
    }

    _activeSearchSource = 'all';
    _ytIntegratedExpanded = false;
    const reqId = ++_ytIntegratedReqId;
    _ytIntegratedState = { query: q, videos: [], playlists: [], loading: true };
    _syncSearchSourceView();

    let videos = [];
    let playlists = [];
    try {
        const res = await _searchYoutubeUnified(q);
        videos = res.videos || [];
        playlists = res.playlists || [];
    } catch (_) {}

    if (reqId !== _ytIntegratedReqId) return;
    _ytIntegratedState = { query: q, videos, playlists, loading: false };
    _syncSearchSourceView();
}

console.log('[explore.js] loaded');
