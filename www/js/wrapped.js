/**
 * ============================================================================
 * StreamHub — StreamHub Wrapped (Spotify-Wrapped-Style Jahresrückblick)
 * ============================================================================
 * Berechnet persönliche Streaming-Statistiken aus Verlauf, Fortschritt,
 * Merkliste, Abos, Playlists und Suchverlauf und präsentiert sie als
 * interaktive Fullscreen-Story.
 */

'use strict';

const WRAPPED_PERSONAS = [
    {
        id: 'night_owl',
        test: (d) => d.peakHour !== null && (d.peakHour >= 22 || d.peakHour < 5),
        emoji: '🦉',
        title: 'Die Nachteule',
        desc: 'Wenn andere längst schlafen, läuft bei dir erst das richtige Programm.',
        gradient: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #be185d 100%)'
    },
    {
        id: 'knowledge_explorer',
        test: (d) => d.topTopic && /doku|wissen|geschichte|natur|wissenschaft|reportage|kultur|welt/i.test(d.topTopic.name),
        emoji: '🧭',
        title: 'Der Wissens-Entdecker',
        desc: 'Dokus, Reportagen & spannende Fakten — du willst immer tiefer eintauchen.',
        gradient: 'linear-gradient(135deg, #064e3b 0%, #0d9488 50%, #2563eb 100%)'
    },
    {
        id: 'binge_director',
        test: (d) => d.topTopic && /krimi|tatort|film|serie|drama|comedy|thriller|kino/i.test(d.topTopic.name),
        emoji: '🎬',
        title: 'Der Binge-Regisseur',
        desc: 'Großes Kino und fesselnde Serien sind genau dein Ding.',
        gradient: 'linear-gradient(135deg, #7c2d12 0%, #dc2626 50%, #db2777 100%)'
    },
    {
        id: 'news_pro',
        test: (d) => d.topTopic && /nachricht|politik|tagesschau|heute|aktuell|wirtschaft|sport/i.test(d.topTopic.name),
        emoji: '📰',
        title: 'Der Info-Profi',
        desc: 'Immer top informiert — an dir geht keine Schlagzeile vorbei.',
        gradient: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 55%, #06b6d4 100%)'
    },
    {
        id: 'marathon_runner',
        test: (d) => d.totalVideos >= 20 || d.totalMinutes >= 600,
        emoji: '🏆',
        title: 'Der Mediathek-Champion',
        desc: 'Beeindruckende Ausdauer! Du holst das Maximum aus jeder Mediathek.',
        gradient: 'linear-gradient(135deg, #581c87 0%, #9333ea 50%, #f59e0b 100%)'
    },
    {
        id: 'allrounder',
        test: () => true,
        emoji: '✨',
        title: 'Der StreamHub-Entdecker',
        desc: 'Quer durch alle Sender und Themen — immer neugierig auf Neues.',
        gradient: 'linear-gradient(135deg, #312e81 0%, #6366f1 50%, #ec4899 100%)'
    }
];

function _escWrapped(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function _wrappedGetKey(key) {
    return typeof getProfileKey === 'function' ? getProfileKey(key) : key;
}

/**
 * Aggregiert alle lokalen Nutzungsdaten für StreamHub Wrapped.
 * @param {number} [year]
 */
function computeWrappedData(year = new Date().getFullYear()) {
    const recent = typeof getRecentlyWatched === 'function' ? getRecentlyWatched() : [];
    let progressMap = {};
    try {
        progressMap = JSON.parse(localStorage.getItem(_wrappedGetKey('videoProgressMap')) || '{}');
    } catch (_) {
        progressMap = {};
    }

    const watchlist  = typeof getWatchlist    === 'function' ? getWatchlist()    : [];
    const watchLater = typeof getWatchLater   === 'function' ? getWatchLater()   : [];
    const playlists  = typeof getPlaylists    === 'function' ? getPlaylists()    : [];
    const abos       = typeof getAbos         === 'function' ? getAbos()         : [];
    const searches   = typeof getSearchHistory === 'function' ? getSearchHistory() : [];
    const profile    = typeof getActiveProfile === 'function' ? getActiveProfile() : null;

    // Sehzeit berechnen: gespeicherter Fortschritt + Dauer von abgeschlossenen Videos ohne offenen Fortschritt
    let totalSeconds = 0;
    const countedKeys = new Set();
    Object.entries(progressMap).forEach(([k, prog]) => {
        if (prog && typeof prog.currentTime === 'number' && prog.currentTime > 0) {
            totalSeconds += prog.currentTime;
            countedKeys.add(k);
        }
    });

    const channels = {};
    const topics   = {};
    const hoursMap = {};
    const daysMap  = {};
    const dateSet  = new Set();
    let longestVideo = null;

    const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

    recent.forEach(item => {
        if (!item) return;
        const k = typeof getVideoProgressKey === 'function' ? getVideoProgressKey(item) : (item.url_video_hd || item.title || '');
        const dur = Number(item.duration) || 0;
        if (k && !countedKeys.has(k) && dur > 0) {
            totalSeconds += dur;
            countedKeys.add(k);
        }

        if (item.channel) {
            channels[item.channel] = (channels[item.channel] || 0) + 1;
        }
        if (item.topic) {
            topics[item.topic] = (topics[item.topic] || 0) + 1;
        }
        if (dur > 0 && (!longestVideo || dur > longestVideo.duration)) {
            longestVideo = {
                title: item.title || 'Unbekanntes Video',
                channel: item.channel || '',
                duration: dur
            };
        }
        if (item.watchedAt) {
            const dt = new Date(item.watchedAt);
            if (!isNaN(dt.getTime())) {
                const h = dt.getHours();
                hoursMap[h] = (hoursMap[h] || 0) + 1;
                const wd = WEEKDAYS[dt.getDay()];
                daysMap[wd] = (daysMap[wd] || 0) + 1;
                dateSet.add(dt.toISOString().slice(0, 10));
            }
        }
    });

    // Längsten Streak berechnen (aufeinanderfolgende Tage)
    let longestStreak = 0;
    if (dateSet.size > 0) {
        const sortedDays = Array.from(dateSet).sort();
        let cur = 1;
        longestStreak = 1;
        for (let i = 1; i < sortedDays.length; i++) {
            const prev = new Date(sortedDays[i - 1] + 'T00:00:00Z').getTime();
            const curr = new Date(sortedDays[i] + 'T00:00:00Z').getTime();
            if (Math.round((curr - prev) / 86400000) === 1) {
                cur++;
                if (cur > longestStreak) longestStreak = cur;
            } else {
                cur = 1;
            }
        }
    }

    const totalRecent = recent.length;
    const sortEntries = (obj) => Object.entries(obj)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({
            name,
            count,
            percent: totalRecent > 0 ? Math.round((count / totalRecent) * 100) : 0
        }));

    const topChannels = sortEntries(channels);
    const topTopics   = sortEntries(topics);

    let peakHour = null;
    let maxH = 0;
    Object.entries(hoursMap).forEach(([h, c]) => {
        if (c > maxH) { maxH = c; peakHour = Number(h); }
    });

    let peakWeekday = null;
    let maxD = 0;
    Object.entries(daysMap).forEach(([d, c]) => {
        if (c > maxD) { maxD = c; peakWeekday = d; }
    });

    const totalMinutes = Math.round(totalSeconds / 60);
    const totalHours   = Math.floor(totalMinutes / 60);
    const remMinutes   = totalMinutes % 60;

    const data = {
        year,
        profileName: (profile && profile.name) ? profile.name : 'Hauptprofil',
        totalVideos: totalRecent,
        totalSeconds: Math.round(totalSeconds),
        totalMinutes,
        totalHours,
        remMinutes,
        movieEquivalents: totalMinutes >= 45 ? Math.max(1, Math.round(totalMinutes / 90)) : 0,
        topChannels,
        topTopics,
        topChannel: topChannels[0] || null,
        topTopic: topTopics[0] || null,
        longestStreak,
        peakHour,
        peakWeekday,
        longestVideo,
        watchlistCount: watchlist.length,
        watchLaterCount: watchLater.length,
        playlistsCount: playlists.length,
        abosCount: abos.length,
        searchCount: searches.length,
        uniqueChannelsCount: Object.keys(channels).length
    };

    data.persona = WRAPPED_PERSONAS.find(p => p.test(data)) || WRAPPED_PERSONAS[WRAPPED_PERSONAS.length - 1];
    return data;
}

// ── Ambient Web-Audio Synth & Soundeffekte ────────────────────────────────────

const _wrappedAudio = {
    ctx: null,
    master: null,
    comp: null,
    muted: false,
    stepTimer: null,
    step: 0,
    // 116 BPM Synth-Pop Progression (Fmaj7 -> G6 -> Em7 -> Am9)
    chords: [
        { bass: 87.31,  notes: [174.61, 220.00, 261.63, 329.63] },
        { bass: 98.00,  notes: [196.00, 246.94, 293.66, 392.00] },
        { bass: 82.41,  notes: [164.81, 196.00, 246.94, 329.63] },
        { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00] }
    ],
    start() {
        if (this.muted || typeof window === 'undefined') return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
            if (!this.ctx) {
                this.ctx = new AC();
                this.comp = this.ctx.createDynamicsCompressor();
                this.comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
                this.comp.ratio.setValueAtTime(6, this.ctx.currentTime);
                this.master = this.ctx.createGain();
                this.master.gain.setValueAtTime(0.001, this.ctx.currentTime);
                this.master.connect(this.comp);
                this.comp.connect(this.ctx.destination);
            }
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            this.master.gain.cancelScheduledValues(this.ctx.currentTime);
            this.master.gain.linearRampToValueAtTime(0.55, this.ctx.currentTime + 0.35);
            if (!this.stepTimer) {
                this.step = 0;
                this._tick();
                this.stepTimer = setInterval(() => this._tick(), 255); // ~118 BPM 8th notes
            }
        } catch (_) {}
    },
    _tick() {
        if (!this.ctx || !this.master || this.muted) return;
        const now = this.ctx.currentTime;
        const barStep = this.step % 16;
        const chord = this.chords[Math.floor(this.step / 16) % this.chords.length];

        // Pad auf Taktschlag 0
        if (barStep === 0) {
            chord.notes.forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const filter = this.ctx.createBiquadFilter();
                const g = this.ctx.createGain();
                osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
                osc.frequency.setValueAtTime(freq, now);
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1400, now);
                g.gain.setValueAtTime(0.001, now);
                g.gain.linearRampToValueAtTime(0.11, now + 0.25);
                g.gain.exponentialRampToValueAtTime(0.001, now + 4.0);
                osc.connect(filter); filter.connect(g); g.connect(this.master);
                osc.start(now); osc.stop(now + 4.05);
            });
        }

        // Kick auf 0, 4, 8, 12
        if (barStep % 4 === 0) {
            const kick = this.ctx.createOscillator();
            const kg = this.ctx.createGain();
            kick.type = 'sine';
            kick.frequency.setValueAtTime(140, now);
            kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
            kg.gain.setValueAtTime(0.55, now);
            kg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            kick.connect(kg); kg.connect(this.master);
            kick.start(now); kick.stop(now + 0.24);
        }

        // Hi-Hat auf Offbeats (2, 6, 10, 14)
        if (barStep % 4 === 2) {
            const bufSize = Math.floor(this.ctx.sampleRate * 0.05);
            const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
            const noise = this.ctx.createBufferSource();
            noise.buffer = buf;
            const hp = this.ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(6500, now);
            const hg = this.ctx.createGain();
            hg.gain.setValueAtTime(0.14, now);
            hg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            noise.connect(hp); hp.connect(hg); hg.connect(this.master);
            noise.start(now);
        }

        // Bassline auf geraden 8teln
        if (barStep % 2 === 0) {
            const bass = this.ctx.createOscillator();
            const bf = this.ctx.createBiquadFilter();
            const bg = this.ctx.createGain();
            bass.type = 'sawtooth';
            bass.frequency.setValueAtTime(chord.bass, now);
            bf.type = 'lowpass';
            bf.frequency.setValueAtTime(480, now);
            bg.gain.setValueAtTime(0.24, now);
            bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            bass.connect(bf); bf.connect(bg); bg.connect(this.master);
            bass.start(now); bass.stop(now + 0.24);
        }

        // Melodisches Arpeggio
        const arpFreq = chord.notes[this.step % chord.notes.length] * 2;
        const arp = this.ctx.createOscillator();
        const ag = this.ctx.createGain();
        arp.type = 'triangle';
        arp.frequency.setValueAtTime(arpFreq, now);
        ag.gain.setValueAtTime(0.12, now);
        ag.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        arp.connect(ag); ag.connect(this.master);
        arp.start(now); arp.stop(now + 0.24);

        this.step++;
    },
    chime() {
        if (this.muted || !this.ctx || !this.master) return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, now);
            osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.14);
            g.gain.setValueAtTime(0.22, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
            osc.connect(g);
            g.connect(this.master);
            osc.start(now);
            osc.stop(now + 0.3);
        } catch (_) {}
    },
    stop() {
        clearInterval(this.stepTimer);
        this.stepTimer = null;
        if (this.ctx && this.master) {
            try {
                this.master.gain.cancelScheduledValues(this.ctx.currentTime);
                this.master.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.2);
            } catch (_) {}
        }
    },
    toggle() {
        this.muted = !this.muted;
        if (this.muted) this.stop();
        else this.start();
        return !this.muted;
    }
};

function _spawnWrappedParticles(count = 22) {
    const wrap = document.getElementById('wrappedParticles');
    if (!wrap) return;
    wrap.innerHTML = '';
    const colors = ['#f472b6', '#a78bfa', '#38bdf8', '#34d399', '#fbbf24', '#ffffff'];
    for (let i = 0; i < count; i++) {
        const dot = document.createElement('span');
        dot.className = 'wrapped-particle';
        dot.style.left = `${Math.random() * 100}%`;
        dot.style.animationDelay = `${(Math.random() * 2.5).toFixed(2)}s`;
        dot.style.animationDuration = `${(3.2 + Math.random() * 3).toFixed(2)}s`;
        dot.style.background = colors[i % colors.length];
        const size = 5 + Math.round(Math.random() * 7);
        dot.style.width = `${size}px`;
        dot.style.height = `${size}px`;
        wrap.appendChild(dot);
    }
}

function _animateWrappedNumbers(container) {
    if (!container) return;
    container.querySelectorAll('[data-countup]').forEach(el => {
        const target = Number(el.dataset.countup) || 0;
        const suffix = el.dataset.suffix || '';
        if (target <= 0) { el.textContent = `0${suffix}`; return; }
        const start = performance.now();
        const dur = 850;
        const step = (now) => {
            const p = Math.min(1, (now - start) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = `${Math.round(target * eased)}${suffix}`;
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
}

// ── Story-Modal Renderer & Steuerung ──────────────────────────────────────────

let _wrappedState = {
    slides: [],
    index: 0,
    paused: false,
    timer: null,
    data: null
};

const WRAPPED_SLIDE_DURATION = 6500;

function _buildWrappedSlides(d) {
    const timeStr = d.totalHours > 0
        ? `${d.totalHours} Std. ${d.remMinutes} Min.`
        : `${d.totalMinutes} Min.`;

    const slides = [
        {
            theme: 'linear-gradient(135deg, #312e81 0%, #7c3aed 48%, #ec4899 100%)',
            kicker: `STREAMHUB WRAPPED ${d.year}`,
            html: `
                <div class="wrapped-hero-badge"><i class="fas fa-play-circle"></i></div>
                <h1 class="wrapped-big-title">Hallo ${_escWrapped(d.profileName)}!</h1>
                <p class="wrapped-subtitle">Dein persönlicher Jahresrückblick ist da. Bereit zu sehen, was dich ${d.year} begeistert hat?</p>
                <div class="wrapped-pill-row">
                    <span class="wrapped-pill"><i class="fas fa-film"></i> ${d.totalVideos} Videos</span>
                    <span class="wrapped-pill"><i class="fas fa-broadcast-tower"></i> ${d.uniqueChannelsCount} Sender</span>
                </div>
            `
        },
        {
            theme: 'linear-gradient(135deg, #0f172a 0%, #0284c7 52%, #10b981 100%)',
            kicker: 'DEINE SEHZEIT',
            html: d.totalVideos > 0 ? `
                <div class="wrapped-stat-giant">${d.totalHours > 0 ? `<span data-countup="${d.totalHours}" data-suffix=" Std. ">0 Std. </span>` : ''}<span data-countup="${d.remMinutes}" data-suffix=" Min.">0 Min.</span></div>
                <h2 class="wrapped-slide-heading">hast du auf StreamHub gestreamt</h2>
                <p class="wrapped-subtitle">
                    Verteilt auf <strong>${d.totalVideos}</strong> ${d.totalVideos === 1 ? 'Video' : 'Videos'}${d.movieEquivalents > 0 ? ` — das entspricht ungefähr <strong>${d.movieEquivalents}</strong> ${d.movieEquivalents === 1 ? 'Spielfilm' : 'Spielfilmen'}!` : '.'}
                </p>
            ` : `
                <div class="wrapped-stat-giant">0 Min.</div>
                <h2 class="wrapped-slide-heading">Noch keine Videos im Verlauf</h2>
                <p class="wrapped-subtitle">Starte dein erstes Video in den Mediatheken, dann füllt sich hier dein Rückblick!</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #4c1d95 0%, #be185d 55%, #f97316 100%)',
            kicker: 'DEIN TOP-SENDER',
            html: d.topChannel ? `
                <div class="wrapped-top-badge">#1 SENDER</div>
                <div class="wrapped-stat-giant">${_escWrapped(d.topChannel.name)}</div>
                <p class="wrapped-subtitle"><strong>${d.topChannel.count}×</strong> geschaut (${d.topChannel.percent}% deiner Videos)</p>
                <div class="wrapped-rank-list">
                    ${d.topChannels.map((c, i) => `
                        <div class="wrapped-rank-item" style="--stagger:${i}">
                            <span class="wrapped-rank-num">${i + 1}</span>
                            <span class="wrapped-rank-name">${_escWrapped(c.name)}</span>
                            <span class="wrapped-rank-val">${c.count}×</span>
                        </div>
                    `).join('')}
                </div>
            ` : `
                <h2 class="wrapped-slide-heading">Noch kein Top-Sender</h2>
                <p class="wrapped-subtitle">Sobald du Sendungen anschaust, küren wir hier deinen Lieblingssender.</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #064e3b 0%, #059669 50%, #eab308 100%)',
            kicker: 'DEINE TOP-THEMEN',
            html: d.topTopics.length > 0 ? `
                <h2 class="wrapped-slide-heading">Das hat dich am meisten gefesselt</h2>
                <div class="wrapped-rank-list">
                    ${d.topTopics.map((t, i) => `
                        <div class="wrapped-rank-item" style="--stagger:${i}">
                            <span class="wrapped-rank-num">${i + 1}</span>
                            <span class="wrapped-rank-name">${_escWrapped(t.name)}</span>
                            <span class="wrapped-rank-val">${t.count}×</span>
                        </div>
                    `).join('')}
                </div>
            ` : `
                <h2 class="wrapped-slide-heading">Themenvielfalt wartet</h2>
                <p class="wrapped-subtitle">Entdecke Dokus, Filme, Nachrichten und Serien — deine Favoriten erscheinen hier.</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #1e293b 0%, #6366f1 55%, #06b6d4 100%)',
            kicker: 'DEIN RHYTHMUS & REKORDE',
            html: `
                <h2 class="wrapped-slide-heading">Wann & wie du streamst</h2>
                <div class="wrapped-mini-grid">
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">Längster Streak</span>
                        <span class="wrapped-mini-val">${d.longestStreak} ${d.longestStreak === 1 ? 'Tag' : 'Tage'} 🔥</span>
                    </div>
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">Lieblingszeit</span>
                        <span class="wrapped-mini-val">${d.peakHour !== null ? String(d.peakHour).padStart(2, '0') + ':00 Uhr' : '—'}</span>
                    </div>
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">Top-Wochentag</span>
                        <span class="wrapped-mini-val">${d.peakWeekday ? _escWrapped(d.peakWeekday) : '—'}</span>
                    </div>
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">Sammlung</span>
                        <span class="wrapped-mini-val">${d.watchlistCount} Merkliste · ${d.abosCount} Abos</span>
                    </div>
                </div>
                ${d.longestVideo ? `<p class="wrapped-footnote">Längstes Video: <strong>${_escWrapped(d.longestVideo.title)}</strong> (${Math.round(d.longestVideo.duration / 60)} Min.)</p>` : ''}
            `
        },
        {
            theme: d.persona.gradient,
            kicker: 'DEINE STREAMER-PERSÖNLICHKEIT',
            html: `
                <div class="wrapped-persona-emoji">${d.persona.emoji}</div>
                <h1 class="wrapped-big-title">${_escWrapped(d.persona.title)}</h1>
                <p class="wrapped-subtitle">${_escWrapped(d.persona.desc)}</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #0f172a 0%, #312e81 45%, #be185d 100%)',
            kicker: `DEIN WRAPPED ${d.year} FAZIT`,
            isFinal: true,
            html: `
                <div class="wrapped-summary-card">
                    <div class="wrapped-summary-header">
                        <span>StreamHub Wrapped ${d.year}</span>
                        <span>${d.persona.emoji} ${_escWrapped(d.persona.title)}</span>
                    </div>
                    <div class="wrapped-summary-grid">
                        <div><small>Sehzeit</small><strong>${_escWrapped(timeStr)}</strong></div>
                        <div><small>Videos</small><strong>${d.totalVideos}</strong></div>
                        <div><small>Top-Sender</small><strong>${d.topChannel ? _escWrapped(d.topChannel.name) : '—'}</strong></div>
                        <div><small>Top-Thema</small><strong>${d.topTopic ? _escWrapped(d.topTopic.name) : '—'}</strong></div>
                        <div><small>Streak</small><strong>${d.longestStreak} Tage</strong></div>
                        <div><small>Abos & Listen</small><strong>${d.abosCount + d.playlistsCount + d.watchlistCount}</strong></div>
                    </div>
                </div>
                <div class="wrapped-final-actions">
                    <button type="button" class="wrapped-action-primary" id="wrappedExportBtn">
                        <i class="fas fa-download"></i> Als Bild speichern
                    </button>
                    <button type="button" class="wrapped-action-secondary" id="wrappedShareBtn">
                        <i class="fas fa-share-alt"></i> Teilen
                    </button>
                    <button type="button" class="wrapped-action-secondary" id="wrappedReplayBtn">
                        <i class="fas fa-redo"></i> Nochmal
                    </button>
                </div>
            `
        }
    ];

    return slides;
}

function _renderWrappedSlide() {
    const modal    = document.getElementById('wrappedModal');
    const stage    = document.getElementById('wrappedStage');
    const barsWrap = document.getElementById('wrappedProgressBars');
    const kickerEl = document.getElementById('wrappedKicker');
    if (!modal || !stage || !barsWrap) return;

    const slides = _wrappedState.slides;
    const idx    = _wrappedState.index;
    const slide  = slides[idx];
    if (!slide) return;

    modal.style.background = slide.theme;
    if (kickerEl) kickerEl.textContent = slide.kicker || '';

    // Progress-Bars aktualisieren
    barsWrap.innerHTML = slides.map((_, i) => {
        const cls = i < idx ? 'done' : (i === idx ? 'active' : '');
        return `<div class="wrapped-bar ${cls}"><div class="wrapped-bar-fill"></div></div>`;
    }).join('');

    // Animation auf aktivem Balken anstoßen
    const activeFill = barsWrap.querySelector('.wrapped-bar.active .wrapped-bar-fill');
    if (activeFill) {
        if (slide.isFinal) {
            activeFill.style.width = '100%';
        } else {
            activeFill.style.animation = `wrappedBarFill ${WRAPPED_SLIDE_DURATION}ms linear forwards`;
            activeFill.style.animationPlayState = _wrappedState.paused ? 'paused' : 'running';
        }
    }

    stage.classList.remove('wrapped-slide-enter');
    void stage.offsetWidth;
    stage.innerHTML = slide.html;
    stage.classList.add('wrapped-slide-enter');
    _animateWrappedNumbers(stage);

    if (slide.isFinal || idx === slides.length - 2) {
        _spawnWrappedParticles(26);
    } else {
        const wrap = document.getElementById('wrappedParticles');
        if (wrap) wrap.innerHTML = '';
    }

    const exportBtn = document.getElementById('wrappedExportBtn');
    const shareBtn  = document.getElementById('wrappedShareBtn');
    const replayBtn = document.getElementById('wrappedReplayBtn');
    if (exportBtn) exportBtn.addEventListener('click', (e) => { e.stopPropagation(); exportWrappedImage(); });
    if (shareBtn)  shareBtn.addEventListener('click', (e) => { e.stopPropagation(); shareStreamHubWrapped(); });
    if (replayBtn) replayBtn.addEventListener('click', (e) => { e.stopPropagation(); _goWrappedSlide(0); });

    clearTimeout(_wrappedState.timer);
    if (!slide.isFinal && !_wrappedState.paused) {
        _wrappedState.timer = setTimeout(() => _nextWrappedSlide(), WRAPPED_SLIDE_DURATION);
    }
}

function _goWrappedSlide(idx) {
    const max = _wrappedState.slides.length - 1;
    _wrappedState.index = Math.max(0, Math.min(max, idx));
    _wrappedAudio.chime();
    _renderWrappedSlide();
}

function _nextWrappedSlide() {
    if (_wrappedState.index < _wrappedState.slides.length - 1) {
        _wrappedState.index++;
        _wrappedAudio.chime();
        _renderWrappedSlide();
    }
}

function _prevWrappedSlide() {
    if (_wrappedState.index > 0) {
        _wrappedState.index--;
        _wrappedAudio.chime();
        _renderWrappedSlide();
    } else {
        _renderWrappedSlide();
    }
}

function _toggleWrappedPause() {
    _wrappedState.paused = !_wrappedState.paused;
    const btn = document.getElementById('wrappedPauseBtn');
    if (btn) btn.innerHTML = _wrappedState.paused ? '<i class="fas fa-play"></i>' : '<i class="fas fa-pause"></i>';

    const activeFill = document.querySelector('#wrappedProgressBars .wrapped-bar.active .wrapped-bar-fill');
    if (activeFill) {
        activeFill.style.animationPlayState = _wrappedState.paused ? 'paused' : 'running';
    }
    clearTimeout(_wrappedState.timer);
    const current = _wrappedState.slides[_wrappedState.index];
    if (!_wrappedState.paused && current && !current.isFinal) {
        _wrappedState.timer = setTimeout(() => _nextWrappedSlide(), WRAPPED_SLIDE_DURATION);
    }
}

function openStreamHubWrapped() {
    const modal = document.getElementById('wrappedModal');
    if (!modal) return;
    _wrappedState.data   = computeWrappedData();
    _wrappedState.slides = _buildWrappedSlides(_wrappedState.data);
    _wrappedState.index  = 0;
    _wrappedState.paused = false;

    const pauseBtn = document.getElementById('wrappedPauseBtn');
    if (pauseBtn) pauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
    const soundBtn = document.getElementById('wrappedSoundBtn');
    if (soundBtn) soundBtn.innerHTML = _wrappedAudio.muted ? '<i class="fas fa-volume-mute"></i>' : '<i class="fas fa-volume-up"></i>';

    modal.style.display = 'flex';
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    _wrappedAudio.start();
    _renderWrappedSlide();
    if (window._haptic) window._haptic.tick();
}

function closeStreamHubWrapped() {
    clearTimeout(_wrappedState.timer);
    _wrappedState.timer = null;
    _wrappedAudio.stop();
    const modal = document.getElementById('wrappedModal');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
    }
    document.body.style.overflow = '';
}

function exportWrappedImage() {
    const d = _wrappedState.data || computeWrappedData();
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Hintergrund-Verlauf
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#4c1d95');
    grad.addColorStop(1, '#be185d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Glow-Kreise
    const glow = (x, y, r, color) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1080, 1350);
    };
    glow(200, 260, 420, 'rgba(236, 72, 153, 0.35)');
    glow(880, 1020, 480, 'rgba(56, 189, 248, 0.28)');

    // Header
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.fillText(`STREAMHUB WRAPPED ${d.year}`, 84, 110);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 66px system-ui, -apple-system, sans-serif';
    ctx.fillText(d.profileName, 84, 190);

    // Persona Card
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.roundRect(84, 250, 912, 230, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '88px system-ui, sans-serif';
    ctx.fillText(d.persona.emoji, 130, 390);
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('STREAMER-PERSÖNLICHKEIT', 260, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.fillText(d.persona.title, 260, 395);

    // Stats Grid
    const timeStr = d.totalHours > 0 ? `${d.totalHours} Std. ${d.remMinutes} Min.` : `${d.totalMinutes} Min.`;
    const boxes = [
        ['SEHZEIT', timeStr],
        ['VIDEOS', String(d.totalVideos)],
        ['TOP-SENDER', d.topChannel ? d.topChannel.name : '—'],
        ['TOP-THEMA', d.topTopic ? d.topTopic.name : '—'],
        ['STREAK', `${d.longestStreak} Tage`],
        ['ABOS & LISTEN', String(d.abosCount + d.playlistsCount + d.watchlistCount)]
    ];
    boxes.forEach(([label, val], i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 84 + col * 468;
        const y = 520 + row * 220;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
        ctx.beginPath();
        ctx.roundRect(x, y, 444, 190, 28);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.fillText(label, x + 32, y + 62);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.fillText(String(val).slice(0, 16), x + 32, y + 132);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('StreamHub · Mediatheken & Live TV', 84, 1265);

    canvas.toBlob(async (blob) => {
        if (!blob) return;
        const filename = `streamhub-wrapped-${d.year}.png`;
        try {
            const file = new File([blob], filename, { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title: `StreamHub Wrapped ${d.year}` });
                return;
            }
        } catch (_) {}
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        if (typeof showNotification === 'function') {
            showNotification('Wrapped-Bild gespeichert!', 'success');
        }
    }, 'image/png');
}

async function shareStreamHubWrapped() {
    const d = _wrappedState.data || computeWrappedData();
    const timeStr = d.totalHours > 0 ? `${d.totalHours} Std. ${d.remMinutes} Min.` : `${d.totalMinutes} Min.`;
    const text = [
        `🎬 Mein StreamHub Wrapped ${d.year}`,
        `⏱️ Sehzeit: ${timeStr} (${d.totalVideos} Videos)`,
        d.topChannel ? `📺 Top-Sender: ${d.topChannel.name} (${d.topChannel.count}×)` : '',
        d.topTopic   ? `🏷️ Top-Thema: ${d.topTopic.name}` : '',
        `🔥 Längster Streak: ${d.longestStreak} Tage`,
        `${d.persona.emoji} Typ: ${d.persona.title}`
    ].filter(Boolean).join('\n');

    try {
        if (navigator.share) {
            await navigator.share({ title: `StreamHub Wrapped ${d.year}`, text });
            return;
        }
    } catch (_) {}

    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            if (typeof showNotification === 'function') {
                showNotification('Wrapped-Zusammenfassung in die Zwischenablage kopiert!', 'success');
            }
            return;
        }
    } catch (_) {}

    if (typeof showNotification === 'function') {
        showNotification('Teilen auf diesem Gerät nicht unterstützt', 'info');
    }
}

function initStreamHubWrapped() {
    const openBtn      = document.getElementById('openWrappedBtn');
    const navBtn       = document.getElementById('hamburgerWrappedBtn');
    const closeBtn     = document.getElementById('wrappedCloseBtn');
    const pauseBtn     = document.getElementById('wrappedPauseBtn');
    const soundBtn     = document.getElementById('wrappedSoundBtn');
    const prevBtn      = document.getElementById('wrappedPrevBtn');
    const nextBtn      = document.getElementById('wrappedNextBtn');
    const modal        = document.getElementById('wrappedModal');

    if (openBtn)  openBtn.addEventListener('click', openStreamHubWrapped);
    if (navBtn)   navBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const sidebar = document.getElementById('hamburgerSidebar');
        const backdrop = document.getElementById('sidebarBackdrop');
        if (sidebar) sidebar.classList.remove('active');
        if (backdrop) backdrop.classList.remove('active');
        openStreamHubWrapped();
    });
    if (closeBtn) closeBtn.addEventListener('click', closeStreamHubWrapped);
    if (pauseBtn) pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); _toggleWrappedPause(); });
    if (soundBtn) soundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const on = _wrappedAudio.toggle();
        soundBtn.innerHTML = on ? '<i class="fas fa-volume-up"></i>' : '<i class="fas fa-volume-mute"></i>';
    });
    if (prevBtn)  prevBtn.addEventListener('click', (e) => { e.stopPropagation(); _prevWrappedSlide(); });
    if (nextBtn)  nextBtn.addEventListener('click', (e) => { e.stopPropagation(); _nextWrappedSlide(); });

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target.closest('button, .wrapped-summary-card')) return;
            const rect = modal.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / rect.width;
            if (relX < 0.3) _prevWrappedSlide();
            else _nextWrappedSlide();
        });
    }

    document.addEventListener('keydown', (e) => {
        const m = document.getElementById('wrappedModal');
        if (!m || !m.classList.contains('active')) return;
        if (e.key === 'Escape')      { e.preventDefault(); closeStreamHubWrapped(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); _nextWrappedSlide(); }
        else if (e.key === 'ArrowLeft')  { e.preventDefault(); _prevWrappedSlide(); }
        else if (e.key === ' ')          { e.preventDefault(); _toggleWrappedPause(); }
    });
}

if (typeof window !== 'undefined') {
    window.openStreamHubWrapped  = openStreamHubWrapped;
    window.closeStreamHubWrapped = closeStreamHubWrapped;
    window.computeWrappedData    = computeWrappedData;
}

console.log('[wrapped.js] loaded');
