const { contextBridge, ipcRenderer, shell } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Video download (HLS guard is in main.js)
    downloadVideo: (url, title) => ipcRenderer.invoke('download-video', url, title),
    selectDownloadFolder: () => ipcRenderer.invoke('select-download-folder'),
    downloadVideoToFolder: (url, title, folderPath, dlId, resumeOpts) => ipcRenderer.invoke('download-video-to-folder', url, title, folderPath, dlId, resumeOpts),
    onDownloadProgress: (cb) => {
        const handler = (_event, data) => cb(data);
        ipcRenderer.on('download-progress', handler);
        return () => ipcRenderer.removeListener('download-progress', handler);
    },

    // Folder picker
    selectFolder: () => ipcRenderer.invoke('select-folder'),

    // Recursive video scanner – returns array with `streamUrl` using custom protocol
    scanVideos: (folderPath) => ipcRenderer.invoke('scan-videos', folderPath),

    // Disk-based thumbnail cache (avoids 5 MB localStorage limit)
    getCachedThumbnail: (key) => ipcRenderer.invoke('get-cached-thumbnail', key),
    setCachedThumbnail: (key, dataUrl) => ipcRenderer.invoke('set-cached-thumbnail', key, dataUrl),

    // Open a URL in the system default browser
    openExternal: (url) => ipcRenderer.invoke('open-external', url),

    // Search YouTube programmatically and return first embed URL, full list, playlist or stream
    searchYoutubeTrailer: (query, lang, channelHint) => ipcRenderer.invoke('search-youtube-trailer', query, lang, channelHint),
    searchYoutubeVideos: (query) => ipcRenderer.invoke('search-youtube-videos', query),
    getYoutubePlaylist: (playlistId) => ipcRenderer.invoke('get-youtube-playlist', playlistId),
    getYoutubeStream: (videoId, lang) => ipcRenderer.invoke('get-youtube-stream', videoId, lang),

    // Smart autocomplete suggestions via Google/YouTube Suggest (no CORS)
    getSearchSuggestions: (query, lang) => ipcRenderer.invoke('get-search-suggestions', query, lang),

    // Open the system Downloads folder
    openDownloadsFolder: () => ipcRenderer.invoke('open-downloads-folder'),
});
