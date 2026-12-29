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
const S = loadTs("idleState"), C = loadTs("saveCode"), { MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const st = { ...S.createIdleState(0), phase: "fight", element: "dark", tier: 3, stage: 41, depth: 2, gold: 123456.5, soulfire: 3, starscale: 9,
  companions: { fire: 30, water: 12 }, relics: { umbralEye: 2, sunstoneFang: 1 }, equippedRelics: ["umbralEye"], achievements: ["kills100", "stage10"], seenHints: ["firstFight"],
  stats: { ...S.createStats(0), kills: 4321, bestStage: 60 } };
const code = C.encodeSave(st);
ok(code.startsWith("IDRG1-") && /^[A-Za-z0-9+/=-]+$/.test(code), `code is one plain line (${code.length} chars)`);
const r = C.decodeSave(code);
ok(r.ok && r.state.tier === 3 && r.state.stage === 41 && r.state.depth === 2 && r.state.gold === 123456.5 && r.state.companions.fire === 30 && r.state.relics.umbralEye === 2 && r.state.achievements.length === 2 && r.state.stats.kills === 4321 && r.state.element === "dark", "round trip keeps the save");
ok(r.ok && Math.abs(r.state.lastSeenAt - Date.now()) < 5000, "lastSeenAt stamped at export time");
const spaced = code.slice(0, 40) + "\n  " + code.slice(40, 90) + " " + code.slice(90);
ok(C.decodeSave(spaced).ok, "line breaks and spaces from pasting are ignored");
ok(!C.decodeSave(code.slice(0, -20)).ok, "cut-short code rejected");
const flipped = code.slice(0, 30) + (code[30] === "A" ? "B" : "A") + code.slice(31);
const fr = C.decodeSave(flipped); ok(!fr.ok && /damaged/.test(fr.error), "one changed character rejected (checksum)");
ok(!C.decodeSave("hello world").ok && /isn't a Reborn as a Dragon/.test(C.decodeSave("hello").error), "random text rejected with a clear message");
// Valid checksum but bad contents
const forge = (obj) => { const body = Buffer.from(JSON.stringify(obj)).toString("base64"); let h = 0x811c9dc5; for (let i = 0; i < body.length; i++) { h ^= body.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return `IDRG1-${body}-${h.toString(16).padStart(8, "0")}`; };
ok(!C.decodeSave(forge({ ...st, tier: 99 })).ok, "impossible tier rejected");
ok(!C.decodeSave(forge({ ...st, gold: -5 })).ok, "negative gold rejected");
ok(!C.decodeSave(forge({ ...st, element: "plasma" })).ok, "unknown element rejected");
ok(!C.decodeSave(forge([1, 2])).ok && !C.decodeSave(forge({ version: 9 })).ok, "non-save JSON rejected");
// Old-format (v1) save inside a code still migrates
const v1 = C.decodeSave(forge({ version: 1, tier: 3, stage: 5, gold: 10, soulfire: 2, upgrades: { claws: 1, quickening: 0, plunder: 0 }, lastSeenAt: 0, enemyDamageTaken: 0, attackTimer: 0, essence: 0, essenceEarned: 0, goldEarnedThisRun: 0 }));
ok(v1.ok && v1.state.tier === 2 && v1.state.element === "fire", "v1 save in a code migrates");
// Old save without achievements gets them on import
const older = { ...st }; delete older.achievements; delete older.seenHints;
const o = C.decodeSave(forge(older)); ok(o.ok && o.state.achievements.includes("kills1000"), "older save credited achievements on import");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
