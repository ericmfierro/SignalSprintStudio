"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { Game } = require("./game.js");

function move(game, direction, count = 1) {
  for (let i = 0; i < count; i++) game.move(direction);
}

function collectFirstFour(game) {
  move(game, "right", 2);
  move(game, "down");
  move(game, "right", 7);
  move(game, "right");
  move(game, "down", 4);
  move(game, "down");
  move(game, "left", 4);
}

test("five distinct beacons win and freeze the game", () => {
  const game = new Game();
  game.start();
  collectFirstFour(game);
  assert.equal(game.score, 4);
  move(game, "left", 5);
  move(game, "up");
  assert.equal(game.score, 5);
  assert.equal(game.state, "Won");
  game.advance(30000);
  game.move("right");
  assert.deepEqual(game.rover, [1, 5]);
  assert.equal(game.remaining, 30000);
});

test("zero-time loss prevents a final beacon pickup", () => {
  const game = new Game();
  game.start();
  collectFirstFour(game);
  move(game, "left", 5);
  game.advance(29999);
  assert.equal(game.state, "Playing");
  game.advance(1);
  game.move("up");
  assert.equal(game.remaining, 0);
  assert.equal(game.state, "Lost");
  assert.equal(game.score, 4);
  assert.deepEqual(game.rover, [1, 6]);
});

test("contacts return the latest beacon and respect the full cooldown and zero floor", () => {
  const game = new Game();
  game.start();
  move(game, "right", 2);
  move(game, "down");
  move(game, "right", 7);
  move(game, "left", 5);
  move(game, "down");
  assert.equal(game.score, 1);
  assert.deepEqual(game.collected, [0]);
  assert.equal(game.cooldown, 1000);

  move(game, "right");
  game.advance(500);
  assert.equal(game.score, 1);
  assert.equal(game.cooldown, 500);
  move(game, "right");
  game.advance(500);
  assert.equal(game.score, 0);
  assert.equal(game.cooldown, 1000);

  move(game, "up");
  move(game, "right");
  game.advance(1000);
  move(game, "down");
  move(game, "down");
  assert.equal(game.score, 0);
  assert.equal(game.cooldown, 1000);
  assert.deepEqual(game.collected, []);

  move(game, "up", 2);
  move(game, "right", 2);
  assert.equal(game.score, 1);
  move(game, "left");
  move(game, "right");
  assert.equal(game.score, 1);
});

test("restart restores the initial field, clock, score, and cooldown", () => {
  const game = new Game();
  game.start();
  game.advance(500);
  move(game, "right", 5);
  move(game, "down", 2);
  assert.ok(game.cooldown > 0);
  game.restart();
  assert.deepEqual(game, new Game());
  game.advance(1000);
  game.move("right");
  assert.deepEqual(game, new Game());
  game.start();
  game.advance(500);
  assert.deepEqual(game.hazards, [[5, 2], [4, 4]]);
});

test("movement stops at all four arena edges", () => {
  const game = new Game();
  game.start();
  game.move("up");
  game.move("left");
  assert.deepEqual(game.rover, [0, 0]);
  move(game, "right", 20);
  move(game, "down", 20);
  assert.deepEqual(game.rover, [11, 7]);
});

function setupControls() {
  const { readFileSync } = require("node:fs");
  const { runInNewContext } = require("node:vm");
  const makeTarget = () => {
    const listeners = new Map();
    return {
      addEventListener(type, listener) { listeners.set(type, listener); },
      emit(type, event) { listeners.get(type)(event); }
    };
  };
  const window = makeTarget();
  const down = { ...makeTarget(), dataset: { direction: "down" }, setPointerCapture() {} };
  const start = { ...makeTarget(), focus() {} };
  const restart = { ...makeTarget(), focus() {} };
  const canvas = {
    width: 480,
    height: 320,
    getContext() { return new Proxy({}, { get: () => () => {} }); }
  };
  const elements = new Map([["canvas", canvas], ["#start", start], ["#restart", restart]]);
  const document = Object.assign(makeTarget(), {
    querySelector: selector => elements.get(selector) ?? {},
    querySelectorAll: () => [down]
  });
  const module = { exports: {} };
  let now = 0;
  let nextFrame;
  runInNewContext(readFileSync(require.resolve("./game.js"), "utf8"), {
    module, document, window,
    performance: { now: () => now },
    requestAnimationFrame: callback => { nextFrame = callback; }
  });
  const moves = [];
  const move = module.exports.Game.prototype.move;
  module.exports.Game.prototype.move = function (direction) {
    move.call(this, direction);
    moves.push(Array.from(this.rover));
  };
  start.emit("click");
  return {
    moves, window, down, start, restart,
    at(time) { now = time; },
    frame(time) { now = time; nextFrame(); },
    key(type, name) {
      window.emit(type, { key: name, code: name, preventDefault() {} });
    }
  };
}

for (const input of ["keyboard", "on-screen"]) {
  test("a quick " + input + " turn survives release during a held direction", () => {
    const controls = setupControls();
    controls.key("keydown", "ArrowRight");
    controls.at(40);
    if (input === "keyboard") controls.key("keydown", "ArrowDown");
    else controls.down.emit("pointerdown", { button: 0, pointerId: 1 });
    controls.at(80);
    if (input === "keyboard") controls.key("keyup", "ArrowDown");
    else {
      controls.down.emit("pointerup", { pointerId: 1 });
      controls.down.emit("click", { detail: 1 });
    }
    controls.frame(139);
    assert.deepEqual(controls.moves, [[1, 0]]);
    controls.frame(140);
    controls.frame(279);
    assert.deepEqual(controls.moves, [[1, 0], [1, 1]]);
    controls.frame(280);
    assert.deepEqual(controls.moves, [[1, 0], [1, 1], [2, 1]]);
  });
}

test("focus loss and restart discard queued turns and held directions", () => {
  const controls = setupControls();
  controls.key("keydown", "ArrowRight");
  controls.at(40);
  controls.key("keydown", "ArrowDown");
  controls.window.emit("blur");
  controls.frame(140);
  assert.deepEqual(controls.moves, [[1, 0]]);

  controls.key("keydown", "ArrowRight");
  controls.at(180);
  controls.down.emit("pointerdown", { button: 0, pointerId: 1 });
  controls.restart.emit("click");
  controls.start.emit("click");
  controls.frame(280);
  assert.deepEqual(controls.moves, [[1, 0], [2, 0]]);
  controls.key("keydown", "ArrowRight");
  assert.deepEqual(controls.moves.at(-1), [1, 0]);
});
