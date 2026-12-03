"use strict";

const columns = 12;
const rows = 8;
const duration = 30000;
const patrolInterval = 500;
const protection = 1000;
const beacons = [[2, 1], [9, 1], [10, 5], [6, 6], [1, 5]];
const patrols = [
  [[4, 2], [5, 2], [6, 2], [7, 2], [7, 3], [6, 3], [5, 3], [4, 3]],
  [[3, 4], [4, 4], [5, 4], [5, 5], [4, 5], [3, 5]]
];
const directions = new Map([
  ["up", [0, -1]], ["down", [0, 1]], ["left", [-1, 0]], ["right", [1, 0]]
]);

function sameCell(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}

class Game {
  constructor() {
    this.restart();
  }

  restart() {
    this.state = "Ready";
    this.rover = [0, 0];
    this.facing = "right";
    this.collected = [];
    this.elapsed = 0;
    this.nextPatrol = patrolInterval;
    this.patrolStep = 0;
    this.protectedUntil = 0;
  }

  get score() {
    return this.collected.length;
  }

  get remaining() {
    return duration - this.elapsed;
  }

  get cooldown() {
    return Math.max(0, this.protectedUntil - this.elapsed);
  }

  get hazards() {
    return patrols.map(route => route[this.patrolStep % route.length]);
  }

  start() {
    if (this.state === "Ready") this.state = "Playing";
  }

  contact() {
    if (this.cooldown || !this.hazards.some(cell => sameCell(cell, this.rover))) return;
    this.collected.pop();
    this.protectedUntil = this.elapsed + protection;
  }

  advance(ms) {
    if (this.state !== "Playing" || !Number.isFinite(ms) || ms <= 0) return;
    const target = Math.min(duration, this.elapsed + ms);
    while (this.nextPatrol <= target && this.nextPatrol < duration) {
      this.elapsed = this.nextPatrol;
      this.nextPatrol += patrolInterval;
      this.patrolStep++;
      this.contact();
    }
    this.elapsed = target;
    if (!this.remaining) this.state = "Lost";
  }

  move(direction) {
    if (this.state !== "Playing" || !directions.has(direction)) return;
    const [dx, dy] = directions.get(direction);
    const [x, y] = this.rover;
    const next = [x + dx, y + dy];
    this.facing = direction;
    if (next[0] < 0 || next[0] >= columns || next[1] < 0 || next[1] >= rows) return;

    this.rover = next;
    this.contact();
    const beacon = beacons.findIndex(cell => sameCell(cell, next));
    if (beacon >= 0 && !this.collected.includes(beacon)) this.collected.push(beacon);
    if (this.score === beacons.length) this.state = "Won";
  }
}

if (typeof module !== "undefined") module.exports = { Game };

if (typeof document !== "undefined") {
  const game = new Game();
  const arena = document.querySelector("canvas");
  const ctx = arena.getContext("2d");
  const score = document.querySelector("#score");
  const time = document.querySelector("#time");
  const status = document.querySelector("#status");
  const message = document.querySelector("#message");
  const start = document.querySelector("#start");
  const restart = document.querySelector("#restart");
  const held = new Map();
  const pending = [];
  const repeat = 140;
  let lastClock = performance.now();
  let nextMove = 0;
  let lastDirection;

  const keys = new Map([
    ["arrowup", "up"], ["w", "up"], ["arrowdown", "down"], ["s", "down"],
    ["arrowleft", "left"], ["a", "left"], ["arrowright", "right"], ["d", "right"]
  ]);
  const messages = {
    Ready: "Collect five beacons in 30 seconds.",
    Playing: "Avoid the two patrolling hazards.",
    Won: "All five beacons locked. Relay restored!",
    Lost: "Time expired. Restart to try again."
  };

  function updateClock() {
    const now = performance.now();
    game.advance(now - lastClock);
    lastClock = now;
    return now;
  }

  function step(now) {
    if (game.state !== "Playing" || now < nextMove) return;
    const active = [...new Set(held.values())];
    if (!pending.length && !active.length) return;
    const index = (active.indexOf(lastDirection) + 1) % active.length;
    lastDirection = pending.shift() ?? active[index];
    game.move(lastDirection);
    nextMove = now + repeat;
  }

  function press(id, direction) {
    const now = updateClock();
    if (game.state !== "Playing" || held.has(id)) return;
    if (!held.size && !pending.length) nextMove = now;
    held.set(id, direction);
    pending.push(direction);
    step(now);
    render();
  }

  function clearInputs() {
    held.clear();
    pending.length = 0;
    nextMove = 0;
    lastDirection = undefined;
  }

  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function drawMarker(x, y, color, points) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function render() {
    setText(score, game.score + " / 5");
    setText(time, (Math.ceil(game.remaining / 100) / 10).toFixed(1) + " s");
    setText(status, game.state);
    setText(message, game.cooldown && game.state === "Playing"
      ? "Damage cooldown active."
      : messages[game.state]);

    ctx.fillStyle = "#0c1729";
    ctx.fillRect(0, 0, arena.width, arena.height);
    ctx.strokeStyle = "#203650";
    ctx.beginPath();
    for (let x = 40; x < arena.width; x += 40) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, arena.height);
    }
    for (let y = 40; y < arena.height; y += 40) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(arena.width, y + 0.5);
    }
    ctx.stroke();

    beacons.forEach(([x, y], index) => {
      if (!game.collected.includes(index)) {
        drawMarker(x * 40 + 20, y * 40 + 20, "#ffc35e", [[0, -13], [13, 0], [0, 13], [-13, 0]]);
      }
    });
    game.hazards.forEach(([x, y]) => {
      drawMarker(x * 40 + 20, y * 40 + 20, "#ff777e", [[0, -14], [14, 12], [-14, 12]]);
    });

    ctx.save();
    ctx.translate(game.rover[0] * 40 + 20, game.rover[1] * 40 + 20);
    if (game.cooldown) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(-17, -17, 34, 34);
    }
    const [dx, dy] = directions.get(game.facing);
    ctx.rotate(Math.atan2(dy, dx));
    drawMarker(0, 0, "#63edfa",
      [[-12, -11], [12, -11], [12, -5], [5, 0], [12, 5], [12, 11], [-12, 11]]);
    ctx.restore();
  }

  start.addEventListener("click", () => {
    if (game.state !== "Ready") return;
    updateClock();
    game.start();
    render();
    restart.focus();
    start.disabled = true;
  });
  restart.addEventListener("click", () => {
    game.restart();
    clearInputs();
    updateClock();
    start.disabled = false;
    render();
    start.focus();
  });

  window.addEventListener("keydown", event => {
    const direction = keys.get(event.key.toLowerCase());
    if (!direction || game.state !== "Playing" || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (!event.repeat) press("key-" + event.code, direction);
  });
  window.addEventListener("keyup", event => held.delete("key-" + event.code));
  window.addEventListener("blur", clearInputs);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInputs();
  });

  document.querySelectorAll("[data-direction]").forEach(button => {
    const direction = button.dataset.direction;
    button.addEventListener("pointerdown", event => {
      if (event.button !== 0 || game.state !== "Playing") return;
      button.setPointerCapture(event.pointerId);
      press("pointer-" + event.pointerId, direction);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, event => held.delete("pointer-" + event.pointerId));
    }
    button.addEventListener("click", event => {
      if (event.detail !== 0) return;
      press(button, direction);
      held.delete(button);
    });
  });

  function frame() {
    const now = updateClock();
    step(now);
    if (game.state !== "Playing" && (held.size || pending.length)) clearInputs();
    render();
    requestAnimationFrame(frame);
  }

  render();
  requestAnimationFrame(frame);
}
