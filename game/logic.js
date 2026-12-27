// Floors and judging rules. No DOM here, so it can be tested with Node.
(function (root) {
  const SETTLE = 1.0; // seconds of quiet before a press count is accepted

  // Values that change from run to run, so answers can't be learned by heart.
  function newRun(random = Math.random) {
    const int = (a, b) => a + Math.floor(random() * (b - a + 1));
    // One passenger for level 2 and another for level 3.
    return { lamps: int(2, 5), bags: int(2, 4), working: int(2, 4), bags2: int(2, 4) };
  }

  const exact = n => ({ type: 'count', min: n, max: n });
  const none = () => exact(0);
  const HOLD = 0.5; // a press at least this long counts as "hold"
  const knockAt = i => 0.8 + i * 0.55;
  const knocksEnd = n => knockAt(n - 1) + 0.2;
  const RULE_TIME = 16; // a new house rule takes longer to read than an order

  const FLOORS = [
    r => ({ text: 'PRESS', time: 5, rule: exact(1), hint: 'Sometimes it really is that simple.' }),
    r => ({ text: "DON'T PRESS", time: 4, rule: none(), hint: 'Wait for the ring to empty.' }),
    r => ({ text: 'PRESS 3 TIMES', time: 6, rule: exact(3), hint: 'Three. Not two, not four.' }),
    r => ({ text: 'PRESS ONCE FOR EACH LAMP', lamps: r.lamps, time: 7, rule: exact(r.lamps), hint: 'Count the lamps.' }),
    r => ({ text: 'A PASSENGER GETS IN.\nPRESS ONCE TO GREET THEM.', time: 8, rule: exact(1), hint: 'One greeting is enough.' }),

    r => ({ text: 'A PASSENGER GETS IN.\nNOTE THEIR BAGS.\n\nHOLD UNTIL THE DING', bags: r.bags, time: 10, rule: { type: 'holdUntil', at: 3.5, grace: 1.5 }, cue: 'ding', hint: 'Hold first, let go right after the ding.' }),
    r => ({ text: 'THE DOORS ARE STUCK!\nPRESS 20 TIMES', time: 8, showCount: true, rule: { type: 'count', min: 20, max: Infinity }, hint: 'Faster.' }),
    r => ({ text: 'PRESS ONCE FOR EACH\nLAMP THAT IS LIT', lamps: r.working, deadLamps: 2, time: 7, rule: exact(r.working), hint: 'Dark lamps don\'t count.' }),
    r => ({ text: 'PRESS THE RED BUTTON', decoy: true, time: 5, rule: { type: 'alt' }, hint: 'This time there really is a red one.' }),
    r => ({ text: 'HOLD FOR 3 SECONDS', time: 9, hideRing: true, rule: { type: 'hold', min: 2.4, max: 3.8 }, hint: 'Count "one elevator, two elevator, three elevator".' }),
    r => ({ text: 'PRESS ONCE FOR EACH\nOF THE PASSENGER\'S BAGS', time: 8, rule: exact(r.bags), hint: 'Count the bags you saw at the start of this level.' }),

    r => ({ text: 'NEW RULE, THIS LEVEL:\nSEE AN UMBRELLA?\nPRESS EXACTLY TWICE.\n\nPRESS ONCE TO AGREE.', icons: ['umbrella'], time: RULE_TIME, rule: exact(1), newRule: 'umbrella', hint: 'No umbrella rule yet on this floor: agree once.' }),
    r => ({ text: 'A PASSENGER GETS IN.\nNOTE THEIR BAGS.\n\nDO NOT NOT PRESS', bags: r.bags2, time: 8, rule: exact(1), hint: 'Two "nots" cancel out. Remember the bags.' }),
    r => ({ text: "DON'T PRESS", icons: ['umbrella'], time: 6, rule: exact(2), hint: 'The umbrella rule beats the sign: press twice.' }),
    r => ({ text: 'PRESS 4 TIMES', icons: ['umbrella'], time: 6, rule: exact(2), hint: 'Umbrella means exactly twice.' }),
    r => ({ text: 'WAIT FOR THE RING\nTO TURN RED,\nTHEN PRESS', time: 6, rule: { type: 'window', from: 0.7, to: 1 }, hint: 'Wait until the ring is red, then tap once.' }),
    r => ({ text: 'PRESS ONCE FOR EACH LAMP', icons: ['umbrella'], lamps: 5, time: 7, rule: exact(2), hint: 'The house rule still applies.' }),
    r => ({ text: 'THOSE BAGS AGAIN.\nPRESS ONE MORE TIME\nTHAN THERE WERE BAGS.', time: 9, rule: exact(r.bags2 + 1), hint: 'The bags you saw at the start of this level, plus one.' }),

    r => ({ text: 'NEW RULE, THIS LEVEL:\nA MOTH ON THE BUTTON\nMEANS HANDS OFF.\nNOTHING BEATS THE MOTH.\n\nPRESS ONCE TO AGREE.', time: RULE_TIME, rule: exact(1), newRule: 'moth', hint: 'Agree once.' }),
    r => ({ text: 'PRESS 5 TIMES', icons: ['moth'], time: 5, rule: none(), hint: 'Nothing beats the moth.' }),
    r => ({ text: 'PRESS TWICE', mirrored: true, time: 6, rule: exact(2), hint: 'The sign was back to front: press twice.' }),
    r => ({ text: 'PRESS ONCE', icons: ['moth'], time: 5, rule: none(), hint: 'Nothing beats the moth.' }),
    r => ({ text: 'CATCH IT!\nPRESS 5 TIMES', runaway: true, showCount: true, time: 10, rule: exact(5), hint: 'Five catches, no more.' }),
    r => ({ text: 'PRESS 4 TIMES', blackout: 1.4, time: 8, rule: exact(4), hint: 'The lights go out. The order stays: four.' }),
    r => ({ text: "IT'S OPPOSITE DAY.\nDON'T PRESS.", time: 6, rule: exact(1), hint: 'Opposite of "don\'t press" is press.' }),
    r => ({ text: 'HOLD.\nLET GO ON GREEN.', time: 10, rule: { type: 'holdUntil', at: 6, grace: 1.3 }, cue: 'green', fakes: [{ at: 2, text: 'LET GO!' }, { at: 4, text: 'NOW?' }], hint: 'Only the green light counts.' }),

    r => ({ text: 'SOMEONE IS KNOCKING.\nWAIT, THEN KNOCK BACK\nTHE SAME NUMBER.', knocks: r.lamps, time: 11, rule: { ...exact(r.lamps), after: knocksEnd(r.lamps) }, hint: 'Count the knocks. Let them finish.' }),
    r => ({ text: 'SECRET CODE:\nTAP, HOLD, TAP', time: 9, rule: { type: 'pattern', steps: ['tap', 'hold', 'tap'] }, hint: 'A quick tap, a long press, a quick tap.' }),
    r => ({ text: 'PRESS WHEN THE LIGHT\nREACHES THE STAR', time: 12, rule: { type: 'sweep', spots: 7, step: 0.45, target: 4 }, hint: 'Watch one lap, then press on the star.' }),
    r => ({ text: "DON'T PRESS.\nWHATEVER HAPPENS.", time: 15, rule: none(), fakes: [{ at: 3, text: 'FREE PRIZE!\nPRESS NOW' }, { at: 6, text: 'INTERCOM: OK, YOU\nCAN PRESS NOW' }, { at: 9, text: 'PRESS TO FINISH' }, { at: 12, text: 'SERIOUSLY.\nPRESS IT.' }], hint: 'Whatever happens.' }),
  ];

  // Judges one floor. Times are seconds since the floor appeared.
  // Each method returns 'pass', 'fail' or null (still going).
  function judge(floor) {
    const rule = floor.rule;
    let count = 0, lastPress = -Infinity, downAt = null, result = null;
    const done = r => (result = r);

    return {
      get count() { return count; },
      // `alt` is true for the small red button.
      press(t, alt = false) {
        if (result) return result;
        if (t >= floor.time) return this.tick(t);
        if (alt) return done(rule.type === 'alt' ? 'pass' : 'fail');
        if (rule.type === 'alt') return done('fail');
        downAt = t;
        if (rule.type === 'sweep') return done(Math.floor(t / rule.step) % rule.spots === rule.target ? 'pass' : 'fail');
        if (rule.type === 'count') {
          if (rule.after && t < rule.after) return done('fail');
          count++;
          lastPress = t;
          if (count > rule.max) return done('fail');
          if (rule.max === Infinity && count >= rule.min) return done('pass');
        } else if (rule.type === 'window') {
          const f = t / floor.time;
          return done(f >= rule.from && f <= rule.to ? 'pass' : 'fail');
        }
        return null;
      },
      release(t) {
        if (result || downAt === null) return result;
        const held = t - downAt;
        downAt = null;
        if (rule.type === 'pattern') {
          if (rule.steps[count] !== (held >= HOLD ? 'hold' : 'tap')) return done('fail');
          return ++count === rule.steps.length ? done('pass') : null;
        }
        if (rule.type === 'hold') return done(held >= rule.min && held <= rule.max ? 'pass' : 'fail');
        if (rule.type === 'holdUntil') return done(t >= rule.at && t <= rule.at + rule.grace ? 'pass' : 'fail');
        return null;
      },
      tick(t) {
        if (result) return result;
        if (rule.type === 'hold') {
          if (downAt !== null && t - downAt > rule.max) return done('fail');
          if (downAt === null && t >= floor.time) return done('fail');
          if (t >= floor.time + rule.max) return done('fail');
        } else if (rule.type === 'holdUntil') {
          if (downAt === null && t >= rule.at) return done('fail');
          if (t > rule.at + rule.grace) return done('fail');
        } else if (rule.type === 'count') {
          const enough = count >= rule.min && count <= rule.max;
          if (count > 0 && enough && t - lastPress >= SETTLE) return done('pass');
          if (t >= floor.time) return done(enough ? 'pass' : 'fail');
        } else if (t >= floor.time) {
          return done('fail');
        }
        return null;
      },
    };
  }

  // Endless mode: a random order that gets faster. The two house rules always apply.
  function overtime(n, random = Math.random) {
    const int = (a, b) => a + Math.floor(random() * (b - a + 1));
    const k = int(2, 5);
    const makers = [
      () => ({ text: 'PRESS', time: 3.5, rule: exact(1) }),
      () => ({ text: "DON'T PRESS", time: 3, rule: none() }),
      () => ({ text: `PRESS ${k} TIMES`, time: 5.5, rule: exact(k) }),
      () => ({ text: 'ONCE FOR EACH LAMP', lamps: k, time: 6, rule: exact(k) }),
      () => ({ text: `PRESS ${k + 2} - 2 TIMES`, time: 6.5, rule: exact(k) }),
      () => ({ text: 'DO NOT NOT PRESS', time: 4, rule: exact(1) }),
      () => ({ text: `PRESS ${k} TIMES`, mirrored: true, time: 6.5, rule: exact(k) }),
      () => ({ text: 'PRESS THE RED BUTTON', decoy: true, time: 4, rule: { type: 'alt' } }),
      () => ({ text: `CATCH IT ${k} TIMES`, runaway: true, showCount: true, time: 8, rule: exact(k) }),
      () => ({ text: `PRESS ${k} TIMES`, blackout: 1.2, time: 6, rule: exact(k) }),
      () => ({ text: `PRESS ${k} TIMES`, icons: ['umbrella'], time: 5, rule: exact(2) }),
      () => ({ text: `PRESS ${k} TIMES`, icons: ['moth'], time: 3.5, rule: none() }),
    ];
    const floor = makers[int(0, makers.length - 1)]();
    // Never faster than a person can read and tap.
    const needed = (floor.rule.min || 1) * 0.35 + 2;
    floor.time = Math.max(needed, floor.time * Math.max(0.6, 1 - n * 0.015));
    floor.hint = explain(floor);
    return floor;
  }

  // ---- 1000 levels, each longer than the ones before ----
  // The first 30 floors are hand-made. Later floors are built from the floor number,
  // so a given floor is the same puzzle for every player and can be learned.
  const TOTAL_LEVELS = 1000;
  const CHECKPOINT = 10; // long levels save your place every 10 floors

  // Level 1 has 5 floors, then one more each level up to 14, then one more every 50 levels.
  const floorsIn = index => (index < 10 ? 5 + index : 14 + Math.floor((index - 9) / 50));
  const starts = [0];
  for (let i = 0; i < TOTAL_LEVELS; i++) starts.push(starts[i] + floorsIn(i));
  const firstFloor = index => starts[index];
  const levelOf = floor => {
    let i = 0;
    while (i < TOTAL_LEVELS - 1 && starts[i + 1] <= floor) i++;
    return i;
  };

  // 0 up to level 100, then climbs to 1 at level 1000. Drives every limit below.
  const EASY_LEVELS = 100;
  const difficulty = n => Math.min(1, Math.max(0, (n - EASY_LEVELS) / (TOTAL_LEVELS - EASY_LEVELS)));

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const times = n => (n === 0 ? "don't press" : n === 1 ? 'press once' : n === 2 ? 'press twice' : `press ${n} times`);

  // Says what the right answer was, for the fall screen.
  function explain(floor) {
    const r = floor.rule, icons = floor.icons || [], text = floor.text;
    if (r.type === 'alt') return 'Press the small red button, not the big one.';
    if (r.type === 'pattern') return `The code was: ${r.steps.join(', ')}. Hold means about one second.`;
    if (r.type === 'sweep') return 'Press at the moment the light is on the star.';
    if (r.type === 'hold') return `Hold, and let go after about ${Math.round((r.min + r.max) / 2)} seconds.`;
    if (r.type === 'window') return 'Wait until the ring is nearly empty, then press once.';
    const answer = times(r.min);
    if (icons.includes('moth')) return "The moth beats everything: don't press.";
    if (icons.includes('umbrella')) return 'Umbrella rule: press exactly twice.';
    if (floor.knocks) return `There were ${r.min} knocks: wait for them to finish, then ${answer}.`;
    if (floor.lamps) return `${r.min} lamps were lit: ${answer}.`;
    if (text.includes('NOT NOT NOT')) return "Three nots still mean no: don't press.";
    if (text.includes('NOT NOT')) return 'Two nots cancel out: press once.';
    if (text.includes('LAST\nFLOOR')) return `The last floor's number decides it: ${answer}.`;
    const sum = text.match(/(\d+) \+ (\d+) - (\d+)/);
    if (sum) return `${sum[1]} + ${sum[2]} - ${sum[3]} = ${r.min}: ${answer}.`;
    return `The answer was: ${answer}.`;
  }

  // ---- house rules last for one level only, so each level announces its own ----
  const ANNOUNCE = { umbrella: FLOORS[11], moth: FLOORS[18] };
  const announce = name => ({ ...ANNOUNCE[name](), hint: 'A new house rule: press once to agree.' });

  // The rules a generated level uses. Floors 1 to 30 teach their own.
  function rulesFor(index) {
    if (firstFloor(index + 1) <= FLOORS.length) return [];
    if (index >= EASY_LEVELS && index % 4 === 3) return ['umbrella', 'moth'];
    return [['umbrella'], ['moth'], []][index % 3];
  }

  // One generated floor. `previous` is the press count of the floor before it, if any.
  // `rules` are the house rules announced so far; `use` forces a floor about one of them.
  function order(d, random, previous, rules = ['umbrella', 'moth'], use = null) {
    const int = (a, b) => a + Math.floor(random() * (b - a + 1));
    const chance = p => random() < p;
    const mix = (easy, hard) => easy + (hard - easy) * d;
    const read = mix(2.4, 1.5);              // seconds allowed for reading
    const spare = mix(2.2, 0.35);            // breathing room, shrinking every level
    const perTap = mix(0.42, 0.24);          // never faster than a thumb can manage
    const k = int(2, Math.round(mix(5, 12)));
    const counted = (text, n, extra = {}) => ({ text, rule: exact(n), time: read + n * perTap + spare + SETTLE * (1 - d) * 0.5, ...extra });
    const still = (text, extra = {}) => ({ text, rule: none(), time: mix(3.4, 2), ...extra });

    const kinds = [
      () => counted(`PRESS ${k} TIMES`, k),
      () => { const a = int(2, Math.round(mix(5, 9))), b = int(2, 6), c = int(1, Math.min(a, b)); const f = counted(`PRESS ${a} + ${b} - ${c} TIMES`, a + b - c); f.time += mix(1.5, 1); return f; },
      () => { const n = int(3, Math.round(mix(5, 9))); const f = counted('ONCE FOR EACH\nLIT LAMP', n, { lamps: n, deadLamps: int(0, Math.round(mix(1, 4))) }); f.time += n * 0.15; return f; },
      () => still("DON'T PRESS"),
      () => still('DO NOT NOT NOT PRESS'),
      () => counted('DO NOT NOT PRESS', 1),
      () => ({ text: 'PRESS THE RED BUTTON', decoy: true, rule: { type: 'alt' }, time: mix(3.5, 1.9) }),
      () => { const n = int(2, Math.round(mix(4, 8))); const after = knocksEnd(n); return { text: 'WAIT, THEN KNOCK BACK\nTHE SAME NUMBER', knocks: n, rule: { ...exact(n), after }, time: after + n * perTap + spare + 1 }; },
      () => { const steps = Array.from({ length: Math.round(mix(3, 6)) }, () => (chance(0.4) ? 'hold' : 'tap')); return { text: 'REPEAT THE CODE', rule: { type: 'pattern', steps }, time: read + steps.reduce((sum, x) => sum + (x === 'hold' ? 1 : 0.5), 0) + spare }; },
      () => { const step = mix(0.48, 0.24), spots = int(6, 8), target = int(1, spots - 1); return { text: 'PRESS ON THE STAR', rule: { type: 'sweep', spots, step, target }, time: read + 2 * spots * step + spare }; },
      () => { const secs = int(2, 4), slack = mix(0.8, 0.4); return { text: `HOLD FOR ${secs} SECONDS`, hideRing: true, rule: { type: 'hold', min: secs - slack, max: secs + slack }, time: read + secs + 2 + spare }; },
      () => { const from = mix(0.65, 0.82); return { text: 'PRESS AT THE\nVERY END', rule: { type: 'window', from, to: 1 }, time: mix(6, 4) }; },
    ];
    const ruled = {
      umbrella: () => counted(`PRESS ${k + 1} TIMES`, 2, { icons: ['umbrella'] }),
      moth: () => still(`PRESS ${k} TIMES`, { icons: ['moth'] }),
    };
    kinds.push(...rules.map(name => ruled[name]));
    if (rules.length === 2) kinds.push(() => still(`PRESS ${k} TIMES`, { icons: ['umbrella', 'moth'] }));
    if (previous > 0) kinds.push(() => counted('SAME NUMBER AS THE\nLAST FLOOR', previous), () => counted('ONE MORE THAN THE\nLAST FLOOR', previous + 1));

    const floor = use ? ruled[use]() : kinds[int(0, kinds.length - 1)]();
    // Twists stack on top, more often the higher you go.
    if (floor.rule.type === 'count' && !floor.knocks) {
      if (chance(mix(0, 0.45))) { floor.mirrored = true; floor.time += mix(1.2, 0.7); }
      if (floor.rule.min > 0 && !floor.lamps && chance(mix(0, 0.4))) floor.blackout = mix(2.2, 1.3);
      if (floor.rule.min > 0 && chance(mix(0, 0.35))) { floor.runaway = true; floor.showCount = d < 0.5; floor.time += floor.rule.min * mix(0.35, 0.2); }
    }
    floor.hint = explain(floor);
    // Ragebait: show one order, then change it. Early presses lose.
    const plain = floor.rule.type === 'count' && !floor.knocks && !floor.lamps && !floor.blackout && !floor.runaway && !floor.icons;
    if (plain && chance(mix(0, 0.55))) {
      const at = mix(1.8, 1.2);
      floor.fakes = [{ at, text: `WAIT, CHANGE OF PLAN:\n${floor.text}` }];
      floor.text = chance(0.5) ? `PRESS ${floor.rule.min + 2} TIMES` : 'PRESS ONCE';
      floor.rule = { ...floor.rule, after: at };
      floor.time += at;
      floor.hint = `This floor changes its mind, so wait. ${floor.hint}`;
    }
    return floor;
  }

  // ---- boss floors: every 10th floor a passenger fires quick orders first ----
  const BOSSES = [
    { face: '👻', name: 'THE GHOST', line: 'Boo. Keep up.' },
    { face: '🤖', name: 'THE ROBOT', line: 'Beep. Obey faster.' },
    { face: '🐙', name: 'THE OCTOPUS', line: 'Eight arms. No patience.' },
    { face: '🧙', name: 'THE WIZARD', line: 'Press wisely, mortal.' },
  ];

  // `at` counts floors from 0. The floor's own order comes last, after these.
  function boss(at) {
    if ((at + 1) % 10) return null;
    const number = (at + 1) / 10 - 1;
    const index = levelOf(at);
    const d = difficulty(index + 1);
    const random = seeded((at + 1) * 104729);
    const count = index < EASY_LEVELS ? 2 : index < 400 ? 3 : 4;
    const lead = Array.from({ length: count }, () => {
      const k = 2 + Math.floor(random() * 3);
      const kinds = [
        () => ({ text: `PRESS ${k} TIMES`, rule: exact(k), time: 4.5 - d }),
        () => ({ text: 'PRESS', rule: exact(1), time: 3.2 - d * 0.8 }),
        () => ({ text: "DON'T PRESS", rule: none(), time: 2.8 - d }),
        () => ({ text: 'DO NOT NOT PRESS', rule: exact(1), time: 3.8 - d }),
      ];
      // The first boss comes before double negatives are taught.
      const order = kinds[Math.floor(random() * (at < 20 ? kinds.length - 1 : kinds.length))]();
      order.hint = explain(order);
      return order;
    });
    return { ...BOSSES[number % BOSSES.length], lead };
  }

  // ---- a gentle start: extra time and room for error ----
  // Double at level 1, still 1.5 at level 100, gone by level 300.
  const easeFor = index => (index < EASY_LEVELS
    ? 2 - 0.5 * index / (EASY_LEVELS - 1)
    : Math.max(1, 1.5 - 0.5 * (index - EASY_LEVELS + 1) / 200));

  function soften(floor, ease) {
    if (ease === 1) return floor;
    const r = floor.rule, extra = ease - 1;
    // "Don't press" floors stay short: more time there is only more waiting.
    if (r.type === 'count' && r.max === 0) return floor;
    if (r.type === 'window') return { ...floor, rule: { ...r, from: r.from - 0.25 * extra } };
    if (r.type === 'hold') return { ...floor, rule: { ...r, min: Math.max(0.8, r.min - 0.8 * extra), max: r.max + extra } };
    if (r.type === 'holdUntil') return { ...floor, time: floor.time * ease, rule: { ...r, grace: r.grace * (1 + 1.5 * extra) } };
    const softened = { ...floor, time: floor.time * ease };
    if (r.type === 'sweep') softened.rule = { ...r, step: r.step * (1 + extra / 2) };
    if (floor.blackout) softened.blackout = floor.blackout * ease;
    return softened;
  }

  // All the floors of a level. `index` starts at 0.
  function level(index, run) {
    const floors = [];
    let previous = 0;
    const toAnnounce = [...rulesFor(index)];
    const rules = [];
    let used = 0; // floors since the last announcement
    for (let i = 0; i < floorsIn(index); i++) {
      const at = firstFloor(index) + i;
      // A retry can start at a checkpoint, so it can't ask about the floor before it.
      if (i % CHECKPOINT === 0) previous = 0;
      // Later floors of a level are a little harder than its first.
      let floor;
      if (at < FLOORS.length) floor = FLOORS[at](run);
      else if (toAnnounce.length) {
        rules.push(toAnnounce.shift());
        floor = announce(rules[rules.length - 1]);
        used = 0;
      } else {
        used++;
        // Every fourth floor puts an announced rule to work, so it isn't forgotten.
        const use = rules.length && used % 4 === 2 ? rules[Math.floor(used / 4) % rules.length] : null;
        floor = order(difficulty(index + 1 + i / floorsIn(index)), seeded((at + 1) * 7919), previous, rules, use);
      }
      const gentle = soften(floor, easeFor(index));
      const passenger = boss(at);
      if (passenger) gentle.boss = { ...passenger, lead: passenger.lead.map(o => soften(o, easeFor(index))) };
      previous = floor.rule.type === 'count' && !floor.newRule ? floor.rule.min : 0;
      floors.push(gentle);
    }
    return floors;
  }

  // ---- Daily Shift: the same ten floors for everyone on a given date ----
  const DAILY_FLOORS = 10;
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  function daily(key) {
    const seed = Number(key.replace(/-/g, ''));
    const floors = [];
    let previous = 0;
    for (let i = 0; i < DAILY_FLOORS; i++) {
      const floor = order(0.1 + i * 0.02, seeded(seed * 31 + i), previous);
      previous = floor.rule.type === 'count' ? floor.rule.min : 0;
      floors.push(floor);
    }
    return floors;
  }

  // The streak grows only if the last finished daily was yesterday.
  function nextStreak(streak, lastDone, today) {
    if (lastDone === today) return streak;
    const [y, m, d] = today.split('-').map(Number);
    return lastDone === dateKey(new Date(y, m - 1, d - 1)) ? streak + 1 : 1;
  }

  const stars = falls => (falls === 0 ? 3 : falls <= 2 ? 2 : 1);

  const api = { FLOORS, judge, newRun, overtime, knockAt, SETTLE, TOTAL_LEVELS, CHECKPOINT, floorsIn, firstFloor, levelOf, level, difficulty, stars, daily, dateKey, nextStreak, boss, easeFor };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Lift = api;
})(this);
