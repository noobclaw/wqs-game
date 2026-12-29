var events = [],
  storage = { data: mock.data || '', cloud: mock.cloud || [] };
var callback = null,
  rankStatus = 'EXACT',
  rankErrors = [],
  outcome = 'ok',
  split = false,
  denied = false,
  cloudDenied = !!mock.denyCloud,
  failRead = !!mock.failRead,
  failWrite = false;
var count = (name) => events.filter((e) => e.name === name).length;
var latest = (name) => events.filter((e) => e.name === name).slice(-1)[0].args;
var stored = () => JSON.parse(storage.data);
function log(name, args) {
  events.push({ name, args, time: performance.now() });
}
function info() {
  const w = innerWidth,
    h = innerHeight,
    top = w < h ? 51 : 9;
  return {
    safeArea: { left: 0, top: w < h ? 44 : 0, right: w, bottom: h - (w < h ? 34 : 10) },
    menuButtons: split
      ? {
          back: { left: 12, width: 36, top, height: 35 },
          me: { left: w - 94, top, width: 32, height: 38 },
          share: { left: w - 48, top, width: 35, height: 38 },
        }
      : { capsule: { left: w - 100, width: 88, top, height: 32 } },
  };
}
var opts = { miniToolEnv: { buildVersion: mock.build || 9550000 }, miniToolSnapshotInfo: mock.snap };
var methods = {
  getWindowInfo: info,
  getLaunchOptions: () => opts,
  getStorage: () => {
    if (failRead) throw Error();
    return { data: storage.data };
  },
  setStorage: (p) => {
    if (failWrite) throw Error();
    storage.data = p.data;
    return {};
  },
  queryCloudStorage: () => {
    if (cloudDenied) throw { errCode: 1006 };
    return { items: storage.cloud };
  },
  addCloudStorage: (p) => {
    storage.cloud = [{ id: 'a'.repeat(24), content: p.items[0].content }];
    return { data: [{ id: 'a'.repeat(24), status: 'SUCCESS' }] };
  },
  updateCloudStorage: (p) => {
    storage.cloud = p.items;
    return { data: [{ id: p.items[0].id, status: 'SUCCESS' }] };
  },
  getRankList: () => {
    if (rankErrors.length) throw { errCode: rankErrors.shift() };
    return {
      data: mock.empty
        ? []
        : ['比划小队长', '橘子汽水', '今天不跳过', '会飞的土豆', '泡泡不加冰'].map((nickname, i) => ({
            nickname,
            rank: i + 1,
            score: 18 - i,
          })),
    };
  },
  getMyRank: () => ({ status: rankStatus, rank: 11, score: 6 }),
  submitScore: () => ({ score: 9 }),
  startGyroscope() {
    if (denied) throw { errCode: 10002 };
  },
  stopGyroscope() {},
  setCloseRetentionEnabled() {},
  setKeepScreenOn() {},
  vibrateShort() {},
  vibrateLong() {},
  rewardAuthor() {},
  share() {},
  writeTempFile: () => ({ filePath: 'tmp/party.png' }),
  saveImageToPhotosAlbum() {
    if (denied) throw Error();
    return {};
  },
  interactionOpenApi: shareResult,
  postNote: shareResult,
};
function shareResult() {
  if (outcome === 'fail') throw Error();
  if (outcome === 'timeout') return new Promise(() => {});
  if (outcome === 'cancel') return { cancelled: true };
  if (outcome === 'draft') return { routed: true };
  return { success: true, published: true };
}
var mt = {
  onGyroscopeChange(fn) {
    callback = fn;
    log('on');
  },
  offGyroscopeChange(fn) {
    if (fn === callback) callback = null;
    log('off');
  },
};
Object.keys(methods).forEach(
  (k) =>
    (mt[k] = async (args) => {
      if (k === 'writeTempFile') log(k, { png: args.data.slice(0, 22), length: args.data.length });
      else log(k, args);
      return methods[k](args);
    })
);
if (mock.noComment) delete mt.interactionOpenApi;
if (!mock.none)
  window.xhs = {
    launchOptions: mock.async ? {} : opts,
    miniTool: mt,
    AI: {
      createModel(name) {
        log('model', name);
        return {
          async generateText(q) {
            log('generate', q);
            if (denied) throw Error('AI_NOT_ALLOWED');
            return { choices: [{ message: { content: '你们的默契，连隔壁桌都猜到了！' } }] };
          },
        };
      },
    },
  };
var hidden = false;
function hide(v) {
  hidden = v;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}
function gy(v) {
  callback({ x: v, y: -v, z: 0 });
}
var nativePlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  log('audio', this.src.split('/').pop());
  if (mock.rejectPlay) return Promise.reject(Error());
  return nativePlay.call(this);
};
Object.assign(window, { events, storage, mock, count, latest, stored, gy, hide, info });
Object.defineProperties(window, {
  callback: { get: () => callback },
  rankStatus: { set: (v) => (rankStatus = v) },
  rankErrors: { set: (v) => (rankErrors = v) },
  outcome: { set: (v) => (outcome = v) },
  split: { set: (v) => (split = v) },
  denied: { set: (v) => (denied = v) },
  failWrite: { set: (v) => (failWrite = v) },
});
