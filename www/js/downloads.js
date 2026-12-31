/**
 * ============================================================================
 * StreamHub — Download-Manager & Batch-Downloads (js/downloads.js)
 * ============================================================================
 * Verwaltet Video-Downloads plattformübergreifend:
 *  - Download-Warteschlange (max. 3 parallele Downloads) & gedrosseltes Speichern
 *  - Electron: Speichern-Dialog, Ordner-Download & Resume nach Neustart
 *  - Android: Nativer DownloadManager (direkt nach Downloads/, kein RAM-Limit)
 *  - Web/Browser-Fallback: XHR-Blob-Download
 *  - Batch-Download mehrerer ausgewählter Videos
 *
 * Abhängigkeiten: config.js, state.js, storage.js, utils.js, pages.js
 * ============================================================================
 */

'use strict';

/** Escapt Download-Titel und Fehlermeldungen sicher für HTML (XSS-Schutz) */
function _escDlHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ── Download-Manager UI (Queue + Throttled Updates + Batch-Download) ──────────

const MAX_CONCURRENT_DOWNLOADS = 3;
const _dlPendingQueue = [];
let _dlCache = null;
let _dlSaveTimer = null;
let _dlElectronProgressBound = false;

function _getDlList() {
    if (!_dlCache) _dlCache = getDownloads();
    return _dlCache;
}

function _flushDlSave(immediate = false) {
    if (!_dlCache) return;
    if (immediate) {
        clearTimeout(_dlSaveTimer);
        _dlSaveTimer = null;
        saveDownloads(_dlCache);
        return;
    }
    if (_dlSaveTimer) return;
    _dlSaveTimer = setTimeout(() => {
        _dlSaveTimer = null;
        if (_dlCache) saveDownloads(_dlCache);
    }, 1500);
}

function _ensureElectronProgressListener() {
    if (_dlElectronProgressBound || !window.electronAPI?.onDownloadProgress) return;
    _dlElectronProgressBound = true;
    window.electronAPI.onDownloadProgress((data) => {
        if (!data || !data.id) return;
        _updateDlProgress(data.id, {
            progress: data.progress >= 0 ? data.progress : 0,
            bytesLoaded: data.bytesLoaded || 0,
            bytesTotal: data.bytesTotal || 0,
            speed: data.speed || 0,
            ...(data.savePath ? { savePath: data.savePath } : {})
        });
    });
}

function _processDownloadQueue() {
    const list = _getDlList();
    // Stale 'active' Einträge erkennen, die weder XHR noch Electron noch aktiven Android-Thread haben
    const activeCount = list.filter(d => d.status === 'active').length;
    if (activeCount >= MAX_CONCURRENT_DOWNLOADS && _dlPendingQueue.length > 0) {
        // Alte hängengebliebene Android-Einträge ohne native ID bereinigen, damit neue Downloads nie blockieren
        if (window.AndroidNativeTheme?.startNativeDownload) {
            list.forEach(d => {
                if (d.status === 'active' && !d.nativeDownloadId) {
                    d.status = 'error';
                    d.error = typeof t === 'function' ? t('dl_interrupted') : 'Durch Neustart unterbrochen – erneut starten';
                    d.speed = 0;
                }
            });
            _flushDlSave(true);
        }
    }
    const effectiveActive = list.filter(d => d.status === 'active').length;
    if (effectiveActive >= MAX_CONCURRENT_DOWNLOADS || _dlPendingQueue.length === 0) return;

    const slots = MAX_CONCURRENT_DOWNLOADS - effectiveActive;
    for (let i = 0; i < slots && _dlPendingQueue.length > 0; i++) {
        const task = _dlPendingQueue.shift();
        _runDownloadTask(task);
    }
}

const _nativeDlSpeedState = {};

window._onNativeDownloadUpdate = function(id, status, bytesLoaded, bytesTotal, dmId, extra) {
    if (!id) return;
    const list = _getDlList();
    const entry = list.find(d => d.id === id);
    if (!entry) return;

    const loaded = Number(bytesLoaded) || 0;
    const total = Number(bytesTotal) || 0;
    const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
    const resolvedDmId = dmId || entry.nativeDownloadId || null;

    if (status === 'queued' || status === 'active') {
        const now = Date.now();
        const prev = _nativeDlSpeedState[id];
        let speedBps = 0;
        if (prev && now > prev.ts && loaded >= prev.loaded) {
            speedBps = (loaded - prev.loaded) / ((now - prev.ts) / 1000);
        }
        _nativeDlSpeedState[id] = { loaded, ts: now };
        const statusChanged = entry.status !== status || (resolvedDmId && !entry.nativeDownloadId);
        const patch = {
            status,
            progress: pct,
            bytesLoaded: loaded,
            bytesTotal: total,
            speed: status === 'active' ? speedBps : 0,
            ...(resolvedDmId ? { nativeDownloadId: String(resolvedDmId) } : {})
        };
        if (statusChanged) _updateDl(id, patch, true);
        else _updateDlProgress(id, patch);
        return;
    }

    delete _nativeDlSpeedState[id];
    if (status === 'completed') {
        _updateDl(id, {
            status: 'completed',
            progress: 100,
            bytesLoaded: loaded || total,
            bytesTotal: total || loaded,
            speed: 0,
            completedAt: Date.now(),
            error: null,
            nativeDownloadId: resolvedDmId ? String(resolvedDmId) : null,
            savePath: extra || entry.savePath || null
        }, true);
        if (typeof showNotification === 'function') {
            const msg = (typeof t === 'function' ? t('dl_done_toast') : 'Download abgeschlossen: „{title}“')
                .replace('{title}', entry.title || 'video');
            showNotification(`✅ ${msg}`, 'success', {
                text: typeof t === 'function' ? t('dl_open_lbl') : 'Öffnen',
                callback: () => {
                    const ref = resolvedDmId || extra || entry.id || '';
                    if (ref && window.AndroidNativeTheme?.openNativeDownload) {
                        window.AndroidNativeTheme.openNativeDownload(String(ref));
                    } else if (window.AndroidNativeTheme?.openDownloadsFolder) {
                        window.AndroidNativeTheme.openDownloadsFolder();
                    } else {
                        navigateToPage('downloads');
                    }
                }
            });
        }
    } else if (status === 'cancelled') {
        _updateDl(id, {
            status: 'cancelled',
            error: extra || 'Abgebrochen',
            speed: 0,
            nativeDownloadId: resolvedDmId ? String(resolvedDmId) : null
        }, true);
    } else {
        _updateDl(id, {
            status: 'error',
            error: extra || 'Fehler beim Download',
            speed: 0,
            nativeDownloadId: resolvedDmId ? String(resolvedDmId) : null
        }, true);
    }
    _processDownloadQueue();
};

function _runDownloadTask(task) {
    const { id, url, safeTitle, filename, folderPath, useSaveDialog, savePath } = task;
    _updateDl(id, { status: 'active', startedAt: Date.now() }, true);

    if (folderPath && window.electronAPI?.downloadVideoToFolder) {
        _ensureElectronProgressListener();
        const resumeOpts = savePath ? { savePath } : null;
        window.electronAPI.downloadVideoToFolder(url, safeTitle, folderPath, id, resumeOpts)
            .then(res => {
                _updateDl(id, res.success
                    ? { status: 'completed', progress: 100, completedAt: Date.now(), speed: 0, savePath: res.path || savePath || null }
                    : { status: 'error', error: res.message || 'Fehler beim Download', speed: 0, savePath: res.path || savePath || null }, true);
                _processDownloadQueue();
            })
            .catch(err => {
                _updateDl(id, { status: 'error', error: err.message, speed: 0 }, true);
                _processDownloadQueue();
            });
        return;
    }

    if (useSaveDialog && window.electronAPI?.downloadVideo) {
        window.electronAPI.downloadVideo(url, safeTitle)
            .then(res => {
                _updateDl(id, res.success
                    ? { status: 'completed', progress: 100, completedAt: Date.now(), speed: 0 }
                    : { status: 'error', error: res.message || 'Fehler beim Download', speed: 0 }, true);
                _processDownloadQueue();
            })
            .catch(err => {
                _updateDl(id, { status: 'error', error: err.message, speed: 0 }, true);
                _processDownloadQueue();
            });
        return;
    }

    // Android WebView ignores <a download> with blob: URLs and buffers entire films in RAM.
    // Delegate directly to Android's native DownloadManager instead.
    if (window.AndroidNativeTheme?.startNativeDownload) {
        _nativeDlSpeedState[id] = { loaded: 0, ts: Date.now() };
        try {
            window.AndroidNativeTheme.startNativeDownload(id, url, filename, '');
        } catch (err) {
            delete _nativeDlSpeedState[id];
            _updateDl(id, { status: 'error', error: err?.message || 'Fehler beim Download', speed: 0 }, true);
            _processDownloadQueue();
        }
        return;
    }

    const xhr = new XMLHttpRequest();
    _activeXHR[id] = xhr;
    xhr.open('GET', url, true);
    xhr.responseType = 'blob';

    let lastLoaded = 0;
    let lastTime   = Date.now();
    let lastUiTick = 0;

    xhr.onprogress = (e) => {
        const now = Date.now();
        if (now - lastUiTick < 350) return;
        const elapsed  = (now - lastTime) / 1000;
        const speedBps = elapsed > 0 ? (e.loaded - lastLoaded) / elapsed : 0;
        lastLoaded = e.loaded;
        lastTime   = now;
        lastUiTick = now;
        const pct = e.lengthComputable ? Math.round((e.loaded / e.total) * 100) : -1;
        _updateDlProgress(id, { progress: pct >= 0 ? pct : 0, bytesLoaded: e.loaded, bytesTotal: e.total, speed: speedBps });
    };

    xhr.onload = () => {
        delete _activeXHR[id];
        if (xhr.status >= 200 && xhr.status < 300) {
            const objectUrl = URL.createObjectURL(xhr.response);
            const a = document.createElement('a');
            a.href = objectUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => { try { URL.revokeObjectURL(objectUrl); } catch (_) {} }, 15000);
            _updateDl(id, { status: 'completed', progress: 100, completedAt: Date.now(), objectUrl: null, speed: 0 }, true);
            showNotification(`✅ Download abgeschlossen: „${safeTitle}"`, 'success', {
                text: 'Zu Downloads', callback: () => navigateToPage('downloads')
            });
        } else {
            _updateDl(id, { status: 'error', error: `HTTP ${xhr.status}`, speed: 0 }, true);
        }
        _processDownloadQueue();
    };

    xhr.onerror = () => {
        delete _activeXHR[id];
        _updateDl(id, { status: 'error', error: 'Netzwerkfehler', speed: 0 }, true);
        _processDownloadQueue();
    };
    xhr.onabort = () => {
        delete _activeXHR[id];
        _updateDl(id, { status: 'cancelled', error: 'Abgebrochen', speed: 0 }, true);
        _processDownloadQueue();
    };
    xhr.send();
}

function _enqueueDownload(url, title, opts = {}) {
    const id        = generateDlId();
    const safeTitle = String(title || 'video').replace(/[/\\?%*:|"<>]/g, '-').trim() || 'video';
    const rawExt    = url.split('?')[0].split('.').pop().toLowerCase();
    const ext       = (rawExt && rawExt.length <= 4 && /^[a-z0-9]+$/.test(rawExt)) ? rawExt : 'mp4';
    const filename  = `${safeTitle}.${ext}`;

    const entry = {
        id, title: safeTitle, filename, url,
        status: 'queued', progress: 0, bytesLoaded: 0, bytesTotal: 0, speed: 0,
        startedAt: Date.now(), completedAt: null, error: null, objectUrl: null,
        folderPath: opts.folderPath || null,
        savePath: opts.savePath || null,
        useSaveDialog: Boolean(opts.useSaveDialog)
    };

    const list = _getDlList();
    list.unshift(entry);
    _flushDlSave(true);

    _dlPendingQueue.push({
        id, url, safeTitle, filename,
        folderPath: opts.folderPath || null,
        useSaveDialog: Boolean(opts.useSaveDialog)
    });
    return id;
}

function _resumeInterruptedDownloadsOnStartup() {
    const list = _getDlList();
    const pending = list.filter(d => d && d.url && (d.status === 'active' || d.status === 'queued'));
    if (pending.length === 0) return;

    let resumedCount = 0;
    let markedInterrupted = false;
    // On Android, clear stuck 'active'/'queued' entries from previous app runs so they never block MAX_CONCURRENT_DOWNLOADS
    for (const d of pending) {
        d.speed = 0;
        if (window.AndroidNativeTheme?.startNativeDownload) {
            d.status = 'error';
            d.error = typeof t === 'function' ? t('dl_interrupted') : 'Durch Neustart unterbrochen – erneut starten';
            markedInterrupted = true;
            continue;
        }
        // Nur echte ordnerbasierte Electron-Downloads mit bekanntem Save-Path automatisch fortsetzen!
        // Alte Einträge ohne folderPath/savePath dürfen KEINE Datei-Dialoge öffnen und NICHT die App einfrieren.
        if (!d.folderPath || !d.savePath || !window.electronAPI?.downloadVideoToFolder) {
            d.status = 'error';
            d.error = typeof t === 'function' ? t('dl_interrupted') : 'Durch Neustart unterbrochen – erneut starten';
            markedInterrupted = true;
            continue;
        }
        d.status = 'queued';
        if (!_dlPendingQueue.some(q => q.id === d.id)) {
            _dlPendingQueue.push({
                id: d.id,
                url: d.url,
                safeTitle: d.title || 'video',
                filename: d.filename || `${d.title || 'video'}.mp4`,
                folderPath: d.folderPath,
                savePath: d.savePath,
                useSaveDialog: false
            });
            resumedCount++;
        }
    }
    _flushDlSave(true);
    if (resumedCount > 0) {
        console.log(`[Downloads] Resuming ${resumedCount} interrupted download(s) after restart`);
        if (typeof showNotification === 'function') {
            const msg = typeof t === 'function'
                ? t('dl_resuming_count').replace('{n}', String(resumedCount))
                : `⏬ ${resumedCount} Download(s) werden fortgesetzt…`;
            showNotification(msg, 'info');
        }
        renderDownloadsPage();
        _processDownloadQueue();
    } else if (markedInterrupted) {
        renderDownloadsPage();
    }
}
if (typeof window !== 'undefined') window.resumeInterruptedDownloads = _resumeInterruptedDownloadsOnStartup;

function startDownload(url, title) {
    _enqueueDownload(url, title, { useSaveDialog: Boolean(window.electronAPI?.downloadVideo) });
    renderDownloadsPage();
    _processDownloadQueue();
}

async function startBatchDownload(items) {
    if (!Array.isArray(items) || items.length === 0) return;

    const valid = [];
    let skippedLive = 0;
    for (const item of items) {
        const url = item.url_video_hd || item.url_video || item.url_video_low || '';
        if (!url || url.includes('.m3u8')) {
            skippedLive++;
            continue;
        }
        valid.push({ url, title: item.title || 'video' });
    }

    if (valid.length === 0) {
        showNotification('Keine herunterladbaren Videos ausgewählt (Live-Streams werden nicht unterstützt).', 'warning');
        return;
    }

    let folderPath = null;
    if (window.electronAPI?.selectDownloadFolder) {
        folderPath = await window.electronAPI.selectDownloadFolder();
        if (!folderPath) {
            showNotification('Download abgebrochen.', 'info');
            return;
        }
    }

    for (const v of valid) {
        _enqueueDownload(v.url, v.title, { folderPath, useSaveDialog: false });
    }

    renderDownloadsPage();
    _processDownloadQueue();

    const skipMsg = skippedLive > 0 ? ` (${skippedLive} Live-Streams übersprungen)` : '';
    showNotification(`⬇️ ${valid.length} Downloads gestartet${skipMsg}`, 'success', {
        text: 'Zu Downloads', callback: () => navigateToPage('downloads')
    });
}
if (typeof window !== 'undefined') window.startBatchDownload = startBatchDownload;

function _patchDownloadCardDOM(id, entry) {
    const downloadsPage = document.getElementById('downloadsPage');
    if (!downloadsPage || downloadsPage.style.display === 'none') return;
    const card = downloadsPage.querySelector(`.dl-card[data-dl-id="${id}"]`);
    if (!card) return;

    const pct = entry.progress >= 0 ? entry.progress : 0;
    const bar = card.querySelector('.dl-progress-bar');
    if (bar) bar.style.width = `${pct}%`;

    const statusEl = card.querySelector('.dl-status-text');
    if (statusEl) {
        statusEl.textContent = entry.status === 'queued'
            ? 'Warteschlange'
            : (pct >= 0 ? `${pct}%` : (typeof t === 'function' ? t('dl_load_lbl') : 'Lädt…'));
    }

    const bytesEl = card.querySelector('.dl-bytes');
    const bytesStr = entry.bytesTotal > 0
        ? `${formatBytes(entry.bytesLoaded)} / ${formatBytes(entry.bytesTotal)}`
        : (entry.bytesLoaded > 0 ? formatBytes(entry.bytesLoaded) : '');
    const speedStr = (entry.status === 'active' && entry.speed > 0) ? `${formatBytes(entry.speed)}/s` : '';
    const metaDetails = [bytesStr, speedStr].filter(Boolean).join(' • ');
    if (bytesEl) {
        bytesEl.textContent = metaDetails;
    } else if (metaDetails) {
        const meta = card.querySelector('.dl-card-meta');
        if (meta) {
            const span = document.createElement('span');
            span.className = 'dl-bytes';
            span.textContent = metaDetails;
            meta.appendChild(span);
        }
    }
}

function _updateDlProgress(id, patch) {
    const list = _getDlList();
    const idx  = list.findIndex(d => d.id === id);
    if (idx === -1) return;
    Object.assign(list[idx], patch);
    _flushDlSave(false);
    _patchDownloadCardDOM(id, list[idx]);
}

function _updateDl(id, patch, immediate = false) {
    const list = _getDlList();
    const idx  = list.findIndex(d => d.id === id);
    if (idx !== -1) {
        Object.assign(list[idx], patch);
        _flushDlSave(immediate);
    }
    renderDownloadsPage();
}

function cancelDownload(id) {
    const qIdx = _dlPendingQueue.findIndex(t => t.id === id);
    if (qIdx !== -1) _dlPendingQueue.splice(qIdx, 1);
    const entry = _getDlList().find(d => d.id === id);
    if (entry?.nativeDownloadId && window.AndroidNativeTheme?.cancelNativeDownload) {
        try { window.AndroidNativeTheme.cancelNativeDownload(String(entry.nativeDownloadId)); } catch (_) {}
        delete _nativeDlSpeedState[id];
        _updateDl(id, { status: 'cancelled', error: 'Abgebrochen', speed: 0 }, true);
        _processDownloadQueue();
        return;
    }
    if (_activeXHR[id]) {
        _activeXHR[id].abort();
    } else {
        _updateDl(id, { status: 'cancelled', error: 'Abgebrochen', speed: 0 }, true);
        _processDownloadQueue();
    }
}

function removeDownload(id) {
    _dlCache = _getDlList().filter(d => d.id !== id);
    _flushDlSave(true);
    renderDownloadsPage();
}

function renderDownloadsPage() {
    const downloadsPage = document.getElementById('downloadsPage');
    if (!downloadsPage || downloadsPage.style.display === 'none') return;

    const all       = _getDlList();
    const active    = all.filter(d => d.status === 'active' || d.status === 'queued');
    const completed = all.filter(d => d.status !== 'active' && d.status !== 'queued');

    const activeCount    = document.getElementById('dlActiveCount');
    const completedCount = document.getElementById('dlCompletedCount');
    if (activeCount)    activeCount.textContent    = active.length;
    if (completedCount) completedCount.textContent = completed.length;

    const activeList  = document.getElementById('dlActiveList');
    const activeEmpty = document.getElementById('dlActiveEmpty');
    if (activeList) {
        if (active.length === 0) {
            activeList.innerHTML = '';
            if (activeEmpty) activeEmpty.style.display = 'flex';
        } else {
            if (activeEmpty) activeEmpty.style.display = 'none';
            activeList.innerHTML = active.map(d => _dlCardHtml(d)).join('');
            activeList.querySelectorAll('.dl-cancel-btn').forEach(btn => {
                btn.addEventListener('click', () => cancelDownload(btn.dataset.id));
            });
        }
    }

    const completedList  = document.getElementById('dlCompletedList');
    const completedEmpty = document.getElementById('dlCompletedEmpty');
    if (completedList) {
        if (completed.length === 0) {
            completedList.innerHTML = '';
            if (completedEmpty) completedEmpty.style.display = 'flex';
        } else {
            if (completedEmpty) completedEmpty.style.display = 'none';
            completedList.innerHTML = completed.map(d => _dlCardHtml(d)).join('');
            completedList.querySelectorAll('.dl-remove-btn').forEach(btn => {
                btn.addEventListener('click', () => removeDownload(btn.dataset.id));
            });
            completedList.querySelectorAll('.dl-retry-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const entry = _getDlList().find(d => d.id === btn.dataset.id);
                    if (entry) startDownload(entry.url, entry.title);
                });
            });
    // Beim Öffnen über gespeicherte content:// URI oder Req-ID öffnen
    completedList.querySelectorAll('.dl-open-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const entry = _getDlList().find(d => d.id === btn.dataset.id);
                    const ref = entry?.nativeDownloadId || entry?.savePath || entry?.id || '';
                    if (ref && window.AndroidNativeTheme?.openNativeDownload) {
                        window.AndroidNativeTheme.openNativeDownload(String(ref));
                    } else if (window.AndroidNativeTheme?.openDownloadsFolder) {
                        window.AndroidNativeTheme.openDownloadsFolder();
                    } else if (entry?.objectUrl) {
                        const a = document.createElement('a');
                        a.href = entry.objectUrl;
                        a.download = entry.filename;
                        a.click();
                    }
                });
            });
        }
    }
}

function _dlCardHtml(d) {
    const isActive    = d.status === 'active';
    const isQueued    = d.status === 'queued';
    const isError     = d.status === 'error' || d.status === 'cancelled';
    const isCompleted = d.status === 'completed';
    const pct         = d.progress >= 0 ? d.progress : 0;
    const bytesStr    = d.bytesTotal > 0
        ? `${formatBytes(d.bytesLoaded)} / ${formatBytes(d.bytesTotal)}`
        : (d.bytesLoaded > 0 ? formatBytes(d.bytesLoaded) : '');
    const speedStr    = (isActive && d.speed > 0) ? `${formatBytes(d.speed)}/s` : '';
    const metaDetails = [bytesStr, speedStr].filter(Boolean).join(' • ');

    const statusIcon = isCompleted
        ? '<i class="fas fa-check-circle" style="color:#22c55e"></i>'
        : isError
            ? '<i class="fas fa-exclamation-circle" style="color:#ef4444"></i>'
            : isQueued
                ? '<i class="fas fa-clock" style="color:#94a3b8"></i>'
                : '<i class="fas fa-spinner fa-spin" style="color:var(--primary-color)"></i>';

    const statusText = isCompleted
        ? (typeof t === 'function' ? t('dl_done_lbl') : 'Abgeschlossen')
        : isError
            ? (d.error || (typeof t === 'function' ? t('dl_err_lbl') : 'Fehler'))
            : isQueued
                ? (typeof t === 'function' ? t('dl_queued') : 'Warteschlange')
                : (pct >= 0 ? `${pct}%` : (typeof t === 'function' ? t('dl_load_lbl') : 'Lädt…'));

    const cancelLbl = _escDlHtml(typeof t === 'function' ? t('dl_cancel_lbl') : 'Abbrechen');
    const retryLbl  = _escDlHtml(typeof t === 'function' ? t('dl_retry_lbl') : 'Erneut versuchen');
    const removeLbl = _escDlHtml(typeof t === 'function' ? t('dl_remove_lbl') : 'Entfernen');
    const openLbl   = _escDlHtml(typeof t === 'function' ? t('dl_open_lbl') : 'Öffnen');

    const actionBtns = (isActive || isQueued)
        ? `<button class="dl-cancel-btn btn-sm btn-secondary" data-id="${d.id}" title="${cancelLbl}"><i class="fas fa-times"></i></button>`
        : isError
            ? `<button class="dl-retry-btn btn-sm btn-secondary" data-id="${d.id}" title="${retryLbl}"><i class="fas fa-redo"></i></button>
               <button class="dl-remove-btn btn-sm btn-secondary" data-id="${d.id}" title="${removeLbl}"><i class="fas fa-trash"></i></button>`
            : `<button class="dl-open-btn btn-sm btn-secondary" data-id="${d.id}" title="${openLbl}"><i class="fas fa-folder-open"></i></button>
               <button class="dl-remove-btn btn-sm btn-secondary" data-id="${d.id}" title="${removeLbl}"><i class="fas fa-trash"></i></button>`;

    return `
    <div class="dl-card ${isError ? 'dl-error' : isCompleted ? 'dl-done' : ''}" data-dl-id="${d.id}">
        <div class="dl-card-icon">${statusIcon}</div>
        <div class="dl-card-body">
            <div class="dl-card-title">${_escDlHtml(d.title)}</div>
            <div class="dl-card-meta">
                <span class="dl-status-text">${_escDlHtml(statusText)}</span>
                ${metaDetails ? `<span class="dl-bytes">${metaDetails}</span>` : ''}
            </div>
            ${(isActive || isQueued) ? `<div class="dl-progress-track"><div class="dl-progress-bar" style="width:${pct}%"></div></div>` : ''}
        </div>
        <div class="dl-card-actions">${actionBtns}</div>
    </div>`;
}

function initDownloadsPage() {
    document.querySelectorAll('.dl-tab').forEach(tab => {
        if (tab._dlTabBound) return;
        tab._dlTabBound = true;
        tab.addEventListener('click', () => {
            document.querySelectorAll('.dl-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const target = tab.dataset.tab;
            const activePanel    = document.getElementById('dlActivePanel');
            const completedPanel = document.getElementById('dlCompletedPanel');
            if (activePanel)    activePanel.style.display    = target === 'active' ? 'block' : 'none';
            if (completedPanel) completedPanel.style.display = target === 'completed' ? 'block' : 'none';
        });
    });

    const clearBtn = document.getElementById('clearCompletedBtn');
    if (clearBtn && !clearBtn._dlBound) {
        clearBtn._dlBound = true;
        clearBtn.addEventListener('click', () => {
            _dlCache = _getDlList().filter(d => d.status === 'active' || d.status === 'queued');
            _flushDlSave(true);
            renderDownloadsPage();
        });
    }

    const openFolderBtn = document.getElementById('openDownloadFolderBtn');
    if (openFolderBtn && !openFolderBtn._dlBound) {
        openFolderBtn._dlBound = true;
        openFolderBtn.addEventListener('click', () => {
            if (window.electronAPI?.openDownloadsFolder) window.electronAPI.openDownloadsFolder();
            else if (window.AndroidNativeTheme?.openDownloadsFolder) window.AndroidNativeTheme.openDownloadsFolder();
            else showNotification(typeof t === 'function' ? t('dl_open_folder_unsupported') : 'Ordner-Öffnen ist nur auf Android oder in der Desktop-App verfügbar.', 'info');
        });
    }
}

console.log('[downloads.js] loaded');
