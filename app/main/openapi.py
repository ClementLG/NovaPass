"""Native OpenAPI 3.0.3 specification for NovaPass (replaces legacy Flasgger)."""


def build_openapi_spec() -> dict:
    return {
        "openapi": "3.0.3",
        "info": {
            "title": "NovaPass API",
            "version": "2.0.0",
            "description": (
                "Cryptographically secure password and passphrase generation API "
                "with exact Shannon entropy accounting."
            ),
        },
        "paths": {
            "/healthz": {
                "get": {
                    "summary": "Health check",
                    "description": "Lightweight liveness probe returning HTTP 200.",
                    "responses": {
                        "200": {
                            "description": "Service is healthy",
                            "content": {
                                "application/json": {
                                    "schema": {
                                        "type": "object",
                                        "properties": {"status": {"type": "string", "example": "ok"}},
                                    }
                                }
                            },
                        }
                    },
                }
            },
            "/api/dictionaries": {
                "get": {
                    "summary": "List available passphrase dictionaries",
                    "responses": {
                        "200": {
                            "description": "Sorted list of available .txt wordlist filenames",
                            "content": {
                                "application/json": {
                                    "schema": {
                                        "type": "array",
                                        "items": {"type": "string"},
                                        "example": ["diceware_french_5d.txt", "eff_english_large.txt"],
                                    }
                                }
                            },
                        },
                        "429": {"description": "Rate limit exceeded"},
                    },
                }
            },
            "/api/generate": {
                "post": {
                    "summary": "Generate passwords or passphrases",
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "properties": {
                                        "mode": {
                                            "type": "string",
                                            "enum": ["password", "passphrase", "key"],
                                            "default": "password",
                                        },
                                        "length": {
                                            "type": "integer",
                                            "description": "Password length (1-1024) or word count (1-20)",
                                            "default": 16,
                                        },
                                        "num_words": {
                                            "type": "integer",
                                            "description": "Alias for length in passphrase mode",
                                        },
                                        "quantity": {
                                            "type": "integer",
                                            "minimum": 1,
                                            "maximum": 100,
                                            "default": 1,
                                        },
                                        "upper": {"type": "boolean", "default": True},
                                        "lower": {"type": "boolean", "default": True},
                                        "digits": {"type": "boolean", "default": True},
                                        "symbols": {"type": "boolean", "default": True},
                                        "exclude_chars": {
                                            "type": "string",
                                            "maxLength": 512,
                                            "default": "",
                                        },
                                        "require_all_sets": {"type": "boolean", "default": True},
                                        "dictionary": {
                                            "type": "string",
                                            "description": "Wordlist filename from /api/dictionaries",
                                        },
                                        "separator": {
                                            "type": "string",
                                            "maxLength": 32,
                                            "default": "-",
                                        },
                                        "include_number": {
                                            "type": "boolean",
                                            "default": False,
                                            "description": "Append a cryptographically random 2-digit number (00-99) in passphrase mode (+6.6 bits)",
                                        },
                                        "key_format": {
                                            "type": "string",
                                            "enum": ["hex", "base64url", "uuid"],
                                            "default": "hex",
                                            "description": "Technical key encoding (key mode)",
                                        },
                                        "bits": {
                                            "type": "integer",
                                            "enum": [128, 192, 256, 384, 512],
                                            "default": 256,
                                            "description": "Key entropy in bits for hex/base64url (key mode)",
                                        },
                                    },
                                }
                            }
                        },
                    },
                    "responses": {
                        "200": {
                            "description": "List of generated credentials with entropy metadata",
                            "content": {
                                "application/json": {
                                    "schema": {
                                        "type": "array",
                                        "items": {
                                            "type": "object",
                                            "properties": {
                                                "password": {"type": "string"},
                                                "error": {"type": "boolean"},
                                                "strength": {
                                                    "type": "object",
                                                    "properties": {
                                                        "text": {"type": "string"},
                                                        "entropy": {"type": "number"},
                                                        "time_to_crack": {"type": "string"},
                                                        "time_to_crack_slow": {"type": "string"},
                                                        "pool_size": {"type": "integer"},
                                                        "pool_unit": {"type": "string"},
                                                        "excluded_count": {"type": "integer"},
                                                        "active_sets": {"type": "integer"},
                                                        "required_all_sets": {"type": "boolean"},
                                                        "advice": {"type": "string"},
                                                        "warnings": {
                                                            "type": "array",
                                                            "items": {"type": "string"},
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    }
                                }
                            },
                        },
                        "400": {"description": "Invalid parameters or JSON payload"},
                        "403": {"description": "Cross-origin or cross-site browser request blocked"},
                        "413": {"description": "Request payload too large (>16 KB)"},
                        "429": {"description": "Rate limit exceeded"},
                    },
                }
            },
            "/api/hibp/{prefix}": {
                "get": {
                    "summary": "k-Anonymity HIBP breach range proxy",
                    "description": "Forwards only a 5-character SHA-1 hex prefix to HIBP with Add-Padding enabled.",
                    "parameters": [
                        {
                            "name": "prefix",
                            "in": "path",
                            "required": True,
                            "schema": {"type": "string", "pattern": "^[0-9A-Fa-f]{5}$"},
                        }
                    ],
                    "responses": {
                        "200": {"description": "Plain-text list of matching SHA-1 hash suffixes and counts"},
                        "400": {"description": "Invalid 5-char hex prefix"},
                        "429": {"description": "Rate limit exceeded"},
                        "503": {"description": "Upstream HIBP service unavailable"},
                    },
                }
            },
        },
    }
