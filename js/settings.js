/**
 * ============================================================================
 * StreamHub — Themes, Einstellungen, Statistiken & Info (js/settings.js)
 * ============================================================================
 * Steuert Personalisierung und App-Einstellungen:
 *  - Theme-Auswahl inkl. Android Material You (dynamische Systemfarben)
 *  - TMDB-API-Key, Vorschaubilder-Modus & Opt-in-Update-Check
 *  - Statistik-Seite (Sehzeit, Top-Sender, Verlaufs-Zusammenfassung)
 *  - Info-Modal (Über die App, Datenschutz, Tastaturkürzel)
 *
 * Abhängigkeiten: config.js, state.js, utils.js, storage.js, profiles.js
 * ============================================================================
 */

'use strict';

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

    const autoUpdateEl = document.getElementById('settingAutoUpdateCheck');
    if (autoUpdateEl) {
        autoUpdateEl.checked = localStorage.getItem('streamhub_auto_update_check') === 'true';
        if (!autoUpdateEl._bound) {
            autoUpdateEl._bound = true;
            autoUpdateEl.addEventListener('change', (e) => {
                localStorage.setItem('streamhub_auto_update_check', e.target.checked ? 'true' : 'false');
            });
        }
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

console.log('[settings.js] loaded');
