(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startPanel = document.getElementById("startPanel");
  const gameOverPanel = document.getElementById("gameOverPanel");
  const hud = document.getElementById("hud");
  const hint = document.getElementById("hint");
  const scoreEl = document.getElementById("score");
  const hudBestEl = document.getElementById("hudBest");
  const startBestEl = document.getElementById("startBest");
  const finalScoreEl = document.getElementById("finalScore");
  const finalBestEl = document.getElementById("finalBest");
  const soundToggle = document.getElementById("soundToggle");
  const themeToggle = document.getElementById("themeToggle");
  const birdColorInput = document.getElementById("birdColor");
  const advancedToggle = document.getElementById("advancedToggle");
  const advancedPanel = document.getElementById("advancedPanel");
  const closeAdvanced = document.getElementById("closeAdvanced");
  const birdImageUpload = document.getElementById("birdImageUpload");
  const removeBirdImageButton = document.getElementById("removeBirdImage");
  const birdPreview = document.getElementById("birdPreview");
  const resetBirdButton = document.getElementById("resetBird");
  const difficultyDescription = document.getElementById("difficultyDescription");

  const WORLD = { width: 400, height: 500, ground: 64 };
  const CONFIG = {
    gravity: 1050, flapVelocity: -345, maxFall: 455,
    pipeWidth: 66, pipeSpeed: 92, gap: 188, spawnEvery: 1.9,
    birdX: 105, birdRadius: 14
  };
  const DIFFICULTIES = {
    normal: { pipeSpeed: 92, gap: 188, spawnEvery: 1.9, gravity: 1050, flapVelocity: -345, maxFall: 455, description: "Slow pipes, wider gaps and a relaxed flight." },
    medium: { pipeSpeed: 155, gap: 154, spawnEvery: 1.48, gravity: 1200, flapVelocity: -365, maxFall: 500, description: "Noticeably faster pipes and narrower gaps." },
    fast: { pipeSpeed: 225, gap: 124, spawnEvery: 1.16, gravity: 1350, flapVelocity: -385, maxFall: 545, description: "Very fast pipes, tight gaps and quick reactions!" }
  };
  const STATE = { READY: "ready", PLAYING: "playing", OVER: "over" };

  let state = STATE.READY;
  let bird, pipes, score, best, spawnTimer, lastTime = 0, elapsed = 0;
  let soundOn = true;
  let birdColor = "#ffd34e";
  let customBirdImage = null;
  let customBirdImageData = "";
  let difficulty = "normal";
  let theme = "light";
  let audioContext = null;
  let groundOffset = 0;
  let width = WORLD.width, height = WORLD.height, scale = 1, dpr = 1;

  try {
    best = Number(localStorage.getItem("flappyFlightBest")) || 0;
    theme = localStorage.getItem("flappyFlightTheme") || "light";
    birdColor = localStorage.getItem("flappyFlightBirdColor") || "#ffd34e";
    difficulty = localStorage.getItem("flappyFlightDifficulty") || "normal";
    if (difficulty === "hard") difficulty = "fast";
    customBirdImageData = localStorage.getItem("flappyFlightBirdImage") || "";
  } catch (_) { best = 0; }

  function applyDifficulty(level) {
    difficulty = DIFFICULTIES[level] ? level : "normal";
    const settings = DIFFICULTIES[difficulty];
    CONFIG.pipeSpeed = settings.pipeSpeed;
    CONFIG.gap = settings.gap;
    CONFIG.spawnEvery = settings.spawnEvery;
    CONFIG.gravity = settings.gravity;
    CONFIG.flapVelocity = settings.flapVelocity;
    CONFIG.maxFall = settings.maxFall;
    document.querySelectorAll(".difficulty-button").forEach(button => {
      const active = button.dataset.level === difficulty;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    difficultyDescription.textContent = settings.description;
    try { localStorage.setItem("flappyFlightDifficulty", difficulty); } catch (_) {}
  }

  function setCustomBirdImage(dataUrl, persist = true) {
    if (!dataUrl) {
      customBirdImage = null;
      customBirdImageData = "";
      birdPreview.textContent = "🐤";
      removeBirdImageButton.disabled = true;
      if (persist) {
        try { localStorage.removeItem("flappyFlightBirdImage"); } catch (_) {}
      }
      draw();
      return;
    }
    const image = new Image();
    image.onload = () => {
      customBirdImage = image;
      customBirdImageData = dataUrl;
      birdPreview.innerHTML = "";
      const previewImage = document.createElement("img");
      previewImage.src = dataUrl;
      previewImage.alt = "Selected bird";
      birdPreview.appendChild(previewImage);
      removeBirdImageButton.disabled = false;
      if (persist) {
        try { localStorage.setItem("flappyFlightBirdImage", dataUrl); }
        catch (_) { /* Large images still work for this session if storage is full. */ }
      }
      draw();
    };
    image.onerror = () => {
      customBirdImage = null;
      birdPreview.textContent = "🐤";
      alert("That image could not be loaded. Please choose another image.");
    };
    image.src = dataUrl;
  }

  function applyTheme() {
    document.body.dataset.theme = theme;
    themeToggle.textContent = theme === "light" ? "🌙 Dark" : "☀️ Light";
    themeToggle.setAttribute("aria-label", theme === "light" ? "Switch to dark theme" : "Switch to light theme");
  }
  function setBirdColor(color) {
    birdColor = color;
    birdColorInput.value = color;
    try { localStorage.setItem("flappyFlightBirdColor", color); } catch (_) {}
    draw();
  }
  function shadeColor(hex, amount) {
    const value = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (value >> 16) + amount));
    const g = Math.max(0, Math.min(255, ((value >> 8) & 255) + amount));
    const b = Math.max(0, Math.min(255, (value & 255) + amount));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const oldWidth = WORLD.width;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));

    // Fixed logical height; logical width follows the viewport aspect ratio.
    // This fills portrait and landscape displays without stretching or side gutters.
    scale = canvas.height / WORLD.height;
    WORLD.width = canvas.width / scale;
    if (bird && oldWidth > 0) {
      const ratio = WORLD.width / oldWidth;
      bird.x = Math.max(48, Math.min(105, WORLD.width * .28));
      pipes.forEach(pipe => { pipe.x *= ratio; });
    }
    draw();
  }

  function updateBestDisplay() {
    startBestEl.textContent = best;
    hudBestEl.textContent = best;
  }

  function resetGame() {
    bird = { x: Math.max(48, Math.min(105, WORLD.width * .28)), y: WORLD.height * .45, vy: 0, rotation: 0 };
    pipes = [];
    score = 0;
    spawnTimer = 0;
    elapsed = 0;
    groundOffset = 0;
    scoreEl.textContent = "0";
    spawnPipe();
  }

  function startGame() {
    resetGame();
    state = STATE.PLAYING;
    startPanel.classList.add("hidden");
    gameOverPanel.classList.add("hidden");
    hud.classList.remove("hidden");
    hint.classList.remove("hidden");
    flap();
    lastTime = performance.now();
  }

  function endGame() {
    if (state !== STATE.PLAYING) return;
    state = STATE.OVER;
    playTone(130, .22, "sawtooth", .055);
    if (score > best) {
      best = score;
      try { localStorage.setItem("flappyFlightBest", String(best)); } catch (_) {}
    }
    updateBestDisplay();
    finalScoreEl.textContent = score;
    finalBestEl.textContent = best;
    document.getElementById("resultMessage").textContent =
      score >= 10 ? "Brilliant flight! Can you beat that?" : "Every flight makes you better. Give it another go!";
    hud.classList.add("hidden");
    hint.classList.add("hidden");
    gameOverPanel.classList.remove("hidden");
  }

  function getAudio() {
    if (!soundOn) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }

  function playTone(frequency, duration, type = "sine", volume = .035) {
    const ac = getAudio();
    if (!ac) return;
    const oscillator = ac.createOscillator();
    const gain = ac.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ac.currentTime);
    gain.gain.setValueAtTime(volume, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, ac.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(ac.destination);
    oscillator.start();
    oscillator.stop(ac.currentTime + duration);
  }

  function flap() {
    if (state !== STATE.PLAYING) return;
    bird.vy = CONFIG.flapVelocity;
    bird.rotation = -.35;
    playTone(520, .075, "sine", .035);
    hint.classList.add("hidden");
  }

  function handleAction() {
    if (state === STATE.READY) startGame();
    else if (state === STATE.PLAYING) flap();
    else if (state === STATE.OVER) startGame();
  }

  function spawnPipe() {
    const margin = 78;
    const usable = WORLD.height - WORLD.ground - CONFIG.gap - margin * 2;
    const topHeight = margin + Math.random() * Math.max(1, usable);
    pipes.push({ x: WORLD.width + 8, top: topHeight, gap: CONFIG.gap, scored: false });
  }

  function circleRectCollision(cx, cy, radius, rx, ry, rw, rh) {
    const nearestX = Math.max(rx, Math.min(cx, rx + rw));
    const nearestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - nearestX, dy = cy - nearestY;
    return dx * dx + dy * dy < radius * radius;
  }

  function collidesWithPipe(pipe) {
    const r = CONFIG.birdRadius - 2;
    const bottomY = pipe.top + pipe.gap;
    return circleRectCollision(bird.x, bird.y, r, pipe.x, 0, CONFIG.pipeWidth, pipe.top) ||
      circleRectCollision(bird.x, bird.y, r, pipe.x, bottomY, CONFIG.pipeWidth, WORLD.height - WORLD.ground - bottomY);
  }

  function update(dt) {
    if (state !== STATE.PLAYING) return;
    elapsed += dt;
    bird.vy = Math.min(CONFIG.maxFall, bird.vy + CONFIG.gravity * dt);
    bird.y += bird.vy * dt;
    bird.rotation = Math.min(.95, Math.max(-.38, bird.vy / 680));

    spawnTimer += dt;
    if (spawnTimer >= CONFIG.spawnEvery) {
      spawnTimer -= CONFIG.spawnEvery;
      spawnPipe();
    }

    // World-space speed is independent of screen width, so fullscreen displays
    // do not multiply the pipe velocity and make gameplay unexpectedly fast.
    const speed = CONFIG.pipeSpeed + Math.min(24, score * .45);
    for (const pipe of pipes) {
      pipe.x -= speed * dt;
      if (!pipe.scored && pipe.x + CONFIG.pipeWidth < bird.x - CONFIG.birdRadius) {
        pipe.scored = true;
        score += 1;
        scoreEl.textContent = score;
        playTone(820, .11, "triangle", .045);
      }
      if (collidesWithPipe(pipe)) { endGame(); return; }
    }
    pipes = pipes.filter(pipe => pipe.x + CONFIG.pipeWidth > -5);

    const floorY = WORLD.height - WORLD.ground;
    if (bird.y + CONFIG.birdRadius >= floorY || bird.y - CONFIG.birdRadius <= 0) {
      endGame();
    }
    groundOffset = (groundOffset + speed * dt) % 32;
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawBackground() {
    const dark = theme === "dark";
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    sky.addColorStop(0, dark ? "#172b45" : "#69c6d2");
    sky.addColorStop(.68, dark ? "#294b60" : "#b4e4d4");
    sky.addColorStop(1, dark ? "#526b68" : "#e3edb7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Soft sun / moon
    ctx.fillStyle = dark ? "rgba(220,235,255,.7)" : "rgba(255,244,178,.78)";
    ctx.beginPath(); ctx.arc(WORLD.width * .78, 82, 34, 0, Math.PI * 2); ctx.fill();

    // Distant clouds
    const cloudDrift = (elapsed * 5) % (WORLD.width + 120);
    drawCloud(WORLD.width - cloudDrift, 92, .8);
    drawCloud((WORLD.width * .58 - cloudDrift * .55 + WORLD.width + 120) % (WORLD.width + 120), 165, .62);
    drawCloud((WORLD.width * .88 - cloudDrift * .35 + WORLD.width + 120) % (WORLD.width + 120), 245, .7);
    // Layered hills
    ctx.fillStyle = theme === "dark" ? "#567d75" : "#a8d99d";
    const w = WORLD.width;
    ctx.beginPath(); ctx.moveTo(0, 360); ctx.quadraticCurveTo(w * .22, 260, w * .48, 360);
    ctx.quadraticCurveTo(w * .72, 275, w, 350); ctx.lineTo(w, 440); ctx.lineTo(0, 440); ctx.fill();
    ctx.fillStyle = theme === "dark" ? "#416b65" : "#8bc985";
    ctx.beginPath(); ctx.moveTo(0, 395); ctx.quadraticCurveTo(w * .25, 320, w * .52, 405);
    ctx.quadraticCurveTo(w * .78, 320, w, 390); ctx.lineTo(w, 440); ctx.lineTo(0, 440); ctx.fill();
  }

  function drawCloud(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = theme === "dark" ? "rgba(194,218,235,.22)" : "rgba(255,255,255,.58)";
    ctx.beginPath(); ctx.arc(0, 8, 16, 0, Math.PI * 2);
    ctx.arc(18, 0, 22, 0, Math.PI * 2); ctx.arc(42, 9, 16, 0, Math.PI * 2);
    ctx.rect(0, 8, 42, 17); ctx.fill(); ctx.restore();
  }

  function drawPipe(pipe) {
    const bottomY = pipe.top + pipe.gap;
    const gradient = ctx.createLinearGradient(pipe.x, 0, pipe.x + CONFIG.pipeWidth, 0);
    gradient.addColorStop(0, "#4baf54"); gradient.addColorStop(.22, "#8bdd65");
    gradient.addColorStop(.55, "#65c653"); gradient.addColorStop(1, "#369a4b");
    ctx.fillStyle = gradient;
    ctx.strokeStyle = "#287e45"; ctx.lineWidth = 3;
    // Upper pipe body and lip
    ctx.fillRect(pipe.x + 5, 0, CONFIG.pipeWidth - 10, pipe.top - 18);
    ctx.strokeRect(pipe.x + 5, -2, CONFIG.pipeWidth - 10, pipe.top - 16);
    ctx.fillRect(pipe.x, pipe.top - 19, CONFIG.pipeWidth, 19);
    ctx.strokeRect(pipe.x, pipe.top - 19, CONFIG.pipeWidth, 19);
    // Lower pipe body and lip
    ctx.fillRect(pipe.x + 5, bottomY + 19, CONFIG.pipeWidth - 10, WORLD.height - WORLD.ground - bottomY - 19);
    ctx.strokeRect(pipe.x + 5, bottomY + 19, CONFIG.pipeWidth - 10, WORLD.height - WORLD.ground - bottomY - 19);
    ctx.fillRect(pipe.x, bottomY, CONFIG.pipeWidth, 19);
    ctx.strokeRect(pipe.x, bottomY, CONFIG.pipeWidth, 19);
    // Highlights
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ctx.fillRect(pipe.x + 12, 0, 5, Math.max(0, pipe.top - 20));
    ctx.fillRect(pipe.x + 12, bottomY + 20, 5, Math.max(0, WORLD.height - WORLD.ground - bottomY - 20));
  }

  function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);
    // Tail
    ctx.fillStyle = "#ed9c28";
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-23, -4); ctx.lineTo(-20, 8); ctx.closePath(); ctx.fill();
    if (customBirdImage && customBirdImage.complete && customBirdImage.naturalWidth) {
      ctx.drawImage(customBirdImage, -22, -19, 44, 38);
    } else {
      // Default vector bird
      ctx.fillStyle = birdColor;
      ctx.beginPath(); ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = shadeColor(birdColor, -55); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = shadeColor(birdColor, -25);
      ctx.beginPath(); ctx.ellipse(-4, 5 + Math.sin(elapsed * 17) * 1.5, 8, 5, -.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(8, -5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#253d46"; ctx.beginPath(); ctx.arc(10, -5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f17b35"; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(24, 3); ctx.lineTo(14, 7); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawGround() {
    const y = WORLD.height - WORLD.ground;
    ctx.fillStyle = theme === "dark" ? "#887b58" : "#d8c477"; ctx.fillRect(0, y, WORLD.width, WORLD.ground);
    ctx.fillStyle = theme === "dark" ? "#527b4b" : "#7bc65b"; ctx.fillRect(0, y, WORLD.width, 12);
    ctx.fillStyle = theme === "dark" ? "#3f633f" : "#5aaa4b"; ctx.fillRect(0, y + 10, WORLD.width, 3);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y + 13, WORLD.width, WORLD.ground - 13); ctx.clip();
    ctx.strokeStyle = "rgba(153,119,55,.24)"; ctx.lineWidth = 2;
    for (let x = -32 - groundOffset; x < WORLD.width + 32; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x + 18, y + 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 12, y + 43); ctx.lineTo(x + 28, y + 54); ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawBackground();
    if (pipes) pipes.forEach(drawPipe);
    if (bird) drawBird();
    drawGround();
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000 || 0, 1 / 30);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  document.getElementById("startButton").addEventListener("click", startGame);
  document.getElementById("restartButton").addEventListener("click", startGame);
  themeToggle.addEventListener("click", () => {
    theme = theme === "light" ? "dark" : "light";
    try { localStorage.setItem("flappyFlightTheme", theme); } catch (_) {}
    applyTheme();
  });
  birdColorInput.addEventListener("input", event => {
    setCustomBirdImage("");
    setBirdColor(event.target.value);
  });
  advancedToggle.addEventListener("click", () => {
    const willOpen = advancedPanel.classList.contains("hidden");
    advancedPanel.classList.toggle("hidden", !willOpen);
    advancedToggle.setAttribute("aria-expanded", String(willOpen));
  });
  closeAdvanced.addEventListener("click", () => {
    advancedPanel.classList.add("hidden");
    advancedToggle.setAttribute("aria-expanded", "false");
  });
  document.querySelectorAll(".difficulty-button").forEach(button => {
    button.addEventListener("click", () => {
      const selectedLevel = button.dataset.level;
      if (selectedLevel === difficulty) return;
      applyDifficulty(selectedLevel);
      // Rebuild the current round so the first pipe and every following pipe
      // use the newly selected gap and timing immediately.
      resetGame();
      if (state === STATE.PLAYING) {
        state = STATE.READY;
        startGame();
      } else {
        state = STATE.READY;
        startPanel.classList.remove("hidden");
        gameOverPanel.classList.add("hidden");
        hud.classList.add("hidden");
        hint.classList.add("hidden");
      }
    });
  });
  birdImageUpload.addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      event.target.value = "";
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      alert("Please choose an image smaller than 3 MB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCustomBirdImage(String(reader.result));
    reader.readAsDataURL(file);
  });
  removeBirdImageButton.addEventListener("click", () => {
    setCustomBirdImage("");
    birdImageUpload.value = "";
  });
  resetBirdButton.addEventListener("click", () => {
    setCustomBirdImage("");
    setBirdColor("#ffd34e");
    birdImageUpload.value = "";
  });
  document.addEventListener("pointerdown", event => {
    if (!advancedPanel.classList.contains("hidden") &&
        !advancedPanel.contains(event.target) &&
        !advancedToggle.contains(event.target)) {
      advancedPanel.classList.add("hidden");
      advancedToggle.setAttribute("aria-expanded", "false");
    }
  });

  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? "🔊 Sound: On" : "🔇 Sound: Off";
    if (soundOn) playTone(600, .06);
  });

  canvas.addEventListener("pointerdown", event => {
    event.preventDefault();
    handleAction();
  }, { passive: false });

  window.addEventListener("keydown", event => {
    if (event.code === "Space" || event.code === "ArrowUp" || event.code === "Enter") {
      event.preventDefault();
      if (event.repeat && event.code !== "Enter") return;
      handleAction();
    }
  });
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 100));
  document.addEventListener("visibilitychange", () => { lastTime = performance.now(); });

  applyTheme();
  birdColorInput.value = birdColor;
  applyDifficulty(difficulty);
  if (customBirdImageData) setCustomBirdImage(customBirdImageData, false);
  resize();
  resetGame();
  updateBestDisplay();
  lastTime = performance.now();
  requestAnimationFrame(loop);
})();
