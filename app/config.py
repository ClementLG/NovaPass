import os


def _env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in ('1', 'true', 'yes', 'on')


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None:
        return default
    try:
        return int(raw.strip())
    except ValueError:
        return default


def _env_list(name: str):
    raw = os.environ.get(name, '').strip()
    if not raw:
        return None
    items = [item.strip() for item in raw.split(',') if item.strip()]
    return items or None


class Config:
    # Password Generator Settings
    PASSWORD_MIN_LENGTH = 4
    PASSWORD_MAX_LENGTH = 1024
    PASSWORD_DEFAULT_LENGTH = 16
    PASSWORD_SLIDER_MAX = 64

    # Passphrase Generator Settings
    PASSPHRASE_MIN_WORDS = 3
    PASSPHRASE_MAX_WORDS = 20
    PASSPHRASE_SLIDER_MAX = 10
    PASSPHRASE_DEFAULT_WORDS = 6

    # Dictionaries path & safety limits
    DICTIONARY_DIR = os.path.join(os.path.dirname(__file__), '..', 'dictionaries')
    MAX_DICTIONARY_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

    # UI and API limits
    MAX_QUANTITY = 100
    MAX_EXCLUDE_CHARS_LENGTH = 512
    MAX_CONTENT_LENGTH = 16 * 1024  # 16 KB max request body

    # Reverse proxy & host validation settings
    TRUSTED_PROXY_HOPS = _env_int('TRUSTED_PROXY_HOPS', 1)
    TRUSTED_HOSTS = _env_list('TRUSTED_HOSTS')
    FORCE_HSTS = _env_bool('FORCE_HSTS', False)

    # Rate limiting settings (per client IP, per window)
    RATE_LIMIT_ENABLED = _env_bool('RATE_LIMIT_ENABLED', True)
    RATE_LIMIT_WINDOW_SECONDS = _env_int('RATE_LIMIT_WINDOW_SECONDS', 60)
    RATE_LIMIT_GENERATE = _env_int('RATE_LIMIT_GENERATE', 60)
    RATE_LIMIT_DICTIONARIES = _env_int('RATE_LIMIT_DICTIONARIES', 30)
    RATE_LIMIT_HIBP = _env_int('RATE_LIMIT_HIBP', 20)
    RATE_LIMIT_MAX_CLIENTS = _env_int('RATE_LIMIT_MAX_CLIENTS', 10_000)

    # Cookie & API documentation security settings (secure defaults for internet exposure)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'
    SESSION_COOKIE_SECURE = _env_bool('SESSION_COOKIE_SECURE', True)
    ENABLE_SWAGGER = _env_bool('ENABLE_SWAGGER', False)
    ENABLE_HIBP = _env_bool('ENABLE_HIBP', True)