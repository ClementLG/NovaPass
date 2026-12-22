document.addEventListener('DOMContentLoaded', () => {
    const i18n = window.NovaPassI18n || {
        getLang: () => 'en',
        toggle: () => 'en',
        t: (k) => k,
        translateStrength: (s) => s,
        translateAdvice: () => '',
        translateTime: (s) => s,
        applyToDom: () => {},
    };
    const t = (key, params) => i18n.t(key, params);

    // --- Selectors ---
    const passwordDisplay = document.getElementById('password-display');
    if (!passwordDisplay) return;

    const tabPassword = document.getElementById('tab-password');
    const tabPassphrase = document.getElementById('tab-passphrase');
    const tabAnalyze = document.getElementById('tab-analyze');
    const generatorView = document.getElementById('generator-view');
    const analyzePanel = document.getElementById('analyze-panel');
    const quickPresets = document.getElementById('quick-presets');

    const passwordDropdown = document.getElementById('password-dropdown');
    const passwordListDropdown = document.getElementById('password-list-dropdown');
    const dropdownToggleButton = document.getElementById('dropdown-toggle-button');
    const qrButton = document.getElementById('qr-button');
    const qrModal = document.getElementById('qr_modal');
    const qrContainer = document.getElementById('qr-container');
    const copyButton = document.getElementById('copy-button');
    const copyButtonText = document.getElementById('copy-button-text');

    const strengthBar = document.getElementById('strength-bar');
    const strengthText = document.getElementById('strength-text');
    const strengthEntropy = document.getElementById('strength-entropy');
    const strengthTime = document.getElementById('strength-time');
    const strengthWarning = document.getElementById('strength-warning');
    const entropyDetailsToggle = document.getElementById('entropy-details-toggle');
    const entropyDetailsPanel = document.getElementById('entropy-details-panel');
    const entropyAdvice = document.getElementById('entropy-advice');
    const entropyPool = document.getElementById('entropy-pool');
    const entropyGuarantee = document.getElementById('entropy-guarantee');
    const entropyFastTime = document.getElementById('entropy-fast-time');
    const entropySlowTime = document.getElementById('entropy-slow-time');

    const vaultLogoBtn = document.getElementById('vault-logo-btn');
    const langToggleBtn = document.getElementById('lang-toggle-btn');
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const themeIconSun = document.getElementById('theme-icon-sun');
    const themeIconMoon = document.getElementById('theme-icon-moon');
    const novaToast = document.getElementById('nova-toast');
    const sparkLayer = document.getElementById('spark-layer');

    const passwordOptions = document.getElementById('password-options');
    const passphraseOptions = document.getElementById('passphrase-options');
    const lengthSlider = document.getElementById('length-slider');
    const lengthInput = document.getElementById('length-input');
    const ppLengthSlider = document.getElementById('pp-length-slider');
    const ppLengthInput = document.getElementById('pp-length-input');
    const dictionarySelect = document.getElementById('dictionary-select');
    const passphraseSeparatorInput = document.getElementById('passphrase-separator-input');
    const passphraseNumberToggle = document.getElementById('passphrase-number-toggle');
    const helpIcon = document.getElementById('help-icon');
    const infoIcon = document.getElementById('info-icon');
    const helpModal = document.getElementById('help_modal');
    const infoModal = document.getElementById('info_modal');
    const excludeConfusableToggle = document.getElementById('exclude-confusable-toggle');
    const excludeShellToggle = document.getElementById('exclude-shell-toggle');
    const excludeInput = document.getElementById('exclude-input');
    const excludeCountEl = document.getElementById('exclude-count');
    const clearExcludeBtn = document.getElementById('clear-exclude-btn');
    const quantityInput = document.getElementById('quantity-input');
    const exportCsvButton = document.getElementById('export-csv-button');
    const passwordListItems = document.getElementById('password-list-items');
    const selectAllPasswords = document.getElementById('select-all-passwords');
    const copySelectedButton = document.getElementById('copy-selected-button');

    // Analyzer selectors
    const analyzeInput = document.getElementById('analyze-input');
    const analyzeToggleVis = document.getElementById('analyze-toggle-vis');
    const analyzeEyeShow = document.getElementById('analyze-eye-show');
    const analyzeEyeHide = document.getElementById('analyze-eye-hide');
    const analyzeEmptyHint = document.getElementById('analyze-empty-hint');
    const analyzeResults = document.getElementById('analyze-results');
    const analyzeBar = document.getElementById('analyze-bar');
    const analyzeText = document.getElementById('analyze-text');
    const analyzeEntropy = document.getElementById('analyze-entropy');
    const analyzeTime = document.getElementById('analyze-time');
    const analyzeAdvice = document.getElementById('analyze-advice');
    const analyzePool = document.getElementById('analyze-pool');
    const analyzeSlowTime = document.getElementById('analyze-slow-time');
    const analyzeFindings = document.getElementById('analyze-findings');
    const analyzeClsUpper = document.getElementById('analyze-cls-upper');
    const analyzeClsLower = document.getElementById('analyze-cls-lower');
    const analyzeClsDigits = document.getElementById('analyze-cls-digits');
    const analyzeClsSymbols = document.getElementById('analyze-cls-symbols');

    let currentMode = 'password'; // 'password' | 'passphrase' | 'analyze'
    let currentPassword = '';
    let currentStrength = null;
    let generatedPasswords = [];
    let hasError = false;
    let currentFetchController = null;
    let fetchSequence = 0;
    let fetchDebounceTimer = null;
    let lastThrottledFetch = 0;
    let copyButtonTimeout = null;
    let copySelectedTimeout = null;
    let copyFlashTimeout = null;
    let toastTimeout = null;
    let novaModeActive = false;
    let lastWinkKey = '';

    // --- UI Feedback Helpers ---
    const showToast = (message, durationMs = 2400) => {
        if (!novaToast) return;
        novaToast.textContent = message;
        novaToast.classList.add('nova-toast-visible');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            novaToast.classList.remove('nova-toast-visible');
        }, durationMs);
    };

    const triggerSparkBurst = () => {
        if (!sparkLayer) return;
        sparkLayer.innerHTML = '';
        for (let i = 1; i <= 12; i++) {
            const spark = document.createElement('span');
            spark.className = `nova-spark nova-spark-${i}`;
            sparkLayer.appendChild(spark);
        }
        setTimeout(() => {
            sparkLayer.innerHTML = '';
        }, 1050);
    };

    const flashPasswordDisplay = () => {
        passwordDisplay.classList.remove('copy-flash');
        void passwordDisplay.offsetWidth;
        passwordDisplay.classList.add('copy-flash');
        clearTimeout(copyFlashTimeout);
        copyFlashTimeout = setTimeout(() => {
            passwordDisplay.classList.remove('copy-flash');
        }, 550);
    };

    const syncThemeIcons = () => {
        if (!themeToggleBtn || !themeIconSun || !themeIconMoon || !window.NovaPassTheme) return;
        const isDark = window.NovaPassTheme.getCurrent() === window.NovaPassTheme.DARK_THEME;
        themeIconSun.classList.toggle('hidden', !isDark);
        themeIconMoon.classList.toggle('hidden', isDark);
    };

    const syncLangButton = () => {
        if (langToggleBtn) {
            langToggleBtn.textContent = i18n.getLang().toUpperCase();
        }
    };

    // --- Character-Type Color Coding (Safe DOM Rendering, Zero innerHTML) ---
    const classifyChar = (ch) => {
        if (ch >= '0' && ch <= '9') return 'char-digit';
        if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch.toLowerCase() !== ch.toUpperCase()) {
            return 'char-letter';
        }
        return 'char-symbol';
    };

    const renderColoredText = (container, text, isErrorOrPlaceholder = false) => {
        container.innerHTML = '';
        if (!text) {
            const ph = document.createElement('span');
            ph.className = 'char-placeholder';
            ph.textContent = t('placeholder_password');
            container.appendChild(ph);
            container.classList.remove('is-overflowing');
            return;
        }
        if (isErrorOrPlaceholder) {
            const span = document.createElement('span');
            span.className = 'text-error text-sm font-sans';
            span.textContent = text;
            container.appendChild(span);
            container.classList.remove('is-overflowing');
            return;
        }

        const frag = document.createDocumentFragment();
        let currentClass = '';
        let buffer = '';
        const flush = () => {
            if (!buffer) return;
            const span = document.createElement('span');
            span.className = currentClass;
            span.textContent = buffer;
            frag.appendChild(span);
            buffer = '';
        };
        for (const ch of text) {
            const cls = classifyChar(ch);
            if (cls !== currentClass) {
                flush();
                currentClass = cls;
            }
            buffer += ch;
        }
        flush();
        container.appendChild(frag);
        container.classList.toggle('is-overflowing', text.length > 26);
    };

    const setDisplayedPassword = (text, isError = false) => {
        currentPassword = isError ? '' : text;
        renderColoredText(passwordDisplay, text, isError);
    };

    // --- Fetch Scheduling ---
    const scheduleFetchPassword = (delayMs = 80) => {
        clearTimeout(fetchDebounceTimer);
        fetchDebounceTimer = setTimeout(() => {
            fetchPassword();
        }, delayMs);
    };

    const throttleFetchPassword = (intervalMs = 60) => {
        const now = Date.now();
        const remaining = intervalMs - (now - lastThrottledFetch);
        if (remaining <= 0) {
            lastThrottledFetch = now;
            fetchPassword();
        } else {
            clearTimeout(fetchDebounceTimer);
            fetchDebounceTimer = setTimeout(() => {
                lastThrottledFetch = Date.now();
                fetchPassword();
            }, remaining);
        }
    };

    // --- Exclusion Presets ---
    const confusableChars = "iIlL1oO0|";
    const shellUnsafeChars = "$%&();[]{}|^~?";

    const syncExclusionPresets = () => {
        const current = excludeInput.value;
        excludeConfusableToggle.checked = confusableChars.split('').every(ch => current.includes(ch));
        if (excludeShellToggle) {
            excludeShellToggle.checked = shellUnsafeChars.split('').every(ch => current.includes(ch));
        }
        if (clearExcludeBtn) {
            clearExcludeBtn.classList.toggle('hidden', current.length === 0);
        }
    };

    const applyExclusionPreset = (presetChars, isEnabled) => {
        const currentExcludes = excludeInput.value.split('');
        const preset = presetChars.split('');
        const otherPresetChars = presetChars === confusableChars
            ? (excludeShellToggle && excludeShellToggle.checked ? shellUnsafeChars : '')
            : (excludeConfusableToggle.checked ? confusableChars : '');

        let nextExcludes;
        if (isEnabled) {
            nextExcludes = [...new Set([...currentExcludes, ...preset])];
        } else {
            nextExcludes = currentExcludes.filter(ch => !preset.includes(ch) || otherPresetChars.includes(ch));
        }
        excludeInput.value = nextExcludes.join('');
        syncExclusionPresets();
        fetchPassword();
    };

    // --- Dropdown Helpers ---
    const setDropdownOpen = (isOpen) => {
        const canOpen = isOpen && generatedPasswords.length > 1 && !hasError;
        passwordListDropdown.classList.toggle('hidden', !canOpen);
        dropdownToggleButton.setAttribute('aria-expanded', String(canOpen));
    };

    const setMultiPasswordControlsVisible = (visible) => {
        dropdownToggleButton.classList.toggle('hidden', !visible);
        copyButton.classList.toggle('rounded-r-single', !visible);
        exportCsvButton.classList.toggle('hidden', !visible);
        if (!visible) {
            setDropdownOpen(false);
        }
    };

    const syncSelectAllState = () => {
        const checkboxes = Array.from(passwordListItems.querySelectorAll('.password-checkbox'));
        if (checkboxes.length === 0) {
            selectAllPasswords.checked = false;
            selectAllPasswords.indeterminate = false;
            return;
        }
        const checkedCount = checkboxes.filter(cb => cb.checked).length;
        selectAllPasswords.checked = checkedCount === checkboxes.length;
        selectAllPasswords.indeterminate = checkedCount > 0 && checkedCount < checkboxes.length;
    };

    // --- Clipboard Helper (supports both HTTPS and HTTP fallback) ---
    const copyTextToClipboard = async (text) => {
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                return;
            } catch {
                // Fall through to legacy textarea fallback if clipboard API rejects
            }
        }
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.className = 'clipboard-helper';
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, text.length);
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!copied) {
            throw new Error('Fallback clipboard copy failed.');
        }
    };

    // --- Slider / Number Input Synchronization ---
    const bindSliderAndInput = (slider, input) => {
        const min = parseInt(input.min, 10);
        const inputMax = parseInt(input.max, 10);
        const sliderMin = parseInt(slider.min, 10);
        const sliderMax = parseInt(slider.max, 10);

        slider.addEventListener('input', (e) => {
            input.value = e.target.value;
            throttleFetchPassword();
        });

        input.addEventListener('input', (e) => {
            const raw = e.target.value.trim();
            if (raw === '') return;
            let value = parseInt(raw, 10);
            if (Number.isNaN(value)) return;
            if (value > inputMax) {
                value = inputMax;
                e.target.value = inputMax;
            }
            if (value < min) {
                slider.value = sliderMin;
                return;
            }
            slider.value = Math.min(Math.max(value, sliderMin), sliderMax);
            scheduleFetchPassword();
        });

        const clampOnCommit = () => {
            const raw = input.value.trim();
            let value = parseInt(raw, 10);
            if (Number.isNaN(value) || value < min) {
                value = min;
            } else if (value > inputMax) {
                value = inputMax;
            }
            const nextValue = String(value);
            if (raw !== nextValue) {
                input.value = nextValue;
                slider.value = Math.min(Math.max(value, sliderMin), sliderMax);
                fetchPassword();
            }
        };

        input.addEventListener('change', clampOnCommit);
        input.addEventListener('blur', clampOnCommit);
    };

    bindSliderAndInput(lengthSlider, lengthInput);
    bindSliderAndInput(ppLengthSlider, ppLengthInput);

    // --- 3-Mode Switching ---
    const setMode = (mode, shouldFetch = true) => {
        currentMode = mode;
        const tabs = [
            [tabPassword, 'password'],
            [tabPassphrase, 'passphrase'],
            [tabAnalyze, 'analyze'],
        ];
        tabs.forEach(([btn, key]) => {
            if (!btn) return;
            const active = key === mode;
            btn.setAttribute('aria-selected', String(active));
            btn.classList.toggle('mode-tab-active', active);
            btn.classList.toggle('opacity-75', !active);
        });

        const isAnalyze = mode === 'analyze';
        if (generatorView) generatorView.classList.toggle('hidden', isAnalyze);
        if (analyzePanel) analyzePanel.classList.toggle('hidden', !isAnalyze);
        if (!isAnalyze) {
            const isPassphrase = mode === 'passphrase';
            passwordOptions.classList.toggle('hidden', isPassphrase);
            passphraseOptions.classList.toggle('hidden', !isPassphrase);
            if (shouldFetch) fetchPassword();
        } else if (analyzeInput) {
            runLocalAnalysis();
        }
    };

    // --- 1-Click Quick Profiles ---
    const applyQuickProfile = (presetName) => {
        const setSliderPair = (slider, input, val) => {
            input.value = String(val);
            const sMin = parseInt(slider.min, 10);
            const sMax = parseInt(slider.max, 10);
            slider.value = String(Math.min(Math.max(val, sMin), sMax));
        };

        const setToggles = (u, l, d, s) => {
            document.getElementById('option-upper').checked = u;
            document.getElementById('option-lower').checked = l;
            document.getElementById('option-digits').checked = d;
            document.getElementById('option-symbols').checked = s;
        };

        if (presetName === 'standard') {
            setSliderPair(lengthSlider, lengthInput, 16);
            setToggles(true, true, true, true);
            excludeInput.value = '';
            syncExclusionPresets();
            setMode('password', true);
            showToast(t('toast_profile', { name: t('preset_standard') }), 1800);
        } else if (presetName === 'pin') {
            setSliderPair(lengthSlider, lengthInput, 6);
            setToggles(false, false, true, false);
            excludeInput.value = '';
            syncExclusionPresets();
            setMode('password', true);
            showToast(t('toast_profile', { name: t('preset_pin') }), 1800);
        } else if (presetName === 'wifi') {
            setSliderPair(lengthSlider, lengthInput, 24);
            setToggles(true, true, true, true);
            excludeInput.value = confusableChars;
            syncExclusionPresets();
            setMode('password', true);
            showToast(t('toast_profile', { name: t('preset_wifi') }), 1800);
        } else if (presetName === 'apikey') {
            setSliderPair(lengthSlider, lengthInput, 40);
            setToggles(true, true, true, false);
            excludeInput.value = '';
            syncExclusionPresets();
            setMode('password', true);
            showToast(t('toast_profile', { name: t('preset_apikey') }), 1800);
        } else if (presetName === 'diceware') {
            setSliderPair(ppLengthSlider, ppLengthInput, 6);
            passphraseSeparatorInput.value = '-';
            if (passphraseNumberToggle) passphraseNumberToggle.checked = true;
            setMode('passphrase', true);
            showToast(t('toast_profile', { name: t('preset_diceware') }), 1800);
        }
    };

    // --- Strength & Educational Breakdown ---
    const updateStrengthIndicator = (strength) => {
        currentStrength = strength;
        strengthBar.classList.remove('progress-error', 'progress-warning', 'progress-info', 'progress-success');
        if (!strength || !strength.text) {
            strengthBar.value = 0;
            strengthText.textContent = '';
            if (strengthEntropy) strengthEntropy.textContent = '';
            strengthTime.textContent = '';
            if (strengthWarning) {
                const warnList = strength && Array.isArray(strength.warnings) ? strength.warnings : [];
                strengthWarning.textContent = warnList.join(' ');
                strengthWarning.classList.toggle('hidden', warnList.length === 0);
            }
            if (excludeCountEl) excludeCountEl.textContent = '';
            if (entropyAdvice) entropyAdvice.textContent = '';
            if (entropyPool) entropyPool.textContent = '';
            if (entropyGuarantee) entropyGuarantee.textContent = '';
            if (entropyFastTime) entropyFastTime.textContent = '';
            if (entropySlowTime) entropySlowTime.textContent = '';
            return;
        }

        strengthBar.value = Math.min(Math.max(strength.entropy, 2), strengthBar.max);
        strengthText.textContent = i18n.translateStrength(strength.text);
        if (strengthEntropy) strengthEntropy.textContent = `· ${strength.entropy} bits`;
        strengthTime.textContent = i18n.translateTime(strength.time_to_crack);
        if (strength.entropy < 40) {
            strengthBar.classList.add('progress-error');
        } else if (strength.entropy < 80) {
            strengthBar.classList.add('progress-warning');
        } else {
            strengthBar.classList.add('progress-success');
        }

        const warnings = Array.isArray(strength.warnings) ? strength.warnings : [];
        if (strengthWarning) {
            strengthWarning.textContent = warnings.join(' ');
            strengthWarning.classList.toggle('hidden', warnings.length === 0);
        }

        if (excludeCountEl) {
            const removed = strength.excluded_count || 0;
            excludeCountEl.textContent = removed > 0 ? t('removed_count', { n: removed }) : '';
        }

        if (entropyAdvice) {
            entropyAdvice.textContent = i18n.translateAdvice(strength.entropy) || strength.advice || '';
        }
        if (entropyPool) {
            const unitKey = strength.pool_unit === 'words' ? 'unit_words' : 'unit_chars';
            const locale = i18n.getLang() === 'fr' ? 'fr-FR' : 'en-US';
            const sizeStr = typeof strength.pool_size === 'number'
                ? strength.pool_size.toLocaleString(locale)
                : '?';
            const removedSuffix = strength.excluded_count > 0 ? ` (-${strength.excluded_count})` : '';
            entropyPool.textContent = `${sizeStr} ${t(unitKey)}${removedSuffix}`;
        }
        if (entropyGuarantee) {
            if (strength.pool_unit === 'words') {
                entropyGuarantee.textContent = strength.include_number
                    ? t('guarantee_word_num')
                    : t('guarantee_word');
            } else if (strength.required_all_sets) {
                entropyGuarantee.textContent = t('guarantee_all_sets', { n: strength.active_sets });
            } else {
                entropyGuarantee.textContent = t('guarantee_uniform_chars');
            }
        }
        if (entropyFastTime) {
            entropyFastTime.textContent = i18n.translateTime(strength.time_to_crack || '');
        }
        if (entropySlowTime) {
            entropySlowTime.textContent = i18n.translateTime(strength.time_to_crack_slow || strength.time_to_crack || '');
        }
    };

    const getValidatedQuantity = () => {
        const min = parseInt(quantityInput.min, 10) || 1;
        const max = parseInt(quantityInput.max, 10) || 100;
        const parsed = parseInt(quantityInput.value, 10);
        if (Number.isNaN(parsed)) return min;
        return Math.min(Math.max(parsed, min), max);
    };

    const renderPasswordList = (items) => {
        passwordListItems.innerHTML = '';
        selectAllPasswords.checked = true;
        selectAllPasswords.indeterminate = false;

        items.forEach((p) => {
            const row = document.createElement('div');
            row.className = 'flex items-center p-2 gap-2 hover:bg-base-300 rounded';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'password-checkbox checkbox checkbox-primary checkbox-sm shrink-0';
            checkbox.checked = true;
            checkbox.dataset.password = p.password;
            checkbox.addEventListener('change', syncSelectAllState);

            const textSpan = document.createElement('span');
            textSpan.className = 'text-sm font-mono break-all cursor-pointer flex-1 text-left min-w-0';
            renderColoredText(textSpan, p.password, false);
            textSpan.addEventListener('click', () => {
                setDisplayedPassword(p.password, false);
                updateStrengthIndicator(p.strength);
            });

            row.appendChild(checkbox);
            row.appendChild(textSpan);
            passwordListItems.appendChild(row);
        });
    };

    const showErrorState = (message, strength = null) => {
        hasError = true;
        generatedPasswords = [];
        setDisplayedPassword(message, true);
        updateStrengthIndicator(strength);
        passwordListItems.innerHTML = '';
        setMultiPasswordControlsVisible(false);
    };

    const fetchPassword = async () => {
        clearTimeout(fetchDebounceTimer);
        if (currentMode === 'analyze') return;
        const isPassphrase = currentMode === 'passphrase';
        const activeLengthInput = isPassphrase ? ppLengthInput : lengthInput;
        const lengthVal = parseInt(activeLengthInput.value, 10);
        if (Number.isNaN(lengthVal) || lengthVal < 1) {
            return;
        }

        const options = {
            mode: isPassphrase ? 'passphrase' : 'password',
            quantity: getValidatedQuantity(),
            length: lengthVal,
        };

        if (isPassphrase) {
            options.separator = passphraseSeparatorInput.value;
            options.dictionary = dictionarySelect.value;
            options.include_number = Boolean(passphraseNumberToggle && passphraseNumberToggle.checked);
        } else {
            options.upper = document.getElementById('option-upper').checked;
            options.lower = document.getElementById('option-lower').checked;
            options.digits = document.getElementById('option-digits').checked;
            options.symbols = document.getElementById('option-symbols').checked;
            options.exclude_chars = excludeInput.value;
        }

        if (currentFetchController) {
            currentFetchController.abort();
        }
        currentFetchController = new AbortController();
        const requestId = ++fetchSequence;

        try {
            const response = await fetch('/api/generate', {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(options),
                signal: currentFetchController.signal,
            });
            const data = await response.json().catch(() => null);

            if (requestId !== fetchSequence) {
                return;
            }

            if (response.status === 429) {
                showErrorState(t('err_rate_limit'));
                return;
            }

            if (!response.ok) {
                showErrorState(data && data.error ? `Error: ${data.error}` : t('err_generation'));
                return;
            }

            if (Array.isArray(data) && data.length > 0) {
                if (data[0].error) {
                    showErrorState(data[0].password || t('err_generation'), data[0].strength || null);
                    return;
                }

                hasError = false;
                generatedPasswords = data;
                setDisplayedPassword(data[0].password, false);
                updateStrengthIndicator(data[0].strength);
                checkContextualWink(isPassphrase, lengthVal);

                if (data.length > 1) {
                    renderPasswordList(data);
                    setMultiPasswordControlsVisible(true);
                } else {
                    passwordListItems.innerHTML = '';
                    setMultiPasswordControlsVisible(false);
                }
            } else {
                showErrorState(t('err_generation'));
            }
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
            console.error('Error generating password:', error);
            if (requestId === fetchSequence) {
                showErrorState(t('err_generation'));
            }
        }
    };

    // --- 100% Local Password Analyzer (Zero Network Requests) ---
    const COMMON_TERMS = [
        'password', 'motdepasse', 'admin', 'qwerty', 'azerty', 'letmein',
        'welcome', 'iloveyou', '123456', '000000', 'soleil', 'bonjour', 'dragon', 'root',
    ];
    const KEYBOARD_SEQS = [
        'abcdefghijklmnopqrstuvwxyz',
        '01234567890',
        'qwertyuiop',
        'asdfghjkl',
        'zxcvbnm',
        'azertyuiop',
        'qsdfghjklm',
        'wxcvbn',
    ];

    const hasSequentialPattern = (pwd) => {
        const lower = pwd.toLowerCase();
        if (lower.length < 4) return false;
        for (const seq of KEYBOARD_SEQS) {
            const rev = seq.split('').reverse().join('');
            for (let i = 0; i <= lower.length - 4; i++) {
                const sub = lower.slice(i, i + 4);
                if (seq.includes(sub) || rev.includes(sub)) return true;
            }
        }
        return false;
    };

    const formatLocalDuration = (entropy, guessesPerSec) => {
        if (entropy <= 0) return t('time_instantly');
        if (entropy > 128) return t('time_centuries');
        const seconds = Math.pow(2, entropy - 1) / guessesPerSec;
        if (seconds < 60) return t('time_instantly');
        const minutes = Math.round(seconds / 60);
        if (minutes < 60) return t('time_to_crack', { n: minutes, unit: t(minutes === 1 ? 'unit_minute' : 'unit_minutes') });
        const hours = Math.round(seconds / 3600);
        if (hours < 24) return t('time_to_crack', { n: hours, unit: t(hours === 1 ? 'unit_hour' : 'unit_hours') });
        const days = Math.round(seconds / 86400);
        if (days < 365) return t('time_to_crack', { n: days, unit: t(days === 1 ? 'unit_day' : 'unit_days') });
        const years = Math.round(seconds / 31536000);
        if (years < 100) return t('time_to_crack', { n: years, unit: t(years === 1 ? 'unit_year' : 'unit_years') });
        return t('time_centuries');
    };

    const runLocalAnalysis = () => {
        if (!analyzeInput || !analyzeResults || !analyzeEmptyHint) return;
        const pwd = analyzeInput.value;
        if (!pwd) {
            analyzeResults.classList.add('hidden');
            analyzeEmptyHint.classList.remove('hidden');
            return;
        }
        analyzeEmptyHint.classList.add('hidden');
        analyzeResults.classList.remove('hidden');

        const hasUpper = /[A-Z]/.test(pwd);
        const hasLower = /[a-z]/.test(pwd);
        const hasDigits = /[0-9]/.test(pwd);
        const hasSymbols = /[^A-Za-z0-9]/.test(pwd);

        let pool = 0;
        if (hasUpper) pool += 26;
        if (hasLower) pool += 26;
        if (hasDigits) pool += 10;
        if (hasSymbols) pool += 32;
        if (pool === 0) pool = 1;

        const activeCount = [hasUpper, hasLower, hasDigits, hasSymbols].filter(Boolean).length;
        const uniqueChars = new Set(pwd).size;
        let entropy = uniqueChars <= 1 ? 0 : pwd.length * Math.log2(pool);

        const findings = [];
        if (pwd.length < 12) {
            findings.push(t('analyze_warn_short', { n: pwd.length }));
        }
        if (activeCount <= 1) {
            findings.push(t('analyze_warn_single_class'));
        }
        if (/(.)\1{2,}/.test(pwd)) {
            findings.push(t('analyze_warn_repeat'));
            entropy *= 0.8;
        }
        if (hasSequentialPattern(pwd)) {
            findings.push(t('analyze_warn_seq'));
            entropy *= 0.72;
        }
        if (/(?:19|20)\d{2}/.test(pwd)) {
            findings.push(t('analyze_warn_year'));
            entropy = Math.max(0, entropy - 10);
        }
        const lowerPwd = pwd.toLowerCase();
        if (COMMON_TERMS.some(term => lowerPwd.includes(term))) {
            findings.push(t('analyze_warn_common'));
            entropy = Math.min(entropy * 0.45, 32);
        }

        entropy = Math.max(0, Math.round(entropy * 10) / 10);

        let strengthKey = 'str_excellent';
        if (entropy < 40) strengthKey = 'str_very_weak';
        else if (entropy < 60) strengthKey = 'str_weak';
        else if (entropy < 80) strengthKey = 'str_medium';
        else if (entropy < 100) strengthKey = 'str_strong';

        analyzeBar.classList.remove('progress-error', 'progress-warning', 'progress-success');
        analyzeBar.value = Math.min(Math.max(entropy, 2), analyzeBar.max);
        if (entropy < 40) analyzeBar.classList.add('progress-error');
        else if (entropy < 80) analyzeBar.classList.add('progress-warning');
        else analyzeBar.classList.add('progress-success');

        analyzeText.textContent = t(strengthKey);
        analyzeEntropy.textContent = `· ${entropy} bits`;
        analyzeTime.textContent = formatLocalDuration(entropy, 1e11);
        analyzeAdvice.textContent = i18n.translateAdvice(entropy);
        analyzePool.textContent = `${pool} ${t('unit_chars')} (${pwd.length} len)`;
        analyzeSlowTime.textContent = formatLocalDuration(entropy, 1e4);

        const setPill = (el, active) => {
            if (!el) return;
            el.classList.toggle('opacity-50', !active);
            el.classList.toggle('bg-primary/20', active);
            el.classList.toggle('font-semibold', active);
        };
        setPill(analyzeClsUpper, hasUpper);
        setPill(analyzeClsLower, hasLower);
        setPill(analyzeClsDigits, hasDigits);
        setPill(analyzeClsSymbols, hasSymbols);

        analyzeFindings.innerHTML = '';
        const listToRender = findings.length > 0 ? findings : [t('analyze_ok_no_weakness')];
        listToRender.forEach((msg) => {
            const li = document.createElement('li');
            li.textContent = msg;
            analyzeFindings.appendChild(li);
        });
    };

    // --- Ephemeral Local QR Modal ---
    const openQrModal = () => {
        if (!qrModal || !qrContainer || hasError || !currentPassword) return;
        qrContainer.innerHTML = '';
        const svg = window.NovaPassQR ? window.NovaPassQR.createSvgElement(currentPassword) : null;
        if (svg) {
            qrContainer.appendChild(svg);
        } else {
            const msg = document.createElement('p');
            msg.className = 'text-sm text-warning';
            msg.textContent = t('qr_too_long');
            qrContainer.appendChild(msg);
        }
        qrModal.showModal();
    };

    if (qrModal && qrContainer) {
        qrModal.addEventListener('close', () => {
            qrContainer.innerHTML = '';
        });
    }

    // --- CSV Export ---
    const escapeCsvField = (value) => {
        let str = String(value ?? '');
        if (/^[=+\-@\t\r]/.test(str)) {
            str = `'${str}`;
        }
        return `"${str.replace(/"/g, '""')}"`;
    };

    const exportToCsv = () => {
        if (hasError || generatedPasswords.length === 0) return;
        const headers = "Password,Strength,Time to Crack,Entropy\n";
        const rows = generatedPasswords.map(p => [
            escapeCsvField(p.password),
            escapeCsvField(p.strength ? p.strength.text : ''),
            escapeCsvField(p.strength ? p.strength.time_to_crack : ''),
            escapeCsvField(p.strength ? p.strength.entropy : 0),
        ].join(',')).join('\n');
        const csvContent = headers + rows;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'passwords.csv');
        link.className = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    // --- Dictionaries ---
    const loadDictionaries = async () => {
        try {
            const response = await fetch('/api/dictionaries', {
                credentials: 'same-origin',
                cache: 'no-store',
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const dicts = await response.json();
            dictionarySelect.innerHTML = '';
            if (!Array.isArray(dicts) || dicts.length === 0) {
                const placeholder = document.createElement('option');
                placeholder.value = '';
                placeholder.disabled = true;
                placeholder.selected = true;
                placeholder.textContent = t('err_no_dicts');
                dictionarySelect.appendChild(placeholder);
            } else {
                const preferredPrefix = i18n.getLang() === 'fr' ? 'diceware_french' : 'eff_english';
                dicts.forEach(dictName => {
                    const option = document.createElement('option');
                    option.value = dictName;
                    option.textContent = dictName.replace(/\.txt$/i, '').replace(/_/g, ' ');
                    if (dictName.startsWith(preferredPrefix)) {
                        option.selected = true;
                    }
                    dictionarySelect.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Failed to load dictionaries:', error);
            dictionarySelect.innerHTML = '';
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.disabled = true;
            placeholder.selected = true;
            placeholder.textContent = t('err_dicts_failed');
            dictionarySelect.appendChild(placeholder);
        }
    };

    // --- Copy Handlers ---
    const copyPassword = () => {
        if (hasError || !currentPassword) return;
        copyTextToClipboard(currentPassword).then(() => {
            copyButtonText.textContent = t('btn_copied');
            flashPasswordDisplay();
            showToast(t('toast_copied'), 1800);
            clearTimeout(copyButtonTimeout);
            copyButtonTimeout = setTimeout(() => { copyButtonText.textContent = t('btn_copy'); }, 2000);
        }).catch(err => { console.error('Error copying:', err); });
    };

    const copySelectedPasswords = () => {
        if (hasError) return;
        const selectedPasswords = [];
        passwordListItems.querySelectorAll('.password-checkbox:checked').forEach(checkbox => {
            selectedPasswords.push(checkbox.dataset.password);
        });

        if (selectedPasswords.length > 0) {
            copyTextToClipboard(selectedPasswords.join('\n')).then(() => {
                copySelectedButton.textContent = t('btn_copied');
                const label = selectedPasswords.length === 1
                    ? t('toast_copied_one')
                    : t('toast_copied_many', { n: selectedPasswords.length });
                showToast(label, 1800);
                clearTimeout(copySelectedTimeout);
                copySelectedTimeout = setTimeout(() => { copySelectedButton.textContent = t('btn_copy_selected'); }, 2000);
            }).catch(err => { console.error('Error copying selected:', err); });
        }
    };

    const checkContextualWink = (isPassphrase, lengthVal) => {
        const key = `${isPassphrase ? 'pp' : 'pw'}:${lengthVal}`;
        if (key === lastWinkKey) return;
        if (!isPassphrase && lengthVal === 42) {
            lastWinkKey = key;
            showToast(t('toast_wink_42'), 3200);
        } else if (!isPassphrase && lengthVal === 1024) {
            lastWinkKey = key;
            showToast(t('toast_wink_1024'), 3200);
        } else if (isPassphrase && lengthVal === 20) {
            lastWinkKey = key;
            showToast(t('toast_wink_20w'), 3200);
        } else {
            lastWinkKey = '';
        }
    };

    const toggleSelectAll = (e) => {
        selectAllPasswords.indeterminate = false;
        passwordListItems.querySelectorAll('.password-checkbox').forEach(checkbox => {
            checkbox.checked = e.target.checked;
        });
    };

    // --- Slogan Animation Logic (i18n-aware) ---
    const dynamicWordEl = document.getElementById('dynamic-word');
    if (dynamicWordEl) {
        let wordIndex = 0;
        let charIndex = 0;
        let isDeleting = false;
        const typeAnimation = () => {
            const wordsToAnimate = novaModeActive ? t('slogan_nova_words') : t('slogan_words');
            const list = Array.isArray(wordsToAnimate) && wordsToAnimate.length > 0
                ? wordsToAnimate
                : ['Secure'];
            const currentWord = list[wordIndex % list.length];
            if (charIndex > currentWord.length) {
                charIndex = currentWord.length;
            }
            const part = isDeleting ? currentWord.substring(0, charIndex - 1) : currentWord.substring(0, charIndex + 1);
            dynamicWordEl.textContent = part;
            isDeleting ? charIndex-- : charIndex++;
            let delay = isDeleting ? 100 : 150;
            if (!isDeleting && charIndex === currentWord.length) {
                isDeleting = true;
                delay = 2000;
            } else if (isDeleting && charIndex === 0) {
                isDeleting = false;
                wordIndex = (wordIndex + 1) % list.length;
                delay = 500;
            }
            setTimeout(typeAnimation, delay);
        };
        typeAnimation();
    }

    // --- Easter Egg #1: 5-Click Padlock Nova Mode ---
    if (vaultLogoBtn) {
        let logoClickCount = 0;
        let logoClickReset = null;
        vaultLogoBtn.addEventListener('click', () => {
            logoClickCount++;
            clearTimeout(logoClickReset);
            logoClickReset = setTimeout(() => { logoClickCount = 0; }, 1600);

            vaultLogoBtn.classList.remove('vault-spin');
            void vaultLogoBtn.offsetWidth;
            vaultLogoBtn.classList.add('vault-spin');

            if (logoClickCount >= 5) {
                logoClickCount = 0;
                novaModeActive = !novaModeActive;
                document.body.classList.toggle('nova-mode', novaModeActive);
                vaultLogoBtn.textContent = novaModeActive ? '✨' : '🔐';
                triggerSparkBurst();
                showToast(novaModeActive ? t('toast_nova_on') : t('toast_nova_off'), 3000);
            }
        });
    }

    // --- Easter Egg #2: Konami Code ---
    const konamiSequence = [
        'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
        'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
        'b', 'a',
    ];
    let konamiIndex = 0;

    // --- Event Listeners ---
    if (tabPassword) tabPassword.addEventListener('click', () => setMode('password', true));
    if (tabPassphrase) tabPassphrase.addEventListener('click', () => setMode('passphrase', true));
    if (tabAnalyze) tabAnalyze.addEventListener('click', () => setMode('analyze', false));

    if (quickPresets) {
        quickPresets.querySelectorAll('[data-preset]').forEach((btn) => {
            btn.addEventListener('click', () => applyQuickProfile(btn.getAttribute('data-preset')));
        });
    }

    document.getElementById('generate-button').addEventListener('click', fetchPassword);
    copyButton.addEventListener('click', copyPassword);
    if (qrButton) qrButton.addEventListener('click', openQrModal);
    dropdownToggleButton.addEventListener('click', () => {
        const isCurrentlyOpen = !passwordListDropdown.classList.contains('hidden');
        setDropdownOpen(!isCurrentlyOpen);
    });
    document.addEventListener('click', (e) => {
        if (!passwordDropdown.contains(e.target)) {
            setDropdownOpen(false);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            setDropdownOpen(false);
            return;
        }

        const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
        const isModalOpen = (helpModal && helpModal.open) || (infoModal && infoModal.open) || (qrModal && qrModal.open);

        if (!isEditable && !isModalOpen) {
            const expected = konamiSequence[konamiIndex];
            if (e.key === expected || e.key.toLowerCase() === expected) {
                konamiIndex++;
                if (konamiIndex === konamiSequence.length) {
                    konamiIndex = 0;
                    triggerSparkBurst();
                    showToast(currentMode === 'passphrase' ? t('toast_konami_pp') : t('toast_konami_pw'), 3500);
                    if (currentMode !== 'analyze') fetchPassword();
                    return;
                }
            } else {
                konamiIndex = e.key === konamiSequence[0] ? 1 : 0;
            }
        }

        if (isEditable || isModalOpen || e.ctrlKey || e.metaKey || e.altKey) {
            return;
        }

        const key = e.key.toLowerCase();
        if (key === 'g' && currentMode !== 'analyze') {
            e.preventDefault();
            fetchPassword();
        } else if (key === 'c' && currentMode !== 'analyze') {
            e.preventDefault();
            copyPassword();
        } else if (key === 'm') {
            e.preventDefault();
            const nextMode = currentMode === 'password'
                ? 'passphrase'
                : (currentMode === 'passphrase' ? 'analyze' : 'password');
            setMode(nextMode, nextMode !== 'analyze');
        }
    });

    if (themeToggleBtn && window.NovaPassTheme) {
        syncThemeIcons();
        themeToggleBtn.addEventListener('click', () => {
            const nextTheme = window.NovaPassTheme.toggle();
            syncThemeIcons();
            showToast(nextTheme === window.NovaPassTheme.DARK_THEME ? t('toast_theme_dark') : t('toast_theme_light'), 1400);
        });
    }

    if (langToggleBtn) {
        syncLangButton();
        langToggleBtn.addEventListener('click', () => {
            i18n.toggle();
            syncLangButton();
            if (currentStrength) updateStrengthIndicator(currentStrength);
            if (currentMode === 'analyze') runLocalAnalysis();
            showToast(t('toast_lang'), 1600);
        });
    }

    exportCsvButton.addEventListener('click', exportToCsv);
    copySelectedButton.addEventListener('click', copySelectedPasswords);
    selectAllPasswords.addEventListener('change', toggleSelectAll);

    if (entropyDetailsToggle && entropyDetailsPanel) {
        entropyDetailsToggle.addEventListener('click', () => {
            const willOpen = entropyDetailsPanel.classList.contains('hidden');
            entropyDetailsPanel.classList.toggle('hidden', !willOpen);
            entropyDetailsToggle.setAttribute('aria-expanded', String(willOpen));
        });
    }

    ['option-upper', 'option-lower', 'option-digits', 'option-symbols'].forEach((id) => {
        document.getElementById(id).addEventListener('change', fetchPassword);
    });
    excludeInput.addEventListener('input', () => {
        syncExclusionPresets();
        scheduleFetchPassword();
    });
    excludeConfusableToggle.addEventListener('change', () => {
        applyExclusionPreset(confusableChars, excludeConfusableToggle.checked);
    });
    if (excludeShellToggle) {
        excludeShellToggle.addEventListener('change', () => {
            applyExclusionPreset(shellUnsafeChars, excludeShellToggle.checked);
        });
    }
    if (clearExcludeBtn) {
        clearExcludeBtn.addEventListener('click', () => {
            excludeInput.value = '';
            syncExclusionPresets();
            fetchPassword();
        });
    }
    dictionarySelect.addEventListener('change', fetchPassword);
    passphraseSeparatorInput.addEventListener('input', () => scheduleFetchPassword());
    if (passphraseNumberToggle) {
        passphraseNumberToggle.addEventListener('change', fetchPassword);
    }

    const analyzeForm = document.getElementById('analyze-form');
    if (analyzeForm) {
        analyzeForm.addEventListener('submit', (e) => e.preventDefault());
    }
    if (analyzeInput) {
        analyzeInput.addEventListener('input', runLocalAnalysis);
    }
    if (analyzeToggleVis && analyzeInput && analyzeEyeShow && analyzeEyeHide) {
        analyzeToggleVis.addEventListener('click', () => {
            const show = analyzeInput.type === 'password';
            analyzeInput.type = show ? 'text' : 'password';
            analyzeEyeShow.classList.toggle('hidden', show);
            analyzeEyeHide.classList.toggle('hidden', !show);
        });
    }

    quantityInput.addEventListener('input', (e) => {
        const raw = e.target.value.trim();
        if (raw === '') return;
        const max = parseInt(e.target.max, 10) || 100;
        let value = parseInt(raw, 10);
        if (Number.isNaN(value)) return;
        if (value > max) {
            e.target.value = max;
        }
        if (value >= 1) {
            scheduleFetchPassword();
        }
    });

    const clampQuantityOnCommit = () => {
        const raw = quantityInput.value.trim();
        const validated = String(getValidatedQuantity());
        if (raw !== validated) {
            quantityInput.value = validated;
            fetchPassword();
        }
    };
    quantityInput.addEventListener('change', clampQuantityOnCommit);
    quantityInput.addEventListener('blur', clampQuantityOnCommit);

    // Clear generated/analyzed secrets from DOM/memory when leaving page (bfcache hygiene)
    window.addEventListener('pagehide', () => {
        generatedPasswords = [];
        setDisplayedPassword('', false);
        passwordListItems.innerHTML = '';
        if (analyzeInput) analyzeInput.value = '';
        if (qrContainer) qrContainer.innerHTML = '';
        setMultiPasswordControlsVisible(false);
    });
    window.addEventListener('pageshow', (e) => {
        if (e.persisted && currentMode !== 'analyze') {
            fetchPassword();
        }
    });

    helpIcon.addEventListener('click', (e) => {
        e.preventDefault();
        helpModal.showModal();
    });

    infoIcon.addEventListener('click', (e) => {
        e.preventDefault();
        infoModal.showModal();
    });

    // --- Initialization ---
    i18n.applyToDom();
    syncLangButton();
    loadDictionaries().then(() => {
        fetchPassword();
    });
});
