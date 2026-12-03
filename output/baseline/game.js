"use strict";

const WIDTH = 12;
const HEIGHT = 8;
const DURATION = 30_000;
const COOLDOWN = 1_200;
const PATROL_STEP = 450;
const BEACONS = [[1, 1], [10, 1], [5, 3], [2, 6], [10, 6]];
const PATROLS = [
  [[3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [7, 3], [6, 3], [5, 3], [4, 3], [3, 3]],
  [[8, 4], [9, 4], [10, 4], [10, 5], [10, 6], [9, 6], [8, 6], [8, 5]],
];
const DIRECTIONS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const sameCell = ([x, y], [otherX, otherY]) => x === otherX && y === otherY;

class Game {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = "ready";
    this.rover = [0, 4];
    this.collected = [];
    this.elapsed = 0;
    this.protectedUntil = 0;
    this.patrolIndex = 0;
    this.hits = 0;
  }

  start() {
    if (this.state === "ready") this.state = "playing";
  }

  get score() {
    return this.collected.length;
  }

  get beacons() {
    return BEACONS.filter((_, index) => !this.collected.includes(index));
  }

  get hazards() {
    return PATROLS.map(path => path[this.patrolIndex % path.length]);
  }

  advance(elapsed) {
    if (this.state !== "playing" || elapsed < this.elapsed) return;
    const limit = Math.min(elapsed, DURATION);
    while ((this.patrolIndex + 1) * PATROL_STEP <= limit) {
      this.elapsed = ++this.patrolIndex * PATROL_STEP;
      this.checkCollision();
    }
    this.elapsed = limit;
    if (limit === DURATION) this.state = "lost";
  }

  checkCollision() {
    if (this.elapsed < this.protectedUntil ||
        !this.hazards.some(cell => sameCell(cell, this.rover))) return false;
    this.collected.pop();
    this.protectedUntil = this.elapsed + COOLDOWN;
    this.hits++;
    return true;
  }

  move(direction) {
    if (this.state !== "playing" || !Object.hasOwn(DIRECTIONS, direction)) return;
    const [dx, dy] = DIRECTIONS[direction];
    const [x, y] = this.rover;
    const next = [x + dx, y + dy];
    if (next[0] < 0 || next[0] >= WIDTH || next[1] < 0 || next[1] >= HEIGHT) return;
    this.rover = next;
    if (this.checkCollision()) return;
    const beacon = BEACONS.findIndex(cell => sameCell(cell, next));
    if (beacon >= 0 && !this.collected.includes(beacon)) this.collected.push(beacon);
    if (this.score === BEACONS.length) this.state = "won";
  }
}

if (typeof module !== "undefined") module.exports = { Game, DURATION };
if (typeof document !== "undefined") mountGame();

function mountGame() {
  const game = new Game();
  const byId = id => document.getElementById(id);
  const board = byId("board");
  const score = byId("score");
  const time = byId("time");
  const status = byId("status");
  const position = byId("position");
  const start = byId("start");
  const directionButtons = [...document.querySelectorAll("[data-direction]")];
  const markers = [
    [[0, 0], "rover", "R"],
    ...BEACONS.map(cell => [cell, "beacon", "+"]),
    ...PATROLS.map(path => [path[0], "hazard", "!"]),
  ].map(([cell, type, label]) => {
    const marker = document.createElement("span");
    marker.className = type;
    marker.textContent = label;
    place(marker, cell);
    board.append(marker);
    return marker;
  });
  const held = new Map();
  const keys = {
    arrowup: "up", w: "up", arrowdown: "down", s: "down",
    arrowleft: "left", a: "left", arrowright: "right", d: "right",
  };
  let startedAt = 0;
  let nextMove = 0;
  let previousHit = 0;
  let hitNoticeUntil = 0;

  function place(marker, [x, y]) {
    marker.style.gridColumn = x + 1;
    marker.style.gridRow = y + 1;
  }

  function render() {
    const messages = {
      ready: "Ready. Start when you're set.",
      playing: "Playing. Collect five beacons.",
      won: "You win. Signal restored.",
      lost: "Time's up. Signal lost.",
    };
    place(markers[0], game.rover);
    markers[0].classList.toggle("protected", game.elapsed < game.protectedUntil);
    BEACONS.forEach((_, index) => {
      markers[index + 1].hidden = game.collected.includes(index);
    });
    game.hazards.forEach((cell, index) => place(markers[BEACONS.length + 1 + index], cell));
    score.textContent = game.score + " / " + BEACONS.length;
    time.textContent = Math.ceil((DURATION - game.elapsed) / 1000) + " s";
    if (game.hits !== previousHit) {
      previousHit = game.hits;
      hitNoticeUntil = game.protectedUntil;
    }
    const message = game.state === "playing" && game.elapsed < hitNoticeUntil
      ? "Playing. Hazard hit. Rover shield active."
      : messages[game.state];
    if (status.textContent !== message) status.textContent = message;
    start.disabled = game.state === "playing";
    start.hidden = game.state !== "ready";
    directionButtons.forEach(button => { button.disabled = game.state !== "playing"; });
    if (game.state === "won" || game.state === "lost") {
      held.clear();
      if (directionButtons.includes(document.activeElement)) byId("restart").focus();
    }
  }

  function updatePosition() {
    const describe = ([x, y]) => `column ${x + 1}, row ${y + 1}`;
    position.textContent = `Rover at ${describe(game.rover)}. Beacons: ${
      game.beacons.map(describe).join("; ") || "all collected"}. Hazards: ${
      game.hazards.map(describe).join("; ")}.`;
  }

  function step(direction, now) {
    game.advance(now - startedAt);
    game.move(direction);
    nextMove = now + 140;
    render();
  }

  start.addEventListener("click", () => {
    startedAt = performance.now();
    game.start();
    byId("restart").focus();
    render();
  });
  byId("restart").addEventListener("click", () => {
    held.clear();
    game.reset();
    previousHit = 0;
    hitNoticeUntil = 0;
    nextMove = 0;
    position.textContent = "";
    render();
    start.focus();
  });
  byId("read-field").addEventListener("click", updatePosition);

  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (game.state !== "playing" || !Object.hasOwn(keys, key) ||
        event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (event.repeat) return;
    held.set(key, keys[key]);
    step(keys[key], performance.now());
  });
  window.addEventListener("keyup", event => held.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => held.clear());
  document.addEventListener("visibilitychange", () => held.clear());

  for (const button of directionButtons) {
    const direction = button.dataset.direction;
    button.addEventListener("pointerdown", event => {
      if (event.button !== 0 || game.state !== "playing") return;
      button.setPointerCapture(event.pointerId);
      held.set(event.pointerId, direction);
      step(direction, performance.now());
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, event => held.delete(event.pointerId));
    }
    button.addEventListener("click", event => {
      if (event.detail === 0 && game.state === "playing") step(direction, performance.now());
    });
  }

  function frame(now) {
    if (game.state === "playing") {
      game.advance(now - startedAt);
      const direction = [...held.values()].at(-1);
      if (direction && now >= nextMove) step(direction, now);
      else render();
    }
    requestAnimationFrame(frame);
  }
  render();
  requestAnimationFrame(frame);
}
