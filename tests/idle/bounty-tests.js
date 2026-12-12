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
const S = loadTs("idleState"), B = loadTs("idleBounties"), store = loadTs("idleStorage"), H = loadTs("idleHints"), { MAX_TIER } = loadTs("idleConfig");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const up = { ...S.createIdleState(0).upgrades, claws: 30, tail: 10, breath: 6, ferocity: 5 };
// Bounties open with the first Evolve (idleUnlocks): these dragons have evolved once.
const fight = (over = {}) => ({ ...S.createIdleState(0), phase: "fight", element: "fire", upgrades: up, stage: 10, tier: 1, ...over });
(async () => {
  ok(B.refreshBounties(S.createIdleState(0)).bounties.length === 0, "no bounties before hatching");
  let st = B.refreshBounties(fight());
  const kinds = st.bounties.map((b) => b.kind);
  ok(st.bounties.length === 3 && new Set(kinds).size === 3 && !kinds.includes("abilities"), "3 different bounties, no ability bounty without abilities: " + kinds.join(","));
  ok(B.refreshBounties(st) === st, "refresh is a no-op when full");
  const again = B.refreshBounties(fight());
  ok(JSON.stringify(again.bounties) === JSON.stringify(st.bounties), "rolls are repeatable from the seed");
  // Progress from counters
  const killsSlot = { kind: "kills", target: 150, base: st.stats.kills };
  st = { ...st, bounties: [killsSlot, st.bounties[1], st.bounties[2]] };
  ok(B.bountyProgress(st, killsSlot) === 0 && !B.bountyDone(st, killsSlot), "fresh bounty at 0");
  st = S.advance(st, 600).state;
  ok(B.bountyDone(st, st.bounties[0]) && B.claimableBounties(st) >= 1, `kills bounty done after fighting (${st.stats.kills} kills)`);
  // Claim
  const reward = B.bountyReward(st, st.bounties[0]);
  const rate = B.idleGoldRate(st);
  ok(near(reward, rate * 120), "reward = 120 s of idle gold rate");
  const claimed = B.claimBounty(st, 0);
  ok(near(claimed.gold, st.gold + reward) && near(claimed.goldEarnedThisRun, st.goldEarnedThisRun + reward) && claimed.stats.bountiesClaimed === 1, "claim pays gold toward Evolve");
  ok(claimed.bounties[0].kind === null && near(claimed.bounties[0].readyAt, st.stats.fightSeconds + 600), "slot waits 10 minutes");
  ok(B.claimBounty(claimed, 0) === claimed, "can't claim twice");
  ok(B.refreshBounties(claimed) === claimed, "no refill before the wait ends");
  const later = B.refreshBounties(S.advance(claimed, 601).state);
  ok(later.bounties[0].kind !== null && later.bounties.map((b) => b.kind).filter((k, i, a) => a.indexOf(k) === i).length === 3, "refills after the wait, no duplicate kind");
  // Gold bounty isn't advanced by another bounty's reward
  const g = { ...st, bounties: [st.bounties[0], { kind: "gold", target: 1e30, base: st.stats.goldEarned }, st.bounties[2]] };
  const gc = B.claimBounty(g, 0);
  ok(B.bountyProgress(gc, gc.bounties[1]) === 0, "a reward doesn't count toward a gold bounty");
  // Counters
  const bought = S.buyUpgrade({ ...st, gold: 1e12 }, "claws", 5);
  ok(bought.stats.levelsBought === (st.stats.levelsBought ?? 0) + 5, "buying levels counts");
  const ab = S.triggerAbility({ ...st, abilities: S.unlockAbilities({}, 1) }, "frenzy");
  ok(ab.stats.abilityUses === 1, "using an ability counts");
  ok(B.refreshBounties(fight({ abilities: S.unlockAbilities({}, 3), bountySeed: 0 })).bounties.length === 3, "ability bounties can roll once unlocked");
  // Kept through Evolve and Rebirth
  const ev = S.evolve({ ...claimed, goldEarnedThisRun: 1e20, stage: 999 }, () => 0.3, 0);
  ok(JSON.stringify(ev.bounties) === JSON.stringify(claimed.bounties) && ev.bountySeed === claimed.bountySeed, "Evolve keeps bounties");
  const rb = S.rebirth({ ...claimed, tier: MAX_TIER, stage: 999 }, () => 0.3);
  ok(JSON.stringify(rb.bounties) === JSON.stringify(claimed.bounties), "Rebirth keeps bounties");
  // Saves
  stored = JSON.stringify({ ...claimed, version: 2 });
  const l = await store.loadIdleState();
  ok(JSON.stringify(l.bounties) === JSON.stringify(claimed.bounties) && l.bountySeed === claimed.bountySeed, "bounties survive save/load");
  stored = JSON.stringify({ ...claimed, version: 2, bounties: [{ kind: "nope", target: 1, base: 0 }, { kind: "kills", target: -3, base: 0 }] });
  ok((await store.loadIdleState()).bounties.length === 0, "bad slots dropped (refilled later)");
  // Tip
  const tipState = { ...st, seenHints: H.HINTS.map((h) => h.id).filter((id) => id !== "firstBounty") };
  ok(H.dueHint(tipState)?.id === "firstBounty", "bounty tip when one is claimable");
  console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
})();
