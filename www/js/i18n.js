/**
 * ============================================================================
 * StreamHub — Mehrsprachigkeit / Internationalization (js/i18n.js)
 * ============================================================================
 * Unterstützt Deutsch (de), Englisch (en), Französisch (fr), Spanisch (es)
 * und Italienisch (it) ohne externe Abhängigkeiten.
 */

'use strict';

const STREAMHUB_LANGUAGES = {
    de: 'Deutsch',
    en: 'English',
    fr: 'Français',
    es: 'Español',
    it: 'Italiano'
};

const I18N_STRINGS = {
    de: {
        nav_home: 'Startseite', nav_start: 'Start', nav_history: 'Verlauf',
        nav_watchlist: 'Merkliste', nav_watchlater: 'Später ansehen', nav_watchlater_short: 'Später',
        nav_playlists: 'Meine Playlists', nav_playlists_short: 'Playlists',
        nav_live: 'Live TV', nav_local: 'Lokale Videos', nav_stats: 'Statistiken',
        nav_downloads: 'Downloads', nav_settings: 'Einstellungen', nav_wrapped: 'StreamHub Wrapped',
        cat_dokus: 'Dokus', cat_krimi: 'Krimi', cat_filme: 'Filme', cat_news: 'News', cat_sport: 'Sport', cat_kinder: 'Kinder',
        search_placeholder: 'Sendung, Thema oder Sender suchen...',
        recent_title: 'Zuletzt angesehen', show_all: 'Alle anzeigen', highlights_title: 'Aktuelle Highlights',
        recommended_title: 'Für dich empfohlen', recommended_kids: 'Für dich empfohlen (Kinder-Modus)',
        results_label: 'Ergebnisse',
        tab_recommendations: 'Vorschläge', tab_live: 'Live',
        loading_content: 'Lade Inhalte...', empty_title: 'Keine Ergebnisse gefunden', empty_sub: 'Versuche andere Suchbegriffe oder Filter',
        wrapped_banner_tag: 'NEU · 2026',
        wrapped_banner_title: 'Dein StreamHub Wrapped',
        wrapped_banner_desc: 'Entdecke deine Top-Sender, Themen, Sehzeit & Streamer-Persönlichkeit als Story!',
        wrapped_banner_cta: 'Jetzt ansehen',
        stat_watchtime: 'Wiedergabezeit', stat_videos: 'Angesehene Videos', stat_streak: 'Tages-Streak',
        stat_fav_channel: 'Lieblingssender', stat_top_channels: 'Top Sender', stat_top_topics: 'Beliebte Themen',
        player_watchlist: 'Merkliste', player_later: 'Später', player_subscribe: 'Abonnieren', player_zoom: 'Zoom',
        load_more: 'Mehr laden',
        filter_title: 'Filter', filter_channel: 'Sender', filter_genre: 'Genre', filter_duration: 'Dauer', filter_sort: 'Sortierung',
        filter_hide_ad: 'Hörfassungen / AD ausblenden', filter_real_thumbs: 'Echte Thumbnails laden (langsamer)',
        filter_apply: 'Filter anwenden', filter_reset: 'Zurücksetzen',
        footer_tagline: 'Deine zentrale Plattform für deutsche und internationale öffentlich-rechtliche Inhalte.',
        footer_links: 'Links', footer_about: 'Über uns', footer_faq: 'FAQ',
        footer_legal: 'Rechtliches', footer_imprint: 'Impressum', footer_privacy: 'Datenschutz', footer_terms: 'Nutzungsbedingungen',
        footer_notice: 'Hinweis', footer_disclaimer: 'Alle Inhalte stammen von den Mediatheken der öffentlich-rechtlichen Sender. Diese App ist eine inoffizielle Drittanbieter-Anwendung.',
        footer_copyright: 'Freies Open-Source-Projekt (MIT-Lizenz). Alle Medieninhalte und Marken gehören den jeweiligen Rundfunkanstalten.',
        set_appearance: 'Darstellung', set_real_thumbs: 'Echte Thumbnails laden (langsamer, aber genauer)',
        set_real_thumbs_desc: 'Lädt echte Thumbnails von den Sendern statt generierter Vorschaubilder',
        set_autoplay: 'Videos automatisch abspielen', set_theme: 'Farbtheme',
        set_local_videos: 'Lokale Videos', set_default_player: 'Standard-Videoplayer', set_manage_folders: 'Lokale Ordner verwalten',
        set_tmdb: 'TMDB API (Serien-Poster)', set_save: 'Speichern',
        set_profiles_backup: 'Profile & Datensicherung', set_user_profiles: 'Benutzerprofile',
        set_new_profile: 'Neues Profil erstellen', set_backup: 'Save-File / Backup (Geräte-Synchronisation)',
        set_export_backup: 'Backup exportieren (.json)', set_import_backup: 'Backup importieren',
        set_cache: 'Cache & Speicher', set_clear_cache: 'Cache leeren',
        set_clear_cache_desc: 'Löscht temporäre Dateien und Thumbnails',
        set_updates: 'Updates', set_check_updates: 'Nach Updates suchen', set_about: 'Über StreamHub',
        about_desc: 'Freie Open-Source-Mediathek-App (MIT-Lizenz) — ohne Werbung, Tracker oder externe CDNs.',
        about_app: 'Über die App', about_privacy: 'Datenschutz', about_shortcuts: 'Tastaturkürzel', about_source: 'Quellcode (GitHub)',
        wl_clear: 'Merkliste leeren', wl_empty_h: 'Deine Merkliste ist leer', wl_empty_p: 'Drücke das Herz auf einer Karte, um Videos zu speichern',
        abos_title: 'Abonnements', abos_btn: 'Abonnieren', abos_empty_h: 'Keine Abonnements', abos_empty_p: 'Abonniere Suchbegriffe und werde benachrichtigt, wenn neue Inhalte verfügbar sind',
        dl_clear_done: 'Abgeschlossene löschen', dl_open_dir: 'Ordner öffnen', dl_active: 'Aktiv', dl_done: 'Abgeschlossen',
        dl_empty_act_h: 'Keine aktiven Downloads', dl_empty_act_p: 'Starte einen Download über den Detail-Dialog eines Videos',
        dl_empty_done_h: 'Keine abgeschlossenen Downloads', dl_empty_done_p: 'Fertige Downloads erscheinen hier',
        hist_select: 'Auswählen', hist_clear: 'Verlauf löschen', hist_select_all: 'Alle auswählen', hist_del_sel: 'Ausgewählte löschen', hist_selected_cnt: 'ausgewählt', hist_search_ph: 'Verlauf durchsuchen...',
        btn_cancel: 'Abbrechen', btn_back: 'Zurück', btn_create: 'Erstellen',
        live_grid: 'Kacheln', live_list: 'Senderliste',
        loc_add: 'Ordner hinzufügen', loc_rescan: 'Neu scannen', loc_empty_h: 'Keine lokalen Ordner', loc_empty_p: 'Füge einen Ordner hinzu, um lokale Videos anzuzeigen',
        lat_clear: 'Liste leeren', lat_empty_h: 'Keine Videos für später gespeichert',
        pl_new: 'Neue Playlist', pl_empty_h: 'Keine Playlists', pl_det_empty_h: 'Keine Videos in dieser Playlist',
        sort_rel: 'Relevanz', sort_date: 'Datum', sort_dur: 'Dauer',
        pl_to_series: 'Zur Serie', pl_speed: 'Tempo:', pl_quality: 'Qualität:', pl_subs: 'Untertitel:',
        pl_fs: 'Vollbild', pl_dl: 'Download', pl_share: 'Teilen', pl_similar: 'Ähnliche Videos',
        prof_title: 'Benutzerprofile', prof_sub: 'Wähle ein Profil oder erstelle ein neues für getrennte Favoriten, Verlauf & Playlists:', prof_new: 'Neues Profil erstellen', prof_backup: 'Datensicherung',
        prof_export: 'Exportieren', prof_last_backup: 'Letztes Backup', prof_import: 'Importieren',
        prof_edit: 'Profil bearbeiten', prof_name: 'Profilname', prof_avatar: 'Avatar auswählen',
        new_pl_title: 'Neue Playlist erstellen', new_pl_name: 'Name der Playlist', new_pl_ph: 'z.B. Lieblingskrimis, Dokus...',
        menu_title: 'Menü', menu_profile_sub: 'Profil wechseln • Datensicherung',
        prof_active: 'Aktiv', prof_active_long: 'Aktives Profil', prof_kids: 'Kinder', prof_tap_switch: 'Tippen zum Wechseln',
        sc_title: 'Tastaturkürzel', sc_playback: 'Wiedergabe', sc_nav: 'Navigation',
        opt_all_channels: 'Alle Sender', opt_all_genres: 'Alle Genres', opt_all_lengths: 'Alle Längen',
        opt_newest: 'Neueste zuerst', opt_by_len: 'Nach Länge', opt_alpha: 'Alphabetisch', opt_episodes: 'Nach Episoden',
        opt_player_int: 'Integrierter Player', opt_player_ext: 'Externer Player (VLC, etc.)',
        epg_remaining: 'Noch', epg_next: 'Danach', epg_none: 'Kein EPG verfügbar', epg_tomorrow: 'Morgen', epg_loading: 'Programmdaten werden geladen…',
        unit_hrs: 'Std.', unit_min: 'Min.', unit_day: 'Tag', unit_days: 'Tage',
        date_today: 'Heute', date_yesterday: 'Gestern', date_days_ago: 'Vor {n} Tagen',
        ep_single: 'Folge', ep_plural: 'Folgen', series_lbl: 'Serie',
        stats_empty: 'Noch keine Daten vorhanden', dl_done_lbl: 'Abgeschlossen', dl_err_lbl: 'Fehler', dl_load_lbl: 'Lädt…',
        dur_5: 'Über 5 Min', dur_15: 'Über 15 Min', dur_30: 'Über 30 Min', dur_60: 'Über 1 Stunde', dur_90: 'Über 1,5 Stunden',
        gen_doc: 'Dokumentation', gen_mov: 'Spielfilm', gen_ser: 'Serie', gen_cri: 'Krimi', gen_news: 'Nachrichten',
        gen_ent: 'Unterhaltung', gen_kids: 'Kinder', gen_cult: 'Kultur', gen_mus: 'Musik',
        thm_dark: 'Standard Dunkel', thm_amoled: 'Amoled Schwarz', thm_cyber: 'Neon Cyberpunk', thm_emerald: 'Smaragdgrün (Emerald)',
        thm_sunset: 'Sonnenuntergang (Sunset)', thm_ocean: 'Ozeanblau', thm_purple: 'Mitternachtslila', thm_light: 'Hell', thm_sys: 'System / Dynamisch (Android)',
        rate_lbl: 'Bewerten', more_show: 'Mehr anzeigen', more_less: 'Weniger anzeigen',
        wl_saved: 'Gemerkt', lat_saved: 'Gespeichert', sub_active: 'Abonniert',
        qual_normal: 'Normal', qual_low: 'Niedrig', zoom_fill: 'Ausfüllen',
        set_tmdb_desc: 'Kostenlosen Key auf themoviedb.org/settings/api holen — aktiviert Serien-Poster. Ohne Key laufen alle anderen Features trotzdem normal.',
        set_tmdb_ph: 'Key von themoviedb.org...',
        set_profiles_desc: 'Verwalte getrennte Profile für Familie, Kinder oder verschiedene Interessen (Merkliste, Verlauf und Playlists sind pro Profil getrennt).',
        set_backup_desc: 'Sichere deine Favoriten, Watchlists und Einstellungen in einer JSON-Datei oder übertrage sie auf dein Smartphone/Tablet ohne Online-Konto.',
        set_version_installed: 'Version {v} ist installiert.',
        set_auto_update: 'Automatisch nach Updates suchen (GitHub)',
        set_auto_update_desc: 'Standardmäßig deaktiviert. Wenn aktiviert, fragt StreamHub beim Start api.github.com ab. Hinweis: APK-Updates direkt von GitHub umgehen die Prüfungen und Updates von F-Droid.',
        set_update_fdroid_note: 'Hinweis: Ein Update von GitHub umgeht F-Droids Prüfungen. F-Droid-Nutzer sollten Updates über F-Droid installieren.',
        prof_tap_activate: 'Tippen zum Aktivieren',
        prof_edit_title: 'Profil bearbeiten',
        prof_create_title: 'Neues Profil erstellen',
        prof_name_lbl: 'Profilname',
        prof_name_ph: 'z.B. Familie, Kinder, Dokus...',
        prof_avatar_lbl: 'Avatar auswählen',
        prof_kids_lbl: 'Kinder-Profil (Fokus auf altersgerechte Inhalte)',
        pl_created: 'Playlist „{title}“ erstellt',
        pl_det_empty_p: 'Halte ein Video auf der Startseite gedrückt, um es zu dieser Playlist hinzuzufügen.',
        pl_empty_p: 'Du hast noch keine eigenen Playlists erstellt. Klicke auf „Neue Playlist“ oder halte ein Video gedrückt.',
        lat_empty_p: 'Klicke auf das Uhr-Icon bei einem Video oder halte es gedrückt, um es für später zu speichern.',
        loc_sort_name: 'Nach Name', loc_sort_size: 'Nach Größe', loc_sort_date: 'Nach Datum',
        settings_language: 'Sprache / Language', settings_language_desc: 'Oberflächensprache von StreamHub',
        nav_explore: 'YouTube / Browser',
        exp_title: 'YouTube / NewPipe / Browser',
        exp_tab_yt: 'YouTube', exp_tab_np: 'NewPipe / Piped', exp_tab_browser: 'Browser',
        exp_yt_ph: 'YouTube suchen oder Video-Link einfügen…',
        exp_search_btn: 'Suchen', exp_history: 'Verlauf', exp_ext_btn: 'NewPipe / Extern',
        exp_playlists: 'Playlists', exp_videos: 'Videos', exp_pl_back: 'Zurück zu Ergebnissen',
        exp_yt_empty_h: 'YouTube durchsuchen',
        exp_yt_empty_p: 'Gib einen Suchbegriff oder einen YouTube-Link ein — Videos & Playlists werden übersichtlich angezeigt',
        exp_np_ph: 'NewPipe / Piped Suche oder YouTube-URL…',
        exp_np_open: 'In NewPipe',
        exp_np_banner: 'Werbefreies Streaming über Piped/Invidious oder direktes Öffnen in der NewPipe-App.',
        exp_br_ph: 'URL oder Suchbegriff eingeben…',
        exp_br_go: 'Los', exp_br_hist: 'Verlauf', exp_br_hist_title: 'Browser-Verlauf',
        exp_hist_empty: 'Noch kein Browser-Verlauf vorhanden', exp_hist_clear: 'Browser-Verlauf löschen',
        src_all: 'Alle', src_mediathek: 'Mediathek', src_youtube: 'YouTube', src_playlists: 'Playlists',
        src_open_yt: 'Auf YouTube-Seite öffnen',
        batch_select: 'Auswählen', batch_all: 'Alle', batch_download: 'Herunterladen',
        search_no_mediathek: 'Keine Treffer für',
        search_no_mediathek_sub: 'Versuche einen anderen Suchbegriff oder prüfe die Rechtschreibung.',
        search_loading: 'Suche…',
        search_did_you_mean: 'Meintest du',
        dl_interrupted: 'Durch Neustart unterbrochen – erneut starten',
        dl_resuming_count: '⏬ {n} Download(s) werden fortgesetzt…',
        ctx_wl_add: 'Zur Merkliste hinzufügen', ctx_wl_remove: 'Von Merkliste entfernen',
        ctx_wlater_add: 'Später ansehen', ctx_wlater_remove: 'Aus Später ansehen entfernen',
        yt_back_results: 'Zurück zu Ergebnissen',
        yt_empty_title: 'YouTube durchsuchen',
        yt_empty_sub: 'Gib einen Suchbegriff oder einen YouTube-Link ein — Videos & Playlists werden übersichtlich angezeigt',
        yt_playlists_lbl: 'Playlists', yt_videos_lbl: 'Videos',
        yt_zoom_reset: 'Zoom zurücksetzen', yt_zoom_title: 'Video-Zoom', yt_exit_fs: 'Vollbild verlassen',
        player_miniplayer: 'Miniplayer', player_trailer: 'Trailer', player_close_trailer: 'Trailer schließen',
        player_pip: 'PiP', abos_ph: 'Suchbegriff abonnieren, z.B. „Tatort“, „Weltspiegel“...',
        yt_action_save: 'Merkliste', yt_action_later: 'Später', yt_action_dl: 'Download', yt_action_ext: 'Extern',
        err_load_title: 'Fehler beim Laden', err_offline_msg: 'Verbindung zur Mediathek fehlgeschlagen',
        err_retry_btn: 'Erneut versuchen', err_retry_in: 'Automatischer Versuch in {s}s…',
        rec_error_title: 'Empfehlungen konnten nicht geladen werden',
        rec_error_sub: 'Prüfe deine Internetverbindung oder suche direkt oben nach einem Titel.',
        dl_queued: 'Warteschlange', dl_open_lbl: 'Öffnen', dl_cancel_lbl: 'Abbrechen',
        dl_retry_lbl: 'Erneut versuchen', dl_remove_lbl: 'Entfernen',
        dl_done_toast: 'Download abgeschlossen: „{title}“',
        dl_open_folder_unsupported: 'Ordner-Öffnen ist nur auf Android oder in der Desktop-App verfügbar.',
        yt_show_all: 'Alle {n} anzeigen', yt_show_less: 'Weniger anzeigen',
        dl_preparing_msg: 'Bereite Download für „{title}“ vor…',
        dl_started_msg: 'Download gestartet: „{title}“',
        dl_no_mp4_msg: 'Direkter MP4-Stream gerade nicht verfügbar — öffne das Video extern (z. B. in NewPipe).',
        dl_open_ext: 'Extern öffnen'
    },
    en: {
        nav_home: 'Home', nav_start: 'Home', nav_history: 'History',
        nav_watchlist: 'Watchlist', nav_watchlater: 'Watch Later', nav_watchlater_short: 'Later',
        nav_playlists: 'My Playlists', nav_playlists_short: 'Playlists',
        nav_live: 'Live TV', nav_local: 'Local Videos', nav_stats: 'Statistics',
        nav_downloads: 'Downloads', nav_settings: 'Settings', nav_wrapped: 'StreamHub Wrapped',
        cat_dokus: 'Docs', cat_krimi: 'Crime', cat_filme: 'Movies', cat_news: 'News', cat_sport: 'Sports', cat_kinder: 'Kids',
        search_placeholder: 'Search show, topic or channel...',
        recent_title: 'Recently Watched', show_all: 'Show all', highlights_title: 'Current Highlights',
        recommended_title: 'Recommended for you', recommended_kids: 'Recommended for you (Kids Mode)',
        results_label: 'results',
        tab_recommendations: 'For You', tab_live: 'Live',
        loading_content: 'Loading content...', empty_title: 'No results found', empty_sub: 'Try different search terms or filters',
        wrapped_banner_tag: 'NEW · 2026',
        wrapped_banner_title: 'Your StreamHub Wrapped',
        wrapped_banner_desc: 'Discover your top channels, topics, watch time & streamer persona as a story!',
        wrapped_banner_cta: 'Watch now',
        stat_watchtime: 'Watch Time', stat_videos: 'Videos Watched', stat_streak: 'Day Streak',
        stat_fav_channel: 'Favorite Channel', stat_top_channels: 'Top Channels', stat_top_topics: 'Top Topics',
        player_watchlist: 'Watchlist', player_later: 'Later', player_subscribe: 'Subscribe', player_zoom: 'Zoom',
        load_more: 'Load more',
        filter_title: 'Filters', filter_channel: 'Channel', filter_genre: 'Genre', filter_duration: 'Duration', filter_sort: 'Sort by',
        filter_hide_ad: 'Hide Audio Description (AD)', filter_real_thumbs: 'Load real thumbnails (slower)',
        filter_apply: 'Apply filters', filter_reset: 'Reset',
        footer_tagline: 'Your central platform for German and international public broadcasting content.',
        footer_links: 'Links', footer_about: 'About us', footer_faq: 'FAQ',
        footer_legal: 'Legal', footer_imprint: 'Imprint', footer_privacy: 'Privacy Policy', footer_terms: 'Terms of Use',
        footer_notice: 'Notice', footer_disclaimer: 'All content comes from public broadcasters. This app is an unofficial third-party client.',
        footer_copyright: 'Free open-source project (MIT License). All media content and trademarks belong to their respective broadcasters.',
        set_appearance: 'Appearance', set_real_thumbs: 'Load real thumbnails (slower, but more accurate)',
        set_real_thumbs_desc: 'Loads real thumbnails from broadcasters instead of generated previews',
        set_autoplay: 'Autoplay videos', set_theme: 'Color Theme',
        set_local_videos: 'Local Videos', set_default_player: 'Default Video Player', set_manage_folders: 'Manage Local Folders',
        set_tmdb: 'TMDB API (Series Posters)', set_save: 'Save',
        set_profiles_backup: 'Profiles & Backup', set_user_profiles: 'User Profiles',
        set_new_profile: 'Create New Profile', set_backup: 'Save File / Backup (Device Sync)',
        set_export_backup: 'Export Backup (.json)', set_import_backup: 'Import Backup',
        set_cache: 'Cache & Storage', set_clear_cache: 'Clear Cache',
        set_clear_cache_desc: 'Deletes temporary files and thumbnails',
        set_updates: 'Updates', set_check_updates: 'Check for Updates', set_about: 'About StreamHub',
        about_desc: 'Free open-source media library app (MIT License) — no ads, trackers, or external CDNs.',
        about_app: 'About the App', about_privacy: 'Privacy', about_shortcuts: 'Keyboard Shortcuts', about_source: 'Source Code (GitHub)',
        wl_clear: 'Clear Watchlist', wl_empty_h: 'Your watchlist is empty', wl_empty_p: 'Tap the heart on any card to save videos',
        abos_title: 'Subscriptions', abos_btn: 'Subscribe', abos_empty_h: 'No Subscriptions', abos_empty_p: 'Subscribe to search terms to get notified when new content arrives',
        dl_clear_done: 'Clear Completed', dl_open_dir: 'Open Folder', dl_active: 'Active', dl_done: 'Completed',
        dl_empty_act_h: 'No Active Downloads', dl_empty_act_p: 'Start a download from a video’s detail view',
        dl_empty_done_h: 'No Completed Downloads', dl_empty_done_p: 'Finished downloads appear here',
        hist_select: 'Select', hist_clear: 'Clear History', hist_select_all: 'Select All', hist_del_sel: 'Delete Selected', hist_selected_cnt: 'selected', hist_search_ph: 'Search history...',
        btn_cancel: 'Cancel', btn_back: 'Back', btn_create: 'Create',
        live_grid: 'Grid', live_list: 'Channel List',
        loc_add: 'Add Folder', loc_rescan: 'Rescan', loc_empty_h: 'No Local Folders', loc_empty_p: 'Add a folder to display local videos',
        lat_clear: 'Clear List', lat_empty_h: 'No videos saved for later',
        pl_new: 'New Playlist', pl_empty_h: 'No Playlists', pl_det_empty_h: 'No videos in this playlist',
        sort_rel: 'Relevance', sort_date: 'Date', sort_dur: 'Duration',
        pl_to_series: 'Go to Series', pl_speed: 'Speed:', pl_quality: 'Quality:', pl_subs: 'Subtitles:',
        pl_fs: 'Fullscreen', pl_dl: 'Download', pl_share: 'Share', pl_similar: 'Similar Videos',
        prof_title: 'User Profiles', prof_sub: 'Choose a profile or create a new one for separate favorites, history & playlists:', prof_new: 'Create New Profile', prof_backup: 'Data Backup',
        prof_export: 'Export', prof_last_backup: 'Last Backup', prof_import: 'Import',
        prof_edit: 'Edit Profile', prof_name: 'Profile Name', prof_avatar: 'Choose Avatar',
        new_pl_title: 'Create New Playlist', new_pl_name: 'Playlist Name', new_pl_ph: 'e.g. Favorites, Documentaries...',
        menu_title: 'Menu', menu_profile_sub: 'Switch profile • Backup',
        prof_active: 'Active', prof_active_long: 'Active Profile', prof_kids: 'Kids', prof_tap_switch: 'Tap to switch',
        sc_title: 'Keyboard Shortcuts', sc_playback: 'Playback', sc_nav: 'Navigation',
        opt_all_channels: 'All Channels', opt_all_genres: 'All Genres', opt_all_lengths: 'All Lengths',
        opt_newest: 'Newest first', opt_by_len: 'By Length', opt_alpha: 'Alphabetical', opt_episodes: 'By Episodes',
        opt_player_int: 'Built-in Player', opt_player_ext: 'External Player (VLC, etc.)',
        epg_remaining: 'Left', epg_next: 'Next', epg_none: 'No EPG available', epg_tomorrow: 'Tomorrow', epg_loading: 'Loading TV guide…',
        unit_hrs: 'hrs', unit_min: 'min', unit_day: 'day', unit_days: 'days',
        date_today: 'Today', date_yesterday: 'Yesterday', date_days_ago: '{n} days ago',
        ep_single: 'Episode', ep_plural: 'Episodes', series_lbl: 'Series',
        stats_empty: 'No data available yet', dl_done_lbl: 'Completed', dl_err_lbl: 'Error', dl_load_lbl: 'Loading…',
        dur_5: 'Over 5 min', dur_15: 'Over 15 min', dur_30: 'Over 30 min', dur_60: 'Over 1 hour', dur_90: 'Over 1.5 hours',
        gen_doc: 'Documentary', gen_mov: 'Feature Film', gen_ser: 'Series', gen_cri: 'Crime', gen_news: 'News',
        gen_ent: 'Entertainment', gen_kids: 'Kids', gen_cult: 'Culture', gen_mus: 'Music',
        thm_dark: 'Default Dark', thm_amoled: 'AMOLED Black', thm_cyber: 'Neon Cyberpunk', thm_emerald: 'Emerald Green',
        thm_sunset: 'Sunset', thm_ocean: 'Ocean Blue', thm_purple: 'Midnight Purple', thm_light: 'Light', thm_sys: 'System / Dynamic (Android)',
        rate_lbl: 'Rate', more_show: 'Show more', more_less: 'Show less',
        wl_saved: 'Saved', lat_saved: 'Saved', sub_active: 'Subscribed',
        qual_normal: 'Standard', qual_low: 'Low', zoom_fill: 'Fill',
        set_tmdb_desc: 'Get a free key at themoviedb.org/settings/api to enable series posters. Without a key, all other features still work normally.',
        set_tmdb_ph: 'Key from themoviedb.org...',
        set_profiles_desc: 'Manage separate profiles for family, kids or different interests (watchlist, history and playlists are stored per profile).',
        set_backup_desc: 'Back up your favorites, watchlists and settings to a JSON file or transfer them to your phone/tablet without an online account.',
        set_version_installed: 'Version {v} is installed.',
        set_auto_update: 'Automatically check for updates (GitHub)',
        set_auto_update_desc: 'Disabled by default. When enabled, StreamHub queries api.github.com at startup. Note: downloading an APK directly from GitHub bypasses F-Droid\'s checks and updates.',
        set_update_fdroid_note: 'Note: updating from GitHub bypasses F-Droid\'s checks. F-Droid users should update via F-Droid.',
        prof_tap_activate: 'Tap to activate',
        prof_edit_title: 'Edit profile',
        prof_create_title: 'Create new profile',
        prof_name_lbl: 'Profile name',
        prof_name_ph: 'e.g. Family, Kids, Docs...',
        prof_avatar_lbl: 'Choose avatar',
        prof_kids_lbl: 'Kids profile (focus on age-appropriate content)',
        pl_created: 'Playlist “{title}” created',
        pl_det_empty_p: 'Press and hold a video on the home page to add it to this playlist.',
        pl_empty_p: 'You have not created any playlists yet. Click “New Playlist” or press and hold a video.',
        lat_empty_p: 'Click the clock icon on a video or press and hold it to save it for later.',
        loc_sort_name: 'By Name', loc_sort_size: 'By Size', loc_sort_date: 'By Date',
        settings_language: 'Language', settings_language_desc: 'Interface language of StreamHub',
        nav_explore: 'YouTube / Browser',
        exp_title: 'YouTube / NewPipe / Browser',
        exp_tab_yt: 'YouTube', exp_tab_np: 'NewPipe / Piped', exp_tab_browser: 'Browser',
        exp_yt_ph: 'Search YouTube or paste video link…',
        exp_search_btn: 'Search', exp_history: 'History', exp_ext_btn: 'NewPipe / External',
        exp_playlists: 'Playlists', exp_videos: 'Videos', exp_pl_back: 'Back to results',
        exp_yt_empty_h: 'Search YouTube',
        exp_yt_empty_p: 'Enter a search term or YouTube link — videos & playlists are shown clearly',
        exp_np_ph: 'NewPipe / Piped search or YouTube URL…',
        exp_np_open: 'Open in NewPipe',
        exp_np_banner: 'Ad-free streaming via Piped/Invidious or open directly in the NewPipe app.',
        exp_br_ph: 'Enter URL or search term…',
        exp_br_go: 'Go', exp_br_hist: 'History', exp_br_hist_title: 'Browser history',
        exp_hist_empty: 'No browser history yet', exp_hist_clear: 'Clear browser history',
        src_all: 'All', src_mediathek: 'Media Library', src_youtube: 'YouTube', src_playlists: 'Playlists',
        src_open_yt: 'Open on YouTube page',
        batch_select: 'Select', batch_all: 'All', batch_download: 'Download',
        search_no_mediathek: 'No results for',
        search_no_mediathek_sub: 'Try another search term or check your spelling.',
        search_loading: 'Searching…',
        search_did_you_mean: 'Did you mean',
        dl_interrupted: 'Interrupted by restart – retry to resume',
        dl_resuming_count: '⏬ Resuming {n} download(s)…',
        ctx_wl_add: 'Add to Watchlist', ctx_wl_remove: 'Remove from Watchlist',
        ctx_wlater_add: 'Watch Later', ctx_wlater_remove: 'Remove from Watch Later',
        yt_back_results: 'Back to results',
        yt_empty_title: 'Search YouTube',
        yt_empty_sub: 'Enter a search term or YouTube link — videos & playlists are shown cleanly',
        yt_playlists_lbl: 'Playlists', yt_videos_lbl: 'Videos',
        yt_zoom_reset: 'Reset zoom', yt_zoom_title: 'Video zoom', yt_exit_fs: 'Exit fullscreen',
        player_miniplayer: 'Miniplayer', player_trailer: 'Trailer', player_close_trailer: 'Close trailer',
        player_pip: 'PiP', abos_ph: 'Subscribe to search term, e.g. "Tatort", "Documentary"...',
        yt_action_save: 'Watchlist', yt_action_later: 'Later', yt_action_dl: 'Download', yt_action_ext: 'External',
        err_load_title: 'Failed to load', err_offline_msg: 'Could not connect to the media library',
        err_retry_btn: 'Try again', err_retry_in: 'Retrying automatically in {s}s…',
        rec_error_title: 'Could not load recommendations',
        rec_error_sub: 'Check your internet connection or search for a title above.',
        dl_queued: 'Queued', dl_open_lbl: 'Open', dl_cancel_lbl: 'Cancel',
        dl_retry_lbl: 'Retry', dl_remove_lbl: 'Remove',
        dl_done_toast: 'Download complete: “{title}”',
        dl_open_folder_unsupported: 'Opening the folder is only available on Android or Desktop.',
        yt_show_all: 'Show all {n}', yt_show_less: 'Show less',
        dl_preparing_msg: 'Preparing download for “{title}”…',
        dl_started_msg: 'Download started: “{title}”',
        dl_no_mp4_msg: 'Direct MP4 stream is currently unavailable — open the video externally (e.g. in NewPipe).',
        dl_open_ext: 'Open externally'
    },
    fr: {
        nav_home: 'Accueil', nav_start: 'Accueil', nav_history: 'Historique',
        nav_watchlist: 'Ma liste', nav_watchlater: 'À regarder plus tard', nav_watchlater_short: 'Plus tard',
        nav_playlists: 'Mes playlists', nav_playlists_short: 'Playlists',
        nav_live: 'TV en direct', nav_local: 'Vidéos locales', nav_stats: 'Statistiques',
        nav_downloads: 'Téléchargements', nav_settings: 'Paramètres', nav_wrapped: 'StreamHub Wrapped',
        cat_dokus: 'Docus', cat_krimi: 'Policier', cat_filme: 'Films', cat_news: 'Info', cat_sport: 'Sport', cat_kinder: 'Enfants',
        search_placeholder: 'Rechercher une émission, un thème ou une chaîne...',
        recent_title: 'Vus récemment', show_all: 'Tout afficher', highlights_title: 'À la une',
        recommended_title: 'Recommandé pour vous', recommended_kids: 'Recommandé pour vous (Mode Enfants)',
        results_label: 'résultats',
        tab_recommendations: 'Suggestions', tab_live: 'Direct',
        loading_content: 'Chargement...', empty_title: 'Aucun résultat', empty_sub: 'Essayez d’autres mots-clés ou filtres',
        wrapped_banner_tag: 'NOUVEAU · 2026',
        wrapped_banner_title: 'Votre StreamHub Wrapped',
        wrapped_banner_desc: 'Découvrez vos chaînes, thèmes, temps de visionnage et profil en story !',
        wrapped_banner_cta: 'Découvrir',
        stat_watchtime: 'Temps de visionnage', stat_videos: 'Vidéos vues', stat_streak: 'Série de jours',
        stat_fav_channel: 'Chaîne favorite', stat_top_channels: 'Top Chaînes', stat_top_topics: 'Thèmes populaires',
        player_watchlist: 'Ma liste', player_later: 'Plus tard', player_subscribe: 'S’abonner', player_zoom: 'Zoom',
        load_more: 'Charger plus',
        filter_title: 'Filtres', filter_channel: 'Chaîne', filter_genre: 'Genre', filter_duration: 'Durée', filter_sort: 'Trier par',
        filter_hide_ad: 'Masquer l’audiodescription', filter_real_thumbs: 'Charger les vraies miniatures (plus lent)',
        filter_apply: 'Appliquer', filter_reset: 'Réinitialiser',
        footer_tagline: 'Votre plateforme centrale pour les chaînes publiques allemandes et internationales.',
        footer_links: 'Liens', footer_about: 'À propos', footer_faq: 'FAQ',
        footer_legal: 'Mentions légales', footer_imprint: 'Mentions', footer_privacy: 'Confidentialité', footer_terms: 'Conditions d’utilisation',
        footer_notice: 'Remarque', footer_disclaimer: 'Tous les contenus proviennent des diffuseurs publics. Application tierce non officielle.',
        footer_copyright: 'Projet open-source libre (Licence MIT). Tous les contenus appartiennent à leurs diffuseurs respectifs.',
        set_appearance: 'Apparence', set_real_thumbs: 'Charger les vraies miniatures (plus lent, plus précis)',
        set_real_thumbs_desc: 'Charge les vraies miniatures des chaînes au lieu d’aperçus générés',
        set_autoplay: 'Lecture automatique des vidéos', set_theme: 'Thème de couleur',
        set_local_videos: 'Vidéos locales', set_default_player: 'Lecteur vidéo par défaut', set_manage_folders: 'Gérer les dossiers locaux',
        set_tmdb: 'API TMDB (Affiches de séries)', set_save: 'Enregistrer',
        set_profiles_backup: 'Profils & Sauvegarde', set_user_profiles: 'Profils utilisateurs',
        set_new_profile: 'Créer un nouveau profil', set_backup: 'Sauvegarde / Backup (Sync appareils)',
        set_export_backup: 'Exporter la sauvegarde (.json)', set_import_backup: 'Importer une sauvegarde',
        set_cache: 'Cache & Stockage', set_clear_cache: 'Vider le cache',
        set_clear_cache_desc: 'Supprime les fichiers temporaires et les miniatures',
        set_updates: 'Mises à jour', set_check_updates: 'Rechercher des mises à jour', set_about: 'À propos de StreamHub',
        about_desc: 'Application libre open-source (Licence MIT) — sans publicité ni traceurs.',
        about_app: 'À propos', about_privacy: 'Confidentialité', about_shortcuts: 'Raccourcis clavier', about_source: 'Code source (GitHub)',
        wl_clear: 'Vider la liste', wl_empty_h: 'Votre liste est vide', wl_empty_p: 'Appuyez sur le cœur d’une carte pour enregistrer des vidéos',
        abos_title: 'Abonnements', abos_btn: 'S’abonner', abos_empty_h: 'Aucun abonnement', abos_empty_p: 'Abonnez-vous à des thèmes pour recevoir des alertes',
        dl_clear_done: 'Effacer terminés', dl_open_dir: 'Ouvrir le dossier', dl_active: 'Actifs', dl_done: 'Terminés',
        dl_empty_act_h: 'Aucun téléchargement actif', dl_empty_act_p: 'Lancez un téléchargement depuis la fiche d’une vidéo',
        dl_empty_done_h: 'Aucun téléchargement terminé', dl_empty_done_p: 'Les téléchargements terminés apparaissent ici',
        hist_select: 'Sélectionner', hist_clear: 'Effacer l’historique', hist_select_all: 'Tout sélectionner', hist_del_sel: 'Supprimer la sélection', hist_selected_cnt: 'sélectionnés', hist_search_ph: 'Rechercher dans l’historique...',
        btn_cancel: 'Annuler', btn_back: 'Retour', btn_create: 'Créer',
        live_grid: 'Grille', live_list: 'Liste des chaînes',
        loc_add: 'Ajouter un dossier', loc_rescan: 'Réanalyser', loc_empty_h: 'Aucun dossier local', loc_empty_p: 'Ajoutez un dossier pour afficher les vidéos locales',
        lat_clear: 'Vider la liste', lat_empty_h: 'Aucune vidéo enregistrée pour plus tard',
        pl_new: 'Nouvelle playlist', pl_empty_h: 'Aucune playlist', pl_det_empty_h: 'Aucune vidéo dans cette playlist',
        sort_rel: 'Pertinence', sort_date: 'Date', sort_dur: 'Durée',
        pl_to_series: 'Voir la série', pl_speed: 'Vitesse :', pl_quality: 'Qualité :', pl_subs: 'Sous-titres :',
        pl_fs: 'Plein écran', pl_dl: 'Télécharger', pl_share: 'Partager', pl_similar: 'Vidéos similaires',
        prof_title: 'Profils utilisateurs', prof_sub: 'Choisissez un profil ou créez-en un nouveau pour séparer favoris, historique et playlists :', prof_new: 'Nouveau profil', prof_backup: 'Sauvegarde',
        prof_export: 'Exporter', prof_last_backup: 'Dernière sauvegarde', prof_import: 'Importer',
        prof_edit: 'Modifier le profil', prof_name: 'Nom du profil', prof_avatar: 'Choisir un avatar',
        new_pl_title: 'Nouvelle playlist', new_pl_name: 'Nom de la playlist', new_pl_ph: 'ex. Favoris, Documentaires...',
        menu_title: 'Menu', menu_profile_sub: 'Changer de profil • Sauvegarde',
        prof_active: 'Actif', prof_active_long: 'Profil actif', prof_kids: 'Enfants', prof_tap_switch: 'Appuyer pour changer',
        sc_title: 'Raccourcis clavier', sc_playback: 'Lecture', sc_nav: 'Navigation',
        opt_all_channels: 'Toutes les chaînes', opt_all_genres: 'Tous les genres', opt_all_lengths: 'Toutes les durées',
        opt_newest: 'Plus récents', opt_by_len: 'Par durée', opt_alpha: 'Alphabétique', opt_episodes: 'Par épisodes',
        opt_player_int: 'Lecteur intégré', opt_player_ext: 'Lecteur externe (VLC, etc.)',
        epg_remaining: 'Reste', epg_next: 'Ensuite', epg_none: 'Aucun guide TV', epg_tomorrow: 'Demain', epg_loading: 'Chargement du guide…',
        unit_hrs: 'h', unit_min: 'min', unit_day: 'jour', unit_days: 'jours',
        date_today: 'Aujourd’hui', date_yesterday: 'Hier', date_days_ago: 'Il y a {n} jours',
        ep_single: 'Épisode', ep_plural: 'Épisodes', series_lbl: 'Série',
        stats_empty: 'Aucune donnée disponible', dl_done_lbl: 'Terminé', dl_err_lbl: 'Erreur', dl_load_lbl: 'Chargement…',
        dur_5: 'Plus de 5 min', dur_15: 'Plus de 15 min', dur_30: 'Plus de 30 min', dur_60: 'Plus d’1 heure', dur_90: 'Plus d’1h30',
        gen_doc: 'Documentaire', gen_mov: 'Film', gen_ser: 'Série', gen_cri: 'Policier', gen_news: 'Actualités',
        gen_ent: 'Divertissement', gen_kids: 'Enfants', gen_cult: 'Culture', gen_mus: 'Musique',
        thm_dark: 'Sombre par défaut', thm_amoled: 'Noir AMOLED', thm_cyber: 'Néon Cyberpunk', thm_emerald: 'Émeraude',
        thm_sunset: 'Coucher de soleil', thm_ocean: 'Bleu Océan', thm_purple: 'Violet Minuit', thm_light: 'Clair', thm_sys: 'Système / Dynamique (Android)',
        rate_lbl: 'Noter', more_show: 'Voir plus', more_less: 'Voir moins',
        wl_saved: 'Enregistré', lat_saved: 'Enregistré', sub_active: 'Abonné',
        qual_normal: 'Standard', qual_low: 'Basse', zoom_fill: 'Remplir',
        set_tmdb_desc: 'Obtenez une clé gratuite sur themoviedb.org/settings/api pour activer les affiches de séries. Sans clé, toutes les autres fonctions restent actives.',
        set_tmdb_ph: 'Clé de themoviedb.org...',
        set_profiles_desc: 'Gérez des profils séparés pour la famille, les enfants ou vos centres d’intérêt (liste, historique et playlists séparés).',
        set_backup_desc: 'Sauvegardez vos favoris, listes et paramètres dans un fichier JSON ou transférez-les sur mobile/tablette sans compte en ligne.',
        set_version_installed: 'La version {v} est installée.',
        set_auto_update: 'Rechercher automatiquement les mises à jour (GitHub)',
        set_auto_update_desc: 'Désactivé par défaut. Si activé, StreamHub interroge api.github.com au démarrage. Remarque : les mises à jour APK depuis GitHub contournent les vérifications de F-Droid.',
        set_update_fdroid_note: 'Remarque : une mise à jour depuis GitHub contourne les vérifications de F-Droid.',
        prof_tap_activate: 'Appuyer pour activer',
        prof_edit_title: 'Modifier le profil',
        prof_create_title: 'Créer un profil',
        prof_name_lbl: 'Nom du profil',
        prof_name_ph: 'ex. Famille, Enfants, Docus...',
        prof_avatar_lbl: 'Choisir un avatar',
        prof_kids_lbl: 'Profil Enfants (contenu adapté à l’âge)',
        pl_created: 'Playlist « {title} » créée',
        pl_det_empty_p: 'Maintenez une vidéo sur l’accueil pour l’ajouter à cette playlist.',
        pl_empty_p: 'Vous n’avez pas encore de playlist. Cliquez sur « Nouvelle playlist » ou maintenez une vidéo.',
        lat_empty_p: 'Cliquez sur l’icône horloge d’une vidéo ou maintenez-la pour la regarder plus tard.',
        loc_sort_name: 'Par nom', loc_sort_size: 'Par taille', loc_sort_date: 'Par date',
        settings_language: 'Langue', settings_language_desc: 'Langue de l’interface StreamHub',
        nav_explore: 'YouTube / Navigateur',
        exp_title: 'YouTube / NewPipe / Navigateur',
        exp_tab_yt: 'YouTube', exp_tab_np: 'NewPipe / Piped', exp_tab_browser: 'Navigateur',
        exp_yt_ph: 'Rechercher sur YouTube ou coller un lien…',
        exp_search_btn: 'Rechercher', exp_history: 'Historique', exp_ext_btn: 'NewPipe / Externe',
        exp_playlists: 'Playlists', exp_videos: 'Vidéos', exp_pl_back: 'Retour aux résultats',
        exp_yt_empty_h: 'Rechercher sur YouTube',
        exp_yt_empty_p: 'Saisissez un terme ou un lien YouTube — vidéos et playlists s’affichent clairement',
        exp_np_ph: 'Recherche NewPipe / Piped ou URL YouTube…',
        exp_np_open: 'Dans NewPipe',
        exp_np_banner: 'Streaming sans pub via Piped/Invidious ou ouverture directe dans l’application NewPipe.',
        exp_br_ph: 'Entrer une URL ou une recherche…',
        exp_br_go: 'Aller', exp_br_hist: 'Historique', exp_br_hist_title: 'Historique du navigateur',
        exp_hist_empty: 'Aucun historique de navigation', exp_hist_clear: 'Effacer l’historique',
        src_all: 'Tout', src_mediathek: 'Médiathèque', src_youtube: 'YouTube', src_playlists: 'Playlists',
        src_open_yt: 'Ouvrir dans l’onglet YouTube',
        batch_select: 'Sélectionner', batch_all: 'Tout', batch_download: 'Télécharger',
        search_no_mediathek: 'Aucun résultat pour',
        search_no_mediathek_sub: 'Essaie un autre terme ou vérifie l’orthographe.',
        search_loading: 'Recherche…',
        search_did_you_mean: 'Vouliez-vous dire',
        dl_interrupted: 'Interrompu par le redémarrage – relancer',
        dl_resuming_count: '⏬ Reprise de {n} téléchargement(s)…',
        ctx_wl_add: 'Ajouter à ma liste', ctx_wl_remove: 'Retirer de ma liste',
        ctx_wlater_add: 'À regarder plus tard', ctx_wlater_remove: 'Retirer de Plus tard',
        yt_back_results: 'Retour aux résultats',
        yt_empty_title: 'Rechercher sur YouTube',
        yt_empty_sub: 'Saisis un mot-clé ou un lien YouTube — vidéos & playlists affichées clairement',
        yt_playlists_lbl: 'Playlists', yt_videos_lbl: 'Vidéos',
        yt_zoom_reset: 'Réinitialiser le zoom', yt_zoom_title: 'Zoom vidéo', yt_exit_fs: 'Quitter le plein écran',
        player_miniplayer: 'Mini-lecteur', player_trailer: 'Bande-annonce', player_close_trailer: 'Fermer la bande-annonce',
        player_pip: 'PiP', abos_ph: 'S’abonner à un terme, ex. « ARTE », « Documentaire »...',
        yt_action_save: 'Ma liste', yt_action_later: 'Plus tard', yt_action_dl: 'Télécharger', yt_action_ext: 'Externe',
        err_load_title: 'Erreur de chargement', err_offline_msg: 'Connexion à la médiathèque impossible',
        err_retry_btn: 'Réessayer', err_retry_in: 'Nouvel essai automatique dans {s}s…',
        rec_error_title: 'Impossible de charger les recommandations',
        rec_error_sub: 'Vérifiez votre connexion Internet ou recherchez un titre ci-dessus.',
        dl_queued: 'En attente', dl_open_lbl: 'Ouvrir', dl_cancel_lbl: 'Annuler',
        dl_retry_lbl: 'Réessayer', dl_remove_lbl: 'Supprimer',
        dl_done_toast: 'Téléchargement terminé : « {title} »',
        dl_open_folder_unsupported: 'L’ouverture du dossier est disponible uniquement sur Android ou Desktop.',
        yt_show_all: 'Tout afficher ({n})', yt_show_less: 'Afficher moins',
        dl_preparing_msg: 'Préparation du téléchargement de « {title} »…',
        dl_started_msg: 'Téléchargement démarré : « {title} »',
        dl_no_mp4_msg: 'Flux MP4 direct indisponible — ouvrez la vidéo en externe (ex. NewPipe).',
        dl_open_ext: 'Ouvrir en externe'
    },
    es: {
        nav_home: 'Inicio', nav_start: 'Inicio', nav_history: 'Historial',
        nav_watchlist: 'Mi lista', nav_watchlater: 'Ver más tarde', nav_watchlater_short: 'Más tarde',
        nav_playlists: 'Mis listas', nav_playlists_short: 'Listas',
        nav_live: 'TV en vivo', nav_local: 'Vídeos locales', nav_stats: 'Estadísticas',
        nav_downloads: 'Descargas', nav_settings: 'Ajustes', nav_wrapped: 'StreamHub Wrapped',
        cat_dokus: 'Docus', cat_krimi: 'Crimen', cat_filme: 'Películas', cat_news: 'Noticias', cat_sport: 'Deportes', cat_kinder: 'Infantil',
        search_placeholder: 'Buscar programa, tema o canal...',
        recent_title: 'Vistos recientemente', show_all: 'Ver todo', highlights_title: 'Destacados',
        recommended_title: 'Recomendado para ti', recommended_kids: 'Recomendado para ti (Modo Infantil)',
        results_label: 'resultados',
        tab_recommendations: 'Para ti', tab_live: 'En vivo',
        loading_content: 'Cargando contenido...', empty_title: 'Sin resultados', empty_sub: 'Prueba con otros términos o filtros',
        wrapped_banner_tag: 'NUEVO · 2026',
        wrapped_banner_title: 'Tu StreamHub Wrapped',
        wrapped_banner_desc: '¡Descubre tus canales, temas, horas vistas y tu perfil en formato historia!',
        wrapped_banner_cta: 'Ver ahora',
        stat_watchtime: 'Tiempo visto', stat_videos: 'Vídeos vistos', stat_streak: 'Racha diaria',
        stat_fav_channel: 'Canal favorito', stat_top_channels: 'Top Canales', stat_top_topics: 'Temas populares',
        player_watchlist: 'Mi lista', player_later: 'Más tarde', player_subscribe: 'Suscribirse', player_zoom: 'Zoom',
        load_more: 'Cargar más',
        filter_title: 'Filtros', filter_channel: 'Canal', filter_genre: 'Género', filter_duration: 'Duración', filter_sort: 'Ordenar por',
        filter_hide_ad: 'Ocultar audiodescripción (AD)', filter_real_thumbs: 'Cargar miniaturas reales (más lento)',
        filter_apply: 'Aplicar filtros', filter_reset: 'Restablecer',
        footer_tagline: 'Tu plataforma central para contenidos públicos alemanes e internacionales.',
        footer_links: 'Enlaces', footer_about: 'Acerca de', footer_faq: 'FAQ',
        footer_legal: 'Legal', footer_imprint: 'Aviso legal', footer_privacy: 'Privacidad', footer_terms: 'Términos de uso',
        footer_notice: 'Nota', footer_disclaimer: 'Todo el contenido proviene de emisoras públicas. Esta app es un cliente no oficial.',
        footer_copyright: 'Proyecto libre de código abierto (Licencia MIT). Los contenidos pertenecen a sus respectivas emisoras.',
        set_appearance: 'Apariencia', set_real_thumbs: 'Cargar miniaturas reales (más lento, más preciso)',
        set_real_thumbs_desc: 'Carga miniaturas reales de las emisoras en lugar de vistas previas generadas',
        set_autoplay: 'Reproducir vídeos automáticamente', set_theme: 'Tema de color',
        set_local_videos: 'Vídeos locales', set_default_player: 'Reproductor predeterminado', set_manage_folders: 'Gestionar carpetas locales',
        set_tmdb: 'API TMDB (Pósters de series)', set_save: 'Guardar',
        set_profiles_backup: 'Perfiles y Copia de seguridad', set_user_profiles: 'Perfiles de usuario',
        set_new_profile: 'Crear nuevo perfil', set_backup: 'Archivo de guardado / Backup',
        set_export_backup: 'Exportar copia (.json)', set_import_backup: 'Importar copia',
        set_cache: 'Caché y Almacenamiento', set_clear_cache: 'Vaciar caché',
        set_clear_cache_desc: 'Elimina archivos temporales y miniaturas',
        set_updates: 'Actualizaciones', set_check_updates: 'Buscar actualizaciones', set_about: 'Acerca de StreamHub',
        about_desc: 'Aplicación libre de código abierto (Licencia MIT) — sin anuncios ni rastreadores.',
        about_app: 'Acerca de', about_privacy: 'Privacidad', about_shortcuts: 'Atajos de teclado', about_source: 'Código fuente (GitHub)',
        wl_clear: 'Vaciar lista', wl_empty_h: 'Tu lista está vacía', wl_empty_p: 'Pulsa el corazón en una tarjeta para guardar vídeos',
        abos_title: 'Suscripciones', abos_btn: 'Suscribirse', abos_empty_h: 'Sin suscripciones', abos_empty_p: 'Suscríbete a búsquedas para recibir avisos',
        dl_clear_done: 'Borrar completados', dl_open_dir: 'Abrir carpeta', dl_active: 'Activos', dl_done: 'Completados',
        dl_empty_act_h: 'Sin descargas activas', dl_empty_act_p: 'Inicia una descarga desde los detalles de un vídeo',
        dl_empty_done_h: 'Sin descargas completadas', dl_empty_done_p: 'Las descargas terminadas aparecerán aquí',
        hist_select: 'Seleccionar', hist_clear: 'Borrar historial', hist_select_all: 'Seleccionar todo', hist_del_sel: 'Eliminar seleccionados', hist_selected_cnt: 'seleccionados', hist_search_ph: 'Buscar en el historial...',
        btn_cancel: 'Cancelar', btn_back: 'Volver', btn_create: 'Crear',
        live_grid: 'Cuadrícula', live_list: 'Lista de canales',
        loc_add: 'Añadir carpeta', loc_rescan: 'Volver a escanear', loc_empty_h: 'Sin carpetas locales', loc_empty_p: 'Añade una carpeta para ver vídeos locales',
        lat_clear: 'Vaciar lista', lat_empty_h: 'No hay vídeos guardados para más tarde',
        pl_new: 'Nueva lista', pl_empty_h: 'Sin listas', pl_det_empty_h: 'No hay vídeos en esta lista',
        sort_rel: 'Relevancia', sort_date: 'Fecha', sort_dur: 'Duración',
        pl_to_series: 'Ir a la serie', pl_speed: 'Velocidad:', pl_quality: 'Calidad:', pl_subs: 'Subtítulos:',
        pl_fs: 'Pantalla completa', pl_dl: 'Descargar', pl_share: 'Compartir', pl_similar: 'Vídeos similares',
        prof_title: 'Perfiles de usuario', prof_sub: 'Elige un perfil o crea uno nuevo para favoritos, historial y listas independientes:', prof_new: 'Crear nuevo perfil', prof_backup: 'Copia de seguridad',
        prof_export: 'Exportar', prof_last_backup: 'Última copia', prof_import: 'Importar',
        prof_edit: 'Editar perfil', prof_name: 'Nombre del perfil', prof_avatar: 'Elegir avatar',
        new_pl_title: 'Crear nueva lista', new_pl_name: 'Nombre de la lista', new_pl_ph: 'ej. Favoritos, Documentales...',
        menu_title: 'Menú', menu_profile_sub: 'Cambiar perfil • Copia',
        prof_active: 'Activo', prof_active_long: 'Perfil activo', prof_kids: 'Infantil', prof_tap_switch: 'Toca para cambiar',
        sc_title: 'Atajos de teclado', sc_playback: 'Reproducción', sc_nav: 'Navegación',
        opt_all_channels: 'Todos los canales', opt_all_genres: 'Todos los géneros', opt_all_lengths: 'Todas las duraciones',
        opt_newest: 'Más recientes', opt_by_len: 'Por duración', opt_alpha: 'Alfabético', opt_episodes: 'Por episodios',
        opt_player_int: 'Reproductor integrado', opt_player_ext: 'Reproductor externo (VLC, etc.)',
        epg_remaining: 'Quedan', epg_next: 'Siguiente', epg_none: 'Sin guía TV', epg_tomorrow: 'Mañana', epg_loading: 'Cargando guía…',
        unit_hrs: 'h', unit_min: 'min', unit_day: 'día', unit_days: 'días',
        date_today: 'Hoy', date_yesterday: 'Ayer', date_days_ago: 'Hace {n} días',
        ep_single: 'Episodio', ep_plural: 'Episodios', series_lbl: 'Serie',
        stats_empty: 'Aún no hay datos', dl_done_lbl: 'Completado', dl_err_lbl: 'Error', dl_load_lbl: 'Cargando…',
        dur_5: 'Más de 5 min', dur_15: 'Más de 15 min', dur_30: 'Más de 30 min', dur_60: 'Más de 1 hora', dur_90: 'Más de 1,5 horas',
        gen_doc: 'Documental', gen_mov: 'Película', gen_ser: 'Serie', gen_cri: 'Crimen', gen_news: 'Noticias',
        gen_ent: 'Entretenimiento', gen_kids: 'Infantil', gen_cult: 'Cultura', gen_mus: 'Música',
        thm_dark: 'Oscuro estándar', thm_amoled: 'Negro AMOLED', thm_cyber: 'Neón Cyberpunk', thm_emerald: 'Verde Esmeralda',
        thm_sunset: 'Atardecer', thm_ocean: 'Azul Océano', thm_purple: 'Púrpura Medianoche', thm_light: 'Claro', thm_sys: 'Sistema / Dinámico (Android)',
        rate_lbl: 'Valorar', more_show: 'Ver más', more_less: 'Ver menos',
        wl_saved: 'Guardado', lat_saved: 'Guardado', sub_active: 'Suscrito',
        qual_normal: 'Normal', qual_low: 'Baja', zoom_fill: 'Rellenar',
        set_tmdb_desc: 'Obtén una clave gratuita en themoviedb.org/settings/api para activar pósteres de series. Sin clave, el resto funciona normalmente.',
        set_tmdb_ph: 'Clave de themoviedb.org...',
        set_profiles_desc: 'Gestiona perfiles separados para familia, niños o distintos intereses (listas, historial y playlists por perfil).',
        set_backup_desc: 'Guarda tus favoritos, listas y ajustes en un archivo JSON o transfiérelos a tu móvil/tablet sin cuenta online.',
        set_version_installed: 'La versión {v} está instalada.',
        set_auto_update: 'Buscar actualizaciones automáticamente (GitHub)',
        set_auto_update_desc: 'Desactivado por defecto. Si se activa, StreamHub consulta api.github.com al iniciar. Nota: las actualizaciones APK desde GitHub omiten las verificaciones de F-Droid.',
        set_update_fdroid_note: 'Nota: actualizar desde GitHub omite las verificaciones de F-Droid.',
        prof_tap_activate: 'Toca para activar',
        prof_edit_title: 'Editar perfil',
        prof_create_title: 'Crear nuevo perfil',
        prof_name_lbl: 'Nombre del perfil',
        prof_name_ph: 'ej. Familia, Niños, Docus...',
        prof_avatar_lbl: 'Elegir avatar',
        prof_kids_lbl: 'Perfil infantil (contenido apto para niños)',
        pl_created: 'Lista “{title}” creada',
        pl_det_empty_p: 'Mantén pulsado un vídeo en inicio para añadirlo a esta lista.',
        pl_empty_p: 'Aún no tienes listas. Pulsa «Nueva lista» o mantén pulsado un vídeo.',
        lat_empty_p: 'Pulsa el icono del reloj en un vídeo o mantenlo pulsado para verlo más tarde.',
        loc_sort_name: 'Por nombre', loc_sort_size: 'Por tamaño', loc_sort_date: 'Por fecha',
        settings_language: 'Idioma', settings_language_desc: 'Idioma de la interfaz de StreamHub',
        nav_explore: 'YouTube / Navegador',
        exp_title: 'YouTube / NewPipe / Navegador',
        exp_tab_yt: 'YouTube', exp_tab_np: 'NewPipe / Piped', exp_tab_browser: 'Navegador',
        exp_yt_ph: 'Buscar en YouTube o pegar enlace…',
        exp_search_btn: 'Buscar', exp_history: 'Historial', exp_ext_btn: 'NewPipe / Externo',
        exp_playlists: 'Listas', exp_videos: 'Vídeos', exp_pl_back: 'Volver a resultados',
        exp_yt_empty_h: 'Buscar en YouTube',
        exp_yt_empty_p: 'Introduce un término o enlace de YouTube — vídeos y listas se muestran ordenados',
        exp_np_ph: 'Búsqueda NewPipe / Piped o URL de YouTube…',
        exp_np_open: 'En NewPipe',
        exp_np_banner: 'Streaming sin anuncios vía Piped/Invidious o abrir directamente en la app NewPipe.',
        exp_br_ph: 'Introduce URL o búsqueda…',
        exp_br_go: 'Ir', exp_br_hist: 'Historial', exp_br_hist_title: 'Historial del navegador',
        exp_hist_empty: 'Aún no hay historial del navegador', exp_hist_clear: 'Borrar historial',
        src_all: 'Todo', src_mediathek: 'Mediateca', src_youtube: 'YouTube', src_playlists: 'Listas',
        src_open_yt: 'Abrir en la página de YouTube',
        batch_select: 'Seleccionar', batch_all: 'Todo', batch_download: 'Descargar',
        search_no_mediathek: 'Sin resultados para',
        search_no_mediathek_sub: 'Prueba otro término o revisa la ortografía.',
        search_loading: 'Buscando…',
        search_did_you_mean: '¿Quizás quisiste decir',
        dl_interrupted: 'Interrumpido por reinicio – reintentar',
        dl_resuming_count: '⏬ Reanudando {n} descarga(s)…',
        ctx_wl_add: 'Añadir a Mi lista', ctx_wl_remove: 'Quitar de Mi lista',
        ctx_wlater_add: 'Ver más tarde', ctx_wlater_remove: 'Quitar de Más tarde',
        yt_back_results: 'Volver a resultados',
        yt_empty_title: 'Buscar en YouTube',
        yt_empty_sub: 'Introduce una búsqueda o enlace de YouTube — vídeos y listas bien ordenados',
        yt_playlists_lbl: 'Listas', yt_videos_lbl: 'Vídeos',
        yt_zoom_reset: 'Restablecer zoom', yt_zoom_title: 'Zoom de vídeo', yt_exit_fs: 'Salir de pantalla completa',
        player_miniplayer: 'Miniplayer', player_trailer: 'Tráiler', player_close_trailer: 'Cerrar tráiler',
        player_pip: 'PiP', abos_ph: 'Suscribirse a término, p. ej. «Documental»...',
        yt_action_save: 'Mi lista', yt_action_later: 'Más tarde', yt_action_dl: 'Descargar', yt_action_ext: 'Externo',
        err_load_title: 'Error al cargar', err_offline_msg: 'No se pudo conectar con la mediateca',
        err_retry_btn: 'Reintentar', err_retry_in: 'Reintento automático en {s}s…',
        rec_error_title: 'No se pudieron cargar las recomendaciones',
        rec_error_sub: 'Comprueba tu conexión a Internet o busca un título arriba.',
        dl_queued: 'En cola', dl_open_lbl: 'Abrir', dl_cancel_lbl: 'Cancelar',
        dl_retry_lbl: 'Reintentar', dl_remove_lbl: 'Eliminar',
        dl_done_toast: 'Descarga completada: «{title}»',
        dl_open_folder_unsupported: 'Abrir la carpeta solo está disponible en Android o escritorio.',
        yt_show_all: 'Mostrar los {n}', yt_show_less: 'Mostrar menos',
        dl_preparing_msg: 'Preparando descarga de «{title}»…',
        dl_started_msg: 'Descarga iniciada: «{title}»',
        dl_no_mp4_msg: 'Flujo MP4 directo no disponible — abre el vídeo externamente (p. ej. en NewPipe).',
        dl_open_ext: 'Abrir externamente'
    },
    it: {
        nav_home: 'Home', nav_start: 'Home', nav_history: 'Cronologia',
        nav_watchlist: 'La mia lista', nav_watchlater: 'Guarda più tardi', nav_watchlater_short: 'Più tardi',
        nav_playlists: 'Le mie playlist', nav_playlists_short: 'Playlist',
        nav_live: 'TV in diretta', nav_local: 'Video locali', nav_stats: 'Statistiche',
        nav_downloads: 'Download', nav_settings: 'Impostazioni', nav_wrapped: 'StreamHub Wrapped',
        cat_dokus: 'Doc', cat_krimi: 'Crime', cat_filme: 'Film', cat_news: 'Notizie', cat_sport: 'Sport', cat_kinder: 'Bambini',
        search_placeholder: 'Cerca programma, tema o canale...',
        recent_title: 'Visti di recente', show_all: 'Mostra tutto', highlights_title: 'In evidenza',
        recommended_title: 'Consigliati per te', recommended_kids: 'Consigliati per te (Modalità Bambini)',
        results_label: 'risultati',
        tab_recommendations: 'Consigliati', tab_live: 'Diretta',
        loading_content: 'Caricamento...', empty_title: 'Nessun risultato', empty_sub: 'Prova con altri termini o filtri',
        wrapped_banner_tag: 'NUOVO · 2026',
        wrapped_banner_title: 'Il tuo StreamHub Wrapped',
        wrapped_banner_desc: 'Scopri i tuoi canali, temi, ore di visione e la tua personalità in una storia!',
        wrapped_banner_cta: 'Scopri ora',
        stat_watchtime: 'Tempo di visione', stat_videos: 'Video visti', stat_streak: 'Serie di giorni',
        stat_fav_channel: 'Canale preferito', stat_top_channels: 'Top Canali', stat_top_topics: 'Temi popolari',
        player_watchlist: 'La mia lista', player_later: 'Più tardi', player_subscribe: 'Iscriviti', player_zoom: 'Zoom',
        load_more: 'Carica altro',
        filter_title: 'Filtri', filter_channel: 'Canale', filter_genre: 'Genere', filter_duration: 'Durata', filter_sort: 'Ordina per',
        filter_hide_ad: 'Nascondi audiodescrizione (AD)', filter_real_thumbs: 'Carica miniature reali (più lento)',
        filter_apply: 'Applica filtri', filter_reset: 'Ripristina',
        footer_tagline: 'La tua piattaforma centrale per contenuti pubblici tedeschi e internazionali.',
        footer_links: 'Link', footer_about: 'Chi siamo', footer_faq: 'FAQ',
        footer_legal: 'Note legali', footer_imprint: 'Colophon', footer_privacy: 'Privacy', footer_terms: 'Termini d’uso',
        footer_notice: 'Avviso', footer_disclaimer: 'Tutti i contenuti provengono dalle emittenti pubbliche. App di terze parti non ufficiale.',
        footer_copyright: 'Progetto open-source libero (Licenza MIT). Tutti i contenuti appartengono alle rispettive emittenti.',
        set_appearance: 'Aspetto', set_real_thumbs: 'Carica miniature reali (più lento, più preciso)',
        set_real_thumbs_desc: 'Carica le miniature reali dalle emittenti invece delle anteprime generate',
        set_autoplay: 'Riproduzione automatica video', set_theme: 'Tema colori',
        set_local_videos: 'Video locali', set_default_player: 'Lettore video predefinito', set_manage_folders: 'Gestisci cartelle locali',
        set_tmdb: 'API TMDB (Poster serie)', set_save: 'Salva',
        set_profiles_backup: 'Profili & Backup', set_user_profiles: 'Profili utente',
        set_new_profile: 'Crea nuovo profilo', set_backup: 'File di salvataggio / Backup',
        set_export_backup: 'Esporta backup (.json)', set_import_backup: 'Importa backup',
        set_cache: 'Cache & Archiviazione', set_clear_cache: 'Svuota cache',
        set_clear_cache_desc: 'Elimina i file temporanei e le miniature',
        set_updates: 'Aggiornamenti', set_check_updates: 'Verifica aggiornamenti', set_about: 'Informazioni su StreamHub',
        about_desc: 'App open-source gratuita (Licenza MIT) — senza pubblicità o tracker.',
        about_app: 'Informazioni', about_privacy: 'Privacy', about_shortcuts: 'Scorciatoie da tastiera', about_source: 'Codice sorgente (GitHub)',
        wl_clear: 'Svuota lista', wl_empty_h: 'La tua lista è vuota', wl_empty_p: 'Premi il cuore su una scheda per salvare i video',
        abos_title: 'Iscrizioni', abos_btn: 'Iscriviti', abos_empty_h: 'Nessuna iscrizione', abos_empty_p: 'Iscriviti alle ricerche per ricevere notifiche',
        dl_clear_done: 'Elimina completati', dl_open_dir: 'Apri cartella', dl_active: 'Attivi', dl_done: 'Completati',
        dl_empty_act_h: 'Nessun download attivo', dl_empty_act_p: 'Avvia un download dai dettagli di un video',
        dl_empty_done_h: 'Nessun download completato', dl_empty_done_p: 'I download completati appaiono qui',
        hist_select: 'Seleziona', hist_clear: 'Cancella cronologia', hist_select_all: 'Seleziona tutto', hist_del_sel: 'Elimina selezionati', hist_selected_cnt: 'selezionati', hist_search_ph: 'Cerca nella cronologia...',
        btn_cancel: 'Annulla', btn_back: 'Indietro', btn_create: 'Crea',
        live_grid: 'Griglia', live_list: 'Lista canali',
        loc_add: 'Aggiungi cartella', loc_rescan: 'Riscansiona', loc_empty_h: 'Nessuna cartella locale', loc_empty_p: 'Aggiungi una cartella per vedere i video locali',
        lat_clear: 'Svuota lista', lat_empty_h: 'Nessun video salvato per dopo',
        pl_new: 'Nuova playlist', pl_empty_h: 'Nessuna playlist', pl_det_empty_h: 'Nessun video in questa playlist',
        sort_rel: 'Rilevanza', sort_date: 'Data', sort_dur: 'Durata',
        pl_to_series: 'Vai alla serie', pl_speed: 'Velocità:', pl_quality: 'Qualità:', pl_subs: 'Sottotitoli:',
        pl_fs: 'Schermo intero', pl_dl: 'Scarica', pl_share: 'Condividi', pl_similar: 'Video simili',
        prof_title: 'Profili utente', prof_sub: 'Scegli un profilo o creane uno nuovo per preferiti, cronologia e playlist separati:', prof_new: 'Crea nuovo profilo', prof_backup: 'Backup dati',
        prof_export: 'Esporta', prof_last_backup: 'Ultimo backup', prof_import: 'Importa',
        prof_edit: 'Modifica profilo', prof_name: 'Nome profilo', prof_avatar: 'Scegli avatar',
        new_pl_title: 'Crea nuova playlist', new_pl_name: 'Nome playlist', new_pl_ph: 'es. Preferiti, Documentari...',
        menu_title: 'Menu', menu_profile_sub: 'Cambia profilo • Backup',
        prof_active: 'Attivo', prof_active_long: 'Profilo attivo', prof_kids: 'Bambini', prof_tap_switch: 'Tocca per cambiare',
        sc_title: 'Scorciatoie da tastiera', sc_playback: 'Riproduzione', sc_nav: 'Navigazione',
        opt_all_channels: 'Tutti i canali', opt_all_genres: 'Tutti i generi', opt_all_lengths: 'Tutte le durate',
        opt_newest: 'Più recenti', opt_by_len: 'Per durata', opt_alpha: 'Alfabetico', opt_episodes: 'Per episodi',
        opt_player_int: 'Lettore integrato', opt_player_ext: 'Lettore esterno (VLC, etc.)',
        epg_remaining: 'Mancano', epg_next: 'Dopo', epg_none: 'Nessuna guida TV', epg_tomorrow: 'Domani', epg_loading: 'Caricamento guida…',
        unit_hrs: 'h', unit_min: 'min', unit_day: 'giorno', unit_days: 'giorni',
        date_today: 'Oggi', date_yesterday: 'Ieri', date_days_ago: '{n} giorni fa',
        ep_single: 'Episodio', ep_plural: 'Episodi', series_lbl: 'Serie',
        stats_empty: 'Nessun dato disponibile', dl_done_lbl: 'Completato', dl_err_lbl: 'Errore', dl_load_lbl: 'Caricamento…',
        dur_5: 'Oltre 5 min', dur_15: 'Oltre 15 min', dur_30: 'Oltre 30 min', dur_60: 'Oltre 1 ora', dur_90: 'Oltre 1,5 ore',
        gen_doc: 'Documentario', gen_mov: 'Film', gen_ser: 'Serie', gen_cri: 'Giallo/Crime', gen_news: 'Notizie',
        gen_ent: 'Intrattenimento', gen_kids: 'Bambini', gen_cult: 'Cultura', gen_mus: 'Musica',
        thm_dark: 'Scuro predefinito', thm_amoled: 'Nero AMOLED', thm_cyber: 'Neon Cyberpunk', thm_emerald: 'Verde Smeraldo',
        thm_sunset: 'Tramonto', thm_ocean: 'Blu Oceano', thm_purple: 'Viola Mezzanotte', thm_light: 'Chiaro', thm_sys: 'Sistema / Dinamico (Android)',
        rate_lbl: 'Valuta', more_show: 'Mostra altro', more_less: 'Mostra meno',
        wl_saved: 'Salvato', lat_saved: 'Salvato', sub_active: 'Iscritto',
        qual_normal: 'Normale', qual_low: 'Bassa', zoom_fill: 'Riempi',
        set_tmdb_desc: 'Ottieni una chiave gratuita su themoviedb.org/settings/api per abilitare i poster delle serie. Senza chiave, tutto il resto funziona comunque.',
        set_tmdb_ph: 'Chiave da themoviedb.org...',
        set_profiles_desc: 'Gestisci profili separati per famiglia, bambini o interessi diversi (liste, cronologia e playlist separate per profilo).',
        set_backup_desc: 'Salva preferiti, liste e impostazioni in un file JSON o trasferiscili su smartphone/tablet senza account online.',
        set_version_installed: 'Versione {v} installata.',
        set_auto_update: 'Controlla automaticamente gli aggiornamenti (GitHub)',
        set_auto_update_desc: 'Disattivato per impostazione predefinita. Se attivato, StreamHub contatta api.github.com all\'avvio. Nota: gli aggiornamenti APK da GitHub aggirano i controlli di F-Droid.',
        set_update_fdroid_note: 'Nota: aggiornare da GitHub aggira i controlli di F-Droid.',
        prof_tap_activate: 'Tocca per attivare',
        prof_edit_title: 'Modifica profilo',
        prof_create_title: 'Crea nuovo profilo',
        prof_name_lbl: 'Nome profilo',
        prof_name_ph: 'es. Famiglia, Bambini, Doc...',
        prof_avatar_lbl: 'Scegli avatar',
        prof_kids_lbl: 'Profilo Bambini (contenuti adatti all’età)',
        pl_created: 'Playlist “{title}” creata',
        pl_det_empty_p: 'Tieni premuto un video nella home per aggiungerlo a questa playlist.',
        pl_empty_p: 'Non hai ancora creato playlist. Clicca su “Nuova playlist” o tieni premuto un video.',
        lat_empty_p: 'Clicca sull’icona dell’orologio su un video o tienilo premuto per salvarlo per dopo.',
        loc_sort_name: 'Per nome', loc_sort_size: 'Per dimensione', loc_sort_date: 'Per data',
        settings_language: 'Lingua', settings_language_desc: 'Lingua dell’interfaccia StreamHub',
        nav_explore: 'YouTube / Browser',
        exp_title: 'YouTube / NewPipe / Browser',
        exp_tab_yt: 'YouTube', exp_tab_np: 'NewPipe / Piped', exp_tab_browser: 'Browser',
        exp_yt_ph: 'Cerca su YouTube o incolla link…',
        exp_search_btn: 'Cerca', exp_history: 'Cronologia', exp_ext_btn: 'NewPipe / Esterno',
        exp_playlists: 'Playlist', exp_videos: 'Video', exp_pl_back: 'Torna ai risultati',
        exp_yt_empty_h: 'Cerca su YouTube',
        exp_yt_empty_p: 'Inserisci un termine o link YouTube — video e playlist appaiono in modo ordinato',
        exp_np_ph: 'Ricerca NewPipe / Piped o URL YouTube…',
        exp_np_open: 'In NewPipe',
        exp_np_banner: 'Streaming senza pubblicità tramite Piped/Invidious o apertura diretta nell’app NewPipe.',
        exp_br_ph: 'Inserisci URL o ricerca…',
        exp_br_go: 'Vai', exp_br_hist: 'Cronologia', exp_br_hist_title: 'Cronologia browser',
        exp_hist_empty: 'Nessuna cronologia browser presente', exp_hist_clear: 'Cancella cronologia',
        src_all: 'Tutti', src_mediathek: 'Mediateca', src_youtube: 'YouTube', src_playlists: 'Playlist',
        src_open_yt: 'Apri nella pagina YouTube',
        batch_select: 'Seleziona', batch_all: 'Tutti', batch_download: 'Scarica',
        search_no_mediathek: 'Nessun risultato per',
        search_no_mediathek_sub: 'Prova un altro termine o controlla l’ortografia.',
        search_loading: 'Ricerca…',
        search_did_you_mean: 'Forse cercavi',
        dl_interrupted: 'Interrotto dal riavvio – riprova',
        dl_resuming_count: '⏬ Ripresa di {n} download…',
        ctx_wl_add: 'Aggiungi alla lista', ctx_wl_remove: 'Rimuovi dalla lista',
        ctx_wlater_add: 'Guarda più tardi', ctx_wlater_remove: 'Rimuovi da Più tardi',
        yt_back_results: 'Torna ai risultati',
        yt_empty_title: 'Cerca su YouTube',
        yt_empty_sub: 'Inserisci un termine o un link YouTube — video e playlist ordinati',
        yt_playlists_lbl: 'Playlist', yt_videos_lbl: 'Video',
        yt_zoom_reset: 'Reimposta zoom', yt_zoom_title: 'Zoom video', yt_exit_fs: 'Esci da schermo intero',
        player_miniplayer: 'Miniplayer', player_trailer: 'Trailer', player_close_trailer: 'Chiudi trailer',
        player_pip: 'PiP', abos_ph: 'Iscriviti a un termine, es. «Documentario»...',
        yt_action_save: 'La mia lista', yt_action_later: 'Più tardi', yt_action_dl: 'Scarica', yt_action_ext: 'Esterno',
        err_load_title: 'Errore di caricamento', err_offline_msg: 'Impossibile connettersi alla mediateca',
        err_retry_btn: 'Riprova', err_retry_in: 'Nuovo tentativo automatico tra {s}s…',
        rec_error_title: 'Impossibile caricare i consigli',
        rec_error_sub: 'Controlla la connessione Internet o cerca un titolo sopra.',
        dl_queued: 'In coda', dl_open_lbl: 'Apri', dl_cancel_lbl: 'Annulla',
        dl_retry_lbl: 'Riprova', dl_remove_lbl: 'Rimuovi',
        dl_done_toast: 'Download completato: “{title}”',
        dl_open_folder_unsupported: 'L’apertura della cartella è disponibile solo su Android o desktop.',
        yt_show_all: 'Mostra tutti ({n})', yt_show_less: 'Mostra meno',
        dl_preparing_msg: 'Preparazione download di “{title}”…',
        dl_started_msg: 'Download avviato: “{title}”',
        dl_no_mp4_msg: 'Flusso MP4 diretto non disponibile — apri il video esternamente (es. NewPipe).',
        dl_open_ext: 'Apri esternamente'
    }
};

function getCurrentLanguage() {
    try {
        const saved = localStorage.getItem('streamhub_lang');
        if (saved && I18N_STRINGS[saved]) return saved;
    } catch (_) {}
    return 'de';
}

function t(key) {
    const lang = getCurrentLanguage();
    return (I18N_STRINGS[lang] && I18N_STRINGS[lang][key]) || I18N_STRINGS.de[key] || key;
}

function applyLanguage(lang) {
    if (!I18N_STRINGS[lang]) lang = 'de';
    try { localStorage.setItem('streamhub_lang', lang); } catch (_) {}
    if (typeof document === 'undefined') return;

    document.documentElement.lang = lang;

    // Sidebar-Navigation
    const mapSidebar = {
        home: 'nav_home',
        history: 'nav_history',
        watchlist: 'nav_watchlist',
        watchlater: 'nav_watchlater',
        playlists: 'nav_playlists',
        live: 'nav_live',
        local: 'nav_local',
        stats: 'nav_stats',
        downloads: 'nav_downloads',
        explore: 'nav_explore',
        settings: 'nav_settings'
    };
    Object.entries(mapSidebar).forEach(([page, key]) => {
        const el = document.querySelector(`#hamburgerSidebar .hamburger-item[data-page="${page}"] span`);
        if (el) el.textContent = t(key);
    });
    const wrappedNav = document.querySelector('#hamburgerWrappedBtn > span:first-of-type');
    if (wrappedNav) wrappedNav.textContent = t('nav_wrapped');

    // Top-Nav (.nav-categories)
    const setNavLink = (sel, key) => {
        const el = document.querySelector(sel);
        if (!el) return;
        const icon = el.querySelector('i');
        el.innerHTML = (icon ? icon.outerHTML + ' ' : '') + t(key);
    };
    setNavLink('.nav-categories a[data-category="home"]', 'nav_start');
    setNavLink('.nav-categories a[data-page="live"]', 'nav_live');
    setNavLink('.nav-categories a[data-page="watchlater"]', 'nav_watchlater_short');
    setNavLink('.nav-categories a[data-page="playlists"]', 'nav_playlists_short');
    setNavLink('.nav-categories a[data-category="Dokumentation"]', 'cat_dokus');
    setNavLink('.nav-categories a[data-category="Tatort"]', 'cat_krimi');
    setNavLink('.nav-categories a[data-category="Spielfilm"]', 'cat_filme');
    setNavLink('.nav-categories a[data-category="Nachrichten"]', 'cat_news');
    setNavLink('.nav-categories a[data-category="Sport"]', 'cat_sport');
    setNavLink('.nav-categories a[data-category="Kinder"]', 'cat_kinder');

    // Dynamischer Home-Titel ("Für dich empfohlen") & Ergebnis-Zähler
    const secTitle = document.getElementById('sectionTitle');
    if (secTitle && !window.currentQuery) {
        const refreshBtn = secTitle.querySelector('#fypRefreshBtn');
        const isKids = typeof getActiveProfile === 'function' && getActiveProfile()?.isKids;
        const iconHtml = isKids
            ? '<i class="fas fa-child" style="color:#10b981;"></i> '
            : '<i class="fas fa-fire"></i> ';
        secTitle.innerHTML = iconHtml + t(isKids ? 'recommended_kids' : 'recommended_title') +
            (refreshBtn ? ' ' + refreshBtn.outerHTML : '');
    }
    const resCount = document.getElementById('resultsCount');
    if (resCount && resCount.textContent) {
        const num = resCount.textContent.match(/\d+/);
        if (num) resCount.textContent = `${num[0]} ${t('results_label')}`;
    }

    // Sektions-Überschriften
    const setH2Text = (sel, key) => {
        const h2 = document.querySelector(sel);
        if (!h2) return;
        const icon = h2.querySelector('i');
        h2.innerHTML = (icon ? icon.outerHTML + ' ' : '') + t(key);
    };
    setH2Text('#recentlyWatched .section-header h2', 'recent_title');
    setH2Text('#mainVideoSection .section-header h2', 'highlights_title');
    setH2Text('#historyPage .section-header h2', 'nav_history');
    setH2Text('#watchlistPage .section-header h2', 'nav_watchlist');
    setH2Text('#watchLaterPage .section-header h2', 'nav_watchlater');
    setH2Text('#playlistsPage .section-header h2', 'nav_playlists');
    setH2Text('#livePage .section-header h2', 'nav_live');
    setH2Text('#localPage .section-header h2', 'nav_local');
    setH2Text('#statsPage .section-header h2', 'nav_stats');
    setH2Text('#downloadsPage .section-header h2', 'nav_downloads');
    setH2Text('#explorePage .section-header h2', 'exp_title');
    setH2Text('#settingsPage .section-header h2', 'nav_settings');

    // Statistik-Labels
    const statLabels = document.querySelectorAll('#statsPage .stat-label');
    const statKeys = ['stat_watchtime', 'stat_videos', 'stat_streak', 'stat_fav_channel'];
    statLabels.forEach((el, idx) => { if (statKeys[idx]) el.textContent = t(statKeys[idx]); });
    setH2Text('#statsPage .stats-chart-card:nth-child(1) h3', 'stat_top_channels');
    setH2Text('#statsPage .stats-chart-card:nth-child(2) h3', 'stat_top_topics');

    // Player-Buttons
    const setBtnLabel = (id, key) => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const icon = btn.querySelector('i');
        btn.innerHTML = (icon ? icon.outerHTML + ' ' : '') + t(key);
    };
    setBtnLabel('modalWatchlistBtn', 'player_watchlist');
    setBtnLabel('modalWatchLaterBtn', 'player_later');
    setBtnLabel('subscribeBtn', 'player_subscribe');
    const zoomLbl = document.getElementById('zoomBtnLabel');
    if (zoomLbl && zoomLbl.textContent === 'Zoom') zoomLbl.textContent = t('player_zoom');

    // Load more button
    const loadMoreBtn = document.getElementById('loadMore');
    if (loadMoreBtn) loadMoreBtn.innerHTML = `<i class="fas fa-chevron-down"></i> ${t('load_more')}`;

    // Filter-Sidebar
    const fTitle = document.querySelector('#filterSidebar .filter-header h3');
    if (fTitle) fTitle.innerHTML = `<i class="fas fa-filter"></i> ${t('filter_title')}`;
    const fLabels = document.querySelectorAll('#filterSidebar .filter-section > label:not(.checkbox-label)');
    const fKeys = ['filter_channel', 'filter_genre', 'filter_duration', 'filter_sort'];
    fLabels.forEach((el, idx) => { if (fKeys[idx]) el.textContent = t(fKeys[idx]); });
    const adSpan = document.querySelector('#hideAudioDescriptionToggle + span');
    if (adSpan) adSpan.textContent = t('filter_hide_ad');
    const rtSpan = document.querySelector('#realThumbnailsToggle + span');
    if (rtSpan) rtSpan.textContent = t('filter_real_thumbs');
    const applyBtn = document.getElementById('applyFilter');
    const resetBtn = document.getElementById('resetFilter');
    if (applyBtn) applyBtn.textContent = t('filter_apply');
    if (resetBtn) resetBtn.textContent = t('filter_reset');

    // Footer
    const fSections = document.querySelectorAll('footer.footer .footer-section');
    if (fSections[0]) {
        const p = fSections[0].querySelector('p');
        if (p) p.textContent = t('footer_tagline');
    }
    if (fSections[1]) {
        const h4 = fSections[1].querySelector('h4');
        if (h4) h4.textContent = t('footer_links');
    }
    if (fSections[2]) {
        const h4 = fSections[2].querySelector('h4');
        if (h4) h4.textContent = t('footer_legal');
    }
    if (fSections[3]) {
        const h4 = fSections[3].querySelector('h4');
        const p  = fSections[3].querySelector('p');
        if (h4) h4.textContent = t('footer_notice');
        if (p)  p.textContent  = t('footer_disclaimer');
    }
    const setIdText = (id, key) => { const el = document.getElementById(id); if (el) el.textContent = t(key); };
    setIdText('aboutLink', 'footer_about');
    setIdText('faqLink', 'footer_faq');
    setIdText('imprintLink', 'footer_imprint');
    setIdText('privacyLink', 'footer_privacy');
    setIdText('termsLink', 'footer_terms');
    const fBottom = document.querySelector('footer.footer .footer-bottom p');
    if (fBottom) {
        const verSpan = fBottom.querySelector('[data-app-version]');
        fBottom.innerHTML = `StreamHub ${verSpan ? verSpan.outerHTML : 'v3.1.4'} &bull; ${t('footer_copyright')}`;
    }

    // Settings Page (#settingsPage)
    const setSecs = document.querySelectorAll('#settingsPage .settings-section');
    const setSecKeys = ['set_appearance', 'set_local_videos', 'set_tmdb', 'set_profiles_backup', 'set_cache', 'set_updates', 'set_about'];
    setSecs.forEach((sec, idx) => {
        const h3 = sec.querySelector('h3');
        if (h3 && setSecKeys[idx]) {
            const icon = h3.querySelector('i');
            h3.innerHTML = (icon ? icon.outerHTML + ' ' : '') + t(setSecKeys[idx]);
        }
    });
    const setSpan = (sel, key) => { const el = document.querySelector(sel); if (el) el.textContent = t(key); };
    setSpan('#settingRealThumbnails + span', 'set_real_thumbs');
    setSpan('#settingAutoplay + span', 'set_autoplay');
    if (setSecs[0]) {
        const desc = setSecs[0].querySelector('.setting-description');
        if (desc) desc.textContent = t('set_real_thumbs_desc');
        const lbls = setSecs[0].querySelectorAll('.setting-item > label:not(.checkbox-label)');
        if (lbls[0]) lbls[0].textContent = t('set_theme');
        if (lbls[1]) lbls[1].textContent = t('settings_language');
    }
    if (setSecs[1]) {
        const lbl = setSecs[1].querySelector('.setting-item > label');
        if (lbl) lbl.textContent = t('set_default_player');
    }
    const setBtnIcon = (id, key) => {
        const b = document.getElementById(id);
        if (!b) return;
        const icon = b.querySelector('i');
        b.innerHTML = (icon ? icon.outerHTML + ' ' : '') + t(key);
    };
    setBtnIcon('manageLocalFolders', 'set_manage_folders');
    setBtnIcon('saveTmdbKey', 'set_save');
    setBtnIcon('openNewProfileBtn', 'set_new_profile');
    setBtnIcon('exportBackupBtn', 'set_export_backup');
    setBtnIcon('clearCache', 'set_clear_cache');
    setBtnIcon('checkUpdateBtn', 'set_check_updates');
    const impLbl = document.querySelector('#importBackupInput')?.parentElement;
    if (impLbl) {
        const inp = impLbl.querySelector('input');
        impLbl.innerHTML = `<i class="fas fa-file-import"></i> ${t('set_import_backup')}`;
        if (inp) impLbl.appendChild(inp);
    }
    if (setSecs[2]) {
        const tmdbInp = document.getElementById('settingTmdbKey');
        if (tmdbInp) tmdbInp.placeholder = t('set_tmdb_ph');
        const tmdbDesc = setSecs[2].querySelector('.setting-description');
        if (tmdbDesc) tmdbDesc.textContent = t('set_tmdb_desc');
    }
    if (setSecs[3]) {
        const lbls = setSecs[3].querySelectorAll('.setting-item > label');
        if (lbls[0]) lbls[0].textContent = t('set_user_profiles');
        if (lbls[1]) lbls[1].textContent = t('set_backup');
        const descs = setSecs[3].querySelectorAll('.setting-description');
        if (descs[0]) descs[0].textContent = t('set_profiles_desc');
        if (descs[1]) descs[1].textContent = t('set_backup_desc');
    }
    if (setSecs[4]) {
        const desc = setSecs[4].querySelector('.setting-description');
        if (desc) desc.textContent = t('set_clear_cache_desc');
    }
    const updTxt = document.getElementById('updateStatusText');
    if (updTxt) {
        const vStr = (typeof APP_VERSION !== 'undefined' ? APP_VERSION : '3.1.4');
        updTxt.innerHTML = t('set_version_installed').replace('{v}', `<strong id="updateCurrentVersion">${vStr}</strong>`);
    }
    const updAutoLbl = document.getElementById('settingAutoUpdateLabel');
    if (updAutoLbl) updAutoLbl.textContent = t('set_auto_update');
    const updAutoDesc = document.getElementById('settingAutoUpdateDesc');
    if (updAutoDesc) updAutoDesc.textContent = t('set_auto_update_desc');
    const updFdroidNote = document.getElementById('updateFdroidNote');
    if (updFdroidNote) updFdroidNote.textContent = t('set_update_fdroid_note');

    // About Card in Settings
    const aboutDesc = document.querySelector('.settings-about-card .about-app-desc, .settings-about-card p');
    if (aboutDesc) aboutDesc.textContent = t('about_desc');
    setBtnIcon('settingsAboutBtn', 'about_app');
    setBtnIcon('settingsPrivacyBtn', 'about_privacy');
    setBtnIcon('settingsShortcutsBtn', 'about_shortcuts');
    setBtnIcon('settingsGithubBtn', 'about_source');

    // Watchlist, Abos, Downloads, Explore, History, Live, Local, WatchLater, Playlists
    setBtnIcon('clearWatchlistBtn', 'wl_clear');
    setSpan('#watchlistEmpty h3', 'wl_empty_h');
    setSpan('#watchlistEmpty p', 'wl_empty_p');
    setH2Text('#abosPage .section-header h2', 'abos_title');
    setBtnIcon('aboAddBtn', 'abos_btn');
    const aboInp = document.getElementById('aboSearchInput');
    if (aboInp) aboInp.placeholder = t('abos_ph');
    setSpan('#abosEmpty h3', 'abos_empty_h');
    setSpan('#abosEmpty p', 'abos_empty_p');
    // Explore Page (YouTube / NewPipe / Browser)
    const expTabYt = document.querySelector('#explorePage .explore-tab[data-explore-tab="youtube"]');
    const expTabNp = document.querySelector('#explorePage .explore-tab[data-explore-tab="newpipe"]');
    const expTabBr = document.querySelector('#explorePage .explore-tab[data-explore-tab="browser"]');
    if (expTabYt) expTabYt.innerHTML = `<i class="fab fa-youtube"></i> ${t('exp_tab_yt')}`;
    if (expTabNp) expTabNp.innerHTML = `<i class="fas fa-shield-alt"></i> ${t('exp_tab_np')}`;
    if (expTabBr) expTabBr.innerHTML = `<i class="fas fa-compass"></i> ${t('exp_tab_browser')}`;
    const ytInp = document.getElementById('ytSearchInput');
    if (ytInp) ytInp.placeholder = t('exp_yt_ph');
    setBtnIcon('ytSearchBtn', 'exp_search_btn');
    const ytExtBtnEl = document.getElementById('ytOpenNewpipeBtn');
    if (ytExtBtnEl) ytExtBtnEl.title = t('exp_ext_btn');
    setBtnIcon('ytPlaylistBackBtn', 'exp_pl_back');
    const ytPlH3 = document.querySelector('#ytPlaylistsSection h3');
    if (ytPlH3) ytPlH3.innerHTML = `<i class="fas fa-list-ul"></i> ${t('exp_playlists')}`;
    const ytVH3 = document.getElementById('ytVideosHeading');
    if (ytVH3) ytVH3.innerHTML = `<i class="fas fa-play-circle"></i> ${t('exp_videos')}`;
    setSpan('#ytEmptyState h3', 'exp_yt_empty_h');
    setSpan('#ytEmptyState p', 'exp_yt_empty_p');
    const npInpEl = document.getElementById('npSearchInput');
    if (npInpEl) npInpEl.placeholder = t('exp_np_ph');
    setBtnIcon('npSearchBtn', 'exp_search_btn');
    setBtnIcon('npOpenAppBtn', 'exp_np_open');
    setSpan('#exploreNewpipePanel .explore-info-banner span', 'exp_np_banner');
    const brInpEl = document.getElementById('browserUrlInput');
    if (brInpEl) brInpEl.placeholder = t('exp_br_ph');
    setBtnIcon('browserGoBtn', 'exp_br_go');
    setBtnIcon('browserHistoryBtn', 'exp_br_hist');
    if (typeof window._refreshExploreHistory === 'function') window._refreshExploreHistory();
    // Search Source Tabs & Integrated YouTube strip
    const setSrcTab = (src, icon, key) => {
        const btn = document.querySelector(`#searchSourceTabs .source-tab[data-source="${src}"]`);
        if (!btn) return;
        const badge = btn.querySelector('.src-count');
        btn.innerHTML = `${icon ? icon + ' ' : ''}${t(key)}${badge ? ' ' + badge.outerHTML : ''}`;
    };
    setSrcTab('all', '', 'src_all');
    setSrcTab('mediathek', '', 'src_mediathek');
    setSrcTab('youtube', '<i class="fab fa-youtube" style="color:#ef4444;"></i>', 'src_youtube');
    setSrcTab('playlists', '<i class="fas fa-list-ul"></i>', 'src_playlists');
    setSpan('#ytIntegratedMoreBtn', 'src_open_yt');
    // Batch download bar
    setBtnIcon('batchSelectAllBtn', 'batch_all');
    setBtnIcon('batchDownloadStartBtn', 'batch_download');
    if (typeof window._syncFloatingBatchBtn === 'function') window._syncFloatingBatchBtn();
    setBtnIcon('clearCompletedBtn', 'dl_clear_done');
    setBtnIcon('openDownloadFolderBtn', 'dl_open_dir');
    const dlTabAct = document.querySelector('#downloadsPage .dl-tab[data-tab="active"]');
    const dlTabDone = document.querySelector('#downloadsPage .dl-tab[data-tab="completed"]');
    if (dlTabAct) { const b = dlTabAct.querySelector('span'); dlTabAct.innerHTML = `${t('dl_active')} ${b ? b.outerHTML : ''}`; }
    if (dlTabDone) { const b = dlTabDone.querySelector('span'); dlTabDone.innerHTML = `${t('dl_done')} ${b ? b.outerHTML : ''}`; }
    setSpan('#dlActiveEmpty h3', 'dl_empty_act_h');
    setSpan('#dlActiveEmpty p', 'dl_empty_act_p');
    setSpan('#dlCompletedEmpty h3', 'dl_empty_done_h');
    setSpan('#dlCompletedEmpty p', 'dl_empty_done_p');
    setBtnIcon('historySelectToggleBtn', 'hist_select');
    setSpan('#clearHistory', 'hist_clear');
    const sh = document.getElementById('searchHistory');
    if (sh) sh.placeholder = t('hist_search_ph');
    setBtnIcon('historySelectAllBtn', 'hist_select_all');
    setBtnIcon('historyDeleteSelectedBtn', 'hist_del_sel');
    setSpan('#historyCancelSelectBtn', 'btn_cancel');
    setBtnIcon('liveViewGridBtn', 'live_grid');
    setBtnIcon('liveViewListBtn', 'live_list');
    setBtnIcon('addLocalFolder', 'loc_add');
    setBtnIcon('scanLocalFolders', 'loc_rescan');
    setSpan('#localEmpty h3', 'loc_empty_h');
    setSpan('#localEmpty p', 'loc_empty_p');
    setBtnIcon('backToLocalFolders', 'btn_back');
    setBtnIcon('backFromSeries', 'btn_back');
    setBtnIcon('backFromWatchLater', 'btn_back');
    setBtnIcon('clearWatchLaterBtn', 'lat_clear');
    setSpan('#watchLaterEmpty h3', 'lat_empty_h');
    setSpan('#watchLaterEmpty p', 'lat_empty_p');
    setBtnIcon('backFromPlaylists', 'btn_back');
    setBtnIcon('createPlaylistNavBtn', 'pl_new');
    setSpan('#playlistsEmpty h3', 'pl_empty_h');
    setSpan('#playlistsEmpty p', 'pl_empty_p');
    setBtnIcon('backFromPlaylistDetail', 'btn_back');
    setSpan('#playlistDetailEmpty h3', 'pl_det_empty_h');
    setSpan('#playlistDetailEmpty p', 'pl_det_empty_p');

    // Generische [data-i18n]-Elemente automatisch übersetzen (z. B. YouTube-Actionbar)
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
    });

    // Home Sort Buttons & Player Labels & Modals
    setBtnIcon('miniplayerActionBtn', 'player_miniplayer');
    setBtnIcon('pipBtn', 'player_pip');
    setBtnIcon('trailerBtn', 'player_trailer');
    setBtnIcon('closeTrailerBtn', 'player_close_trailer');
    const setSortBtn = (sort, icon, key) => {
        const b = document.querySelector(`#sortButtons .sort-btn[data-sort="${sort}"]`);
        if (b) b.innerHTML = `<i class="fas ${icon}"></i> ${t(key)}`;
    };
    setSortBtn('relevanz', 'fa-star', 'sort_rel');
    setSortBtn('datum', 'fa-calendar-alt', 'sort_date');
    setSortBtn('dauer', 'fa-clock', 'sort_dur');
    setBtnIcon('modalSeriesBtn', 'pl_to_series');
    setBtnIcon('fullscreenBtn', 'pl_fs');
    setBtnIcon('downloadBtn', 'pl_dl');
    setBtnIcon('shareBtn', 'pl_share');
    const simH3 = document.querySelector('#similarVideosSection h3');
    if (simH3) simH3.innerHTML = `<i class="fas fa-film"></i> ${t('pl_similar')}`;
    const spdLbl = document.querySelector('label[for="speedSelector"]');
    if (spdLbl) spdLbl.innerHTML = `<i class="fas fa-tachometer-alt"></i> ${t('pl_speed')}`;
    const qualLbl = document.querySelector('label[for="qualitySelector"]');
    if (qualLbl) qualLbl.innerHTML = `<i class="fas fa-cog"></i> ${t('pl_quality')}`;
    const subLbl = document.querySelector('label[for="subtitleSelector"]');
    if (subLbl) subLbl.innerHTML = `<i class="fas fa-closed-captioning"></i> ${t('pl_subs')}`;
    const profH3 = document.querySelector('#profileModal .profile-modal-header h3');
    if (profH3) profH3.innerHTML = `<i class="fas fa-users" style="color:var(--primary-color,#6366f1);"></i> ${t('prof_title')}`;
    setSpan('#profileModal .profile-modal-sub', 'prof_sub');
    setBtnIcon('modalNewProfileBtn', 'prof_new');
    const pbLbl = document.querySelector('#profileModal .profile-backup-label');
    if (pbLbl) pbLbl.innerHTML = `<i class="fas fa-shield-alt"></i> ${t('prof_backup')}`;
    setSpan('#modalExportBackupBtn span', 'prof_export');
    setSpan('#modalShowLastBackupBtn span', 'prof_last_backup');
    setSpan('#modalImportBackupLabel span', 'prof_import');
    setSpan('#cancelProfileEditBtn', 'btn_cancel');
    setBtnIcon('saveProfileEditBtn', 'set_save');
    const peLbls = document.querySelectorAll('#profileEditView .setting-item > label:not(.checkbox-label)');
    if (peLbls[0]) peLbls[0].textContent = t('prof_name_lbl');
    if (peLbls[1]) peLbls[1].textContent = t('prof_avatar_lbl');
    const peNameInp = document.getElementById('profileNameInput');
    if (peNameInp) peNameInp.placeholder = t('prof_name_ph');
    setSpan('#profileEditView .checkbox-label span', 'prof_kids_lbl');
    setSpan('#cancelNewPlaylistBtn', 'btn_cancel');
    setSpan('#confirmNewPlaylistBtn', 'btn_create');
    const npH3 = document.querySelector('#newPlaylistModal h3');
    if (npH3) npH3.innerHTML = `<i class="fas fa-plus-circle" style="color: var(--primary-color);"></i> ${t('new_pl_title')}`;
    setSpan('#newPlaylistModal label', 'new_pl_name');
    const npInp = document.getElementById('newPlaylistNameInput');
    if (npInp) npInp.placeholder = t('new_pl_ph');
    const menuH3 = document.querySelector('#hamburgerSidebar .filter-header h3');
    if (menuH3) menuH3.innerHTML = `<i class="fas fa-bars"></i> ${t('menu_title')}`;
    setSpan('.h-profile-sub', 'menu_profile_sub');
    if (typeof renderProfilesGrid === 'function') renderProfilesGrid();
    if (typeof renderProfileSettingsList === 'function') renderProfileSettingsList();

    // Custom-Select Optionen übersetzen (.cust-select + <select>)
    const setOpt = (targetId, val, key) => {
        const text = t(key);
        const opt = document.querySelector(`#${targetId} option[value="${val}"]`);
        if (opt) opt.textContent = text;
        const cOpt = document.querySelector(`.cust-select[data-target="${targetId}"] .cust-opt[data-value="${val}"]`);
        if (cOpt) cOpt.textContent = text;
    };
    setOpt('channelFilter', '', 'opt_all_channels');
    setOpt('genreFilter', '', 'opt_all_genres');
    setOpt('durationFilter', '0', 'opt_all_lengths');
    setOpt('sortFilter', 'date', 'opt_newest');
    setOpt('sortFilter', 'duration', 'opt_by_len');
    setOpt('sortFilter', 'title', 'opt_alpha');
    setOpt('sortFilter', 'episode', 'opt_episodes');
    setOpt('settingDefaultPlayer', 'internal', 'opt_player_int');
    setOpt('settingDefaultPlayer', 'external', 'opt_player_ext');
    setOpt('durationFilter', '5', 'dur_5');
    setOpt('durationFilter', '15', 'dur_15');
    setOpt('durationFilter', '30', 'dur_30');
    setOpt('durationFilter', '60', 'dur_60');
    setOpt('durationFilter', '90', 'dur_90');
    setOpt('genreFilter', 'Dokumentation', 'gen_doc');
    setOpt('genreFilter', 'Film', 'gen_mov');
    setOpt('genreFilter', 'Serie', 'gen_ser');
    setOpt('genreFilter', 'Krimi', 'gen_cri');
    setOpt('genreFilter', 'Nachrichten', 'gen_news');
    setOpt('genreFilter', 'Sport', 'cat_sport');
    setOpt('genreFilter', 'Unterhaltung', 'gen_ent');
    setOpt('genreFilter', 'Kinder', 'gen_kids');
    setOpt('genreFilter', 'Kultur', 'gen_cult');
    setOpt('genreFilter', 'Musik', 'gen_mus');
    setOpt('settingTheme', 'dark', 'thm_dark');
    setOpt('settingTheme', 'amoled', 'thm_amoled');
    setOpt('settingTheme', 'cyberpunk', 'thm_cyber');
    setOpt('settingTheme', 'emerald', 'thm_emerald');
    setOpt('settingTheme', 'sunset', 'thm_sunset');
    setOpt('settingTheme', 'ocean', 'thm_ocean');
    setOpt('settingTheme', 'purple', 'thm_purple');
    setOpt('settingTheme', 'light', 'thm_light');
    setOpt('settingTheme', 'system', 'thm_sys');
    setOpt('localSortBy', 'name', 'loc_sort_name');
    setOpt('localSortBy', 'size', 'loc_sort_size');
    setOpt('localSortBy', 'date', 'loc_sort_date');
    if (typeof syncAllSelects === 'function') syncAllSelects();
    if (typeof updateLiveCardsWithEPG === 'function') updateLiveCardsWithEPG();
    if (typeof updateHomeLiveCardsWithEPG === 'function') updateHomeLiveCardsWithEPG();
    if (typeof loadStatsPage === 'function') loadStatsPage();
    if (typeof loadRecentlyWatched === 'function') loadRecentlyWatched();
    const scH3 = document.querySelector('#shortcutOverlay .shortcut-header h3');
    if (scH3) scH3.innerHTML = `<i class="fas fa-keyboard"></i> ${t('sc_title')}`;
    const scTitles = document.querySelectorAll('#shortcutOverlay .shortcut-group-title');
    if (scTitles[0]) scTitles[0].textContent = t('sc_playback');
    if (scTitles[1]) scTitles[1].textContent = t('sc_nav');

    const si = document.getElementById('searchInput');
    if (si) si.placeholder = t('search_placeholder');

    const showAll = document.getElementById('showAllHistory');
    if (showAll) showAll.textContent = t('show_all');

    const loadingP = document.querySelector('#loadingState p');
    if (loadingP) loadingP.textContent = t('loading_content');

    const emptyH3 = document.querySelector('#emptyState h3');
    const emptyP  = document.querySelector('#emptyState p');
    if (emptyH3) emptyH3.textContent = t('empty_title');
    if (emptyP)  emptyP.textContent  = t('empty_sub');

    const recTab  = document.querySelector('.home-tab[data-tab="recommendations"]');
    const liveTab = document.querySelector('.home-tab[data-tab="live"]');
    if (recTab)  recTab.innerHTML  = `<i class="fas fa-fire"></i> ${t('tab_recommendations')}`;
    if (liveTab) liveTab.innerHTML = `<i class="fas fa-circle" style="color:#ef4444;font-size:.6rem;"></i> ${t('tab_live')}`;

    const wbTag   = document.querySelector('#openWrappedBtn .wrapped-banner-tag');
    const wbTitle = document.querySelector('#openWrappedBtn h3');
    const wbDesc  = document.querySelector('#openWrappedBtn p');
    const wbCta   = document.querySelector('#openWrappedBtn .wrapped-banner-cta');
    if (wbTag)   wbTag.innerHTML     = `<i class="fas fa-star"></i> ${t('wrapped_banner_tag')}`;
    if (wbTitle) wbTitle.textContent = t('wrapped_banner_title');
    if (wbDesc)  wbDesc.textContent  = t('wrapped_banner_desc');
    if (wbCta)   wbCta.innerHTML     = `${t('wrapped_banner_cta')} <i class="fas fa-arrow-right"></i>`;

    // Explore / YouTube / Player Zoom tooltips
    const ytPlBack = document.getElementById('ytPlaylistBackBtn');
    if (ytPlBack) ytPlBack.innerHTML = `<i class="fas fa-arrow-left"></i> ${t('yt_back_results')}`;
    const ytEmptyH3 = document.querySelector('#ytEmptyState h3');
    const ytEmptyP  = document.querySelector('#ytEmptyState p');
    if (ytEmptyH3) ytEmptyH3.textContent = t('yt_empty_title');
    if (ytEmptyP)  ytEmptyP.textContent  = t('yt_empty_sub');
    const ytVidH3 = document.getElementById('ytVideosHeading');
    if (ytVidH3) ytVidH3.innerHTML = `<i class="fas fa-play-circle"></i> ${t('yt_videos_lbl')}`;
    const zReset = document.getElementById('zoomResetPill');
    if (zReset) { zReset.title = t('yt_zoom_reset'); zReset.setAttribute('aria-label', t('yt_zoom_reset')); }
    const lZoom = document.getElementById('landscapeZoomBtn');
    if (lZoom) { lZoom.title = t('yt_zoom_title'); lZoom.setAttribute('aria-label', t('yt_zoom_title')); }
    const lExit = document.getElementById('landscapeExitFsBtn');
    if (lExit) { lExit.title = t('yt_exit_fs'); lExit.setAttribute('aria-label', t('yt_exit_fs')); }

    const sel = document.getElementById('settingLanguage');
    if (sel) {
        sel.value = lang;
        if (typeof syncCustomSelect === 'function') syncCustomSelect(sel);
    }

    const sbBtn  = document.getElementById('sidebarLangBtn');
    const sbCode = document.getElementById('sidebarLangCode');
    if (sbBtn) {
        const span = sbBtn.querySelector('span');
        if (span) span.textContent = `${t('settings_language').split('/')[0].trim()}: ${STREAMHUB_LANGUAGES[lang] || lang}`;
    }
    if (sbCode) sbCode.textContent = lang.toUpperCase();
}

function initI18n() {
    const lang = getCurrentLanguage();
    applyLanguage(lang);
    const sel = document.getElementById('settingLanguage');
    if (sel) {
        sel.value = lang;
        sel.addEventListener('change', (e) => {
            applyLanguage(e.target.value);
            if (typeof showNotification === 'function') {
                showNotification(`Sprache / Language: ${STREAMHUB_LANGUAGES[e.target.value] || e.target.value}`, 'success');
            }
        });
    }
    const sbBtn = document.getElementById('sidebarLangBtn');
    if (sbBtn) {
        sbBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const keys = Object.keys(STREAMHUB_LANGUAGES);
            const next = keys[(keys.indexOf(getCurrentLanguage()) + 1) % keys.length];
            applyLanguage(next);
            if (typeof showNotification === 'function') {
                showNotification(`Sprache / Language: ${STREAMHUB_LANGUAGES[next]}`, 'success');
            }
        });
    }
}

if (typeof window !== 'undefined') {
    window.t = t;
    window.applyLanguage = applyLanguage;
    window.getCurrentLanguage = getCurrentLanguage;
}

console.log('[i18n.js] loaded');
