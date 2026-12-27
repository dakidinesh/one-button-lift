// Paste into the browser console on the game page: await __play([1, 2, 500])
window.__log = [];
window.__play = async levels => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (const n of levels) {
    localStorage.setItem('one-button-lift-levels', JSON.stringify({ level: n - 1, unlocked: 1000, run: Lift.newRun(), rules: [], stars: {}, sound: false, falls: 0, best: 0, levelFalls: 0 }));
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99;border:0';
    document.body.appendChild(frame);
    await new Promise(r => { frame.onload = r; frame.src = '/index.html'; });
    const w = frame.contentWindow, q = id => w.document.getElementById(id);
    const key = t => w.dispatchEvent(new w.KeyboardEvent(t, { code: 'Space' }));
    const press = async (ms = 40) => { key('keydown'); await sleep(ms); key('keyup'); await sleep(90); };
    q('start').click();
    if (!q('overlay').hidden) q('start').click();
    let last = null, floors = 0, result = 'timeout';
    for (const began = Date.now(); Date.now() - began < 120000;) {
      await sleep(30);
      if (!q('overlay').hidden) { result = q('title').textContent; break; }
      const f = w.currentFloor;
      if (!f || f === last || q('lift').classList.contains('closed') || q('text').textContent !== f.text) continue;
      last = f;
      floors++;
      await sleep(400);
      const r = f.rule;
      if (r.type === 'count') { if (r.after) await sleep(r.after * 1000 + 100); for (let i = 0; i < r.min; i++) await press(); }
      else if (r.type === 'alt') q('decoy').dispatchEvent(new w.PointerEvent('pointerdown', { bubbles: true }));
      else if (r.type === 'sweep') { while (q('lamps').children[r.target].className !== '') await sleep(10); await press(); }
      else if (r.type === 'pattern') { for (const s of r.steps) await press(s === 'hold' ? 700 : 40); }
      else if (r.type === 'window') { await sleep((f.time * (r.from + 1) / 2 - 0.4) * 1000); await press(); }
      else if (r.type === 'hold') await press((r.min + r.max) * 500);
      else await press((r.at + 0.3) * 1000);
    }
    __log.push(`level ${n}: ${floors} floors, ${result}`);
    frame.remove();
  }
  return __log;
};
