/**
 * ============================================================================
 * StreamHub — Video-Player, Rotation/Fullscreen-Fix & Vorschläge (js/player.js)
 * ============================================================================
 * Verantwortlich für:
 *  - Video-Modal öffnen/schließen & Quellen laden (MP4 + HLS via hls.js)
 *  - Android Rotations- & Black-Screen-Fix (_onAndroidOrientationChange +
 *    _refreshVideoCompositor + CSS-Querformat-Vollbild .is-landscape-fullscreen)
 *  - Kompakte Video-Vorschläge ("Ähnliche Videos") inkl. Kinderfilter & Thumbnails
 *  - Miniplayer, Android PiP Bounds, Seek-/Volume-Overlays & Hold-for-2x
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, thumbnails.js, cards.js
 */

'use strict';

// Zustand für manuelles Beenden des Querformat-CSS-Vollbilds (wird bei Hochformat zurückgesetzt)
let _manualExitLandscapeFs = false;
// Verhindert Doppelauslösung identischer Orientierungen (Java 150 ms + JS 180 ms),
// ohne echte schnelle Drehungen (Hoch <-> Quer) zu verschlucken.
let _lastOrientCallTs = 0;
let _lastOrientState = null;

// ── Android Compositor & Rotations-Schutz (Black-Screen Fix) ──────────────────

/**
 * Stößt ein leichtes Layout-/GPU-Repaint auf dem <video>-Element an.
 * Nötig unter Android WebView, damit der Hardware-Video-Surface nach
 * Orientierungswechseln oder Fullscreen-Übergängen sauber neu gezeichnet wird
 * und nicht bei laufendem Ton schwarz bleibt.
 */
function _refreshVideoCompositor() {
    const vp = document.getElementById('videoPlayer');
    if (!vp) return;
    try {
        const prevTransform = vp.style.transform || '';
        const prevOpacity = vp.style.opacity || '';
        const prevWillChange = vp.style.willChange || '';
        const raf = typeof requestAnimationFrame === 'function'
            ? requestAnimationFrame
            : (fn) => setTimeout(fn, 16);

        // Leichtes Subpixel-Translate + Opacity-Impuls erzwingen echte Viz-Neukomposition
        // inklusive SurfaceView-Hole-Punch-Aktualisierung im Android WebView.
        vp.style.willChange = 'transform, opacity';
        vp.style.transform = 'translateZ(0) scale(0.9999)';
        vp.style.opacity = '0.998';
        void vp.offsetHeight; // Reflow erzwingen

        raf(() => {
            vp.style.transform = prevTransform;
            vp.style.opacity = prevOpacity;
            vp.style.willChange = prevWillChange;
        });
    } catch (_) {}
}
if (typeof window !== 'undefined') window._refreshVideoCompositor = _refreshVideoCompositor;

/**
 * Prüft zuverlässig, ob gerade ein Video aktiv ist (auch bei HLS / MediaSource,
 * wo `video.src` leer sein kann und nur `currentSrc` oder `hlsInstance` gesetzt ist).
 */
function _hasActiveVideoStream(vp) {
    if (!vp) return false;
    return Boolean(vp.currentSrc || vp.src || hlsInstance || window.currentPlayingVideo);
}

/**
 * Einheitliche Handler-Funktion für Orientierungswechsel (Android Java Callback & WebView).
 * Verwendet im Mobil-Querformat einen stabilen CSS-Vollbildmodus (#videoModal.is-landscape-fullscreen),
 * statt während der Drehung `requestFullscreen()` auszulösen (was unter Android Capacitor
 * die Video-Fläche zerstört und zu schwarzem Bild bei laufendem Ton führt).
 *
 * @param {boolean} isLandscape
 */
function _onAndroidOrientationChange(isLandscape) {
    const targetLandscape = Boolean(isLandscape);
    const now = Date.now();
    // Nur doppelte Meldungen für *dieselbe* Orientierung innerhalb 350 ms ignorieren;
    // ein echter Wechsel (true <-> false) wird immer sofort verarbeitet.
    if (_lastOrientState === targetLandscape && (now - _lastOrientCallTs) < 350) return;
    _lastOrientCallTs = now;
    _lastOrientState = targetLandscape;

    const vm = document.getElementById('videoModal');
    const vp = document.getElementById('videoPlayer');

    if (!targetLandscape) {
        _manualExitLandscapeFs = false;
    }

    if (!vm || !vm.classList.contains('active') || vm.classList.contains('modal-minimized') || !_hasActiveVideoStream(vp)) {
        if (vm) vm.classList.remove('is-landscape-fullscreen');
        return;
    }

    const trailerContainer = document.getElementById('trailerPlayerContainer');
    const isTrailerOpen = trailerContainer && trailerContainer.style.display !== 'none';

    if (targetLandscape && !isTrailerOpen && !_manualExitLandscapeFs) {
        vm.classList.add('is-landscape-fullscreen');
    } else {
        vm.classList.remove('is-landscape-fullscreen');
    }

    // Falls zuvor natives Fullscreen aktiv war und ins Hochformat zurückgedreht wurde, sauber beenden
    if (!targetLandscape && typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
    }

    // WebView Video-Layer gestaffelt neu zeichnen (sofort + 160 ms + 350 ms Sicherheitsnetz)
    const raf = typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : (fn) => setTimeout(fn, 16);
    raf(() => _refreshVideoCompositor());
    setTimeout(() => {
        _refreshVideoCompositor();
        if (typeof window !== 'undefined' && typeof window._updateAndroidPipBounds === 'function') {
            window._updateAndroidPipBounds();
        }
    }, 160);
    setTimeout(() => _refreshVideoCompositor(), 350);
}
if (typeof window !== 'undefined') window._onAndroidOrientationChange = _onAndroidOrientationChange;

// ── Video öffnen, laden & schließen ───────────────────────────────────────────

/** Öffnet den Video-Player für ein Video-Item inkl. Metadaten, Qualität & Fortsetzen */
function playVideo(item) {
    try {
        const videoUrl = item.url_video_hd || item.url_video || item.url_video_low;
        window.currentPlayingVideo = item;
        window._currentPlayingItem = item;
        _manualExitLandscapeFs = false;
        if (typeof window.resetVideoZoom === 'function') window.resetVideoZoom();
        document.title = '[PLAYING] ' + (item.title || 'StreamHub');

        if (videoPlayer) {
            videoPlayer.playsInline = true;
            videoPlayer.setAttribute('playsinline', '');
        }

        if (videoModal) {
            videoModal.classList.remove('modal-minimized');
            videoModal.classList.add('active', 'modal-tap-guard');
            setTimeout(() => videoModal.classList.remove('modal-tap-guard'), 350);
            // Falls das Handy beim Öffnen bereits im Querformat liegt, CSS-Vollbild direkt anwenden
            const isMobileLandscape = typeof window !== 'undefined' &&
                window.innerWidth > window.innerHeight &&
                window.innerHeight <= 580;
            videoModal.classList.toggle('is-landscape-fullscreen', isMobileLandscape);
        }

        try {
            if (window.AndroidNativeTheme?.updatePipAutoEnter) window.AndroidNativeTheme.updatePipAutoEnter(true);
        } catch (e) {}
        if (window._syncNativeBackHandler) window._syncNativeBackHandler();
        setTimeout(() => { if (typeof window._updateAndroidPipBounds === 'function') window._updateAndroidPipBounds(); }, 250);
        setTimeout(() => { if (typeof window._reinitHoldZone2x === 'function') window._reinitHoldZone2x(); }, 80);

        const descEl = document.getElementById('videoDescription');
        if (!videoUrl) {
            console.warn('[playVideo] Video-URL nicht verfügbar');
            if (descEl) descEl.textContent = 'Hinweis: Für diesen Inhalt ist aktuell kein direkter Video-Stream verfügbar.';
        }

        // Metadaten setzen
        const titleEl    = document.getElementById('videoTitle');
        const channelEl  = document.getElementById('videoChannel');
        const durationEl = document.getElementById('videoDuration');
        const dateEl     = document.getElementById('videoDate');

        if (titleEl)    titleEl.textContent = cleanEpisodeTitle(item.title);
        if (channelEl) {
            channelEl.textContent = item.channel;
            const colors = senderColors[item.channel];
            channelEl.style.background = colors ? colors[0] : '';
        }
        if (durationEl) durationEl.textContent = `${Math.round(item.duration / 60)} Min`;
        if (dateEl)     dateEl.textContent = formatDate(new Date(item.timestamp * 1000));

        // ── Sternebewertung + TMDB-Bewertung ─────────────────────────────────
        const ratingEl = document.getElementById('videoRating');
        if (ratingEl) {
            const ratingKey = 'rating_' + (item.id || encodeURIComponent(item.title || ''));
            const savedRating = parseInt(localStorage.getItem(ratingKey) || '0', 10);
            ratingEl.style.display = 'inline-flex';
            ratingEl.style.alignItems = 'center';
            ratingEl.style.gap = '2px';
            ratingEl.style.cursor = 'pointer';
            ratingEl.title = 'Bewertung abgeben';

            const renderStars = (current) => {
                ratingEl.innerHTML = '';
                for (let i = 1; i <= 5; i++) {
                    const star = document.createElement('i');
                    star.className = i <= current ? 'fas fa-star' : 'far fa-star';
                    star.style.cssText = `color:${i <= current ? '#eab308' : '#64748b'};font-size:1rem;transition:color 0.15s;`;
                    star.dataset.val = i;
                    star.addEventListener('mouseenter', () => renderStars(i));
                    star.addEventListener('mouseleave', () => renderStars(parseInt(localStorage.getItem(ratingKey) || '0', 10)));
                    star.addEventListener('click', () => {
                        localStorage.setItem(ratingKey, i);
                        renderStars(i);
                    });
                    ratingEl.appendChild(star);
                }
                const lbl = document.createElement('span');
                lbl.style.cssText = 'font-size:0.75rem;color:#94a3b8;margin-left:4px;';
                lbl.textContent = current > 0 ? current + '/5' : (typeof t === 'function' ? t('rate_lbl') : 'Bewerten');
                ratingEl.appendChild(lbl);
            };
            renderStars(savedRating);

            const apiKey = localStorage.getItem('tmdbApiKey') || '';
            const seriesTitle = (item.topic && item.topic.trim() && item.topic.trim() !== (item.title || '').trim())
                ? item.topic.trim()
                : null;
            const episodeTitle = _cleanTitleForTmdb(item.title) || (item.title || '').trim();

            const renderBadge = (vote_average, title, typeLabel) => {
                if (!ratingEl) return;
                const tmdbBadge = document.createElement('span');
                tmdbBadge.style.cssText = 'font-size:0.75rem;color:#94a3b8;margin-left:8px;background:rgba(255,255,255,0.06);padding:2px 6px;border-radius:4px;cursor:default;display:inline-flex;align-items:center;gap:4px;';
                const numStars = Math.round(vote_average / 2);
                let starsHtml = '';
                for (let s = 0; s < 5; s++) {
                    starsHtml += s < numStars
                        ? '<i class="fas fa-star" style="color:#f59e0b;font-size:0.7rem;"></i>'
                        : '<i class="far fa-star" style="color:#475569;font-size:0.7rem;"></i>';
                }
                tmdbBadge.innerHTML = `<span>${starsHtml}</span> <span>${vote_average.toFixed(1)}/10 (${typeLabel})</span>`;
                tmdbBadge.title = `TMDb (${typeLabel}): ${title}`;
                ratingEl.appendChild(tmdbBadge);
            };

            if (!navigator.onLine) {
                const cached = localStorage.getItem(`tmdb_cache_${episodeTitle.toLowerCase()}`);
                if (cached) {
                    try {
                        const c = JSON.parse(cached);
                        renderBadge(c.vote_average, c.title, c.typeLabel || 'Cached');
                    } catch {}
                } else {
                    const offBadge = document.createElement('span');
                    offBadge.style.cssText = 'font-size:0.75rem;color:#94a3b8;margin-left:8px;opacity:0.7;';
                    offBadge.innerHTML = `<i class="fas fa-wifi" style="margin-right:3px;"></i>Bewertung offline`;
                    ratingEl.appendChild(offBadge);
                }
            } else if (apiKey && apiKey !== 'YOUR_API_KEY_HERE' && item.title && !item.isLocal) {
                const epCacheKey = `tmdb_cache_${episodeTitle.toLowerCase()}`;
                const cachedEp = localStorage.getItem(epCacheKey);
                if (cachedEp) {
                    try {
                        const c = JSON.parse(cachedEp);
                        renderBadge(c.vote_average, c.title, c.typeLabel || 'Folge');
                    } catch {}
                } else {
                    fetch(`${TMDB_BASE_URL}/search/multi?api_key=${apiKey}&language=de-DE&query=${encodeURIComponent(episodeTitle)}`)
                        .then(res => res.json())
                        .then(data => {
                            const match = (data.results || []).find(r => r.vote_average > 0);
                            if (match) {
                                const epT = typeof t === 'function' ? t('ep_single') : 'Folge';
                                renderBadge(match.vote_average, match.title || match.name, epT);
                                localStorage.setItem(epCacheKey, JSON.stringify({ vote_average: match.vote_average, title: match.title || match.name, typeLabel: epT }));
                            } else if (seriesTitle) {
                                const serCacheKey = `tmdb_cache_${seriesTitle.toLowerCase()}`;
                                fetch(`${TMDB_BASE_URL}/search/multi?api_key=${apiKey}&language=de-DE&query=${encodeURIComponent(seriesTitle)}`)
                                    .then(res => res.json())
                                    .then(sData => {
                                        const sMatch = (sData.results || []).find(r => r.vote_average > 0);
                                        if (sMatch) {
                                            const serT = typeof t === 'function' ? t('series_lbl') : 'Serie';
                                            renderBadge(sMatch.vote_average, sMatch.name || sMatch.title, serT);
                                            localStorage.setItem(serCacheKey, JSON.stringify({ vote_average: sMatch.vote_average, title: sMatch.name || sMatch.title, typeLabel: serT }));
                                        }
                                    })
                                    .catch(() => {});
                            }
                        })
                        .catch(err => console.warn('TMDb live rating error:', err));
                }
            }
        }

        // Beschreibung mit "Mehr anzeigen"
        const description = item.description || item.topic || 'Keine Beschreibung';
        if (descEl && videoUrl) {
            if (description.length > 200) {
                const short = description.substring(0, 200) + '...';
                const descId = 'descText_' + Date.now();
                descEl.innerHTML = `
                    <span id="${descId}">${short}</span>
                    <button class="more-btn" data-desc-id="${descId}" data-full="${encodeURIComponent(description)}" data-short="${encodeURIComponent(short)}" onclick="window.toggleModalDesc(this)">
                        ${typeof t === 'function' ? t('more_show') : 'Mehr anzeigen'}
                    </button>
                `;
            } else {
                descEl.textContent = description;
            }
        }

        window.currentVideoUrl = videoUrl;
        window.currentVideoTitle = item.title;

        // "Zur Serie" Button & Topic-Badge
        const seriesTopic    = (item.topic && item.topic.trim()) || '';
        const topicBadge     = document.getElementById('videoTopicBadge');
        const topicName      = document.getElementById('videoTopicName');
        const modalSeriesBtn = document.getElementById('modalSeriesBtn');

        if (seriesTopic && seriesTopic.toLowerCase() !== (item.title || '').toLowerCase()) {
            if (topicBadge && topicName) {
                topicName.textContent = seriesTopic;
                topicBadge.style.display = 'inline-flex';
                topicBadge.onclick = () => { closeVideoModal(); openSeriesDetail(seriesTopic, [item]); };
            }
            if (modalSeriesBtn) {
                modalSeriesBtn.style.display = 'inline-flex';
                modalSeriesBtn.onclick = () => { closeVideoModal(); openSeriesDetail(seriesTopic, [item]); };
            }
        } else {
            if (topicBadge) topicBadge.style.display = 'none';
            if (modalSeriesBtn) modalSeriesBtn.style.display = 'none';
        }

        // Trailer-Button
        const trailerBtn = document.getElementById('trailerBtn');
        if (trailerBtn) {
            trailerBtn.style.display = (item.title && !item.isLocal) ? 'inline-flex' : 'none';
        }

        // Abonnieren-Button
        const subscribeBtn = document.getElementById('subscribeBtn');
        if (subscribeBtn) {
            const subTerm = (item.topic && item.topic.trim()) ? item.topic.trim() : item.title;
            const updateSubBtn = () => {
                const isSubbed = getAbos().some(a => a.term.toLowerCase() === subTerm.toLowerCase());
                const lbl = typeof t === 'function' ? t(isSubbed ? 'sub_active' : 'player_subscribe') : (isSubbed ? 'Abonniert' : 'Abonnieren');
                subscribeBtn.innerHTML = isSubbed ? `<i class="fas fa-bell-slash"></i> ${lbl}` : `<i class="fas fa-bell"></i> ${lbl}`;
                subscribeBtn.classList.toggle('btn-subscribed', isSubbed);
            };
            updateSubBtn();
            subscribeBtn.onclick = () => {
                const abos = getAbos();
                const idx = abos.findIndex(a => a.term.toLowerCase() === subTerm.toLowerCase());
                if (idx >= 0) abos.splice(idx, 1);
                else abos.push({ term: subTerm, addedAt: Date.now() });
                saveAbos(abos);
                updateSubBtn();
            };
        }

        // Merkliste / Später-Buttons im Modal
        const modalWLBtn = document.getElementById('modalWatchlistBtn');
        if (modalWLBtn) {
            const syncWLBtn = () => {
                const active = isInWatchlist(item);
                modalWLBtn.classList.toggle('action-btn-active', active);
                const lbl = typeof t === 'function' ? t(active ? 'wl_saved' : 'player_watchlist') : (active ? 'Gemerkt' : 'Merkliste');
                modalWLBtn.innerHTML = `<i class="fas fa-heart"></i> ${lbl}`;
            };
            syncWLBtn();
            modalWLBtn.onclick = () => { toggleWatchlist(item, null); syncWLBtn(); };
        }

        const modalWLaterBtn = document.getElementById('modalWatchLaterBtn');
        if (modalWLaterBtn) {
            const syncWLaterBtn = () => {
                const active = isInWatchLater(item);
                modalWLaterBtn.classList.toggle('action-btn-active', active);
                const lbl = typeof t === 'function' ? t(active ? 'lat_saved' : 'player_later') : (active ? 'Gespeichert' : 'Später');
                modalWLaterBtn.innerHTML = `<i class="${active ? 'fas fa-clock' : 'far fa-clock'}"></i> ${lbl}`;
            };
            syncWLaterBtn();
            modalWLaterBtn.onclick = () => { toggleWatchLater(item, null); syncWLaterBtn(); };
        }

        // Qualitäts-Auswahl (inkl. echte YouTube-Auflösungen bei NewPipe/InnerTube-Streams)
        const qualitySelector = document.getElementById('qualitySelector');
        if (qualitySelector) {
            qualitySelector.innerHTML = '';
            const qualities = [];
            if (Array.isArray(item._ytQualities) && item._ytQualities.length > 0) {
                item._ytQualities.forEach(q => qualities.push({ label: q.label, url: q.url }));
            } else {
                if (item.url_video_hd)  qualities.push({ label: 'HD',      url: item.url_video_hd });
                if (item.url_video)     qualities.push({ label: typeof t === 'function' ? t('qual_normal') : 'Normal',  url: item.url_video });
                if (item.url_video_low) qualities.push({ label: typeof t === 'function' ? t('qual_low') : 'Niedrig', url: item.url_video_low });
            }

            qualities.forEach((q, idx) => {
                const option = document.createElement('option');
                option.value = q.url;
                option.textContent = q.label;
                if (item._ytQualities ? q.url === item.url_video : idx === 0) option.selected = true;
                qualitySelector.appendChild(option);
            });

            qualitySelector.onchange = (e) => loadVideoSource(e.target.value, videoPlayer ? videoPlayer.currentTime : 0);
            if (typeof syncCustomSelect === 'function') syncCustomSelect(qualitySelector);
        }

        // Tempo-Auswahl
        const speedSelector = document.getElementById('speedSelector');
        if (speedSelector) {
            speedSelector.value = '1.0';
            speedSelector.onchange = (e) => {
                const rate = parseFloat(e.target.value) || 1.0;
                if (videoPlayer) videoPlayer.playbackRate = rate;
            };
            if (typeof syncCustomSelect === 'function') syncCustomSelect(speedSelector);
        }

        // Untertitel-Auswahl
        const subtitleSelector          = document.getElementById('subtitleSelector');
        const subtitleSelectorContainer = document.getElementById('subtitleSelectorContainer');
        const subtitleTrack             = document.getElementById('subtitleTrack');

        if (subtitleTrack) {
            subtitleTrack.src = '';
            if (videoPlayer?.textTracks) {
                Array.from(videoPlayer.textTracks).forEach(t => { t.mode = 'disabled'; });
            }
        }
        if (hlsInstance) {
            hlsInstance.subtitleTrack = -1;
            hlsInstance.subtitleDisplay = false;
        }

        if (subtitleSelector && subtitleSelectorContainer) {
            subtitleSelector.innerHTML = '<option value="off" selected>Aus</option>';
            if (item.url_subtitle) {
                subtitleSelectorContainer.style.display = 'flex';
                const opt = document.createElement('option');
                opt.value = item.url_subtitle;
                opt.textContent = 'Deutsch';
                subtitleSelector.appendChild(opt);
                if (subtitleTrack) subtitleTrack.src = item.url_subtitle;
                subtitleSelector.disabled = false;
            } else {
                subtitleSelectorContainer.style.display = 'none';
            }

            subtitleSelector.onchange = (e) => {
                if (!subtitleTrack) return;
                const enableSub = () => {
                    if (videoPlayer?.textTracks?.length > 0) {
                        const track = videoPlayer.textTracks[0];
                        if (e.target.value === 'off') {
                            track.mode = 'disabled';
                        } else {
                            subtitleTrack.src = e.target.value;
                            track.mode = 'showing';
                        }
                    }
                };
                enableSub();
                setTimeout(enableSub, 100);
                setTimeout(enableSub, 500);
            };
            if (typeof syncCustomSelect === 'function') syncCustomSelect(subtitleSelector);
        }

        // Wiedergabe-Fortschritt fortsetzen
        let resumeTime = 0;
        const progressKey = getVideoProgressKey(item);
        const progress = progressKey ? getVideoProgress(progressKey) : null;
        if (progress && progress.currentTime > 5) {
            resumeTime = progress.currentTime;
            setTimeout(() => {
                const container = document.querySelector('.video-player-container');
                if (!container) return;
                const toast = document.createElement('div');
                toast.className = 'resume-toast';
                toast.style.cssText = 'position:absolute;bottom:80px;left:50%;transform:translateX(-50%);background:rgba(9,9,11,0.85);color:#f8fafc;padding:8px 16px;border-radius:20px;font-size:0.85rem;font-weight:500;border:1px solid var(--primary-color);z-index:10000;pointer-events:none;opacity:1;transition:opacity 0.5s ease;';
                const min = Math.floor(resumeTime / 60);
                const sec = Math.floor(resumeTime % 60).toString().padStart(2, '0');
                toast.textContent = `Wiedergabe bei ${min}:${sec} fortgesetzt`;
                container.appendChild(toast);
                setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 500); }, 2500);
            }, 800);
        }

        // Scrollposition des Modals bei Videowechsel zurücksetzen & VOD-Buttons einblenden
        ['videoModal', '.video-modal-body', '.video-details'].forEach(sel => {
            const el = sel.startsWith('.') ? document.querySelector(sel) : document.getElementById(sel);
            if (el) el.scrollTop = 0;
        });
        ['modalWatchlistBtn', 'modalWatchLaterBtn', 'subscribeBtn', 'downloadBtn', 'shareBtn'].forEach(id => {
            const b = document.getElementById(id);
            if (b) b.style.display = '';
        });
        const qBox = document.getElementById('qualitySelector')?.closest('.quality-selector-container');
        if (qBox) qBox.style.display = '';

        if (typeof window._attachSyncAudio === 'function') {
            window._attachSyncAudio(videoPlayer, item._ytAudioUrl || null, 'ytSyncAudio');
        }
        const startUrl = (item._ytQualities && item.url_video) ? item.url_video : videoUrl;
        if (startUrl) loadVideoSource(startUrl, resumeTime);

        if (videoModal) videoModal.classList.add('active');
        saveToRecentlyWatched(item);

        // Ähnliche Videos laden (sofern kein lokales Video)
        if (!item.isLocal) {
            loadSimilarVideos(item.topic, item.channel || item.sender, videoUrl || '', item.title || '');
        } else {
            const simSec = document.getElementById('similarVideosSection');
            if (simSec) simSec.style.display = 'none';
        }
    } catch (error) {
        console.error('[playVideo] Error:', error);
    }
}

/** Prüft ob iOS / iPadOS (inkl. iPadOS 13+ Desktop-UA mit Touch) */
function _isAppleMobile() {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Setzt Preload & Inline-Attribute für flüssiges Buffering (v.a. iPadOS/Safari) */
function _prepareVideoPreload(vp) {
    if (!vp) return;
    vp.preload = 'auto';
    vp.playsInline = true;
    vp.setAttribute('preload', 'auto');
    vp.setAttribute('playsinline', '');
    vp.setAttribute('webkit-playsinline', '');
}
if (typeof window !== 'undefined') window._prepareVideoPreload = _prepareVideoPreload;
if (typeof window !== 'undefined') window._isAppleMobile = _isAppleMobile;

/** Initialisiert den Buffering-Indikator am <video>-Element (einmalig) */
function _initBufferSpinner(vp) {
    if (!vp || vp._bufferSpinnerBound) return;
    vp._bufferSpinnerBound = true;
    const setSpin = (show) => {
        const el = document.getElementById('videoBufferSpinner');
        // Native <video controls> already renders its own buffering spinner; avoid showing a duplicate
        if (el) el.style.display = (show && !vp.controls) ? 'flex' : 'none';
    };
    vp.addEventListener('waiting', () => { if (!vp.paused) setSpin(true); });
    vp.addEventListener('stalled', () => { if (!vp.paused && vp.readyState < 3) setSpin(true); });
    vp.addEventListener('playing', () => setSpin(false));
    vp.addEventListener('canplay', () => setSpin(false));
    vp.addEventListener('pause', () => setSpin(false));
    vp.addEventListener('ended', () => setSpin(false));
    vp.addEventListener('emptied', () => setSpin(false));
}

/** Deaktiviert automatisch aktivierte HLS-/Stream-Untertitel, sofern der Nutzer keine gewählt hat */
function _enforceSubtitlePreference(vp) {
    if (!vp) return;
    const sel = document.getElementById('subtitleSelector');
    if (sel && sel.value && sel.value !== 'off') return;
    if (hlsInstance) {
        hlsInstance.subtitleTrack = -1;
        hlsInstance.subtitleDisplay = false;
    }
    if (vp.textTracks) {
        Array.from(vp.textTracks).forEach(t => {
            if (t.mode !== 'disabled') t.mode = 'disabled';
        });
    }
}

/** Lädt einen Stream oder eine MP4-Datei in das <video>-Element (inkl. Resume-Seek) */
function loadVideoSource(videoUrl, resumeTime = 0) {
    try {
        if (!videoPlayer || !videoUrl) return;
        _prepareVideoPreload(videoPlayer);
        _initBufferSpinner(videoPlayer);
        if (!videoPlayer._subtitleGuardBound && videoPlayer.textTracks?.addEventListener) {
            videoPlayer._subtitleGuardBound = true;
            videoPlayer.textTracks.addEventListener('addtrack', () => _enforceSubtitlePreference(videoPlayer));
            videoPlayer.addEventListener('loadedmetadata', () => _enforceSubtitlePreference(videoPlayer));
        }

        if (resumeTime > 0) {
            let seeked = false;
            const performSeek = () => {
                if (seeked) return;
                try {
                    videoPlayer.currentTime = resumeTime;
                    seeked = true;
                } catch (err) {
                    console.warn('[Resume] Seek failed:', err);
                }
            };

            videoPlayer.addEventListener('loadedmetadata', performSeek, { once: true });
            videoPlayer.addEventListener('canplay', performSeek, { once: true });

            const onPlaying = () => {
                if (!seeked) performSeek();
                else if (Math.abs(videoPlayer.currentTime - resumeTime) > 3) {
                    try { videoPlayer.currentTime = resumeTime; } catch (_) {}
                }
                videoPlayer.removeEventListener('playing', onPlaying);
            };
            videoPlayer.addEventListener('playing', onPlaying);
            if (videoPlayer.readyState >= 1) performSeek();
        }

        if (hlsInstance) {
            hlsInstance.destroy();
            hlsInstance = null;
        }

        const preferNativeHls = _isAppleMobile() && videoPlayer.canPlayType('application/vnd.apple.mpegurl');
        if (videoUrl.includes('.m3u8') && typeof Hls !== 'undefined' && !preferNativeHls) {
            if (Hls.isSupported()) {
                hlsInstance = new Hls({
                    enableWorker: true,
                    lowLatencyMode: false,
                    startFragPrefetch: true,
                    maxBufferLength: 30,
                    maxMaxBufferLength: 60,
                    maxBufferSize: 60 * 1000 * 1000,
                    backBufferLength: 30,
                    subtitleDisplay: false
                });
                hlsInstance.loadSource(videoUrl);
                hlsInstance.attachMedia(videoPlayer);
                hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
                    _enforceSubtitlePreference(videoPlayer);
                    videoPlayer.play().catch(err => console.warn('Play failed:', err));
                });
                hlsInstance.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
                    _enforceSubtitlePreference(videoPlayer);
                });
                hlsInstance.on(Hls.Events.ERROR, (event, data) => {
                    if (data && data.fatal) {
                        console.warn('[HLS] Fatal error:', data.type, data.details);
                        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                            hlsInstance.startLoad();
                        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                            hlsInstance.recoverMediaError();
                        } else {
                            // Fallback to native HTML5 video playback (Android WebView / Safari native HLS)
                            try { hlsInstance.destroy(); } catch (_) {}
                            hlsInstance = null;
                            _prepareVideoPreload(videoPlayer);
                            videoPlayer.src = videoUrl;
                            videoPlayer.load();
                            videoPlayer.play().catch(err => console.warn('Native fallback play failed:', err));
                        }
                    }
                });
            } else if (videoPlayer.canPlayType('application/vnd.apple.mpegurl')) {
                videoPlayer.src = videoUrl;
                videoPlayer.load();
                videoPlayer.play().catch(err => console.warn('Play failed:', err));
            }
        } else {
            videoPlayer.src = videoUrl;
            videoPlayer.load();
            videoPlayer.play().catch(err => console.warn('Play failed:', err));
        }
    } catch (error) {
        console.error('[loadVideoSource] Error:', error);
    }
}

/** Schließt das Video-Modal und gibt Streams/WakeLock/Fullscreen frei */
function closeVideoModal() {
    try {
        if (window._releaseWakeLock) window._releaseWakeLock();
        _manualExitLandscapeFs = false;

        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
        if (videoModal) {
            videoModal.classList.remove('active', 'modal-minimized', 'modal-restoring', 'is-landscape-fullscreen');
        }
        if (typeof window._syncFloatingBatchBtn === 'function') window._syncFloatingBatchBtn();
        try {
            if (window.AndroidNativeTheme?.updatePipAutoEnter) window.AndroidNativeTheme.updatePipAutoEnter(false);
        } catch (e) {}

        if (typeof window.resetVideoZoom === 'function') window.resetVideoZoom();
        if (videoPlayer) {
            videoPlayer.pause();
            videoPlayer.removeAttribute('src');
            videoPlayer.load();
        }
        if (hlsInstance) {
            hlsInstance.destroy();
            hlsInstance = null;
        }
        if (typeof drainThumbQueue === 'function') setTimeout(drainThumbQueue, 150);

        const trailerPlayerContainer = document.getElementById('trailerPlayerContainer');
        const trailerPlayer = document.getElementById('trailerPlayer');
        const trailerPlayerHost = document.getElementById('trailerPlayerHost');
        if (typeof window._attachSyncAudio === 'function') {
            window._attachSyncAudio(videoPlayer, null, 'ytSyncAudio');
            window._attachSyncAudio(null, null, 'trailerSyncAudio');
        }
        if (trailerPlayerContainer) trailerPlayerContainer.style.display = 'none';
        if (trailerPlayer) trailerPlayer.src = '';
        if (trailerPlayerHost) trailerPlayerHost.innerHTML = '';

        const simSection = document.getElementById('similarVideosSection');
        if (simSection) simSection.style.display = 'none';

        document.body.focus();
        if (window._syncNativeBackHandler) window._syncNativeBackHandler();
    } catch (error) {
        console.error('[closeVideoModal] Error:', error);
    }
}
if (typeof window !== 'undefined') window.closeVideoModal = closeVideoModal;

/** Klappt lange Sendungsbeschreibungen im Video-Modal ein/aus */
if (typeof window !== 'undefined') {
    window.toggleModalDesc = function(btn) {
        const descId = btn.dataset.descId;
        const fullDesc = decodeURIComponent(btn.dataset.full);
        const shortDesc = decodeURIComponent(btn.dataset.short);
        const descText = document.getElementById(descId);

        const showTxt = typeof t === 'function' ? t('more_show') : 'Mehr anzeigen';
        const lessTxt = typeof t === 'function' ? t('more_less') : 'Weniger anzeigen';
        if (btn.textContent.trim() === showTxt || btn.textContent.includes('Mehr')) {
            if (descText) descText.textContent = fullDesc;
            btn.textContent = lessTxt;
        } else {
            if (descText) descText.textContent = shortDesc;
            btn.textContent = showTxt;
        }
    };
}

/** Teilt das aktuell geöffnete Video über native Share Sheet oder Clipboard */
async function shareVideo() {
    const url = window.currentVideoUrl || (videoPlayer ? videoPlayer.src : '');
    const title = window.currentVideoTitle || document.getElementById('videoTitle')?.textContent || 'Video';

    if (navigator.share) {
        try {
            await navigator.share({ title, text: `Schau dir "${title}" an!`, url });
        } catch (err) {
            if (err.name !== 'AbortError') copyToClipboard(url);
        }
    } else {
        copyToClipboard(url);
    }
}

// ── Kompakte Video-Vorschläge ("Ähnliche Videos") ─────────────────────────────

/**
 * Erzeugt eine kompakte Vorschlags-Karte (.similar-card) mit Sender-Farbverlauf,
 * echtem Frame-Thumbnail, Dauer-Badge und sauberem 2-Zeilen-Titel.
 *
 * @param {Object} video
 * @param {number} index
 * @returns {HTMLElement}
 */
function createSimilarCard(video, index = 0) {
    const card = document.createElement('div');
    card.className = 'similar-card';

    const ch       = video.channel || video.sender || '';
    const gradient = typeof getChannelGradient === 'function' ? getChannelGradient(ch) : 'linear-gradient(135deg,#374151,#4b5563)';
    const dur      = video.duration ? formatDuration(video.duration) : '';
    const dateText = video.timestamp ? formatDate(new Date(video.timestamp * 1000)) : '';
    const thumbId  = `sim_thumb_${++thumbIdCounter}`;

    // Fortschritt aus dem Verlauf/ProgressMap abrufen
    let progressPct = 0;
    let isWatched   = false;
    try {
        const pKey = typeof getVideoProgressKey === 'function' ? getVideoProgressKey(video) : null;
        const pd   = (pKey && typeof getVideoProgress === 'function') ? getVideoProgress(pKey) : null;
        if (pd && pd.duration > 0) {
            progressPct = Math.min(100, Math.round((pd.currentTime / pd.duration) * 100));
            isWatched   = progressPct >= 85;
        }
    } catch (_) {}

    card.innerHTML = `
        <div class="similar-thumb" id="${thumbId}" style="background: ${gradient};">
            ${ch ? `<span class="sender-logo thumb-overlay-logo">${ch}</span>` : ''}
            <div class="similar-play-badge"><i class="fas fa-play"></i></div>
            ${dur ? `<span class="duration-badge">${dur}</span>` : ''}
            ${isWatched ? `<span class="sim-watched-badge" title="Bereits gesehen"><i class="fas fa-check"></i></span>` : ''}
            ${progressPct > 0 && !isWatched ? `<div class="sim-progress-bar" style="--sim-pct:${progressPct}%"></div>` : ''}
        </div>
        <div class="similar-info">
            <div class="similar-video-title${isWatched ? ' sim-title-watched' : ''}">${cleanEpisodeTitle(video.title || 'Unbekannt')}</div>
            <div class="similar-video-meta">
                ${ch ? `<span class="channel-badge">${ch}</span>` : ''}
                ${dateText ? `<span>${dateText}</span>` : ''}
                ${progressPct > 0 && !isWatched ? `<span class="sim-pct-label">${progressPct}%</span>` : ''}
            </div>
        </div>
    `;

    // Touch-Scroll-Schutz beim Scrollen durch Vorschläge
    const openSuggestion = () => playVideo(video);
    if (typeof bindSafeTap === 'function') {
        bindSafeTap(card, openSuggestion, { preventDefault: false });
    } else {
        card.addEventListener('click', openSuggestion);
    }

    // Echtes Video-Thumbnail zeitversetzt nachladen
    const videoUrl = video.url_video_low || video.url_video;
    if (videoUrl && typeof queueRealThumbnail === 'function') {
        const ck = simpleHash('sim_' + videoUrl);
        setTimeout(() => {
            const el = document.getElementById(thumbId);
            if (el) queueRealThumbnail(videoUrl, ck, el, gradient);
        }, 120 + index * 90);
    }

    return card;
}


/**
 * Lädt passende Video-Vorschläge zum aktuellen Video (Topic-Suche + Fallback),
 * entfernt Duplikate, wendet den Kinderprofil-Filter an und rendert kompakte .similar-card Elemente.
 * @param {string} topic       - Topic des aktuellen Videos (für Suche und Filter)
 * @param {string} sender      - Sender des aktuellen Videos (Fallback-Suche)
 * @param {string} excludeUrl  - URL-Schlüssel des aktuellen Videos (wird aus Ergebnissen entfernt)
 * @param {string} excludeTitle - Titel des aktuellen Videos (verhindert identische Folge unter anderem Sender)
 */
async function loadSimilarVideos(topic, sender, excludeUrl, excludeTitle) {
    const section = document.getElementById('similarVideosSection');
    const grid    = document.getElementById('similarVideosGrid');
    const countEl = document.getElementById('similarVideosCount');
    if (!section || !grid) return;

    const query = (topic || '').trim() || (sender || '').trim();
    if (!query) {
        section.style.display = 'none';
        return;
    }

    // Normalisierter Ausschluss-Titel für Titel-basierte Duplikat-Erkennung
    const excludeTitleNorm = (excludeTitle || '').toLowerCase().replace(/\s+/g, ' ').trim();

    try {
        const fetchCandidates = async (searchQuery) => {
            const body = JSON.stringify({
                queries: [{ fields: ['topic', 'title'], query: searchQuery }],
                future: false,
                offset: 0,
                size: 20,
                sortBy: 'timestamp',
                sortOrder: 'desc'
            });
            const res = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body
            });
            if (!res.ok) return [];
            const data = await res.json();
            return data.result?.results || [];
        };

        let raw = await fetchCandidates(query);

        // Falls das exakte Topic zu wenig Ergebnisse liefert, zusätzlich nach erstem Schlüsselwort/Sender suchen
        if (raw.length < 4 && sender && query !== sender) {
            const more = await fetchCandidates(sender);
            raw = [...raw, ...more];
        }

        // Kinderprofil-Schutz auf Vorschläge anwenden
        if (typeof filterKidsSafe === 'function') {
            raw = filterKidsSafe(raw);
        }

        // Aktuelles Video ausschließen & Duplikate anhand Progress-Key entfernen
        const normalizedTopic  = (topic  || '').toLowerCase().trim();
        const normalizedSender = (sender || '').toLowerCase().trim();
        const seen = new Set();
        const results = [];
        for (const v of raw) {
            const vUrl = v.url_video_hd || v.url_video || v.url || '';
            if (!vUrl || vUrl === excludeUrl) continue;

            // Barrierefreiheits-Varianten (AD + Gebärdensprache) ausschließen
            if (typeof isAccessibleVariant === 'function' && isAccessibleVariant(v)) continue;
            else if (typeof isAudioDescription === 'function' && isAudioDescription(v)) continue;

            // Gleiche Episode unter anderem Sender / URL ausschließen (Titel-Vergleich)
            if (excludeTitleNorm) {
                const vTitleNorm = (v.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
                if (vTitleNorm === excludeTitleNorm) continue;
            }

            const key = getVideoProgressKey(v);
            if (!key || seen.has(key)) continue;
            seen.add(key);

            // Relevanz-Score: exaktes Topic-Match (3), Teil-Topic (2), Sender-Match (1)
            const vTopic  = (v.topic  || '').toLowerCase();
            const vSender = (v.channel || v.sender || '').toLowerCase();
            let score = 0;
            if (normalizedTopic  && vTopic === normalizedTopic)                      score = 3;
            else if (normalizedTopic  && vTopic.includes(normalizedTopic))           score = 2;
            else if (normalizedSender && vSender.includes(normalizedSender))         score = 1;
            v._simScore = score;

            results.push(v);
        }

        // Absteigend nach Relevanz sortieren, innerhalb gleicher Scores nach Datum
        results.sort((a, b) => (b._simScore - a._simScore) || ((b.timestamp || 0) - (a.timestamp || 0)));
        const topResults = results.slice(0, 6);

        if (!topResults.length) {
            section.style.display = 'none';
            return;
        }

        grid.innerHTML = '';
        topResults.forEach((video, idx) => grid.appendChild(createSimilarCard(video, idx)));

        if (countEl) countEl.textContent = `${topResults.length} Videos`;
        section.style.display = 'block';
    } catch (e) {
        console.warn('[SimilarVideos] Load failed:', e);
        section.style.display = 'none';
    }
}

// ── Fullscreen, Landscape-Rotation, Miniplayer, Hold-2x, Overlays, PiP ────────

/** Initialisiert Overlays für Seek (+10s/-10s) und Lautstärke (über Popover Top-Layer) */
function initPlayerOverlays() {
    if (typeof window === 'undefined') return;
    let _seekOverlayTimer = null;
    let _volOverlayTimer  = null;

    window._showSeekOverlay = function(seconds) {
        const overlay = document.getElementById('_seekOverlay');
        if (!overlay) return;
        const icon = seconds < 0 ? '◄◄' : '►►';
        overlay.textContent = `${icon} ${seconds < 0 ? seconds : '+' + seconds}s`;
        overlay.style.display = 'flex';
        overlay.style.opacity = '1';
        if (typeof overlay.showPopover === 'function') {
            try { overlay.showPopover(); } catch {}
        }
        clearTimeout(_seekOverlayTimer);
        _seekOverlayTimer = setTimeout(() => {
            overlay.style.opacity = '0';
            setTimeout(() => {
                overlay.style.display = 'none';
                if (typeof overlay.hidePopover === 'function') {
                    try { overlay.hidePopover(); } catch {}
                }
            }, 280);
        }, 900);
    };

    window._showVolumeOverlay = function(vol) {
        const overlay = document.getElementById('_volumeOverlay');
        if (!overlay) return;
        const pct = Math.round(vol * 100);
        const icon = vol === 0 ? '🔇' : vol < 0.5 ? '🔉' : '🔊';
        overlay.textContent = `${icon} ${pct}%`;
        overlay.style.display = 'flex';
        overlay.style.opacity = '1';
        if (typeof overlay.showPopover === 'function') {
            try { overlay.showPopover(); } catch {}
        }
        clearTimeout(_volOverlayTimer);
        _volOverlayTimer = setTimeout(() => {
            overlay.style.opacity = '0';
            setTimeout(() => {
                overlay.style.display = 'none';
                if (typeof overlay.hidePopover === 'function') {
                    try { overlay.hidePopover(); } catch {}
                }
            }, 280);
        }, 1000);
    };
}

function _showSeekOverlay(seconds) {
    if (window._showSeekOverlay) window._showSeekOverlay(seconds);
}

/** Berechnet und meldet die Video-Position für nahtlose Android PiP-Übergänge */
if (typeof window !== 'undefined') {
    window._updateAndroidPipBounds = function() {
        if (!window.AndroidNativeTheme?.updatePipSourceRect) return;
        const vp = document.getElementById('videoPlayer');
        if (!vp) return;
        const r = vp.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        try {
            window.AndroidNativeTheme.updatePipSourceRect(
                Math.round(r.left * dpr),
                Math.round(r.top * dpr),
                Math.round(r.right * dpr),
                Math.round(r.bottom * dpr),
                vp.videoWidth || 16,
                vp.videoHeight || 9
            );
        } catch {}
    };
}

/**
 * Initialisiert Vollbild-Toggle (Desktop & Android-Buttons) sowie sichere
 * Orientierungswechsel ohne Black-Screen-Bug.
 */
function initOrientationAndFullscreen() {
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const exitLandscapeBtn = document.getElementById('landscapeExitFsBtn');

    const _blurAll = () => {
        if (document.activeElement && document.activeElement !== document.body) {
            document.activeElement.blur();
        }
    };

    const isAndroid = /android/i.test(navigator.userAgent) ||
        typeof Capacitor !== 'undefined' ||
        Boolean(window.AndroidNativeTheme);

    function toggleFullscreen() {
        const vm = document.getElementById('videoModal');
        const vp = document.getElementById('videoPlayer');

        // Auf mobilen Geräten im Querformat zuerst sauberen CSS-Vollbildmodus schalten
        if (isAndroid && vm && vm.classList.contains('is-landscape-fullscreen')) {
            _manualExitLandscapeFs = true;
            vm.classList.remove('is-landscape-fullscreen');
            _refreshVideoCompositor();
            _blurAll();
            return;
        }

        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        } else if (isAndroid && window.innerWidth <= 920 && vm) {
            // Unter Android WebView schaltet der Vollbild-Button direkt den CSS-Vollbildmodus,
            // damit das Video-Surface nicht über onShowCustomView vom WebView gelöst wird.
            _manualExitLandscapeFs = false;
            vm.classList.add('is-landscape-fullscreen');
            _refreshVideoCompositor();
        } else if (vp) {
            const container = document.querySelector('.video-player-container') || vp;
            if (container.requestFullscreen) container.requestFullscreen().catch(err => console.warn('FS error:', err));
            else if (container.webkitRequestFullscreen) container.webkitRequestFullscreen();
            else if (vp.webkitEnterFullscreen) vp.webkitEnterFullscreen();
        }
        _blurAll();
    }
    if (typeof window !== 'undefined') window.toggleFullscreen = toggleFullscreen;

    if (exitLandscapeBtn) {
        const exitFn = (e) => {
            if (e) e.stopPropagation();
            _manualExitLandscapeFs = true;
            const vm = document.getElementById('videoModal');
            if (vm) vm.classList.remove('is-landscape-fullscreen');
            _refreshVideoCompositor();
        };
        if (typeof bindSafeTap === 'function') {
            bindSafeTap(exitLandscapeBtn, exitFn, { stopPropagation: true });
        } else {
            exitLandscapeBtn.addEventListener('click', exitFn);
        }
    }

    document.addEventListener('fullscreenchange', () => {
        const isFs = !!document.fullscreenElement;
        if (fullscreenBtn) {
            const fsTxt = typeof t === 'function' ? t('pl_fs') : 'Vollbild';
            fullscreenBtn.innerHTML = isFs
                ? `<i class="fas fa-compress"></i> ${fsTxt}`
                : `<i class="fas fa-expand"></i> ${fsTxt}`;
        }
        _refreshVideoCompositor();
        _blurAll();
        setTimeout(_blurAll, 50);
        if (typeof window._reapplyVideoZoom === 'function') {
            setTimeout(() => window._reapplyVideoZoom(), 80);
        }
    });

    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', () => toggleFullscreen());
        fullscreenBtn.addEventListener('keydown', (e) => {
            if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault(); e.stopPropagation();
                if (videoPlayer) {
                    videoPlayer.paused ? videoPlayer.play().catch(() => {}) : videoPlayer.pause();
                }
                _blurAll();
                return;
            }
            if (e.key === 'f' || e.key === 'F' || e.key === 'Enter') {
                e.preventDefault(); e.stopPropagation();
                toggleFullscreen();
            }
        });
    }

    const playerContainerEl = document.querySelector('.video-player-container');
    if (playerContainerEl) {
        playerContainerEl.addEventListener('dblclick', (e) => {
            if (e.target && e.target.closest('button, .zoom-fs-controls, #trailerPlayerContainer')) return;
            toggleFullscreen();
        });
    }

    // Browser-seitiger Orientierungswechsel (Backup, falls kein nativer Android-Callback feuert)
    let _orientTimer = null;
    const detectLandscape = () => {
        if (window.screen?.orientation?.type) {
            return window.screen.orientation.type.includes('landscape');
        }
        if (typeof window.orientation === 'number') {
            return Math.abs(window.orientation) === 90;
        }
        return window.innerWidth > window.innerHeight && window.innerHeight <= 580;
    };

    const handleOrientationEvent = () => {
        clearTimeout(_orientTimer);
        // 180 ms > Java-Delay (150 ms): Java feuert zuerst; state-basierter Dedup in
        // _onAndroidOrientationChange ignoriert dann doppelte identische Meldungen.
        _orientTimer = setTimeout(() => {
            _onAndroidOrientationChange(detectLandscape());
        }, 180);
    };

    const orientationTarget = window.screen?.orientation || window;
    const evtName = window.screen?.orientation ? 'change' : 'orientationchange';
    if (orientationTarget && orientationTarget.addEventListener) {
        orientationTarget.addEventListener(evtName, handleOrientationEvent);
    }

    // Resize für PiP-Bounds & nachgelagerten Orientierungs-Abgleich bei langsamen Geräten
    let _resizeOrientTimer = null;
    window.addEventListener('resize', () => {
        if (typeof window._updateAndroidPipBounds === 'function') window._updateAndroidPipBounds();
        const vm = document.getElementById('videoModal');
        if (vm && vm.classList.contains('active') && !vm.classList.contains('modal-minimized')) {
            clearTimeout(_resizeOrientTimer);
            _resizeOrientTimer = setTimeout(() => {
                if (isAndroid || window.innerWidth <= 920) {
                    _onAndroidOrientationChange(detectLandscape());
                }
            }, 220);
        }
    });

    // Wenn App/Tab nach Hintergrund wieder sichtbar wird -> Video-Compositor auffrischen
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) _refreshVideoCompositor();
    });
}

/** Initialisiert den Miniplayer (Verkleinern / Wiederherstellen) */
function initMiniplayer() {
    const minimizeBtn       = document.getElementById('minimizeModal');
    const minimizeActionBtn = document.getElementById('miniplayerActionBtn');
    const modal             = document.getElementById('videoModal');
    const miniRestoreBtn    = document.getElementById('miniRestoreBtn');
    if (!modal || !minimizeBtn) return;

    const minimizeModal = (e) => {
        if (e) e.stopPropagation();
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        modal.classList.remove('is-landscape-fullscreen', 'modal-tap-guard');
        modal.classList.add('modal-minimized');
        if (typeof syncNativeBackHandler === 'function') syncNativeBackHandler();
        if (typeof window._syncFloatingBatchBtn === 'function') window._syncFloatingBatchBtn();
        setTimeout(() => { if (typeof window._updateAndroidPipBounds === 'function') window._updateAndroidPipBounds(); }, 120);
    };

    minimizeBtn.addEventListener('click', minimizeModal);
    if (minimizeActionBtn) minimizeActionBtn.addEventListener('click', minimizeModal);

    const restoreModal = (e) => {
        if (e) e.stopPropagation();
        modal.classList.add('modal-restoring');
        modal.classList.remove('modal-minimized');
        if (typeof syncNativeBackHandler === 'function') syncNativeBackHandler();
        if (typeof window._syncFloatingBatchBtn === 'function') window._syncFloatingBatchBtn();
        setTimeout(() => {
            _refreshVideoCompositor();
            if (typeof window._updateAndroidPipBounds === 'function') window._updateAndroidPipBounds();
        }, 120);
        requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.remove('modal-restoring')));
    };

    if (miniRestoreBtn) miniRestoreBtn.addEventListener('click', restoreModal);

    const mc = modal.querySelector('.modal-content');
    if (mc) {
        mc.addEventListener('click', (e) => {
            if (!modal.classList.contains('modal-minimized')) return;
            if (e.target.closest('.modal-close, #miniRestoreBtn, video')) return;
            restoreModal(e);
        });
    }

    document.addEventListener('fullscreenchange', () => {
        if (document.fullscreenElement && modal.classList.contains('modal-minimized')) {
            modal.classList.remove('modal-minimized');
        }
    });
}

/** Gedrückt-halten im Player schaltet temporär auf 2× Wiedergabegeschwindigkeit */
function setupHoldFor2x() {
    if (document.getElementById('speed2xPill')) return;

    const pill = document.createElement('div');
    pill.id = 'speed2xPill';
    pill.innerHTML = '<i class="fas fa-forward"></i> 2×';
    pill.style.cssText = [
        'position:fixed', 'top:50%', 'left:50%',
        'transform:translate(-50%,-50%) scale(0.7)',
        'background:rgba(0,0,0,0.85)', 'color:#fff',
        'font-size:22px', 'font-weight:700',
        'padding:12px 28px', 'border-radius:50px',
        'pointer-events:none', 'z-index:99999', 'opacity:0',
        'transition:opacity 0.18s ease, transform 0.18s ease',
        'display:flex', 'align-items:center', 'gap:10px'
    ].join(';');
    document.body.appendChild(pill);

    let holdTimer    = null;
    let wasHolding   = false;
    let previousRate = 1.0;
    let startX = 0, startY = 0;

    const showPill = () => { pill.style.opacity = '1'; pill.style.transform = 'translate(-50%,-50%) scale(1)'; };
    const hidePill = () => { pill.style.opacity = '0'; pill.style.transform = 'translate(-50%,-50%) scale(0.7)'; };

    function isOnVideoPlayer(target) {
        const modal   = document.getElementById('videoModal');
        const trailer = document.getElementById('trailerPlayerContainer');
        if (!modal || !modal.classList.contains('active')) return false;
        if (trailer && trailer.style.display !== 'none' && trailer.contains(target)) return false;
        const container = document.querySelector('.video-player-container');
        if (!container || (!container.contains(target) && target !== container)) return false;
        if (target.closest('button, .modal-close, .action-btn, .video-details')) return false;
        return true;
    }

    function startHold() {
        const vp = document.getElementById('videoPlayer');
        if (!vp || vp.paused) return;
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => {
            wasHolding = true;
            previousRate = vp.playbackRate || 1.0;
            vp.playbackRate = 2.0;
            const sel = document.getElementById('speedSelector');
            if (sel) { sel.value = '2.0'; if (window.syncCustomSelect) syncCustomSelect(sel); }
            showPill();
            if (window._haptic) window._haptic.heavy();
        }, 250);
    }

    function endHold() {
        clearTimeout(holdTimer);
        holdTimer = null;
        if (wasHolding) {
            wasHolding = false;
            const vp = document.getElementById('videoPlayer');
            if (vp) vp.playbackRate = previousRate;
            const sel = document.getElementById('speedSelector');
            if (sel) { sel.value = String(previousRate); if (window.syncCustomSelect) syncCustomSelect(sel); }
            hidePill();
            if (window._haptic) window._haptic.tick();
        }
    }

    document.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || !isOnVideoPlayer(e.target)) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startHold();
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!holdTimer && !wasHolding) return;
        const t = e.touches[0];
        if (t && (Math.abs(t.clientX - startX) > 12 || Math.abs(t.clientY - startY) > 12)) {
            clearTimeout(holdTimer);
            holdTimer = null;
            if (wasHolding) endHold();
        }
    }, { passive: true });

    document.addEventListener('touchend',    () => { if (holdTimer || wasHolding) endHold(); }, { passive: true });
    document.addEventListener('touchcancel', () => { if (holdTimer || wasHolding) endHold(); }, { passive: true });

    document.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || !isOnVideoPlayer(e.target)) return;
        startHold();
    });
    document.addEventListener('mouseup', () => { if (holdTimer || wasHolding) endHold(); });

    if (typeof window !== 'undefined') window._reinitHoldZone2x = () => {};
}

// ── Video-Player Zoom (Pinch-to-Zoom, Preset-Button, Pan & Mausrad) ───────────

function initVideoZoom() {
    const container  = document.querySelector('.video-player-container');
    const vp         = document.getElementById('videoPlayer');
    const zoomTarget = document.getElementById('videoZoomWrapper') || vp;
    const zoomBtn    = document.getElementById('zoomBtn');
    const lZoomBtn  = document.getElementById('landscapeZoomBtn');
    const zoomLabel = document.getElementById('zoomBtnLabel');
    const resetPill = document.getElementById('zoomResetPill');
    const resetLbl  = document.getElementById('zoomResetLabel');
    const overlay   = document.getElementById('_zoomOverlay');
    if (!container || !vp) return;

    const MAX_ZOOM = 8.0;
    const state = {
        scale: 1,
        panX: 0,
        panY: 0,
        fillMode: false,
        presetIdx: 0
    };
    const PRESETS = [
        { scale: 1.0,  fill: false, label: 'Zoom',       toast: '1.0×' },
        { scale: 1.25, fill: false, label: '1.25×',      toast: '1.25× Zoom' },
        { scale: 1.5,  fill: false, label: '1.5×',       toast: '1.5× Zoom' },
        { scale: 2.0,  fill: false, label: '2.0×',       toast: '2.0× Zoom' },
        { scale: 3.0,  fill: false, label: '3.0×',       toast: '3.0× Zoom' },
        { scale: 1.0,  fill: true,  label: 'Fill',       toast: typeof t === 'function' ? t('zoom_fill') : 'Ausfüllen' }
    ];

    const ensureZoomableFullscreen = () => {};

    const formatZoomLabel = (val) => `${val.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}×`;

    let overlayTimer = null;
    const showZoomToast = (text) => {
        if (!overlay) return;
        overlay.innerHTML = `<i class="fas fa-search-plus"></i> ${text}`;
        overlay.style.display = 'flex';
        overlay.style.opacity = '1';
        try { if (overlay.popover && !overlay.matches(':popover-open')) overlay.showPopover(); } catch (_) {}
        clearTimeout(overlayTimer);
        overlayTimer = setTimeout(() => {
            overlay.style.opacity = '0';
            setTimeout(() => {
                overlay.style.display = 'none';
                try { if (overlay.matches(':popover-open')) overlay.hidePopover(); } catch (_) {}
            }, 250);
        }, 1100);
    };

    const clampPan = () => {
        if (state.scale <= 1.01) {
            state.panX = 0;
            state.panY = 0;
            return;
        }
        const rect = (document.fullscreenElement || container).getBoundingClientRect();
        const maxX = Math.max(0, (rect.width  * (state.scale - 1)) / 2);
        const maxY = Math.max(0, (rect.height * (state.scale - 1)) / 2);
        state.panX = Math.max(-maxX, Math.min(maxX, state.panX));
        state.panY = Math.max(-maxY, Math.min(maxY, state.panY));
    };

    const applyZoom = (smooth = true) => {
        clampPan();
        const isNativeVideoFs = document.fullscreenElement === vp;
        const activeTarget = isNativeVideoFs ? vp : zoomTarget;
        const otherTarget  = isNativeVideoFs ? zoomTarget : vp;
        if (otherTarget && otherTarget !== activeTarget) {
            otherTarget.style.removeProperty('transform');
            otherTarget.style.willChange = 'auto';
        }
        activeTarget.style.transition = smooth ? 'transform 0.14s ease-out' : 'none';
        activeTarget.style.willChange = (state.scale > 1.01 || state.fillMode) ? 'transform' : 'auto';
        vp.classList.toggle('video-zoom-fill', state.fillMode);
        if (state.scale <= 1.01 && !state.fillMode) {
            activeTarget.style.removeProperty('transform');
        } else {
            activeTarget.style.setProperty('transform', `translate3d(${state.panX.toFixed(1)}px, ${state.panY.toFixed(1)}px, 0) scale(${state.scale.toFixed(3)})`, 'important');
        }

        const isActive = state.scale > 1.01 || state.fillMode;
        const badgeText = state.fillMode && state.scale <= 1.01
            ? (typeof t === 'function' ? t('zoom_fill') : 'Ausfüllen')
            : formatZoomLabel(state.scale);
        container.classList.toggle('is-zoomed', state.scale > 1.01);
        if (zoomBtn)    zoomBtn.classList.toggle('zoom-active', isActive);
        if (lZoomBtn)   lZoomBtn.classList.toggle('zoom-active', isActive);
        if (zoomLabel)  zoomLabel.textContent = isActive ? badgeText : (typeof t === 'function' ? t('player_zoom') : 'Zoom');
        if (resetPill)  resetPill.style.display = isActive ? 'inline-flex' : 'none';
        if (resetLbl)   resetLbl.textContent = `${badgeText} ✕`;
    };

    const resetVideoZoom = () => {
        state.scale = 1;
        state.panX = 0;
        state.panY = 0;
        state.fillMode = false;
        state.presetIdx = 0;
        applyZoom(true);
    };
    if (typeof window !== 'undefined') {
        window.resetVideoZoom = resetVideoZoom;
        window._reapplyVideoZoom = () => applyZoom(false);
    }

    const cycleZoomPreset = (e) => {
        e.stopPropagation();
        ensureZoomableFullscreen();
        state.presetIdx = (state.presetIdx + 1) % PRESETS.length;
        const p = PRESETS[state.presetIdx];
        state.scale = p.scale;
        state.fillMode = p.fill;
        state.panX = 0;
        state.panY = 0;
        applyZoom(true);
        showZoomToast(p.toast);
        if (window._haptic) window._haptic.tick();
    };
    if (zoomBtn)  zoomBtn.addEventListener('click', cycleZoomPreset);
    if (lZoomBtn) lZoomBtn.addEventListener('click', cycleZoomPreset);

    if (resetPill) {
        resetPill.addEventListener('click', (e) => {
            e.stopPropagation();
            resetVideoZoom();
            showZoomToast('1.0× (Original)');
            if (window._haptic) window._haptic.tick();
        });
    }

    // Escape beendet Vollbild & Zoom sauber (kein Hängenbleiben)
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
            }
            if (state.scale > 1.01 || state.fillMode) {
                resetVideoZoom();
            }
        }
    });

    // Pinch-to-Zoom (2 Finger) & Pan (1 Finger wenn gezoomt)
    let pinchStartDist = 0;
    let pinchStartScale = 1;
    let isPinching = false;
    let isPanning = false;
    let panStartX = 0, panStartY = 0, panBaseX = 0, panBaseY = 0;

    const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    container.addEventListener('touchstart', (e) => {
        if (e.target.closest('button, #trailerPlayerContainer')) return;
        if (e.touches.length === 2) {
            isPinching = true;
            isPanning = false;
            pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
            pinchStartScale = state.scale;
        } else if (e.touches.length === 1 && state.scale > 1.05) {
            isPanning = true;
            panStartX = e.touches[0].clientX;
            panStartY = e.touches[0].clientY;
            panBaseX = state.panX;
            panBaseY = state.panY;
        }
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
        if (isPinching && e.touches.length === 2 && pinchStartDist > 10) {
            e.preventDefault();
            const dist = getTouchDist(e.touches[0], e.touches[1]);
            const nextScale = Math.max(1.0, Math.min(MAX_ZOOM, pinchStartScale * (dist / pinchStartDist)));
            state.scale = nextScale;
            if (nextScale <= 1.02) {
                state.scale = 1.0;
                state.panX = 0;
                state.panY = 0;
            }
            applyZoom(false);
            showZoomToast(formatZoomLabel(state.scale));
        } else if (isPanning && e.touches.length === 1 && state.scale > 1.05) {
            const dx = e.touches[0].clientX - panStartX;
            const dy = e.touches[0].clientY - panStartY;
            if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
                e.preventDefault();
                state.panX = panBaseX + dx;
                state.panY = panBaseY + dy;
                applyZoom(false);
            }
        }
    }, { passive: false });

    const endTouch = (e) => {
        if (e.touches.length < 2) isPinching = false;
        if (e.touches.length === 0) isPanning = false;
    };
    container.addEventListener('touchend', endTouch, { passive: true });
    container.addEventListener('touchcancel', endTouch, { passive: true });

    // Desktop: Ctrl/Alt + Mausrad zum Zoomen (bis 8.0×)
    container.addEventListener('wheel', (e) => {
        if (!e.ctrlKey && !e.altKey) return;
        e.preventDefault();
        ensureZoomableFullscreen();
        const step = state.scale >= 3 ? 0.35 : 0.2;
        const delta = e.deltaY < 0 ? step : -step;
        state.fillMode = false;
        state.scale = Math.max(1.0, Math.min(MAX_ZOOM, state.scale + delta));
        if (state.scale <= 1.02) {
            state.scale = 1.0;
            state.panX = 0;
            state.panY = 0;
        }
        applyZoom(true);
        showZoomToast(formatZoomLabel(state.scale));
    }, { passive: false });

    // Desktop: Maus-Ziehen (Panning) wenn Video gezoomt ist
    let mousePanning = false;
    let mpStartX = 0, mpStartY = 0, mpBaseX = 0, mpBaseY = 0;
    container.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || state.scale <= 1.01) return;
        if (e.target.closest('button, .zoom-fs-controls, .zoom-reset-pill, #trailerPlayerContainer')) return;
        // Untere Native-Controls-Leiste nicht blockieren
        const rect = container.getBoundingClientRect();
        if (e.clientY > rect.bottom - 64) return;
        mousePanning = true;
        mpStartX = e.clientX;
        mpStartY = e.clientY;
        mpBaseX = state.panX;
        mpBaseY = state.panY;
        container.classList.add('is-panning');
    });
    document.addEventListener('mousemove', (e) => {
        if (!mousePanning) return;
        state.panX = mpBaseX + (e.clientX - mpStartX);
        state.panY = mpBaseY + (e.clientY - mpStartY);
        applyZoom(false);
    });
    document.addEventListener('mouseup', () => {
        if (!mousePanning) return;
        mousePanning = false;
        container.classList.remove('is-panning');
    });
}

// ── NewPipe-style adaptive Audio/Video Sync-Helper ───────────────────────────
window._attachSyncAudio = function(videoEl, audioUrl, audioId = 'ytSyncAudio') {
    let audio = document.getElementById(audioId);
    if (audio && audio._syncCleanup) {
        audio._syncCleanup();
    }
    if (!audioUrl || !videoEl) {
        if (audio) {
            try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (_) {}
        }
        return;
    }
    if (!audio) {
        audio = document.createElement('audio');
        audio.id = audioId;
        audio.preload = 'auto';
        audio.style.display = 'none';
        document.body.appendChild(audio);
    }

    audio.src = audioUrl;
    audio.volume = videoEl.volume;
    audio.muted = videoEl.muted;
    audio.playbackRate = videoEl.playbackRate || 1;
    audio.currentTime = videoEl.currentTime || 0;

    const syncPlay = () => {
        if (!videoEl.paused) {
            if (Math.abs((audio.currentTime || 0) - (videoEl.currentTime || 0)) > 0.25) {
                try { audio.currentTime = videoEl.currentTime; } catch (_) {}
            }
            audio.play().catch(() => {});
        }
    };
    const syncPause = () => { try { audio.pause(); } catch (_) {} };
    const syncSeek = () => {
        try { audio.currentTime = videoEl.currentTime || 0; } catch (_) {}
        if (!videoEl.paused) audio.play().catch(() => {});
    };
    const syncRate = () => { try { audio.playbackRate = videoEl.playbackRate || 1; } catch (_) {} };
    const syncVol = () => {
        try { audio.volume = videoEl.volume; audio.muted = videoEl.muted; } catch (_) {}
    };

    const driftTimer = setInterval(() => {
        if (videoEl.paused || videoEl.readyState < 2 || audio.readyState < 2) return;
        const diff = Math.abs((audio.currentTime || 0) - (videoEl.currentTime || 0));
        if (diff > 0.22) {
            try { audio.currentTime = videoEl.currentTime; } catch (_) {}
        }
    }, 500);

    const events = [
        ['play', syncPlay],
        ['playing', syncPlay],
        ['pause', syncPause],
        ['waiting', syncPause],
        ['ended', syncPause],
        ['seeking', syncSeek],
        ['seeked', syncSeek],
        ['ratechange', syncRate],
        ['volumechange', syncVol]
    ];
    events.forEach(([ev, fn]) => videoEl.addEventListener(ev, fn));
    if (!videoEl.paused) audio.play().catch(() => {});

    audio._syncCleanup = () => {
        clearInterval(driftTimer);
        events.forEach(([ev, fn]) => videoEl.removeEventListener(ev, fn));
        audio._syncCleanup = null;
    };
};

// ── Sauberer, werbefreier YouTube-<webview>-Player (Fallback) ────────────────
window._setupCleanYoutubeWebview = function(wv) {
    if (!wv || wv._cleanYtBound) return;
    wv._cleanYtBound = true;

    const CLEAN_CSS = `
        html, body, ytd-app, #content, #page-manager, ytd-watch-flexy,
        #columns, #primary, #primary-inner, #player, #player-container-outer,
        #player-container-inner, #player-container, #ytd-player, #container.ytd-player,
        #movie_player, .html5-video-player, .html5-video-container {
            background: #000 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            transform: none !important;
            box-shadow: none !important;
        }
        html, body {
            overflow: hidden !important;
            width: 100vw !important;
            height: 100vh !important;
        }
        #masthead-container, ytd-masthead, #guide, tp-yt-app-drawer,
        #secondary, #related, ytd-watch-next-secondary-results-renderer,
        #below, #comments, #meta, #info, ytd-merch-shelf-renderer,
        ytd-engagement-panel-section-list-renderer, ytd-miniplayer,
        ytd-banner-promo-renderer, ytd-promoted-sparkles-web-renderer,
        ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, #player-ads,
        .ytp-ad-overlay-container, .ytp-ad-message-container,
        .ytp-ad-player-overlay-flyout-cta, .ytp-ad-image-overlay,
        .ytp-paid-content-overlay, .ytp-ce-element, .ytp-cards-teaser,
        .ytp-watermark, .ytp-title-channel,
        .ytp-fullscreen-grid, .ytp-endscreen-content, .ytp-suggestion-set,
        .ytp-modern-videowall-still,
        .ytp-fullscreen-quick-actions, ytd-watch-grid,
        ytd-consent-bump-v2-lightbox, tp-yt-iron-overlay-backdrop,
        .ytd-popup-container tp-yt-paper-dialog {
            display: none !important;
            visibility: hidden !important;
            opacity: 0 !important;
            pointer-events: none !important;
        }
        #movie_player, .html5-video-player {
            position: fixed !important;
            inset: 0 !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            max-width: 100vw !important;
            max-height: 100vh !important;
            z-index: 2147483640 !important;
            background: #000 !important;
            overflow: hidden !important;
        }
        .html5-video-container {
            width: 100vw !important;
            height: 100vh !important;
            overflow: hidden !important;
        }
        video.html5-main-video {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            object-fit: contain !important;
            transform-origin: center center !important;
        }
        .html5-video-player.ad-showing video.html5-main-video,
        .html5-video-player.ad-interrupting video.html5-main-video {
            opacity: 0 !important;
        }
        .ytp-chrome-bottom {
            left: 12px !important;
            right: 12px !important;
            bottom: 0 !important;
            width: auto !important;
            max-width: none !important;
            box-sizing: border-box !important;
        }
        .ytp-chrome-bottom .ytp-progress-bar-container,
        .ytp-chrome-bottom .ytp-progress-bar,
        .ytp-chrome-bottom .ytp-progress-list {
            width: 100% !important;
        }
        .ytp-chrome-bottom .ytp-chrome-controls {
            display: flex !important;
            justify-content: space-between !important;
            width: 100% !important;
        }
    `;

    const AD_SKIP_JS = `(() => {
        if (window.__shCleanYtTimer) return;
        let wasAd = false;
        let savedMuted = false;
        window.__shCleanYtTimer = setInterval(() => {
            try {
                // Auto-dismiss YouTube cookie/consent dialog
                const consentBtns = document.querySelectorAll(
                    'button[aria-label*="Reject"], button[aria-label*="ablehnen"], button[aria-label*="refuser"], button[aria-label*="Rechazar"], button[aria-label*="Rifiuta"]'
                );
                if (consentBtns.length) consentBtns[0].click();
                const dialogBtns = Array.from(document.querySelectorAll('ytd-consent-bump-v2-lightbox button, form[action*="consent"] button'));
                const rejectBtn = dialogBtns.find(b => /reject all|alle ablehnen|tout refuser|rechazar todo|rifiuta tutto/i.test(b.innerText || ''));
                if (rejectBtn) rejectBtn.click();

                const player = document.querySelector('.html5-video-player, #movie_player');
                const video = document.querySelector('video.html5-main-video, video');
                const isAd = Boolean(player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')));

                // Remove any ad overlay elements immediately
                document.querySelectorAll('.ytp-ad-overlay-close-button, .ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button-container button').forEach(b => {
                    try { b.click(); } catch (_) {}
                });

                if (video && isAd) {
                    if (!wasAd) { savedMuted = video.muted; wasAd = true; }
                    video.muted = true;
                    video.playbackRate = 16;
                    if (Number.isFinite(video.duration) && video.duration > 0) {
                        video.currentTime = Math.max(0, video.duration - 0.1);
                    }
                } else if (video && wasAd) {
                    wasAd = false;
                    video.muted = savedMuted;
                    video.playbackRate = 1;
                }
            } catch (_) {}
        }, 200);
    })();`;

    const YT_ZOOM_JS = `(() => {
        if (window.__shYtZoomInit) return;
        window.__shYtZoomInit = true;
        const MAX_ZOOM = 8.0;
        let scale = 1, panX = 0, panY = 0, toastTimer = null;

        const getVideo = () => document.querySelector('video.html5-main-video, video');
        const fmt = (v) => v.toFixed(2).replace(/\\.00$/, '.0').replace(/(\\.\\d)0$/, '$1') + '×';

        let toast = document.getElementById('__shYtZoomToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = '__shYtZoomToast';
            toast.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.88);color:#fff;font:700 15px/1 system-ui,sans-serif;padding:9px 18px;border-radius:999px;border:1px solid rgba(255,255,255,0.22);z-index:2147483647;pointer-events:none;display:none;box-shadow:0 4px 18px rgba(0,0,0,0.55);';
            document.documentElement.appendChild(toast);
        }
        const showToast = (txt) => {
            toast.textContent = txt;
            toast.style.display = 'block';
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => { toast.style.display = 'none'; }, 1000);
        };

        const clamp = () => {
            if (scale <= 1.01) { panX = 0; panY = 0; return; }
            const maxX = Math.max(0, (window.innerWidth * (scale - 1)) / 2);
            const maxY = Math.max(0, (window.innerHeight * (scale - 1)) / 2);
            panX = Math.max(-maxX, Math.min(maxX, panX));
            panY = Math.max(-maxY, Math.min(maxY, panY));
        };

        const apply = (smooth = true) => {
            const v = getVideo();
            if (!v) return 1;
            clamp();
            v.style.transition = smooth ? 'transform 0.14s ease-out' : 'none';
            v.style.transformOrigin = 'center center';
            if (scale <= 1.01) {
                v.style.removeProperty('transform');
            } else {
                v.style.setProperty('transform', 'translate3d(' + panX.toFixed(1) + 'px,' + panY.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')', 'important');
            }
            return scale;
        };

        window.__shYtZoom = (action, delta) => {
            if (action === 'reset') {
                scale = 1; panX = 0; panY = 0;
            } else if (action === 'delta') {
                scale = Math.max(1.0, Math.min(MAX_ZOOM, scale + (Number(delta) || 0)));
                if (scale <= 1.02) { scale = 1; panX = 0; panY = 0; }
            }
            apply(true);
            showToast(fmt(scale));
            return Number(scale.toFixed(2));
        };

        document.addEventListener('wheel', (e) => {
            if (!e.ctrlKey && !e.altKey) return;
            e.preventDefault();
            e.stopPropagation();
            const step = scale >= 3 ? 0.35 : 0.25;
            scale = Math.max(1.0, Math.min(MAX_ZOOM, scale + (e.deltaY < 0 ? step : -step)));
            if (scale <= 1.02) { scale = 1; panX = 0; panY = 0; }
            apply(true);
            showToast(fmt(scale));
        }, { passive: false, capture: true });

        let dragging = false, sx = 0, sy = 0, bx = 0, by = 0;
        document.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || scale <= 1.01) return;
            if (e.target.closest('.ytp-chrome-bottom, button, input')) return;
            if (e.clientY > window.innerHeight - 68) return;
            dragging = true; sx = e.clientX; sy = e.clientY; bx = panX; by = panY;
        }, true);
        document.addEventListener('mousemove', (e) => {
            if (!dragging) return;
            panX = bx + (e.clientX - sx);
            panY = by + (e.clientY - sy);
            apply(false);
        }, true);
        document.addEventListener('mouseup', () => { dragging = false; }, true);
    })();`;

    const applyCleanMode = () => {
        try { wv.insertCSS(CLEAN_CSS); } catch (_) {}
        try { wv.executeJavaScript(AD_SKIP_JS, true).catch(() => {}); } catch (_) {}
        try { wv.executeJavaScript(YT_ZOOM_JS, true).catch(() => {}); } catch (_) {}
    };

    wv.addEventListener('dom-ready', applyCleanMode);
    wv.addEventListener('did-navigate-in-page', () => setTimeout(applyCleanMode, 150));
};

console.log('[player.js] loaded');
