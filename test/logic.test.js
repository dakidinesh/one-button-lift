// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const { FLOORS, judge, newRun, overtime, TOTAL_LEVELS, floorsIn, firstFloor, levelOf, level, difficulty, stars, daily, dateKey, nextStreak, easeFor } = require('../game/logic.js');

// Plays a floor at 60 fps with a list of [downTime, upTime] touches.
function play(floor, touches) {
  const j = judge(floor);
  const events = touches.flatMap(([d, u, alt]) => [[d, 'press', alt], [u, 'release']]);
  for (let frame = 0; frame < 60 * 30; frame++) {
    const t = frame / 60;
    while (events.length && events[0][0] <= t) {
      const [at, kind, alt] = events.shift();
      const r = j[kind](at, alt);
      if (r) return r;
    }
    const r = j.tick(t);
    if (r) return r;
  }
  return null;
}
const taps = n => Array.from({ length: n }, (_, i) => [0.5 + i * 0.2, 0.55 + i * 0.2]);

function solve(floor) {
  const r = floor.rule;
  if (r.type === 'alt') return [[0.5, 0.6, true]];
  if (r.type === 'sweep') { const t = r.step * (r.spots + r.target) + 0.1; return [[t, t + 0.05]]; }
  if (r.type === 'pattern') return [[1, 1.1], [1.5, 2.4], [2.8, 2.9]];
  if (r.type === 'count') return taps(r.min).map(([d, u]) => [d + (r.after || 0), u + (r.after || 0)]);
  if (r.type === 'window') { const t = floor.time * (r.from + 0.1); return [[t, t + 0.05]]; }
  if (r.type === 'hold') return [[1, 1 + (r.min + r.max) / 2]];
  if (r.type === 'holdUntil') return [[0.5, r.at + 0.4]];
}
function blunder(floor) {
  const r = floor.rule;
  if (r.type === 'count') return r.max === Infinity ? taps(r.min - 1) : taps(r.max + 1);
  if (r.type === 'pattern') return [[1, 1.1], [1.5, 1.6]];
  if (r.type === 'sweep') return [[r.step / 2, r.step / 2 + 0.05]];
  return [[0.5, 0.6]];
}

test('there are 30 floors', () => assert.strictEqual(FLOORS.length, 30));

for (const seed of [0, 0.5, 0.999]) {
  const run = newRun(() => seed);
  FLOORS.forEach((make, i) => {
    test(`floor ${i + 1} (random=${seed}): right answer passes, wrong answer fails`, () => {
      const floor = make(run);
      assert.strictEqual(play(floor, solve(floor)), 'pass');
      assert.strictEqual(play(floor, blunder(floor)), 'fail');
    });
  });
}

test('overtime floors are always winnable and losable, even late on', () => {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 500; n++) {
    const floor = overtime(n, random);
    assert.strictEqual(play(floor, solve(floor)), 'pass', floor.text);
    assert.strictEqual(play(floor, blunder(floor)), 'fail', floor.text);
  }
});

test('knocking back too early fails', () => {
  const floor = FLOORS.map(make => make(newRun(() => 0))).find(f => f.knocks);
  assert.strictEqual(play(floor, [[0.3, 0.35]]), 'fail');
});

// A realistic player: 1.2 s to read, then five taps a second.
function human(floor) {
  const r = floor.rule, read = 1.2;
  if (r.type === 'count') { const start = Math.max(read, r.after || 0) + 0.1; return Array.from({ length: r.min }, (_, i) => [start + i * 0.2, start + i * 0.2 + 0.08]); }
  if (r.type === 'alt') return [[read, read + 0.1, true]];
  if (r.type === 'sweep') { let t = r.step * r.target; while (t < read) t += r.step * r.spots; t += r.step / 2; return [[t, t + 0.05]]; }
  if (r.type === 'pattern') { let t = read; return r.steps.map(x => { const d = t, u = t + (x === 'hold' ? 0.65 : 0.1); t = u + 0.2; return [d, u]; }); }
  if (r.type === 'hold') return [[read, read + (r.min + r.max) / 2]];
  if (r.type === 'window') { const t = floor.time * (r.from + 1) / 2; return [[t, t + 0.05]]; }
  return solve(floor);
}

test('every floor of all 1000 levels is beatable at human speed and losable', () => {
  const run = newRun(() => 0.999);
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    const floors = level(i, run);
    assert.strictEqual(floors.length, floorsIn(i));
    floors.forEach((floor, n) => {
      const label = `level ${i + 1} floor ${n + 1}: ${floor.text}`;
      assert.strictEqual(play(floor, human(floor)), 'pass', label);
      assert.strictEqual(play(floor, blunder(floor)), 'fail', label);
    });
  }
});

test('each level is at least as long as the one before, starting at five floors', () => {
  assert.strictEqual(floorsIn(0), 5);
  for (let i = 1; i < TOTAL_LEVELS; i++) assert.ok(floorsIn(i) >= floorsIn(i - 1));
  assert.deepStrictEqual([0, 1, 9, 999].map(floorsIn), [5, 6, 14, 33]);
  assert.deepStrictEqual([0, 4, 5, 10, 11].map(levelOf), [0, 0, 1, 1, 2]);
});

test('levels get harder, and are the same every time', () => {
  for (let n = 2; n <= TOTAL_LEVELS; n++) assert.ok(difficulty(n) >= difficulty(n - 1));
  const quickest = from => Math.min(...Array.from({ length: 50 }, (_, i) => level(from + i, newRun())).flat().filter(f => f.text === "DON'T PRESS").map(f => f.time));
  assert.ok(quickest(900) < quickest(10));
  assert.deepStrictEqual(level(499, newRun()), level(499, newRun()));
});

test('fewer falls earn more stars', () => assert.deepStrictEqual([0, 1, 2, 3, 20].map(stars), [3, 2, 2, 1, 1]));

test('no floor asks about one from before a checkpoint', () => {
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    level(i, newRun()).forEach((floor, n) => {
      if (n % 10 === 0) assert.doesNotMatch(floor.text + (floor.fakes || []).map(f => f.text).join(), /LAST\nFLOOR/, `level ${i + 1} floor ${n + 1}`);
    });
  }
});

test('no floor shows a fake win screen', () => {
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    for (const floor of level(i, newRun())) assert.doesNotMatch(floor.text, /LEVEL COMPLETE/);
  }
});

test('a year of daily shifts: same for everyone, beatable and losable', () => {
  for (let day = 0; day < 366; day++) {
    const key = dateKey(new Date(2027, 0, 1 + day));
    const floors = daily(key);
    assert.strictEqual(floors.length, 10);
    assert.deepStrictEqual(floors, daily(key));
    for (const floor of floors) {
      assert.strictEqual(play(floor, human(floor)), 'pass', `${key}: ${floor.text}`);
      assert.strictEqual(play(floor, blunder(floor)), 'fail', `${key}: ${floor.text}`);
    }
  }
});

test('the streak grows day by day and resets after a gap', () => {
  assert.strictEqual(nextStreak(0, '', '2027-01-01'), 1);
  assert.strictEqual(nextStreak(4, '2026-12-31', '2027-01-01'), 5);
  assert.strictEqual(nextStreak(5, '2027-01-01', '2027-01-01'), 5);
  assert.strictEqual(nextStreak(5, '2027-01-01', '2027-01-03'), 1);
});

test('every generated floor explains its answer', () => {
  for (let i = 6; i < TOTAL_LEVELS; i++) {
    for (const floor of level(i, newRun())) {
      assert.ok(floor.hint && !/undefined|NaN|Infinity|Read it again/.test(floor.hint), floor.text);
      if (floor.text.startsWith('DO NOT NOT PRESS')) assert.match(floor.hint, /Two nots/);
    }
  }
});

test('every tenth floor is a boss whose orders can be beaten and lost', () => {
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    level(i, newRun()).forEach((floor, n) => {
      const number = firstFloor(i) + n + 1;
      assert.strictEqual(Boolean(floor.boss), number % 10 === 0, `floor ${number}`);
      for (const order of floor.boss ? floor.boss.lead : []) {
        assert.strictEqual(play(order, human(order)), 'pass', `floor ${number}: ${order.text}`);
        assert.strictEqual(play(order, blunder(order)), 'fail', `floor ${number}: ${order.text}`);
      }
    });
  }
});

test('the first 100 levels are very easy, then it gets harder', () => {
  for (let i = 1; i < TOTAL_LEVELS; i++) assert.ok(easeFor(i) <= easeFor(i - 1));
  assert.ok(easeFor(99) >= 1.5);
  assert.strictEqual(easeFor(299), 1);
  assert.strictEqual(difficulty(100), 0);
  assert.ok(difficulty(101) > 0);
  assert.ok(level(0, newRun())[0].time >= 10);
  for (let i = 0; i < 100; i++) {
    for (const f of level(i, newRun()).slice(firstFloor(i) < 30 ? 30 - firstFloor(i) : 0)) assert.ok(!f.mirrored && !f.blackout && !f.runaway && !f.fakes, `level ${i + 1}: ${f.text}`);
  }
});

test('a question about bags is about a passenger met in the same level', () => {
  const run = newRun(() => 0);
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    let met = false;
    level(i, run).forEach((floor, n) => {
      if (floor.bags) met = true;
      else if (/BAGS/.test(floor.text)) assert.ok(met, `level ${i + 1} floor ${n + 1}`);
    });
  }
});

test('a house rule is announced in every level that uses it, with time to read', () => {
  for (let i = 0; i < TOTAL_LEVELS; i++) {
    const known = new Set();
    level(i, newRun()).forEach((floor, n) => {
      if (floor.newRule) { known.add(floor.newRule); assert.ok(floor.time >= 16); return; }
      for (const icon of floor.icons || []) assert.ok(known.has(icon), `level ${i + 1} floor ${n + 1}: ${icon}`);
    });
  }
});

test('a trick is taught before it is used, a few at a time', () => {
  const floors = Array.from({ length: 5 }, (_, i) => level(i, newRun())).flat();
  const first = predicate => floors.findIndex(predicate);
  for (const rule of ['umbrella', 'moth']) {
    // The floor that teaches a rule may show its icon, so "same floor" is fine.
    assert.ok(first(f => f.newRule === rule) <= first(f => (f.icons || []).includes(rule)), rule);
  }
  // Nothing tricky in level 1, and no double negative before level 3.
  assert.ok(floors.slice(0, 5).every(f => ['count'].includes(f.rule.type) && !f.icons));
  assert.ok(first(f => /NOT NOT/.test(f.text)) >= firstFloor(2));
  assert.ok(floors[9].boss.lead.every(f => !/NOT NOT/.test(f.text)));
});
