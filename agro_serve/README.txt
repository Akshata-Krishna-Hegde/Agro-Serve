PHOTO SLOTS - put free photos (Unsplash / Pexels, JPG, about 1200px wide) here.
The website picks them up automatically. Missing photos show a green placeholder.

  hero.jpg            large green crop field (home page, right side of hero)
  benefits.jpg        farmer in a field (home page, benefits section)
  crops/rice.jpg  crops/wheat.jpg  crops/maize.jpg  crops/cotton.jpg
  crops/groundnut.jpg  crops/ragi.jpg  crops/sugarcane.jpg
  crops/jowar.jpg  crops/millets.jpg

Tip: compress each photo (e.g. squoosh.app) to under 200 KB for fast free hosting.

LANGUAGES AND VOICE (added)
  i18n.py            all Hindi and Kannada text. Missing text falls back to English.
  public/js/voice.js mic buttons, "Fill the form by voice" and "Read aloud".
  To add a language: add it to LANGS, SPEECH and _IDX in i18n.py, then add a value to each TR entry.
  Voice needs Chrome or Edge, an internet connection and microphone permission. Use https when you deploy.

ADDING A LANGUAGE (new way)
  1. Add a line to LANG_META in i18n.py, e.g. ("ta", "தமிழ்", "ta-IN").
  2. Copy translations/keys.txt to translations/ta.txt and replace each English sentence with the translation
     (keep the number and the | in front, and keep {placeholders} such as {name} exactly as they are).
  3. At the end of the file add the words farmers say for dropdown options, e.g.  @Black Soil|word1,word2
  Anything left untranslated simply shows in English.
