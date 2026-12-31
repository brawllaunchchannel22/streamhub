/**
 * ============================================================================
 * StreamHub — Player-Steuerung, Zoom, Miniplayer & PiP (js/player-controls.js)
 * ============================================================================
 * Ergänzt js/player.js um alle interaktiven Steuerungs- & Komfortfunktionen:
 *  - Seek- & Lautstärke-Overlays (Popover Top-Layer)
 *  - Vollbild, Android-Querformat-Rotation & PiP-Quellrechteck
 *  - Miniplayer-Modus & Hold-for-2x-Speed
 *  - Video-Zoom (Pinch-to-Zoom, Preset-Button, Pan & Mausrad)
 *  - Adaptive Audio/Video-Synchronisation (NewPipe-Stil)
 *  - Werbefreier YouTube-<webview>-Fallback (Electron)
 *
 * Abhängigkeiten: config.js, state.js, utils.js, player.js
 * ============================================================================
 */

'use strict';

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

console.log('[player-controls.js] loaded');
