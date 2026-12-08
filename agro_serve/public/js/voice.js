// voice.js - AGRO SERVE voice features
//   1. A mic button inside every input marked data-voice="text|number|select"
//   2. "Fill the form by voice": the site asks each question aloud and fills in the answer
//   3. "Read aloud" buttons (data-speak) that read the result aloud
// Uses the browser's built-in Web Speech API: no paid service, no API key.
// Works best in Chrome and Edge (Android and desktop). Speech recognition needs internet.
(function () {
  "use strict";
  const I18N = window.AGRO_I18N || {};
  const say = (key) => I18N[key] || key;                       // translated message for the current language
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const locale = document.documentElement.getAttribute("data-speech") || "en-IN";   // en-IN, hi-IN or kn-IN
  const isEnglish = locale.indexOf("en") === 0;

  // ---------- small message bar at the bottom of the screen ----------
  const toast = document.createElement("div");
  toast.className = "voice-toast";
  toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  let toastTimer;
  function note(message, ms) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    if (ms !== 0) toastTimer = setTimeout(() => toast.classList.remove("show"), ms || 3500);
  }
  const hideNote = () => toast.classList.remove("show");

  // ---------- listening ----------
  let current = null;                                          // the recognition that is running now
  function listen() {
    return new Promise((resolve, reject) => {
      if (!SR) return reject("unsupported");
      if (current) { try { current.abort(); } catch (e) {} }
      const rec = new SR();
      current = rec;
      rec.lang = locale;
      rec.interimResults = false;
      rec.maxAlternatives = 3;
      let heard = null;
      rec.onresult = (e) => { console.log("AGRO voice heard:", e.results[0][0].transcript); heard = Array.from(e.results[0]).map((a) => a.transcript); };
      rec.onerror = (e) => { console.log("AGRO voice error:", e.error); reject(e.error || "error"); };
      rec.onend = () => { if (current === rec) current = null; heard ? resolve(heard) : reject("no-speech"); };
      try { rec.start(); } catch (e) { reject("error"); }
    });
  }

  function errorText(code) {
    if (code === "unsupported") return say("Voice input is not supported in this browser. Please use Chrome or Edge.");
    if (code === "not-allowed" || code === "service-not-allowed") return say("Microphone permission was blocked. Please allow it in your browser.");
    if (code === "network") return say("Voice input needs an internet connection.") + " (network)";
    if (code === "audio-capture") return say("No microphone was found. Please check that a microphone is connected and not used by another app.") + " (audio-capture)";
    if (code === "language-not-supported") return say("This browser does not support voice input for the selected language. Try English or Hindi.") + " (language-not-supported)";
    if (code === "no-speech") return say("Sorry, I did not catch that. Please try again.") + " (no sound reached the microphone)";
    return say("Sorry, I did not catch that. Please try again.") + " (" + code + ")";
  }
  const isFatal = (code) => ["unsupported", "not-allowed", "service-not-allowed", "network", "audio-capture", "language-not-supported"].includes(code);

  // ---------- turning what was heard into a field value ----------
  const norm = (s) => s.toLowerCase().replace(/[.,!?।]/g, " ").replace(/\s+/g, " ").trim();
  const toAsciiDigits = (s) => s.replace(/[\u0966-\u096F]/g, (c) => c.charCodeAt(0) - 0x0966)     // Hindi digits
                                .replace(/[\u0CE6-\u0CEF]/g, (c) => c.charCodeAt(0) - 0x0CE6);    // Kannada digits

  function fire(field) {
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // number of single-letter changes needed to turn a into b
  function distance(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 1; j <= b.length; j++) { d[0][j] = j; }
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return d[a.length][b.length];
  }

  function fillSelect(select, heardList) {
    const heard = heardList.map(norm);
    const options = Array.from(select.options).filter((o) => o.value);
    const namesOf = (opt) => [opt.value, opt.textContent].concat((opt.dataset.alias || "").split("|")).map(norm).filter(Boolean);
    let best = null, bestLen = 0;
    // pass 1: the spoken words contain an option name or one of its aliases
    options.forEach((opt) => namesOf(opt).forEach((name) => heard.forEach((h) => {
      const hit = h.includes(name) || (h.length > 2 && name.includes(h));
      if (hit && name.length > bestLen) { best = opt; bestLen = name.length; }
    })));
    // pass 2: close enough, e.g. "karif" or "rabbi" for Kharif / Rabi (one or two letters off)
    if (!best) {
      let bestDist = 99;
      options.forEach((opt) => namesOf(opt).forEach((name) => heard.forEach((h) => {
        h.split(" ").forEach((word) => name.split(" ").forEach((part) => {
          if (word.length < 3 || part.length < 3) return;
          const dist = distance(word, part);
          if (dist <= (part.length >= 6 ? 2 : 1) && dist < bestDist) { best = opt; bestDist = dist; }
        }));
      })));
    }
    if (!best) return false;
    select.value = best.value;
    fire(select);
    return true;
  }

  function fillNumber(input, heardList) {
    for (const text of heardList) {
      const match = toAsciiDigits(text).replace(/,/g, "").match(/\d+(\.\d+)?/);
      if (match) { input.value = match[0]; fire(input); return true; }
    }
    return false;
  }

  function fillText(field, heardList) {
    let text = heardList[0].trim().replace(/[.।]+$/, "");
    if (!text) return false;
    if (field.tagName === "TEXTAREA") {
      field.value = field.value ? field.value.trim() + " " + text : text;       // add to what is already written
    } else {
      if (isEnglish) text = text.replace(/\b\w/g, (c) => c.toUpperCase());      // Ramesh, Mandya ...
      field.value = text;
    }
    fire(field);
    return true;
  }

  function fill(field, heardList) {
    const kind = field.dataset.voice;
    if (kind === "select") return fillSelect(field, heardList);
    if (kind === "number") return fillNumber(field, heardList);
    return fillText(field, heardList);
  }

  // ---------- mic buttons ----------
  const MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3"></path></svg>';

  document.querySelectorAll("[data-voice]").forEach((field) => {
    const wrap = document.createElement("span");
    wrap.className = "voice-field" + (field.tagName === "TEXTAREA" ? " is-area" : "");
    field.parentNode.insertBefore(wrap, field);
    wrap.appendChild(field);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mic";
    btn.innerHTML = MIC_SVG;
    btn.title = btn.ariaLabel = say("Speak");
    btn.setAttribute("aria-label", say("Speak"));
    wrap.appendChild(btn);

    btn.addEventListener("click", () => {
      if (btn.classList.contains("on") && current) { current.stop(); return; }   // second tap = stop
      document.querySelectorAll(".mic.on").forEach((b) => b.classList.remove("on"));
      btn.classList.add("on");
      note(say("Listening…"), 0);
      listen()
        .then((heard) => {
          if (fill(field, heard)) note(say("I heard:") + " " + heard[0]);
          else if (field.dataset.voice === "select") {
            const choices = Array.from(field.options).filter((o) => o.value).map((o) => o.textContent).join(", ");
            note(say("I heard:") + ' "' + heard[0] + '". ' + say("Please say one of:") + " " + choices, 7000);
          } else note(say("Sorry, I did not catch that. Please try again.") + ' (' + say("I heard:") + ' "' + heard[0] + '")');
        })
        .catch((code) => note(errorText(code)))
        .finally(() => { btn.classList.remove("on"); });
    });
  });

  // ---------- speaking (text to speech) ----------
  function speak(text) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window)) return resolve();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = locale;
      u.onend = u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });
  }

  // "Read aloud" buttons
  document.querySelectorAll("[data-speak]").forEach((btn) => {
    if (!("speechSynthesis" in window)) { btn.hidden = true; return; }
    const label = btn.textContent;
    btn.addEventListener("click", () => {
      if (window.speechSynthesis.speaking) { window.speechSynthesis.cancel(); btn.textContent = label; return; }
      btn.textContent = "⏹ " + say("Stop");
      speak(btn.dataset.speak).then(() => { btn.textContent = label; });
    });
  });

  // ---------- guided voice mode: ask each question aloud, listen, fill ----------
  const guide = document.getElementById("voiceGuide");
  if (guide) {
    const steps = [
      ["name", "Please say your name"],
      ["district", "Which district is your farm in?"],
      ["soil", "What is your soil type? For example black, red or sandy."],
      ["season", "Which season? Kharif, Rabi or Zaid."],
      ["rainfall", "How much rainfall do you expect, in millimetres?"],
      ["water", "How much water do you have? Low, moderate or high."],
      ["acres", "How many acres of land do you have?"],
    ];
    guide.addEventListener("click", async () => {
      if (!SR) return note(errorText("unsupported"), 5000);
      guide.disabled = true;
      for (const [name, question] of steps) {
        const field = document.querySelector('[name="' + name + '"]');
        const mic = field.parentNode.querySelector(".mic");
        field.scrollIntoView({ block: "center", behavior: "smooth" });
        let done = false;
        for (let attempt = 0; attempt < 2 && !done; attempt++) {       // two tries per question
          note(say(question), 0);
          await speak(say(question));
          if (mic) mic.classList.add("on");
          try {
            const heard = await listen();
            done = fill(field, heard);
            if (!done) note(say("I heard:") + ' "' + heard[0] + '"', 2500);
          } catch (code) {
            if (isFatal(code)) { if (mic) mic.classList.remove("on"); hideNote(); note(errorText(code), 5000); guide.disabled = false; return; }
          }
          if (mic) mic.classList.remove("on");
        }
      }
      note(say("All done! Press the button to see your crops."), 6000);
      await speak(say("All done! Press the button to see your crops."));
      guide.disabled = false;
    });
  }
})();
