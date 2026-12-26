process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

const { app, BrowserWindow, ipcMain, dialog, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');

// ─── Thumbnail disk-cache directory ──────────────────────────────────────────
const CACHE_DIR = path.join(app.getPath('userData'), 'thumb-cache');
if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

const { pathToFileURL } = require('url');

// ─── Custom protocol: streamhub-file://  ────────────────────────────────────
// Electron blocks renderer-side access to file:// in secure context.
// We register our own scheme so the renderer can load local videos/images.
protocol.registerSchemesAsPrivileged([
    {
        scheme: 'streamhub-file',
        privileges: {
            standard: true,
            secure: true,
            supportFetchAPI: true,
            stream: true,
            bypassCSP: true,
            corsEnabled: true
        }
    }
]);

// ─── GPU / Rendering & Snap Linux optimizations ───────────────────────────────
// Avoid /dev/shm permission / size issues in VM / snap environments
app.commandLine.appendSwitch('disable-dev-shm-usage');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
if (process.platform === 'linux') {
    // Allow Wayland/X11 auto-selection in Snap & Ubuntu desktop
    app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
    // Only enable safe hardware decode features (avoid VaapiVideoDecodeLinuxGL / disable-software-rasterizer
    // which can stall compositing inside strict Snap confinement)
    app.commandLine.appendSwitch('enable-features', 'PlatformHEVCDecoderSupport,VaapiVideoDecoder');
} else {
    app.commandLine.appendSwitch('enable-features', 'PlatformHEVCDecoderSupport');
}

const { Readable } = require('stream');

function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const map = {
        '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm',
        '.mkv': 'video/x-matroska', '.mov': 'video/quicktime', '.avi': 'video/x-msvideo',
        '.ogg': 'video/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
        '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'
    };
    return map[ext] || 'application/octet-stream';
}

app.whenReady().then(() => {
    protocol.handle('streamhub-file', (request) => {
        try {
            let filePath;
            try {
                const u = new URL(request.url);
                filePath = (u.hostname && u.hostname !== 'local')
                    ? '/' + u.hostname + decodeURIComponent(u.pathname)
                    : decodeURIComponent(u.pathname);
            } catch {
                filePath = decodeURIComponent(request.url.slice('streamhub-file://'.length));
            }
            if (!fs.existsSync(filePath)) {
                return new Response('File not found', { status: 404 });
            }
            const stat = fs.statSync(filePath);
            const total = stat.size;
            const mime = getMimeType(filePath);
            const rangeHeader = request.headers.get('range');

            const makeWebStream = (opts) => {
                const nodeStream = fs.createReadStream(filePath, opts);
                nodeStream.on('error', () => {});
                return Readable.toWeb(nodeStream);
            };

            if (rangeHeader) {
                const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
                const start = match && match[1] ? parseInt(match[1], 10) : 0;
                const end = match && match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
                if (start >= total || start > end) {
                    return new Response(null, {
                        status: 416,
                        headers: { 'Content-Range': `bytes */${total}` }
                    });
                }
                const chunkSize = (end - start) + 1;
                return new Response(makeWebStream({ start, end }), {
                    status: 206,
                    headers: {
                        'Content-Range': `bytes ${start}-${end}/${total}`,
                        'Accept-Ranges': 'bytes',
                        'Content-Length': String(chunkSize),
                        'Content-Type': mime
                    }
                });
            }

            return new Response(makeWebStream(), {
                status: 200,
                headers: {
                    'Accept-Ranges': 'bytes',
                    'Content-Length': String(total),
                    'Content-Type': mime
                }
            });
        } catch (err) {
            console.error('[streamhub-file] Error:', err);
            return new Response('Internal Error', { status: 500 });
        }
    });

    createWindow();
});

// ─── Main Window ─────────────────────────────────────────────────────────────
function createWindow() {
    const isDev = process.argv.includes('--dev');

    const win = new BrowserWindow({
        width: 1600,
        height: 1000,
        minWidth: 1200,
        minHeight: 800,
        backgroundColor: '#0f0f0f',
        show: false,            // hide until ready-to-show fires (no white flash)
        fullscreen: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: false,
            webviewTag: true,
            additionalArguments: []
        },
        autoHideMenuBar: true,
        icon: path.join(__dirname, 'assets', 'icon.png')
    });

    win.once('ready-to-show', () => {
        win.maximize();
        win.show();
    });

    // Block YouTube / Google ad & tracking requests inside Electron & <webview>
    const adUrlPatterns = [
        '*://*.doubleclick.net/*',
        '*://*.googlesyndication.com/*',
        '*://*.googleadservices.com/*',
        '*://*.google-analytics.com/*',
        '*://ad.youtube.com/*',
        '*://*.youtube.com/pagead/*',
        '*://*.youtube.com/api/stats/ads*',
        '*://*.youtube.com/ptracking*'
    ];
    win.webContents.session.webRequest.onBeforeRequest(
        { urls: adUrlPatterns },
        (_details, callback) => callback({ cancel: true })
    );

    win.webContents.session.webRequest.onBeforeSendHeaders(
        { urls: ['*://*.youtube.com/embed/*', '*://*.youtube-nocookie.com/*'] },
        (details, callback) => {
            details.requestHeaders['Referer'] = 'https://www.youtube.com';
            details.requestHeaders['Origin'] = 'https://www.youtube.com';
            callback({ cancel: false, requestHeaders: details.requestHeaders });
        }
    );

    // Attach ad-pruning preload ONLY to YouTube player <webview>s (no Node access, contextIsolation: false for JSON.parse trap)
    win.webContents.on('will-attach-webview', (_event, webPreferences, params) => {
        if (params && params.src && /^https:\/\/(www\.)?youtube(-nocookie)?\.com\//.test(params.src)) {
            webPreferences.preload = path.join(__dirname, 'yt-clean-preload.js');
            webPreferences.nodeIntegration = false;
            webPreferences.contextIsolation = false;
        }
    });

    win.loadFile('index.html');

    // Only open DevTools in dev mode
    if (isDev) {
        win.webContents.openDevTools();
    }
    return win;
}

// ─── Foreground window helper ─────────────────────────────────────────────────
function _getForegroundWindow(sender) {
    const win = (sender && BrowserWindow.fromWebContents(sender))
        || BrowserWindow.getFocusedWindow()
        || BrowserWindow.getAllWindows()[0]
        || null;
    if (win) {
        try {
            if (win.isMinimized()) win.restore();
            win.show();
            win.focus();
            win.moveTop();
        } catch (_) {}
    }
    return win;
}

function _getUniqueFilePath(folderPath, baseName, ext) {
    const safeExt = ext.startsWith('.') ? ext : `.${ext}`;
    let candidate = path.join(folderPath, `${baseName}${safeExt}`);
    let counter = 2;
    while (fs.existsSync(candidate)) {
        candidate = path.join(folderPath, `${baseName} (${counter})${safeExt}`);
        counter++;
    }
    return candidate;
}

// ─── Select download folder once (in foreground) ──────────────────────────────
ipcMain.handle('select-download-folder', async (event) => {
    const win = _getForegroundWindow(event.sender);
    const result = await dialog.showOpenDialog(win, {
        title: 'Zielordner für Downloads wählen',
        defaultPath: app.getPath('downloads'),
        properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
        return null;
    }
    return result.filePaths[0];
});

// ─── Download video to a pre-selected folder (no dialog) ──────────────────────
ipcMain.handle('download-video-to-folder', async (event, videoUrl, videoTitle, folderPath, dlId, resumeOpts = null) => {
    if (!videoUrl || videoUrl.includes('.m3u8')) {
        return {
            success: false,
            message: 'Live-Streams (HLS) können nicht direkt heruntergeladen werden. Verwende ein externes Tool wie ffmpeg.'
        };
    }
    if (!folderPath || !fs.existsSync(folderPath)) {
        return { success: false, message: 'Zielordner nicht gefunden' };
    }
    const safeTitle = String(videoTitle || 'video').replace(/[/\\?%*:|"<>]/g, '-').trim() || 'video';
    const rawExt = videoUrl.split('?')[0].split('.').pop().toLowerCase();
    const ext = (rawExt && rawExt.length <= 4 && /^[a-z0-9]+$/.test(rawExt)) ? rawExt : 'mp4';
    const savePath = (resumeOpts && resumeOpts.savePath)
        ? resumeOpts.savePath
        : _getUniqueFilePath(folderPath, safeTitle, ext);
    return downloadWithRedirects(videoUrl, savePath, 0, event.sender, dlId, Boolean(resumeOpts && resumeOpts.savePath));
});

// ─── Download video ───────────────────────────────────────────────────────────
let _saveDialogOpen = false;
ipcMain.handle('download-video', async (event, videoUrl, videoTitle) => {
    // Guard: HLS manifests cannot be saved as a single file
    if (videoUrl.includes('.m3u8')) {
        return {
            success: false,
            message: 'Live-Streams (HLS) können nicht direkt heruntergeladen werden. Verwende ein externes Tool wie ffmpeg.'
        };
    }
    if (_saveDialogOpen) {
        return { success: false, message: 'Speichern-Dialog ist bereits geöffnet.' };
    }

    const win = _getForegroundWindow(event.sender);
    _saveDialogOpen = true;
    let result;
    try {
        result = await dialog.showSaveDialog(win, {
            title: 'Video speichern',
            defaultPath: `${videoTitle}.mp4`,
            filters: [
                { name: 'Video', extensions: ['mp4', 'mkv', 'webm', 'avi'] },
                { name: 'Alle Dateien', extensions: ['*'] }
            ]
        });
    } finally {
        _saveDialogOpen = false;
    }

    if (result.canceled || !result.filePath) {
        return { success: false, message: 'Abgebrochen' };
    }

    const savePath = result.filePath;

    return downloadWithRedirects(videoUrl, savePath, 0, event.sender, null);
});

// Recursive download helper that follows redirects up to 10 hops (supports HTTP Range resume)
function downloadWithRedirects(url, savePath, hops, sender = null, dlId = null, allowResume = false) {
    return new Promise((resolve) => {
        if (hops > 10) {
            return resolve({ success: false, message: 'Zu viele Weiterleitungen' });
        }

        let existingBytes = 0;
        if (allowResume && fs.existsSync(savePath)) {
            try { existingBytes = fs.statSync(savePath).size; } catch (_) { existingBytes = 0; }
        }

        const proto = url.startsWith('https') ? https : http;
        const reqOptions = existingBytes > 0
            ? { headers: { Range: `bytes=${existingBytes}-` } }
            : {};

        const req = proto.get(url, reqOptions, (response) => {
            const code = response.statusCode;

            if (code === 301 || code === 302 || code === 303 || code === 307 || code === 308) {
                const location = response.headers.location;
                if (!location) {
                    return resolve({ success: false, message: 'Weiterleitung ohne Ziel' });
                }
                response.resume();
                const nextUrl = location.startsWith('http') ? location : new URL(location, url).href;
                downloadWithRedirects(nextUrl, savePath, hops + 1, sender, dlId, allowResume).then(resolve);
                return;
            }

            if (code === 416 && existingBytes > 0) {
                response.resume();
                return resolve({ success: true, path: savePath, resumed: true });
            }

            const isPartial = code === 206 && existingBytes > 0;
            if (code !== 200 && !isPartial) {
                response.resume();
                return resolve({ success: false, message: `HTTP ${code}` });
            }

            const file = fs.createWriteStream(savePath, { flags: isPartial ? 'a' : 'w' });
            const contentLen = parseInt(response.headers['content-length'] || '0', 10) || 0;
            let total = isPartial ? existingBytes + contentLen : contentLen;
            if (isPartial && response.headers['content-range']) {
                const m = String(response.headers['content-range']).match(/\/(\d+)$/);
                if (m) total = parseInt(m[1], 10);
            }
            let loaded = isPartial ? existingBytes : 0;
            let lastEmit = 0;
            let lastLoaded = loaded;

            if (sender && dlId) {
                response.on('data', (chunk) => {
                    loaded += chunk.length;
                    const now = Date.now();
                    if (now - lastEmit >= 350) {
                        const elapsed = (now - lastEmit) / 1000;
                        const speed = lastEmit > 0 && elapsed > 0 ? (loaded - lastLoaded) / elapsed : 0;
                        const progress = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : -1;
                        lastEmit = now;
                        lastLoaded = loaded;
                        try {
                            if (!sender.isDestroyed()) {
                                sender.send('download-progress', { id: dlId, bytesLoaded: loaded, bytesTotal: total, progress, speed, savePath });
                            }
                        } catch (_) {}
                    }
                });
            }

            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve({ success: true, path: savePath, resumed: isPartial });
            });
            file.on('error', (err) => {
                file.close();
                resolve({ success: false, message: err.message, path: savePath });
            });
        });

        req.on('error', (err) => {
            // Bei Resume die teilweise Datei NICHT löschen, damit beim nächsten Start fortgesetzt werden kann
            if (!allowResume) {
                try { if (fs.existsSync(savePath)) fs.unlinkSync(savePath); } catch (_) {}
            }
            resolve({ success: false, message: err.message, path: savePath });
        });
    });
}

// ─── Folder selection ─────────────────────────────────────────────────────────
ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog({
        properties: ['openDirectory']
    });
    return result.canceled ? null : result.filePaths[0];
});

// ─── Video scanning ───────────────────────────────────────────────────────────
ipcMain.handle('scan-videos', async (event, folderPath) => {
    const videoExts = new Set([
        '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm', '.m4v',
        '.mpg', '.mpeg', '.m2v', '.3gp', '.3g2', '.mxf', '.nsv',
        '.f4v', '.ogv', '.ogg', '.drc', '.mng', '.qt', '.yuv',
        '.rm', '.rmvb', '.asf', '.amv', '.mp2', '.mpe', '.mpv',
        '.m2ts', '.mts', '.ts', '.vob', '.divx'
    ]);

    const videos = [];
    let scannedDirs = 0;
    let errorDirs = 0;

    function scanDirectory(dirPath, depth = 0) {
        if (depth > 8) return; // safety limit

        try {
            scannedDirs++;
            const items = fs.readdirSync(dirPath, { withFileTypes: true });

            for (const item of items) {
                if (item.name.startsWith('.')) continue;
                const fullPath = path.join(dirPath, item.name);

                if (item.isDirectory()) {
                    scanDirectory(fullPath, depth + 1);
                } else if (item.isFile()) {
                    const ext = path.extname(item.name).toLowerCase();
                    if (videoExts.has(ext)) {
                        try {
                            const stats = fs.statSync(fullPath);
                            videos.push({
                                name: path.basename(item.name, ext),
                                path: fullPath,
                                // Use the custom protocol so renderer can load it
                                streamUrl: `streamhub-file://local${encodeURI(fullPath.startsWith('/') ? fullPath : '/' + fullPath).replace(/#/g, '%23').replace(/\?/g, '%3F')}`,
                                size: stats.size,
                                ext: ext,
                                modified: stats.mtime,
                                folder: dirPath
                            });
                        } catch (e) {
                            // stat failed, skip
                        }
                    }
                }
            }
        } catch (e) {
            errorDirs++;
        }
    }

    scanDirectory(folderPath, 0);
    console.log(`Scan complete: ${videos.length} videos in ${scannedDirs} dirs (${errorDirs} errors)`);
    return videos;
});

// ─── Open URL in system browser ──────────────────────────────────────────────
ipcMain.handle('open-external', async (event, url) => {
    await shell.openExternal(url);
});

// ─── Smart YouTube trailer search (language, official source, 16:9 landscape) ─
function _parseDurationSec(text) {
    if (!text) return 0;
    const parts = String(text).trim().split(':').map(Number);
    if (parts.some(Number.isNaN)) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return parts[0] || 0;
}

ipcMain.handle('search-youtube-trailer', async (event, query, lang = 'de', channelHint = '') => {
    try {
        const langMap = {
            de: { accept: 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7', re: /\b(deutsch|german|ger|german\s*trailer|offizieller\s*trailer|synchronisiert)\b/i },
            en: { accept: 'en-US,en;q=0.9', re: /\b(english|official\s*trailer|original)\b/i },
            fr: { accept: 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7', re: /\b(vf|vostfr|fran[cç]ais|french|bande[\s-]*annonce|officielle?)\b/i },
            es: { accept: 'es-ES,es;q=0.9,en-US;q=0.8,en;q=0.7', re: /\b(espa[ñn]ol|castellano|latino|spanish|tr[aá]iler\s*oficial|oficial)\b/i },
            it: { accept: 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7', re: /\b(italiano|ita|italian|trailer\s*ufficiale|ufficiale)\b/i }
        };
        const cfg = langMap[lang] || langMap.de;
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D`;
        const response = await net.fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept-Language': cfg.accept
            }
        });
        const html = await response.text();
        const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);

        if (match) {
            const data = JSON.parse(match[1]);
            const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
                ?.sectionListRenderer?.contents || [];
            const officialChannelRe = /\b(official|offiziell|officiel|oficial|ufficiale|kinocheck|netflix|prime video|warner|universal|sony pictures|disney|paramount|studiocanal|constantin|tobis|leonine|ard|zdf|arte|3sat|kika|wdr|ndr|swr|br|mdr|rbb|hr|prosieben|sat\.?1|vox|rtl|mubi|a24)\b/i;
            const badRe = /\b(reaction|review|kritik|erkl[aä]rt|explained|parody|parodie|tiktok|fan[\s-]*made|concept|soundtrack|ost\b|full movie|ganzer film|making of|interview|behind the scenes|breakdown|recap|#shorts?)\b/i;
            const qTokens = String(query || '').toLowerCase()
                .replace(/\b(offizieller|official|trailer|deutsch|german|bande-annonce|officielle?|tr[aá]iler|oficial|espa[ñn]ol|ufficiale|italiano)\b/gi, '')
                .split(/[^a-z0-9äöüß]+/i).filter(t => t.length >= 3);
            const chHint = String(channelHint || '').toLowerCase().trim();

            const candidates = [];
            for (const sec of contents) {
                for (const entry of (sec?.itemSectionRenderer?.contents || [])) {
                    const vr = entry.videoRenderer;
                    if (!vr || !vr.videoId) continue;
                    const navUrl = vr.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url || '';
                    if (navUrl.includes('/shorts/') || vr.navigationEndpoint?.reelWatchEndpoint) continue;

                    const title = vr.title?.runs?.map(r => r.text).join('') || '';
                    const channel = vr.ownerText?.runs?.map(r => r.text).join('') || '';
                    const durText = vr.lengthText?.simpleText || '';
                    const durSec = _parseDurationSec(durText);
                    const isVerified = Array.isArray(vr.ownerBadges) && vr.ownerBadges.some(b =>
                        /VERIFIED|OFFICIAL/i.test(b?.metadataBadgeRenderer?.style || ''));
                    const thumbs = vr.thumbnail?.thumbnails || [];
                    const lastThumb = thumbs[thumbs.length - 1];
                    const isVertical = lastThumb && lastThumb.width > 0 && lastThumb.height > lastThumb.width;
                    if (isVertical) continue;

                    const titleLow = title.toLowerCase();
                    const chanLow = channel.toLowerCase();
                    let score = 0;

                    // Token overlap with base title
                    for (const tok of qTokens) {
                        if (titleLow.includes(tok)) score += 12;
                    }
                    // Trailer keyword
                    if (/\b(trailer|teaser|bande[\s-]*annonce|tr[aá]iler)\b/i.test(title)) score += 22;
                    // Preferred language match
                    if (cfg.re.test(title)) score += 20;
                    // Official source signals
                    if (isVerified) score += 18;
                    if (officialChannelRe.test(channel)) score += 22;
                    if (/\b(official|offiziell|officiel|oficial|ufficiale)\b/i.test(title)) score += 15;
                    if (chHint && (chanLow.includes(chHint) || chHint.includes(chanLow))) score += 20;
                    // Landscape 16:9 trailer duration sweet spot (40s – 240s)
                    if (durSec >= 40 && durSec <= 240) score += 25;
                    else if (durSec >= 25 && durSec <= 360) score += 8;
                    else if (durSec > 0 && durSec < 25) score -= 45;
                    else if (durSec > 480) score -= 35;
                    // Penalize non-trailer content
                    if (badRe.test(title)) score -= 35;

                    candidates.push({ videoId: vr.videoId, title, channel, durText, score });
                }
            }
            if (candidates.length > 0) {
                candidates.sort((a, b) => b.score - a.score);
                const best = candidates[0];
                console.log(`[YouTube Trailer] Picked "${best.title}" (${best.channel}, ${best.durText}, score=${best.score}) for "${query}" [${lang}]`);
                return `https://www.youtube-nocookie.com/embed/${best.videoId}?autoplay=1`;
            }
        }

        // Fallback regex if ytInitialData wasn't present
        const m = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/) || html.match(/\/watch\?v=([a-zA-Z0-9_-]{11})/);
        if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1`;
        return null;
    } catch (e) {
        console.error('[YouTube Search] Error searching YouTube:', e);
        return null;
    }
});

// ─── Search YouTube videos & playlists (for in-app YouTube / NewPipe / Search) ─
ipcMain.handle('search-youtube-videos', async (event, query) => {
    try {
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        const response = await net.fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept-Language': 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7'
            }
        });
        const html = await response.text();
        const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
        if (!match) return { videos: [], playlists: [] };
        const data = JSON.parse(match[1]);
        const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
            ?.sectionListRenderer?.contents || [];
        const videos = [];
        const playlists = [];
        const seenVids = new Set();
        const seenPls = new Set();

        const extractThumb = (renderer) => {
            const t1 = renderer?.thumbnail?.thumbnails;
            const t2 = renderer?.thumbnails?.[0]?.thumbnails;
            const arr = t1 || t2 || [];
            return arr.length ? arr[arr.length - 1].url : '';
        };

        const extractText = (obj) => {
            if (!obj) return '';
            if (typeof obj === 'string') return obj;
            if (obj.content) return String(obj.content);
            if (obj.simpleText) return String(obj.simpleText);
            if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('');
            return '';
        };

        for (const section of contents) {
            const items = section?.itemSectionRenderer?.contents || [];
            for (const entry of items) {
                if (entry.videoRenderer && entry.videoRenderer.videoId && !seenVids.has(entry.videoRenderer.videoId)) {
                    const vr = entry.videoRenderer;
                    seenVids.add(vr.videoId);
                    videos.push({
                        type: 'video',
                        videoId: vr.videoId,
                        title: extractText(vr.title) || 'YouTube Video',
                        channel: extractText(vr.ownerText) || 'YouTube',
                        duration: extractText(vr.lengthText),
                        views: extractText(vr.shortViewCountText),
                        published: extractText(vr.publishedTimeText),
                        thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
                        url: `https://www.youtube.com/watch?v=${vr.videoId}`
                    });
                } else if (entry.playlistRenderer && entry.playlistRenderer.playlistId && !seenPls.has(entry.playlistRenderer.playlistId)) {
                    const pr = entry.playlistRenderer;
                    seenPls.add(pr.playlistId);
                    playlists.push({
                        type: 'playlist',
                        playlistId: pr.playlistId,
                        title: extractText(pr.title) || 'Playlist',
                        channel: extractText(pr.longBylineText) || extractText(pr.shortBylineText) || 'YouTube',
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
                        const title = extractText(metaVM?.title) || 'Playlist';
                        const rows = metaVM?.metadata?.contentMetadataViewModel?.metadataRows || [];
                        const channel = extractText(rows[0]?.metadataParts?.[0]?.text) || 'YouTube';
                        const primThumb = lm.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel;
                        const imgSources = primThumb?.image?.sources || [];
                        const thumb = imgSources.length ? imgSources[imgSources.length - 1].url : '';
                        let videoCount = '';
                        for (const ov of (primThumb?.overlays || [])) {
                            const txt = ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges?.[0]?.thumbnailBadgeViewModel?.text;
                            if (txt) { videoCount = txt; break; }
                        }
                        playlists.push({
                            type: 'playlist',
                            playlistId: pid,
                            title,
                            channel,
                            videoCount,
                            thumbnail: thumb,
                            url: `https://www.youtube.com/playlist?list=${pid}`
                        });
                    }
                }
            }
        }
        return { videos: videos.slice(0, 24), playlists: playlists.slice(0, 12) };
    } catch (e) {
        console.error('[YouTube Search List] Error:', e.message);
        return { videos: [], playlists: [] };
    }
});

// ─── Fetch videos of a YouTube playlist (supports legacy + lockupViewModel) ───
ipcMain.handle('get-youtube-playlist', async (event, playlistId) => {
    try {
        const url = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
        const response = await net.fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept-Language': 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7'
            }
        });
        const html = await response.text();
        const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
        if (!match) return [];
        const data = JSON.parse(match[1]);

        const extractText = (obj) => {
            if (!obj) return '';
            if (typeof obj === 'string') return obj;
            if (obj.content) return String(obj.content);
            if (obj.simpleText) return String(obj.simpleText);
            if (Array.isArray(obj.runs)) return obj.runs.map(r => r.text || '').join('');
            return '';
        };

        const videos = [];
        const seen = new Set();
        const collect = (node) => {
            if (!node || typeof node !== 'object' || videos.length >= 100) return;
            if (Array.isArray(node)) {
                for (const el of node) collect(el);
                return;
            }
            // Modern YouTube 2026 playlist schema: lockupViewModel
            const lm = node.lockupViewModel;
            if (lm && lm.contentId && /^[a-zA-Z0-9_-]{11}$/.test(lm.contentId) &&
                (!lm.contentType || lm.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO')) {
                if (!seen.has(lm.contentId)) {
                    seen.add(lm.contentId);
                    const metaVM = lm.metadata?.lockupMetadataViewModel;
                    const rows = metaVM?.metadata?.contentMetadataViewModel?.metadataRows || [];
                    const title = extractText(metaVM?.title) || 'Video';
                    const channel = extractText(rows[0]?.metadataParts?.[0]?.text) || 'YouTube';
                    const views = extractText(rows[1]?.metadataParts?.[0]?.text) || '';
                    let duration = '';
                    const overlays = lm.contentImage?.thumbnailViewModel?.overlays || [];
                    for (const ov of overlays) {
                        const badgeTxt = ov?.thumbnailBottomOverlayViewModel?.badges?.[0]?.thumbnailBadgeViewModel?.text;
                        if (badgeTxt) { duration = badgeTxt; break; }
                    }
                    videos.push({
                        type: 'video',
                        videoId: lm.contentId,
                        title,
                        channel,
                        duration,
                        views,
                        thumbnail: `https://i.ytimg.com/vi/${lm.contentId}/hqdefault.jpg`,
                        url: `https://www.youtube.com/watch?v=${lm.contentId}&list=${encodeURIComponent(playlistId)}`
                    });
                }
                return;
            }
            // Legacy YouTube playlist schema
            const pv = node.playlistVideoRenderer || node.playlistPanelVideoRenderer;
            if (pv && pv.videoId && !seen.has(pv.videoId)) {
                seen.add(pv.videoId);
                videos.push({
                    type: 'video',
                    videoId: pv.videoId,
                    title: extractText(pv.title) || 'Video',
                    channel: extractText(pv.shortBylineText) || 'YouTube',
                    duration: extractText(pv.lengthText) || '',
                    views: '',
                    thumbnail: `https://i.ytimg.com/vi/${pv.videoId}/hqdefault.jpg`,
                    url: `https://www.youtube.com/watch?v=${pv.videoId}&list=${encodeURIComponent(playlistId)}`
                });
                return;
            }
            for (const key of Object.keys(node)) {
                collect(node[key]);
            }
        };
        collect(data);
        return videos;
    } catch (e) {
        console.error('[YouTube Playlist] Error:', e.message);
        return [];
    }
});

// ─── NewPipe-style direct InnerTube stream extractor (ANDROID / IOS clients) ──
// Returns unsigned, ad-free adaptive video/mp4 + audio/mp4 URLs (HTTP 206, zero ads, zero 403).
const _INNERTUBE_CLIENTS = [
    {
        name: 'ANDROID',
        ua: 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip',
        client: {
            clientName: 'ANDROID',
            clientVersion: '20.10.38',
            androidSdkVersion: 34,
            osName: 'Android',
            osVersion: '14'
        }
    },
    {
        name: 'IOS',
        ua: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
        client: {
            clientName: 'IOS',
            clientVersion: '20.10.4',
            deviceMake: 'Apple',
            deviceModel: 'iPhone16,2',
            osName: 'iPhone',
            osVersion: '18.3.2.22D82'
        }
    }
];

ipcMain.handle('get-youtube-stream', async (event, videoId, lang = 'de') => {
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
    const hl = ['de', 'en', 'fr', 'es', 'it'].includes(lang) ? lang : 'de';
    const gl = hl === 'en' ? 'US' : hl.toUpperCase();

    for (const cfg of _INNERTUBE_CLIENTS) {
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 8000);
            const res = await net.fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
                method: 'POST',
                signal: ctrl.signal,
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': cfg.ua
                },
                body: JSON.stringify({
                    videoId,
                    contentCheckOk: true,
                    racyCheckOk: true,
                    context: { client: { ...cfg.client, hl, gl } }
                })
            });
            clearTimeout(timer);
            if (!res.ok) continue;
            const data = await res.json();
            if (data?.playabilityStatus?.status !== 'OK') continue;

            const sd = data.streamingData || {};
            const progressive = (sd.formats || [])
                .filter(f => f.url && (f.mimeType || '').includes('video/mp4') && (f.mimeType || '').includes('avc1'))
                .sort((a, b) => (b.height || 0) - (a.height || 0));

            const adaptive = sd.adaptiveFormats || [];
            // Deduplicate H.264 mp4 video streams by quality height
            const vidByHeight = new Map();
            for (const f of adaptive) {
                if (!f.url || !(f.mimeType || '').includes('video/mp4') || !(f.mimeType || '').includes('avc1')) continue;
                const h = f.height || 0;
                if (!vidByHeight.has(h) || (f.bitrate || 0) > (vidByHeight.get(h).bitrate || 0)) {
                    vidByHeight.set(h, f);
                }
            }
            const videoStreams = Array.from(vidByHeight.values())
                .sort((a, b) => (b.height || 0) - (a.height || 0));

            // Pick best matching audio/mp4 track (default/language first, then highest bitrate)
            const audioCandidates = adaptive
                .filter(f => f.url && (f.mimeType || '').includes('audio/mp4'))
                .sort((a, b) => {
                    const aLang = (a.audioTrack?.id || '').toLowerCase().startsWith(hl) ? 2 : (a.audioTrack?.audioIsDefault ? 1 : 0);
                    const bLang = (b.audioTrack?.id || '').toLowerCase().startsWith(hl) ? 2 : (b.audioTrack?.audioIsDefault ? 1 : 0);
                    if (bLang !== aLang) return bLang - aLang;
                    return (b.bitrate || 0) - (a.bitrate || 0);
                });
            const bestAudio = audioCandidates[0] || null;
            const vd = data.videoDetails || {};
            const thumbs = vd.thumbnail?.thumbnails || [];
            const bestThumb = thumbs.length ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

            if (videoStreams.length > 0 && bestAudio) {
                // Default to 720p if available (fast & crisp), else highest <= 1080p
                const preferred = videoStreams.find(v => v.height === 720)
                    || videoStreams.find(v => v.height === 1080)
                    || videoStreams[0];
                const low = videoStreams[videoStreams.length - 1];
                const qualities = videoStreams
                    .filter(v => v.height <= 1080)
                    .map(v => ({ label: v.qualityLabel || `${v.height}p`, url: v.url, height: v.height }));
                console.log(`[NewPipe/InnerTube] ${cfg.name} OK for ${videoId}: ${qualities.map(q => q.label).join('/')} + audio ${bestAudio.itag}`);
                return {
                    title: vd.title || 'YouTube Video',
                    channel: vd.author || 'YouTube',
                    description: vd.shortDescription || '',
                    duration: parseInt(vd.lengthSeconds || '0', 10) || 0,
                    timestamp: Math.floor(Date.now() / 1000),
                    url_video: preferred.url,
                    url_video_hd: videoStreams[0].url,
                    url_video_low: low.url,
                    _ytAudioUrl: bestAudio.url,
                    _ytQualities: qualities,
                    thumbnail: bestThumb,
                    _uid: `yt_${videoId}`
                };
            }

            if (progressive.length > 0) {
                const best = progressive[0];
                const low = progressive[progressive.length - 1];
                console.log(`[NewPipe/InnerTube] ${cfg.name} progressive OK for ${videoId}: ${best.qualityLabel || best.height}`);
                return {
                    title: vd.title || 'YouTube Video',
                    channel: vd.author || 'YouTube',
                    description: vd.shortDescription || '',
                    duration: parseInt(vd.lengthSeconds || '0', 10) || 0,
                    timestamp: Math.floor(Date.now() / 1000),
                    url_video: best.url,
                    url_video_hd: best.url,
                    url_video_low: low.url,
                    thumbnail: bestThumb,
                    _uid: `yt_${videoId}`
                };
            }
        } catch (e) {
            console.warn(`[NewPipe/InnerTube] ${cfg.name} error for ${videoId}:`, e.message);
        }
    }
    return null;
});

// ─── Disk thumbnail cache ─────────────────────────────────────────────────────
ipcMain.handle('get-cached-thumbnail', async (event, key) => {
    const file = path.join(CACHE_DIR, crypto.createHash('md5').update(key).digest('hex') + '.jpg');
    if (fs.existsSync(file)) {
        return 'data:image/jpeg;base64,' + fs.readFileSync(file).toString('base64');
    }
    return null;
});

ipcMain.handle('set-cached-thumbnail', async (event, key, dataUrl) => {
    try {
        const base64 = dataUrl.split(',')[1];
        if (!base64) return false;
        const file = path.join(CACHE_DIR, crypto.createHash('md5').update(key).digest('hex') + '.jpg');
        fs.writeFileSync(file, Buffer.from(base64, 'base64'));
        return true;
    } catch (e) {
        console.error('Cache write error:', e.message);
        return false;
    }
});

// ─── Google / YouTube Autocomplete Suggestions (zero-CORS) ────────────────────
ipcMain.handle('get-search-suggestions', async (event, query, lang = 'de') => {
    const q = String(query || '').trim();
    if (q.length < 2) return [];
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${encodeURIComponent(lang)}&q=${encodeURIComponent(q)}`;
    return new Promise((resolve) => {
        const req = https.get(url, { timeout: 3500 }, (res) => {
            if (res.statusCode !== 200) {
                res.resume();
                return resolve([]);
            }
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
                try {
                    const text = Buffer.concat(chunks).toString('utf8');
                    const parsed = JSON.parse(text);
                    const list = Array.isArray(parsed?.[1]) ? parsed[1].filter(s => typeof s === 'string').slice(0, 8) : [];
                    resolve(list);
                } catch (_) {
                    resolve([]);
                }
            });
        });
        req.on('error', () => resolve([]));
        req.on('timeout', () => { req.destroy(); resolve([]); });
    });
});

// ─── Open downloads folder ────────────────────────────────────────────────────
ipcMain.handle('open-downloads-folder', async () => {
    const downloadsDir = app.getPath('downloads');
    await shell.openPath(downloadsDir);
});

// ─── App lifecycle ────────────────────────────────────────────────────────────
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
