document.addEventListener('DOMContentLoaded', () => {

    // --- Selectors ---
    const passwordDisplay = document.getElementById('password-display');
    const passwordDropdown = document.getElementById('password-dropdown');
    const passwordListDropdown = document.getElementById('password-list-dropdown');
    const dropdownToggleButton = document.getElementById('dropdown-toggle-button');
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
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const themeIconSun = document.getElementById('theme-icon-sun');
    const themeIconMoon = document.getElementById('theme-icon-moon');
    const novaToast = document.getElementById('nova-toast');
    const sparkLayer = document.getElementById('spark-layer');
    const modeToggle = document.getElementById('mode-toggle');
    const passwordOptions = document.getElementById('password-options');
    const passphraseOptions = document.getElementById('passphrase-options');
    const lengthSlider = document.getElementById('length-slider');
    const lengthInput = document.getElementById('length-input');
    const ppLengthSlider = document.getElementById('pp-length-slider');
    const ppLengthInput = document.getElementById('pp-length-input');
    const dictionarySelect = document.getElementById('dictionary-select');
    const passphraseSeparatorInput = document.getElementById('passphrase-separator-input');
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

    // --- Main Logic ---
    const toggleMode = () => {
        const isPassphrase = modeToggle.checked;
        passwordOptions.classList.toggle('hidden', isPassphrase);
        passphraseOptions.classList.toggle('hidden', !isPassphrase);
        fetchPassword();
    };

    const updateStrengthIndicator = (strength) => {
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
            if (excludeCountEl) {
                excludeCountEl.textContent = '';
            }
            if (entropyAdvice) entropyAdvice.textContent = '';
            if (entropyPool) entropyPool.textContent = '';
            if (entropyGuarantee) entropyGuarantee.textContent = '';
            if (entropyFastTime) entropyFastTime.textContent = '';
            if (entropySlowTime) entropySlowTime.textContent = '';
            return;
        }
        strengthBar.value = Math.min(Math.max(strength.entropy, 2), strengthBar.max);
        strengthText.textContent = strength.text;
        if (strengthEntropy) strengthEntropy.textContent = `· ${strength.entropy} bits`;
        strengthTime.textContent = strength.time_to_crack;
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
            excludeCountEl.textContent = removed > 0 ? `${removed} removed` : '';
        }

        if (entropyAdvice) {
            entropyAdvice.textContent = strength.advice || '';
        }
        if (entropyPool) {
            const unit = strength.pool_unit || 'chars';
            const sizeStr = typeof strength.pool_size === 'number'
                ? strength.pool_size.toLocaleString('en-US')
                : '?';
            const removedSuffix = strength.excluded_count > 0 ? ` (-${strength.excluded_count})` : '';
            entropyPool.textContent = `${sizeStr} ${unit}${removedSuffix}`;
        }
        if (entropyGuarantee) {
            if (strength.pool_unit === 'words') {
                entropyGuarantee.textContent = 'Uniform word draw';
            } else if (strength.required_all_sets) {
                entropyGuarantee.textContent = `All ${strength.active_sets} active sets included`;
            } else {
                entropyGuarantee.textContent = 'Uniform character draw';
            }
        }
        if (entropyFastTime) {
            entropyFastTime.textContent = strength.time_to_crack || '';
        }
        if (entropySlowTime) {
            entropySlowTime.textContent = strength.time_to_crack_slow || strength.time_to_crack || '';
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
            textSpan.className = 'text-sm font-mono text-base-content break-all cursor-pointer flex-1 text-left min-w-0';
            textSpan.textContent = p.password;
            textSpan.addEventListener('click', () => {
                passwordDisplay.value = p.password;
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
        passwordDisplay.value = message;
        updateStrengthIndicator(strength);
        passwordListItems.innerHTML = '';
        setMultiPasswordControlsVisible(false);
    };

    const fetchPassword = async () => {
        clearTimeout(fetchDebounceTimer);
        const isPassphrase = modeToggle.checked;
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
                showErrorState('Too many requests. Please wait a moment.');
                return;
            }

            if (!response.ok) {
                showErrorState(data && data.error ? `Error: ${data.error}` : 'Generation Error');
                return;
            }

            if (Array.isArray(data) && data.length > 0) {
                if (data[0].error) {
                    showErrorState(data[0].password || 'Generation Error', data[0].strength || null);
                    return;
                }

                hasError = false;
                generatedPasswords = data;
                passwordDisplay.value = data[0].password;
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
                showErrorState('Error');
            }
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
            console.error('Error generating password:', error);
            if (requestId === fetchSequence) {
                showErrorState('Generation Error');
            }
        }
    };

    const escapeCsvField = (value) => {
        let str = String(value ?? '');
        // Mitigate CSV Formula Injection (CWE-1236) in spreadsheet software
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
                placeholder.textContent = 'No dictionaries found in ./dictionaries/';
                dictionarySelect.appendChild(placeholder);
            } else {
                dicts.forEach(dictName => {
                    const option = document.createElement('option');
                    option.value = dictName;
                    option.textContent = dictName.replace(/\.txt$/i, '').replace(/_/g, ' ');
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
            placeholder.textContent = 'Failed to load dictionaries';
            dictionarySelect.appendChild(placeholder);
        }
    };

    const copyPassword = () => {
        if (hasError || !passwordDisplay.value) return;
        copyTextToClipboard(passwordDisplay.value).then(() => {
            copyButtonText.textContent = 'Copied!';
            flashPasswordDisplay();
            showToast('Copied to clipboard', 1800);
            clearTimeout(copyButtonTimeout);
            copyButtonTimeout = setTimeout(() => { copyButtonText.textContent = 'Copy'; }, 2000);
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
                copySelectedButton.textContent = 'Copied!';
                const label = selectedPasswords.length === 1 ? '1 password copied' : `${selectedPasswords.length} passwords copied`;
                showToast(label, 1800);
                clearTimeout(copySelectedTimeout);
                copySelectedTimeout = setTimeout(() => { copySelectedButton.textContent = 'Copy Selected'; }, 2000);
            }).catch(err => { console.error('Error copying selected:', err); });
        }
    };

    // --- Subtle Contextual Easter Egg Winks ---
    const checkContextualWink = (isPassphrase, lengthVal) => {
        const key = `${isPassphrase ? 'pp' : 'pw'}:${lengthVal}`;
        if (key === lastWinkKey) return;
        if (!isPassphrase && lengthVal === 42) {
            lastWinkKey = key;
            showToast('42 — The answer to life, the universe, and security.', 3200);
        } else if (!isPassphrase && lengthVal === 1024) {
            lastWinkKey = key;
            showToast('1024 chars — Ready to guard the Death Star.', 3200);
        } else if (isPassphrase && lengthVal === 20) {
            lastWinkKey = key;
            showToast('20 words — Practically a short novel, completely uncrackable.', 3200);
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

    // --- Slogan Animation Logic ---
    const defaultWords = ["Secure", "Robust", "Unique", "Unbreakable", "Private"];
    const novaWords = ["Quantum", "Supernova", "Cosmic", "Stellar", "Unbreakable"];
    const dynamicWordEl = document.getElementById('dynamic-word');
    if (dynamicWordEl) {
        let wordIndex = 0;
        let charIndex = 0;
        let isDeleting = false;
        const typeAnimation = () => {
            const wordsToAnimate = novaModeActive ? novaWords : defaultWords;
            const currentWord = wordsToAnimate[wordIndex % wordsToAnimate.length];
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
                wordIndex = (wordIndex + 1) % wordsToAnimate.length;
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
                showToast(
                    novaModeActive
                        ? 'Nova Mode unlocked — Cosmic aurora engaged!'
                        : 'Back to classic NovaPass mode.',
                    3000
                );
            }
        });
    }

    // --- Easter Egg #2: Konami Code (↑ ↑ ↓ ↓ ← → ← → B A) ---
    const konamiSequence = [
        'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
        'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
        'b', 'a',
    ];
    let konamiIndex = 0;

    // --- Event Listeners ---
    document.getElementById('generate-button').addEventListener('click', fetchPassword);
    copyButton.addEventListener('click', copyPassword);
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

        // Ignore shortcuts when typing inside inputs/selects/textareas or modals
        const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
        const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
        const isModalOpen = (helpModal && helpModal.open) || (infoModal && infoModal.open);

        // Track Konami Code globally when not typing in text fields
        if (!isEditable && !isModalOpen) {
            const expected = konamiSequence[konamiIndex];
            if (e.key === expected || e.key.toLowerCase() === expected) {
                konamiIndex++;
                if (konamiIndex === konamiSequence.length) {
                    konamiIndex = 0;
                    triggerSparkBurst();
                    showToast(
                        modeToggle.checked
                            ? 'Correct Horse Battery Staple — xkcd #936'
                            : 'Konami Vault unlocked — 100% CSPRNG entropy!',
                        3500
                    );
                    fetchPassword();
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
        if (key === 'g') {
            e.preventDefault();
            fetchPassword();
        } else if (key === 'c') {
            e.preventDefault();
            copyPassword();
        } else if (key === 'm') {
            e.preventDefault();
            modeToggle.checked = !modeToggle.checked;
            toggleMode();
        }
    });

    if (themeToggleBtn && window.NovaPassTheme) {
        syncThemeIcons();
        themeToggleBtn.addEventListener('click', () => {
            const nextTheme = window.NovaPassTheme.toggle();
            syncThemeIcons();
            showToast(nextTheme === window.NovaPassTheme.DARK_THEME ? 'Dark theme' : 'Light theme', 1400);
        });
    }

    exportCsvButton.addEventListener('click', exportToCsv);
    copySelectedButton.addEventListener('click', copySelectedPasswords);
    selectAllPasswords.addEventListener('change', toggleSelectAll);
    modeToggle.addEventListener('change', toggleMode);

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

    // Clear generated secrets from DOM/memory when leaving page (bfcache hygiene)
    window.addEventListener('pagehide', () => {
        generatedPasswords = [];
        passwordDisplay.value = '';
        passwordListItems.innerHTML = '';
        setMultiPasswordControlsVisible(false);
    });
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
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
    loadDictionaries().then(() => {
        fetchPassword();
    });
});