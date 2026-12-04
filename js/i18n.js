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
        settings_language: 'Sprache / Language', settings_language_desc: 'Oberflächensprache von StreamHub'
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
        settings_language: 'Language', settings_language_desc: 'Interface language of StreamHub'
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
        settings_language: 'Langue', settings_language_desc: 'Langue de l’interface StreamHub'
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
        settings_language: 'Idioma', settings_language_desc: 'Idioma de la interfaz de StreamHub'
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
        settings_language: 'Lingua', settings_language_desc: 'Lingua dell’interfaccia StreamHub'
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
        fBottom.innerHTML = `StreamHub ${verSpan ? verSpan.outerHTML : 'v3.0.9'} &bull; ${t('footer_copyright')}`;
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
    if (setSecs[3]) {
        const lbls = setSecs[3].querySelectorAll('.setting-item > label');
        if (lbls[0]) lbls[0].textContent = t('set_user_profiles');
        if (lbls[1]) lbls[1].textContent = t('set_backup');
    }
    if (setSecs[4]) {
        const desc = setSecs[4].querySelector('.setting-description');
        if (desc) desc.textContent = t('set_clear_cache_desc');
    }

    // About Card in Settings
    const aboutDesc = document.querySelector('.settings-about-card .about-app-desc, .settings-about-card p');
    if (aboutDesc) aboutDesc.textContent = t('about_desc');
    setBtnIcon('aboutInfoBtn', 'about_app');
    setBtnIcon('aboutPrivacyBtn', 'about_privacy');
    setBtnIcon('aboutShortcutsBtn', 'about_shortcuts');
    setBtnIcon('aboutGithubBtn', 'about_source');

    // Watchlist, Abos, Downloads, History, Live, Local, WatchLater, Playlists
    setBtnIcon('clearWatchlist', 'wl_clear');
    setSpan('#watchlistEmpty h3', 'wl_empty_h');
    setSpan('#watchlistEmpty p', 'wl_empty_p');
    setH2Text('#abosPage .section-header h2', 'abos_title');
    setBtnIcon('addAboBtn', 'abos_btn');
    setSpan('#abosEmpty h3', 'abos_empty_h');
    setSpan('#abosEmpty p', 'abos_empty_p');
    setBtnIcon('clearCompletedDownloadsBtn', 'dl_clear_done');
    setBtnIcon('openDownloadsFolderBtn', 'dl_open_dir');
    const dlTabAct = document.querySelector('#downloadsPage .dl-tab[data-tab="active"]');
    const dlTabDone = document.querySelector('#downloadsPage .dl-tab[data-tab="completed"]');
    if (dlTabAct) { const b = dlTabAct.querySelector('span'); dlTabAct.innerHTML = `${t('dl_active')} ${b ? b.outerHTML : ''}`; }
    if (dlTabDone) { const b = dlTabDone.querySelector('span'); dlTabDone.innerHTML = `${t('dl_done')} ${b ? b.outerHTML : ''}`; }
    setSpan('#downloadsActiveEmpty h3', 'dl_empty_act_h');
    setSpan('#downloadsActiveEmpty p', 'dl_empty_act_p');
    setSpan('#downloadsCompletedEmpty h3', 'dl_empty_done_h');
    setSpan('#downloadsCompletedEmpty p', 'dl_empty_done_p');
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
    setBtnIcon('backFromLocalFolder', 'btn_back');
    setBtnIcon('backFromSeriesDetail', 'btn_back');
    setBtnIcon('backFromWatchLater', 'btn_back');
    setBtnIcon('clearWatchLaterBtn', 'lat_clear');
    setSpan('#watchLaterEmpty h3', 'lat_empty_h');
    setBtnIcon('backFromPlaylists', 'btn_back');
    setBtnIcon('createPlaylistNavBtn', 'pl_new');
    setSpan('#playlistsEmpty h3', 'pl_empty_h');
    setBtnIcon('backFromPlaylistDetail', 'btn_back');
    setSpan('#playlistDetailEmpty h3', 'pl_det_empty_h');

    // Home Sort Pills & Player Labels & Modals
    setSpan('.sort-pill[data-sort="relevance"]', 'sort_rel');
    setSpan('.sort-pill[data-sort="date"]', 'sort_date');
    setSpan('.sort-pill[data-sort="duration"]', 'sort_dur');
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
    setSpan('#saveProfileEditBtn', 'set_save');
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
    if (typeof renderSettingsProfiles === 'function') renderSettingsProfiles();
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

    const wbTitle = document.querySelector('#openWrappedBtn h3');
    const wbDesc  = document.querySelector('#openWrappedBtn p');
    const wbCta   = document.querySelector('#openWrappedBtn .wrapped-banner-cta');
    if (wbTitle) wbTitle.textContent = t('wrapped_banner_title');
    if (wbDesc)  wbDesc.textContent  = t('wrapped_banner_desc');
    if (wbCta)   wbCta.innerHTML     = `${t('wrapped_banner_cta')} <i class="fas fa-arrow-right"></i>`;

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
