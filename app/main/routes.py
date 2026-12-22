import os
from flask import render_template, jsonify, request, Blueprint, current_app
from app.core.password_generator import generate

main = Blueprint('main', __name__)


@main.route('/')
def index():
    return render_template('index.html')


@main.route('/healthz')
def healthz():
    return jsonify({"status": "ok"}), 200


@main.route('/api/dictionaries')
def get_dictionaries():
    """
    Get the list of available dictionaries
    ---
    responses:
      200:
        description: A list of available dictionaries
        schema:
          type: array
          items:
            type: string
    """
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
    """
    Generate a password
    ---
    parameters:
      - name: body
        in: body
        required: true
        schema:
          id: PasswordOptions
          required:
            - mode
          properties:
            mode:
              type: string
              description: The generation mode ('password' or 'passphrase')
              enum: ['password', 'passphrase']
            length:
              type: integer
              description: The length of the password or the number of words for a passphrase
            num_words:
              type: integer
              description: Alias for length in passphrase mode
            quantity:
              type: integer
              description: The number of passwords to generate
            upper:
              type: boolean
              description: Include uppercase letters (password mode)
            lower:
              type: boolean
              description: Include lowercase letters (password mode)
            digits:
              type: boolean
              description: Include digits (password mode)
            symbols:
              type: boolean
              description: Include symbols (password mode)
            dictionary:
              type: string
              description: The dictionary to use for passphrase generation
            separator:
              type: string
              description: Separator between words (passphrase mode)
            exclude_chars:
              type: string
              description: Characters to exclude from the password
            require_all_sets:
              type: boolean
              description: Ensure at least one character from each active set when length allows (default true)
    responses:
      200:
        description: A list of generated passwords
      400:
        description: Invalid request parameters
    """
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