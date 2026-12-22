# app/__init__.py
import os
import secrets
from urllib.parse import urlparse
from flask import Flask, g, jsonify, request, url_for
from flasgger import Swagger
from werkzeug.middleware.proxy_fix import ProxyFix
from .config import Config, _env_bool, _env_int, _env_list
from .core.rate_limiter import SlidingWindowRateLimiter

STRICT_CSP = (
    "default-src 'none'; "
    "script-src 'self'; "
    "style-src 'self'; "
    "img-src 'self' data:; "
    "font-src 'self'; "
    "connect-src 'self'; "
    "base-uri 'none'; "
    "form-action 'self'; "
    "frame-ancestors 'none'; "
    "object-src 'none'"
)

SWAGGER_CSP = (
    "default-src 'self'; "
    "script-src 'self' 'unsafe-inline'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "font-src 'self' data:; "
    "base-uri 'none'; "
    "frame-ancestors 'none'; "
    "object-src 'none'"
)

HSTS_HEADER = 'max-age=31536000; includeSubDomains'


def _is_same_origin(origin_header: str) -> bool:
    """Verifies that a browser Origin header matches the current request scheme and host."""
    try:
        parsed_origin = urlparse(origin_header)
        parsed_host = urlparse(request.host_url)
    except ValueError:
        return False
    return (
        parsed_origin.scheme in ('http', 'https')
        and parsed_origin.scheme == parsed_host.scheme
        and parsed_origin.netloc.lower() == parsed_host.netloc.lower()
    )


def create_app(config_overrides=None):
    """Crée et configure l'instance de l'application Flask."""
    app = Flask(__name__)
    app.config.from_object(Config)

    # Re-evaluate dynamic runtime environment variables so per-app tests & overrides work cleanly
    app.config['ENABLE_SWAGGER'] = _env_bool('ENABLE_SWAGGER', False)
    app.config['TRUSTED_PROXY_HOPS'] = _env_int('TRUSTED_PROXY_HOPS', 1)
    app.config['TRUSTED_HOSTS'] = _env_list('TRUSTED_HOSTS')
    app.config['FORCE_HSTS'] = _env_bool('FORCE_HSTS', False)
    app.config['RATE_LIMIT_ENABLED'] = _env_bool('RATE_LIMIT_ENABLED', True)
    app.config['RATE_LIMIT_WINDOW_SECONDS'] = _env_int('RATE_LIMIT_WINDOW_SECONDS', 60)
    app.config['RATE_LIMIT_GENERATE'] = _env_int('RATE_LIMIT_GENERATE', 60)
    app.config['RATE_LIMIT_DICTIONARIES'] = _env_int('RATE_LIMIT_DICTIONARIES', 30)
    app.config['RATE_LIMIT_MAX_CLIENTS'] = _env_int('RATE_LIMIT_MAX_CLIENTS', 10_000)
    app.config['SESSION_COOKIE_SECURE'] = _env_bool('SESSION_COOKIE_SECURE', True)

    if config_overrides:
        app.config.update(config_overrides)

    # Trust reverse proxy X-Forwarded-* headers for exact number of trusted proxy hops
    proxy_hops = max(0, int(app.config.get('TRUSTED_PROXY_HOPS', 1)))
    if proxy_hops > 0:
        app.wsgi_app = ProxyFix(
            app.wsgi_app,
            x_for=proxy_hops,
            x_proto=proxy_hops,
            x_host=proxy_hops,
            x_port=proxy_hops,
            x_prefix=proxy_hops,
        )

    swagger_enabled = bool(app.config.get('ENABLE_SWAGGER', False))
    if swagger_enabled:
        Swagger(app)

    if not app.config.get('SECRET_KEY'):
        app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY') or secrets.token_hex(32)

    rate_limiters = {
        '/api/generate': SlidingWindowRateLimiter(
            max_requests=app.config['RATE_LIMIT_GENERATE'],
            window_seconds=app.config['RATE_LIMIT_WINDOW_SECONDS'],
            max_clients=app.config['RATE_LIMIT_MAX_CLIENTS'],
        ),
        '/api/dictionaries': SlidingWindowRateLimiter(
            max_requests=app.config['RATE_LIMIT_DICTIONARIES'],
            window_seconds=app.config['RATE_LIMIT_WINDOW_SECONDS'],
            max_clients=app.config['RATE_LIMIT_MAX_CLIENTS'],
        ),
    }

    @app.before_request
    def enforce_request_protections():
        # Block Swagger UI external spec URL injection if Swagger is enabled
        if swagger_enabled and request.path.startswith('/apidocs'):
            lowered_args = {k.lower() for k in request.args.keys()}
            if lowered_args & {'url', 'configurl'}:
                return jsonify({"error": "External Swagger spec URLs are not allowed."}), 400

        # Block cross-site browser requests against state/compute API endpoints
        if request.path == '/api/generate' and request.method == 'POST':
            sec_fetch_site = request.headers.get('Sec-Fetch-Site', '').strip().lower()
            if sec_fetch_site == 'cross-site':
                return jsonify({"error": "Cross-site requests are not allowed."}), 403

            origin = request.headers.get('Origin', '').strip()
            if origin and not _is_same_origin(origin):
                return jsonify({"error": "Cross-origin requests are not allowed."}), 403

        # Per-client IP rate limiting (uses ProxyFix-resolved remote_addr behind proxy)
        if app.config.get('RATE_LIMIT_ENABLED', True) and request.path in rate_limiters:
            limiter = rate_limiters[request.path]
            client_ip = request.remote_addr or 'unknown'
            allowed, remaining, reset_after = limiter.check(client_ip)
            g.rate_limit_headers = {
                'X-RateLimit-Limit': str(limiter.max_requests),
                'X-RateLimit-Remaining': str(remaining),
                'X-RateLimit-Reset': str(reset_after),
            }
            if not allowed:
                resp = jsonify({"error": "Too many requests. Please try again later."})
                resp.status_code = 429
                resp.headers['Retry-After'] = str(reset_after)
                return resp

        return None

    @app.after_request
    def apply_security_headers(response):
        is_swagger_path = swagger_enabled and request.path.startswith(
            ('/apidocs', '/flasgger_static', '/apispec_1.json')
        )
        response.headers.setdefault('Content-Security-Policy', SWAGGER_CSP if is_swagger_path else STRICT_CSP)
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'DENY')
        response.headers.setdefault('Referrer-Policy', 'no-referrer')
        response.headers.setdefault(
            'Permissions-Policy',
            'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
        )
        response.headers.setdefault('Cross-Origin-Opener-Policy', 'same-origin')
        response.headers.setdefault('Cross-Origin-Resource-Policy', 'same-origin')

        if request.is_secure or app.config.get('FORCE_HSTS', False):
            response.headers.setdefault('Strict-Transport-Security', HSTS_HEADER)

        rate_headers = getattr(g, 'rate_limit_headers', None)
        if rate_headers:
            for header_name, header_value in rate_headers.items():
                response.headers[header_name] = header_value

        if request.path == '/' or request.path.startswith('/api/') or request.path == '/healthz':
            response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, private'
            response.headers['Pragma'] = 'no-cache'
            response.headers['Expires'] = '0'

        if request.path.startswith('/api/') or request.path == '/healthz':
            response.headers.setdefault('X-Robots-Tag', 'noindex, nofollow')

        return response

    @app.errorhandler(400)
    def handle_bad_request(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Bad request."}), 400
        return error

    @app.errorhandler(403)
    def handle_forbidden(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Forbidden."}), 403
        return error

    @app.errorhandler(404)
    def handle_not_found(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Endpoint not found."}), 404
        return error

    @app.errorhandler(405)
    def handle_method_not_allowed(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Method not allowed."}), 405
        return error

    @app.errorhandler(413)
    def handle_payload_too_large(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Request payload is too large."}), 413
        return error

    @app.errorhandler(429)
    def handle_too_many_requests(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Too many requests. Please try again later."}), 429
        return error

    @app.errorhandler(500)
    def handle_internal_error(error):
        if request.path.startswith('/api/'):
            return jsonify({"error": "Internal server error."}), 500
        return error

    # Importer et enregistrer le blueprint
    from .main.routes import main as main_blueprint
    app.register_blueprint(main_blueprint)

    @app.context_processor
    def inject_static_url():
        def static_url(filename: str) -> str:
            filepath = os.path.join(app.static_folder, filename)
            try:
                version = int(os.path.getmtime(filepath))
                return url_for('static', filename=filename, v=version)
            except OSError:
                return url_for('static', filename=filename)
        return {'static_url': static_url}

    return app