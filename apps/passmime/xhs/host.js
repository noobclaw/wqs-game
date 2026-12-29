'use strict';
const $ = (s) => document.querySelector(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 2300);
}
async function timeout(p, ms) {
  let id;
  try {
    return await Promise.race([
      p,
      new Promise((_, reject) => (id = setTimeout(() => reject(Error('超时')), ms))),
    ]);
  } finally {
    clearTimeout(id);
  }
}
async function readHost() {
  const xhs = window.xhs || {},
    mt = xhs.miniTool || {};
  let opts = xhs.launchOptions || {};
  const build = () => Number((opts.miniToolEnv || {}).buildVersion);
  if (!build() && typeof mt.getLaunchOptions === 'function') {
    try {
      opts = (await timeout(mt.getLaunchOptions(), 1500)) || opts;
    } catch (e) {}
  }
  const version = Math.floor(build() / 1000) || 0;
  return { mt, opts, version, has: (name, min) => version >= min && typeof mt[name] === 'function' };
}
let host = { has: () => false },
  background = false;
async function call(name, options, ms) {
  const res = await timeout(host.mt[name](options), ms || 3000);
  if (res && Number(res.errCode)) throw res;
  return res;
}
function effect(name, version, options) {
  if (host.has(name, version)) call(name, options).catch(() => {});
}
function dateKey() {
  const d = new Date(),
    pad = (v) => ('0' + v).slice(-2);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
const state = {
  version: 1,
  music: true,
  sfx: true,
  haptics: true,
  auto: true,
  taboo: false,
  duration: 60,
  best: 0,
  followShown: false,
  followGiftClaimed: false,
  redeemedCodes: [],
  hot: '',
  shareRewardDate: '',
  shareRewardCount: 0,
  medals: 0,
  last: null,
};
const key = 'party',
  collection = 'party';
let canWrite = false,
  cloudId = '',
  cloudOK = false,
  cloudTimer = 0,
  nextWrite = 0,
  queue = Promise.resolve();
function today() {
  if (state.shareRewardDate !== dateKey()) {
    state.shareRewardDate = dateKey();
    state.shareRewardCount = 0;
  }
}
function merge(raw, local) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('存档格式');
  if (local) {
    ['music', 'sfx', 'haptics', 'auto', 'taboo'].forEach((k) => {
      if (typeof raw[k] === 'boolean') state[k] = raw[k];
    });
    if ([0, 60, 90, 120].includes(raw.duration)) state.duration = raw.duration;
    if (typeof raw.hot === 'string') state.hot = raw.hot.slice(0, 10);
  }
  if (
    raw.last &&
    Number.isInteger(raw.last.index) &&
    decks[raw.last.index] &&
    Array.isArray(raw.last.words) &&
    raw.last.words.length <= 3 &&
    raw.last.words.every((v) => typeof v === 'string' && v.length < 60) &&
    (!state.last || raw.last.time > state.last.time)
  )
    state.last = raw.last;
  state.best = Math.max(state.best, Number(raw.best || raw.highScore) || 0);
  state.followGiftClaimed = state.followGiftClaimed || raw.followGiftClaimed === true;
  state.followShown = state.followShown || raw.followShown === true || state.followGiftClaimed;
  state.redeemedCodes = ['sun', 'berry'].filter(
    (id) =>
      state.redeemedCodes.includes(id) ||
      (Array.isArray(raw.redeemedCodes) && raw.redeemedCodes.includes(id))
  );
  today();
  if (raw.shareRewardDate === dateKey())
    state.shareRewardCount = Math.min(
      3,
      Math.max(state.shareRewardCount, Number(raw.shareRewardCount) || 0)
    );
  state.medals = Math.max(state.medals, Number(raw.medals) || 0, state.shareRewardCount);
}
async function restore() {
  if (host.has('getStorage', 9460) && host.has('setStorage', 9460)) {
    try {
      const r = await call('getStorage', { key }, 1600);
      if (!r || typeof r.data !== 'string') throw Error();
      if (r.data) merge(JSON.parse(r.data), true);
      canWrite = true;
    } catch (e) {
      toast('存档读取失败，本次仅保留在内存');
    }
  }
  today();
  if (!canWrite || !host.has('queryCloudStorage', 9510)) return;
  try {
    const r = await call('queryCloudStorage', { collection }, 1800);
    for (const item of r.items) {
      merge(item.content, false);
      cloudId = item.id;
    }
    cloudOK = true;
    if (cloudId) await save(false);
  } catch (e) {
    cloudOK = false;
  }
}
function scheduleCloud() {
  if (!cloudOK || cloudTimer) return;
  cloudTimer = setTimeout(
    async () => {
      cloudTimer = 0;
      nextWrite = Date.now() + 60000;
      const content = JSON.parse(JSON.stringify(state));
      if (content.hot && content.last)
        content.last.words = content.last.words.filter((v) => v !== content.hot);
      delete content.hot;
      const item = { content };
      if (cloudId) item.id = cloudId;
      try {
        if (new Blob([JSON.stringify(content)]).size > 65536) return;
        const r = await call(cloudId ? 'updateCloudStorage' : 'addCloudStorage', {
          collection,
          items: [item],
        });
        if (r.data[0].status !== 'SUCCESS' || !r.data[0].id) throw Error();
        cloudId = r.data[0].id;
      } catch (e) {
        cloudOK = false;
      }
    },
    Math.max(200, nextWrite - Date.now())
  );
}
function save(sync = true) {
  if (!canWrite) {
    toast('本次进度仅保留在内存');
    return Promise.resolve(false);
  }
  const data = JSON.stringify(state);
  queue = queue.then(async () => {
    try {
      await call('setStorage', { key, data });
      if (sync) scheduleCloud();
      return true;
    } catch (e) {
      toast('保存失败，本次进度仅在内存');
      return false;
    }
  });
  return queue;
}
let request = 0,
  capsule = null;
function rect(r) {
  if (!r) return null;
  const left = Number(r.left),
    top = Number(r.top),
    right = Number(r.right || left + r.width),
    bottom = Number(r.bottom || top + r.height);
  return right > left && bottom > top ? { left, top, right, bottom } : null;
}
function inverse(r, rot, w) {
  const points = [];
  for (const x of [r.left, r.right])
    for (const y of [r.top, r.bottom]) points.push(rot ? [y, w - x] : [x, y]);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
function layout(info) {
  const w = innerWidth,
    h = innerHeight,
    rot = w < h,
    W = rot ? h : w,
    H = rot ? w : h;
  const safe = rect(info.safeArea) || { left: 0, right: w, top: 0, bottom: h };
  const menu = info.menuButtons || {};
  capsule = rect(menu.capsule);
  const buttons = capsule ? [capsule] : [menu.back, menu.me, menu.share].map(rect).filter(Boolean);
  const css = document.documentElement.style;
  const top =
    Math.max(safe.top, buttons.length ? 0 : info.statusBarHeight || 28, ...buttons.map((b) => b.bottom)) +
    9;
  css.setProperty('--top', top + 'px');
  css.setProperty('--bottom', Math.max(12, h - safe.bottom) + 'px');
  css.setProperty('--side', Math.max(12, safe.left + 5, w - safe.right + 5, Math.min(16, w * 0.04)) + 'px');
  const bounds = inverse(safe, rot, w);
  for (const r of buttons) {
    const b = inverse(r, rot, w);
    if (rot) bounds.left = Math.max(bounds.left, b.right);
    else bounds.top = Math.max(bounds.top, b.bottom);
  }
  if (!buttons.length) {
    if (rot) bounds.left = Math.max(top, bounds.left);
    else bounds.top = top;
  }
  const inset = [bounds.top + 7, W - bounds.right + 9, H - bounds.bottom + 7, bounds.left + 9];
  $('#safe').style.cssText =
    'top:' + inset[0] + 'px;right:' + inset[1] + 'px;bottom:' + inset[2] + 'px;left:' + inset[3] + 'px';
  fitWord();
  arrow();
}
async function resize() {
  const token = ++request;
  const env = (host.opts || {}).miniToolEnv || {};
  layout(
    env.windowInfo &&
      env.windowInfo.windowWidth === innerWidth &&
      env.windowInfo.windowHeight === innerHeight
      ? env.windowInfo
      : {}
  );
  if (host.has('getWindowInfo', 9490)) {
    try {
      const info = await call('getWindowInfo');
      if (token === request) layout(info);
    } catch (e) {}
  }
}
let lastBuzz = -Infinity;
function buzz(type) {
  const now = performance.now();
  if (!state.haptics || background || now - lastBuzz < 60) return;
  lastBuzz = now;
  if (type === 'long') effect('vibrateLong', 9500);
  else effect('vibrateShort', 9500, { type });
}
const music = $('audio'),
  pool = {},
  channels = [];
let unlocked = false;
music.volume = 0.36;
['bell', 'skip', 'tick', 'win', 'streak', 'fanfare'].forEach((name) => {
  pool[name] = [];
  const count = ['bell', 'skip', 'tick'].includes(name) ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const a = new Audio('./audio/' + name + '.mp3');
    a.preload = 'auto';
    a.setAttribute('playsinline', '');
    pool[name].push(a);
    channels.push(a);
  }
});
function syncMusic() {
  if (!state.music || background) {
    music.pause();
    return;
  }
  if (music.paused)
    music
      .play()
      .then(() => {
        unlocked = true;
      })
      .catch(() => {
        unlocked = false;
      });
}
function unlock() {
  if (background) return;
  if (!unlocked || music.paused) syncMusic();
  if (!state.sfx) return;
  channels.forEach((a) => {
    if (a.primed || a.pending) return;
    a.pending = true;
    a.muted = true;
    a.play()
      .then(() => {
        if (a.muted) {
          a.pause();
          a.currentTime = 0;
          a.muted = false;
        }
        a.primed = true;
        a.pending = false;
      })
      .catch(() => {
        a.pending = false;
        a.muted = false;
      });
  });
}
['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'].forEach((t) =>
  document.addEventListener(t, unlock, true)
);
function sound(name) {
  if (background || !state.sfx) return;
  const a = pool[name].shift();
  pool[name].push(a);
  a.muted = false;
  a.volume = name === 'tick' ? 0.48 : 0.85;
  a.currentTime = 0;
  a.play()
    .then(() => {
      a.primed = true;
    })
    .catch(() => {
      a.primed = false;
    });
}
