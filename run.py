# run.py
import os
from app import create_app

app = create_app()

if __name__ == '__main__':
    debug_mode = os.environ.get('FLASK_DEBUG', 'false').lower() in ('1', 'true', 'yes')
    host = os.environ.get('FLASK_HOST', '127.0.0.1')
    try:
        port = int(os.environ.get('FLASK_PORT', '5000'))
    except ValueError:
        port = 5000
    app.run(host=host, port=port, debug=debug_mode)