# NovaPass 🔐

A modern, security-hardened, and educational password & passphrase generator built with Python/Flask, Tailwind CSS v4, and daisyUI v5. Ready for self-hosted Internet deployment behind a reverse proxy.

![NovaPass Interface](imgs/novapass.png)

## ✨ Features

- **Four Modes in One Clean Interface:**
  - **Password Mode:** CSPRNG-backed generation (`secrets`), 4 to 1024 characters, guaranteed inclusion of every active character set via uniform rejection sampling, character-type color coding (letters / digits / symbols), and exclusion presets (**Confusable** `i I l L 1 o O 0 |` and **URL / Shell-safe**).
  - **Passphrase Mode:** Diceware-style wordlists (**French alt Diceware** & **official EFF Large Wordlist**, 7,776 words each = ~12.9 bits/word), custom separators, and optional cryptographically random 2-digit number (`00–99`, +6.6 bits).
  - **Technical Key Mode:** Generate cryptographic **Hex** (128–512 bits), **Base64URL** (128–512 bits), or **UUID v4** (RFC 4122, 122 random bits) keys for API tokens, `SECRET_KEY`s, and encryption keys.
  - **Analyze Mode (100% Local + Opt-in HIBP):** Audit any existing password strictly inside your browser — zero automatic network requests — with entropy estimation, character diversity check, weak pattern detection, and an **opt-in Have I Been Pwned k-Anonymity check** (only the first 5 SHA-1 characters are proxied via `/api/hibp/<prefix>` with `Add-Padding: true`).
- **1-Click Quick Profiles:** `Standard`, `PIN`, `Wi-Fi`, `API Key`, and `Diceware`.
- **Honest, Educational Entropy Engine & NATO Phonetic Spelling:**
  - Exact Shannon entropy via Inclusion-Exclusion when all active sets are required.
  - Expandable **Details** breakdown comparing fast offline GPU cracking ($10^{11}$ guesses/s) vs. slow salted hashing (Argon2id / bcrypt at $10^4$ guesses/s), effective pool size, live exclusion counts, and **NATO phonetic spelling** (localized FR / EN) for dictating or transcribing complex secrets without error.
- **Ephemeral Local QR Code (Plain & Wi-Fi), Clipboard Auto-Clear & Batch Export:**
  - Generate an SVG QR code 100% locally in the browser — with an optional **Wi-Fi QR Code (WPA/WPA2)** toggle for instant mobile onboarding.
  - Optional **30-second automatic clipboard clearing** after copy.
  - Generate up to 100 credentials at once, select/copy individual items, or export as **CSV** (RFC 4180 + CWE-1236 safe) or raw **TXT** (one per line).
- **Modern UX & Accessibility:**
  - Calm Solar-Nova ambient aurora background with automatic Light / Dark theme detection + manual toggle.
  - Bilingual **FR / EN** interface with automatic browser language detection.
  - Keyboard shortcuts (`G` Generate, `C` Copy, `M` Switch mode) and `prefers-reduced-motion` support.
- **Hardened for Internet Exposure Behind a Reverse Proxy:**
  - Strict zero-`unsafe-inline` Content Security Policy across the entire app (including native OpenAPI 3.0 docs).
  - `Cache-Control: no-store` on HTML and API responses, HSTS behind TLS, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and cross-origin/cross-site (`Origin` & `Sec-Fetch-Site`) protection.
  - `ProxyFix` support (`TRUSTED_PROXY_HOPS`), `TRUSTED_HOSTS` validation, bounded-memory per-IP rate limiting, 16 KB payload cap, and non-root read-only Docker container.

## 🛠️ Tech Stack

- **Backend:** Python 3.13, Flask 3.1, Gunicorn 27 (native OpenAPI 3.0.3 spec — no legacy Flasgger)
- **Frontend:** HTML, Tailwind CSS v4, daisyUI v5, Vanilla JavaScript (zero third-party CDNs)
- **Containerization:** Docker, Docker Compose

## 🚀 Getting Started

### Local Development (with hot-reload & API docs)

```bash
git clone https://github.com/ClementLG/NovaPass.git
cd NovaPass
docker compose -f docker-compose.dev.yml up --build
```

Open `http://127.0.0.1:5000` in your browser (API docs available at `http://127.0.0.1:5000/apidocs` and OpenAPI JSON at `/apispec.json`).

### Production Behind a Reverse Proxy

Copy [.env.example](.env.example) to `.env`, set `TRUSTED_HOSTS` to your public domain, and attach the service in [docker-compose.yml](docker-compose.yml) to your reverse proxy network (keep port `5000` unexposed on the host):

```bash
cp .env.example .env
# Edit .env (set TRUSTED_HOSTS=novapass.example.com, etc.)
docker compose up -d --build
```

#### Environment Variables

| Variable | Default (Prod) | Description |
| --- | --- | --- |
| `TRUSTED_PROXY_HOPS` | `1` | Number of trusted reverse proxy hops (`2` if behind Cloudflare + Nginx/Traefik, `0` for direct access) |
| `TRUSTED_HOSTS` | *(unset)* | Comma-separated allowed public hostnames (e.g. `novapass.example.com`) to prevent Host header spoofing |
| `ENABLE_API_DOCS` | `false` | Enable `/apidocs` and `/apispec.json` (`ENABLE_SWAGGER` alias also supported) |
| `ENABLE_HIBP` | `true` | Enable opt-in `/api/hibp/<prefix>` k-Anonymity breach check proxy |
| `RATE_LIMIT_ENABLED` | `true` | Enable per-IP sliding-window rate limiting on `/api/*` |
| `RATE_LIMIT_GENERATE` | `60` | Max `/api/generate` requests per client IP per window |
| `RATE_LIMIT_DICTIONARIES` | `30` | Max `/api/dictionaries` requests per client IP per window |
| `RATE_LIMIT_HIBP` | `20` | Max `/api/hibp/<prefix>` requests per client IP per window |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Sliding rate-limit window duration in seconds |
| `FORCE_HSTS` | `false` | Force `Strict-Transport-Security` header (auto-enabled whenever `X-Forwarded-Proto: https`) |
| `SECRET_KEY` | *(random)* | Optional Flask secret key (randomly generated via `secrets.token_hex(32)` if unset) |

#### Example Nginx Reverse Proxy Snippet

```nginx
location / {
    proxy_pass http://novapass-web:5000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    client_max_body_size 32k;
}
```

### Custom Dictionaries

Place plain-text `.txt` wordlists (one word per line) inside `./dictionaries/`. NovaPass automatically detects and caches them without restarting.

### Recompiling CSS (optional)

Pre-compiled CSS is included in `app/static/css/output.css`. To rebuild after editing templates or styles:

```bash
npm install
npm run build:css
```

## License

This project is licensed under the GNU General Public License v3.0 (GPLv3) - see the [LICENSE](LICENSE) file for details.
