import os
from flask import abort, Blueprint, current_app, jsonify, render_template, request
from app.core.password_generator import generate
from app.main.openapi import build_openapi_spec

main = Blueprint('main', __name__)


@main.route('/')
def index():
    return render_template('index.html')


@main.route('/healthz')
def healthz():
    return jsonify({"status": "ok"}), 200


@main.route('/apidocs')
@main.route('/apidocs/')
def api_docs():
    if not current_app.config.get('ENABLE_SWAGGER', False):
        abort(404)
    return render_template('apidocs.html')


@main.route('/apispec.json')
def api_spec():
    if not current_app.config.get('ENABLE_SWAGGER', False):
        abort(404)
    return jsonify(build_openapi_spec())


@main.route('/api/dictionaries')
def get_dictionaries():
    """Returns the sorted list of available .txt dictionaries."""
    try:
        dict_path = os.path.realpath(current_app.config['DICTIONARY_DIR'])
        if not os.path.isdir(dict_path):
            return jsonify([])

        # Only list regular .txt files residing inside DICTIONARY_DIR (no symlink escapes)
        available_dicts = []
        for filename in os.listdir(dict_path):
            if not filename.endswith('.txt'):
                continue
            full_path = os.path.realpath(os.path.join(dict_path, filename))
            try:
                if os.path.commonpath([dict_path, full_path]) != dict_path:
                    continue
            except ValueError:
                continue
            if os.path.isfile(full_path):
                available_dicts.append(filename)

        return jsonify(sorted(available_dicts))
    except Exception as e:
        current_app.logger.error("Error reading dictionaries: %s", e)
        return jsonify([]), 500


@main.route('/api/generate', methods=['POST'])
def api_generate_password():
    """Generates passwords or passphrases based on validated JSON options."""
    try:
        raw_options = request.get_json(silent=True)
    except RecursionError:
        return jsonify({"error": "Invalid JSON payload."}), 400

    if not isinstance(raw_options, dict):
        return jsonify({"error": "Invalid JSON payload. Expected a JSON object."}), 400

    options = dict(raw_options)
    if 'num_words' in options:
        options['length'] = options.pop('num_words')

    # Get the mode and pass all other options
    mode = options.pop('mode', 'password')

    try:
        result_data = generate(mode=mode, **options)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    return jsonify(result_data)