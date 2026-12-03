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
