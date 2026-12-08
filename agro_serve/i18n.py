# i18n.py - translations for AGRO SERVE
# Every language lives in its own text file: translations/<code>.txt
#   line format:   <id>|<translation>       (the id matches translations/keys.txt)
#   alias lines:   @<option>|word1,word2    (extra words the mic should understand, e.g. @Black Soil|...)
# A missing line simply shows the English text, so a page never breaks.
# TO ADD A LANGUAGE: add one line to LANG_META below, copy translations/keys.txt to <code>.txt and
# replace the English with the translation.
import os, re
from flask import g

# code, name shown in the menu, speech language code (for mic and read-aloud)
LANG_META = [
    ("hi", "हिन्दी", "hi-IN"),
    ("kn", "ಕನ್ನಡ", "kn-IN"),
    ("te", "తెలుగు", "te-IN"),
    ("mr", "मराठी", "mr-IN"),
    ("ta", "தமிழ்", "ta-IN"),
    ("bn", "বাংলা", "bn-IN"),
]
LANGS = {"en": "English", **{c: n for c, n, _ in LANG_META}}
SPEECH = {"en": "en-IN", **{c: s for c, _, s in LANG_META}}

_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "translations")

def _read(name):
    with open(os.path.join(_DIR, name), encoding="utf-8") as f:
        return [line.rstrip("\n") for line in f if line.strip()]

KEYS = {}                                        # id -> English sentence
for _line in _read("keys.txt"):
    _id, _eng = _line.split("|", 1)
    KEYS[_id] = _eng

TRANS = {}                                       # language code -> {English: translation}
NATIVE_ALIASES = {}                              # option -> extra spoken words, from all languages
for _code, _, _ in LANG_META:
    TRANS[_code] = {}
    if not os.path.exists(os.path.join(_DIR, _code + ".txt")):
        continue
    for _line in _read(_code + ".txt"):
        _left, _text = _line.split("|", 1)
        if _left.startswith("@"):
            NATIVE_ALIASES.setdefault(_left[1:], []).extend(w.strip() for w in _text.split(",") if w.strip())
        elif _left in KEYS and _text.strip():
            TRANS[_code][KEYS[_left]] = _text

# Words a farmer might SAY for each dropdown option (English, romanised Hindi, Hindi, Kannada).
# The mic matches the spoken words against these. Add more words here if the mic misses something.
ALIASES = {
    "Black Soil": ["black soil", "black", "kali mitti", "kali", "काली मिट्टी", "काली", "ಕಪ್ಪು ಮಣ್ಣು", "ಕಪ್ಪು", "ಕರಿ ಮಣ್ಣು"],
    "Red Soil": ["red soil", "red", "lal mitti", "lal", "लाल मिट्टी", "लाल", "ಕೆಂಪು ಮಣ್ಣು", "ಕೆಂಪು"],
    "Sandy Soil": ["sandy soil", "sandy", "sand", "reteeli", "रेतीली मिट्टी", "रेतीली", "बलुई", "ಮರಳು ಮಣ್ಣು", "ಮರಳು"],
    "Clay Soil": ["clay soil", "clay", "chikni", "चिकनी मिट्टी", "चिकनी", "ಜೇಡಿ ಮಣ್ಣು", "ಜೇಡಿ"],
    "Alluvial Soil": ["alluvial soil", "alluvial", "jalodh", "जलोढ़ मिट्टी", "जलोढ़", "जलोढ", "ಮೆಕ್ಕಲು ಮಣ್ಣು", "ಮೆಕ್ಕಲು"],
    "Loamy Soil": ["loamy soil", "loamy", "loam", "domat", "दोमट मिट्टी", "दोमट", "ಗೋಡು ಮಣ್ಣು", "ಗೋಡು", "ಲೋಮಿ"],
    "Kharif": ["kharif", "kharip", "karif", "kareef", "khareef", "carry f", "carry if", "carrie f", "monsoon", "खरीफ", "खरीफ़", "ಖಾರಿಫ್", "ಮುಂಗಾರು"],
    "Rabi": ["rabi", "rabbi", "ravi", "robbie", "robby", "rubby", "winter", "रबी", "ರಬಿ", "ಹಿಂಗಾರು"],
    "Zaid": ["zaid", "zayed", "zade", "zed", "said", "jayad", "summer", "ज़ायद", "जायद", "ಜೈದ್", "ಬೇಸಿಗೆ"],
    "Low": ["low", "kam", "कम", "ಕಡಿಮೆ"],
    "Moderate": ["moderate", "medium", "madhyam", "मध्यम", "मीडियम", "ಮಧ್ಯಮ"],
    "High": ["high", "zyada", "jyada", "ज़्यादा", "ज्यादा", "अधिक", "ಹೆಚ್ಚು"],
}

# Messages the browser JavaScript needs (sent to the page once as JSON)
JS_KEYS = ["Speak", "Stop", "Listening…", "I heard:", "Sorry, I did not catch that. Please try again.",
           "Voice input is not supported in this browser. Please use Chrome or Edge.",
           "Microphone permission was blocked. Please allow it in your browser.",
           "Voice input needs an internet connection.",
           "Please say your name", "Which district is your farm in?",
           "What is your soil type? For example black, red or sandy.", "Which season? Kharif, Rabi or Zaid.",
           "How much rainfall do you expect, in millimetres?", "How much water do you have? Low, moderate or high.",
           "How many acres of land do you have?", "All done! Press the button to see your crops."]

def _table():
    return TRANS.get(g.get("lang", "en"))

def t(text):
    """Translate a fixed sentence. Unknown text is returned unchanged (English)."""
    table = _table()
    return table.get(text, text) if table else text

def term(text):
    """Translate a single word such as a soil, season, water level or crop name.
    Also handles lowercase ('high' -> translated, lowercase)."""
    table = _table()
    if not table or not isinstance(text, str):
        return text
    if text in table:
        return table[text]
    if text.capitalize() in table:
        return table[text.capitalize()].lower()
    return text

def tf(fmt, **params):
    """Translate a sentence with {placeholders}. Word-like values (soil, season, crop...) are translated too."""
    clean = {}
    for k, v in params.items():
        clean[k] = ", ".join(term(x) for x in v) if isinstance(v, (list, tuple)) else term(v)
    return t(fmt).format(**clean)

def dur(text):
    """'120-150 days' -> translated units."""
    return re.sub(r"[A-Za-z]+", lambda m: t(m.group()), text)

def aliases(value):
    """Words the mic accepts for a dropdown option: English + every language's own words."""
    return "|".join(ALIASES.get(value, []) + NATIVE_ALIASES.get(value, []))
