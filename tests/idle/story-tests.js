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
  // Story beats between the chapters
  const B = loadTs("idleBeats");
  const zoneNames = new Set(); let badB = 0;
  for (const b of B.BEATS) {
    zoneNames.add(b.id);
    const ai = ids.indexOf(b.after), bi = ids.indexOf(b.before);
    if (ai < 0 || bi <= ai || b.zone < 0 || b.zone >= IDLE_CONFIG.zones.landmarks || !IDLE_CONFIG.floors.includes(b.floor)) badB++;
    for (const temperament of [null, ...IDLE_CONFIG.egg.temperamentOrder]) for (const destiny of [null, "hero", "demon"]) {
      const l = b.lines({ element: "fire", temperament, destiny });
      if (l.length < 2 || l.length > 5 || l.some((x) => !x.text || !(x.who in T.SPEAKER_NAME) || /undefined|${/.test(x.text))) badB++;
    }
  }
  ok(badB === 0 && zoneNames.size === B.BEATS.length && B.BEATS.length >= 18, `${B.BEATS.length} story beats, each 2-5 lines, between two chapters, at a real landmark`);
  const after = (ch) => ids.slice(0, ids.indexOf(ch) + 1);
  const drakeBase = { ...dragon(), story: { seen: after("drake"), destiny: null, beats: [] }, stats: { ...dragon().stats, guardiansBeaten: ["light:0", "water:0"] } };
  ok(B.dueBeat(drakeBase) === null, "no beat until its landmark's guardian falls");
  const g1 = { ...drakeBase, stats: { ...drakeBase.stats, guardiansBeaten: [...drakeBase.stats.guardiansBeaten, "water:1"] } };
  ok(B.dueBeat(g1)?.id === "tide-grizzle", "beating the Coral Reach guardian as a Drake: Grizzle turns up");
  const g1s = B.markBeatSeen(g1, "tide-grizzle");
  ok(B.dueBeat(g1s) === null && g1s.story.beats.join() === "tide-grizzle" && B.markBeatSeen(g1s, "tide-grizzle") === g1s, "a beat plays once");
  const two = { ...g1, stats: { ...g1.stats, guardiansBeaten: [...g1.stats.guardiansBeaten, "water:3"] } };
  ok(B.dueBeat(two).id === "tide-grizzle" && B.dueBeat(B.markBeatSeen(two, "tide-grizzle")).id === "tide-freed", "two at once play in story order");
  ok(B.dueBeat({ ...g1, story: { ...g1.story, seen: after("remember") } }) === null, "a beat's moment passes once the next chapter has played");
  ok(B.dueBeat({ ...g1, story: { ...g1.story, seen: after("gate") } }) === null, "and it never plays before its own chapter");
  ok(B.dueBeat({ ...g1, phase: "egg" }) === null, "beats play in the fight only");
  // A save from before beats: only the latest one, the rest filed
  const preBeat = { ...two, story: { seen: after("drake"), destiny: null } };
  ok(B.dueBeat(preBeat).id === "tide-freed", "an older save plays only the latest beat it has reached");
  const oldDone = B.markBeatSeen(preBeat, "tide-freed");
  ok(B.dueBeat(oldDone) === null && oldDone.story.beats.includes("tide-grizzle"), "...and files the ones before it");
  ok(S.createIdleState(0).story.beats.length === 0, "new saves start with an empty beat list");
  // Saved and cleaned
  ok(JSON.stringify(T.cleanStory({ seen: ["shell"], destiny: null, beats: ["tide-grizzle", "nope", 3, "tide-grizzle"] }).beats) === JSON.stringify(["tide-grizzle"]) && T.cleanStory({ seen: [], destiny: null }).beats === undefined, "beat lists are cleaned on load");
  // The destiny shapes the first beat in the dark
  const ally = (d) => B.BEATS.find((b) => b.id === "dark-ally").lines({ element: "fire", temperament: null, destiny: d }).map((l) => l.who);
  ok(ally("hero").includes("seraphine") && ally("demon").includes("vesper"), "your destiny's ally meets you in the dark");
  // Later lives: beats on reaching a form at a depth (landmarks come round again)
  const late = B.BEATS.filter((b) => b.reach);
  ok(late.length >= 12 && late.every((b) => ids.indexOf(b.after) >= ids.indexOf("memory")), `${late.length} beats in later lives, all after the first Rebirth`);
  const life2 = (over) => ({ ...dragon(), tier: 0, depth: 1, evolvePath: [], story: { seen: after("memory"), destiny: "hero", beats: [] }, stats: { ...dragon().stats, guardiansBeaten: [] }, ...over });
  ok(B.dueBeat(life2()) === null, "a new life starts quiet");
  ok(B.dueBeat(life2({ tier: 1, evolvePath: [0] }))?.id === "life2-grizzle", "a Drake again: Grizzle remembers you");
  ok(B.dueBeat(life2({ tier: 1, evolvePath: [0], story: { seen: after("heralds"), destiny: "hero", beats: [] } })) === null, "...but not once the next chapter has played");
  ok(B.dueBeat(life2({ tier: 1, evolvePath: [0], story: { seen: after("remember"), destiny: null, beats: [] } })) === null, "and never before the first Rebirth");
  const d4 = (destiny) => B.BEATS.find((b) => b.id === "d4-ally").lines({ element: "fire", temperament: null, destiny }).map((l) => l.who);
  ok(d4("hero").includes("seraphine") && d4("demon").includes("vesper"), "your destiny's ally warns you about the Nightmare Wyrm");
  ok(B.dueBeat(life2({ depth: 9, tier: 3, story: { seen: after("choice"), destiny: "hero", beats: B.BEATS.filter((b) => b.after === "choice" && b.id !== "d9-wyrm-freed").map((b) => b.id) } }))?.id === "d9-wyrm-freed", "deep lives: a hollow wyrm comes back");

  // Vesper isn't named before Two Offers
  const early = B.BEATS.filter((b) => ids.indexOf(b.before) <= ids.indexOf("offers"));
  ok(!early.some((b) => b.lines({ element: "fire", temperament: null, destiny: null }).some((l) => l.who === "vesper" || /Vesper/.test(l.text))), "Vesper stays a voice in the dark until Two Offers");

  // Loadout Gear Score
  const Gr = loadTs("idleGear");
  let g = { ...dragon(), forge: { ...Gr.createForge(), ore: 100 } };
  g = Gr.equipOffer(Gr.forgeGear(g, Math.random));
  const slot = Object.keys(g.gear)[0];
  ok(Gr.totalGearScore(g) === Gr.pieceGearScore(g.gear[slot], Gr.slotLevel(g, slot)) && Gr.totalGearScore(g) > 0, "loadout Gear Score adds up its pieces at their slot levels");
  ok(Gr.loadoutGearScore(g, 1) === Gr.totalGearScore(g), "a piece for an empty slot counts in every loadout");
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed", e.stack); process.exit(1); });
