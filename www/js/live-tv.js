/**
 * ============================================================================
 * StreamHub — Live TV & Senderliste (js/live-tv.js)
 * ============================================================================
 * Rendert und steuert alle Live-TV-Ansichten:
 *  - Live-TV-Seite mit Senderkarten & aktuellem Programm (EPG-Fortschritt)
 *  - Senderliste mit Tagesplan-Navigation & verbleibender Sendezeit
 *  - Kompaktes Live-Grid auf der Startseite
 *  - HLS-Wiedergabe von Live-Streams (inkl. Fehler-/Geo-Blocking-Hinweisen)
 *
 * Abhängigkeiten: config.js, state.js, utils.js, epg.js, player.js
 * ============================================================================
 */

'use strict';

// ── Live TV ───────────────────────────────────────────────────────────────────

function loadLiveChannels() {
    if (typeof showLoading === 'function') showLoading(false);
    const grid = document.getElementById('liveChannelsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    // Tabs einblenden und Toggle-Handler binden (einmalig)
    const viewTabs = document.getElementById('liveViewTabs');
    const currentView = window._liveViewMode || 'grid';
    if (viewTabs) {
        viewTabs.style.display = 'flex';
        if (!viewTabs._tabsBound) {
            viewTabs._tabsBound = true;
            viewTabs.querySelectorAll('.home-tab[data-liveview]').forEach(btn => {
                btn.addEventListener('click', () => {
                    viewTabs.querySelectorAll('.home-tab').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    const view = btn.dataset.liveview;
                    window._liveViewMode = view;
                    const g = document.getElementById('liveChannelsGrid');
                    const l = document.getElementById('liveChannelsList');
                    if (g) g.style.display = view === 'grid' ? 'grid' : 'none';
                    if (l) l.style.display = view === 'list' ? 'block' : 'none';
                    if (view === 'list') _renderSenderListe();
                });
            });
        }
    }

    const listEl = document.getElementById('liveChannelsList');
    grid.style.display = currentView === 'grid' ? 'grid' : 'none';
    if (listEl) listEl.style.display = currentView === 'list' ? 'block' : 'none';

    const gridBtn = document.getElementById('liveViewGridBtn');
    const listBtn = document.getElementById('liveViewListBtn');
    if (gridBtn) gridBtn.classList.toggle('active', currentView === 'grid');
    if (listBtn) listBtn.classList.toggle('active', currentView === 'list');

    // Senderliste befüllen
    _renderSenderListe();

    const isKids = getActiveProfile().isKids;
    const channelsToRender = [...liveChannels].sort((a, b) => {
        if (isKids) {
            if (a.channel === 'KiKA') return -1;
            if (b.channel === 'KiKA') return 1;
        }
        return 0;
    });

    channelsToRender.forEach(channel => {
        const card = document.createElement('div');
        card.className = 'live-channel-card';
        card.style.touchAction = 'manipulation';
        const colors = senderColors[channel.channel] || senderColors.DEFAULT;
        const liveThumbId = `thumb-${++thumbIdCounter}`;
        const liveGradient = `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;

        card.innerHTML = `
            <div class="live-channel-thumbnail" id="${liveThumbId}" style="background:${liveGradient}">
                <div class="live-badge"><i class="fas fa-circle"></i> LIVE</div>
                <i class="fas fa-broadcast-tower live-tower-icon" style="font-size:3rem;opacity:0.3;"></i>
            </div>
            <div class="live-channel-info">
                <h3>${channel.name}</h3>
                <span class="channel-badge" style="background:${colors[0]}">${channel.channel}</span>
            </div>
        `;

        const liveCk = simpleHash('live_' + channel.name);
        const liveIdx = liveChannels.indexOf(channel);
        setTimeout(() => {
            const el = document.getElementById(liveThumbId);
            // Nur Stream-Frame holen, wenn noch kein echtes EPG-Bild gesetzt wurde
            if (el && !el.dataset.epgImg) queueRealThumbnail(channel.url, liveCk, el, liveGradient);
        }, 400 + liveIdx * 600);

        card.addEventListener('click', () => playLiveChannel(channel));
        grid.appendChild(card);
    });

    // P3: EPG-Daten auf Kacheln anwenden sobald vorhanden
    if (typeof updateLiveCardsWithEPG === 'function') setTimeout(updateLiveCardsWithEPG, 100);
}

/** Baut das chronologische Programm eines Senders für einen Tag */
function _buildChannelScheduleHtml(channel, dayStr) {
    const schedule = (window._epgDayCache && window._epgDayCache[dayStr] && window._epgDayCache[dayStr][channel.name]) || [];
    if (!schedule.length) {
        const msg = typeof t === 'function' ? t('epg_none') : 'Für diesen Tag liegen aktuell keine Programmdaten vor.';
        return `<div class="epg-schedule-empty">${msg}</div>`;
    }

    const nowMs = Date.now();
    const isToday = (typeof getBerlinDateStr === 'function' ? dayStr === getBerlinDateStr(0) : true);
    const fmt = (ms) => typeof _epgFormatTime === 'function' ? _epgFormatTime(ms) : '';
    const esc = (s) => typeof _epgEsc === 'function' ? _epgEsc(s) : String(s || '');

    return schedule.map(show => {
        const isCurrent = isToday && nowMs >= show.startMs && nowMs < show.endMs;
        const isPast = isToday && nowMs >= show.endMs;
        const pct = isCurrent && typeof _epgProgressPct === 'function' ? _epgProgressPct(show.startMs, show.endMs) : null;
        const rem = isCurrent && typeof _epgRemainingText === 'function' ? _epgRemainingText(show.endMs) : '';
        const timeStr = `${fmt(show.startMs)} – ${fmt(show.endMs)}`;
        const thumbHtml = show.image
            ? `<img class="epg-sched-thumb" src="${esc(show.image)}" alt="${esc(show.title)}" loading="lazy" onerror="this.style.display='none'">`
            : '';
        const progressHtml = pct !== null
            ? `<div class="live-epg-progress"><div class="live-epg-progress-bar" style="width:${pct}%"></div></div>`
            : '';

        return `
            <div class="epg-sched-item${isCurrent ? ' is-current' : ''}${isPast ? ' is-past' : ''}" data-channel-name="${esc(channel.name)}">
                ${thumbHtml}
                <div class="epg-sched-body">
                    <div class="epg-sched-time">
                        <span>${timeStr}</span>
                        ${isCurrent ? `<span class="epg-now-badge">JETZT${rem ? ' · ' + rem : ''}</span>` : ''}
                    </div>
                    <div class="epg-sched-title">${esc(show.title)}</div>
                    ${show.subtitle ? `<div class="epg-sched-sub">${esc(show.subtitle)}</div>` : ''}
                    ${show.description ? `<div class="epg-sched-desc">${esc(show.description)}</div>` : ''}
                    ${progressHtml}
                </div>
            </div>
        `;
    }).join('');
}

/** Rendert die Senderliste (Listenansicht) mit Tagesnavigation, Chronologie und anklickbaren Zeilen */
function _renderSenderListe() {
    const listEl = document.getElementById('liveChannelsList');
    if (!listEl) return;

    const todayStr = typeof getBerlinDateStr === 'function' ? getBerlinDateStr(0) : new Date().toISOString().slice(0, 10);
    if (!window._epgSelectedDay) window._epgSelectedDay = todayStr;
    if (!window._epgExpandedChannels) window._epgExpandedChannels = new Set();

    const selectedDay = window._epgSelectedDay;
    const isToday = selectedDay === todayStr;

    listEl.innerHTML = '';

    // Tages-Navigation (Heute, Morgen, +2, +3)
    const dayBar = document.createElement('div');
    dayBar.className = 'epg-day-bar';
    for (let offset = 0; offset < 4; offset++) {
        const dStr = typeof getBerlinDateStr === 'function' ? getBerlinDateStr(offset) : todayStr;
        const label = typeof getBerlinDayLabel === 'function' ? getBerlinDayLabel(offset) : dStr;
        const btn = document.createElement('button');
        btn.className = 'epg-day-btn' + (dStr === selectedDay ? ' active' : '');
        btn.textContent = label;
        btn.addEventListener('click', async () => {
            window._epgSelectedDay = dStr;
            _renderSenderListe();
            if (typeof loadEPGForDay === 'function') {
                await loadEPGForDay(dStr);
                _renderSenderListe();
            }
        });
        dayBar.appendChild(btn);
    }
    listEl.appendChild(dayBar);

    const isKids = getActiveProfile().isKids;
    const channelsToRender = [...liveChannels].sort((a, b) => {
        if (isKids) {
            if (a.channel === 'KiKA') return -1;
            if (b.channel === 'KiKA') return 1;
        }
        return 0;
    });

    const dayScheduleMap = (window._epgDayCache && window._epgDayCache[selectedDay]) || {};
    const fmt = (ms) => typeof _epgFormatTime === 'function' ? _epgFormatTime(ms) : '';
    const esc = (s) => typeof _epgEsc === 'function' ? _epgEsc(s) : String(s || '');

    channelsToRender.forEach(channel => {
        const colors = senderColors[channel.channel] || senderColors.DEFAULT;
        const wrap = document.createElement('div');
        wrap.className = 'live-list-item-wrap';

        const row = document.createElement('div');
        row.className = 'live-list-row';
        row.dataset.channelName = channel.name;
        row.style.touchAction = 'manipulation';

        const epg = isToday ? (window._epgCache && window._epgCache[channel.name]) : null;
        const dayShows = dayScheduleMap[channel.name] || [];

        let epgHtml = '';
        if (isToday && epg && epg.nowTitle) {
            const epgTime = (epg.nowStart ? fmt(epg.nowStart) : '') + (epg.nowEnd ? ' – ' + fmt(epg.nowEnd) : '');
            const rem = typeof _epgRemainingText === 'function' ? _epgRemainingText(epg.nowEnd) : '';
            const pct = typeof _epgProgressPct === 'function' ? _epgProgressPct(epg.nowStart, epg.nowEnd) : null;
            const progressHtml = pct !== null
                ? `<div class="live-epg-progress"><div class="live-epg-progress-bar" style="width:${pct}%"></div></div>`
                : '';
            epgHtml = `<strong>${esc(epg.nowTitle)}</strong>${epgTime ? ` <span style="opacity:0.8;font-size:0.8rem;">(${epgTime}${rem ? ' · ' + rem : ''})</span>` : ''}${progressHtml}`;
        } else if (!isToday && dayShows.length > 0) {
            const prime = dayShows.find(s => fmt(s.startMs) >= '20:00') || dayShows[0];
            epgHtml = `<span>${dayShows.length} Sendungen · z. B. ${fmt(prime.startMs)} ${esc(prime.title)}</span>`;
        } else if (channel.name.startsWith('DW ')) {
            epgHtml = `<span style="opacity:0.6;font-size:0.82rem;">${typeof t === 'function' ? t('epg_none') : 'Live-Stream (kein EPG verfügbar)'}</span>`;
        } else {
            epgHtml = `<span style="opacity:0.6;font-size:0.82rem;">${typeof t === 'function' ? t('epg_loading') : 'Programmdaten werden geladen…'}</span>`;
        }

        const isExpanded = window._epgExpandedChannels.has(channel.name);

        row.innerHTML = `
            <div class="live-list-logo" style="background:${colors[0]}">
                <span style="color:#fff;font-weight:700;font-size:0.7rem;text-align:center;line-height:1.2;">${channel.channel}</span>
            </div>
            <div class="live-list-body">
                <div class="live-list-name">${channel.name}</div>
                <div class="live-list-epg">${epgHtml}</div>
            </div>
            <button class="live-list-sched-btn${isExpanded ? ' active' : ''}" title="Tagesprogramm anzeigen" aria-label="Programm für ${channel.name}">
                <i class="fas fa-calendar-alt"></i>
            </button>
            <button class="live-list-play-btn" aria-label="${channel.name} abspielen" style="background:${colors[0]}">
                <i class="fas fa-play"></i>
            </button>
        `;

        // Gesamte Zeile startet Live-Wiedergabe
        row.addEventListener('click', (e) => {
            if (e && e.target && e.target.closest && e.target.closest('.live-list-sched-btn')) return;
            playLiveChannel(channel);
        });

        wrap.appendChild(row);

        // Aufklappbares Tagesprogramm
        const schedBox = document.createElement('div');
        schedBox.className = 'live-list-schedule';
        schedBox.style.display = isExpanded ? 'block' : 'none';
        if (isExpanded) {
            schedBox.innerHTML = _buildChannelScheduleHtml(channel, selectedDay);
            schedBox.querySelectorAll('.epg-sched-item').forEach(itemEl => {
                const onItemTap = () => playLiveChannel(channel);
                if (typeof bindSafeTap === 'function') bindSafeTap(itemEl, onItemTap, { preventDefault: false });
                else itemEl.addEventListener('click', onItemTap);
            });
        }

        const schedBtn = row.querySelector('.live-list-sched-btn');
        if (schedBtn) {
            const onToggleSched = async (e) => {
                if (e && e.stopPropagation) e.stopPropagation();
                if (window._epgExpandedChannels.has(channel.name)) {
                    window._epgExpandedChannels.delete(channel.name);
                    schedBtn.classList.remove('active');
                    schedBox.style.display = 'none';
                } else {
                    window._epgExpandedChannels.add(channel.name);
                    schedBtn.classList.add('active');
                    schedBox.style.display = 'block';
                    if (!window._epgDayCache || !window._epgDayCache[selectedDay]) {
                        schedBox.innerHTML = '<div class="epg-schedule-empty"><i class="fas fa-spinner fa-spin"></i> Lade Programm…</div>';
                        if (typeof loadEPGForDay === 'function') await loadEPGForDay(selectedDay);
                    }
                    schedBox.innerHTML = _buildChannelScheduleHtml(channel, selectedDay);
                    schedBox.querySelectorAll('.epg-sched-item').forEach(itemEl => {
                        const onItemTap = () => playLiveChannel(channel);
                        if (typeof bindSafeTap === 'function') bindSafeTap(itemEl, onItemTap, { preventDefault: false });
                        else itemEl.addEventListener('click', onItemTap);
                    });
                }
            };
            if (typeof bindSafeTap === 'function') bindSafeTap(schedBtn, onToggleSched, { stopPropagation: true });
            else schedBtn.addEventListener('click', onToggleSched);
        }

        wrap.appendChild(schedBox);
        listEl.appendChild(wrap);
    });
}

// ── P2: Home Live Grid ────────────────────────────────────────────────────────

function renderHomeLiveChannels(grid) {
    if (typeof showLoading === 'function') showLoading(false);
    if (!grid) return;
    grid.innerHTML = '';
    const isKids = getActiveProfile().isKids;
    const channelsToRender = [...liveChannels].sort((a, b) => {
        if (isKids) {
            if (a.channel === 'KiKA') return -1;
            if (b.channel === 'KiKA') return 1;
        }
        return 0;
    });
    channelsToRender.forEach(channel => {
        const card = document.createElement('div');
        card.className = 'live-channel-card';
        const colors = senderColors[channel.channel] || senderColors.DEFAULT;
        const liveThumbId = `homethumb-${++thumbIdCounter}`;
        const liveGradient = `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;
        card.innerHTML = `
            <div class="live-channel-thumbnail" id="${liveThumbId}" style="background:${liveGradient}">
                <div class="live-badge"><i class="fas fa-circle"></i> LIVE</div>
                <i class="fas fa-broadcast-tower live-tower-icon" style="font-size:3rem;opacity:0.3;"></i>
            </div>
            <div class="live-channel-info">
                <h3>${channel.name}</h3>
                <span class="channel-badge" style="background:${colors[0]}">${channel.channel}</span>
            </div>
        `;
        const idx = channelsToRender.indexOf(channel);
        setTimeout(() => {
            const el = document.getElementById(liveThumbId);
            if (el) queueRealThumbnail(channel.url, simpleHash('homelive_' + channel.name), el, liveGradient);
        }, 400 + idx * 600);
        card.addEventListener('click', () => playLiveChannel(channel));
        grid.appendChild(card);
    });
    // Apply EPG data if already cached, or fetch silently in background
    if (typeof updateHomeLiveCardsWithEPG === 'function') setTimeout(updateHomeLiveCardsWithEPG, 100);
    if (typeof loadEPG === 'function' && (!window._epgCache || Object.keys(window._epgCache).length === 0)) {
        loadEPG(true);
    }
}
if (typeof window !== 'undefined') window.renderHomeLiveChannels = renderHomeLiveChannels;

function playLiveChannel(channel) {
    try {
        const vm = videoModal || document.getElementById('videoModal');
        const vp = videoPlayer || document.getElementById('videoPlayer');
        if (!vm || !vp) return;
        videoModal = vm;
        videoPlayer = vp;

        window.currentPlayingVideo = null;
        window._currentPlayingItem = null;
        if (typeof window._attachSyncAudio === 'function') window._attachSyncAudio(videoPlayer, null, 'ytSyncAudio');
        if (hlsInstance) { hlsInstance.destroy(); hlsInstance = null; }
        const stEl = document.getElementById('subtitleTrack');
        if (stEl) stEl.src = '';
        const sSel = document.getElementById('subtitleSelector');
        const sCont = document.getElementById('subtitleSelectorContainer');
        if (sSel) sSel.innerHTML = '<option value="off" selected>Aus</option>';
        if (sCont) sCont.style.display = 'none';
        if (videoPlayer.textTracks) {
            Array.from(videoPlayer.textTracks).forEach(t => { t.mode = 'disabled'; });
        }
        if (typeof _initBufferSpinner === 'function') _initBufferSpinner(videoPlayer);
        if (!videoPlayer._subtitleGuardBound && videoPlayer.textTracks?.addEventListener) {
            videoPlayer._subtitleGuardBound = true;
            videoPlayer.textTracks.addEventListener('addtrack', () => {
                if (typeof _enforceSubtitlePreference === 'function') _enforceSubtitlePreference(videoPlayer);
            });
            videoPlayer.addEventListener('loadedmetadata', () => {
                if (typeof _enforceSubtitlePreference === 'function') _enforceSubtitlePreference(videoPlayer);
            });
        }

        const simSec = document.getElementById('similarVideosSection');
        if (simSec) simSec.style.display = 'none';

        if (typeof window._prepareVideoPreload === 'function') window._prepareVideoPreload(videoPlayer);
        else {
            videoPlayer.preload = 'auto';
            videoPlayer.playsInline = true;
            videoPlayer.setAttribute('playsinline', '');
            videoPlayer.setAttribute('webkit-playsinline', '');
        }
        const isMobileLandscape = typeof window !== 'undefined' &&
            window.innerWidth > window.innerHeight &&
            window.innerHeight <= 580;
        videoModal.classList.remove('modal-minimized');
        videoModal.classList.toggle('is-landscape-fullscreen', isMobileLandscape);
        videoModal.classList.add('active', 'modal-tap-guard');
        setTimeout(() => videoModal.classList.remove('modal-tap-guard'), 350);
        try {
            if (window.AndroidNativeTheme?.updatePipAutoEnter) window.AndroidNativeTheme.updatePipAutoEnter(true);
        } catch {}
        setTimeout(() => { if (typeof window._updateAndroidPipBounds === 'function') window._updateAndroidPipBounds(); }, 250);
        if (window._syncNativeBackHandler) window._syncNativeBackHandler();

        const videoTitle = document.getElementById('videoTitle');
        const videoChannel = document.getElementById('videoChannel');
        const videoDescription = document.getElementById('videoDescription');

        const epg = window._epgCache && window._epgCache[channel.name];
        if (videoTitle) {
            videoTitle.textContent = (epg && epg.nowTitle)
                ? `${channel.name}: ${epg.nowTitle}`
                : `${channel.name} - Live`;
        }
        if (videoChannel) {
            const colors = senderColors[channel.channel] || senderColors.DEFAULT;
            videoChannel.textContent = channel.channel;
            videoChannel.style.background = colors[0];
        }
        if (videoDescription) {
            if (epg && epg.nowTitle) {
                const fmt = (ms) => typeof _epgFormatTime === 'function' ? _epgFormatTime(ms) : '';
                const rem = typeof _epgRemainingText === 'function' ? _epgRemainingText(epg.nowEnd) : '';
                const tStr = epg.nowStart ? `${fmt(epg.nowStart)}${epg.nowEnd ? ' – ' + fmt(epg.nowEnd) : ''}` : '';
                const parts = [`Live (${tStr}${rem ? ', ' + rem : ''})`];
                if (epg.nowDescription) parts.push(epg.nowDescription);
                if (epg.nextTitle) parts.push(`Danach (${fmt(epg.nextStart)}): ${epg.nextTitle}`);
                videoDescription.textContent = parts.join(' — ');
            } else {
                videoDescription.textContent = 'Live-Stream';
            }
        }

        const preferNativeHls = typeof window._isAppleMobile === 'function' && window._isAppleMobile() && videoPlayer.canPlayType('application/vnd.apple.mpegurl');
        if (channel.url.includes('.m3u8') && typeof Hls !== 'undefined' && !preferNativeHls) {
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
                hlsInstance.loadSource(channel.url);
                hlsInstance.attachMedia(videoPlayer);
                hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
                    if (typeof _enforceSubtitlePreference === 'function') _enforceSubtitlePreference(videoPlayer);
                    videoPlayer.play().catch(() => {});
                });
                hlsInstance.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
                    if (typeof _enforceSubtitlePreference === 'function') _enforceSubtitlePreference(videoPlayer);
                });
                hlsInstance.on(Hls.Events.ERROR, (event, data) => {
                    if (data && data.fatal) {
                        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                            hlsInstance.startLoad();
                        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                            hlsInstance.recoverMediaError();
                        } else {
                            try { hlsInstance.destroy(); } catch (_) {}
                            hlsInstance = null;
                            videoPlayer.src = channel.url;
                            videoPlayer.load();
                            videoPlayer.play().catch(() => {});
                        }
                    }
                });
            } else if (videoPlayer.canPlayType('application/vnd.apple.mpegurl')) {
                videoPlayer.src = channel.url;
                videoPlayer.load();
                videoPlayer.play().catch(() => {});
            }
        } else {
            videoPlayer.src = channel.url;
            videoPlayer.load();
            videoPlayer.play().catch(() => {});
        }
    } catch (error) {
        console.error('[Pages] playLiveChannel error:', error);
        showNotification('Fehler beim Laden des Live-Streams: ' + error.message, 'error');
    }
}

console.log('[live-tv.js] loaded');
