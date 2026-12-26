/**
 * ============================================================================
 * StreamHub — Seiten, Verlauf (Einzel-/Mehrfachlöschen) & Listen (js/pages.js)
 * ============================================================================
 * Steuert die Seiten-Navigation sowie alle Unterseiten und Listenansichten:
 *  - Suchergebnisse & Mehr-laden-Paginierung
 *  - Verlauf (inkl. Einzel-Löschbutton pro Karte & Mehrfachauswahl-Leiste)
 *  - Merkliste, Später ansehen, Playlists, Abonnements
 *  - Live TV, Lokale Videos & Ordnerdetailansicht
 *  - Statistiken, Download-Manager, Einstellungen, Themes & Info-Modal
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, profiles.js,
 *                thumbnails.js, cards.js, api.js, player.js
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

        if (_searchInProgress) {
            if (rw) rw.style.display = 'none';
            showLoading(true);
        } else if (searchInput && searchInput.value.trim() && currentQuery && currentResults && currentResults.length > 0) {
            if (rw) rw.style.display = 'block';
            displayResults();
            loadRecentlyWatched();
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

// ── Live TV ───────────────────────────────────────────────────────────────────

function loadLiveChannels() {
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

// ── Theme & Einstellungen ─────────────────────────────────────────────────────

/** Wendet das gewählte Farbtheme (inkl. Material You auf Android) an */
function applyTheme(theme) {
    if (theme === 'system' || !theme) {
        document.documentElement.removeAttribute('data-theme');
        if (window.AndroidNativeTheme?.getSystemColors) {
            try {
                const colors = JSON.parse(window.AndroidNativeTheme.getSystemColors());
                if (colors.primary)      document.documentElement.style.setProperty('--primary-color', colors.primary);
                if (colors.primaryHover) document.documentElement.style.setProperty('--primary-hover', colors.primaryHover);
                if (colors.background) {
                    document.documentElement.style.setProperty('--background', colors.background);
                    document.body.style.backgroundColor = colors.background;
                }
                if (colors.surface) {
                    const hexToRgb = (hex) => {
                        hex = hex.replace(/^#?([a-f\d])([a-f\d])([a-f\d])$/i, (m, r, g, b) => r + r + g + g + b + b);
                        const res = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
                        return res ? `${parseInt(res[1], 16)},${parseInt(res[2], 16)},${parseInt(res[3], 16)}` : '24,24,27';
                    };
                    const rgb = hexToRgb(colors.surface);
                    document.documentElement.style.setProperty('--surface', `rgba(${rgb}, 0.65)`);
                    document.documentElement.style.setProperty('--surface-glass', `rgba(${rgb}, 0.45)`);
                }
            } catch {}
        }
    } else {
        document.documentElement.setAttribute('data-theme', theme);
        ['--primary-color', '--primary-hover', '--background', '--surface', '--surface-glass'].forEach(p => {
            document.documentElement.style.removeProperty(p);
        });
        document.body.style.backgroundColor = '';
    }
}

function loadSettings() {
    useRealThumbnails = localStorage.getItem('useRealThumbnails') === 'true';
    const settingRealThumbnails = document.getElementById('settingRealThumbnails');
    const realThumbnailsToggle  = document.getElementById('realThumbnailsToggle');
    if (settingRealThumbnails) settingRealThumbnails.checked = useRealThumbnails;
    if (realThumbnailsToggle)  realThumbnailsToggle.checked  = useRealThumbnails;

    const savedTheme   = localStorage.getItem('selectedTheme') || 'dark';
    const settingTheme = document.getElementById('settingTheme');
    if (settingTheme) {
        settingTheme.value = savedTheme;
        if (!settingTheme._bound) {
            settingTheme._bound = true;
            settingTheme.addEventListener('change', (e) => {
                localStorage.setItem('selectedTheme', e.target.value);
                applyTheme(e.target.value);
            });
        }
    }

    const savedKey  = localStorage.getItem('tmdbApiKey') || '';
    TMDB_API_KEY    = savedKey;
    const tmdbInput = document.getElementById('settingTmdbKey');
    if (tmdbInput) {
        tmdbInput.value = savedKey;
        tmdbInput.placeholder = savedKey ? '•••••••• (gespeichert)' : 'Key von themoviedb.org eingeben...';
    }

    const saveBtn = document.getElementById('saveTmdbKey');
    if (saveBtn && !saveBtn._bound) {
        saveBtn._bound = true;
        saveBtn.addEventListener('click', () => {
            const key = (tmdbInput ? tmdbInput.value : '').trim();
            TMDB_API_KEY = key;
            localStorage.setItem('tmdbApiKey', key);
            tmdbSeriesCache.clear();
            saveBtn.innerHTML = '<i class="fas fa-check"></i> Gespeichert!';
            saveBtn.style.background = 'var(--success)';
            setTimeout(() => {
                saveBtn.innerHTML = '<i class="fas fa-save"></i> Speichern';
                saveBtn.style.background = '';
                if (tmdbInput) tmdbInput.placeholder = key ? '•••••••• (gespeichert)' : 'Key von themoviedb.org eingeben...';
            }, 2000);
        });
    }

    const platformBadge = document.getElementById('settingsPlatformBadge');
    if (platformBadge) {
        if (window.AndroidNativeTheme) platformBadge.textContent = 'Android';
        else if (window.electronAPI)   platformBadge.textContent = 'Desktop (Linux)';
        else                           platformBadge.textContent = 'Web';
    }

    if (typeof initCustSelects === 'function') setTimeout(initCustSelects, 0);
}

function saveSettings() {
    localStorage.setItem('useRealThumbnails', useRealThumbnails);
}

// ── Statistiken & Info-Modal ──────────────────────────────────────────────────

function loadStatsPage() {
    const recent      = getRecentlyWatched();
    const progressMap = JSON.parse(localStorage.getItem(getProfileKey('videoProgressMap')) || '{}');

    let totalSeconds = 0;
    Object.values(progressMap).forEach(prog => {
        if (prog && typeof prog.currentTime === 'number') totalSeconds += prog.currentTime;
    });
    const hours = Math.floor(totalSeconds / 3600);
    const mins  = Math.floor((totalSeconds % 3600) / 60);
    const uH = typeof t === 'function' ? t('unit_hrs') : 'Std.';
    const uM = typeof t === 'function' ? t('unit_min') : 'Min.';
    const uD1 = typeof t === 'function' ? t('unit_day') : 'Tag';
    const uD2 = typeof t === 'function' ? t('unit_days') : 'Tage';
    const watchTimeStr = hours > 0 ? `${hours} ${uH} ${mins} ${uM}` : `${mins} ${uM}`;

    const wtEl = document.getElementById('statsWatchTime');
    const vcEl = document.getElementById('statsVideoCount');
    if (wtEl) wtEl.textContent = totalSeconds > 0 ? watchTimeStr : `0 ${uM}`;
    if (vcEl) vcEl.textContent = recent.length;

    let streak = 0;
    if (recent.length > 0) {
        const days = new Set();
        recent.forEach(item => { if (item.watchedAt) days.add(new Date(item.watchedAt).toDateString()); });
        const checkDate = new Date();
        while (true) {
            if (days.has(checkDate.toDateString())) {
                streak++;
                checkDate.setDate(checkDate.getDate() - 1);
            } else if (streak === 0) {
                checkDate.setDate(checkDate.getDate() - 1);
                if (days.has(checkDate.toDateString())) {
                    checkDate.setDate(checkDate.getDate() - 1);
                    streak = 1;
                    continue;
                }
                break;
            } else {
                break;
            }
        }
    }
    const stEl = document.getElementById('statsStreak');
    if (stEl) stEl.textContent = `${streak} ${streak === 1 ? uD1 : uD2}`;

    const channels = {};
    const topics   = {};
    recent.forEach(item => {
        if (item.channel) channels[item.channel] = (channels[item.channel] || 0) + 1;
        if (item.topic)   topics[item.topic]     = (topics[item.topic]     || 0) + 1;
    });

    let favChannel = '-';
    let maxChanVal = 0;
    Object.entries(channels).forEach(([ch, cnt]) => {
        if (cnt > maxChanVal) { maxChanVal = cnt; favChannel = ch; }
    });
    const fcEl = document.getElementById('statsFavChannel');
    if (fcEl) fcEl.textContent = favChannel;

    const renderBarChart = (containerId, entries, barClass = '') => {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        if (entries.length === 0) {
            container.innerHTML = `<div class="empty-stats-msg">${typeof t === 'function' ? t('stats_empty') : 'Noch keine Daten vorhanden'}</div>`;
            return;
        }
        const maxVal = entries[0][1];
        entries.forEach(([label, count]) => {
            const pct = Math.round((count / maxVal) * 100);
            const row = document.createElement('div');
            row.className = 'chart-bar-row';
            row.innerHTML = `
                <div class="chart-bar-label">${label}</div>
                <div class="chart-bar-wrapper"><div class="chart-bar-fill ${barClass}" style="width:${pct}%;"></div></div>
                <div class="chart-bar-value">${count}x</div>
            `;
            container.appendChild(row);
        });
    };

    renderBarChart('statsTopChannels', Object.entries(channels).sort((a, b) => b[1] - a[1]).slice(0, 5));
    renderBarChart('statsTopTopics',   Object.entries(topics).sort((a, b) => b[1] - a[1]).slice(0, 5), 'theme-secondary');
}

function showInfoModal(type) {
    const modal = document.getElementById('infoModal');
    const body  = document.getElementById('infoModalBody');
    if (!modal || !body) return;

    const lang = typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de';
    const isDe = lang === 'de';
    const i18nInfo = {
        de: {
            about: `
                <h2>Über StreamHub</h2>
                <p>StreamHub ist eine moderne App für deutsche &amp; internationale öffentlich-rechtliche Mediatheken — kostenlos, Open Source, ohne Account.</p>
                <h3>Features</h3>
                <ul>
                    <li>✅ Tausende Videos durchsuchen &amp; filtern</li>
                    <li>✅ Livestreams (HLS) mit Kanalwechsel</li>
                    <li>✅ Miniplayer &amp; Picture-in-Picture (PiP)</li>
                    <li>✅ Playlists &amp; Merkliste</li>
                    <li>✅ Profile &amp; Datensicherung</li>
                    <li>✅ Lokale Videos abspielen</li>
                    <li>✅ Keine Registrierung, keine Werbung</li>
                </ul>
                <p style="margin-top:1rem;"><strong>Version:</strong> v${APP_VERSION}</p>
            `,
            faq: `
                <h2>Häufig gestellte Fragen</h2>
                <h3>Woher kommen die Videos?</h3>
                <p>Von den offiziellen Mediatheken der öffentlich-rechtlichen Sender (ARD, ZDF, ARTE, SRF, France 24, Rai, etc.).</p>
                <h3>Ist StreamHub kostenlos?</h3>
                <p>Ja, komplett kostenlos und Open Source.</p>
                <h3>Brauche ich einen Account?</h3>
                <p>Nein, keine Registrierung nötig.</p>
                <h3>Werden meine Daten gespeichert?</h3>
                <p>Nur lokal auf deinem Gerät (Verlauf). Keine Cloud, keine Server.</p>
            `,
            imprint: `
                <h2>Impressum</h2>
                <p>StreamHub ist ein Open-Source-Projekt.</p>
                <p>Diese App ist eine inoffizielle Drittanbieter-Anwendung und steht in keiner Verbindung zu den öffentlich-rechtlichen Sendern.</p>
            `,
            privacy: `
                <h2>Datenschutzerklärung</h2>
                <h3>Datenerfassung</h3>
                <ul>
                    <li>✅ <strong>LocalStorage</strong>: Verlauf &amp; Listen nur lokal auf deinem Gerät</li>
                    <li>✅ <strong>Keine Cookies, kein Tracking, keine Accounts</strong></li>
                </ul>
            `,
            terms: `
                <h2>Nutzungsbedingungen</h2>
                <p>StreamHub ist kostenlos und Open Source ("as-is"). Alle Video-Inhalte gehören den jeweiligen öffentlich-rechtlichen Sendern.</p>
            `
        },
        en: {
            about: `
                <h2>About StreamHub</h2>
                <p>StreamHub is a modern app for German &amp; international public broadcasting media libraries — free, open source, no account required.</p>
                <h3>Features</h3>
                <ul>
                    <li>✅ Search &amp; filter thousands of videos</li>
                    <li>✅ Live TV streams (HLS) with instant channel switching</li>
                    <li>✅ Miniplayer &amp; Picture-in-Picture (PiP)</li>
                    <li>✅ Playlists &amp; Watchlist</li>
                    <li>✅ Profiles &amp; JSON backup</li>
                    <li>✅ Play local videos</li>
                    <li>✅ No registration, no ads</li>
                </ul>
                <p style="margin-top:1rem;"><strong>Version:</strong> v${APP_VERSION}</p>
            `,
            faq: `
                <h2>Frequently Asked Questions</h2>
                <h3>Where do the videos come from?</h3>
                <p>From official public broadcasting libraries (ARD, ZDF, ARTE, SRF, France 24, Rai, etc.).</p>
                <h3>Is StreamHub free?</h3>
                <p>Yes, completely free and open source.</p>
                <h3>Do I need an account?</h3>
                <p>No, no registration required.</p>
                <h3>Is my data stored?</h3>
                <p>Only locally on your device. No cloud, no tracking servers.</p>
            `,
            imprint: `
                <h2>Imprint</h2>
                <p>StreamHub is an open-source project.</p>
                <p>This app is an unofficial third-party client and is not affiliated with any public broadcaster.</p>
            `,
            privacy: `
                <h2>Privacy Policy</h2>
                <h3>Data Collection</h3>
                <ul>
                    <li>✅ <strong>LocalStorage</strong>: History &amp; lists stay locally on your device</li>
                    <li>✅ <strong>No cookies, no tracking, no accounts</strong></li>
                </ul>
            `,
            terms: `
                <h2>Terms of Use</h2>
                <p>StreamHub is free and open source ("as-is"). All media content belongs to the respective broadcasters.</p>
            `
        },
        fr: {
            about: `<h2>À propos de StreamHub</h2><p>StreamHub est une application moderne pour les médiathèques publiques allemandes et internationales — gratuite, open source, sans compte.</p><p style="margin-top:1rem;"><strong>Version :</strong> v${APP_VERSION}</p>`,
            faq: `<h2>FAQ</h2><h3>D’où viennent les vidéos ?</h3><p>Des médiathèques officielles des chaînes publiques (ARD, ZDF, ARTE, France 24, etc.).</p><h3>Est-ce gratuit ?</h3><p>Oui, 100 % gratuit et open source.</p>`,
            imprint: `<h2>Mentions légales</h2><p>StreamHub est un projet open source indépendant, non affilié aux chaînes de télévision.</p>`,
            privacy: `<h2>Confidentialité</h2><ul><li>✅ <strong>Stockage local</strong> : historique et listes uniquement sur votre appareil</li><li>✅ <strong>Aucun cookie, aucun suivi, aucun compte</strong></li></ul>`,
            terms: `<h2>Conditions d’utilisation</h2><p>StreamHub est fourni tel quel ("as-is"). Tous les contenus appartiennent aux diffuseurs respectifs.</p>`
        },
        es: {
            about: `<h2>Acerca de StreamHub</h2><p>StreamHub es una aplicación moderna para mediatecas públicas alemanas e internacionales — gratis, de código abierto y sin cuenta.</p><p style="margin-top:1rem;"><strong>Versión:</strong> v${APP_VERSION}</p>`,
            faq: `<h2>Preguntas frecuentes</h2><h3>¿De dónde vienen los vídeos?</h3><p>De las mediatecas oficiales de las emisoras públicas (ARD, ZDF, ARTE, etc.).</p><h3>¿Es gratis?</h3><p>Sí, totalmente gratis y open source.</p>`,
            imprint: `<h2>Aviso legal</h2><p>StreamHub es un proyecto de código abierto no oficial.</p>`,
            privacy: `<h2>Privacidad</h2><ul><li>✅ <strong>Almacenamiento local</strong>: historial y listas solo en tu dispositivo</li><li>✅ <strong>Sin cookies, sin rastreo, sin cuentas</strong></li></ul>`,
            terms: `<h2>Condiciones de uso</h2><p>StreamHub se ofrece tal cual ("as-is"). Todo el contenido pertenece a sus respectivas emisoras.</p>`
        },
        it: {
            about: `<h2>Informazioni su StreamHub</h2><p>StreamHub è un’app moderna per le mediateche pubbliche tedesche e internazionali — gratuita, open source, senza account.</p><p style="margin-top:1rem;"><strong>Versione:</strong> v${APP_VERSION}</p>`,
            faq: `<h2>Domande frequenti</h2><h3>Da dove provengono i video?</h3><p>Dalle mediateche ufficiali delle emittenti pubbliche (ARD, ZDF, ARTE, Rai, ecc.).</p><h3>È gratuito?</h3><p>Sì, completamente gratuito e open source.</p>`,
            imprint: `<h2>Note legali</h2><p>StreamHub è un progetto open source non ufficiale.</p>`,
            privacy: `<h2>Privacy</h2><ul><li>✅ <strong>Archiviazione locale</strong>: cronologia e liste solo sul tuo dispositivo</li><li>✅ <strong>Nessun cookie, nessun tracciamento, nessun account</strong></li></ul>`,
            terms: `<h2>Termini di utilizzo</h2><p>StreamHub è gratuito e open source ("as-is"). Tutti i contenuti appartengono alle rispettive emittenti.</p>`
        }
    };
    const content = i18nInfo[isDe ? 'de' : lang] || i18nInfo.en;
    body.innerHTML = content[type] || content.about;
    modal.classList.add('active');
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
    const activeCount = list.filter(d => d.status === 'active').length;
    if (activeCount >= MAX_CONCURRENT_DOWNLOADS || _dlPendingQueue.length === 0) return;

    const slots = MAX_CONCURRENT_DOWNLOADS - activeCount;
    for (let i = 0; i < slots && _dlPendingQueue.length > 0; i++) {
        const task = _dlPendingQueue.shift();
        _runDownloadTask(task);
    }
}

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
    for (const d of pending) {
        d.speed = 0;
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
            completedList.querySelectorAll('.dl-open-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const entry = _getDlList().find(d => d.id === btn.dataset.id);
                    if (entry?.objectUrl) {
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
                ? 'Warteschlange'
                : (pct >= 0 ? `${pct}%` : (typeof t === 'function' ? t('dl_load_lbl') : 'Lädt…'));

    const actionBtns = (isActive || isQueued)
        ? `<button class="dl-cancel-btn btn-sm btn-secondary" data-id="${d.id}" title="Abbrechen"><i class="fas fa-times"></i></button>`
        : isError
            ? `<button class="dl-retry-btn btn-sm btn-secondary" data-id="${d.id}" title="Erneut versuchen"><i class="fas fa-redo"></i></button>
               <button class="dl-remove-btn btn-sm btn-secondary" data-id="${d.id}" title="Entfernen"><i class="fas fa-trash"></i></button>`
            : `<button class="dl-open-btn btn-sm btn-secondary" data-id="${d.id}" title="Öffnen/Speichern"><i class="fas fa-folder-open"></i></button>
               <button class="dl-remove-btn btn-sm btn-secondary" data-id="${d.id}" title="Entfernen"><i class="fas fa-trash"></i></button>`;

    return `
    <div class="dl-card ${isError ? 'dl-error' : isCompleted ? 'dl-done' : ''}" data-dl-id="${d.id}">
        <div class="dl-card-icon">${statusIcon}</div>
        <div class="dl-card-body">
            <div class="dl-card-title">${d.title}</div>
            <div class="dl-card-meta">
                <span class="dl-status-text">${statusText}</span>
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
            saveDownloads(getDownloads().filter(d => d.status === 'active'));
            renderDownloadsPage();
        });
    }

    const openFolderBtn = document.getElementById('openDownloadFolderBtn');
    if (openFolderBtn && !openFolderBtn._dlBound) {
        openFolderBtn._dlBound = true;
        openFolderBtn.addEventListener('click', () => {
            if (window.electronAPI?.openDownloadsFolder) window.electronAPI.openDownloadsFolder();
            else showNotification('Ordner-Öffnen ist nur in der Electron-App verfügbar.', 'info');
        });
    }
}

// ── YouTube / NewPipe / Browser Hub ──────────────────────────────────────────

const PIPED_INSTANCES = [
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.tokhmi.xyz',
    'https://pipedapi.moomoo.me'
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

function initExplorePage() {
    const page = document.getElementById('explorePage');
    if (!page || page._exploreBound) return;
    page._exploreBound = true;

    let currentEmbedUrl = '';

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

    const _parseYtDurationSeconds = (raw) => {
        if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
        const s = String(raw || '').trim();
        if (!s || !/^\d+(:\d{1,2}){1,2}$/.test(s)) return 0;
        const parts = s.split(':').map(n => parseInt(n, 10) || 0);
        if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
        return parts[0] * 60 + parts[1];
    };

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
        _ytLoadTimer = setTimeout(step, 180);
        _ytLoadSafetyTimer = setTimeout(() => finishYtLoadingBar(), 12000);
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
        currentEmbedUrl = item.url || `https://www.youtube.com/watch?v=${item.videoId}`;
        if (opts.fromHome) page._vidOpenedFromHome = true;

        // YouTube-Video sofort in Watch History / Zuletzt angesehen speichern (wie normale Videos)
        if (typeof saveToRecentlyWatched === 'function') {
            const epInfo = item._ep || _parseYtEpisodeInfo(item.title);
            const durSec = _parseYtDurationSeconds(item.duration);
            saveToRecentlyWatched({
                _uid: `yt_${item.videoId}`,
                _isYoutube: true,
                videoId: item.videoId,
                title: item.title || `YouTube (${item.videoId})`,
                channel: item.channel || 'YouTube',
                duration: durSec,
                durationText: (typeof item.duration === 'string' && item.duration) ? item.duration : (item.durationText || ''),
                timestamp: item.timestamp || Math.floor(Date.now() / 1000),
                topic: epInfo ? epInfo.label : 'YouTube',
                description: item.views ? `${item.views}` : '',
                thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
                url: currentEmbedUrl,
                views: item.views || ''
            });
        }

        // Clean focus mode: hide redundant search/tabs/chips clutter on PC, iOS & Android
        if (page.classList.contains('explore-playlist-mode') || opts.fromHome) {
            page.classList.add('explore-focus-mode');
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

        // On Web/iOS/Android: crisp 16:9 youtube-nocookie embed directly
        if (!window.electronAPI && ytEmbedBox && ytPlayerHost) {
            ytEmbedBox.style.display = 'block';
            startYtLoadingBar();
            ytPlayerHost.innerHTML = `<iframe id="ytEmbedIframe" src="https://www.youtube-nocookie.com/embed/${item.videoId}?autoplay=1&playsinline=1&rel=0" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen" style="width:100%;height:100%;border:none;background:#000;"></iframe>`;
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
        navigateToPage('explore');
        const ytTab = page.querySelector('.explore-tab[data-explore-tab="youtube"]');
        if (ytTab) ytTab.click();
        if (ytPlSection) ytPlSection.style.display = 'none';
        if (ytVidSection) ytVidSection.style.display = 'none';
        if (ytEmpty) ytEmpty.style.display = 'none';
        await playYoutubeItem(item, { fromHome: true });
    };

    const closeYtEmbed = (goHomeIfDirect = false) => {
        clearTimeout(_ytLoadTimer);
        clearTimeout(_ytLoadSafetyTimer);
        const bar = _ytBar();
        if (bar) bar.style.display = 'none';
        if (ytPlayerHost) ytPlayerHost.innerHTML = '';
        if (ytEmbedBox) ytEmbedBox.style.display = 'none';
        page.classList.remove('explore-focus-mode');
        if (goHomeIfDirect && page._vidOpenedFromHome) {
            page._vidOpenedFromHome = false;
            navigateToPage('home');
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
                            ${pl.thumbnail ? `<img class="thumbnail-image" src="${_ytEsc(pl.thumbnail)}" alt="" loading="lazy" decoding="async">` : ''}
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
        gridEl.innerHTML = videos.map((it, idx) => {
            const ep = it._ep || _parseYtEpisodeInfo(it.title);
            const displayTitle = ep ? ep.shortTitle : it.title;
            return `
            <div class="video-card explore-video-card${opts.inPlaylist ? ' explore-playlist-video-card' : ''}" data-idx="${idx}" title="${_ytEsc(it.title)}">
                <div class="video-thumbnail" style="background:#111;">
                    <img class="thumbnail-image" src="${_ytEsc(it.thumbnail)}" alt="" loading="lazy" decoding="async">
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
                       <button type="button" onclick="performSearch('${String(typo).replace(/'/g, "\\'")}')">${_ytEsc(typo)}</button>?
                   </div>`
                : '';
            emptyEl.innerHTML = `
                <i class="fas fa-search" style="font-size:1.6rem;opacity:0.65;"></i>
                <h3>${noResTxt} „${_ytEsc(currentQuery)}“</h3>
                <p>${subTxt}</p>
                ${typoHtml}
            `;
        } else if (mCnt > 0 || yCnt > 0 || pCnt > 0 || _ytIntegratedState.loading || _searchInProgress) {
            emptyEl.style.display = 'none';
        }
    }

    if (!ytBox || !ytGrid) return;

    const items = (mCnt === 0)
        ? [..._ytIntegratedState.playlists, ..._ytIntegratedState.videos]
        : [..._ytIntegratedState.playlists.slice(0, 3), ..._ytIntegratedState.videos.slice(0, 8)];

    if (ytHeading) {
        ytHeading.textContent = (_ytIntegratedState.loading && items.length === 0)
            ? 'YouTube'
            : `YouTube (${yCnt + pCnt})`;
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
    ytGrid.innerHTML = items.map((it, idx) => {
        const ep = it.type !== 'playlist' ? _parseYtEpisodeInfo(it.title) : null;
        const displayTitle = ep ? ep.shortTitle : it.title;
        return `
        <div class="video-card yt-int-card" data-int-idx="${idx}" title="${_ytEsc(it.title)}">
            <div class="video-thumbnail" style="background:#111;">
                ${it.thumbnail ? `<img class="thumbnail-image" src="${_ytEsc(it.thumbnail)}" alt="" loading="lazy" decoding="async">` : ''}
                ${ep ? `<span class="yt-ep-badge">${_ytEsc(ep.badge)}</span>` : ''}
                <span class="duration-badge">${it.type === 'playlist' ? '<i class="fas fa-list-ul"></i> ' + _ytEsc(it.videoCount || 'Playlist') : _ytEsc(it.duration || 'YouTube')}</span>
            </div>
            <div class="video-card-content">
                ${ep ? `<div class="yt-ep-eyebrow">${_ytEsc(ep.label)}</div>` : ''}
                <h3 class="video-card-title">${_ytEsc(displayTitle)}</h3>
                <div class="video-card-meta">
                    <span class="channel-badge">${_ytEsc(it.channel)}</span>
                    <span class="video-date">${it.type === 'playlist' ? 'Playlist' : _ytEsc(it.views || 'YouTube')}</span>
                </div>
            </div>
        </div>
    `;
    }).join('');

    ytGrid.querySelectorAll('.yt-int-card').forEach(card => {
        const it = items[parseInt(card.dataset.intIdx, 10)];
        card.addEventListener('click', () => {
            if (typeof initExplorePage === 'function') initExplorePage();
            if (it.type === 'playlist') {
                if (typeof window._openYoutubePlaylistInExplore === 'function') {
                    window._openYoutubePlaylistInExplore(it);
                } else {
                    _openExternalUrl(it.url);
                }
            } else {
                if (typeof window._playYoutubeDirect === 'function') {
                    window._playYoutubeDirect(it);
                } else {
                    _openExternalUrl(it.url);
                }
            }
        });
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

console.log('[pages.js] loaded');
