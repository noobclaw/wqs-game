'use strict';
let round = null,
  phase = 'home',
  frame = 0,
  pausedAt = 0,
  session = 0;
function shuffle(cards, last) {
  const next = cards.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  if (next[0] === last) next.push(next.shift());
  return next;
}
function newRound(index) {
  const deck = decks[index],
    cards = shuffle(deck.cards);
  if (state.followGiftClaimed && state.hot && !state.taboo) cards.unshift([state.hot]);
  return {
    index,
    deck,
    cards,
    duration: state.duration,
    taboo: state.taboo,
    history: [],
    score: 0,
    streak: 0,
    best: 0,
    start: performance.now() + 3000,
    remaining: null,
  };
}
function record(r, good) {
  const card = r.cards.shift();
  r.history.push([card[0], good]);
  if (good) {
    r.score++;
    r.streak++;
    r.best = Math.max(r.best, r.streak);
  } else r.streak = 0;
  if (!r.cards.length) r.cards = shuffle(r.deck.cards, card);
}
let gyro = null,
  motion = Promise.resolve(),
  lastAction = -Infinity;
function stopMotion() {
  const cb = gyro;
  if (!cb) return;
  gyro = null;
  try {
    host.mt.offGyroscopeChange(cb);
  } catch (e) {}
  motion = motion.then(() => call('stopGyroscope', {}, 1400)).catch(() => {});
}
function listen() {
  $('#control').textContent = '左侧跳过　·　右侧答对';
  if (
    !state.auto ||
    !['startGyroscope', 'onGyroscopeChange', 'offGyroscopeChange', 'stopGyroscope'].every((n) =>
      host.has(n, 9500)
    )
  )
    return;
  // Integrate rad/s on the logical horizontal axis. A clockwise stage maps +X to device -Y.
  let last = performance.now(),
    angle = 0,
    armed = true,
    idle = 0;
  function sample(f) {
    if (gyro !== sample || phase !== 'active' || background) return;
    const t = performance.now(),
      dt = Math.min(0.12, (t - last) / 1000);
    last = t;
    const rate = innerWidth < innerHeight ? -f.y : f.x;
    if (!Number.isFinite(rate)) return;
    if (Math.abs(rate) < 0.1) {
      idle += dt;
      if (idle > 0.45 && Math.abs(angle) < 0.43) angle = 0;
    } else idle = 0;
    angle = Math.max(-1.45, Math.min(1.45, angle + (Math.abs(rate) < 0.1 ? 0 : rate) * dt));
    if (Math.abs(angle) < 0.36) armed = true;
    if (armed && Math.abs(angle) >= 0.78) {
      armed = false;
      if (t - lastAction >= 750) answer(angle > 0);
    }
  }
  gyro = sample;
  motion = motion.then(async () => {
    if (gyro !== sample) return;
    try {
      host.mt.onGyroscopeChange(sample);
      await call('startGyroscope', { interval: 'ui' }, 1600);
      if (gyro === sample) $('#control').textContent = '点头答对　·　抬头跳过　·　每次回正';
    } catch (e) {
      if (gyro === sample) stopMotion();
    }
  });
}
function keep(on) {
  effect('setKeepScreenOn', 9550, { keepScreenOn: on });
}
function start(index) {
  closeModal();
  session++;
  round = newRound(index);
  lastAction = -Infinity;
  phase = 'prep';
  $('#home').hidden = $('#result').hidden = true;
  $('#stage').hidden = $('#prep').hidden = false;
  $('#hold').hidden = $('#play').hidden = true;
  $('#toast').hidden = true;
  $('#particles').textContent = '';
  $('#hint').textContent =
    round.deck.name +
    ' · ' +
    mode(round.taboo) +
    ' · ' +
    (round.taboo ? '别说出红色禁词！' : '比动作，别念答案！');
  $('#category').textContent = round.deck.name;
  keep(true);
  resize();
  tick();
}
function fitWord() {
  const el = $('#word'),
    wrap = $('#clue'),
    ban = $('#forbidden');
  if (!wrap.clientWidth || !el.textContent) return;
  const text = round.cards[0][0],
    n = Array.from(text).length;
  let rows = [text];
  if (n > 7 && text.includes(' · ')) {
    rows = text.split(' · ');
  } else if (n > 7) {
    const i = Math.ceil(n / 2);
    rows = [Array.from(text).slice(0, i).join(''), Array.from(text).slice(i).join('')];
  }
  el.textContent = rows.join('\n');
  const v = Math.min(innerWidth, innerHeight);
  if (!ban.hidden) {
    ban.style.fontSize = '';
    all('#forbidden b').forEach(
      (b) =>
        (b.style.fontSize =
          Math.min(v * 0.056, (wrap.clientWidth * 0.48 - v * 0.06) / b.textContent.length) + 'px')
    );
  }
  const font = Math.floor(
    Math.min(
      v * 0.395,
      (wrap.clientHeight - (ban.hidden ? 0 : ban.offsetHeight + v * 0.045)) / rows.length / 1.23,
      (wrap.clientWidth / Math.max(...rows.map((s) => Array.from(s).length))) * 0.97
    )
  );
  el.style.fontSize = font + 'px';
}
function showCard() {
  const r = round,
    c = r.cards[0];
  $('#word').textContent = c[0];
  $('#forbidden').hidden = !r.taboo;
  if (r.taboo) all('#forbidden b').forEach((b, i) => (b.textContent = '禁说 · ' + c[i + 1]));
  $('#correct').textContent = '✓ ' + r.score;
  $('#fire').hidden = r.streak < 3;
  $('#fire').textContent = '🔥 ' + r.streak;
  fitWord();
}
function burst() {
  const root = $('#particles');
  root.textContent = '';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#ff5b40', '#fcb525', '#19bb97', '#9865fd', '#ff7999'];
  if (state.followGiftClaimed) colors.push('#ffb300', '#ffdb27');
  for (let i = 0; i < 44; i++) {
    const s = document.createElement('i');
    s.style.cssText =
      'background:' +
      colors[i % colors.length] +
      ';left:' +
      Math.random() * 98 +
      '%;animation-delay:' +
      Math.random() * 0.7 +
      's';
    if (state.followGiftClaimed && i % 6 === 0) {
      s.textContent = '👑';
      s.style.background = 'none';
    }
    root.appendChild(s);
  }
  clearTimeout(root.clean);
  root.clean = setTimeout(() => (root.textContent = ''), 2300);
}
function answer(good) {
  if (phase !== 'active' || background) return;
  if (round.duration && performance.now() >= round.start + round.duration * 1000) {
    finish();
    return;
  }
  lastAction = performance.now();
  record(round, good);
  showCard();
  const flash = $('#flash');
  flash.style.background = good ? '#0acc79' : '#ffae0e';
  flash.style.animation = 'none';
  void flash.offsetHeight;
  flash.style.animation = 'blink .28s ease-out';
  sound(good ? 'bell' : 'skip');
  buzz(good ? 'medium' : 'light');
  if (round.streak >= 3) {
    sound('streak');
    burst();
  }
}
function tick() {
  if (background || !['prep', 'active'].includes(phase)) return;
  const now = performance.now(),
    t = now - round.start,
    r = round;
  if (t < 0) {
    const n = Math.ceil(-t / 1000);
    if (n !== r.remaining) {
      r.remaining = n;
      $('#number').textContent = n;
      sound('tick');
    }
  } else {
    if (phase === 'prep') {
      phase = 'active';
      r.remaining = null;
      $('#prep').hidden = true;
      $('#play').hidden = false;
      showCard();
      listen();
      sound('win');
    }
    const left = r.duration ? r.duration - Math.floor(t / 1000) : 0;
    if (r.duration && left <= 0) {
      finish();
      return;
    }
    if (left !== r.remaining) {
      r.remaining = left;
      const urgent = r.duration && left <= 10;
      $('#timer').textContent = r.duration ? left + '秒' : '∞ 亲子';
      $('#timer').classList.toggle('urgent', !!urgent);
      if (urgent) {
        music.volume = 0.15;
        sound('tick');
        buzz('heavy');
        const owner = r;
        setTimeout(() => {
          if (phase === 'active' && owner === round) sound('tick');
        }, 170);
      }
    }
  }
  frame = requestAnimationFrame(tick);
}
function pause() {
  if (phase !== 'active') return;
  sound('tick');
  phase = 'paused';
  pausedAt = performance.now();
  cancelAnimationFrame(frame);
  stopMotion();
  keep(false);
  $('#play').hidden = true;
  $('#hold').hidden = false;
}
function resume() {
  if (phase !== 'paused' || background) return;
  sound('tick');
  round.start += performance.now() - pausedAt;
  phase = 'active';
  $('#play').hidden = false;
  $('#hold').hidden = true;
  keep(true);
  fitWord();
  listen();
  tick();
}
function finish() {
  if (!['active', 'paused'].includes(phase)) return;
  phase = 'summary';
  cancelAnimationFrame(frame);
  stopMotion();
  keep(false);
  music.volume = 0.36;
  $('#stage').hidden = true;
  $('#result').hidden = false;
  $('#result').scrollTop = 0;
  const r = round;
  state.best = Math.max(state.best, r.score);
  state.last = {
    index: r.index,
    score: r.score,
    skips: r.history.length - r.score,
    best: r.best,
    words: r.history.map((v) => v[0]).slice(-3),
    duration: r.duration,
    taboo: r.taboo,
    time: Date.now(),
  };
  $('#winner').src = './art/' + r.deck.id + '.webp';
  $('#title').textContent = r.deck.name + ' · ' + mode(r.taboo);
  $('#points').textContent = r.score + ' 分';
  $('#record').textContent =
    (state.followGiftClaimed ? '👑 ' : '') + duration(r.duration) + ' · 个人最佳 ' + state.best;
  $('#stats').textContent = '';
  ['✅ 答对 ' + r.score, '⏭️ 跳过 ' + state.last.skips, '🔥 最高连击 ' + r.best].forEach((t) =>
    line($('#stats'), 'b', t)
  );
  $('#history').textContent = r.history.length ? '' : '还没猜词，再玩一局试试吧！';
  r.history.forEach((v, i) => line($('#history'), 'div', (v[1] ? '✅ ' : '⏭️ ') + (i + 1) + '　' + v[0]));
  $('#history').scrollTop = 0;
  remark(r);
  sound(r.score >= 8 ? 'fanfare' : 'win');
  burst();
  buzz('long');
  submit(r.score);
  effect('setCloseRetentionEnabled', 9533, { enabled: true });
  const first = !state.followShown && !state.followGiftClaimed;
  state.followShown = true;
  save();
  if (first) openModal('follow');
}
const ids = {};
// A touch can synthesize a click over a different screen after a transition.
let transitionTouch = null;
document.addEventListener(
  'pointerdown',
  () => {
    transitionTouch = null;
  },
  true
);
document.addEventListener(
  'click',
  (e) => {
    const p = transitionTouch;
    transitionTouch = null;
    if (
      p &&
      e.detail &&
      performance.now() - p.t < 380 &&
      Math.abs(p.x - e.clientX) < 6 &&
      Math.abs(p.y - e.clientY) < 6
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
function immediate(id, action) {
  const button = $('#' + id);
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    ids[id] = performance.now();
    if (id !== 'right' && id !== 'skip') transitionTouch = { t: ids[id], x: e.clientX, y: e.clientY };
    action();
  });
  button.addEventListener('click', () => {
    if (!(performance.now() - ids[id] < 380)) action();
  });
}
immediate('right', () => answer(true));
immediate('skip', () => answer(false));
immediate('pause', pause);
immediate('resume', resume);
immediate('finish', finish);
immediate('leave', finish);
let hiddenAt = 0,
  playingBefore = false;
function visibility(hide) {
  if (hide === background) return;
  background = hide;
  if (hide) {
    hiddenAt = performance.now();
    playingBefore = !music.paused;
    music.pause();
    channels.forEach((a) => a.pause());
    cancelAnimationFrame(frame);
    stopMotion();
    keep(false);
  } else {
    if (playingBefore) syncMusic();
    if (['prep', 'active'].includes(phase)) {
      round.start += performance.now() - hiddenAt;
      keep(true);
      if (phase === 'active') listen();
      tick();
    }
    resize();
  }
}
document.addEventListener('visibilitychange', () => visibility(document.hidden));
window.addEventListener('pagehide', () => visibility(true));
window.addEventListener('pageshow', () => visibility(false));
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.render_game_to_text = () =>
  JSON.stringify({
    phase,
    deck: round && round.index,
    taboo: state.taboo,
    seconds: round && round.remaining,
    score: round && round.score,
    streak: round && round.streak,
    word: phase === 'active' ? round.cards[0] : null,
    axes: '横握后左侧跳过，右侧答对',
    rotated: innerWidth < innerHeight,
  });
