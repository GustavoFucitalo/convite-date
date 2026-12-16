(() => {
  const btnYes = document.getElementById("btn-yes");
  const btnNo = document.getElementById("btn-no");
  const noSlot = document.getElementById("no-slot");
  const questionView = document.getElementById("question-view");
  const celebrationView = document.getElementById("celebration-view");
  const michaelGif = document.getElementById("michael-gif");
  const confettiCanvas = document.getElementById("confetti-canvas");

  // Distância em px a partir da borda do botão "Não" para acionar a fuga
  const PROXIMITY_THRESHOLD = 95;
  const VIEWPORT_PADDING = 24;
  const MIN_CURSOR_ESCAPE = 190;
  const MIN_MOVE_DISTANCE = 150;
  const MAX_POSITION_ATTEMPTS = 60;

  let hasAnsweredYes = false;
  let isRoaming = false;
  let targetPos = null;
  let lastPointer = { x: -9999, y: -9999 };

  // Fallback caso o host primário da Giphy falhe
  const GIF_FALLBACKS = [
    "https://i.giphy.com/media/IwAZ6dvvvaTtdI8SD5/giphy.gif",
    "https://media.giphy.com/media/tlGD7PDy1w8fK/giphy.gif",
  ];
  let fallbackIndex = 0;

  const successSound = new Audio("som/chisper-success-vibraphone-triad-638320.mp3");
  successSound.preload = "auto";

  michaelGif.addEventListener("error", () => {
    if (fallbackIndex < GIF_FALLBACKS.length) {
      michaelGif.src = GIF_FALLBACKS[fallbackIndex++];
    }
  });

  function distanceToRect(px, py, rect) {
    const dx = Math.max(rect.left - px, 0, px - rect.right);
    const dy = Math.max(rect.top - py, 0, py - rect.bottom);
    return Math.hypot(dx, dy);
  }

  function rectsOverlap(a, b, gap = 18) {
    return !(
      a.right + gap < b.left ||
      a.left - gap > b.right ||
      a.bottom + gap < b.top ||
      a.top - gap > b.bottom
    );
  }

  // Sorteia um ponto em toda a área visível, evitando o cursor, o botão "Sim" e a posição atual
  function pickRandomPosition(pointerX, pointerY, currentRect, yesRect) {
    const { width, height } = currentRect;
    const rangeX = Math.max(0, window.innerWidth - width - VIEWPORT_PADDING * 2);
    const rangeY = Math.max(0, window.innerHeight - height - VIEWPORT_PADDING * 2);
    let best = null;
    let bestScore = -Infinity;

    for (let i = 0; i < MAX_POSITION_ATTEMPTS; i++) {
      const left = VIEWPORT_PADDING + Math.random() * rangeX;
      const top = VIEWPORT_PADDING + Math.random() * rangeY;
      const rect = { left, top, right: left + width, bottom: top + height };

      const overlapsYes = rectsOverlap(rect, yesRect, 24);
      const pointerDist = distanceToRect(pointerX, pointerY, rect);
      const moveDist = Math.hypot(left - currentRect.left, top - currentRect.top);

      if (!overlapsYes && pointerDist >= MIN_CURSOR_ESCAPE && moveDist >= MIN_MOVE_DISTANCE) {
        return rect;
      }

      // Em telas pequenas pode não haver ponto ideal: guarda o mais longe do cursor
      const score = pointerDist - (overlapsYes ? 10000 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = rect;
      }
    }

    return best;
  }

  function dodgeNoButton(pointerX = lastPointer.x, pointerY = lastPointer.y) {
    if (hasAnsweredYes) return;

    const currentRect = btnNo.getBoundingClientRect();
    const yesRect = btnYes.getBoundingClientRect();

    if (!isRoaming) {
      isRoaming = true;
      // Move para document.body para evitar que backdrop-filter/transform de .card crie novo containing block
      document.body.appendChild(btnNo);
      // Reserva o espaço original para o "Sim" não deslizar sob o cursor na hora do clique
      noSlot.style.display = "block";
      noSlot.style.width = `${currentRect.width}px`;
      noSlot.style.height = `${currentRect.height}px`;
      btnNo.style.left = `${currentRect.left}px`;
      btnNo.style.top = `${currentRect.top}px`;
      btnNo.classList.add("is-roaming");
      // Força reflow para a primeira transição acontecer suavemente a partir da posição original
      void btnNo.offsetWidth;
    }

    targetPos = pickRandomPosition(pointerX, pointerY, currentRect, yesRect);
    btnNo.style.left = `${targetPos.left}px`;
    btnNo.style.top = `${targetPos.top}px`;
  }

  function handlePointerProximity(clientX, clientY) {
    if (hasAnsweredYes) return;
    lastPointer = { x: clientX, y: clientY };

    // Compara com o destino, não com a posição animada, para não sortear de novo durante a transição
    const activeRect = targetPos || btnNo.getBoundingClientRect();
    if (distanceToRect(clientX, clientY, activeRect) <= PROXIMITY_THRESHOLD) {
      dodgeNoButton(clientX, clientY);
    }
  }

  window.addEventListener(
    "mousemove",
    (e) => {
      handlePointerProximity(e.clientX, e.clientY);
    },
    { passive: true }
  );

  btnNo.addEventListener("mouseenter", (e) => {
    dodgeNoButton(e.clientX, e.clientY);
  });

  btnNo.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    dodgeNoButton(e.clientX, e.clientY);
  });

  btnNo.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      dodgeNoButton(touch ? touch.clientX : undefined, touch ? touch.clientY : undefined);
    },
    { passive: false }
  );

  btnNo.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    dodgeNoButton(e.clientX, e.clientY);
  });

  btnNo.addEventListener("focus", () => {
    btnNo.blur();
    dodgeNoButton();
  });

  window.addEventListener("resize", () => {
    if (!isRoaming || hasAnsweredYes) return;
    const rect = btnNo.getBoundingClientRect();
    const maxX = Math.max(VIEWPORT_PADDING, window.innerWidth - rect.width - VIEWPORT_PADDING);
    const maxY = Math.max(VIEWPORT_PADDING, window.innerHeight - rect.height - VIEWPORT_PADDING);
    const clampedX = Math.min(Math.max(rect.left, VIEWPORT_PADDING), maxX);
    const clampedY = Math.min(Math.max(rect.top, VIEWPORT_PADDING), maxY);
    btnNo.style.left = `${clampedX}px`;
    btnNo.style.top = `${clampedY}px`;
    targetPos = {
      left: clampedX,
      top: clampedY,
      right: clampedX + rect.width,
      bottom: clampedY + rect.height,
    };
  });

  // Sistema de confetes em Canvas (sem dependências externas)
  function launchConfetti() {
    const ctx = confettiCanvas.getContext("2d");
    if (!ctx) return;

    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      confettiCanvas.width = window.innerWidth * dpr;
      confettiCanvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const colors = ["#e11d48", "#fb7185", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#f43f5e"];
    const particles = [];

    function spawnBurst(originX, originY, count, spreadSpeed = 13) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * spreadSpeed;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 4,
          size: 6 + Math.random() * 7,
          aspect: 0.55 + Math.random() * 0.65,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          gravity: 0.22 + Math.random() * 0.1,
          drag: 0.985,
          alpha: 1,
          shape: Math.random() > 0.25 ? "rect" : "circle",
        });
      }
    }

    // Explosões iniciais
    spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.48, 140, 15);
    setTimeout(() => spawnBurst(window.innerWidth * 0.25, window.innerHeight * 0.35, 80, 12), 260);
    setTimeout(() => spawnBurst(window.innerWidth * 0.75, window.innerHeight * 0.35, 80, 12), 450);

    // Chuva contínua suave por alguns segundos
    let rainTicks = 0;
    const rainTimer = setInterval(() => {
      rainTicks++;
      for (let i = 0; i < 10; i++) {
        particles.push({
          x: Math.random() * window.innerWidth,
          y: -15,
          vx: (Math.random() - 0.5) * 3,
          vy: 2.5 + Math.random() * 3.5,
          size: 6 + Math.random() * 6,
          aspect: 0.6 + Math.random() * 0.6,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.2,
          gravity: 0.06,
          drag: 0.995,
          alpha: 1,
          shape: Math.random() > 0.25 ? "rect" : "circle",
        });
      }
      if (rainTicks >= 24) {
        clearInterval(rainTimer);
      }
    }, 150);

    function animate() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;

        if (p.y > window.innerHeight + 30) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, (-p.size * p.aspect) / 2, p.size, p.size * p.aspect);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0 || rainTicks < 24) {
        requestAnimationFrame(animate);
      }
    }

    requestAnimationFrame(animate);
  }

  btnYes.addEventListener("click", () => {
    if (hasAnsweredYes) return;
    hasAnsweredYes = true;

    // Se o navegador bloquear ou o arquivo falhar, a comemoração segue sem som
    successSound.play().catch(() => {});

    btnNo.style.display = "none";
    questionView.classList.add("hidden");
    celebrationView.classList.remove("hidden");
    launchConfetti();
  });
})();
