'use strict';
const mode = (v) => (v ? '禁词挑战' : '经典比划'),
  duration = (v) => (v ? v + '秒' : '亲子无限');
const durations = [60, 90, 120, 0],
  periods = ['day', 'week', 'all'];
function line(root, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  root.appendChild(el);
  return el;
}
function options(id, labels, index, select) {
  const root = $(id);
  root.textContent = '';
  labels.forEach((s, i) => {
    const el = line(root, 'button', s);
    el.className = index === i ? 'selected' : '';
    el.setAttribute('aria-pressed', i === index ? 'true' : 'false');
    el.addEventListener('click', () => select(i));
  });
}
function refresh() {
  $('#settings').textContent = mode(state.taboo) + ' · ' + (state.auto ? '自动' : '仅触控');
  $('#sound').textContent = state.sfx || state.music ? '♫ 声音' : '静音';
  $('#gift').textContent = state.followGiftClaimed ? '👑 主页福利' : '🎁 关注礼';
  $('#custom').hidden = !state.followGiftClaimed;
  $('#claim').disabled = state.followGiftClaimed;
  $('#claim').textContent = state.followGiftClaimed ? '见面礼已领取' : '我已点右上角关注 · 领见面礼';
  today();
  $('#reward').textContent =
    '🏅 热场王 × ' +
    state.medals +
    '　今日分享 ' +
    state.shareRewardCount +
    '/3' +
    (state.redeemedCodes.length ? '　已兑 ' + state.redeemedCodes.length + ' 款卡面' : '');
  for (const id of ['#times', '#durations'])
    options(id, durations.map(duration), durations.indexOf(state.duration), (i) =>
      change('duration', durations[i])
    );
  options('#modes', [mode(false), mode(true)], +state.taboo, (i) => change('taboo', !!i));
  options('#controls', ['自动（体感+触控）', '仅触控'], +!state.auto, (i) => change('auto', !i));
  $('#modeHelp').textContent = state.taboo
    ? '可以描述，但不能说出答案或两个红色禁词。'
    : '队友只做动作，不出声，看看谁最有默契。';
  const prefs = $('#prefs');
  prefs.textContent = '';
  ['music', 'sfx', 'haptics'].forEach((key, i) => {
    const b = line(prefs, 'button', ['派对音乐', '操作音效', '振动反馈'][i]);
    line(b, 'b', state[key] ? '开' : '关');
    b.addEventListener('click', () => change(key, !state[key]));
  });
}
function change(key, v) {
  state[key] = v;
  refresh();
  save();
  if (key === 'music') syncMusic();
  if (key === 'sfx' && !v) channels.forEach((a) => a.pause());
}
let modal = '',
  away = null,
  claiming = false;
function unwatch() {
  window.removeEventListener('blur', out);
  window.removeEventListener('focus', back);
  document.removeEventListener('visibilitychange', switched);
  away = null;
}
function out() {
  if (away === null) away = Date.now();
}
function back() {
  const t = away;
  away = null;
  if (t !== null && Date.now() - t >= 1200) claim();
}
function switched() {
  if (document.hidden) out();
  else back();
}
async function claim() {
  if (modal !== 'follow' || claiming || state.followGiftClaimed) return;
  claiming = true;
  state.followGiftClaimed = true;
  state.followShown = true;
  unwatch();
  refresh();
  burst();
  sound('fanfare');
  const saved = await save();
  claiming = false;
  toast(saved ? '已到账关注见面礼！在玩法设置中添加热词' : '金冠和热词已开启，仅本次有效');
}
function arrow() {
  const guide = $('#guide');
  guide.hidden = modal !== 'follow' || !capsule;
  if (guide.hidden) return;
  const card = $('article').getBoundingClientRect(),
    x = capsule.left + (capsule.right - capsule.left) / 4,
    y = (capsule.top + capsule.bottom) / 2;
  const ring = $('#guide i');
  ring.style.left = x + 'px';
  ring.style.top = y + 'px';
  const wide = innerWidth > innerHeight && x > card.right + 30;
  const startX = wide ? card.right : card.left + card.width * 0.49,
    startY = wide ? card.top + card.height * 0.5 : card.top - 8;
  const endY = y + 30,
    dx = wide ? 0 : Math.max(0, Math.min(80, (startY - endY) * 0.35));
  const path =
    'M' +
    startX +
    ' ' +
    startY +
    ' Q' +
    (x - dx) +
    ' ' +
    (wide ? startY - 10 : startY - 45) +
    ' ' +
    x +
    ' ' +
    endY +
    ' m-22 21 l22 -21 14 27';
  all('#guide path').forEach((p) => p.setAttribute('d', path));
}
function closeModal() {
  if (modal === 'rules' && state.followGiftClaimed && state.hot !== $('#hot').value.trim()) {
    state.hot = $('#hot')
      .value.trim()
      .replace(/[\r\n]/g, '');
    save();
  }
  if (modal === 'rank') {
    $('#rows').textContent = '';
    rankToken++;
  }
  modal = '';
  unwatch();
  $('#shade').hidden = true;
  $('#guide').hidden = true;
  $('form input').value = '';
}
function openModal(name) {
  closeModal();
  modal = name;
  $('#shade').hidden = false;
  all('article>section').forEach((el) => (el.hidden = el.id !== name));
  $('article').scrollTop = 0;
  if (name === 'rules') $('#hot').value = state.hot;
  if (name === 'rank') rank('day');
  if (name === 'poster') drawPoster(report());
  if (name === 'follow') {
    $('form').hidden = true;
    refresh();
    arrow();
    if (!state.followGiftClaimed) {
      window.addEventListener('blur', out);
      window.addEventListener('focus', back);
      document.addEventListener('visibilitychange', switched);
    }
  }
}
$('article').addEventListener('animationend', arrow);
$('#showCode').addEventListener('click', () => {
  $('form').hidden = false;
  arrow();
  $('form input').focus();
});
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const field = $('form input'),
    s = field.value.trim().toUpperCase();
  field.value = '';
  let n = 17;
  for (const ch of s) n = (n * 131 + ch.charCodeAt(0)) >>> 0;
  const id =
    s.length === 10 && n === 4213052379 ? 'sun' : s.length === 7 && n === 2148432816 ? 'berry' : '';
  if (!id) {
    toast('兑换码无效，请到作者主页核对');
    return;
  }
  if (state.redeemedCodes.includes(id)) {
    toast('这份福利已领取');
    return;
  }
  state.redeemedCodes.push(id);
  refresh();
  burst();
  sound('win');
  const ok = await save();
  toast((id === 'sun' ? '日光' : '莓果') + '战报卡面已启用' + (ok ? '' : '，仅本次有效'));
});
$('#claim').addEventListener('click', claim);
$('#close').addEventListener('click', closeModal);
$('#shade').addEventListener('click', (e) => {
  if (e.target === $('#shade')) closeModal();
});
let ranks = {},
  rankToken = 0,
  retryAfter = 0,
  rankEnabled = false;
function enableRanks(on) {
  rankEnabled = on;
  all('.ranking').forEach((b) => (b.hidden = !on));
}
function rankError(e) {
  if (+e.errCode === 1005) {
    enableRanks(false);
    if (modal === 'rank') closeModal();
    return;
  }
  if (+e.errCode === 2009) retryAfter = Date.now() + 30000;
}
async function submit(score) {
  if (!rankEnabled || !host.has('submitScore', 9510) || Date.now() < retryAfter || !Number.isFinite(score))
    return;
  try {
    await call('submitScore', { board: 1, score: Math.max(-1000000, Math.min(1000000, score)) });
    ranks = {};
  } catch (e) {
    rankError(e);
  }
}
function showRanks(entries, me) {
  const names = {
    EXACT: '第 ' + me.rank + ' 名 · ' + me.score + ' 分',
    OVER_LIMIT: '500+',
    NO_SCORE: '本期暂无成绩',
    NOT_PARTICIPATING: '未参与',
  };
  $('#mine').textContent = '我的排名　' + (names[me.status] || '暂不可用');
  const rows = $('#rows');
  rows.textContent = entries.length ? '' : '还没人上榜，来拿第一吧！';
  entries.forEach((entry) => {
    const row = line(rows, 'div', '');
    row.className = 'line';
    line(
      row,
      'span',
      (['🥇', '🥈', '🥉'][entry.rank - 1] || entry.rank) + '　' + (entry.nickname || '派对玩家')
    );
    line(row, 'b', entry.score + ' 分');
  });
}
async function rank(period) {
  const token = ++rankToken;
  options('#periods', ['日榜', '周榜', '总榜'], periods.indexOf(period), (i) => rank(periods[i]));
  $('#mine').textContent = '正在加载…';
  $('#rows').textContent = '';
  $('#retry').hidden = true;
  $('#retry').onclick = () => rank(period);
  const cache = ranks[period];
  if (cache && Date.now() < cache.until) {
    showRanks(cache.rows, cache.me);
    return;
  }
  const waits = [500, 1000, 2000, 4000];
  while (modal === 'rank' && token === rankToken) {
    try {
      if (Date.now() < retryAfter) break;
      const params = { board: 1, period };
      const list = await call('getRankList', params);
      if (!Array.isArray(list.data)) throw Error();
      const me = await call('getMyRank', params);
      if (modal !== 'rank' || token !== rankToken) return;
      ranks[period] = {
        until: Date.now() + 40000,
        rows: list.data.map((v) => ({ rank: v.rank, score: v.score })),
        me: { rank: me.rank, score: me.score, status: me.status },
      };
      showRanks(list.data, me);
      return;
    } catch (e) {
      if (token !== rankToken || modal !== 'rank') return;
      rankError(e);
      if (+e.errCode !== 2002 || !waits.length) break;
      $('#mine').textContent = '榜单准备中…';
      await sleep(waits.shift());
    }
  }
  if (token === rankToken && modal === 'rank') {
    $('#mine').textContent = Date.now() < retryAfter ? '查看过于频繁，稍后再试' : '榜单暂不可用';
    $('#retry').hidden = false;
  }
}
async function remark(r) {
  const id = session;
  $('#remark').textContent =
    r.best >= 3 ? '🎤 默契到冒火！下局换个人比划，看看谁先笑场。' : '🎤 有些词没猜出来，因为队友忙着笑！';
  try {
    const ai = window.xhs && window.xhs.AI;
    if (!ai || !ai.createModel) return;
    const model = ai.createModel('dots-3-note-prev');
    const content =
      '你是亲子猜词派对主持人。请用一句俏皮友善的简体中文点评，不超过28字。卡包' +
      r.deck.name +
      '，答对' +
      r.score +
      '，跳过' +
      (r.history.length - r.score) +
      '，最高连击' +
      r.best;
    const result = await timeout(model.generateText({ messages: [{ role: 'user', content }] }), 4500);
    const text = result.choices[0].message.content.trim();
    if (text && id === session && phase === 'summary') $('#remark').textContent = '🎤 ' + text.slice(0, 64);
  } catch (e) {}
}
function report() {
  return (
    state.last || {
      index: 0,
      duration: state.duration,
      taboo: state.taboo,
      words: decks[0].cards.slice(0, 3).map((c) => c[0]),
    }
  );
}
$('#decks').textContent = '';
const pictures = decks.map((d, index) => {
  const el = line($('#decks'), 'button', '');
  el.className = 'deck';
  el.dataset.deck = index;
  el.style.setProperty(
    '--tint',
    ['#ffdfa1', '#ffd3bd', '#d2ecff', '#e5d1ff', '#ffdfde', '#cff3de'][index % 6]
  );
  const img = new Image();
  img.src = './art/' + d.id + '.webp';
  img.alt = '';
  el.appendChild(img);
  line(el, 'b', d.name);
  line(el, 'small', d.desc);
  el.addEventListener('click', () => start(index));
  return img;
});
function drawPoster(r) {
  const canvas = $('canvas'),
    c = canvas.getContext('2d'),
    d = decks[r.index],
    played = r.score !== undefined;
  const color = { sun: '#ffcf69', berry: '#ffabc0' }[state.redeemedCodes.slice(-1)[0]] || '#ffe1a0';
  c.fillStyle = color;
  c.fillRect(0, 0, 1080, 1440);
  c.fillStyle = '#ffffff4d';
  for (let i = 0; i < 24; i++) {
    c.save();
    c.translate(540, 500);
    c.rotate((i * Math.PI) / 12);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(1200, 0);
    c.lineTo(1200, 154);
    c.fill();
    c.restore();
  }
  function text(s, y, size, ink, width) {
    c.font = '900 ' + size + 'px "PingFang SC", sans-serif';
    c.fillStyle = ink || '#382338';
    c.textAlign = 'center';
    c.fillText(s, 540, y, width || 938);
  }
  text('派对猜词 · 亲子聚会', 120, 64);
  const img = pictures[r.index];
  if (img.naturalWidth && location.protocol !== 'file:') c.drawImage(img, 293, 135, 494, 494);
  else text('🎭', 495, 340);
  text(
    (state.followGiftClaimed ? '👑 ' : '') +
      d.name +
      '  /  ' +
      mode(r.taboo) +
      '  /  ' +
      duration(r.duration),
    678,
    46
  );
  c.fillStyle = '#fffaf1';
  c.beginPath();
  c.moveTo(105, 728);
  c.arcTo(1022, 728, 1022, 784, 56);
  c.arcTo(1022, 1340, 960, 1340, 56);
  c.arcTo(58, 1340, 58, 1280, 56);
  c.arcTo(58, 728, 122, 728, 56);
  c.fill();
  text(played ? '答对 ' + r.score + ' 题' : '敢来挑战吗？', 907, 128, '#e44528');
  text(played ? '最高连击 ' + r.best + '   ·   跳过 ' + r.skips : '你来比划，我来猜！', 998, 54);
  text(played ? '✦  爆笑词汇精选  ✦' : '✦  热身题  ✦', 1092, 43, '#b55535');
  (r.words.length ? r.words : ['下一局，等你出招']).forEach((s, i) =>
    text(s, 1161 + i * 66, 47, null, 874)
  );
  text(state.medals ? '派对热场王 × ' + state.medals : '把手机举到额头，一起开玩！', 1410, 40);
  return canvas;
}
let sharing = false;
async function publish(action) {
  if (sharing) return;
  sharing = true;
  const r = report(),
    note = action === 'note',
    friend = action === 'friend',
    album = !note && !friend && !host.has('interactionOpenApi', 9490);
  try {
    if (!window.xhs) {
      openModal('poster');
      return;
    }
    if (note && !host.has('postNote', 0)) {
      toast('当前版本暂不支持图文笔记');
      return;
    }
    if (!note && !friend) await save();
    const data = drawPoster(r).toDataURL('image/png');
    const filePath = host.has('writeTempFile', 0)
      ? (await call('writeTempFile', { data }, 5000)).filePath
      : album || note
        ? data
        : null;
    if (!filePath) throw Error();
    if (friend) {
      await call('share', { type: 'image', image_resource: filePath });
      return;
    }
    if (album) {
      if (!host.has('saveImageToPhotosAlbum', 9420)) throw Error();
      const saved = await call('saveImageToPhotosAlbum', { filePath }, 10000);
      if (saved && (saved.cancel || saved.cancelled)) throw Error();
      toast('战报已保存，去评论区贴图晒战绩吧');
      return;
    }
    const content =
      decks[r.index].name +
      ' · ' +
      mode(r.taboo) +
      (r.time ? '，我猜对了 ' + r.score + ' 题！' : '，谁来比划？') +
      ' #派对猜词 #亲子聚会';
    const info = JSON.stringify({
      deck: decks[r.index].id,
      mode: r.taboo ? 'taboo' : 'classic',
      duration: r.duration,
    });
    const result = note
      ? await call(
          'postNote',
          {
            title: '派对猜词，看看谁最有默契',
            content,
            pageType: 'photo_publish',
            mediaInfo: { image_resources: [{ url: filePath }] },
          },
          30000
        )
      : await call(
          'interactionOpenApi',
          {
            payload: {
              action: 'post_comment',
              content,
              media_bean: [{ media_type: 'image', cover_image_url: filePath }],
              miniToolSnapshotInfo: info,
            },
            saveToAlbum: false,
          },
          15000
        );
    const res = result || {};
    if (
      result === false ||
      res.isCancel ||
      res.cancel ||
      res.cancelled ||
      res.canceled ||
      res.isCancelled ||
      res.isCanceled ||
      res.success === false ||
      res.routed === false ||
      /cancel|取消/i.test([res.errMsg, res.status, res.result].join(' '))
    ) {
      toast('分享已取消');
      return;
    }
    if (res.draft || res.opened || res.published === false || (!note && !res.published && !res.success)) {
      toast('已打开草稿，暂未确认发布');
      return;
    }
    today();
    if (state.shareRewardCount >= 3) {
      toast('今日分享福利已领满，明天继续');
      return;
    }
    state.shareRewardCount++;
    state.medals++;
    refresh();
    sound('win');
    const ok = await save();
    toast('🏅 派对热场王 +1' + (ok ? '' : '，仅本次有效'));
  } catch (e) {
    if (album) openModal('poster');
    toast(album ? '未能保存，可查看战报卡' : '未确认分享成功，未计奖励');
  } finally {
    sharing = false;
  }
}
function snapshot(opts) {
  try {
    const raw =
      opts.miniToolSnapshotInfo ||
      (opts.query || {}).miniToolSnapshotInfo ||
      (opts.miniToolEnv || {}).miniToolSnapshotInfo;
    if (typeof raw !== 'string' || new Blob([raw]).size > 2048) return;
    const s = JSON.parse(raw),
      i = decks.findIndex((d) => d.id === s.deck);
    if (i < 0 || !['classic', 'taboo'].includes(s.mode) || !durations.includes(s.duration)) return;
    state.duration = s.duration;
    state.taboo = s.mode === 'taboo';
    const b = $('#challenge');
    b.hidden = false;
    b.textContent = '接力挑战 · ' + decks[i].name + ' ›';
    b.addEventListener('click', () => start(i));
  } catch (e) {}
}
const actions = {
  close: closeModal,
  more: () => openModal('more'),
  rank: () => openModal('rank'),
  rules: () => openModal('rules'),
  gift: () => openModal('follow'),
  sound: () => openModal('audio'),
  poster: () => openModal('poster'),
  home: () => {
    phase = 'home';
    $('#home').hidden = false;
    $('#result').hidden = true;
    refresh();
  },
  note: () => publish('note'),
  comment: () => publish('comment'),
};
$('#friend').addEventListener('click', () => publish('friend'));
$('#tip').addEventListener('click', async () => {
  try {
    await call('rewardAuthor', {}, 15000);
  } catch (e) {
    toast('赞赏未完成');
  }
});
$('#random').addEventListener('click', () => start(Math.floor(Math.random() * decks.length)));
$('#again').addEventListener('click', () => start(round.index));
document.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el || el.closest('#stage')) return;
  sound('tick');
  if (el.dataset.action) actions[el.dataset.action]();
});
async function boot() {
  refresh();
  resize();
  all('[data-action="gift"],#claim,#showCode,.shareRow button').forEach((el) => (el.disabled = true));
  host = await readHost();
  resize();
  enableRanks(host.has('getRankList', 9510) && host.has('getMyRank', 9510));
  $('#tip').hidden = !host.has('rewardAuthor', 9533);
  $('#friend').hidden = !host.has('share', 9530);
  await restore();
  if (phase === 'home') snapshot(host.opts);
  refresh();
  if (!state.music) music.pause();
  document.body.dataset.ready = 'yes';
  all('[data-action="gift"],#claim,#showCode,.shareRow button').forEach((el) => (el.disabled = false));
  $('#claim').disabled = state.followGiftClaimed;
}
boot();
