import functools
import math
import os
import secrets
import string
from flask import current_app, has_app_context
from app.config import Config

SYMBOLS = '!@#$%^&*()_+-=[]{}|;'
MAX_SEPARATOR_LENGTH = 32
ALLOWED_PASSWORD_OPTIONS = frozenset({'length', 'upper', 'lower', 'digits', 'symbols', 'exclude_chars'})
ALLOWED_PASSPHRASE_OPTIONS = frozenset({'length', 'separator', 'dictionary'})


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


def get_strength_from_entropy(entropy, *, empty: bool = False):
    """Calculates password strength based on a given entropy value."""
    if empty or entropy < 0:
        return {"text": "", "time_to_crack": "", "entropy": 0}
    if entropy == 0:
        return {"text": "Very Weak", "time_to_crack": "~ instantly to crack", "entropy": 0}

    # For very high entropy, the time to crack is effectively infinite and can cause overflow
    if entropy > 128:  # 128 bits is already astronomically secure
        time_str = "centuries"
    else:
        # Time to crack estimation (assuming 1 trillion guesses per second)
        guesses_per_second = 1_000_000_000_000
        seconds_to_crack = (2 ** entropy) / guesses_per_second
        time_str = _format_duration(seconds_to_crack)

    # Determine strength text based on entropy
    if entropy < 40:
        text = "Very Weak"
    elif entropy < 60:
        text = "Weak"
    elif entropy < 80:
        text = "Medium"
    elif entropy < 100:
        text = "Strong"
    else:
        text = "Excellent"

    return {"text": text, "time_to_crack": f"~ {time_str} to crack", "entropy": round(entropy)}


def get_strength(password_length, pool_size):
    """Calculates password strength based on entropy."""
    if pool_size <= 0 or password_length <= 0:
        return get_strength_from_entropy(0, empty=True)

    # Entropy calculation: H = L * log2(N)
    entropy = password_length * math.log2(pool_size)
    return get_strength_from_entropy(entropy)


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
    if not isinstance(mode, str) or mode not in ('password', 'passphrase'):
        raise ValueError("Invalid mode. Expected 'password' or 'passphrase'.")

    max_quantity = _get_config('MAX_QUANTITY', Config.MAX_QUANTITY)
    raw_quantity = options.pop('quantity', 1)
    quantity = _parse_int(raw_quantity, 'quantity')
    quantity = max(1, min(quantity, max_quantity))

    allowed_options = ALLOWED_PASSPHRASE_OPTIONS if mode == 'passphrase' else ALLOWED_PASSWORD_OPTIONS
    unknown_options = set(options.keys()) - allowed_options
    if unknown_options:
        raise ValueError(f"Unknown option(s) for {mode} mode: {', '.join(sorted(unknown_options))}.")

    generator_fn = generate_passphrase if mode == 'passphrase' else generate_password

    first_result = generator_fn(**options)
    if first_result.get('error'):
        return [first_result]

    results = [first_result]
    for _ in range(quantity - 1):
        results.append(generator_fn(**options))
    return results


def generate_password(length: int = 16, upper: bool = True, lower: bool = True, digits: bool = True,
                      symbols: bool = True, exclude_chars: str = '') -> dict:
    """Generates a standard password."""
    length = _parse_int(length, 'length')
    upper = _parse_bool(upper, 'upper')
    lower = _parse_bool(lower, 'lower')
    digits = _parse_bool(digits, 'digits')
    symbols = _parse_bool(symbols, 'symbols')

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

    alphabet = ''
    if upper:
        alphabet += string.ascii_uppercase
    if lower:
        alphabet += string.ascii_lowercase
    if digits:
        alphabet += string.digits
    if symbols:
        alphabet += SYMBOLS
    if exclude_chars:
        excluded_set = set(exclude_chars)
        alphabet = ''.join(ch for ch in alphabet if ch not in excluded_set)

    pool_size = len(alphabet)
    strength_info = get_strength(length, pool_size)

    if pool_size == 0:
        return {"password": "Error: No available characters.", "strength": strength_info, "error": True}

    password = ''.join(secrets.choice(alphabet) for _ in range(length))

    return {"password": password, "strength": strength_info}


def generate_passphrase(length: int = 4, separator: str = '-', dictionary: str = None) -> dict:
    """Generates a memorable passphrase from an external dictionary file."""
    length = _parse_int(length, 'length')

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

    # Passphrase entropy is based on the number of possible words
    entropy = length * math.log2(word_pool_size)
    strength_info = get_strength_from_entropy(entropy)

    chosen_words = [secrets.choice(words) for _ in range(length)]
    passphrase = separator.join(chosen_words)

    return {"password": passphrase, "strength": strength_info}