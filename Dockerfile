# 1. Use an official, lightweight Python image as a base
FROM python:3.13-slim-trixie

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOME=/tmp

# 2. Set the working directory inside the container
WORKDIR /app

# 3. Copy and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 4. Copy application files
COPY app ./app
COPY dictionaries ./dictionaries

# 5. Run as an unprivileged non-root user with read-only application code
RUN adduser --disabled-password --gecos "" --no-create-home appuser \
    && chown -R root:root /app \
    && chmod -R a+rX,a-w /app

USER appuser

# 6. Expose the application port and define healthcheck
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import os, urllib.request; hosts = [h.strip() for h in os.environ.get('TRUSTED_HOSTS', '').split(',') if h.strip()]; h = hosts[0] if hosts else ''; h = ('healthcheck' + h) if h.startswith('.') else h; hdrs = {'Host': h} if h else {}; urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:5000/healthz', headers=hdrs), timeout=3)" || exit 1

# 7. Run with Gunicorn using hardened worker and HTTP parsing limits
CMD [ \
    "gunicorn", \
    "--bind", "0.0.0.0:5000", \
    "--workers", "2", \
    "--threads", "4", \
    "--timeout", "30", \
    "--keep-alive", "5", \
    "--max-requests", "1000", \
    "--max-requests-jitter", "100", \
    "--limit-request-line", "4094", \
    "--limit-request-fields", "50", \
    "--limit-request-field_size", "4096", \
    "--no-control-socket", \
    "--access-logfile", "-", \
    "--error-logfile", "-", \
    "app:create_app()" \
]