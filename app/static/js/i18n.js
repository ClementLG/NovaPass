/**
 * Lightweight FR / EN internationalization module for NovaPass.
 * Auto-detects browser language and persists manual override in localStorage.
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'novapass-lang';

    const MESSAGES = {
        en: {
            mode_password: 'Password',
            mode_passphrase: 'Passphrase',
            mode_key: 'Key',
            mode_analyze: 'Analyze',
            preset_standard: 'Standard',
            preset_pin: 'PIN',
            preset_wifi: 'Wi-Fi',
            preset_apikey: 'API Key',
            preset_diceware: 'Diceware',
            placeholder_password: 'Your password will appear here...',
            btn_copy: 'Copy',
            btn_copied: 'Copied!',
            btn_generate: 'Generate',
            btn_export_csv: 'Export CSV',
            btn_export_txt: 'Export TXT',
            btn_select_all: 'Select All',
            btn_copy_selected: 'Copy Selected',
            btn_details: 'Details',
            btn_phonetic: 'Spell (NATO phonetic)',
            btn_clear: 'Clear',
            btn_close: 'Close',
            label_length: 'Length:',
            label_upper: 'Uppercase (A-Z)',
            label_lower: 'Lowercase (a-z)',
            label_digits: 'Numbers (0-9)',
            label_symbols: 'Symbols (!@#$)',
            label_exclude: 'Exclude Characters:',
            preset_confusable: 'Confusable',
            preset_shell_safe: 'URL / Shell-safe',
            label_num_words: 'Number of words:',
            label_dictionary: 'Dictionary:',
            label_separator: 'Separator:',
            label_include_number: 'Add random number (00-99, +6.6 bits)',
            label_key_format: 'Format:',
            label_key_bits: 'Entropy / Key size:',
            key_fmt_hex: 'Hex (0-9, a-f)',
            key_fmt_base64url: 'Base64URL (URL-safe)',
            key_fmt_uuid: 'UUID v4 (RFC 4122)',
            label_quantity: 'Number of passwords:',
            label_autoclear: 'Auto-clear clipboard (30s)',
            detail_pool: 'Pool:',
            detail_guarantee: 'Guarantee:',
            detail_fast_hash: 'Fast hash (10¹¹/s):',
            detail_slow_hash: 'Argon2 / bcrypt (10⁴/s):',
            guarantee_word: 'Uniform word draw',
            guarantee_word_num: 'Uniform word draw + 2-digit number',
            guarantee_all_sets: 'All {n} active sets included',
            guarantee_uniform_chars: 'Uniform character draw',
            guarantee_key_uuid: 'RFC 4122 v4 (122 random bits)',
            guarantee_key_csprng: 'Pure OS CSPRNG bytes',
            unit_chars: 'chars',
            unit_words: 'words',
            unit_hex: 'hex',
            unit_base64url: 'base64url',
            phonetic_truncated: 'Showing first {n} characters.',
            removed_count: '{n} removed',
            slogan_prefix: 'Generate',
            slogan_suffix: 'Passwords.',
            slogan_subtitle: 'Create strong, secure, and unique passwords and passphrases instantly.',
            slogan_words: ['Secure', 'Robust', 'Unique', 'Unbreakable', 'Private'],
            slogan_nova_words: ['Quantum', 'Supernova', 'Cosmic', 'Stellar', 'Unbreakable'],
            kbd_generate: 'Generate',
            kbd_copy: 'Copy',
            kbd_mode: 'Switch mode',
            tip_theme: 'Switch Theme',
            tip_lang: 'Switch Language (FR / EN)',
            tip_github: 'GitHub Project',
            tip_apidocs: 'API Docs',
            tip_help: 'Help',
            tip_info: 'Information & Sources',
            tip_qr: 'Show QR Code',
            tip_toggle_list: 'Toggle generated passwords list',
            // Analyzer
            analyze_badge: '100% local — never sent to server',
            analyze_label: 'Password to analyze:',
            analyze_placeholder: 'Type or paste a password to audit locally...',
            analyze_toggle_vis: 'Show / Hide password',
            analyze_empty_hint: 'Enter any password above to inspect its estimated entropy, character diversity, and common pitfalls — completely offline in your browser.',
            analyze_cls_upper: 'Uppercase',
            analyze_cls_lower: 'Lowercase',
            analyze_cls_digits: 'Numbers',
            analyze_cls_symbols: 'Symbols',
            analyze_findings_title: 'Observations:',
            analyze_ok_no_weakness: 'No obvious weak patterns detected.',
            analyze_warn_short: 'Short length ({n} chars) — aim for at least 12 characters.',
            analyze_warn_repeat: 'Repeated characters detected (e.g. "aaa").',
            analyze_warn_seq: 'Sequential keyboard or alphanumeric pattern detected.',
            analyze_warn_year: 'Contains a recent year or date pattern.',
            analyze_warn_common: 'Contains a very common password term.',
            analyze_warn_single_class: 'Uses only one character type — combine sets or increase length.',
            btn_hibp_check: 'Check known breaches (HIBP k-Anonymity)',
            hibp_checking: 'Checking HIBP k-Anonymity...',
            hibp_privacy_note: 'Opt-in · sends only 5 SHA-1 prefix chars',
            hibp_pwned: 'Found {n} time(s) in known data breaches — do not use this password!',
            hibp_safe: 'Not found in known Have I Been Pwned data breaches.',
            hibp_error: 'Unable to reach breach check service right now.',
            // QR Modal
            qr_title: 'Ephemeral QR Code',
            qr_wifi_toggle: 'Wi-Fi QR Code (WPA/WPA2)',
            qr_wifi_ssid_placeholder: 'Wi-Fi network name (SSID)',
            qr_wifi_hidden: 'Hidden network',
            qr_wifi_need_ssid: 'Enter a Wi-Fi network name (SSID) above to generate a Wi-Fi QR code.',
            qr_note: 'Generated 100% locally in your browser — never sent over the network.',
            qr_too_long: 'Password is too long for a QR code (max 213 bytes).',
            // Strength labels
            str_very_weak: 'Very Weak',
            str_weak: 'Weak',
            str_medium: 'Medium',
            str_strong: 'Strong',
            str_excellent: 'Excellent',
            advice_zero: 'Zero entropy — only one possible combination exists.',
            advice_very_weak: 'Too short or predictable — avoid for any real account.',
            advice_weak: 'Basic protection — increase length or include more character types.',
            advice_medium: 'Good for everyday accounts; aim for 80+ bits for critical ones.',
            advice_strong: 'Strong — well suited for email, banking, and primary accounts.',
            advice_excellent: 'Excellent — resists even massive offline brute-force attacks.',
            time_instantly: '~ instantly to crack',
            time_centuries: '~ centuries to crack',
            time_to_crack: '~ {n} {unit} to crack',
            unit_minute: 'minute',
            unit_minutes: 'minutes',
            unit_hour: 'hour',
            unit_hours: 'hours',
            unit_day: 'day',
            unit_days: 'days',
            unit_year: 'year',
            unit_years: 'years',
            // Toasts & Errors
            toast_copied: 'Copied to clipboard',
            toast_copied_autoclear: 'Copied — clipboard will clear in 30s',
            toast_clipboard_cleared: 'Clipboard cleared automatically',
            toast_copied_one: '1 password copied',
            toast_copied_many: '{n} passwords copied',
            toast_theme_dark: 'Dark theme',
            toast_theme_light: 'Light theme',
            toast_lang: 'Language: English',
            toast_nova_on: 'Nova Mode unlocked — Cosmic aurora engaged!',
            toast_nova_off: 'Back to classic NovaPass mode.',
            toast_konami_pp: 'Correct Horse Battery Staple — xkcd #936',
            toast_konami_pw: 'Konami Vault unlocked — 100% CSPRNG entropy!',
            toast_wink_42: '42 — The answer to life, the universe, and security.',
            toast_wink_1024: '1024 chars — Ready to guard the Death Star.',
            toast_wink_20w: '20 words — Practically a short novel, completely uncrackable.',
            toast_profile: 'Profile applied: {name}',
            err_rate_limit: 'Too many requests. Please wait a moment.',
            err_generation: 'Generation Error',
            err_no_dicts: 'No dictionaries found in ./dictionaries/',
            err_dicts_failed: 'Failed to load dictionaries',
            // Help & Info Modals
            help_title: 'Help',
            help_pw: 'Password Mode: Generates cryptographically random passwords (CSPRNG) and guarantees at least one character from every active set when length allows. Use Confusable or URL / Shell-safe presets to avoid ambiguous characters.',
            help_pp: 'Passphrase Mode: Draws random words uniformly from a wordlist (Diceware). Only random words and the optional random number add entropy; a fixed separator does not.',
            help_analyze: 'Analyze Mode: Audits any password 100% locally in your browser without sending anything to the server.',
            help_entropy: 'Entropy: Measured in bits (H ≈ L × log₂(N), adjusted exactly when all sets are required). Aim for 80+ bits for critical accounts. Click Details to compare fast GPU vs. Argon2/bcrypt.',
            help_shortcuts: 'Shortcuts: Press G to generate, C to copy, or M to switch mode.',
            info_title: 'Information & Sources',
            info_desc: 'NovaPass is an open-source password & passphrase utility built with Python, Flask, Tailwind CSS, and daisyUI.',
            info_wordlists: 'Wordlist Sources',
            info_fr_list: 'French wordlist: Based on the alt Diceware list (7,776 words).',
            info_en_list: 'English wordlist: Official EFF Large Wordlist (7,776 words).',
        },
        fr: {
            mode_password: 'Mot de passe',
            mode_passphrase: 'Passphrase',
            mode_key: 'Clé',
            mode_analyze: 'Analyser',
            preset_standard: 'Standard',
            preset_pin: 'PIN',
            preset_wifi: 'Wi-Fi',
            preset_apikey: 'Clé API',
            preset_diceware: 'Diceware',
            placeholder_password: 'Votre mot de passe apparaîtra ici...',
            btn_copy: 'Copier',
            btn_copied: 'Copié !',
            btn_generate: 'Générer',
            btn_export_csv: 'Exporter CSV',
            btn_export_txt: 'Exporter TXT',
            btn_select_all: 'Tout sélectionner',
            btn_copy_selected: 'Copier la sélection',
            btn_details: 'Détails',
            btn_phonetic: 'Épeler (alphabet OTAN)',
            btn_clear: 'Effacer',
            btn_close: 'Fermer',
            label_length: 'Longueur :',
            label_upper: 'Majuscules (A-Z)',
            label_lower: 'Minuscules (a-z)',
            label_digits: 'Chiffres (0-9)',
            label_symbols: 'Symboles (!@#$)',
            label_exclude: 'Exclure des caractères :',
            preset_confusable: 'Ambigus',
            preset_shell_safe: 'Sûr URL / Shell',
            label_num_words: 'Nombre de mots :',
            label_dictionary: 'Dictionnaire :',
            label_separator: 'Séparateur :',
            label_include_number: 'Ajouter un nombre aléatoire (00-99, +6,6 bits)',
            label_key_format: 'Format :',
            label_key_bits: 'Entropie / Taille de clé :',
            key_fmt_hex: 'Hex (0-9, a-f)',
            key_fmt_base64url: 'Base64URL (sûr URL)',
            key_fmt_uuid: 'UUID v4 (RFC 4122)',
            label_quantity: 'Nombre de mots de passe :',
            label_autoclear: 'Effacer le presse-papiers (30s)',
            detail_pool: 'Alphabet :',
            detail_guarantee: 'Garantie :',
            detail_fast_hash: 'Hash rapide (10¹¹/s) :',
            detail_slow_hash: 'Argon2 / bcrypt (10⁴/s) :',
            guarantee_word: 'Tirage uniforme de mots',
            guarantee_word_num: 'Mots uniformes + nombre à 2 chiffres',
            guarantee_all_sets: 'Les {n} catégories actives garanties',
            guarantee_uniform_chars: 'Tirage uniforme des caractères',
            guarantee_key_uuid: 'RFC 4122 v4 (122 bits aléatoires)',
            guarantee_key_csprng: 'Octets CSPRNG OS purs',
            unit_chars: 'caractères',
            unit_words: 'mots',
            unit_hex: 'hex',
            unit_base64url: 'base64url',
            phonetic_truncated: 'Affichage des {n} premiers caractères.',
            removed_count: '{n} exclus',
            slogan_prefix: 'Des mots de passe',
            slogan_suffix: 'en un clic.',
            slogan_subtitle: 'Créez des mots de passe et phrases de passe robustes, uniques et vérifiés instantanément.',
            slogan_words: ['Sûrs', 'Robustes', 'Uniques', 'Inviolables', 'Privés'],
            slogan_nova_words: ['Quantiques', 'Supernova', 'Cosmiques', 'Stellaires', 'Inviolables'],
            kbd_generate: 'Générer',
            kbd_copy: 'Copier',
            kbd_mode: 'Changer de mode',
            tip_theme: 'Changer de thème',
            tip_lang: 'Changer de langue (FR / EN)',
            tip_github: 'Projet GitHub',
            tip_apidocs: 'Docs API',
            tip_help: 'Aide',
            tip_info: 'Informations & Sources',
            tip_qr: 'Afficher en QR Code',
            tip_toggle_list: 'Afficher la liste des mots de passe',
            // Analyzer
            analyze_badge: '100 % local — jamais envoyé au serveur',
            analyze_label: 'Mot de passe à analyser :',
            analyze_placeholder: 'Saisissez ou collez un mot de passe pour l\'auditer localement...',
            analyze_toggle_vis: 'Afficher / Masquer',
            analyze_empty_hint: 'Saisissez un mot de passe ci-dessus pour inspecter son entropie estimée, la diversité des caractères et les pièges courants — entièrement hors-ligne dans votre navigateur.',
            analyze_cls_upper: 'Majuscules',
            analyze_cls_lower: 'Minuscules',
            analyze_cls_digits: 'Chiffres',
            analyze_cls_symbols: 'Symboles',
            analyze_findings_title: 'Observations :',
            analyze_ok_no_weakness: 'Aucun motif faible évident détecté.',
            analyze_warn_short: 'Longueur courte ({n} car.) — visez au moins 12 caractères.',
            analyze_warn_repeat: 'Caractères répétés détectés (ex. « aaa »).',
            analyze_warn_seq: 'Suite logique ou clavier détectée (ex. 1234, azerty, qwerty).',
            analyze_warn_year: 'Contient une année récente ou un motif de date.',
            analyze_warn_common: 'Contient un terme de mot de passe très courant.',
            analyze_warn_single_class: 'N\'utilise qu\'une seule catégorie de caractères — combinez les types ou allongez.',
            btn_hibp_check: 'Vérifier les fuites connues (HIBP k-Anonymity)',
            hibp_checking: 'Vérification HIBP k-Anonymity...',
            hibp_privacy_note: 'Opt-in · seuls 5 car. du hash SHA-1 sont envoyés',
            hibp_pwned: 'Trouvé {n} fois dans des fuites connues — ne pas utiliser ce mot de passe !',
            hibp_safe: 'Absent des fuites de données connues (Have I Been Pwned).',
            hibp_error: 'Service de vérification des fuites temporairement indisponible.',
            // QR Modal
            qr_title: 'QR Code éphémère',
            qr_wifi_toggle: 'QR Code Wi-Fi (WPA/WPA2)',
            qr_wifi_ssid_placeholder: 'Nom du réseau Wi-Fi (SSID)',
            qr_wifi_hidden: 'Réseau masqué',
            qr_wifi_need_ssid: 'Saisissez un nom de réseau Wi-Fi (SSID) ci-dessus pour générer le QR code Wi-Fi.',
            qr_note: 'Généré 100 % localement dans votre navigateur — jamais envoyé sur le réseau.',
            qr_too_long: 'Mot de passe trop long pour un QR code (max 213 octets).',
            // Strength labels
            str_very_weak: 'Très faible',
            str_weak: 'Faible',
            str_medium: 'Moyen',
            str_strong: 'Fort',
            str_excellent: 'Excellent',
            advice_zero: 'Entropie nulle — une seule combinaison possible existe.',
            advice_very_weak: 'Trop court ou prévisible — à éviter pour tout compte réel.',
            advice_weak: 'Protection basique — augmentez la longueur ou ajoutez des catégories.',
            advice_medium: 'Correct au quotidien ; visez 80+ bits pour les comptes sensibles.',
            advice_strong: 'Fort — adapté aux e-mails, banques et comptes principaux.',
            advice_excellent: 'Excellent — résiste même aux attaques hors-ligne massives.',
            time_instantly: '~ instantanément',
            time_centuries: '~ des siècles',
            time_to_crack: '~ {n} {unit}',
            unit_minute: 'minute',
            unit_minutes: 'minutes',
            unit_hour: 'heure',
            unit_hours: 'heures',
            unit_day: 'jour',
            unit_days: 'jours',
            unit_year: 'an',
            unit_years: 'ans',
            // Toasts & Errors
            toast_copied: 'Copié dans le presse-papiers',
            toast_copied_autoclear: 'Copié — presse-papiers effacé dans 30s',
            toast_clipboard_cleared: 'Presse-papiers effacé automatiquement',
            toast_copied_one: '1 mot de passe copié',
            toast_copied_many: '{n} mots de passe copiés',
            toast_theme_dark: 'Thème sombre',
            toast_theme_light: 'Thème clair',
            toast_lang: 'Langue : Français',
            toast_nova_on: 'Mode Nova débloqué — Aurore cosmique activée !',
            toast_nova_off: 'Retour au mode NovaPass classique.',
            toast_konami_pp: 'Correct Horse Battery Staple — xkcd #936',
            toast_konami_pw: 'Coffre Konami débloqué — Entropie CSPRNG 100 % pure !',
            toast_wink_42: '42 — La réponse sur la vie, l\'univers et la sécurité.',
            toast_wink_1024: '1024 caractères — Prêt à sécuriser l\'Étoile de la Mort.',
            toast_wink_20w: '20 mots — Presque un court roman, totalement incassable.',
            toast_profile: 'Profil appliqué : {name}',
            err_rate_limit: 'Trop de requêtes. Patientez un instant.',
            err_generation: 'Erreur de génération',
            err_no_dicts: 'Aucun dictionnaire trouvé dans ./dictionaries/',
            err_dicts_failed: 'Impossible de charger les dictionnaires',
            // Help & Info Modals
            help_title: 'Aide',
            help_pw: 'Mode Mot de passe : Génère des mots de passe cryptographiquement aléatoires (CSPRNG) et garantit au moins un caractère de chaque catégorie active. Utilisez les présets Ambigus ou Sûr URL / Shell pour éviter les caractères problématiques.',
            help_pp: 'Mode Passphrase : Tire des mots aléatoires uniformément dans un dictionnaire (Diceware). Seuls les mots aléatoires et le nombre optionnel ajoutent de l\'entropie ; un séparateur fixe n\'en ajoute pas.',
            help_analyze: 'Mode Analyser : Audite n\'importe quel mot de passe 100 % localement dans votre navigateur sans rien envoyer au serveur.',
            help_entropy: 'Entropie : Mesurée en bits (H ≈ L × log₂(N), ajustée exactement lorsque toutes les catégories sont garanties). Visez 80+ bits pour les comptes critiques. Cliquez sur Détails pour comparer GPU rapide vs Argon2/bcrypt.',
            help_shortcuts: 'Raccourcis : G pour générer, C pour copier, M pour changer de mode.',
            info_title: 'Informations & Sources',
            info_desc: 'NovaPass est un utilitaire open-source de mots de passe et passphrases conçu avec Python, Flask, Tailwind CSS et daisyUI.',
            info_wordlists: 'Sources des dictionnaires',
            info_fr_list: 'Liste française : basée sur la liste alt Diceware (7 776 mots).',
            info_en_list: 'Liste anglaise : liste officielle EFF Large Wordlist (7 776 mots).',
        },
    };

    const detectLang = () => {
        try {
            const saved = window.localStorage.getItem(STORAGE_KEY);
            if (saved === 'fr' || saved === 'en') return saved;
        } catch {
            // ignore storage restrictions
        }
        const browserLang = (navigator.language || 'en').toLowerCase();
        return browserLang.startsWith('fr') ? 'fr' : 'en';
    };

    let currentLang = detectLang();
    document.documentElement.lang = currentLang;

    const t = (key, params = null) => {
        const dict = MESSAGES[currentLang] || MESSAGES.en;
        let val = dict[key] !== undefined ? dict[key] : MESSAGES.en[key];
        if (typeof val !== 'string' || !params) return val;
        return val.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
    };

    const STRENGTH_MAP = {
        'Very Weak': 'str_very_weak',
        'Weak': 'str_weak',
        'Medium': 'str_medium',
        'Strong': 'str_strong',
        'Excellent': 'str_excellent',
    };

    const translateStrength = (englishLabel) => {
        const key = STRENGTH_MAP[englishLabel];
        return key ? t(key) : englishLabel;
    };

    const translateAdvice = (entropy, isEmpty = false) => {
        if (isEmpty) return '';
        if (entropy <= 0) return t('advice_zero');
        if (entropy < 40) return t('advice_very_weak');
        if (entropy < 60) return t('advice_weak');
        if (entropy < 80) return t('advice_medium');
        if (entropy < 100) return t('advice_strong');
        return t('advice_excellent');
    };

    const translateTime = (rawTime) => {
        if (!rawTime) return '';
        if (rawTime.includes('instantly')) return t('time_instantly');
        if (rawTime.includes('centuries')) return t('time_centuries');
        const match = rawTime.match(/~\s*(\d+)\s+(minute|minutes|hour|hours|day|days|year|years)/);
        if (!match) return rawTime;
        return t('time_to_crack', { n: match[1], unit: t(`unit_${match[2]}`) });
    };

    const applyToDom = () => {
        document.documentElement.lang = currentLang;
        document.querySelectorAll('[data-i18n]').forEach((el) => {
            const key = el.getAttribute('data-i18n');
            const translated = t(key);
            if (typeof translated === 'string') {
                el.textContent = translated;
            }
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
            const key = el.getAttribute('data-i18n-placeholder');
            const translated = t(key);
            if (typeof translated === 'string') {
                el.setAttribute('placeholder', translated);
            }
        });
        document.querySelectorAll('[data-i18n-tip]').forEach((el) => {
            const key = el.getAttribute('data-i18n-tip');
            const translated = t(key);
            if (typeof translated === 'string') {
                el.setAttribute('data-tip', translated);
            }
        });
        document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
            const key = el.getAttribute('data-i18n-aria');
            const translated = t(key);
            if (typeof translated === 'string') {
                el.setAttribute('aria-label', translated);
            }
        });
    };

    window.NovaPassI18n = {
        getLang: () => currentLang,
        setLang: (lang) => {
            if (lang !== 'fr' && lang !== 'en') return currentLang;
            currentLang = lang;
            try {
                window.localStorage.setItem(STORAGE_KEY, lang);
            } catch {
                // ignore
            }
            applyToDom();
            return currentLang;
        },
        toggle: () => window.NovaPassI18n.setLang(currentLang === 'fr' ? 'en' : 'fr'),
        t,
        translateStrength,
        translateAdvice,
        translateTime,
        applyToDom,
    };
})();
