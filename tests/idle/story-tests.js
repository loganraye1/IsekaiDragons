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
const T = loadTs("idleStory"), H = loadTs("idleHints"), EV = loadTs("idleEvents");
(async () => {
  const ids = T.CHAPTERS.map((c) => c.id);
  ok(ids.length === 12 && new Set(ids).size === 12, "12 chapters");
  // Every chapter has a script, for every element / temperament / destiny
  let bad = 0;
  for (const id of ids) for (const element of IDLE_CONFIG.egg.elements) for (const temperament of [null, ...IDLE_CONFIG.egg.temperamentOrder]) for (const destiny of [null, "hero", "demon"]) {
    const lines = T.chapterLines(id, { element, temperament, destiny });
    if (!lines.length || lines.some((l) => !l.text || !(l.who in T.SPEAKER_NAME) || /undefined|\$\{/.test(l.text))) bad++;
  }
  ok(bad === 0, "every chapter has lines for every element, temperament and destiny");
  ok(T.chapterLines("drake", { element: "water", temperament: "guardian", destiny: null }).some((l) => l.who === "maren"), "a Guardian meets Ser Maren as a Drake");
  ok(!T.chapterLines("drake", { element: "water", temperament: "striker", destiny: null }).some((l) => l.who === "maren"), "a Striker finds her camp burned instead");
  ok(T.chapterLines("drake", { element: "earth", temperament: null, destiny: null })[0].text.includes("stone"), "the element shows in the text (first stone)");
  const echo = (d) => T.chapterLines("nightmare", { element: "fire", temperament: null, destiny: d }).find((l) => l.who === "echo").text;
  ok(echo("hero").includes("thread") && echo("demon").includes("Command") && echo(null).includes("which way"), "the Elder Wyrm's echo speaks to your destiny");
  ok(T.chapterLines("choice", { element: "fire", temperament: null, destiny: "demon" }).some((l) => l.text.includes("focused")), "the Demon Lord ending");
  // Unlocks in order
  const egg = S.createIdleState(0);
  ok(T.dueChapter(egg) === null && egg.story.seen.length === 0, "nothing at the egg; new saves start with an empty journal");
  let s = S.hatch(S.setTemperament(S.chooseEgg(egg, "fire"), "guardian"));
  ok(T.dueChapter(s)?.id === "shell", "hatching: The Cracked Shell");
  s = T.markChapterSeen(s, "shell");
  ok(T.dueChapter(s) === null && T.chapterUnlocked(s, "shell"), "seen once, then in the Journal");
  ok(T.markChapterSeen(s, "shell") === s && T.markChapterSeen(s, "bogus") === s, "marking twice or a bad id changes nothing");
  s = { ...s, stats: { ...s.stats, guardiansBeaten: ["light:0"] } };
  ok(T.dueChapter(s)?.id === "gate", "first Zone Guardian: The Warden's Gate");
  s = T.markChapterSeen(s, "gate");
  const ev = S.evolve({ ...s, stage: 120, goldEarnedThisRun: 1e40, stats: { ...s.stats, fightSeconds: 1e7 } }, Math.random);
  ok(ev.tier === 1 && T.dueChapter(ev)?.id === "drake", "first Evolve: The Drake Wakes");
  ok(ev.story.seen.includes("gate"), "Evolve keeps the journal");
  // Ancient: the destiny
  let a = { ...ev, tier: 4, story: { seen: ["shell", "gate", "drake", "remember", "rises"], destiny: null } };
  ok(T.dueChapter(a)?.id === "offers" && T.canChooseDestiny(a), "Ancient: Two Offers, and the destiny can be chosen");
  ok(!T.canChooseDestiny({ ...a, tier: 3 }), "not before Ancient");
  a = T.chooseDestiny(a, "hero", 1000);
  ok(a.story.destiny === "hero" && a.arena.title === "Hero of the Vault" && a.cosmetics.auras.includes("hero") && a.cosmetics.aura === "hero", "Hero: destiny, title and aura (worn)");
  ok(T.chooseDestiny(a, "demon", 1000) === a, "can't switch mid-life (temperament set)");
  ok(T.chooseDestiny(a, "nope", 1000) === a, "unknown destiny refused");
  ok(near(S.statBonus(a, "hp") - S.statBonus({ ...a, story: { ...a.story, destiny: null } }, "hp"), 0.2), "Hero: +20% HP bonus");
  const dem = { ...a, story: { ...a.story, destiny: "demon" } };
  ok(S.clawDamage(dem) > S.clawDamage({ ...a, story: { ...a.story, destiny: null } }) * 1.11, "Demon Lord: +12% damage");
  ok(EV.auraColor("hero") === IDLE_CONFIG.story.destinies.hero.color && EV.auraName("demon") === "Demon Lord aura", "destiny auras have a color and a name");
  const evented = T.chooseDestiny({ ...a, story: { ...a.story, destiny: null }, cosmetics: { auras: ["frostfall"], aura: "frostfall" } }, "demon", 1);
  ok(evented.cosmetics.aura === "frostfall" && evented.cosmetics.auras.includes("demon"), "an event aura you're wearing stays on");
  // Rebirth: kept, and switchable while choosing the temperament
  const rb = S.rebirth({ ...a, stage: 999, goldEarnedThisRun: 1e300, story: { seen: ids.slice(0, 6), destiny: "hero" } }, Math.random);
  ok(rb.depth === 1 && rb.story.destiny === "hero" && rb.temperament === null, "Rebirth keeps the destiny");
  ok(T.dueChapter(rb)?.id === "memory", "first Rebirth: The Memory Cycle");
  const sw = T.chooseDestiny(rb, "demon", 2);
  ok(sw.story.destiny === "demon" && sw.cosmetics.aura === "demon" && sw.arena.titles.includes("Hero of the Vault") && sw.arena.title === "Demon Lord of the Rift", "switch at the start of a new life (both titles kept, new aura worn)");
  ok(T.chooseDestiny(S.setTemperament(sw, "mystic"), "hero", 3).story.destiny === "demon", "locked again once the temperament is picked");
  // Depth chapters
  const deep = (depth) => T.dueChapter({ ...rb, depth, story: { seen: ids.filter((i) => !["heralds", "voidnest", "nightmare", "choice", "epilogue"].includes(i)), destiny: "hero" } })?.id;
  ok(deep(2) === "heralds" && deep(3) === "heralds" && deep(1) === undefined, "depth 2: The Herald's Net");
  const deepAll = { ...rb, depth: 12, story: { seen: ids.slice(0, 7), destiny: "hero" } };
  const order = []; let x = deepAll; for (let k = 0; k < 10 && T.dueChapter(x); k++) { order.push(T.dueChapter(x).id); x = T.markChapterSeen(x, T.dueChapter(x).id); }
  ok(order.join() === "heralds,voidnest,nightmare,choice,epilogue", "deeper chapters come in order: " + order.join());
  // Saves
  stored = JSON.stringify({ ...a, version: 2 });
  const l = await store.loadIdleState();
  ok(l.story.destiny === "hero" && l.story.seen.length === a.story.seen.length && l.cosmetics.aura === "hero", "journal, destiny and destiny aura saved and loaded");
  const old = { ...dragon(), tier: 4, depth: 2, stats: { ...dragon().stats, rebirths: 2, guardiansBeaten: ["light:0"] }, seenHints: ["kindleHello"] };
  delete old.story;
  stored = JSON.stringify({ ...old, version: 2 });
  const o = await store.loadIdleState();
  ok(o.story && !o.story.seen.includes("offers") && ["shell", "gate", "drake", "memory", "heralds"].every((i) => o.story.seen.includes(i)) && !o.story.seen.includes("voidnest"), "old save: passed chapters go to the Journal, Two Offers still plays");
  ok(T.dueChapter(o)?.id === "offers" && T.canChooseDestiny(o), "so a veteran picks a destiny");
  const newbie = { ...dragon(), tier: 0, evolvePath: [], stats: { ...dragon().stats, guardiansBeaten: [] }, seenHints: ["kindleHello"] };
  delete newbie.story;
  stored = JSON.stringify({ ...newbie, version: 2 });
  const nb = await store.loadIdleState();
  ok(nb.story.seen.join() === "shell" && T.dueChapter(nb) === null, "old early save: just the first chapter filed, the rest still to come");
  stored = JSON.stringify({ ...a, version: 2, story: { seen: ["shell", "x", "shell"], destiny: "villain" }, cosmetics: { auras: ["hero", "fake"], aura: "fake" } });
  const cl = await store.loadIdleState();
  ok(cl.story.seen.join() === "shell" && cl.story.destiny === null && cl.cosmetics.auras.join() === "hero" && cl.cosmetics.aura === "", "bad story and aura data cleaned");
  // Forge news at the end of the chapters that raise the Forge's rarity
  const lastLine = (id) => { const l = T.chapterLines(id, { element: "fire", temperament: null, destiny: null }); return l[l.length - 1]; };
  ok(lastLine("gate").who === "kindle" && lastLine("gate").text.includes("Uncommon") && lastLine("drake").text.includes("Rare") && lastLine("rises").text.includes("Legendary") && lastLine("memory").text.includes("Mythic"), "Kindle announces each new Forge rarity");
  ok(!lastLine("shell").text.includes("Forge") && !lastLine("offers").text.includes("Forge"), "other chapters don't");
  // Loadout Gear Score
  const Gr = loadTs("idleGear");
  let g = { ...dragon(), forge: { ...Gr.createForge(), ore: 100 } };
  g = Gr.equipOffer(Gr.forgeGear(g, Math.random));
  const slot = Object.keys(g.gear)[0];
  ok(Gr.totalGearScore(g) === Gr.pieceGearScore(g.gear[slot], Gr.slotLevel(g, slot)) && Gr.totalGearScore(g) > 0, "loadout Gear Score adds up its pieces at their slot levels");
  ok(Gr.loadoutGearScore(g, 1) === Gr.totalGearScore(g), "a piece for an empty slot counts in every loadout");
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed", e.stack); process.exit(1); });
