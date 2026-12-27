// Screen, input, sound and saving. The rules live in logic.js.
(function () {
  const { judge, newRun, overtime, knockAt, TOTAL_LEVELS, CHECKPOINT, floorsIn, firstFloor, levelOf, level, stars, daily, dateKey, nextStreak } = window.Lift;
  const PAGE = 20;
  const $ = id => document.getElementById(id);
  const lift = $('lift'), button = $('button'), overlay = $('overlay');
  const SAVE = 'one-button-lift-levels';
  // A different lift for each level; the ten designs then repeat.
  const LIFTS = [['brass', 'Brass Classic'], ['freight', 'Freight Lift'], ['sky', 'Glass Tower'], ['manor', 'Haunted Manor'], ['neon', 'Neon Arcade'], ['jungle', 'Jungle Temple'], ['ice', 'Frozen Shaft'], ['sub', 'Deep Sea'], ['candy', 'Candy Shop'], ['space', 'Space Elevator']];
  const liftFor = n => LIFTS[n % LIFTS.length];
  const HOUSE_RULES = {
    umbrella: '☂ Umbrella: press exactly twice.',
    moth: 'Moth: hands off. Beats everything.',
  };
  const ICONS = {
    umbrella: '<svg viewBox="0 0 100 100"><path fill="#7ec8ff" d="M50 10C25 10 8 30 6 52c7-7 15-7 22 0 7-7 15-7 22 0 7-7 15-7 22 0 7-7 15-7 22 0C92 30 75 10 50 10z"/><path fill="none" stroke="#f6e7c8" stroke-width="6" stroke-linecap="round" d="M50 50v30c0 10-14 10-14 0"/></svg>',
    moth: '<svg viewBox="0 0 100 100"><path fill="#cdbfae" d="M47 40C25 8 2 16 8 38c3 12 18 16 34 14-20 4-28 20-16 28s22-8 24-22c2 14 12 30 24 22s4-24-16-28c16 2 31-2 34-14 6-22-17-30-39 2z"/><ellipse cx="50" cy="54" rx="5" ry="22" fill="#6b5a48"/><path fill="none" stroke="#cdbfae" stroke-width="3" d="M48 34 38 18M52 34l10-16"/></svg>',
    stop: '<svg viewBox="0 0 100 100"><path fill="#d8402f" d="M30 6h40l24 24v40L70 94H30L6 70V30z"/><text x="50" y="61" text-anchor="middle" font-size="28" font-weight="bold" font-family="Bungee, Arial" fill="#fff">STOP</text></svg>',
    bag: '<svg viewBox="0 0 100 100"><path fill="none" stroke="#d9a066" stroke-width="8" d="M35 34v-8c0-18 30-18 30 0v8"/><rect x="14" y="32" width="72" height="58" rx="10" fill="#b5713a"/></svg>',
  };

  // The night manager's intercom: story only, never part of the answer.
  const STORY = [
    'Evening. You\'re the new one. Good.', 'The button likes you so far.', 'Doing well. The last one did well too.', 'Lamps cost money. Count them anyway.', 'Be nice to the guests. They remember.',
    'Ding means ding.', 'The doors never stick. Something is holding them.', 'Two bulbs died. Or were eaten.', 'We never had a red button. Until tonight.', 'The bulbs are fine. Something is eating the light.',
    'That passenger pressed floor 31. We have 30.', 'House rules. I did not write them.', 'You still there? Good.', 'He left his umbrella last winter. He left in a hurry.', 'Rain indoors. Normal.',
    'Nobody waits like you wait.', 'Nearly there. Keep your manners.', 'The passenger is waiting on the roof.', 'Never touch the moth. Ask the last operator.', 'Hear the wings?',
    'Don\'t read the walls on this floor.', 'It is sitting on the button. Looking at you.', 'It moves when it\'s nervous.', 'Power\'s back. Mostly.', 'Management says today is backwards.',
    'Hold on. No, really.', 'Don\'t open the doors for it.', 'The last operator used this code to leave.', 'Stars are good luck up here.', 'This is the last one. I may lie to you now.',
  ];

  let saved = { level: 0, check: 0, run: newRun(), rules: [], sound: true, falls: 0, best: 0, unlocked: 1, stars: {}, levelFalls: 0, skips: 2, skipped: [], streak: 0, lastDaily: '', daily: { date: '', tries: 0 } };
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem(SAVE)) }; } catch (e) { /* no storage: play without saving */ }
  // A house rule lasts for its own level: these are the ones announced before the floor you resume on.
  const rulesAtCheck = () => level(saved.level, saved.run).slice(0, saved.check).map(f => f.newRule).filter(Boolean);
  saved.rules = rulesAtCheck();
  saved.run = { ...newRun(), ...saved.run }; // older saves have no second passenger
  // Bags of this level's passenger, if they got in before the floor you resume on.
  const bagsNoted = () => { const met = level(saved.level, saved.run).slice(0, saved.check).find(f => f.bags); return met ? met.bags : 0; };
  let mode = 'story';
  let tricked = false;    // pressed before a changing order had changed
  let dailyFloors = [], today = '';
  let phase = 0;          // which order of a boss floor
  let base = null;        // the floor itself, when `floor` is one of a boss's quick orders
  let resume = null;      // floor to return to after a pause
  let ended = false;      // a fall or level-complete screen is on its way
  let showNotes = true;   // only after loading or picking a level
  let floors = [], loaded = -1, page = 0;
  const levelNow = () => (mode === 'story' ? levelOf(index) : 0);
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(saved)); } catch (e) { /* ignore */ } };

  let index = 0, floor = null, referee = null, started = 0, frame = 0, timers = [], fired = null, holding = false;
  const now = () => (performance.now() - started) / 1000;

  // ---- sound and vibration (synthesised, so there are no audio files to license) ----
  let audio = null;
  function tone(freq, length, type = 'sine', volume = 0.2, delay = 0) {
    if (!saved.sound || !audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + delay;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + length);
    o.connect(g).connect(audio.destination);
    o.start(at); o.stop(at + length);
  }
  const click = () => tone(190, 0.07, 'square', 0.12);
  const ding = () => { tone(1320, 0.7); tone(1760, 0.9, 'sine', 0.12, 0.08); };
  const buzz = () => { tone(90, 0.6, 'sawtooth', 0.25); if (navigator.vibrate) navigator.vibrate([80, 40, 160]); };

  // ---- one floor ----
  function clearFloor() {
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    timers = [];
    referee = null;
    $('pad').style.transform = '';
    $('decoy').hidden = true;
    $('scene').classList.remove('dark');
    $('cab').classList.remove('knock');
    $('pad').classList.remove('hurry');
  }
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));

  function draw() {
    $('floor').textContent = index + 1;
    $('text').textContent = floor.text;
    $('text').classList.toggle('mirrored', !!floor.mirrored);
    $('intercom').textContent = mode === 'story' ? STORY[index % STORY.length] : '';
    $('where').textContent = mode === 'story' ? `Level ${levelNow() + 1} · ${index - firstFloor(levelNow()) + 1}/${floorsIn(levelNow())} · ☠ ${saved.falls}` : mode === 'daily' ? `Daily · ${index + 1}/${dailyFloors.length}` : 'Overtime';
    $('decoy').hidden = !floor.decoy;
    $('count').textContent = '';
    const lamps = floor.lamps || (floor.cue ? 1 : 0);
    const dead = floor.deadLamps || 0;
    const spots = Array.from({ length: lamps + dead }, (_, i) => `<i class="${i < lamps ? '' : 'dead'}"></i>`);
    // Mix the dark lamps in among the lit ones.
    if (dead) spots.splice(1, 0, spots.pop());
    $('lamps').innerHTML = spots.join('');
    if (floor.cue === 'green') $('lamps').firstChild.className = 'amber';
    if (floor.cue === 'ding') $('lamps').innerHTML = '';
    if (floor.rule.type === 'sweep') {
      $('lamps').innerHTML = Array.from({ length: floor.rule.spots }, (_, i) => `<i class="dead">${i === floor.rule.target ? '★' : ''}</i>`).join('');
    }
    if (floor.rule.type === 'pattern') $('count').textContent = floor.rule.steps.map(x => (x === 'hold' ? '▬' : '●')).join(' ');
    const icons = [...(floor.icons || []), ...Array(floor.bags || 0).fill('bag')];
    $('icons').innerHTML = icons.map(n => ICONS[n]).join('');
    $('ring').style.strokeDashoffset = 0;
    showBoss();
    $('ring').style.visibility = floor.hideRing ? 'hidden' : 'visible';
    for (const id of ['text', 'lamps', 'icons']) { $(id).classList.remove('changed'); FX.play($(id), 'enter'); }
    FX.play($('floor'), 'roll');
  }

  function enter(i) {
    clearFloor();
    ended = false;
    tricked = false;
    index = i;
    if (mode === 'story') {
      const n = levelOf(i);
      if (n !== loaded) { floors = level(n, saved.run); loaded = n; }
      base = floors[i - firstFloor(n)];
    } else base = mode === 'daily' ? dailyFloors[i] : overtime(i);
    phase = 0;
    dress();
    pick();
    lift.classList.remove('failed');
    lift.classList.add('closed');
    later(450, () => {
      draw();
      lift.classList.remove('closed');
      if (mode === 'story' && saved.skipped.includes(i)) return passBy();
      if (base.boss) return introduce();
      begin();
    });
  }

  function dress() {
    const look = mode === 'story' ? levelNow() : mode === 'daily' ? Number(today.slice(-2)) : 4;
    lift.dataset.theme = liftFor(look)[0];
  }

  // The order being judged: a boss's quick orders first, then the floor's own.
  function pick() {
    floor = base.boss && phase < base.boss.lead.length ? base.boss.lead[phase] : base;
    window.currentFloor = floor;
  }

  function showBoss() {
    const passenger = base.boss;
    $('boss').hidden = !passenger;
    if (!passenger) return;
    const total = passenger.lead.length + 1;
    $('boss').innerHTML = `<span>${passenger.face}</span><i>${'●'.repeat(total - phase)}${'○'.repeat(phase)}</i>`;
    $('intercom').textContent = `${passenger.name}: ${passenger.line}`;
  }

  function introduce() {
    $('text').textContent = `BOSS!\n${base.boss.name}`;
    $('lamps').innerHTML = $('icons').innerHTML = $('count').textContent = '';
    $('decoy').hidden = true;
    tone(110, 0.5, 'sawtooth', 0.3);
    tone(82, 0.7, 'sawtooth', 0.3, 0.4);
    FX.burst($('boss'), ['#ff5a48', '#ffb347'], 40);
    later(1400, () => { draw(); begin(); });
  }

  function nextOrder() {
    phase++;
    pick();
    showBoss();
    FX.play($('boss'), 'hurt');
    $('text').textContent = 'NEXT!';
    later(450, () => { draw(); begin(); });
  }

  // A floor already paid for with a skip.
  function passBy() {
    // Skipping the floor where the passenger gets in mustn't hide their bags.
    $('text').textContent = base.bags ? `SKIPPED ⏭\nTHE PASSENGER\nHAS ${base.bags} BAGS` : 'SKIPPED ⏭';
    later(base.bags ? 2200 : 700, moveOn);
  }

  // Leave the current floor: go up, or finish the level.
  function moveOn() {
    if (base.newRule && !saved.rules.includes(base.newRule)) saved.rules.push(base.newRule);
    const next = index + 1;
    if (next < firstFloor(levelNow() + 1)) return goUp(next);
    levelDone(levelNow());
  }

  // Spend a skip on the floor that just beat you, and carry on above it.
  function useSkip() {
    if (mode !== 'story' || saved.skips < 1) return;
    saved.skips--;
    saved.skipped.push(index);
    save();
    overlay.hidden = true;
    clearPlunge();
    lift.classList.remove('failed', 'sunrise');
    ended = false;
    moveOn();
  }

  function begin() {
    referee = judge(floor);
    started = performance.now();
    fired = new Set();
    // Already holding when a hold floor appears: count it.
    if (holding && ['hold', 'holdUntil', 'pattern'].includes(floor.rule.type)) referee.press(0);
    (floor.knocks ? Array.from({ length: floor.knocks }, (_, i) => i) : []).forEach(i => later(knockAt(i) * 1000, () => {
      tone(130, 0.18, 'triangle', 0.5);
      $('cab').classList.add('knock');
      later(200, () => $('cab').classList.remove('knock'));
    }));
    if (floor.runaway) {
      const hop = () => {
        const x = (Math.random() - 0.5) * 140, y = -Math.random() * 30;
        $('pad').style.transform = `translate(${x}px, ${y}px) scale(.8)`;
        later(750, hop);
      };
      hop();
    }
    if (floor.blackout) later(floor.blackout * 1000, () => { $('scene').classList.add('dark'); tone(60, 0.3, 'sawtooth'); });
    frame = requestAnimationFrame(loop);
  }

  function loop() {
    const t = now();
    $('ring').style.strokeDashoffset = 100 * Math.min(1, t / floor.time);
    for (const fake of floor.fakes || []) {
      if (t >= fake.at && !fired.has(fake)) {
        fired.add(fake);
        $('text').textContent = fake.text;
        $('text').classList.remove('enter');
        FX.play($('text'), 'changed');
        tone(440, 0.1);
      }
    }
    $('pad').classList.toggle('hurry', !floor.hideRing && t > floor.time * 0.72 && t < floor.time);
    if (floor.rule.type === 'sweep') {
      const lit = Math.floor(t / floor.rule.step) % floor.rule.spots;
      $('lamps').childNodes.forEach((lamp, i) => { lamp.className = i === lit ? '' : 'dead'; });
    }
    if (floor.cue && t >= floor.rule.at && !fired.has('cue')) {
      fired.add('cue');
      if (floor.cue === 'ding') { ding(); $('text').textContent = 'DING!'; }
      else { $('lamps').firstChild.className = 'green'; $('text').textContent = ''; tone(880, 0.2); }
    }
    if (!settle(referee.tick(t))) frame = requestAnimationFrame(loop);
  }

  function settle(result) {
    if (!result) return false;
    if (result === 'pass') win(); else lose();
    return true;
  }

  function goUp(next) {
    index = next; // so a pause during the doors resumes on the new floor
    $('scene').classList.remove('dark');
    $('text').classList.remove('mirrored');
    $('text').textContent = 'GOING UP ▲';
    lift.classList.add('won');
    FX.burst($('button'), ['#ffe6a3', '#ffb347', '#5cf08a']);
    later(500, () => { lift.classList.remove('won'); enter(next); });
  }

  function win() {
    clearFloor();
    ding();
    const next = index + 1;
    if (mode === 'overtime') {
      saved.best = Math.max(saved.best, next);
      save();
      return goUp(next);
    }
    if (mode === 'daily') return next < dailyFloors.length ? goUp(next) : dailyDone();
    if (base.boss) {
      if (phase < base.boss.lead.length) return nextOrder();
      FX.burst($('boss'), ['#ffe6a3', '#5cf08a', '#7ec8ff'], 60);
    }
    moveOn();
  }

  // Every floor cleared: show the stars and open the next level.
  function levelDone(n) {
    ended = true;
    showNotes = false;
    const earned = stars(saved.levelFalls);
    const falls = saved.levelFalls;
    // A clean level earns a skip, the first time only, and never if one was used on it.
    const bonus = falls === 0 && saved.skipped.length === 0 && saved.stars[n] !== 3 && saved.skips < 9;
    if (bonus) saved.skips++;
    saved.skipped = [];
    saved.stars[n] = Math.max(saved.stars[n] || 0, earned);
    saved.levelFalls = 0;
    saved.check = 0;
    saved.rules = [];
    saved.unlocked = Math.max(saved.unlocked, Math.min(n + 2, TOTAL_LEVELS));
    saved.level = Math.min(n + 1, TOTAL_LEVELS - 1);
    save();
    const total = Object.values(saved.stars).reduce((a, b) => a + b, 0);
    const jab = falls === 0 ? 'No falls. Suspicious.' : falls < 3 ? `${falls} ${falls === 1 ? 'fall' : 'falls'}. Almost respectable.` : `${falls} falls. We counted.`;
    const progress = `${jab}${bonus ? '\nSkip earned ⏭' : ''}\n\nLevels cleared: ${n + 1} of ${TOTAL_LEVELS} · Stars: ${total}`;
    if (n + 1 === TOTAL_LEVELS) return milestone('THE VERY TOP', progress, 'Replay level 1000', earned);
    milestone(`LEVEL ${n + 1} COMPLETE`, `${progress}\nNext: ${liftFor(n + 1)[1]}, ${floorsIn(n + 1)} floors.`, `Start level ${n + 2}`, earned);
  }

  function dailyDone() {
    ended = true;
    saved.streak = nextStreak(saved.streak, saved.lastDaily, today);
    saved.lastDaily = today;
    save();
    const tries = saved.daily.tries + 1;
    const result = `Cleared on try ${tries}. Streak: ${saved.streak} ${saved.streak === 1 ? 'day' : 'days'}.`;
    milestone('SHIFT DONE', `${result}\n\nNew floors tomorrow.`, 'Play it again', stars(tries - 1), () => {
      $('share').hidden = false;
      $('share').textContent = 'Share result';
      $('share').dataset.text = `One Button Lift · Daily ${today}\n${result}`;
    });
  }

  async function share() {
    const text = $('share').dataset.text;
    try {
      if (navigator.share) return await navigator.share({ text });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      $('share').textContent = 'Copied!';
    } catch (e) {
      $('share').textContent = 'Could not share';
    }
  }

  function milestone(title, message, action, earned, after) {
    lift.classList.add('sunrise');
    later(500, () => {
      menu(title, message, action);
      $('earned').innerHTML = [1, 2, 3].map(i => `<span class="${i <= earned ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('');
      $('earned').hidden = false;
      if (after) after();
      FX.confetti();
      [1, 2, 3].slice(0, earned).forEach(i => tone(880 + i * 220, 0.4, 'sine', 0.15, i * 0.25));
    });
  }

  const TAUNTS = [
    'Wow. You really pressed that.', 'The lift is embarrassed for you.', 'My cat cleared this floor.', 'Read it. READ. IT.',
    'So close. Not really.', 'Gravity says hello.', 'Was that your best thumb?', 'Take a breath. Then fail again.',
  ];

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FALL_MS = calm ? 600 : 2100;

  // A falling pitch, then a heavy thud.
  function fallSound() {
    if (!saved.sound || !audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + 0.35;
    o.type = 'triangle';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.9);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.95);
    tone(55, 0.5, 'square', 0.35, 1.25);
    tone(80, 0.4, 'sawtooth', 0.25, 1.25);
  }

  // The floor counter races down from where you were to the ground.
  function plunge(from) {
    if (calm) return;
    const scene = document.createElement('div');
    scene.id = 'plunge';
    scene.innerHTML = `<div class="shaft"></div><div class="cable upper"></div><div class="cable lower"></div><div class="car"></div><div class="counter">${from}</div><div class="word">CRASH!</div>`;
    lift.appendChild(scene);
    fallSound();
    const began = performance.now(), counter = scene.querySelector('.counter');
    const count = () => {
      if (!scene.isConnected) return;
      const p = Math.min(1, Math.max(0, (performance.now() - began - 350) / 900));
      counter.textContent = p < 1 ? Math.ceil(from * (1 - p * p)) : 'G';
      if (p < 1) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    later(1250, () => {
      scene.classList.add('hit');
      FX.burst(scene.querySelector('.car'), ['#cbb58c', '#ffb347', '#8d642d'], 70);
      if (navigator.vibrate) navigator.vibrate([200, 60, 120]);
    });
  }
  const clearPlunge = () => { const scene = $('plunge'); if (scene) scene.remove(); };

  function lose() {
    clearFloor();
    ended = true;
    showNotes = false;
    buzz();
    lift.classList.add('failed');
    FX.burst($('button'), ['#ff5a48', '#ff9a8a', '#7b1b12'], 40);
    let title = 'OVERTIME OVER', message = '', action = 'Another overtime shift';
    if (mode === 'story') {
      const n = levelNow(), into = index - firstFloor(n);
      saved.falls++;
      saved.levelFalls++;
      saved.check = checkpoint(into);
      save();
      const taunt = floorsIn(n) - into === 1 ? 'ONE floor from the end. ONE.' : TAUNTS[saved.falls % TAUNTS.length];
      title = 'YOU FELL';
      const why = tricked && !floor.knocks ? `TRICK! The order was about to change to:\n"${floor.fakes[0].text.replace(/\n/g, ' ')}"` : floor.hint;
      message = `${taunt}\n\n${why}\n\nFalls: ${saved.falls}`;
      action = saved.check ? `Retry from floor ${saved.check + 1} of level ${n + 1}` : `Retry level ${n + 1}`;
    } else if (mode === 'daily') {
      saved.daily.tries++;
      save();
      title = 'YOU FELL';
      message = `Floor ${index + 1} of ${dailyFloors.length}.\n\n${floor.hint}\n\nTries today: ${saved.daily.tries}`;
      action = 'Try the daily again';
    } else message = `You survived ${index} ${index === 1 ? 'order' : 'orders'}.\nBest: ${saved.best}\n\n${floor.hint}`;
    later(250, () => plunge(index + 1));
    later(FALL_MS, () => {
      clearPlunge();
      menu(title, message, action);
      showRetry(action);
    });
  }

  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 3.5V8h-4.5"/></svg>';

  // Turns the main button into a big round retry button, where the thumb already is.
  function showRetry(action) {
    overlay.classList.add('fallen');
    // Keep the fall screen simple: retry, levels, and a way out of the side modes.
    $('daily').hidden = true;
    $('other').hidden = mode === 'story';
    $('skip').hidden = mode !== 'story';
    $('skip').disabled = saved.skips < 1;
    $('skip').textContent = saved.skips ? `⏭ Skip this floor (${saved.skips} left)` : 'No skips. Clear a level without falling to earn one.';
    const where = mode === 'story' ? action.replace(/^Retry (from )?/, '') : mode === 'daily' ? 'daily shift' : 'new overtime';
    $('start').innerHTML = `<span class="disc">${ARROW}</span><b>RETRY</b><small>${where}</small>`;
  }

  const checkpoint = into => (levelNow() < 3 ? into : Math.floor(into / CHECKPOINT) * CHECKPOINT);

  // The small arrow in the header: give up on this go and start it again.
  function restart() {
    if (!overlay.hidden || ended) return;
    clearFloor();
    if (mode === 'story') {
      const into = index - firstFloor(levelNow());
      saved.check = checkpoint(into);
      // Counts as a fall, so restarting can't be used to keep three stars.
      saved.falls++;
      saved.levelFalls++;
    } else if (mode === 'daily') saved.daily.tries++;
    save();
    startShift();
  }

  // ---- menus ----
  function drawMap() {
    $('map').hidden = $('pager').hidden = mode !== 'story';
    const first = page * PAGE;
    $('map').innerHTML = Array.from({ length: PAGE }, (_, i) => first + i).map(i => {
      const locked = i >= saved.unlocked, got = saved.stars[i] || 0;
      return `<button data-level="${i}" class="${i === saved.level ? 'here' : ''}" ${locked ? 'disabled' : ''}><b>${i + 1}</b><em>${locked ? '🔒' : '★'.repeat(got) + '☆'.repeat(3 - got)}</em></button>`;
    }).join('');
    $('range').textContent = `Levels ${first + 1}–${first + PAGE} of ${TOTAL_LEVELS}`;
    $('prev').disabled = page === 0;
    $('next').disabled = page === TOTAL_LEVELS / PAGE - 1;
  }

  function menu(title, message, action) {
    $('title').textContent = title;
    $('earned').hidden = true;
    $('share').hidden = true;
    $('other').hidden = false;
    $('skip').hidden = true;
    $('daily').hidden = mode !== 'story';
    $('daily').textContent = saved.lastDaily === dateKey(new Date()) ? `Daily Shift ✓ · ${saved.streak}🔥` : 'Daily Shift';
    // Resuming after the passenger got in: repeat what you saw.
    const bags = mode === 'story' && showNotes ? bagsNoted() : 0;
    const note = bags ? `\n\nYour notes: the passenger has ${bags} bags.` : '';
    $('message').textContent = message + note;
    const rules = mode !== 'story' ? Object.keys(HOUSE_RULES) : saved.rules;
    $('rules').innerHTML = rules.length ? '<li><b>House rules</b></li>' + rules.map(r => `<li>${HOUSE_RULES[r]}</li>`).join('') : '';
    $('start').textContent = action;
    page = Math.floor(saved.level / PAGE);
    drawMap();
    $('other').textContent = mode === 'story' ? `Overtime (endless)${saved.best ? ` · best ${saved.best}` : ''}` : 'Back to the levels';
    overlay.classList.remove('picking', 'fallen');
    $('levels').hidden = mode !== 'story';
    $('levels').textContent = 'Levels';
    // Ignore taps for a moment so a player mid-mash doesn't skip the screen.
    overlay.classList.add('locked');
    setTimeout(() => overlay.classList.remove('locked'), 700);
    overlay.hidden = false;
  }

  function startShift() {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { audio = null; }
    overlay.hidden = true;
    clearPlunge();
    lift.classList.remove('sunrise', 'failed');
    if (resume !== null) { const at = resume; resume = null; return enter(at); }
    if (mode !== 'story') return enter(0);
    // Start at the level's first floor, or its last checkpoint.
    const from = firstFloor(saved.level) + saved.check;
    if (from === 0) saved.run = newRun();
    saved.rules = rulesAtCheck();
    loaded = -1;
    save();
    enter(from);
  }

  function playLevel(i) {
    if (i >= saved.unlocked) return;
    resume = null;
    showNotes = true;
    if (i !== saved.level) { saved.levelFalls = 0; saved.check = 0; saved.skipped = []; saved.rules = []; }
    saved.level = i;
    save();
    // Show the note first when resuming needs it.
    if (bagsNoted()) return menu(`LEVEL ${i + 1}`, 'Check your notes.', 'Start level');
    startShift();
  }

  // The daily shows its rules before the clock starts.
  function openDaily() {
    mode = 'daily';
    resume = null;
    today = dateKey(new Date());
    if (saved.daily.date !== today) { saved.daily = { date: today, tries: 0 }; save(); }
    dailyFloors = daily(today);
    lift.classList.remove('failed', 'sunrise');
    menu('DAILY SHIFT', `Ten floors. The same for everyone today.\nFall and you start again.\n\nStreak: ${saved.streak && nextStreak(saved.streak, saved.lastDaily, today) > 1 || saved.lastDaily === today ? saved.streak : 0}`, 'Clock in');
  }

  // Overtime shows its rules before the clock starts.
  function switchMode() {
    mode = mode === 'story' ? 'overtime' : 'story';
    resume = null;
    lift.classList.remove('failed', 'sunrise');
    if (mode === 'overtime') menu('OVERTIME', 'Random orders. They get faster.\nOne mistake ends it.', 'Clock in');
    else menu('ONE BUTTON LIFT', 'Back on the night shift.', `Play level ${saved.level + 1}`);
  }

  // ---- input ----
  function pressRed(e) {
    e.preventDefault();
    click();
    if (referee) settle(referee.press(now(), true));
  }
  function down() {
    if (holding) return;
    holding = true;
    button.classList.add('down');
    click();
    FX.ripple(button);
    if (navigator.vibrate) navigator.vibrate(15);
    if (!referee) return;
    const at = now();
    if (floor.fakes && at < (floor.rule.after || 0)) tricked = true;
    const result = referee.press(at);
    if (floor.showCount) $('count').textContent = referee.count;
    settle(result);
  }
  function up() {
    if (!holding) return;
    holding = false;
    button.classList.remove('down');
    if (referee) settle(referee.release(now()));
  }

  button.addEventListener('pointerdown', e => { e.preventDefault(); button.setPointerCapture(e.pointerId); down(); });
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('contextmenu', e => e.preventDefault());
  $('decoy').addEventListener('pointerdown', pressRed);
  $('daily').addEventListener('click', e => { e.currentTarget.blur(); openDaily(); });
  $('share').addEventListener('click', e => { e.currentTarget.blur(); share(); });
  $('skip').addEventListener('click', e => { e.currentTarget.blur(); useSkip(); });
  $('other').addEventListener('click', e => { e.currentTarget.blur(); switchMode(); });
  const isKey = e => (e.code === 'Space' || e.code === 'Enter') && overlay.hidden;
  addEventListener('keydown', e => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) down(); } });
  // A release always counts, even if a menu opened while the key was down.
  addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'Enter') { if (isKey(e)) e.preventDefault(); up(); } });

  $('start').addEventListener('click', e => { e.currentTarget.blur(); startShift(); });
  $('map').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.blur(); playLevel(Number(b.dataset.level)); } });
  $('levels').addEventListener('click', e => {
    e.currentTarget.blur();
    const picking = overlay.classList.toggle('picking');
    e.currentTarget.textContent = picking ? 'Back' : 'Levels';
  });
  $('prev').addEventListener('click', () => { page--; drawMap(); });
  $('next').addEventListener('click', () => { page++; drawMap(); });
  const label = () => { $('sound').textContent = saved.sound ? '🔊' : '🔇'; $('sound').title = `Sound is ${saved.sound ? 'on' : 'off'}`; };
  $('again').addEventListener('click', e => { e.currentTarget.blur(); restart(); });
  $('sound').addEventListener('click', e => { e.currentTarget.blur(); saved.sound = !saved.sound; save(); label(); });
  // Leaving the app pauses the shift instead of counting it as a mistake.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && overlay.hidden && !ended) {
      clearFloor();
      resume = index;
      holding = false;
      button.classList.remove('down');
      menu('PAUSED', 'The lift is waiting.', 'Continue'); }
  });

  label();
  lift.dataset.theme = liftFor(saved.level)[0];
  menu('ONE BUTTON LIFT', saved.level ? 'Welcome back.' : "Night shift. One brass button.\nDo what you're told. Mostly.", saved.level ? `Play level ${saved.level + 1}` : 'Start shift');
})();
