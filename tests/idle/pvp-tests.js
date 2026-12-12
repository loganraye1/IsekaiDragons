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
const S = loadTs("idleState"), C = loadTs("idleCombat"), store = loadTs("idleStorage"), { IDLE_CONFIG } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const P = loadTs("idlePvp");
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const up = (o) => ({ ...S.createIdleState(0).upgrades, ...o });
const dragon = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", tier: 1, evolvePath: [0], stage: 60, upgrades: up({ claws: 80, tail: 40, breath: 30, ferocity: 20, scales: 30 }), ...over });
(async () => {
  const a = P.snapshotOf(dragon());
  ok(a && a.hp > 0 && a.claw > 0 && a.breath > 0 && a.power > 0 && a.form.length > 0, `snapshot (power ${a.power.toExponential(2)}, hp ${a.hp.toExponential(2)}, claw ${a.claw.toExponential(2)})`);
  ok(P.snapshotOf({ ...S.createIdleState(0), element: null }) === null, "no snapshot before an egg");
  const r1 = P.simulateBattle(a, a, 42), r2 = P.simulateBattle(a, a, 42);
  ok(JSON.stringify(r1) === JSON.stringify(r2), "same seed, same fight");
  ok(r1.turns >= 14 && r1.turns <= 26, `mirror fight takes about ${IDLE_CONFIG.arena.targetTurns} turns each (${r1.turns} turns)`);
  ok(r1.events.filter((e) => !e.combo).every((e, k, arr) => k === 0 || e.side !== arr[k - 1].side), "the dragons take turns");
  const fast = { ...a, interval: a.interval / 2 }, sf = P.speedFactors(fast, a);
  ok(P.simulateBattle(fast, a, 3).first === 0 && P.simulateBattle(a, fast, 3).first === 1 && sf[0] > 1 && sf[1] < 1, "the faster dragon goes first, and its turns hit harder");
  const tank = { ...a, hp: a.hp * 20 }, weak = { ...a, claw: a.claw / 30, tail: a.tail / 30, breath: a.breath / 30 };
  for (const [x, y, label] of [[tank, a, "tank"], [weak, a, "weak"], [a, a, "mirror"]]) {
    let t = 0; for (let i = 1; i <= 60; i++) t += P.simulateBattle(x, y, i).turns;
    ok(t / 60 <= 2 * IDLE_CONFIG.arena.maxTurns && t / 60 >= 6, `fight length stays sensible (${label}: ${(t / 60).toFixed(1)} turns)`);
  }
  ok(r1.events.filter((e) => e.side === 0 && !e.combo).map((e) => e.kind).slice(0, 4).join() === "claw,claw,tail,breath" && r1.events[0].kind !== "breath", "Claws charge the Breath: it fires on the 4th turn, never first");
  let w = 0; for (let i = 1; i <= 400; i++) if (P.simulateBattle(a, a, i).winner === 0) w++;
  ok(w > 150 && w < 250, `mirror matches are even (${w}/400)`);
  const strong = P.snapshotOf(dragon({ upgrades: up({ claws: 110, tail: 55, breath: 45, ferocity: 25, scales: 40 }) }));
  const wc = P.winChance(strong, a, 200);
  ok(wc > 0.75, `stronger dragon (power x${(strong.power / a.power).toFixed(2)}) wins ${Math.round(wc * 100)}%`);
  ok(P.winChance(a, strong, 200) < 0.25, "and the weaker one usually loses");
  // Elements: water beats fire
  const water = P.snapshotOf(dragon({ element: "water" })), fire = P.snapshotOf(dragon());
  ok(P.matchup(water, fire).own && P.matchup(water, fire).damage > 1 && !P.matchup(fire, water).own, "Water's element edge over Fire");
  ok(water.freeze > 0 && fire.freeze === 0, "Water's Freeze holds back the foe's damage");
  const spirited = P.snapshotOf(dragon({ element: "earth", companions: { water: 40 } }));
  ok(near(P.matchup(spirited, fire).damage, 1 + 40 * IDLE_CONFIG.spirits.advantagePerLevel) && P.matchup(spirited, fire).guard > 0, "the spirit that beats their element adds damage and guard");
  // Server data checked
  ok(P.readSnapshot({ ...a, hp: "x" }) === null && P.readSnapshot({ ...a, element: "plasma" }) === null && P.readSnapshot(null) === null, "bad snapshots refused");
  const capped = P.readSnapshot({ ...a, dodge: 5, name: "<b>Evil</b>!!" + "x".repeat(40) });
  ok(capped && capped.dodge === IDLE_CONFIG.gear.caps.dodge && capped.name.length <= IDLE_CONFIG.arena.nameMax && !capped.name.includes("<"), `snapshots clamped and names cleaned (${capped && capped.name})`);
  // Fights refill, trophies, glory, shop
  const t0 = 1e12, st = { ...dragon(), arena: P.createArena(t0) };
  let x = st; for (let i = 0; i < 5; i++) x = P.spendFight(x, t0);
  ok(x.arena.fights === 0 && P.spendFight(x, t0) === null, "5 fights, then none");
  ok(P.arenaNow(x, t0 + 2 * 3600e3 + 1).fights === 1 && P.arenaNow(x, t0 + 100 * 3600e3).fights === 5, "one fight back every 2 hours, up to 5");
  const ch = P.trophyChange(500, 500);
  ok(ch.win === 16 && ch.loss === 16 && P.trophyChange(500, 900).win > 25 && P.trophyChange(500, 100).win === IDLE_CONFIG.arena.minGain, "Elo trophies");
  const rec = P.recordFight(st, true, 100, t0);
  ok(rec.delta === 16 && rec.state.arena.trophies === 116 && rec.state.arena.glory === 10 && rec.state.arena.wins === 1, "a win: trophies and glory");
  const lose = P.recordFight({ ...st, arena: { ...st.arena, trophies: 1 } }, false, 100, t0);
  ok(lose.state.arena.trophies === 0 && lose.state.arena.losses === 1, "trophies never go below 0");
  // Weekly ladder, tournament rewards, titles
  {
    const srv = P.applyServerRecord(st, { trophies: 420, wins: 3, losses: 1, season: "2026-W50" }, t0);
    ok(srv.arena.trophies === 420 && srv.arena.best >= 420 && srv.arena.wins === 3 && srv.arena.season === "2026-W50", "the server's trophies win");
    const base2 = { ...srv, spiritEssence: 1, forge: srv.forge ?? { ore: 0 } };
    const cl = P.claimLadder(base2, "2026-W49", 600, t0);
    const pay = IDLE_CONFIG.arena.ranks.find((r) => r.name === "Platinum");
    ok(cl.spiritEssence === 1 + pay.essence && cl.forge.ore === (base2.forge.ore ?? 0) + pay.ore && cl.arena.ladderClaimed === "2026-W49", "ladder reward by final tier (Platinum)");
    ok(cl.arena.title === "Platinum · Week 49" && cl.arena.titles.includes("Platinum · Week 49"), "the week's title, shown");
    ok(P.claimLadder(cl, "2026-W49", 600, t0) === cl, "claimed once");
    const tr = P.tournamentReward(3, true), cfg = IDLE_CONFIG.arena.tournament;
    ok(tr.essence === cfg.reward.essence + 3 * cfg.perWin.essence + cfg.championBonus.essence, "champion reward");
    const ct = P.claimTournament(cl, "T2026-12-07", 3, "champion", t0);
    ok(ct.arena.title === "Tournament Champion · 2026-12-07" && ct.arena.tournamentClaimed === "T2026-12-07" && P.claimTournament(ct, "T2026-12-07", 3, "champion", t0) === ct, "champion title, claimed once");
    ok(P.claimTournament(cl, "T2026-12-07", 0, null, t0).arena.title === cl.arena.title, "no title for an early exit");
    ok(P.setTitle(ct, "", t0).arena.title === "" && P.setTitle(ct, "Platinum · Week 49", t0).arena.title === "Platinum · Week 49" && P.setTitle(ct, "Made up", t0) === ct, "pick only earned titles");
    const snapT = P.snapshotOf(ct);
    ok(snapT && snapT.title === "Tournament Champion · 2026-12-07" && P.readSnapshot(snapT).title === snapT.title && P.readSnapshot({ ...snapT, title: "<b>x</b>" }).title === "bxb", "titles ride on the snapshot, cleaned");
    const cy = P.tournamentCycle(Date.UTC(2026, 11, 22, 5));
    ok(cy.id === "T2026-12-21" && cy.bracketAt === Date.UTC(2026, 11, 28) && cy.roundOpens(3) === Date.UTC(2027, 0, 1) && cy.signupOpen, "tournament schedule (every 14 days)");
    ok(P.weekLabel("2026-W50") === "Week 50" && P.matchSeed(7) === P.matchSeed(7) && P.matchSeed(7) !== P.matchSeed(8), "labels and match seeds");
    ok(JSON.stringify(P.cleanArena(JSON.parse(JSON.stringify(ct.arena)), t0).titles) === JSON.stringify(ct.arena.titles) && P.cleanArena(ct.arena, t0).title === ct.arena.title, "titles saved and loaded");
  }
  ok(P.rankOf(0).name === "Bronze" && P.rankOf(400).name === "Gold" && P.rankOf(9999).next === null, "ranks");
  const rich = { ...st, arena: { ...st.arena, glory: 40 }, spiritEssence: 2 };
  const b1 = P.arenaBuy(rich, "essence", t0);
  ok(b1.spiritEssence === 3 && b1.arena.glory === 25 && P.arenaBuy({ ...rich, arena: { ...rich.arena, glory: 1 } }, "essence", t0).spiritEssence === 2, "glory buys essence");
  ok(P.arenaBuy(rich, "fight", t0).arena.fights === 6, "glory buys an extra fight");
  // Kept through Evolve; saved and loaded
  const ev = S.evolve({ ...rich, goldEarnedThisRun: 1e40, stage: 999, stats: { ...rich.stats, fightSeconds: 1e7 } }, Math.random);
  ok(ev.tier === 2 && ev.arena && ev.arena.glory === 40, "arena record kept through Evolve");
  ok(JSON.stringify(P.cleanArena({ trophies: -5, glory: "x", fights: 3, refillAt: 9e15, name: "Hi<>" }, t0)) === JSON.stringify({ name: "Hi", trophies: 0, best: 100, glory: 0, wins: 0, losses: 0, fights: 3, refillAt: t0, titles: [], title: "" }), "saved arena cleaned");
  ok(!P.arenaUnlocked({ ...S.createIdleState(0), tier: 0 }) && P.arenaUnlocked(dragon()), "opens with the first Evolve");
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})();
