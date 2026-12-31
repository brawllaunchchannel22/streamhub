/**
 * ============================================================================
 * StreamHub — Lokale Videos & Ordner (js/local-videos.js)
 * ============================================================================
 * Verwaltet lokale Videodateien auf Desktop (Electron) und im Browser/WebView:
 *  - Ordner-Liste speichern/laden (localStorage)
 *  - Ordner-Dialog & rekursiver Scan (Electron IPC)
 *  - Web-Dateiauswahl (Object-URL Fallback)
 *  - Sortierung (Name, Größe, Datum), Ordnerdetailansicht & Wiedergabe
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, player.js
 * ============================================================================
 */

'use strict';

// ── Lokale Videos & Ordner ────────────────────────────────────────────────────

function loadLocalFolders() {
    try { localFolders = JSON.parse(localStorage.getItem('localFolders') || '[]'); }
    catch { localFolders = []; }
}

function saveLocalFolders() {
    localStorage.setItem('localFolders', JSON.stringify(localFolders));
}

function selectLocalVideosWeb() {
    let input = document.getElementById('webLocalFileInput');
    if (!input) {
        input = document.createElement('input');
        input.type = 'file';
        input.id = 'webLocalFileInput';
        input.multiple = true;
        input.accept = 'video/*';
        input.style.display = 'none';
        document.body.appendChild(input);

        input.addEventListener('change', (e) => {
            const files = Array.from(e.target.files || []);
            if (files.length === 0) return;

            files.forEach((file, idx) => {
                const objectUrl = URL.createObjectURL(file);
                webLocalVideos.push({
                    id:           'web_local_' + Date.now() + '_' + idx,
                    title:        file.name.replace(/\.[^/.]+$/, ''),
                    channel:      'Lokale Datei',
                    timestamp:    Math.floor(file.lastModified / 1000) || Math.floor(Date.now() / 1000),
                    duration:     0,
                    url_video:    objectUrl,
                    url_video_hd: objectUrl,
                    isLocal:      true,
                    size:         file.size,
                    fileName:     file.name
                });
            });
            loadLocalVideosPage();
        });
    }
    input.click();
}

async function addLocalFolderDialog() {
    if (window.electronAPI?.selectFolder) {
        const folderPath = await window.electronAPI.selectFolder();
        if (folderPath && !localFolders.includes(folderPath)) {
            localFolders.push(folderPath);
            saveLocalFolders();
            await scanLocalVideos();
        }
    } else {
        selectLocalVideosWeb();
    }
}

async function scanLocalVideos() {
    localVideos = [];
    if (window.electronAPI?.scanVideos) {
        for (const folder of localFolders) {
            try {
                const videos = await window.electronAPI.scanVideos(folder);
                localVideos.push(...videos);
            } catch (e) { console.error('Scan error:', e); }
        }
    }
    loadLocalVideosPage();
}

function loadLocalVideosPage() {
    const container = document.getElementById('localFoldersContainer');
    const grid      = document.getElementById('localFoldersGrid');
    if (!container || !grid) return;

    if (localFolders.length === 0 && webLocalVideos.length === 0) {
        const eh = typeof t === 'function' ? t('loc_empty_h') : 'Keine lokalen Videos oder Ordner';
        const ep = typeof t === 'function' ? t('loc_empty_p') : 'Füge Videos oder Ordner hinzu, um lokale Inhalte abzuspielen';
        const eb = typeof t === 'function' ? t('loc_add') : 'Videos / Ordner auswählen';
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-folder-open"></i>
                <h3>${eh}</h3>
                <p>${ep}</p>
                <button class="btn-primary" style="margin-top:1rem;width:auto;padding:0.75rem 2rem;" onclick="addLocalFolderDialog()">
                    <i class="fas fa-plus"></i> ${eb}
                </button>
            </div>
        `;
        grid.innerHTML = '';
        container.style.display = 'block';
        return;
    }

    container.style.display = 'none';
    const videosByFolder = {};
    localVideos.forEach(video => {
        const sepIdx = Math.max(video.path.lastIndexOf('/'), video.path.lastIndexOf('\\'));
        const folder = sepIdx >= 0 ? video.path.substring(0, sepIdx) : video.path;
        if (!videosByFolder[folder]) videosByFolder[folder] = [];
        videosByFolder[folder].push(video);
    });

    grid.innerHTML = '';
    localFolders.forEach(folder => {
        const videos     = videosByFolder[folder] || [];
        const folderName = folder.split('/').pop() || folder.split('\\').pop() || folder;
        const card       = document.createElement('div');
        card.className   = 'folder-card';

        const videoCountClass = videos.length === 0 ? 'style="background:#dc2626;"' : '';
        const videoCountText  = videos.length === 0 ? '⚠ Keine Videos' : `${videos.length} Videos`;

        card.innerHTML = `
            <div class="folder-card-thumbnail">
                <i class="fas fa-folder"></i>
                <div class="duration-badge" ${videoCountClass}>${videoCountText}</div>
            </div>
            <div class="folder-card-content">
                <h3 class="folder-card-title">${folderName}</h3>
                <div class="folder-card-meta">
                    <span class="folder-card-path">${folder}</span>
                    <button class="folder-action-btn" onclick="event.stopPropagation(); removeLocalFolder('${folder.replace(/'/g, "\\'")}')">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
        `;

        if (videos.length > 0) {
            card.addEventListener('click', () => openFolderDetail(folder, videos));
        } else {
            card.style.opacity = '0.6';
            card.style.cursor  = 'not-allowed';
        }
        grid.appendChild(card);
    });

    webLocalVideos.forEach((video, index) => grid.appendChild(createVideoCard(video, index)));
}

function openFolderDetail(folderPath, videos) {
    document.getElementById('localPage').style.display = 'none';
    document.getElementById('localFolderDetailPage').style.display = 'block';
    previousPage = currentPage;
    currentPage = 'localFolderDetail';
    if (window._syncNativeBackHandler) window._syncNativeBackHandler();

    const folderName = folderPath.split('/').pop() || folderPath.split('\\').pop() || folderPath;
    document.getElementById('folderDetailTitle').innerHTML = `<i class="fas fa-folder-open"></i> ${folderName}`;

    window.currentFolderVideos = videos;
    window.currentFolderPath = folderPath;
    renderFolderVideos(videos);

    const sortSelect = document.getElementById('localSortBy');
    if (sortSelect) {
        sortSelect.value = 'name';
        sortSelect.onchange = () => {
            renderFolderVideos(sortFolderVideos(window.currentFolderVideos, sortSelect.value));
        };
        if (typeof syncCustomSelect === 'function') syncCustomSelect(sortSelect);
    }
}

function sortFolderVideos(videos, sortBy) {
    const sorted = [...videos];
    if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'size') sorted.sort((a, b) => b.size - a.size);
    else if (sortBy === 'date') sorted.sort((a, b) => (b.modified || 0) - (a.modified || 0));
    return sorted;
}

function renderFolderVideos(videos) {
    const grid = document.getElementById('folderDetailGrid');
    if (!grid) return;
    grid.innerHTML = '';

    videos.forEach((video, idx) => {
        const card = document.createElement('div');
        card.className = 'video-card';
        const thumbId = `detail_thumb_${idx}`;
        const sizeM = (video.size / (1024 * 1024)).toFixed(1);

        card.innerHTML = `
            <div class="video-thumbnail local-video-thumbnail" id="${thumbId}">
                <i class="fas fa-file-video" style="font-size:3rem;"></i>
                <div class="duration-badge">${video.ext}</div>
            </div>
            <div class="video-card-content">
                <h3 class="video-card-title">${video.name}</h3>
                <div class="video-card-meta">
                    <span class="channel-badge" style="background:#374151"><i class="fas fa-hdd"></i> ${sizeM} MB</span>
                </div>
            </div>
        `;
        if (typeof bindSafeTap === 'function') bindSafeTap(card, () => playLocalVideo(video), { preventDefault: false });
        else card.addEventListener('click', () => playLocalVideo(video));
        grid.appendChild(card);

        const thumbEl = document.getElementById(thumbId);
        if (thumbEl) queueThumbnailGeneration(video.path, thumbEl, video.streamUrl);
    });
}

if (typeof window !== 'undefined') {
    window.removeLocalFolder = function(path) {
        localFolders = localFolders.filter(f => f !== path);
        saveLocalFolders();
        loadLocalVideosPage();
    };
}

function playLocalVideo(video) {
    try {
        if (!videoModal || !videoPlayer) return;
        let src = video.streamUrl || video.url_video || '';
        if (!src && video.path) {
            const normalizedPath = video.path.startsWith('/') ? video.path : `/${video.path}`;
            const enc = encodeURI(normalizedPath).replace(/#/g, '%23').replace(/\?/g, '%3F');
            src = window.electronAPI ? `streamhub-file://local${enc}` : `file://${enc}`;
        }
        if (!src) {
            showNotification('Lokale Videodatei konnte nicht geöffnet werden.', 'error');
            return;
        }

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
        if (typeof window.resetVideoZoom === 'function') window.resetVideoZoom();

        const simSec = document.getElementById('similarVideosSection');
        if (simSec) simSec.style.display = 'none';

        videoPlayer.playsInline = true;
        if (typeof window._prepareVideoPreload === 'function') window._prepareVideoPreload(videoPlayer);
        videoModal.classList.remove('modal-minimized', 'is-landscape-fullscreen');
        videoModal.classList.add('active');
        try {
            if (window.AndroidNativeTheme?.updatePipAutoEnter) window.AndroidNativeTheme.updatePipAutoEnter(true);
        } catch {}
        setTimeout(() => { if (typeof window._updateAndroidPipBounds === 'function') window._updateAndroidPipBounds(); }, 250);
        if (window._syncNativeBackHandler) window._syncNativeBackHandler();

        const videoTitle = document.getElementById('videoTitle');
        const videoChannel = document.getElementById('videoChannel');
        const videoDescription = document.getElementById('videoDescription');
        const topicBadge = document.getElementById('videoTopicBadge');
        const durationEl = document.getElementById('videoDuration');
        const dateEl = document.getElementById('videoDate');
        const ratingEl = document.getElementById('videoRating');
        const seriesBtn = document.getElementById('modalSeriesBtn');

        if (videoTitle) videoTitle.textContent = video.name || video.title || 'Lokales Video';
        if (videoChannel) { videoChannel.textContent = 'Lokal'; videoChannel.style.background = '#374151'; }
        if (videoDescription) videoDescription.textContent = video.path || video.fileName || '';
        if (topicBadge) topicBadge.style.display = 'none';
        if (durationEl) durationEl.textContent = '';
        if (dateEl) dateEl.textContent = '';
        if (ratingEl) ratingEl.style.display = 'none';
        if (seriesBtn) seriesBtn.style.display = 'none';

        videoPlayer.src = src;
        videoPlayer.load();
        videoPlayer.play().catch(err => console.warn('Play failed:', err));
    } catch (error) {
        console.error('[Pages] playLocalVideo error:', error);
        showNotification('Fehler beim Laden: ' + error.message, 'error');
    }
}

console.log('[local-videos.js] loaded');
