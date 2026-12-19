const { test } = require("node:test");
const assert = require("node:assert/strict");
const { retrieve, initialState, decide, resetCase, pilotMetrics } = require("./app.js");

test("Sales cannot retrieve the contract text or assert the customer-specific commitment", () => {
  const result = retrieve("coverage", "sales");
  assert.equal(result.kind, "review");
  assert.equal(result.restrictedCount, 1);
  assert.deepEqual(result.citations.map((doc) => doc.id), ["KB-01"]);
  assert.doesNotMatch(JSON.stringify(result.citations), /critical incidents|31 December/);
  assert.equal(retrieve("coverage", "success").citations[0].id, "AG-01");
});

test("a superseded message cannot provide the return-window answer", () => {
  const result = retrieve("returns", "sales");
  assert.match(result.text, /14-day/);
  assert.deepEqual(result.citations.map((doc) => doc.id), ["KB-02"]);
  assert.deepEqual(result.excluded.map((doc) => doc.id), ["SL-01"]);
});

test("an unconfirmed region produces a review request with evidence", () => {
  const result = retrieve("hosting", "sales");
  assert.equal(result.kind, "review");
  assert.deepEqual(result.citations.map((doc) => doc.id), ["KB-03"]);
  const state = initialState();
  state.cases.hosting.trials.sales.result = true;
  decide(state, "hosting", "sales");
  assert.equal(state.cases.hosting.trials.sales.decision, "review");
  assert.deepEqual(state.events[0].sources, ["KB-03"]);
  assert.deepEqual(pilotMetrics(state), { approved: 0, review: 1, remaining: 2 });
});

test("approvals are idempotent and a reset clears only the selected example", () => {
  const state = initialState();
  state.connected = true;
  state.cases.coverage.trials.success.result = true;
  state.cases.returns.trials.sales.result = true;
  decide(state, "coverage", "success");
  decide(state, "coverage", "success");
  decide(state, "returns", "sales");
  assert.equal(state.events.length, 2);
  assert.deepEqual(pilotMetrics(state), { approved: 2, review: 0, remaining: 1 });
  resetCase(state, "coverage");
  assert.equal(state.connected, true);
  assert.equal(state.events.length, 1);
  assert.equal(state.events[0].topic, "returns");
  assert.deepEqual(pilotMetrics(state), { approved: 1, review: 0, remaining: 2 });
});
