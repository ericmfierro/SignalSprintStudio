#!/usr/bin/env node
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Game, DURATION } = require("./game.js");

function walk(game, ...legs) {
  for (const [direction, count] of legs) {
    for (let step = 0; step < count; step++) game.move(direction);
  }
}

function collectFirst(game) {
  walk(game, ["up", 3], ["right", 1]);
}

test("five distinct beacons win and freeze the round", () => {
  const game = new Game();
  game.start();
  collectFirst(game);
  walk(game, ["right", 9], ["down", 2], ["left", 5],
    ["down", 3], ["left", 3], ["right", 8]);
  assert.equal(game.score, 5);
  assert.equal(game.state, "won");
  assert.deepEqual(game.beacons, []);
  game.advance(DURATION);
  game.move("up");
  assert.equal(game.state, "won");
  assert.deepEqual(game.rover, [10, 6]);
});

test("the clock waits for Start and expires at 30 seconds", () => {
  const game = new Game();
  game.advance(DURATION);
  game.move("right");
  assert.equal(game.elapsed, 0);
  assert.deepEqual(game.rover, [0, 4]);
  game.start();
  game.advance(DURATION - 1);
  assert.equal(game.state, "playing");
  game.advance(DURATION + 100);
  game.move("right");
  assert.equal(game.state, "lost");
  assert.equal(game.elapsed, DURATION);
  assert.deepEqual(game.rover, [0, 4]);
});

test("a collision costs one beacon and cooldown protects against repeated contact", () => {
  const game = new Game();
  game.start();
  collectFirst(game);
  walk(game, ["right", 9], ["left", 7], ["down", 1]);
  assert.equal(game.score, 1);
  assert.deepEqual(game.beacons[0], [10, 1]);
  assert.equal(game.hits, 1);
  walk(game, ["up", 1], ["down", 1]);
  assert.equal(game.score, 1);
  assert.equal(game.hits, 1);
  game.advance(4_500);
  assert.equal(game.score, 0);
  assert.equal(game.hits, 2);
  walk(game, ["up", 1], ["left", 2]);
  assert.equal(game.score, 1);
});

test("a collision at zero cannot make the score negative", () => {
  const game = new Game();
  game.start();
  walk(game, ["right", 3], ["up", 2]);
  assert.equal(game.hits, 1);
  assert.equal(game.score, 0);
  assert.equal(game.beacons.length, 5);
});

test("restart clears the score, clock, rover, patrols, and cooldown", () => {
  const game = new Game();
  game.start();
  collectFirst(game);
  game.advance(450);
  walk(game, ["right", 3], ["down", 1]);
  assert.equal(game.hits, 1);
  assert.ok(game.protectedUntil > game.elapsed);
  game.reset();
  assert.deepEqual(game, new Game());
  assert.equal(game.beacons.length, 5);
  assert.deepEqual(game.hazards, [[3, 2], [8, 4]]);
  game.start();
  collectFirst(game);
  assert.equal(game.state, "playing");
  assert.equal(game.score, 1);
});
