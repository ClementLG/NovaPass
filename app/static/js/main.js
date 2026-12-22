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
    const strengthTime = document.getElementById('strength-time');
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
    const excludeInput = document.getElementById('exclude-input');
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

    // --- Confusable Characters ---
    const confusableChars = "iIlL1oO0'`";

    const syncConfusableToggle = () => {
        const current = excludeInput.value;
        excludeConfusableToggle.checked = confusableChars.split('').every(ch => current.includes(ch));
    };

    const updateExcludeInput = () => {
        const currentExcludes = excludeInput.value.split('');
        const confusable = confusableChars.split('');
        let newExcludes;
        if (excludeConfusableToggle.checked) {
            newExcludes = [...new Set([...currentExcludes, ...confusable])];
        } else {
            newExcludes = currentExcludes.filter(char => !confusable.includes(char));
        }
        excludeInput.value = newExcludes.join('');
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
            strengthTime.textContent = '';
            return;
        }
        strengthBar.value = Math.min(Math.max(strength.entropy, 2), strengthBar.max);
        strengthText.textContent = strength.text;
        strengthTime.textContent = strength.time_to_crack;
        if (strength.entropy < 40) {
            strengthBar.classList.add('progress-error');
        } else if (strength.entropy < 80) {
            strengthBar.classList.add('progress-warning');
        } else {
            strengthBar.classList.add('progress-success');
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
            textSpan.className = 'text-sm text-base-content break-all cursor-pointer flex-1 text-left min-w-0';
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

    const showErrorState = (message) => {
        hasError = true;
        generatedPasswords = [];
        passwordDisplay.value = message;
        updateStrengthIndicator(null);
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
                    showErrorState(data[0].password || 'Generation Error');
                    return;
                }

                hasError = false;
                generatedPasswords = data;
                passwordDisplay.value = data[0].password;
                updateStrengthIndicator(data[0].strength);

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
                clearTimeout(copySelectedTimeout);
                copySelectedTimeout = setTimeout(() => { copySelectedButton.textContent = 'Copy Selected'; }, 2000);
            }).catch(err => { console.error('Error copying selected:', err); });
        }
    };

    const toggleSelectAll = (e) => {
        selectAllPasswords.indeterminate = false;
        passwordListItems.querySelectorAll('.password-checkbox').forEach(checkbox => {
            checkbox.checked = e.target.checked;
        });
    };

    // --- Slogan Animation Logic ---
    const dynamicWordEl = document.getElementById('dynamic-word');
    if (dynamicWordEl) {
        const wordsToAnimate = ["Secure", "Robust", "Unique", "Unbreakable", "Private"];
        let wordIndex = 0;
        let charIndex = 0;
        let isDeleting = false;
        const typeAnimation = () => {
            const currentWord = wordsToAnimate[wordIndex];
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
        }
    });

    exportCsvButton.addEventListener('click', exportToCsv);
    copySelectedButton.addEventListener('click', copySelectedPasswords);
    selectAllPasswords.addEventListener('change', toggleSelectAll);
    modeToggle.addEventListener('change', toggleMode);

    ['option-upper', 'option-lower', 'option-digits', 'option-symbols'].forEach((id) => {
        document.getElementById(id).addEventListener('change', fetchPassword);
    });
    excludeInput.addEventListener('input', () => {
        syncConfusableToggle();
        scheduleFetchPassword();
    });
    excludeConfusableToggle.addEventListener('change', updateExcludeInput);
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