// bundle.js — Spring Lattice
(() => {
  // Helper function to create DOM elements with properties and children
  // This simplifies creating complex UI elements programmatically
  function el(tag, props = {}, children = []) {
    const e = document.createElement(tag);
    Object.assign(e, props);
    (Array.isArray(children) ? children : [children]).forEach(c => {
      if (typeof c === "string") e.appendChild(document.createTextNode(c));
      else if (c) e.appendChild(c);
    });
    return e;
  }

  function labelRow(text, input) {
    return el("label", { style: "display:flex;align-items:center;gap:.5rem;margin:.25rem 0" }, [
      el("span", { textContent: text, style: "min-width:110px" }),
      input,
    ]);
  }

  let isDarkMode = localStorage.getItem('darkMode') === 'true';

  function updateTheme() {
    const themes = {
      light: {
        bodyBg: '#ffffff',
        text: '#333333',
        border: '#ddd',
        canvasBg: '#ffffff',
        buttonBg: '#f5f5f5',
        buttonBorder: '#ccc',
        controlsBg: '#f9f9f9',
        statusText: '#444'
      },
      dark: {
        bodyBg: '#1a1a1a',
        text: '#e0e0e0',
        border: '#555',
        canvasBg: '#2d2d2d',
        buttonBg: '#404040',
        buttonBorder: '#666',
        controlsBg: '#252525',
        statusText: '#bbb'
      }
    };

    const theme = isDarkMode ? themes.dark : themes.light;

    document.body.style.backgroundColor = theme.bodyBg;
    document.body.style.color = theme.text;

    return theme;
  }

    document.addEventListener("DOMContentLoaded", () => {
      const theme = updateTheme();

      const root = el("div", { style: `font-family:system-ui,Arial,sans-serif;max-width:960px;margin:1.5rem auto;background:${theme.bodyBg};color:${theme.text}` });
      const headerDiv = el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;" });
    const title = el("h3", { textContent: "Spring Lattice", style: `color:${theme.text}` });

    const themeBtn = el("button", {
      textContent: isDarkMode ? "Light" : "🌙 Dark",
      style: `padding:.5rem 1rem;font-size:14px;background:${theme.buttonBg};border:1px solid ${theme.buttonBorder};color:${theme.text};border-radius:4px;cursor:pointer`
    });

    headerDiv.append(title, themeBtn);
    const controls = el("div", {
      style: `display:flex;gap:1.5rem;flex-wrap:wrap;align-items:flex-end;margin:.5rem 0 1rem;padding:1rem;background:${theme.controlsBg};border:1px solid ${theme.border};border-radius:8px`
    });

    // Create controls for horizontal spring stiffness (kH)
    // Both slider and direct number input are provided
    const kHSlider = el("input", { type: "range", min: "1", max: "500", step: "1", value: "256" });
    const kHEdit   = el("input", { type: "number", step: "0.1", value: "256", style: `width:60px;background:${theme.canvasBg};border:1px solid ${theme.border};color:${theme.text};padding:0.25rem` });
    // Create controls for vertical spring stiffness (kV)
    const kVSlider = el("input", { type: "range", min: "1", max: "500", step: "1", value: "2" });
    const kVEdit   = el("input", { type: "number", step: "0.1", value: "2", style: `width:60px;background:${theme.canvasBg};border:1px solid ${theme.border};color:${theme.text};padding:0.25rem` });

    const runBtn   = el("button", { textContent: "Run", style: `padding:.5rem 1rem;font-size:14px;white-space:nowrap;background:${theme.buttonBg};border:1px solid ${theme.buttonBorder};color:${theme.text};border-radius:4px;cursor:pointer;min-width:90px;text-align:center` });
    const resetBtn = el("button", { textContent: "Reset State", style: `padding:.5rem 1rem;font-size:14px;white-space:nowrap;background:${theme.buttonBg};border:1px solid ${theme.buttonBorder};color:${theme.text};border-radius:4px;cursor:pointer;min-width:120px;text-align:center` });
    const buttonContainer = el("div", { style: "display:flex;gap:.5rem;align-items:center" }, [runBtn, resetBtn]);
    controls.append(
        labelRow("Horizontal k:", el("div", { style: "display:flex;gap:.5rem;align-items:center" }, [kHSlider, kHEdit])),
        labelRow("Vertical k:",   el("div", { style: "display:flex;gap:.5rem;align-items:center" }, [kVSlider, kVEdit])),
        buttonContainer
    );

    // Create status display to show simulation state
    const status = el("div", { textContent: "Simulation Paused. Drag some spheres and press Run.", style: `margin:.25rem 0 .75rem;color:${theme.statusText}` });
    // Create canvas for rendering the simulation
    // Configure for touch support and proper scaling
    const canvas = el("canvas", { width: 512, height: 512, style: `border:1px solid ${theme.border};background:${theme.canvasBg};border-radius:8px;touch-action:none;user-select:none;display:block;width:100%;max-width:600px;height:auto;margin:0 auto;` });

    root.append(headerDiv, controls, status, canvas);
    document.body.appendChild(root);

    themeBtn.addEventListener('click', () => {
      isDarkMode = !isDarkMode;
      localStorage.setItem('darkMode', isDarkMode);
      location.reload();
    });

    const N = 5;
    const mass = 1.0;
    const damping = 0.8;
    const dtTarget = 0.016;
    const sphereRadiusWorld = 0.15;
    const epsilon = 1e-6;
    const L = 2.2;
    const frameDist = L + 1.2;
    const axisLim = frameDist + 0.5;

    function worldToScreen(x, y, w, h) {
      const xmin = -axisLim, xmax = axisLim, ymin = -axisLim, ymax = axisLim;
      const sx = (x - xmin) / (xmax - xmin) * w;
      const sy = h - (y - ymin) / (ymax - ymin) * h;
      return [sx, sy];
    }

    function screenToWorld(sx, sy, w, h) {
      const xmin = -axisLim, xmax = axisLim, ymin = -axisLim, ymax = axisLim;
      const x = xmin + (sx / w) * (xmax - xmin);
      const y = ymin + ((h - sy) / h) * (ymax - ymin);
      return [x, y];
    }

    const eqX = [], eqY = [], posX = [], posY = [], velX = [], velY = [];

    for (let r = 0; r < N; r++) {
      eqX[r] = []; eqY[r] = []; posX[r] = []; posY[r] = []; velX[r] = []; velY[r] = [];
    }

    for (let r = 0; r < N; r++) {
      const y = L + (-2 * L * r / (N - 1));
      for (let c = 0; c < N; c++) {
        const x = -L + (2 * L * c / (N - 1));
        eqX[r][c] = x; eqY[r][c] = y;
        posX[r][c] = x; posY[r][c] = y;
        velX[r][c] = 0; velY[r][c] = 0;
      }
    }

    let running = false;

    let drag = {
      active: false,
      r: 0,
      c: 0,
      wx: 0,
      wy: 0,
      holdUntil: 0,
      lastWx: 0,
      lastWy: 0,
      lastUpdateTime: null,
      velocityHistory: [],
      isTouchEvent: false
    };

    function syncSliderEdit(slider, edit) {
      slider.addEventListener("input", () => { edit.value = slider.value; });

      edit.addEventListener("change", () => {
        const v = parseFloat(edit.value);
        const min = parseFloat(slider.min), max = parseFloat(slider.max);
        const val = isFinite(v) ? Math.min(max, Math.max(min, v)) : parseFloat(slider.value);
        slider.value = String(val); edit.value = String(val);
      });
    }
    syncSliderEdit(kHSlider, kHEdit);
    syncSliderEdit(kVSlider, kVEdit);


    const ctx = canvas.getContext("2d");

    runBtn.addEventListener("click", () => {
      running = !running;
      runBtn.textContent = running ? "Pause" : "Run";
      status.textContent = running
          ? "Simulation Running..."
          : "Simulation Paused. Drag some spheres and press Run.";

      if (!running) {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { velX[r][c] = 0; velY[r][c] = 0; }
      }
    });

    resetBtn.addEventListener("click", () => {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        posX[r][c] = eqX[r][c];
        posY[r][c] = eqY[r][c];
        velX[r][c] = 0;
        velY[r][c] = 0;
      }
      if (!running) status.textContent = "Simulation Paused. Drag some spheres and press Run.";
      draw();
    });

    function findClosestSphere(mx, my) {
      let best = [0, 0, Infinity];

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const dx = posX[r][c] - mx;
          const dy = posY[r][c] - my;
          const d = Math.hypot(dx, dy);

          if (d < best[2]) best = [r, c, d];
        }
      }

      return best;
    }

    function getEventPos(ev) {
      const rect = canvas.getBoundingClientRect();
      let clientX, clientY;

      if (ev.touches && ev.touches.length > 0) {
        clientX = ev.touches[0].clientX;
        clientY = ev.touches[0].clientY;
      } else if (ev.changedTouches && ev.changedTouches.length > 0) {
        clientX = ev.changedTouches[0].clientX;
        clientY = ev.changedTouches[0].clientY;
      } else {
        clientX = ev.clientX;
        clientY = ev.clientY;
      }

      const cssX = clientX - rect.left;
      const cssY = clientY - rect.top;

      const canvasX = cssX * (canvas.width / rect.width);
      const canvasY = cssY * (canvas.height / rect.height);

      return screenToWorld(canvasX, canvasY, canvas.width, canvas.height);
    }

    function startDrag(ev) {
      if (ev.type.startsWith('touch')) {
        ev.preventDefault();
      }

      const [wx, wy] = getEventPos(ev);
      const [r, c, d] = findClosestSphere(wx, wy);

      const isTouchEvent = ev.type.startsWith('touch');
      const hitRadius = sphereRadiusWorld * (isTouchEvent ? 3 : 2);

      if (d < hitRadius) {
        drag = {
          active: true,
          r,
          c,
          wx,
          wy,
          holdUntil: 0,
          lastWx: wx,
          lastWy: wy,
          lastUpdateTime: performance.now(),
          velocityHistory: [],
          isTouchEvent
        };

        if (!isTouchEvent && ev.pointerId !== undefined) {
          try {
            canvas.setPointerCapture(ev.pointerId);
          } catch (e) {
          }
        }

        posX[r][c] = wx;
        posY[r][c] = wy;
        velX[r][c] = 0;
        velY[r][c] = 0;

        if (!running) draw();
        canvas.style.cursor = 'grabbing';
      }
    }


    function updateDrag(ev) {
      if (!drag.active) return;

      if (ev.type.startsWith('touch')) {
        ev.preventDefault();
      }

      const [wx, wy] = getEventPos(ev);

      if (!isFinite(wx) || !isFinite(wy)) return;

      const now = performance.now();
      const deltaT = now - (drag.lastUpdateTime || now);
      drag.lastUpdateTime = now;

      const deltaX = wx - drag.lastWx;
      const deltaY = wy - drag.lastWy;

      drag.velocityHistory.push({
        deltaX,
        deltaY,
        time: now,
        dt: deltaT || 16
      });

      if (drag.velocityHistory.length > 5) {
        drag.velocityHistory.shift();
      }

      function checkDragCollisions(newX, newY) {
        let validPos = { x: newX, y: newY };

        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (r === drag.r && c === drag.c) continue;

            const dx = posX[r][c] - validPos.x;
            const dy = posY[r][c] - validPos.y;
            const distance = Math.hypot(dx, dy);

            const minDistance = sphereRadiusWorld * 2.05;
            if (distance < minDistance) {
              const nx = dx / distance;
              const ny = dy / distance;

              validPos.x = posX[r][c] - nx * minDistance;
              validPos.y = posY[r][c] - ny * minDistance;
            }
          }
        }

        return validPos;
      }

      const validPosition = checkDragCollisions(wx, wy);
      drag.wx = validPosition.x;
      drag.wy = validPosition.y;

      if (!running) {
        const smoothFactor = drag.isTouchEvent ? 0.15 : 0.25;
        posX[drag.r][drag.c] = posX[drag.r][drag.c] * (1 - smoothFactor) + drag.wx * smoothFactor;
        posY[drag.r][drag.c] = posY[drag.r][drag.c] * (1 - smoothFactor) + drag.wy * smoothFactor;
        velX[drag.r][drag.c] = 0;
        velY[drag.r][drag.c] = 0;
        draw();
      }
    }

    function endDrag(ev) {
      if (!drag.active) return;

      if (ev.type.startsWith('touch')) {
        ev.preventDefault();
      }

      const now = performance.now();
      const recentHistory = drag.velocityHistory.filter(h => now - h.time < 150);

      let releaseVelX = 0, releaseVelY = 0;

      if (recentHistory.length > 0) {
        let totalWeight = 0;
        let weightedSumX = 0, weightedSumY = 0;

        for (const h of recentHistory) {
          const age = now - h.time;
          const weight = Math.max(0, 1 - age / 150);
          const normalizedDx = h.deltaX * (16 / h.dt);
          const normalizedDy = h.deltaY * (16 / h.dt);

          weightedSumX += normalizedDx * weight;
          weightedSumY += normalizedDy * weight;
          totalWeight += weight;
        }

        if (totalWeight > 0) {
          releaseVelX = weightedSumX / totalWeight;
          releaseVelY = weightedSumY / totalWeight;

          const inertiaFactor = drag.isTouchEvent ? 10 : 8;
          releaseVelX *= inertiaFactor;
          releaseVelY *= inertiaFactor;
          const maxVel = 5;
          const magVel = Math.hypot(releaseVelX, releaseVelY);
          if (magVel > maxVel) {
            releaseVelX = releaseVelX * maxVel / magVel;
            releaseVelY = releaseVelY * maxVel / magVel;
          }
        }
      }

      velX[drag.r][drag.c] = releaseVelX;
      velY[drag.r][drag.c] = releaseVelY;

      drag.active = false;
      drag.holdUntil = now + 20;
      drag.lastUpdateTime = null;
      if (!drag.isTouchEvent && ev.pointerId !== undefined) {
        try {
          canvas.releasePointerCapture(ev.pointerId);
        } catch (e) {
        }
      }

      canvas.style.cursor = 'grab';
    }

    if ('ontouchstart' in window) {
      canvas.addEventListener("touchstart", startDrag, { passive: false });
      canvas.addEventListener("touchmove", updateDrag, { passive: false });
      canvas.addEventListener("touchend", endDrag, { passive: false });
      canvas.addEventListener("touchcancel", endDrag, { passive: false });
      canvas.style.cursor = 'pointer';
    } else {
      canvas.addEventListener("pointerdown", startDrag);
      canvas.addEventListener("pointermove", updateDrag);
      canvas.addEventListener("pointerup", endDrag);
      canvas.addEventListener("pointercancel", endDrag);
      canvas.style.cursor = 'grab';
    }

    canvas.addEventListener("contextmenu", ev => ev.preventDefault());

    function stepPhysics(dt) {
      const kH = parseFloat(kHEdit.value) || 80;
      const kV = parseFloat(kVEdit.value) || 80;

      const fx = Array.from({ length: N }, () => Array(N).fill(0));
      const fy = Array.from({ length: N }, () => Array(N).fill(0));

      for (let r1 = 0; r1 < N; r1++) {
        for (let c1 = 0; c1 < N; c1++) {
          for (let r2 = r1; r2 < N; r2++) {
            const startC2 = (r1 === r2) ? c1 + 1 : 0;

            for (let c2 = startC2; c2 < N; c2++) {
              const dx = posX[r2][c2] - posX[r1][c1];
              const dy = posY[r2][c2] - posY[r1][c1];
              const distance = Math.hypot(dx, dy);
              const minDistance = sphereRadiusWorld * 2;
              if (distance < minDistance) {
                const nx = dx / (distance || epsilon);
                const ny = dy / (distance || epsilon);

                const overlap = minDistance - distance;

                const relVelX = velX[r2][c2] - velX[r1][c1];
                const relVelY = velY[r2][c2] - velY[r1][c1];

                const velAlongNormal = relVelX * nx + relVelY * ny;

                const repulsionForce = overlap * 5.0;
                fx[r1][c1] -= nx * repulsionForce;
                fy[r1][c1] -= ny * repulsionForce;
                fx[r2][c2] += nx * repulsionForce;
                fy[r2][c2] += ny * repulsionForce;

                if (overlap > minDistance * 0.4 && !drag.active) {
                  const correction = (minDistance - distance) * 0.5;
                  if (!(drag.active && (drag.r === r1 && drag.c === c1))) {
                    posX[r1][c1] -= nx * correction;
                    posY[r1][c1] -= ny * correction;
                  }

                  if (!(drag.active && (drag.r === r2 && drag.c === c2))) {
                    posX[r2][c2] += nx * correction;
                    posY[r2][c2] += ny * correction;
                  }
                }
              }
            }
          }
        }
      }

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (c < N - 1) {
            const dx = posX[r][c + 1] - posX[r][c];
            const dy = posY[r][c + 1] - posY[r][c];
            const curLen = Math.hypot(dx, dy);
            const restLen = eqX[r][c + 1] - eqX[r][c];
            if (curLen > epsilon) {
              const mag = kH * (curLen - restLen);
              const ux = dx / curLen, uy = dy / curLen;
              fx[r][c]     +=  mag * ux; fy[r][c]     +=  mag * uy;
              fx[r][c + 1] -=  mag * ux; fy[r][c + 1] -=  mag * uy;
            }
          }
          if (r < N - 1) {
            const dx = posX[r + 1][c] - posX[r][c];
            const dy = posY[r + 1][c] - posY[r][c];
            const curLen = Math.hypot(dx, dy);
            const restLen = eqY[r][c] - eqY[r + 1][c];
            if (curLen > epsilon) {
              const mag = kV * (curLen - restLen);
              const ux = dx / curLen, uy = dy / curLen;
              fx[r][c]     +=  mag * ux; fy[r][c]     +=  mag * uy;
              fx[r + 1][c] -=  mag * ux; fy[r + 1][c] -=  mag * uy;
            }
          }
        }
      }

      for (let i = 0; i < N; i++) {
        { // top
          const dx = eqX[0][i] - posX[0][i];
          const dy =  frameDist - posY[0][i];
          const curLen = Math.hypot(dx, dy);
          const restLen = frameDist - eqY[0][i];
          if (curLen > epsilon) { const mag = kV * (curLen - restLen); fx[0][i] += mag * (dx / curLen); fy[0][i] += mag * (dy / curLen); }
        }
        { // bottom
          const dx = eqX[N - 1][i] - posX[N - 1][i];
          const dy = -frameDist - posY[N - 1][i];
          const curLen = Math.hypot(dx, dy);
          const restLen = eqY[N - 1][i] - (-frameDist);
          if (curLen > epsilon) { const mag = kV * (curLen - restLen); fx[N - 1][i] += mag * (dx / curLen); fy[N - 1][i] += mag * (dy / curLen); }
        }
        { // left
          const dx = -frameDist - posX[i][0];
          const dy =  eqY[i][0] - posY[i][0];
          const curLen = Math.hypot(dx, dy);
          const restLen = eqX[i][0] - (-frameDist);
          if (curLen > epsilon) { const mag = kH * (curLen - restLen); fx[i][0] += mag * (dx / curLen); fy[i][0] += mag * (dy / curLen); }
        }
        { // right
          const dx =  frameDist - posX[i][N - 1];
          const dy =  eqY[i][N - 1] - posY[i][N - 1];
          const curLen = Math.hypot(dx, dy);
          const restLen = frameDist - eqX[i][N - 1];
          if (curLen > epsilon) { const mag = kH * (curLen - restLen); fx[i][N - 1] += mag * (dx / curLen); fy[i][N - 1] += mag * (dy / curLen); }
        }
      }

      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (drag.active && r === drag.r && c === drag.c) continue;

        const dfx = fx[r][c] - damping * velX[r][c];
        const dfy = fy[r][c] - damping * velY[r][c];
        const ax = dfx / mass, ay = dfy / mass;
        velX[r][c] += ax * dt;
        velY[r][c] += ay * dt;
      }

      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (drag.active && r === drag.r && c === drag.c) continue;
        const newPosX = posX[r][c] + velX[r][c] * dt;
        const newPosY = posY[r][c] + velY[r][c] * dt;

        posX[r][c] = newPosX;
        posY[r][c] = newPosY;
      }

      if (drag.active) {
        velX[drag.r][drag.c] = 0;
        velY[drag.r][drag.c] = 0;
        posX[drag.r][drag.c] += (drag.wx - posX[drag.r][drag.c]) * 0.3;
        posY[drag.r][drag.c] += (drag.wy - posY[drag.r][drag.c]) * 0.3;
      }
    }

    let pulsePhase = 0;
    const pulseSpeed = 0.02;

    function draw() {
      const w = canvas.width, h = canvas.height;
      const rPix = Math.max(15, w / 100);

      ctx.clearRect(0, 0, w, h);

      const frameColor = isDarkMode ? "#666" : "#555";
      const lineColor = isDarkMode ? "#ccc" : "#000";
      const springColor = isDarkMode ? "#4fc3f7" : "#1976d2";
      const baseColor = isDarkMode ? '#ff5252' : '#e53935';
      const highlightColor = isDarkMode ? '#ffcdd2' : '#ffffff';
      const shadowColor = isDarkMode ? '#b71c1c' : '#b71c1c';
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 2;
      const [x0, y0] = worldToScreen(-frameDist, frameDist, w, h);
      const [x1, y1] = worldToScreen(frameDist, -frameDist, w, h);
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const [sx, sy] = worldToScreen(posX[r][c], posY[r][c], w, h);
        if (c < N - 1) {
          const [sx2, sy2] = worldToScreen(posX[r][c + 1], posY[r][c + 1], w, h);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
        }
        if (r < N - 1) {
          const [sx3, sy3] = worldToScreen(posX[r + 1][c], posY[r + 1][c], w, h);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx3, sy3);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = springColor;
      ctx.setLineDash([6, 6]);
      for (let i = 0; i < N; i++) {
        drawLine(posX[0][i], posY[0][i], eqX[0][i], frameDist);
        drawLine(posX[N - 1][i], posY[N - 1][i], eqX[N - 1][i], -frameDist);
        drawLine(posX[i][0], posY[i][0], -frameDist, eqY[i][0]);
        drawLine(posX[i][N - 1], posY[i][N - 1], frameDist, eqY[i][N - 1]);
      }
      ctx.setLineDash([]);

      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const [sx, sy] = worldToScreen(posX[r][c], posY[r][c], w, h);
        const isDragged = drag.active && drag.r === r && drag.c === c;

        const pulseFactor = Math.sin(pulsePhase + (r * N + c) * 0.7) * 0.05 + 1.0;
        const radius = isDragged ? rPix * 1.4 : rPix * (1.15 * pulseFactor);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = radius * 0.5;
        ctx.shadowOffsetX = radius * 0.1;
        ctx.shadowOffsetY = radius * 0.2;


        const gradientOffsetX = -radius * 0.3;
        const gradientOffsetY = -radius * 0.3;
        const gradient = ctx.createRadialGradient(
            sx + gradientOffsetX, sy + gradientOffsetY, 0,
            sx, sy, radius
        );


        gradient.addColorStop(0, highlightColor);
        gradient.addColorStop(0.4, baseColor);
        gradient.addColorStop(1, shadowColor);

        if (isDragged) {
          ctx.shadowColor = baseColor;
          ctx.shadowBlur = radius * 1.2;
        }

        ctx.fillStyle = gradient;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = isDragged ? 2 : 1;

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }

      function drawLine(xa, ya, xb, yb) {
        const [sx1, sy1] = worldToScreen(xa, ya, w, h);
        const [sx2, sy2] = worldToScreen(xb, yb, w, h);
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
      }
    }

    let lastTs = null;
    let accum = 0.0;
    const maxCatchup = 0.25;

    function tick(ts) {
      if (lastTs == null) lastTs = ts;
      const delta = (ts - lastTs) / 1000;
      lastTs = ts;
      pulsePhase = (pulsePhase + pulseSpeed * delta) % (Math.PI * 2);

      accum = Math.min(accum + delta, maxCatchup);

      const now = performance.now();
      const pinned = drag.active || now < drag.holdUntil;

      if (pinned) {
        if (drag.active) {
          const smoothFactor = running ? 0.15 : 0.1;
          posX[drag.r][drag.c] = posX[drag.r][drag.c] * (1 - smoothFactor) + drag.wx * smoothFactor;
          posY[drag.r][drag.c] = posY[drag.r][drag.c] * (1 - smoothFactor) + drag.wy * smoothFactor;

          const newDeltaX = posX[drag.r][drag.c] - drag.lastWx;
          const newDeltaY = posY[drag.r][drag.c] - drag.lastWy;
          drag.lastWx = posX[drag.r][drag.c];
          drag.lastWy = posY[drag.r][drag.c];
        } else {
          posX[drag.r][drag.c] = drag.wx;
          posY[drag.r][drag.c] = drag.wy;
        }
        velX[drag.r][drag.c] = 0;
        velY[drag.r][drag.c] = 0;
      }

      while (running && accum >= dtTarget) {
        stepPhysics(dtTarget);
        accum -= dtTarget;
      }

      draw();
      requestAnimationFrame(tick);
    }

    draw();
    requestAnimationFrame(tick);

  });
})();
