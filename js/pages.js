/**
 * ============================================================================
 * StreamHub — Seiten-Navigation, Verlauf & Listen (js/pages.js)
 * ============================================================================
 * Steuert die Seiten-Navigation sowie Kern-Listenansichten:
 *  - Navigation zwischen allen App-Seiten (inkl. Back-Handler-Sync)
 *  - Suchergebnisse & Mehr-laden-Paginierung (IntersectionObserver)
 *  - Verlauf (Einzel-Löschbutton pro Karte & Mehrfachauswahl-Leiste)
 *  - Merkliste, Später ansehen, Playlists & Abonnements
 *
 * Ausgelagerte Teilmodule (früher in pages.js):
 *  - js/live-tv.js      — Live-TV-Senderliste, EPG-Ansicht & Live-Player
 *  - js/local-videos.js — Lokale Video-Ordner & Dateien
 *  - js/settings.js     — Themes, Einstellungen, Statistiken & Info-Modal
 *  - js/downloads.js    — Download-Warteschlange, Batch & Android-DownloadManager
 *  - js/explore.js      — YouTube / NewPipe / Browser Hub
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, profiles.js,
 *                thumbnails.js, cards.js, api.js, player.js
 * ============================================================================
 */

'use strict';

// ── Seiten-Navigation ─────────────────────────────────────────────────────────

/** Wechselt sauber zur angegebenen Seite und aktualisiert Nav-Status + Back-Handler */
function navigateToPage(page) {
    if (page !== currentPage) {
        previousPage = currentPage;
        // Wenn Verlaufsseite verlassen wird, Auswahlmodus beenden
        if (currentPage === 'history' && historySelectionState.active) {
            toggleHistorySelectionMode(false, { skipRender: true });
        }
        if (typeof closeVideoModal === 'function' && (!videoModal || !videoModal.classList.contains('modal-minimized'))) {
            closeVideoModal();
        }
    }
    currentPage = page;

    const sections = [
        'mainVideoSection', 'historyPage', 'recentlyWatched', 'livePage',
        'localPage', 'localFolderDetailPage', 'seriesDetailPage',
        'settingsPage', 'watchlistPage', 'watchLaterPage', 'playlistsPage',
        'playlistDetailPage', 'statsPage', 'abosPage', 'downloadsPage', 'explorePage'
    ];
    sections.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }
    const mc = document.querySelector('.main-content');
    if (mc) mc.scrollTop = 0;

    if (page !== 'explore') {
        document.body.classList.remove('yt-focus-active');
        const ep = document.getElementById('explorePage');
        if (ep) ep.classList.remove('explore-playlist-mode', 'explore-focus-mode');
        const yth = document.getElementById('ytPlayerHost');
        const ytb = document.getElementById('ytEmbedBox');
        if (yth && yth.innerHTML) yth.innerHTML = '';
        if (ytb) ytb.style.display = 'none';
    }
    if (page === 'home') {
        const mainVideoSection = document.getElementById('mainVideoSection');
        const rw = document.getElementById('recentlyWatched');
        if (mainVideoSection) mainVideoSection.style.display = 'block';
        if (emptyState) emptyState.style.display = 'none';

        const hasActiveYtSearch = typeof _ytIntegratedState !== 'undefined'
            && _ytIntegratedState
            && (_ytIntegratedState.loading || _ytIntegratedState.videos.length > 0 || _ytIntegratedState.playlists.length > 0);
        const hasActiveSearch = Boolean(
            (currentQuery && currentQuery.trim())
            && ((currentResults && currentResults.length > 0) || hasActiveYtSearch)
        );
        if (_searchInProgress) {
            if (rw) rw.style.display = 'none';
            if (!videoGrid || videoGrid.children.length === 0) showLoading(true);
        } else if (hasActiveSearch) {
            if (rw) rw.style.display = 'none';
            if (searchInput && !searchInput.value.trim()) searchInput.value = currentQuery;
            const homeTabs = document.getElementById('homeTabs');
            if (homeTabs) homeTabs.style.display = 'none';
            if (sectionTitle) {
                sectionTitle.innerHTML = '<i class="fas fa-search"></i> ';
                sectionTitle.appendChild(document.createTextNode(currentQuery));
            }
            if (currentResults && currentResults.length > 0) {
                displayResults();
            } else if (typeof _syncSearchSourceView === 'function') {
                showLoading(false);
                _syncSearchSourceView();
            }
        } else {
            if (rw) rw.style.display = 'block';
            loadDefaultContent();
            loadRecentlyWatched();
        }
    } else if (page === 'history') {
        const el = document.getElementById('historyPage');
        if (el) el.style.display = 'block';
        loadFullHistoryPage();
    } else if (page === 'live') {
        const el = document.getElementById('livePage');
        if (el) el.style.display = 'block';
        loadLiveChannels();
        loadEPG();
    } else if (page === 'local') {
        const el = document.getElementById('localPage');
        if (el) el.style.display = 'block';
        loadLocalVideosPage();
    } else if (page === 'settings') {
        const el = document.getElementById('settingsPage');
        if (el) el.style.display = 'block';
        loadSettings();
    } else if (page === 'seriesDetail') {
        const el = document.getElementById('seriesDetailPage');
        if (el) el.style.display = 'block';
    } else if (page === 'localFolderDetail') {
        const el = document.getElementById('localFolderDetailPage');
        if (el) el.style.display = 'block';
    } else if (page === 'watchlist') {
        const el = document.getElementById('watchlistPage');
        if (el) el.style.display = 'block';
        loadWatchlistPage();
    } else if (page === 'watchlater') {
        const el = document.getElementById('watchLaterPage');
        if (el) el.style.display = 'block';
        loadWatchLaterPage();
    } else if (page === 'playlists') {
        const el = document.getElementById('playlistsPage');
        if (el) el.style.display = 'block';
        loadPlaylistsPage();
    } else if (page === 'playlistDetail') {
        const el = document.getElementById('playlistDetailPage');
        if (el) el.style.display = 'block';
    } else if (page === 'stats') {
        const el = document.getElementById('statsPage');
        if (el) el.style.display = 'block';
        loadStatsPage();
    } else if (page === 'abos') {
        const el = document.getElementById('abosPage');
        if (el) el.style.display = 'block';
        initAbosPage();
        loadAbosPage();
    } else if (page === 'downloads') {
        const el = document.getElementById('downloadsPage');
        if (el) el.style.display = 'block';
        initDownloadsPage();
        renderDownloadsPage();
    } else if (page === 'explore') {
        const el = document.getElementById('explorePage');
        if (el) el.style.display = 'block';
        if (typeof initExplorePage === 'function') initExplorePage();
        if (typeof window._refreshExploreHistory === 'function') window._refreshExploreHistory();
    }

    document.querySelectorAll('.hamburger-item[data-page]').forEach(el => {
        el.classList.toggle('active-page', el.dataset.page === page);
    });

    document.querySelectorAll('.nav-categories a').forEach(link => {
        const cat = link.dataset.category;
        const pg = link.dataset.page;
        if (pg === page || (page === 'home' && cat === 'home')) {
            document.querySelectorAll('.nav-categories a').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        }
    });

    if (window._syncNativeBackHandler) window._syncNativeBackHandler();
    if (typeof window._syncFloatingBatchBtn === 'function') window._syncFloatingBatchBtn();
    if (typeof syncAllSelects === 'function') setTimeout(syncAllSelects, 80);
}
if (typeof window !== 'undefined') window.navigateToPage = navigateToPage;

// ── Ergebnisse & Suche ────────────────────────────────────────────────────────

/** Gruppiert Suchergebnisse und rendert die erste Seite */
function displayResults() {
    try {
        if (emptyState) emptyState.style.display = 'none';
        if (loadingState) loadingState.style.display = 'none';
        if (!videoGrid) return;

        currentOffset = 0;
        const grouped = groupAllResults(currentResults);
        currentDisplayItems = grouped;

        const toDisplay = currentDisplayItems.slice(0, resultsPerPage);
        displayedResults = toDisplay;

        videoGrid.innerHTML = '';
        showEmpty(false);
        renderDisplayItems(toDisplay);

        if (resultsCount) resultsCount.textContent = `${currentResults.length} ${typeof t === 'function' ? t('results_label') : 'Ergebnisse'}`;

        const loadMoreContainer = document.querySelector('.load-more-container');
        if (loadMoreContainer) {
            loadMoreContainer.style.display = currentDisplayItems.length > resultsPerPage ? 'block' : 'none';
        }

        // P4: Initialize IntersectionObserver for auto-loading
        if (currentDisplayItems.length > resultsPerPage) {
            setTimeout(initLoadMoreObserver, 200);
        }

        // Sortier-Buttons & Suchverlauf-Chips bleiben ausgeblendet (Sortierung ist im Filter, Verlauf im Suchfeld)
        const sortBtns = document.getElementById('sortButtons');
        if (sortBtns) sortBtns.style.display = 'none';
        const chipsRow = document.getElementById('searchChipsRow');
        if (chipsRow) chipsRow.style.display = 'none';
        if (typeof _syncSearchSourceView === 'function') _syncSearchSourceView();
        if (!currentQuery && typeof _updateIntegratedYoutubeSearch === 'function') _updateIntegratedYoutubeSearch('');
        if (typeof window._syncFloatingBatchBtn === 'function') window._syncFloatingBatchBtn();
        if (typeof showLoading === 'function') showLoading(false);
    } catch (error) {
        console.error('[Pages] displayResults error:', error);
    }
}

/** Lädt den nächsten Block von Ergebnissen ins Grid nach */
let _loadingMore = false;
function displayMoreResults() {
    if (_loadingMore) return;
    if (currentOffset + resultsPerPage >= currentDisplayItems.length) return;
    _loadingMore = true;
    currentOffset += resultsPerPage;
    const toDisplay = currentDisplayItems.slice(currentOffset, currentOffset + resultsPerPage);
    renderDisplayItems(toDisplay);
    displayedResults = currentDisplayItems.slice(0, currentOffset + resultsPerPage);

    if (currentOffset + resultsPerPage >= currentDisplayItems.length) {
        const loadMoreContainer = document.querySelector('.load-more-container');
        if (loadMoreContainer) loadMoreContainer.style.display = 'none';
    }
    _loadingMore = false;
}

/** P4: IntersectionObserver für automatisches Nachladen */
let _loadMoreObserver = null;
function initLoadMoreObserver() {
    const sentinel = document.getElementById('loadMoreSentinel');
    if (!sentinel) return;
    if (_loadMoreObserver) { _loadMoreObserver.disconnect(); _loadMoreObserver = null; }
    _loadMoreObserver = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) displayMoreResults();
    }, { rootMargin: '400px' });
    _loadMoreObserver.observe(sentinel);
}
if (typeof window !== 'undefined') window.initLoadMoreObserver = initLoadMoreObserver;

/** Rendert Klick-Chips der letzten Suchanfragen (deaktiviert, da Verlauf direkt im Suchfeld erscheint) */
function renderSearchChips() {
    const chipsRow = document.getElementById('searchChipsRow');
    if (chipsRow) chipsRow.style.display = 'none';
}

// ── Verlauf (Einzeln löschen + Mehrfachauswahl) ───────────────────────────────

/** Synchronisiert Leiste, Zähler und Buttons des Verlaufs-Auswahlmodus */
function _syncHistorySelectionUI(visibleKeys = []) {
    const bulkBar     = document.getElementById('historyBulkBar');
    const toggleBtn   = document.getElementById('historySelectToggleBtn');
    const countEl     = document.getElementById('historySelectedCount');
    const delSelBtn   = document.getElementById('historyDeleteSelectedBtn');
    const selAllBtn   = document.getElementById('historySelectAllBtn');
    const selectedCnt = historySelectionState.selectedKeys.size;

    if (bulkBar) {
        bulkBar.style.display = historySelectionState.active ? 'flex' : 'none';
    }
    if (toggleBtn) {
        toggleBtn.classList.toggle('active', historySelectionState.active);
        const selLbl = typeof t === 'function' ? t('hist_select') : 'Auswählen';
        const doneLbl = typeof t === 'function' ? t('btn_cancel') : 'Fertig';
        toggleBtn.innerHTML = historySelectionState.active
            ? `<i class="fas fa-times"></i> ${doneLbl}`
            : `<i class="fas fa-check-square"></i> ${selLbl}`;
    }
    if (countEl) {
        countEl.textContent = `${selectedCnt} ${typeof t === 'function' ? t('hist_selected_cnt') : 'ausgewählt'}`;
    }
    if (delSelBtn) {
        delSelBtn.disabled = selectedCnt === 0;
        const delLbl = typeof t === 'function' ? t('hist_del_sel') : 'Ausgewählte löschen';
        delSelBtn.innerHTML = selectedCnt > 0
            ? `<i class="fas fa-trash-alt"></i> ${delLbl} (${selectedCnt})`
            : `<i class="fas fa-trash-alt"></i> ${delLbl}`;
    }
    if (selAllBtn && visibleKeys.length > 0) {
        const allSelected = visibleKeys.every(k => historySelectionState.selectedKeys.has(k));
        selAllBtn.innerHTML = allSelected
            ? '<i class="fas fa-square"></i> Auswahl aufheben'
            : '<i class="fas fa-check-double"></i> Alle auswählen';
    }
}

/** Schaltet den Mehrfachauswahl-Modus auf der Verlaufsseite um */
function toggleHistorySelectionMode(forceState, opts = {}) {
    historySelectionState.active = typeof forceState === 'boolean'
        ? forceState
        : !historySelectionState.active;

    if (!historySelectionState.active) {
        historySelectionState.selectedKeys.clear();
    }

    if (!opts.skipRender) {
        if (historySelectionState.currentFilterQuery) {
            filterHistoryPage(historySelectionState.currentFilterQuery);
        } else {
            loadFullHistoryPage();
        }
    } else {
        _syncHistorySelectionUI();
    }
}

/** Gibt die aktuell auf der Verlaufsseite sichtbaren Items zurück (berücksichtigt Suche) */
function _getVisibleHistoryItems() {
    const recent = getRecentlyWatched();
    const q = (historySelectionState.currentFilterQuery || '').trim().toLowerCase();
    if (!q) return recent;
    return recent.filter(item =>
        (item.title || '').toLowerCase().includes(q) ||
        (item.channel || '').toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q))
    );
}

/** Bindet die Buttons der Mehrfachauswahl-Leiste genau einmal */
function _bindHistoryBulkControls() {
    const toggleBtn = document.getElementById('historySelectToggleBtn');
    const selAllBtn = document.getElementById('historySelectAllBtn');
    const cancelBtn = document.getElementById('historyCancelSelectBtn');
    const delSelBtn = document.getElementById('historyDeleteSelectedBtn');

    if (toggleBtn && !toggleBtn._histBound) {
        toggleBtn._histBound = true;
        toggleBtn.addEventListener('click', () => toggleHistorySelectionMode());
    }
    if (cancelBtn && !cancelBtn._histBound) {
        cancelBtn._histBound = true;
        cancelBtn.addEventListener('click', () => toggleHistorySelectionMode(false));
    }
    if (selAllBtn && !selAllBtn._histBound) {
        selAllBtn._histBound = true;
        selAllBtn.addEventListener('click', () => {
            const visibleKeys = _getVisibleHistoryItems().map(getHistoryItemKey);
            const allSelected = visibleKeys.length > 0 && visibleKeys.every(k => historySelectionState.selectedKeys.has(k));
            if (allSelected) {
                visibleKeys.forEach(k => historySelectionState.selectedKeys.delete(k));
            } else {
                visibleKeys.forEach(k => historySelectionState.selectedKeys.add(k));
            }
            if (historySelectionState.currentFilterQuery) {
                filterHistoryPage(historySelectionState.currentFilterQuery);
            } else {
                loadFullHistoryPage();
            }
        });
    }
    if (delSelBtn && !delSelBtn._histBound) {
        delSelBtn._histBound = true;
        delSelBtn.addEventListener('click', () => {
            const count = historySelectionState.selectedKeys.size;
            if (count === 0) return;
            _showConfirmDialog(
                'Ausgewählte Videos löschen?',
                `Möchtest du ${count} ${count === 1 ? 'Video' : 'Videos'} wirklich aus dem Verlauf entfernen?`,
                () => {
                    const { removedCount } = removeMultipleHistoryItems(historySelectionState.selectedKeys);
                    historySelectionState.selectedKeys.clear();
                    historySelectionState.active = false;
                    loadRecentlyWatched();
                    if (historySelectionState.currentFilterQuery) {
                        filterHistoryPage(historySelectionState.currentFilterQuery);
                    } else {
                        loadFullHistoryPage();
                    }
                    showNotification(`${removedCount} ${removedCount === 1 ? 'Video' : 'Videos'} aus Verlauf entfernt`, 'info');
                },
                'Löschen',
                true
            );
        });
    }
}

/**
 * Gemeinsamer Renderer für Verlaufskarten (für Komplettansicht und Verlaufssuche).
 * Baut den Einzel-Löschbutton kollisionsfrei in .video-card-meta ein und
 * aktiviert bei Bedarf die Mehrfachauswahl-Checkboxen.
 */
function _renderHistoryCards(items, historyGrid, emptyHtml) {
    _bindHistoryBulkControls();
    historyGrid.innerHTML = '';

    if (items.length === 0) {
        if (historySelectionState.active) {
            historySelectionState.active = false;
            historySelectionState.selectedKeys.clear();
        }
        _syncHistorySelectionUI([]);
        historyGrid.innerHTML = emptyHtml;
        return;
    }

    const visibleKeys = [];

    items.forEach((item, index) => {
        const card    = createVideoCard(item, index);
        const histKey = getHistoryItemKey(item);
        visibleKeys.push(histKey);
        card.dataset.historyKey = histKey;

        // Einzel-Löschbutton kollisionsfrei rechts in der Meta-Zeile einfügen
        const delBtn = document.createElement('button');
        delBtn.className = 'history-del-btn';
        delBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
        delBtn.title = 'Einzeln aus Verlauf entfernen';
        delBtn.setAttribute('aria-label', 'Aus Verlauf entfernen');

        const handleSingleDelete = () => {
            removeHistoryItem(histKey);
            historySelectionState.selectedKeys.delete(histKey);
            loadRecentlyWatched();
            card.style.transition = 'opacity 0.22s, transform 0.22s';
            card.style.opacity = '0';
            card.style.transform = 'scale(0.92)';
            setTimeout(() => {
                card.remove();
                if (historyGrid.children.length === 0) {
                    if (historySelectionState.currentFilterQuery) filterHistoryPage(historySelectionState.currentFilterQuery);
                    else loadFullHistoryPage();
                } else {
                    _syncHistorySelectionUI(
                        Array.from(historyGrid.children).map(c => c.dataset.historyKey).filter(Boolean)
                    );
                }
            }, 220);
        };

        if (typeof bindSafeTap === 'function') {
            bindSafeTap(delBtn, handleSingleDelete, { stopPropagation: true });
        } else {
            delBtn.addEventListener('click', (e) => { e.stopPropagation(); handleSingleDelete(); });
        }

        const metaRow = card.querySelector('.video-card-meta');
        if (metaRow) {
            metaRow.appendChild(delBtn);
        } else {
            card.appendChild(delBtn);
        }

        // Auswahlmodus-Checkbox + Umschalt-Klick
        if (historySelectionState.active) {
            card.classList.add('history-selectable');
            const isSelected = historySelectionState.selectedKeys.has(histKey);
            card.classList.toggle('history-selected', isSelected);

            const thumb = card.querySelector('.video-thumbnail');
            if (thumb) {
                const indicator = document.createElement('div');
                indicator.className = 'history-select-indicator';
                indicator.innerHTML = isSelected ? '<i class="fas fa-check"></i>' : '';
                thumb.appendChild(indicator);
            }

            const toggleSelect = () => {
                if (historySelectionState.selectedKeys.has(histKey)) {
                    historySelectionState.selectedKeys.delete(histKey);
                    card.classList.remove('history-selected');
                    const ind = card.querySelector('.history-select-indicator');
                    if (ind) ind.innerHTML = '';
                } else {
                    historySelectionState.selectedKeys.add(histKey);
                    card.classList.add('history-selected');
                    const ind = card.querySelector('.history-select-indicator');
                    if (ind) ind.innerHTML = '<i class="fas fa-check"></i>';
                }
                _syncHistorySelectionUI(visibleKeys);
            };

            if (typeof bindSafeTap === 'function') {
                bindSafeTap(card, toggleSelect, { preventDefault: false });
            } else {
                card.addEventListener('click', toggleSelect);
            }
        }

        historyGrid.appendChild(card);
    });

    _syncHistorySelectionUI(visibleKeys);
}

/** Lädt den kompletten Videoverlauf inkl. Einzel-Löschen & Mehrfachauswahl */
function loadFullHistoryPage() {
    const historyGrid = document.getElementById('historyGrid');
    if (!historyGrid) return;
    historySelectionState.currentFilterQuery = '';
    const recent = getRecentlyWatched();
    _renderHistoryCards(
        recent,
        historyGrid,
        '<div class="empty-state"><i class="fas fa-history"></i><h3>Kein Verlauf</h3><p>Du hast noch keine Videos angesehen</p></div>'
    );
}

/** Filtert die Verlaufsseite und behält Einzel-/Mehrfachlöschung bei */
function filterHistoryPage(query) {
    const historyGrid = document.getElementById('historyGrid');
    if (!historyGrid) return;

    const cleanQ = (query || '').trim();
    historySelectionState.currentFilterQuery = cleanQ;

    if (!cleanQ) {
        loadFullHistoryPage();
        return;
    }

    const filtered = _getVisibleHistoryItems();
    _renderHistoryCards(
        filtered,
        historyGrid,
        '<div class="empty-state"><i class="fas fa-search"></i><h3>Keine Ergebnisse</h3><p>Keine Videos im Verlauf gefunden</p></div>'
    );
}

/** Zeigt die letzten 10 angesehenen Videos im Startseiten-Streifen */
function loadRecentlyWatched() {
    const recent = getRecentlyWatched();
    if (!recentlyWatched || !recentGrid) return;
    if (currentPage && currentPage !== 'home') {
        recentlyWatched.style.display = 'none';
        return;
    }

    if (recent.length === 0) {
        recentlyWatched.style.display = 'none';
        return;
    }

    recentlyWatched.style.display = 'block';
    recentGrid.innerHTML = '';
    recent.slice(0, 10).forEach((item, index) => {
        recentGrid.appendChild(createVideoCard(item, index));
    });
}

/** Fügt ein Video dedupliziert an den Anfang des Verlaufs ein (max. 30 Einträge) */
function saveToRecentlyWatched(item) {
    try {
        let recent = getRecentlyWatched();
        const histKey = getHistoryItemKey(item);
        const legacyKey = `${item.title}_${item.channel}_${item.timestamp}`;
        recent = recent.filter(r =>
            getHistoryItemKey(r) !== histKey &&
            `${r.title}_${r.channel}_${r.timestamp}` !== legacyKey
        );

        const desc = item.description || item.topic || '';
        const shortDesc = desc.length > 150 ? desc.substring(0, 150) + '...' : desc;

        recent.unshift({
            id:            item.id,
            _uid:          item._uid,
            _isYoutube:    Boolean(item._isYoutube || item.videoId),
            videoId:       item.videoId || null,
            thumbnail:     item.thumbnail || null,
            url:           item.url || null,
            views:         item.views || null,
            durationText:  item.durationText || null,
            title:         item.title,
            channel:       item.channel,
            duration:      item.duration,
            timestamp:     item.timestamp,
            topic:         item.topic,
            description:   shortDesc,
            url_video:     item.url_video,
            url_video_hd:  item.url_video_hd,
            url_video_low: item.url_video_low,
            url_subtitle:  item.url_subtitle,
            watchedAt:     Date.now()
        });

        recent = recent.slice(0, 30);
        saveRecentlyWatched(recent);
        loadRecentlyWatched();
    } catch (err) {
        console.warn('[Pages] saveToRecentlyWatched error:', err);
    }
}

// ── Merkliste, Später ansehen & Playlists ─────────────────────────────────────

function loadWatchlistPage() {
    const grid = document.getElementById('watchlistGrid');
    const empty = document.getElementById('watchlistEmpty');
    if (!grid) return;
    const list = getWatchlist();
    grid.innerHTML = '';
    if (list.length === 0) {
        if (empty) empty.style.display = 'flex';
        return;
    }
    if (empty) empty.style.display = 'none';
    list.forEach((item, index) => grid.appendChild(createVideoCard(item, index)));
}

function clearWatchlist() {
    _showConfirmDialog(
        'Merkliste leeren?',
        'Möchtest du die Merkliste wirklich leeren?',
        () => {
            localStorage.removeItem(getProfileKey('streamhubWatchlist'));
            loadWatchlistPage();
        },
        'Leeren',
        true
    );
}

function loadWatchLaterPage() {
    const grid = document.getElementById('watchLaterGrid');
    const empty = document.getElementById('watchLaterEmpty');
    const clearBtn = document.getElementById('clearWatchLaterBtn');
    const backBtn = document.getElementById('backFromWatchLater');
    if (!grid) return;

    const list = getWatchLater();
    grid.innerHTML = '';

    if (clearBtn) {
        clearBtn.onclick = () => {
            _showConfirmDialog(
                '„Später ansehen" leeren?',
                'Möchtest du die „Später ansehen"-Liste wirklich leeren?',
                () => {
                    localStorage.removeItem(getProfileKey('streamhubWatchLater'));
                    loadWatchLaterPage();
                },
                'Leeren',
                true
            );
        };
    }
    if (backBtn) {
        backBtn.onclick = () => navigateToPage(previousPage && previousPage !== 'watchlater' ? previousPage : 'home');
    }

    if (list.length === 0) {
        if (empty) empty.style.display = 'flex';
        return;
    }
    if (empty) empty.style.display = 'none';
    list.forEach((item, index) => grid.appendChild(createVideoCard(item, index)));
}

function loadPlaylistsPage() {
    const grid = document.getElementById('playlistsGrid');
    const empty = document.getElementById('playlistsEmpty');
    const navBtn = document.getElementById('createPlaylistNavBtn');
    const backBtn = document.getElementById('backFromPlaylists');

    if (backBtn) {
        backBtn.onclick = (e) => {
            e.preventDefault();
            navigateToPage(previousPage && previousPage !== 'playlists' ? previousPage : 'home');
        };
    }
    if (navBtn) {
        navBtn.onclick = () => showCreatePlaylistDialog(() => loadPlaylistsPage());
    }
    if (!grid) return;

    const playlists = getPlaylists();
    grid.innerHTML = '';
    if (playlists.length === 0) {
        if (empty) empty.style.display = 'flex';
        return;
    }
    if (empty) empty.style.display = 'none';

    playlists.forEach(pl => {
        const card = document.createElement('div');
        card.className = 'video-card';
        card.style.cursor = 'pointer';
        const itemCount = pl.items ? pl.items.length : 0;
        card.innerHTML = `
            <div class="video-thumbnail" style="background:linear-gradient(135deg,#4f46e5,#7c3aed);display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;">
                <i class="fas fa-list" style="font-size:3rem;color:rgba(255,255,255,0.85);margin-bottom:8px;"></i>
                <span class="duration-badge" style="background:rgba(0,0,0,0.7);">${itemCount} Videos</span>
                <button class="watchlist-btn delete-pl-btn" title="Playlist löschen" style="background:rgba(239,68,68,0.85);opacity:1 !important;transform:scale(1) !important;">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            <div class="video-card-content">
                <h3 class="video-card-title">${pl.title}</h3>
                <div class="video-card-meta">
                    <span class="channel-badge">${itemCount} ${itemCount === 1 ? 'Video' : 'Videos'}</span>
                </div>
            </div>
        `;

        const openPl = (e) => {
            if (e?.target?.closest?.('.delete-pl-btn')) return;
            openPlaylistDetail(pl);
        };
        if (typeof bindSafeTap === 'function') bindSafeTap(card, openPl, { preventDefault: false });
        else card.onclick = openPl;

        const delBtn = card.querySelector('.delete-pl-btn');
        if (delBtn) {
            const onDeletePl = () => {
                _showConfirmDialog(
                    'Playlist löschen?',
                    `Möchtest du die Playlist „${pl.title}" wirklich löschen?`,
                    () => {
                        savePlaylists(getPlaylists().filter(p => p.id !== pl.id));
                        loadPlaylistsPage();
                    },
                    'Löschen',
                    true
                );
            };
            if (typeof bindSafeTap === 'function') bindSafeTap(delBtn, onDeletePl, { stopPropagation: true });
            else delBtn.onclick = (e) => { e.stopPropagation(); onDeletePl(); };
        }
        grid.appendChild(card);
    });
}

function openPlaylistDetail(pl) {
    if (!pl) return;
    navigateToPage('playlistDetail');
    const title = document.getElementById('playlistDetailTitle');
    const grid = document.getElementById('playlistDetailGrid');
    const empty = document.getElementById('playlistDetailEmpty');
    const backBtn = document.getElementById('backFromPlaylistDetail');

    if (title) title.innerHTML = `<i class="fas fa-list" style="color:var(--primary-color);"></i> ${pl.title}`;
    if (backBtn) backBtn.onclick = () => navigateToPage('playlists');
    if (!grid) return;
    grid.innerHTML = '';

    const items = pl.items || pl.videos || [];
    if (items.length === 0) {
        if (empty) empty.style.display = 'flex';
        return;
    }
    if (empty) empty.style.display = 'none';
    items.forEach((item, idx) => grid.appendChild(createVideoCard(item, idx)));
}


// ── Abonnements-Seite ─────────────────────────────────────────────────────────

function loadAbosPage() {
    const abos     = getAbos();
    const abosList = document.getElementById('abosList');
    const abosEmpty = document.getElementById('abosEmpty');
    if (!abosList) return;

    abosList.innerHTML = '';
    if (abos.length === 0) {
        if (abosEmpty) abosEmpty.style.display = 'flex';
        return;
    }
    if (abosEmpty) abosEmpty.style.display = 'none';

    abos.forEach((abo, idx) => {
        const card = document.createElement('div');
        card.className = 'abo-card';
        const date = abo.addedAt ? new Date(abo.addedAt).toLocaleDateString('de-DE') : '';
        card.innerHTML = `
            <div class="abo-card-left">
                <i class="fas fa-bell"></i>
                <div>
                    <div class="abo-term">${abo.term}</div>
                    ${date ? `<div class="abo-meta">Abonniert seit ${date}</div>` : ''}
                </div>
            </div>
            <div class="abo-actions">
                <button class="abo-search-btn" data-term="${abo.term}" title="Jetzt suchen"><i class="fas fa-search"></i> Suchen</button>
                <button class="abo-delete-btn" data-idx="${idx}" title="Entfernen"><i class="fas fa-trash"></i></button>
            </div>
        `;

        card.querySelector('.abo-search-btn').addEventListener('click', (e) => {
            const term = e.currentTarget.dataset.term;
            const inp = document.getElementById('searchInput');
            if (inp) inp.value = term;
            performSearch(term);
        });

        card.querySelector('.abo-delete-btn').addEventListener('click', (e) => {
            const i = parseInt(e.currentTarget.dataset.idx, 10);
            const current = getAbos();
            current.splice(i, 1);
            saveAbos(current);
            loadAbosPage();
        });

        abosList.appendChild(card);
    });
}

function addAbo(term) {
    term = term.trim();
    if (!term) return;
    const abos = getAbos();
    if (abos.some(a => a.term.toLowerCase() === term.toLowerCase())) {
        showNotification(`„${term}" ist bereits abonniert.`, 'info');
        return;
    }
    abos.push({ term, addedAt: Date.now(), lastSeen: null });
    saveAbos(abos);
    showNotification(`✅ „${term}" abonniert!`, 'success');
    loadAbosPage();
}

function initAbosPage() {
    const addBtn = document.getElementById('aboAddBtn');
    const input  = document.getElementById('aboSearchInput');
    if (!addBtn || !input || input._aboBound) return;
    input._aboBound = true;

    const doAdd = () => {
        if (input.value.trim()) { addAbo(input.value); input.value = ''; }
    };
    addBtn.addEventListener('click', doAdd);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') doAdd(); });
}

console.log('[pages.js] loaded');
