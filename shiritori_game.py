from pathlib import Path
import os
import random

from flask import Flask, jsonify, request, send_from_directory


BASE_DIR = Path(__file__).resolve().parent
app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")


@app.after_request
def add_cors_headers(response):
    # The frontend is on GitHub Pages while this API is hosted on Render.
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response


AI_WORDS = (BASE_DIR / "ai_words.txt").read_text(encoding="utf-8").splitlines()
AI_WORD_SET = set(AI_WORDS)
WORDS_BY_FIRST = {}
for ai_word in AI_WORDS:
    WORDS_BY_FIRST.setdefault(ai_word[0], []).append(ai_word)

SMALL_TO_LARGE_KANA = {
    "ぁ": "あ", "ぃ": "い", "ぅ": "う", "ぇ": "え", "ぉ": "お",
    "ゃ": "や", "ゅ": "ゆ", "ょ": "よ", "ゎ": "わ", "っ": "つ",
}
VOWEL_BY_KANA = {}
VOWEL_ROWS = [
    "あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの",
    "はひふへほ", "まみむめも", "や-ゆ-よ", "らりるれろ", "わ---を",
    "がぎぐげご", "ざじずぜぞ", "だぢづでど", "ばびぶべぼ", "ぱぴぷぺぽ",
    "ぁぃぅぇぉ", "ゃ-ゅ-ょ",
]
for vowel_row in VOWEL_ROWS:
    for index, kana in enumerate(vowel_row):
        if kana != "-":
            VOWEL_BY_KANA[kana] = "あいうえお"[index]
VOWEL_BY_KANA["ゔ"] = "う"


def word_exists_in_dictionary(word):
    # Apple Dictionary APIs are unavailable on Render/Linux. Validate against
    # the bundled Japanese word list so the same check works on every host.
    return to_hiragana(word) in AI_WORD_SET


def to_hiragana(text):
    return "".join(
        chr(ord(character) - 0x60) if "ァ" <= character <= "ヶ" else character
        for character in text
    )


def get_next_letter(word):
    characters = list(to_hiragana(word))
    last_character = characters[-1]
    if last_character == "ー" and len(characters) > 1:
        previous_character = characters[-2]
        last_character = VOWEL_BY_KANA.get(previous_character, previous_character)
    return SMALL_TO_LARGE_KANA.get(last_character, last_character)


def available_ai_words(letter, used_words, word_limit):
    return [
        word
        for word in WORDS_BY_FIRST.get(letter, [])
        if word not in used_words
        and not word.endswith("ん")
        and (word_limit is None or len(word) == word_limit)
    ]


@app.get("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.post("/check-word")
def check_word():
    data = request.get_json(silent=True) or {}
    word = data.get("word", "")

    if not isinstance(word, str) or not word.strip():
        return jsonify({"error": "単語を送ってください。"}), 400

    word = word.strip()
    return jsonify({"word": word, "exists": word_exists_in_dictionary(word)})


@app.post("/ai-word")
def ai_word():
    data = request.get_json(silent=True) or {}
    required_letter = data.get("required_letter", "")
    submitted_words = data.get("used_words", [])
    word_limit = data.get("word_limit")
    difficulty = data.get("difficulty", "normal")

    if not isinstance(required_letter, str) or len(required_letter) != 1:
        return jsonify({"error": "次に必要な文字が不正です。"}), 400
    if not isinstance(submitted_words, list):
        return jsonify({"error": "使用済み単語の一覧が不正です。"}), 400
    if word_limit is not None and (not isinstance(word_limit, int) or not 3 <= word_limit <= 8):
        return jsonify({"error": "文字数制限が不正です。"}), 400
    if difficulty not in {"easy", "normal", "hard"}:
        return jsonify({"error": "難易度が不正です。"}), 400

    required_letter = to_hiragana(required_letter)
    used_words = {
        to_hiragana(word.strip())
        for word in submitted_words
        if isinstance(word, str) and word.strip()
    }
    candidates = available_ai_words(required_letter, used_words, word_limit)
    if not candidates:
        return jsonify({"word": None, "pass": True})

    # 次に返せる候補数を見て、難易度ごとに選ぶ範囲を変える。
    scored_candidates = []
    for candidate in candidates:
        next_letter = get_next_letter(candidate)
        reply_count = len(available_ai_words(next_letter, used_words | {candidate}, None))
        scored_candidates.append((reply_count, candidate))

    scored_candidates.sort(key=lambda item: item[0])

    if difficulty == "hard":
        selection_pool = [item for item in scored_candidates if item[0] == scored_candidates[0][0]]
    elif difficulty == "easy":
        easy_boundary = scored_candidates[len(scored_candidates) // 2][0]
        selection_pool = [item for item in scored_candidates if item[0] >= easy_boundary]
    else:
        middle_index = len(scored_candidates) // 2
        middle_score = scored_candidates[middle_index][0]
        selection_pool = [item for item in scored_candidates if item[0] == middle_score]

    return jsonify({"word": random.choice(selection_pool)[1]})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")))
