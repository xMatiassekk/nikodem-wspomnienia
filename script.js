"use strict";

const progressBar = document.getElementById("scroll-progress");
let progressQueued = false;

function updateProgress() {
  if (!progressBar) return;
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const amount = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
  progressBar.style.width = (amount * 100).toFixed(2) + "%";
  progressQueued = false;
}

window.addEventListener("scroll", function () {
  if (!progressQueued) {
    window.requestAnimationFrame(updateProgress);
    progressQueued = true;
  }
}, { passive: true });
window.addEventListener("resize", updateProgress);
updateProgress();

const revealItems = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -5% 0px" });
  revealItems.forEach(function (item) { revealObserver.observe(item); });

  const chapterLinks = Array.from(document.querySelectorAll(".chapter-nav a"));
  const chapterObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      const currentHash = "#" + entry.target.id;
      chapterLinks.forEach(function (link) {
        const active = link.getAttribute("href") === currentHash;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-43% 0px -48% 0px", threshold: 0 });
  document.querySelectorAll(".chapter[id], .birthday[id]").forEach(function (chapter) {
    chapterObserver.observe(chapter);
  });
} else {
  revealItems.forEach(function (item) { item.classList.add("is-visible"); });
}

document.querySelectorAll("[data-file-trigger]").forEach(function (button) {
  button.addEventListener("click", function () {
    const input = document.getElementById(button.dataset.fileTrigger);
    if (input) input.click();
  });
});

const musicStageByPage = {
  "historia.html": "majestic",
  "akcje.html": "majestic",
  "paleto.html": "majestic",
  "kubus.html": "majestic",
  "przejscie.html": "filming",
  "wyspa.html": "filming",
  "bractwo.html": "filming",
  "przejscie-cytaty.html": "quotes",
  "cytaty.html": "quotes",
  "zyczenia.html": "quotes"
};
const musicStage = musicStageByPage[window.location.pathname.split("/").pop().toLowerCase() || "index.html"];
if (musicStage) {
  const musicFiles = {
    majestic: "assets/muzyka-majestic.mp3",
    filming: "assets/muzyka-nagrywki.mp3",
    quotes: "assets/muzyka-teksty.mp3"
  };
  const backgroundMusic = new Audio(musicFiles[musicStage]);
  const musicButton = document.createElement("button");
  const siteHeader = document.querySelector(".site-header");
  const baseMusicVolume = 0.12;
  const positionKey = "nikodem-music-position-" + musicStage;
  const muteKey = "nikodem-music-muted";
  let musicEnabled = true;
  let positionRestored = false;
  let savedSecond = -1;

  try {
    musicEnabled = window.localStorage.getItem(muteKey) !== "true";
  } catch (error) {
    // Keep music enabled by default when browser storage is unavailable.
  }

  backgroundMusic.loop = true;
  backgroundMusic.preload = "auto";
  backgroundMusic.volume = baseMusicVolume;

  musicButton.type = "button";
  musicButton.className = "music-toggle";
  musicButton.setAttribute("aria-pressed", musicEnabled ? "true" : "false");
  musicButton.innerHTML = '<span class="music-toggle__note" aria-hidden="true">♫</span><span class="music-toggle__label">MUZYKA</span><span class="music-toggle__state">START</span>';
  if (siteHeader) siteHeader.appendChild(musicButton);

  function isVoiceRecordingPlaying() {
    return Array.from(document.querySelectorAll("#quote-audio, [data-voice-recording]")).some(function (audio) {
      return !audio.paused && !audio.ended;
    });
  }

  function updateMusicVolume() {
    backgroundMusic.volume = musicEnabled && !isVoiceRecordingPlaying() ? baseMusicVolume : 0;
  }

  function updateMusicButton(state) {
    const stateLabel = musicButton.querySelector(".music-toggle__state");
    const isPlaying = state === "playing";
    musicButton.classList.toggle("is-playing", isPlaying);
    musicButton.classList.toggle("is-muted", !musicEnabled);
    musicButton.setAttribute("aria-pressed", musicEnabled ? "true" : "false");
    stateLabel.textContent = !musicEnabled ? "WYŁ." : (state === "blocked" ? "START" : (isPlaying ? "WŁ." : "START"));
    musicButton.setAttribute("aria-label", !musicEnabled
      ? "Włącz muzykę tła"
      : (isPlaying ? "Wycisz muzykę tła" : "Uruchom muzykę tła"));
    musicButton.title = !musicEnabled
      ? "Włącz muzykę tła"
      : (isPlaying ? "Wycisz muzykę tła" : "Kliknij, aby uruchomić muzykę tła");
  }

  function restoreMusicPosition() {
    if (positionRestored || !Number.isFinite(backgroundMusic.duration) || backgroundMusic.duration <= 0) return;
    positionRestored = true;
    try {
      const savedPosition = Number(window.sessionStorage.getItem(positionKey));
      if (Number.isFinite(savedPosition) && savedPosition >= 0 && savedPosition < backgroundMusic.duration - 1) {
        backgroundMusic.currentTime = savedPosition;
      }
    } catch (error) {
      // Playback still works if browser storage is unavailable.
    }
  }

  function startBackgroundMusic() {
    if (!musicEnabled) return;
    updateMusicVolume();
    try {
      const playRequest = backgroundMusic.play();
      if (playRequest && typeof playRequest.then === "function") {
        playRequest.then(function () {
          updateMusicButton("playing");
        }).catch(function () {
          updateMusicButton("blocked");
        });
      }
    } catch (error) {
      updateMusicButton("blocked");
    }
  }

  backgroundMusic.addEventListener("loadedmetadata", function () {
    restoreMusicPosition();
    if (musicEnabled) startBackgroundMusic();
  });
  backgroundMusic.addEventListener("playing", function () { updateMusicButton("playing"); });
  backgroundMusic.addEventListener("pause", function () {
    updateMusicButton(musicEnabled ? "ready" : "off");
  });
  backgroundMusic.addEventListener("error", function () { updateMusicButton("blocked"); });
  if (backgroundMusic.readyState >= 1) {
    restoreMusicPosition();
    if (musicEnabled) startBackgroundMusic();
  } else {
    backgroundMusic.load();
  }

  backgroundMusic.addEventListener("timeupdate", function () {
    const currentSecond = Math.floor(backgroundMusic.currentTime);
    if (currentSecond === savedSecond) return;
    savedSecond = currentSecond;
    try {
      window.sessionStorage.setItem(positionKey, String(backgroundMusic.currentTime));
    } catch (error) {
      // Playback can continue without saving its position.
    }
  });
  window.addEventListener("pagehide", function () {
    try {
      window.sessionStorage.setItem(positionKey, String(backgroundMusic.currentTime));
    } catch (error) {
      // Playback can continue without saving its position.
    }
  });

  musicButton.addEventListener("click", function () {
    if (!musicEnabled) {
      musicEnabled = true;
      try { window.localStorage.removeItem(muteKey); } catch (error) { /* Optional preference. */ }
      updateMusicButton("ready");
      startBackgroundMusic();
      return;
    }
    if (!backgroundMusic.paused) {
      musicEnabled = false;
      backgroundMusic.pause();
      updateMusicVolume();
      try { window.localStorage.setItem(muteKey, "true"); } catch (error) { /* Optional preference. */ }
      updateMusicButton("off");
      return;
    }
    startBackgroundMusic();
  });

  function startAfterGesture(event) {
    if (!musicEnabled || musicButton.contains(event.target)) return;
    startBackgroundMusic();
    if (!backgroundMusic.paused) {
      document.removeEventListener("pointerdown", startAfterGesture, true);
      document.removeEventListener("keydown", startAfterGesture, true);
    }
  }
  document.addEventListener("pointerdown", startAfterGesture, true);
  document.addEventListener("keydown", startAfterGesture, true);

  document.querySelectorAll("#quote-audio, [data-voice-recording]").forEach(function (audio) {
    ["play", "pause", "ended"].forEach(function (eventName) {
      audio.addEventListener(eventName, updateMusicVolume);
    });
  });
  updateMusicButton(musicEnabled ? "ready" : "off");
}

document.querySelectorAll(".audio-file").forEach(function (input) {
  let activeUrl = null;
  const card = input.closest(".audio-card");
  const player = card.querySelector(".audio-player");
  const status = card.querySelector(".audio-card__status");
  const quote = card.querySelector(".audio-card__quote");
  const button = card.querySelector(".audio-button");

  input.addEventListener("change", function () {
    const file = input.files && input.files[0];
    if (!file) return;
    if (activeUrl) URL.revokeObjectURL(activeUrl);
    activeUrl = URL.createObjectURL(file);
    player.src = activeUrl;
    player.hidden = false;
    player.load();
    if (!quote.value.trim()) quote.value = file.name.replace(/\.[^.]+$/, "");
    status.textContent = "Gotowe do odsłuchu · " + file.name;
    button.innerHTML = '<span aria-hidden="true">↻</span> Zmień nagranie';
  });
});

const quotePlayer = document.querySelector("[data-audio-player]");
if (quotePlayer) {
  const quoteFileInput = quotePlayer.querySelector(".quote-player__file");
  const quoteAudio = quotePlayer.querySelector("#quote-audio");
  const quoteToggle = quotePlayer.querySelector("#quote-audio-toggle");
  const quoteSeek = quotePlayer.querySelector("#quote-audio-seek");
  const quoteCurrent = quotePlayer.querySelector("#quote-audio-current");
  const quoteDuration = quotePlayer.querySelector("#quote-audio-duration");
  const quoteStatus = quotePlayer.querySelector("#quote-audio-status");
  let quoteAudioUrl = null;

  function formatAudioTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const wholeSeconds = Math.floor(seconds);
    return Math.floor(wholeSeconds / 60) + ":" + String(wholeSeconds % 60).padStart(2, "0");
  }

  function updateQuoteTimeline() {
    const duration = quoteAudio.duration;
    const currentTime = quoteAudio.currentTime || 0;
    const percent = Number.isFinite(duration) && duration > 0 ? Math.min(100, currentTime / duration * 100) : 0;
    quoteCurrent.textContent = formatAudioTime(currentTime);
    quoteSeek.value = String(Math.round(percent * 10));
    quoteSeek.style.setProperty("--seek-progress", percent.toFixed(2) + "%");
    if (Number.isFinite(duration) && duration > 0) quoteDuration.textContent = formatAudioTime(duration);
  }

  function updateQuotePlaybackState() {
    const playing = !quoteAudio.paused && !quoteAudio.ended;
    quotePlayer.classList.toggle("is-playing", playing);
    quoteToggle.innerHTML = playing
      ? '<span aria-hidden="true">Ⅱ</span> Pauza'
      : '<span aria-hidden="true">▶</span> Odtwórz';
    quoteToggle.setAttribute("aria-label", playing ? "Wstrzymaj nagranie" : "Odtwórz nagranie");
  }

  quoteFileInput.addEventListener("change", function () {
    const file = quoteFileInput.files && quoteFileInput.files[0];
    if (!file) return;
    const isMp3 = file.type === "audio/mpeg" || /\.mp3$/i.test(file.name);
    if (!isMp3) {
      quoteStatus.textContent = "Wybierz plik MP3, aby odtworzyć nagranie.";
      quoteFileInput.value = "";
      return;
    }
    if (quoteAudioUrl) URL.revokeObjectURL(quoteAudioUrl);
    quoteAudio.pause();
    quoteAudioUrl = URL.createObjectURL(file);
    quoteAudio.src = quoteAudioUrl;
    quoteAudio.load();
    quoteToggle.disabled = true;
    quoteSeek.disabled = true;
    quoteCurrent.textContent = "0:00";
    quoteDuration.textContent = "--:--";
    quoteStatus.textContent = "Wczytuję nagranie: " + file.name;
    updateQuotePlaybackState();
  });

  function onQuoteAudioMetadata() {
    if (!Number.isFinite(quoteAudio.duration) || quoteAudio.duration <= 0) {
      quoteStatus.textContent = "Nie udało się odczytać nagrania. Wybierz inny plik MP3.";
      return;
    }
    quoteToggle.disabled = false;
    quoteSeek.disabled = false;
    quoteDuration.textContent = formatAudioTime(quoteAudio.duration);
    quoteStatus.textContent = "Nagranie gotowe do odsłuchu.";
    updateQuoteTimeline();
  }
  quoteAudio.addEventListener("loadedmetadata", onQuoteAudioMetadata);
  if (quoteAudio.readyState >= 1) onQuoteAudioMetadata();

  quoteAudio.addEventListener("timeupdate", updateQuoteTimeline);
  quoteAudio.addEventListener("seeked", updateQuoteTimeline);
  quoteAudio.addEventListener("play", updateQuotePlaybackState);
  quoteAudio.addEventListener("pause", updateQuotePlaybackState);
  quoteAudio.addEventListener("ended", function () {
    updateQuotePlaybackState();
    quoteStatus.textContent = "Koniec nagrania. Możesz odsłuchać je ponownie.";
  });
  quoteAudio.addEventListener("error", function () {
    quoteToggle.disabled = true;
    quoteSeek.disabled = true;
    quoteStatus.textContent = "Nie udało się wczytać nagrania. Spróbuj wybrać plik MP3 ponownie.";
  });

  quoteToggle.addEventListener("click", async function () {
    if (quoteAudio.paused) {
      if (quoteAudio.ended) quoteAudio.currentTime = 0;
      try {
        await quoteAudio.play();
        quoteStatus.textContent = "Nagranie jest odtwarzane.";
      } catch (error) {
        quoteStatus.textContent = "Przeglądarka nie mogła odtworzyć tego pliku.";
      }
    } else {
      quoteAudio.pause();
      quoteStatus.textContent = "Nagranie wstrzymane.";
    }
  });

  quoteSeek.addEventListener("input", function () {
    if (!Number.isFinite(quoteAudio.duration) || quoteAudio.duration <= 0) return;
    quoteAudio.currentTime = quoteAudio.duration * Number(quoteSeek.value) / 1000;
    updateQuoteTimeline();
  });

  window.addEventListener("beforeunload", function () {
    if (quoteAudioUrl) URL.revokeObjectURL(quoteAudioUrl);
  });
}

const canvas = document.getElementById("starfield");
const context = canvas && canvas.getContext("2d");
if (context) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let height = 0;
  let stars = [];
  let frame = 0;

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars = Array.from({ length: Math.min(125, Math.round(width * height / 8500)) }, function () {
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.15 + 0.25,
        alpha: Math.random() * 0.45 + 0.18,
        phase: Math.random() * Math.PI * 2,
        rate: Math.random() * 0.018 + 0.004,
        tint: Math.random() > 0.72 ? "240,75,204" : "255,225,237"
      };
    });
    drawStars();
  }

  function drawStars() {
    context.clearRect(0, 0, width, height);
    stars.forEach(function (star) {
      if (!reduceMotion) star.phase += star.rate;
      const shimmer = reduceMotion ? star.alpha : star.alpha * (0.68 + Math.sin(star.phase) * 0.32);
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fillStyle = "rgba(" + star.tint + "," + shimmer.toFixed(3) + ")";
      context.fill();
      if (star.radius > 1.12) {
        context.beginPath();
        context.arc(star.x, star.y, star.radius * 3.8, 0, Math.PI * 2);
        context.fillStyle = "rgba(" + star.tint + "," + (shimmer * 0.08).toFixed(3) + ")";
        context.fill();
      }
    });
    if (!reduceMotion) frame = window.requestAnimationFrame(drawStars);
  }

  window.addEventListener("resize", function () {
    if (frame) window.cancelAnimationFrame(frame);
    resizeCanvas();
  }, { passive: true });
  resizeCanvas();
}

const intro = document.querySelector(".hero");
const yesButton = document.querySelector(".button--yes");
const noButton = document.getElementById("no-button");
const actionZone = document.getElementById("hero-actions");
const panicOverlay = document.getElementById("panic-overlay");
const panicIndex = document.getElementById("panic-index");
const panicMessage = document.getElementById("panic-message");
const panicLines = [
  "Nikodem!",
  "Nikodem uspokój się!",
  "Przestań!",
  "Nie denerwuj mnie!",
  "Nikodem bo zaraz dostaniesz w pysk!",
  "Nikodem nie wkurwiaj mnie!",
  "Nikodem ty kurwo jebana!"
];
let panicStep = 0;
let noIsArmed = true;
let noHasBeenClicked = false;
let noIsFinished = false;
let panicTimer = 0;
let removeNoTimer = 0;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function distanceToButton(x, y) {
  const rect = noButton.getBoundingClientRect();
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  return Math.hypot(dx, dy);
}

function moveNoButton(pointer) {
  const initialRect = noButton.getBoundingClientRect();
  if (!noButton.classList.contains("is-roaming")) {
    noButton.style.left = initialRect.left + "px";
    noButton.style.top = initialRect.top + "px";
    noButton.classList.add("is-roaming");
  }
  const button = noButton.getBoundingClientRect();
  const yes = yesButton.getBoundingClientRect();
  const header = document.querySelector(".site-header");
  const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
  const margin = 16;
  const maxX = Math.max(margin, window.innerWidth - button.width - margin);
  const maxY = Math.max(margin, window.innerHeight - button.height - margin);
  const minY = Math.min(maxY, Math.max(margin, headerBottom + margin));
  const middleY = minY + (maxY - minY) * 0.5;
  const points = [
    { x: margin, y: minY },
    { x: maxX, y: minY },
    { x: margin, y: maxY },
    { x: maxX, y: maxY },
    { x: maxX * 0.5, y: minY },
    { x: maxX * 0.5, y: maxY },
    { x: margin, y: middleY },
    { x: maxX, y: middleY }
  ].map(function (point) {
    return {
      x: Math.round(Math.max(margin, Math.min(maxX, point.x))),
      y: Math.round(Math.max(margin, Math.min(maxY, point.y)))
    };
  });
  const safePoints = points.filter(function (point) {
    const overlapsYes = point.x < yes.right + 18 &&
      point.x + button.width > yes.left - 18 &&
      point.y < yes.bottom + 18 &&
      point.y + button.height > yes.top - 18;
    return !overlapsYes;
  });
  const candidates = safePoints.length ? safePoints : points;
  const pointerX = pointer ? pointer.clientX : button.left + button.width / 2;
  const pointerY = pointer ? pointer.clientY : button.top + button.height / 2;
  const selected = candidates.reduce(function (best, point) {
    const centerX = point.x + button.width / 2;
    const centerY = point.y + button.height / 2;
    const bestDistance = Math.hypot(best.x + button.width / 2 - pointerX, best.y + button.height / 2 - pointerY);
    const distance = Math.hypot(centerX - pointerX, centerY - pointerY);
    return distance > bestDistance ? point : best;
  }, candidates[0]);
  noButton.style.left = selected.x + "px";
  noButton.style.top = selected.y + "px";
}

function showNextPanic(pointer) {
  if (noIsFinished || !noIsArmed || panicStep >= panicLines.length) return;
  const currentStep = panicStep;
  panicStep += 1;
  panicIndex.textContent = "REAKCJA " + String(panicStep).padStart(2, "0") + " / " + String(panicLines.length).padStart(2, "0");
  panicMessage.textContent = panicLines[currentStep];
  panicOverlay.classList.add("is-visible");
  panicOverlay.setAttribute("aria-hidden", "false");
  window.clearTimeout(panicTimer);
  panicTimer = window.setTimeout(function () {
    panicOverlay.classList.remove("is-visible");
    panicOverlay.setAttribute("aria-hidden", "true");
  }, 1500);

  if (panicStep === panicLines.length) {
    noIsFinished = true;
    noButton.disabled = true;
    noButton.setAttribute("aria-disabled", "true");
    noButton.classList.add("is-gone");
    window.clearTimeout(removeNoTimer);
    removeNoTimer = window.setTimeout(function () {
      noButton.hidden = true;
    }, 420);
    return;
  }

  moveNoButton(pointer);
  noIsArmed = false;
}

function playTunnelWhoosh() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const audioContext = new AudioContextClass();
    const startTime = audioContext.currentTime;
    const duration = 0.84;
    const frameCount = Math.floor(audioContext.sampleRate * duration);
    const buffer = audioContext.createBuffer(1, frameCount, audioContext.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      const fade = 1 - i / frameCount;
      channel[i] = (Math.random() * 2 - 1) * fade;
    }

    const noise = audioContext.createBufferSource();
    const lowPass = audioContext.createBiquadFilter();
    const noiseVolume = audioContext.createGain();
    noise.buffer = buffer;
    lowPass.type = "lowpass";
    lowPass.frequency.setValueAtTime(1200, startTime);
    lowPass.frequency.exponentialRampToValueAtTime(180, startTime + duration);
    lowPass.Q.setValueAtTime(0.35, startTime);
    noiseVolume.gain.setValueAtTime(0.0001, startTime);
    noiseVolume.gain.linearRampToValueAtTime(0.045, startTime + 0.12);
    noiseVolume.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    noise.connect(lowPass);
    lowPass.connect(noiseVolume);
    noiseVolume.connect(audioContext.destination);
    noise.start(startTime);
    noise.stop(startTime + duration);

    const tone = audioContext.createOscillator();
    const toneVolume = audioContext.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(250, startTime);
    tone.frequency.exponentialRampToValueAtTime(82, startTime + 0.76);
    toneVolume.gain.setValueAtTime(0.0001, startTime);
    toneVolume.gain.linearRampToValueAtTime(0.014, startTime + 0.1);
    toneVolume.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    tone.connect(toneVolume);
    toneVolume.connect(audioContext.destination);
    tone.start(startTime);
    tone.stop(startTime + duration);
    window.setTimeout(function () {
      audioContext.close();
    }, 1100);
  } catch (error) {
    // The visual transition still works when browser audio is unavailable.
  }
}

if (noButton && actionZone && yesButton && panicOverlay && panicIndex && panicMessage) {
  window.addEventListener("pointermove", function (event) {
    if (!noHasBeenClicked || noIsFinished || noButton.hidden) return;
    const distance = distanceToButton(event.clientX, event.clientY);
    if (!noIsArmed && distance > 142) noIsArmed = true;
    if (noIsArmed && distance < 92) showNextPanic(event);
  }, { passive: true });

  noButton.addEventListener("click", function (event) {
    event.preventDefault();
    noHasBeenClicked = true;
    showNextPanic(event);
  });
  noButton.addEventListener("blur", function () {
    if (!noIsFinished) noIsArmed = true;
  });

  yesButton.addEventListener("click", function (event) {
    event.preventDefault();
    playTunnelWhoosh();
    noIsFinished = true;
    noButton.hidden = true;
    window.clearTimeout(panicTimer);
    panicOverlay.classList.remove("is-visible");
    panicOverlay.setAttribute("aria-hidden", "true");
    const nextPage = yesButton.getAttribute("href");
    intro.classList.add("is-time-jumping");
    window.setTimeout(function () {
      window.location.href = nextPage;
    }, reducedMotion ? 820 : 1120);
    window.setTimeout(function () {
      intro.classList.remove("is-time-jumping");
    }, reducedMotion ? 100 : 1250);
  });

  window.addEventListener("resize", function () {
    if (!noButton.classList.contains("is-roaming") || noIsFinished) return;
    const rect = noButton.getBoundingClientRect();
    const maxX = Math.max(16, window.innerWidth - rect.width - 16);
    const maxY = Math.max(16, window.innerHeight - rect.height - 16);
    noButton.style.left = Math.max(16, Math.min(maxX, rect.left)) + "px";
    noButton.style.top = Math.max(16, Math.min(maxY, rect.top)) + "px";
  });

  window.addEventListener("scroll", function () {
    if (!noButton.classList.contains("is-roaming") || noIsFinished) return;
    if (intro.getBoundingClientRect().bottom < 0) {
      noIsFinished = true;
      noButton.hidden = true;
    }
  }, { passive: true });
}
