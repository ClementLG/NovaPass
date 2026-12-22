import functools
import math
import os
import secrets
import string
import uuid
from flask import current_app, has_app_context
from app.config import Config

SYMBOLS = '!@#$%^&*()_+-=[]{}|;:,.?~'
MAX_SEPARATOR_LENGTH = 32
MAX_REJECTION_ATTEMPTS = 200
FAST_HASH_GUESSES_PER_SEC = 100_000_000_000  # 10^11 guesses/s (GPU cluster vs fast unsalted hash)
SLOW_HASH_GUESSES_PER_SEC = 10_000           # 10^4 guesses/s (Argon2id / bcrypt)
ALLOWED_PASSWORD_OPTIONS = frozenset({
    'length', 'upper', 'lower', 'digits', 'symbols', 'exclude_chars', 'require_all_sets',
})
ALLOWED_PASSPHRASE_OPTIONS = frozenset({'length', 'separator', 'dictionary', 'include_number'})
ALLOWED_KEY_OPTIONS = frozenset({'key_format', 'bits'})
ALLOWED_KEY_FORMATS = frozenset({'hex', 'base64url', 'uuid'})
ALLOWED_KEY_BITS = frozenset({128, 192, 256, 384, 512})


def _get_config(key: str, default):
    """Reads a config value from Flask's current_app if active, else Config/default."""
    if has_app_context():
        return current_app.config.get(key, default)
    return getattr(Config, key, default)


def _parse_int(value, field_name: str) -> int:
    """Safely parses an integer parameter, rejecting booleans, floats, and empty strings."""
    if isinstance(value, bool) or value is None:
        raise ValueError(f"Invalid value for '{field_name}': expected an integer.")
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            raise ValueError(f"Invalid value for '{field_name}': expected an integer.")
        try:
            return int(stripped)
        except ValueError as exc:
            raise ValueError(f"Invalid value for '{field_name}': expected an integer.") from exc
    raise ValueError(f"Invalid value for '{field_name}': expected an integer.")


def _parse_bool(value, field_name: str) -> bool:
    """Safely parses a boolean parameter."""
    if isinstance(value, bool):
        return value
    raise ValueError(f"Invalid value for '{field_name}': expected a boolean.")


def _format_duration(seconds: float) -> str:
    """Converts seconds to crack into a readable, properly pluralized duration."""
    if seconds < 60:
        return "instantly"

    minutes = round(seconds / 60)
    if minutes < 60:
        unit = "minute" if minutes == 1 else "minutes"
        return f"{minutes} {unit}"

    hours = round(seconds / 3600)
    if hours < 24:
        unit = "hour" if hours == 1 else "hours"
        return f"{hours} {unit}"

    days = round(seconds / 86400)
    if days < 365:
        unit = "day" if days == 1 else "days"
        return f"{days} {unit}"

    years = round(seconds / 31536000)
    if years < 100:
        unit = "year" if years == 1 else "years"
        return f"{years} {unit}"

    return "centuries"


def _estimate_crack_time(entropy: float, guesses_per_second: int) -> str:
    """Estimates average brute-force crack time (50% keyspace = 2^(H-1) guesses)."""
    if entropy <= 0:
        return "instantly"
    # Prevent float overflow; above 128 bits any attacker profile is astronomical
    if entropy > 128:
        return "centuries"
    avg_seconds = (2 ** (entropy - 1)) / guesses_per_second
    return _format_duration(avg_seconds)


def _exact_constrained_entropy(length: int, class_sizes: list[int]) -> float:
    """
    Computes exact Shannon entropy (in bits) for a uniform draw of length `length`
    containing at least one character from each active class using Inclusion-Exclusion.
    """
    k = len(class_sizes)
    total_pool = sum(class_sizes)
    if total_pool <= 0 or length <= 0:
        return 0.0
    if k <= 1 or length < k:
        return length * math.log2(total_pool)

    valid_combinations = 0
    for mask in range(1 << k):
        omitted = sum(class_sizes[i] for i in range(k) if mask & (1 << i))
        term = (total_pool - omitted) ** length
        if mask.bit_count() % 2 == 1:
            valid_combinations -= term
        else:
            valid_combinations += term

    return math.log2(valid_combinations) if valid_combinations > 0 else 0.0


def get_strength_from_entropy(
    entropy,
    *,
    empty: bool = False,
    pool_size: int = 0,
    pool_unit: str = 'chars',
    excluded_count: int = 0,
    active_sets: int = 0,
    required_all_sets: bool = False,
    include_number: bool = False,
    warnings: list[str] | None = None,
):
    """Calculates password strength, crack-time estimates, and educational metadata."""
    if empty or entropy < 0:
        return {
            "text": "",
            "time_to_crack": "",
            "time_to_crack_slow": "",
            "entropy": 0,
            "pool_size": pool_size,
            "pool_unit": pool_unit,
            "excluded_count": excluded_count,
            "active_sets": active_sets,
            "required_all_sets": required_all_sets,
            "include_number": include_number,
            "advice": "",
            "warnings": warnings or [],
        }

    if entropy == 0:
        return {
            "text": "Very Weak",
            "time_to_crack": "~ instantly to crack",
            "time_to_crack_slow": "~ instantly to crack",
            "entropy": 0,
            "pool_size": pool_size,
            "pool_unit": pool_unit,
            "excluded_count": excluded_count,
            "active_sets": active_sets,
            "required_all_sets": required_all_sets,
            "include_number": include_number,
            "advice": "Zero entropy — only one possible combination exists.",
            "warnings": warnings or [],
        }

    fast_time = _estimate_crack_time(entropy, FAST_HASH_GUESSES_PER_SEC)
    slow_time = _estimate_crack_time(entropy, SLOW_HASH_GUESSES_PER_SEC)

    if entropy < 40:
        text = "Very Weak"
        advice = "Too short or predictable — avoid for any real account."
    elif entropy < 60:
        text = "Weak"
        advice = "Basic protection — increase length or include more character types."
    elif entropy < 80:
        text = "Medium"
        advice = "Good for everyday accounts; aim for 80+ bits for critical ones."
    elif entropy < 100:
        text = "Strong"
        advice = "Strong — well suited for email, banking, and primary accounts."
    else:
        text = "Excellent"
        advice = "Excellent — resists even massive offline brute-force attacks."

    return {
        "text": text,
        "time_to_crack": f"~ {fast_time} to crack",
        "time_to_crack_slow": f"~ {slow_time} to crack",
        "entropy": round(entropy, 1),
        "pool_size": pool_size,
        "pool_unit": pool_unit,
        "excluded_count": excluded_count,
        "active_sets": active_sets,
        "required_all_sets": required_all_sets,
        "include_number": include_number,
        "advice": advice,
        "warnings": warnings or [],
    }


def get_strength(password_length, pool_size):
    """Calculates unconstrained password strength based on entropy H = L * log2(N)."""
    if pool_size <= 0 or password_length <= 0:
        return get_strength_from_entropy(0, empty=True, pool_size=max(0, pool_size))

    entropy = password_length * math.log2(pool_size)
    return get_strength_from_entropy(entropy, pool_size=pool_size)


def _csprng_shuffle(items: list) -> None:
    """In-place Fisher-Yates shuffle using secrets.randbelow (CSPRNG)."""
    for i in range(len(items) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        items[i], items[j] = items[j], items[i]


def _sample_password_chars(length: int, alphabet: str, active_classes: list[str], enforce_all: bool) -> str:
    """
    Draws a cryptographically secure password.
    When `enforce_all` is True and `length >= len(active_classes) > 1`, uses
    rejection sampling for an exact uniform distribution over valid strings,
    falling back to CSPRNG Fisher-Yates only on extreme low-probability inputs.
    """
    if not enforce_all or len(active_classes) <= 1 or length < len(active_classes):
        return ''.join(secrets.choice(alphabet) for _ in range(length))

    class_sets = [frozenset(cls) for cls in active_classes]
    for _ in range(MAX_REJECTION_ATTEMPTS):
        candidate = [secrets.choice(alphabet) for _ in range(length)]
        candidate_set = set(candidate)
        if all(candidate_set & cls_set for cls_set in class_sets):
            return ''.join(candidate)

    # Fallback for extreme edge cases (e.g. tiny class + very short length)
    chars = [secrets.choice(cls) for cls in active_classes]
    chars.extend(secrets.choice(alphabet) for _ in range(length - len(active_classes)))
    _csprng_shuffle(chars)
    return ''.join(chars)


@functools.lru_cache(maxsize=16)
def _read_words_cached(filepath: str, mtime_ns: int, file_size: int) -> tuple:
    """Reads and deduplicates non-empty words from a dictionary file, cached by file metadata."""
    with open(filepath, 'r', encoding='utf-8') as f:
        return tuple(dict.fromkeys(line.strip() for line in f if line.strip()))


def load_words_from_file(dictionary_name):
    """Loads words from a specified dictionary file inside DICTIONARY_DIR."""
    if not isinstance(dictionary_name, str) or not dictionary_name:
        return []

    # Strict security check to prevent path traversal across OSes
    if (
        os.path.basename(dictionary_name) != dictionary_name
        or '/' in dictionary_name
        or '\\' in dictionary_name
        or '..' in dictionary_name
        or not dictionary_name.endswith('.txt')
    ):
        return []

    dict_dir = os.path.realpath(_get_config('DICTIONARY_DIR', Config.DICTIONARY_DIR))
    filepath = os.path.realpath(os.path.join(dict_dir, dictionary_name))

    try:
        if os.path.commonpath([dict_dir, filepath]) != dict_dir:
            return []
    except ValueError:
        return []

    if not os.path.isfile(filepath):
        return []

    max_file_size = _get_config('MAX_DICTIONARY_FILE_SIZE', Config.MAX_DICTIONARY_FILE_SIZE)
    try:
        stat_info = os.stat(filepath)
        if stat_info.st_size > max_file_size:
            return []
        return list(_read_words_cached(filepath, stat_info.st_mtime_ns, stat_info.st_size))
    except (OSError, UnicodeDecodeError):
        return []


def generate(mode: str = 'password', **options) -> list:
    """Main generation function that dispatches to the correct generator."""
    if not isinstance(mode, str) or mode not in ('password', 'passphrase', 'key'):
        raise ValueError("Invalid mode. Expected 'password', 'passphrase', or 'key'.")

    max_quantity = _get_config('MAX_QUANTITY', Config.MAX_QUANTITY)
    raw_quantity = options.pop('quantity', 1)
    quantity = _parse_int(raw_quantity, 'quantity')
    quantity = max(1, min(quantity, max_quantity))

    if mode == 'passphrase':
        allowed_options = ALLOWED_PASSPHRASE_OPTIONS
        generator_fn = generate_passphrase
    elif mode == 'key':
        allowed_options = ALLOWED_KEY_OPTIONS
        generator_fn = generate_key
    else:
        allowed_options = ALLOWED_PASSWORD_OPTIONS
        generator_fn = generate_password

    unknown_options = set(options.keys()) - allowed_options
    if unknown_options:
        raise ValueError(f"Unknown option(s) for {mode} mode: {', '.join(sorted(unknown_options))}.")

    first_result = generator_fn(**options)
    if first_result.get('error'):
        return [first_result]

    results = [first_result]
    for _ in range(quantity - 1):
        results.append(generator_fn(**options))
    return results


def generate_password(
    length: int = 16,
    upper: bool = True,
    lower: bool = True,
    digits: bool = True,
    symbols: bool = True,
    exclude_chars: str = '',
    require_all_sets: bool = True,
) -> dict:
    """Generates a cryptographically secure password with exact entropy accounting."""
    length = _parse_int(length, 'length')
    upper = _parse_bool(upper, 'upper')
    lower = _parse_bool(lower, 'lower')
    digits = _parse_bool(digits, 'digits')
    symbols = _parse_bool(symbols, 'symbols')
    require_all_sets = _parse_bool(require_all_sets, 'require_all_sets')

    max_exclude_len = _get_config('MAX_EXCLUDE_CHARS_LENGTH', Config.MAX_EXCLUDE_CHARS_LENGTH)
    if exclude_chars is None:
        exclude_chars = ''
    elif not isinstance(exclude_chars, str):
        raise ValueError("Invalid value for 'exclude_chars': expected a string.")
    elif len(exclude_chars) > max_exclude_len:
        raise ValueError(f"Invalid value for 'exclude_chars': cannot exceed {max_exclude_len} characters.")

    max_length = _get_config('PASSWORD_MAX_LENGTH', Config.PASSWORD_MAX_LENGTH)
    if length < 1:
        return {"password": "Error: Length must be at least 1.", "strength": get_strength(0, 0), "error": True}
    if length > max_length:
        return {"password": f"Error: Length cannot exceed {max_length}.", "strength": get_strength(0, 0), "error": True}

    selected_classes = []
    if upper:
        selected_classes.append(('uppercase letters', string.ascii_uppercase))
    if lower:
        selected_classes.append(('lowercase letters', string.ascii_lowercase))
    if digits:
        selected_classes.append(('numbers', string.digits))
    if symbols:
        selected_classes.append(('symbols', SYMBOLS))

    excluded_set = set(exclude_chars)
    warnings = []
    active_classes = []
    raw_pool_size = 0

    for label, charset in selected_classes:
        raw_pool_size += len(charset)
        filtered = ''.join(ch for ch in charset if ch not in excluded_set)
        if filtered:
            active_classes.append(filtered)
        else:
            warnings.append(f"All {label} were removed by your exclusions.")

    alphabet = ''.join(active_classes)
    pool_size = len(alphabet)
    excluded_count = raw_pool_size - pool_size

    if pool_size == 0:
        strength_info = get_strength_from_entropy(
            0,
            empty=True,
            pool_size=0,
            excluded_count=excluded_count,
            active_sets=0,
            warnings=warnings,
        )
        return {"password": "Error: No available characters.", "strength": strength_info, "error": True}

    enforce_all = require_all_sets and len(active_classes) > 1 and length >= len(active_classes)
    if require_all_sets and len(active_classes) > length:
        warnings.append("Length is shorter than the number of active sets.")

    if enforce_all:
        entropy = _exact_constrained_entropy(length, [len(c) for c in active_classes])
    else:
        entropy = length * math.log2(pool_size)

    strength_info = get_strength_from_entropy(
        entropy,
        pool_size=pool_size,
        pool_unit='chars',
        excluded_count=excluded_count,
        active_sets=len(active_classes),
        required_all_sets=enforce_all,
        warnings=warnings,
    )

    password = _sample_password_chars(length, alphabet, active_classes, enforce_all)

    return {"password": password, "strength": strength_info}


def generate_passphrase(
    length: int = 4,
    separator: str = '-',
    dictionary: str = None,
    include_number: bool = False,
) -> dict:
    """Generates a memorable passphrase from an external dictionary file."""
    length = _parse_int(length, 'length')
    include_number = _parse_bool(include_number, 'include_number')

    if not isinstance(separator, str):
        raise ValueError("Invalid value for 'separator': expected a string.")
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in separator):
        raise ValueError("Invalid value for 'separator': control characters are not allowed.")
    if len(separator) > MAX_SEPARATOR_LENGTH:
        return {
            "password": f"Error: Separator cannot exceed {MAX_SEPARATOR_LENGTH} characters.",
            "strength": get_strength(0, 0),
            "error": True,
        }

    max_words = _get_config('PASSPHRASE_MAX_WORDS', Config.PASSPHRASE_MAX_WORDS)
    if length < 1:
        return {"password": "Error: Number of words must be at least 1.", "strength": get_strength(0, 0), "error": True}
    if length > max_words:
        return {"password": f"Error: Number of words cannot exceed {max_words}.", "strength": get_strength(0, 0), "error": True}

    if not dictionary:
        return {"password": "Error: No dictionary selected.", "strength": get_strength(0, 0), "error": True}
    if not isinstance(dictionary, str):
        raise ValueError("Invalid value for 'dictionary': expected a string.")

    words = load_words_from_file(dictionary)
    word_pool_size = len(words)

    if word_pool_size == 0:
        return {"password": "Error: Selected dictionary is empty or not found.", "strength": get_strength(0, 0), "error": True}

    # Passphrase entropy: H = W * log2(|dictionary|) + (log2(100) if 2-digit number added)
    entropy = length * math.log2(word_pool_size) + (math.log2(100) if include_number else 0.0)
    strength_info = get_strength_from_entropy(
        entropy,
        pool_size=word_pool_size,
        pool_unit='words',
        excluded_count=0,
        active_sets=2 if include_number else 1,
        required_all_sets=False,
        include_number=include_number,
    )

    chosen_parts = [secrets.choice(words) for _ in range(length)]
    if include_number:
        chosen_parts.append(f"{secrets.randbelow(100):02d}")
    passphrase = separator.join(chosen_parts)

    return {"password": passphrase, "strength": strength_info}


def generate_key(key_format: str = 'hex', bits: int = 256) -> dict:
    """Generates cryptographically secure technical keys (Hex, Base64URL, or UUID v4)."""
    if not isinstance(key_format, str) or key_format not in ALLOWED_KEY_FORMATS:
        raise ValueError("Invalid value for 'key_format': expected 'hex', 'base64url', or 'uuid'.")

    if key_format == 'uuid':
        # UUID v4 has 122 random bits (6 bits are fixed for version 4 and RFC 4122 variant)
        value = str(uuid.uuid4())
        strength_info = get_strength_from_entropy(
            122.0,
            pool_size=16,
            pool_unit='hex',
            active_sets=1,
            required_all_sets=False,
        )
        return {"password": value, "strength": strength_info}

    bits = _parse_int(bits, 'bits')
    if bits not in ALLOWED_KEY_BITS:
        raise ValueError(f"Invalid value for 'bits': expected one of {sorted(ALLOWED_KEY_BITS)}.")

    nbytes = bits // 8
    if key_format == 'hex':
        value = secrets.token_hex(nbytes)
        pool_size = 16
        pool_unit = 'hex'
    else:
        value = secrets.token_urlsafe(nbytes)
        pool_size = 64
        pool_unit = 'base64url'

    strength_info = get_strength_from_entropy(
        float(bits),
        pool_size=pool_size,
        pool_unit=pool_unit,
        active_sets=1,
        required_all_sets=False,
    )
    return {"password": value, "strength": strength_info}