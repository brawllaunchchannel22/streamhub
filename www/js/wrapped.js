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

function _parseWrappedDurationSeconds(item) {
    if (!item) return 0;
    const candidates = [item.duration, item.durationText];
    for (const raw of candidates) {
        if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.round(raw);
        const s = String(raw || '').trim();
        if (!s) continue;
        if (/^\d+(:\d{1,2}){1,2}$/.test(s)) {
            const parts = s.split(':').map(n => parseInt(n, 10) || 0);
            if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
            return parts[0] * 60 + parts[1];
        }
        const n = Number(s);
        if (Number.isFinite(n) && n > 0) return Math.round(n);
    }
    return 0;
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
    let youtubeVideos = 0;
    let youtubeSeconds = 0;
    let mediathekVideos = 0;

    const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

    recent.forEach(item => {
        if (!item) return;
        const isYt = Boolean(item._isYoutube || item.videoId);
        const k = typeof getVideoProgressKey === 'function' ? getVideoProgressKey(item) : (item.url_video_hd || item.title || '');
        const dur = _parseWrappedDurationSeconds(item);
        const progSec = (k && progressMap[k] && typeof progressMap[k].currentTime === 'number' && progressMap[k].currentTime > 0)
            ? progressMap[k].currentTime
            : 0;
        if (isYt) {
            youtubeVideos++;
            youtubeSeconds += progSec > 0 ? progSec : dur;
        } else {
            mediathekVideos++;
        }
        if (k && !countedKeys.has(k) && dur > 0) {
            totalSeconds += dur;
            countedKeys.add(k);
        }

        const chName = item.channel || (isYt ? 'YouTube' : '');
        if (chName) {
            channels[chName] = (channels[chName] || 0) + 1;
        }
        const topicName = item.topic || (isYt ? 'YouTube' : '');
        if (topicName) {
            topics[topicName] = (topics[topicName] || 0) + 1;
        }
        if (dur > 0 && (!longestVideo || dur > longestVideo.duration)) {
            longestVideo = {
                title: item.title || 'Unbekanntes Video',
                channel: chName,
                duration: dur,
                isYoutube: isYt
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
        topSearch: searches[0] || null,
        topVideos: recent.slice(0, 4).map(v => {
            const isYt = Boolean(v._isYoutube || v.videoId);
            return {
                title: v.title || '',
                channel: v.channel || (isYt ? 'YouTube' : ''),
                isYoutube: isYt
            };
        }),
        youtubeVideos,
        youtubeMinutes: Math.round(youtubeSeconds / 60),
        mediathekVideos,
        uniqueChannelsCount: Object.keys(channels).length
    };

    const rawPersona = WRAPPED_PERSONAS.find(p => p.test(data)) || WRAPPED_PERSONAS[WRAPPED_PERSONAS.length - 1];
    const pTrans = _WRAPPED_I18N[_wLang()]?.personas?.[rawPersona.id];
    data.persona = pTrans
        ? { ...rawPersona, title: pTrans[0], desc: pTrans[1] }
        : rawPersona;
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

function _wLang() {
    return typeof getCurrentLanguage === 'function' ? getCurrentLanguage() : 'de';
}

const _WRAPPED_I18N = {
    de: {
        ready: 'Mach dich bereit,', introSub: 'Dein persönlicher Jahresrückblick ist da. Bereit für deine Highlights?',
        swipeHint: 'Wische nach oben oder tippe für weiter', videos: 'Videos', channels: 'Sender',
        watchTimeKicker: 'DEINE SEHZEIT', streamedText: 'hast du auf StreamHub gestreamt',
        noVideosTitle: 'Noch keine Videos im Verlauf', noVideosSub: 'Starte dein erstes Video in den Mediatheken, dann füllt sich hier dein Rückblick!',
        topChannelKicker: 'DEIN TOP-SENDER', topChannelBadge: '#1 SENDER', noTopChannel: 'Noch kein Top-Sender',
        noTopChannelSub: 'Sobald du Sendungen anschaust, küren wir hier deinen Lieblingssender.',
        topTopicsKicker: 'DEINE TOP-THEMEN', topTopicsHeading: 'Das hat dich am meisten gefesselt',
        topShowsKicker: 'DEINE HIGHLIGHTS', topShowsHeading: 'Diese Sendungen liefen bei dir',
        topSearchLbl: 'Top-Suchbegriff:',
        noTopicsHeading: 'Themenvielfalt wartet', noTopicsSub: 'Entdecke Dokus, Filme, Nachrichten und Serien — deine Favoriten erscheinen hier.',
        rhythmKicker: 'DEIN RHYTHMUS & REKORDE', rhythmHeading: 'Wann & wie du streamst',
        streakLbl: 'Längster Streak', peakTimeLbl: 'Lieblingszeit', peakDayLbl: 'Top-Wochentag', collectionLbl: 'Sammlung',
        longestVidLbl: 'Längstes Video:', personaKicker: 'DEINE STREAMER-PERSÖNLICHKEIT',
        finalKicker: 'DEIN WRAPPED FAZIT', saveImg: 'Als Bild speichern', share: 'Teilen', replay: 'Nochmal',
        days: 'Tage', day: 'Tag', watchlist: 'Merkliste', abos: 'Abos', hours: 'Std.', mins: 'Min.',
        personas: {
            night_owl: ['Die Nachteule', 'Wenn andere längst schlafen, läuft bei dir erst das richtige Programm.'],
            knowledge_explorer: ['Der Wissens-Entdecker', 'Dokus, Reportagen & spannende Fakten — du willst immer tiefer eintauchen.'],
            binge_director: ['Der Binge-Regisseur', 'Großes Kino und fesselnde Serien sind genau dein Ding.'],
            news_pro: ['Der Info-Profi', 'Immer top informiert — an dir geht keine Schlagzeile vorbei.'],
            marathon_runner: ['Der Mediathek-Champion', 'Beeindruckende Ausdauer! Du holst das Maximum aus jeder Mediathek.'],
            allrounder: ['Der StreamHub-Entdecker', 'Quer durch alle Sender und Themen — immer neugierig auf Neues.']
        }
    },
    en: {
        ready: 'Get ready,', introSub: 'Your personal year in review is here. Ready to see your highlights?',
        swipeHint: 'Swipe up or tap to continue', videos: 'Videos', channels: 'Channels',
        watchTimeKicker: 'YOUR WATCH TIME', streamedText: 'streamed on StreamHub',
        noVideosTitle: 'No videos in history yet', noVideosSub: 'Watch your first video to unlock your personal year in review!',
        topChannelKicker: 'YOUR TOP CHANNEL', topChannelBadge: '#1 CHANNEL', noTopChannel: 'No top channel yet',
        noTopChannelSub: 'As soon as you watch shows, your #1 broadcaster appears here.',
        topTopicsKicker: 'YOUR TOP TOPICS', topTopicsHeading: 'What hooked you the most',
        topShowsKicker: 'YOUR HIGHLIGHTS', topShowsHeading: 'Shows you watched recently',
        topSearchLbl: 'Top search:',
        noTopicsHeading: 'Topics await', noTopicsSub: 'Explore docs, movies, news and series — your favorites will appear here.',
        rhythmKicker: 'YOUR RHYTHM & RECORDS', rhythmHeading: 'When & how you stream',
        streakLbl: 'Longest Streak', peakTimeLbl: 'Peak Hour', peakDayLbl: 'Top Weekday', collectionLbl: 'Collection',
        longestVidLbl: 'Longest video:', personaKicker: 'YOUR STREAMER PERSONA',
        finalKicker: 'YOUR WRAPPED SUMMARY', saveImg: 'Save Image', share: 'Share', replay: 'Replay',
        days: 'days', day: 'day', watchlist: 'Watchlist', abos: 'Subs', hours: 'hrs', mins: 'min',
        personas: {
            night_owl: ['The Night Owl', 'When everyone else is asleep, your real watchlist begins.'],
            knowledge_explorer: ['The Knowledge Explorer', 'Documentaries & deep-dives — you always crave the full story.'],
            binge_director: ['The Binge Director', 'Cinema, thrillers and gripping series are totally your style.'],
            news_pro: ['The News Pro', 'Always in the know — you never miss a headline.'],
            marathon_runner: ['The Media Champion', 'Incredible stamina! You get the most out of every mediathek.'],
            allrounder: ['The StreamHub Explorer', 'Across every channel and topic — always curious for more.']
        }
    },
    fr: {
        ready: 'Prépare-toi,', introSub: 'Votre rétrospective de l’année est prête. On y va ?',
        swipeHint: 'Glissez vers le haut ou touchez pour continuer', videos: 'Vidéos', channels: 'Chaînes',
        watchTimeKicker: 'VOTRE TEMPS DE VISIONNAGE', streamedText: 'regardés sur StreamHub',
        noVideosTitle: 'Aucune vidéo dans l’historique', noVideosSub: 'Regardez votre première vidéo pour débloquer votre Wrapped !',
        topChannelKicker: 'VOTRE CHAÎNE #1', topChannelBadge: 'CHAÎNE #1', noTopChannel: 'Pas encore de chaîne #1',
        noTopChannelSub: 'Dès que vous regardez des émissions, votre chaîne favorite apparaît ici.',
        topTopicsKicker: 'VOS THÈMES FAVORIS', topTopicsHeading: 'Ce qui vous a le plus captivé',
        topShowsKicker: 'VOS TEMPS FORTS', topShowsHeading: 'Vos émissions récentes',
        topSearchLbl: 'Recherche #1 :',
        noTopicsHeading: 'Des thèmes vous attendent', noTopicsSub: 'Explorez documentaires, films et séries.',
        rhythmKicker: 'VOTRE RYTHME & RECORDS', rhythmHeading: 'Quand et comment vous streamez',
        streakLbl: 'Plus longue série', peakTimeLbl: 'Heure préférée', peakDayLbl: 'Jour préféré', collectionLbl: 'Collection',
        longestVidLbl: 'Vidéo la plus longue :', personaKicker: 'VOTRE PROFIL DE STREAMER',
        finalKicker: 'VOTRE RÉSUMÉ WRAPPED', saveImg: 'Enregistrer l’image', share: 'Partager', replay: 'Revoir',
        days: 'jours', day: 'jour', watchlist: 'Ma liste', abos: 'Abos', hours: 'h', mins: 'min',
        personas: {
            night_owl: ['Le Hibou Nocturne', 'Quand tout le monde dort, votre vrai programme commence.'],
            knowledge_explorer: ['L’Explorateur du Savoir', 'Documentaires et reportages — vous adorez creuser chaque sujet.'],
            binge_director: ['Le Cinéphile Binge', 'Grand cinéma et séries captivantes sont faits pour vous.'],
            news_pro: ['Le Pro de l’Info', 'Toujours informé — aucun titre ne vous échappe.'],
            marathon_runner: ['Le Champion Streaming', 'Quelle endurance ! Vous profitez à fond de chaque médiathèque.'],
            allrounder: ['L’Explorateur StreamHub', 'À travers toutes les chaînes et tous les thèmes — toujours curieux.']
        }
    },
    es: {
        ready: 'Prepárate,', introSub: 'Tu resumen personal del año está listo. ¿Listo para verlo?',
        swipeHint: 'Desliza hacia arriba o toca para continuar', videos: 'Vídeos', channels: 'Canales',
        watchTimeKicker: 'TU TIEMPO DE VISUALIZACIÓN', streamedText: 'vistos en StreamHub',
        noVideosTitle: 'Aún no hay vídeos en el historial', noVideosSub: '¡Mira tu primer vídeo para desbloquear tu Wrapped!',
        topChannelKicker: 'TU CANAL #1', topChannelBadge: 'CANAL #1', noTopChannel: 'Aún sin canal #1',
        noTopChannelSub: 'En cuanto veas programas, tu canal favorito aparecerá aquí.',
        topTopicsKicker: 'TUS TEMAS FAVORITOS', topTopicsHeading: 'Lo que más te enganchó',
        topShowsKicker: 'TUS DESTACADOS', topShowsHeading: 'Programas que viste',
        topSearchLbl: 'Búsqueda #1:',
        noTopicsHeading: 'Temas por descubrir', noTopicsSub: 'Explora documentales, películas, noticias y series.',
        rhythmKicker: 'TU RITMO Y RÉCORDS', rhythmHeading: 'Cuándo y cómo ves StreamHub',
        streakLbl: 'Racha más larga', peakTimeLbl: 'Hora favorita', peakDayLbl: 'Día favorito', collectionLbl: 'Colección',
        longestVidLbl: 'Vídeo más largo:', personaKicker: 'TU PERSONALIDAD STREAMER',
        finalKicker: 'TU RESUMEN WRAPPED', saveImg: 'Guardar imagen', share: 'Compartir', replay: 'Repetir',
        days: 'días', day: 'día', watchlist: 'Mi lista', abos: 'Subs', hours: 'h', mins: 'min',
        personas: {
            night_owl: ['El Búho Nocturno', 'Cuando todos duermen, empieza tu mejor programación.'],
            knowledge_explorer: ['El Explorador del Saber', 'Documentales y reportajes — siempre quieres saber más.'],
            binge_director: ['El Director de Maratones', 'Gran cine y series apasionantes son lo tuyo.'],
            news_pro: ['El Experto en Noticias', 'Siempre al día — no se te escapa ni un titular.'],
            marathon_runner: ['El Campeón del Streaming', '¡Gran aguante! Aprovechas cada mediateca al máximo.'],
            allrounder: ['El Explorador StreamHub', 'Por todos los canales y temas — siempre curioso por descubrir más.']
        }
    },
    it: {
        ready: 'Preparati,', introSub: 'Il tuo riepilogo dell’anno è pronto. Scopri i tuoi highlights!',
        swipeHint: 'Scorri verso l’alto o tocca per continuare', videos: 'Video', channels: 'Canali',
        watchTimeKicker: 'IL TUO TEMPO DI VISIONE', streamedText: 'guardati su StreamHub',
        noVideosTitle: 'Nessun video nella cronologia', noVideosSub: 'Guarda il tuo primo video per sbloccare il tuo Wrapped!',
        topChannelKicker: 'IL TUO CANALE #1', topChannelBadge: 'CANALE #1', noTopChannel: 'Nessun canale #1',
        noTopChannelSub: 'Appena guardi dei programmi, il tuo canale preferito apparirà qui.',
        topTopicsKicker: 'I TUOI TEMI PREFERITI', topTopicsHeading: 'Cosa ti ha appassionato di più',
        topShowsKicker: 'I TUOI HIGHLIGHTS', topShowsHeading: 'Programmi visti di recente',
        topSearchLbl: 'Ricerca #1:',
        noTopicsHeading: 'Temi in attesa', noTopicsSub: 'Esplora documentari, film, notizie e serie.',
        rhythmKicker: 'IL TUO RITMO & RECORD', rhythmHeading: 'Quando e come guardi',
        streakLbl: 'Serie più lunga', peakTimeLbl: 'Ora preferita', peakDayLbl: 'Giorno preferito', collectionLbl: 'Raccolta',
        longestVidLbl: 'Video più lungo:', personaKicker: 'LA TUA PERSONALITÀ',
        finalKicker: 'IL TUO RIEPILOGO WRAPPED', saveImg: 'Salva immagine', share: 'Condividi', replay: 'Rivedi',
        days: 'giorni', day: 'giorno', watchlist: 'Lista', abos: 'Iscr.', hours: 'h', mins: 'min',
        personas: {
            night_owl: ['Il Gufo Notturno', 'Quando tutti dormono, inizia il tuo vero palinsesto.'],
            knowledge_explorer: ['L’Esploratore del Sapere', 'Documentari e reportage — vuoi sempre andare a fondo.'],
            binge_director: ['Il Regista da Binge', 'Grande cinema e serie avvincenti sono il tuo forte.'],
            news_pro: ['Il Pro dell’Informazione', 'Sempre aggiornato — nessuna notizia ti sfugge.'],
            marathon_runner: ['Il Campione dello Streaming', 'Resistenza incredibile! Sfrutti al massimo ogni mediateca.'],
            allrounder: ['L’Esploratore StreamHub', 'Tra tutti i canali e temi — sempre curioso di scoprire novità.']
        }
    }
};

function _wt(key) {
    const l = _wLang();
    return (_WRAPPED_I18N[l] && _WRAPPED_I18N[l][key]) || _WRAPPED_I18N.de[key] || key;
}

function _buildWrappedSlides(d) {
    const timeStr = d.totalHours > 0
        ? `${d.totalHours} ${_wt('hours')} ${d.remMinutes} ${_wt('mins')}`
        : `${d.totalMinutes} ${_wt('mins')}`;

    const mosaicTiles = d.topChannels.slice(0, 6).map((c, idx) =>
        `<div class="wrapped-mosaic-tile ${idx === 0 ? 'spotlight' : ''}">${_escWrapped(c.name)}<br><small>${c.count}×</small></div>`
    ).join('');

    const slides = [
        {
            theme: 'radial-gradient(circle at 50% 50%, #111827 0%, #090d16 100%)',
            kicker: `STREAMHUB WRAPPED ${d.year}`,
            html: `
                <div class="wrapped-hero-badge"><i class="fas fa-tv"></i></div>
                <h1 class="wrapped-big-title">${_escWrapped(_wt('ready'))}<br>${_escWrapped(d.profileName)}</h1>
                <p class="wrapped-subtitle">${_escWrapped(_wt('introSub'))}</p>
                <div class="wrapped-pill-row">
                    <span class="wrapped-pill"><i class="fas fa-film"></i> ${d.totalVideos} ${_wt('videos')}</span>
                    <span class="wrapped-pill"><i class="fas fa-broadcast-tower"></i> ${d.uniqueChannelsCount} ${_wt('channels')}</span>
                    ${d.youtubeVideos > 0 ? `<span class="wrapped-pill"><i class="fab fa-youtube" style="color:#ff4d4f;"></i> ${d.youtubeVideos} YouTube</span>` : ''}
                </div>
                <div class="wrapped-swipe-hint">
                    <span>${_escWrapped(_wt('swipeHint'))}</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
            `
        },
        {
            theme: 'linear-gradient(135deg, #090d16 0%, #0369a1 52%, #0d9488 100%)',
            kicker: _wt('watchTimeKicker'),
            html: d.totalVideos > 0 ? `
                <div class="wrapped-stat-giant">${d.totalHours > 0 ? `<span data-countup="${d.totalHours}" data-suffix=" ${_wt('hours')} ">0 </span>` : ''}<span data-countup="${d.remMinutes}" data-suffix=" ${_wt('mins')}">0</span></div>
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('streamedText'))}</h2>
                <p class="wrapped-subtitle">
                    <strong>${d.totalVideos}</strong> ${_wt('videos')}${d.youtubeVideos > 0 ? ` · <i class="fab fa-youtube" style="color:#ff4d4f;"></i> <strong>${d.youtubeVideos}</strong> YouTube` : ''}${d.movieEquivalents > 0 ? ` · ~<strong>${d.movieEquivalents}</strong> 🎬` : ''}
                </p>
            ` : `
                <div class="wrapped-stat-giant">0 ${_wt('mins')}</div>
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('noVideosTitle'))}</h2>
                <p class="wrapped-subtitle">${_escWrapped(_wt('noVideosSub'))}</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #1e1b4b 0%, #9d174d 55%, #ea580c 100%)',
            kicker: _wt('topChannelKicker'),
            html: d.topChannel ? `
                <div class="wrapped-top-badge">${_escWrapped(_wt('topChannelBadge'))}</div>
                <div class="wrapped-stat-giant">${_escWrapped(d.topChannel.name)}</div>
                <p class="wrapped-subtitle"><strong>${d.topChannel.count}×</strong> (${d.topChannel.percent}%)</p>
                <div class="wrapped-mosaic-grid">${mosaicTiles}</div>
            ` : `
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('noTopChannel'))}</h2>
                <p class="wrapped-subtitle">${_escWrapped(_wt('noTopChannelSub'))}</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #064e3b 0%, #059669 50%, #ca8a04 100%)',
            kicker: _wt('topTopicsKicker'),
            html: d.topTopics.length > 0 ? `
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('topTopicsHeading'))}</h2>
                <div class="wrapped-rank-list">
                    ${d.topTopics.map((tItem, i) => {
                        const maxC = d.topTopics[0].count || 1;
                        const pct = Math.max(18, Math.round((tItem.count / maxC) * 100));
                        return `
                        <div class="wrapped-rank-item wrapped-bar-item" style="--stagger:${i}">
                            <div class="wrapped-rank-top">
                                <span class="wrapped-rank-num">${i + 1}</span>
                                <span class="wrapped-rank-name">${_escWrapped(tItem.name)}</span>
                                <span class="wrapped-rank-val">${tItem.count}×</span>
                            </div>
                            <div class="wrapped-topic-track"><div class="wrapped-topic-fill" style="width:${pct}%"></div></div>
                        </div>`;
                    }).join('')}
                </div>
            ` : `
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('noTopicsHeading'))}</h2>
                <p class="wrapped-subtitle">${_escWrapped(_wt('noTopicsSub'))}</p>
            `
        },
        {
            theme: 'linear-gradient(135deg, #0f172a 0%, #4f46e5 55%, #0891b2 100%)',
            kicker: _wt('rhythmKicker'),
            html: `
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('rhythmHeading'))}</h2>
                <div class="wrapped-mini-grid">
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">${_escWrapped(_wt('streakLbl'))}</span>
                        <span class="wrapped-mini-val">${d.longestStreak} ${d.longestStreak === 1 ? _wt('day') : _wt('days')} 🔥</span>
                    </div>
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">${_escWrapped(_wt('peakTimeLbl'))}</span>
                        <span class="wrapped-mini-val">${d.peakHour !== null ? String(d.peakHour).padStart(2, '0') + ':00' : '—'}</span>
                    </div>
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">${_escWrapped(_wt('peakDayLbl'))}</span>
                        <span class="wrapped-mini-val">${d.peakWeekday ? _escWrapped(d.peakWeekday) : '—'}</span>
                    </div>
                    <div class="wrapped-mini-card">
                        <span class="wrapped-mini-label">${_escWrapped(_wt('collectionLbl'))}</span>
                        <span class="wrapped-mini-val">${d.watchlistCount} ${_wt('watchlist')} · ${d.abosCount} ${_wt('abos')}</span>
                    </div>
                </div>
                ${d.longestVideo ? `<p class="wrapped-footnote">${_escWrapped(_wt('longestVidLbl'))} ${d.longestVideo.isYoutube ? '<i class="fab fa-youtube" style="color:#ff4d4f;"></i> ' : ''}<strong>${_escWrapped(d.longestVideo.title)}</strong> (${Math.round(d.longestVideo.duration / 60)} ${_wt('mins')})</p>` : ''}
                ${d.topSearch ? `<p class="wrapped-footnote">${_escWrapped(_wt('topSearchLbl'))} <strong>${_escWrapped(d.topSearch)}</strong></p>` : ''}
            `
        },
        ...(d.topVideos && d.topVideos.length > 0 ? [{
            theme: 'linear-gradient(135deg, #1e1b4b 0%, #7c3aed 50%, #06b6d4 100%)',
            kicker: _wt('topShowsKicker'),
            html: `
                <h2 class="wrapped-slide-heading">${_escWrapped(_wt('topShowsHeading'))}</h2>
                <div class="wrapped-rank-list">
                    ${d.topVideos.map((v, i) => `
                        <div class="wrapped-rank-item" style="--stagger:${i}">
                            <span class="wrapped-rank-num">${i + 1}</span>
                            <span class="wrapped-rank-name">${v.isYoutube ? '<i class="fab fa-youtube" style="color:#ff4d4f;margin-right:6px;"></i>' : ''}${_escWrapped(v.title)}</span>
                            <span class="wrapped-rank-val">${_escWrapped(v.channel)}</span>
                        </div>
                    `).join('')}
                </div>
            `
        }] : []),
        {
            theme: d.persona.gradient,
            kicker: _wt('personaKicker'),
            html: `
                <div class="wrapped-persona-card">
                    <div class="wrapped-persona-emoji">${d.persona.emoji}</div>
                    <h1 class="wrapped-big-title">${_escWrapped(d.persona.title)}</h1>
                    <p class="wrapped-subtitle">${_escWrapped(d.persona.desc)}</p>
                </div>
            `
        },
        {
            theme: 'radial-gradient(circle at 50% 35%, #312e81 0%, #090d16 75%)',
            kicker: `${_wt('finalKicker')} ${d.year}`,
            isFinal: true,
            html: `
                <div class="wrapped-poster-year">${d.year}</div>
                <div class="wrapped-summary-card">
                    <div class="wrapped-summary-header">
                        <span>StreamHub Wrapped ${d.year}</span>
                        <span>${d.persona.emoji} ${_escWrapped(d.persona.title)}</span>
                    </div>
                    <div class="wrapped-summary-grid">
                        <div><small>${_escWrapped(_wt('watchTimeKicker'))}</small><strong>${_escWrapped(timeStr)}</strong></div>
                        <div><small>${_escWrapped(_wt('videos'))}</small><strong>${d.totalVideos}</strong></div>
                        <div><small>${_escWrapped(_wt('topChannelBadge'))}</small><strong>${d.topChannel ? _escWrapped(d.topChannel.name) : '—'}</strong></div>
                        <div><small>${_escWrapped(_wt('streakLbl'))}</small><strong>${d.longestStreak} ${_wt('days')}</strong></div>
                    </div>
                </div>
                <div class="wrapped-final-actions">
                    <button type="button" class="wrapped-action-primary" id="wrappedExportBtn">
                        <i class="fas fa-download"></i> ${_escWrapped(_wt('saveImg'))}
                    </button>
                    <button type="button" class="wrapped-action-secondary" id="wrappedShareBtn">
                        <i class="fas fa-share-alt"></i> ${_escWrapped(_wt('share'))}
                    </button>
                    <button type="button" class="wrapped-action-secondary" id="wrappedReplayBtn">
                        <i class="fas fa-redo"></i> ${_escWrapped(_wt('replay'))}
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

async function exportWrappedImage() {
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
    ctx.fillText(_wt('personaKicker'), 260, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(String(d.persona.title).slice(0, 26), 260, 395);

    // Stats Grid
    const timeStr = d.totalHours > 0 ? `${d.totalHours} ${_wt('hours')} ${d.remMinutes} ${_wt('mins')}` : `${d.totalMinutes} ${_wt('mins')}`;
    const boxes = [
        [_wt('watchTimeKicker'), timeStr],
        [_wt('videos').toUpperCase(), String(d.totalVideos)],
        [_wt('topChannelBadge'), d.topChannel ? d.topChannel.name : '—'],
        [_wt('topTopicsKicker'), d.topTopic ? d.topTopic.name : '—'],
        [_wt('streakLbl').toUpperCase(), `${d.longestStreak} ${_wt('days')}`],
        [_wt('collectionLbl').toUpperCase(), String(d.abosCount + d.playlistsCount + d.watchlistCount)]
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

    const filename = `streamhub-wrapped-${d.year}.png`;

    // 1. Android / Capacitor nativ über Filesystem + Share-Sheet
    if (typeof window !== 'undefined' && window.Capacitor?.Plugins?.Filesystem) {
        try {
            const base64Data = canvas.toDataURL('image/png').split(',')[1];
            const { Filesystem, Share } = window.Capacitor.Plugins;
            const res = await Filesystem.writeFile({
                path: filename,
                data: base64Data,
                directory: 'CACHE'
            });
            if (Share && typeof Share.share === 'function') {
                await Share.share({
                    title: `StreamHub Wrapped ${d.year}`,
                    text: `StreamHub Wrapped ${d.year}`,
                    url: res.uri,
                    dialogTitle: _wt('saveImg')
                });
                return;
            }
        } catch (err) {
            console.warn('[Wrapped] Capacitor image export failed:', err);
        }
    }

    canvas.toBlob(async (blob) => {
        if (!blob) return;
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
        const eq = document.getElementById('wrappedEq');
        if (eq) eq.style.opacity = on ? '0.75' : '0.15';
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
        let swX = 0, swY = 0;
        modal.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) {
                swX = e.touches[0].clientX;
                swY = e.touches[0].clientY;
            }
        }, { passive: true });
        modal.addEventListener('touchend', (e) => {
            if (e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - swX;
            const dy = e.changedTouches[0].clientY - swY;
            if (dy < -55 && Math.abs(dy) > Math.abs(dx)) _nextWrappedSlide();
            else if (dx < -55 && Math.abs(dx) > Math.abs(dy)) _nextWrappedSlide();
            else if (dx > 55 && Math.abs(dx) > Math.abs(dy)) _prevWrappedSlide();
        }, { passive: true });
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
