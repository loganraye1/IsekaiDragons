process.chdir(process.argv[2]);
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle"); const cache = {};
let stored = null;
const asyncStub = { __esModule: true, default: { getItem: async () => stored, setItem: async (k, v) => { stored = v; }, removeItem: async () => { stored = null; } } };
function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7, esModuleInterop: true } });
  const m = new Module(f); cache[n] = m;
  m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : r === "@react-native-async-storage/async-storage" ? asyncStub : require(r));
  m._compile(outputText, f); return m.exports; }
// In-game feedback questions (idleFeedback): which is due, and when.
// Knock-backs explained (idleKnock): where it fell, what beat it, and the cheapest upgrade that wins the stage back.
const S = loadTs("idleState"), K = loadTs("idleKnock"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const base = S.createIdleState(0);
const weak = (over = {}) => ({ ...base, phase: "fight", element: "fire", temperament: "striker", tier: 1, evolvePath: [0], stage: 118, upgrades: { ...base.upgrades, claws: 60, tail: 5, scales: 30 }, ...over });

// Fall: run until the first knock-back.
const fallFrom = (s0) => { let s = s0; for (let i = 0; i < 400; i++) { const r = S.advance(s, 1); s = r.state; if (r.defeats) return s; } return null; };
const s0 = weak();
const fell = fallFrom(s0);
ok(!!fell, "a weak dragon at stage 118 gets knocked back");
ok(fell && fell.lastKnock && fell.lastKnock.stage === 118 && fell.stage === 117, "the knock-back records the stage it fell on (and it drops back one)");
ok(fell && fell.retreated, "it farms after the knock-back");

const r = K.knockReason(fell);
ok(!!r && r.stage === 118, "a reason for the last knock-back");
ok(r && r.cause === "crowd" && r.size === 20 && r.killed >= 0 && r.killed < 20, `a plain stage: the crowd outlasted it (${r && r.killed} of ${r && r.size})`);
ok(/stage 118/.test(K.knockHeadline(r)) && /of 20 down/.test(K.knockHeadline(r)), "the headline names the stage and how far it got");
ok(K.knockReason({ ...fell, lastKnock: null }) === null, "no knock-back, no reason");
ok(K.knockReason({ ...fell, stage: 119 }) === null, "past that stage: nothing to explain");

// The fix: cheapest single upgrade that wins the stage, by the same rule that ends farming.
const fix = r && r.fix;
ok(!!fix && fix.levels > 0 && fix.gold > 0, `a fix: +${fix && fix.levels} ${fix && fix.id} for ${fix && Math.round(fix.gold)} gold`);
const withLv = (s, id, n) => ({ ...s, upgrades: { ...s.upgrades, [id]: s.upgrades[id] + n } });
ok(fix && S.survivesStage(withLv(fell, fix.id, fix.levels), 118), "buying it wins stage 118");
ok(fix && !S.survivesStage(withLv(fell, fix.id, fix.levels - 1), 118), "one level fewer doesn't (it's the fewest)");
// No other single upgrade wins it for less.
const disc = S.costDiscount(fell);
let cheaper = null;
for (const id of ["claws", "ferocity", "tail", "breath", "scales"]) {
  if ((id === "tail" || id === "breath") && fell.upgrades[id] <= 0) continue;
  for (let n = 1; n <= 200; n++) {
    const g = S.bulkCost(id, fell.upgrades[id], n, disc, S.upgradeScale(fell, id));
    if (fix && g >= fix.gold) break;
    if (S.survivesStage(withLv(fell, id, n), 118)) { cheaper = `${id}+${n}`; break; }
  }
}
ok(cheaper === null, `nothing cheaper wins it (${cheaper ?? "none"})`);
ok(fix && fix.id !== "breath", "an unlearned Breath is never the suggestion");
ok(["damage", "HP"].includes(K.fixKind(fix ? fix.id : "claws")) && K.fixKind("scales") === "HP" && K.fixKind("claws") === "damage", "the fix is named as more damage or more HP");

// Bought: it pushes on by itself (farming ends at the next stage clear).
if (fix) {
  let s = { ...withLv(fell, fix.id, fix.levels) };
  for (let i = 0; i < 600 && s.stage <= 118; i++) s = S.advance(s, 1).state;
  ok(s.stage > 118 || (s.stage === 118 && !s.retreated), `with the fix it gets back past the stage (now stage ${s.stage})`);
  const after = K.knockReason(withLv(fell, fix.id, fix.levels));
  ok(after.ready && after.fix === null, "once strong enough it says so (ready), and suggests nothing");
  ok(!r.ready, "before buying it, not ready");
}

// What made it hard: elite tips, and the boss / Zone Guardian named.
ok(/half/.test(K.knockDetail({ stage: 80, cause: "elite", trait: "armored", enemy: "x", killed: 3, size: 20, ready: false, fix: null })), "Armored: Claws do half");
ok(/Breath or Tail Swipe/.test(K.knockDetail({ stage: 80, cause: "elite", trait: "shielded", enemy: "x", killed: 0, size: 20, ready: false, fix: null })), "Shielded: break it with Breath or Tail Swipe");
const bossFell = { ...fell, lastKnock: { stage: 118, kills: 20 } };
const br = K.knockReason(bossFell);
ok(br && br.cause === "boss" && br.size === 1 && /boss/.test(K.knockHeadline(br)), `falling to the stage's last enemy: the boss (${br && br.enemy})`);
let gStage = 0; for (let st = 2; st < 300 && !gStage; st++) if (S.waveAt(st, 0, S.stageKills(st, 0, 1) - 1, 1).guardian) gStage = st;
const gr = K.knockReason({ ...fell, stage: gStage - 1, lastKnock: { stage: gStage, kills: S.stageKills(gStage, 0, 1) - 1 } });
ok(gr && gr.cause === "guardian" && /Zone Guardian/.test(K.knockHeadline(gr)), `a Zone Guardian (stage ${gStage}) is named as one`);

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
