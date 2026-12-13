process.chdir(process.argv[2]);
process.env.EXPO_PUBLIC_SUPABASE_URL = "https://fake.supabase.test";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const dir = path.join(process.cwd(), "src", "idle");
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };

// ---- A fake Supabase (auth + the cloud_saves table, with its row rules) ----
const srv = { users: {}, tokens: {}, refresh: {}, rows: {}, n: 0, confirmEmail: false, down: false, refreshDown: false };
function issue(uid) { const a = "at" + ++srv.n, r = "rt" + srv.n; srv.tokens[a] = uid; srv.refresh[r] = uid; return { access_token: a, refresh_token: r, expires_in: 3600, user: { id: uid, email: srv.users[uid].email } }; }
const reply = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => (body === undefined ? "" : JSON.stringify(body)) });
global.fetch = async (url, init = {}) => {
  if (srv.down) throw new Error("network down");
  const u = new URL(url), body = init.body ? JSON.parse(init.body) : {};
  const auth = (init.headers || {}).Authorization, uid = auth ? srv.tokens[auth.slice(7)] : null;
  if (u.pathname === "/auth/v1/signup") { const id = "user-" + ++srv.n; srv.users[id] = { email: null }; return reply(200, issue(id)); }
  if (u.pathname === "/auth/v1/token") {
    const g = u.searchParams.get("grant_type");
    if (g === "refresh_token") { if (srv.refreshDown) throw new Error("network down"); const id = srv.refresh[body.refresh_token]; return id ? reply(200, issue(id)) : reply(400, { msg: "Invalid Refresh Token" }); }
    const id = Object.keys(srv.users).find((k) => srv.users[k].email === body.email && srv.users[k].password === body.password);
    return id ? reply(200, issue(id)) : reply(400, { error_description: "Invalid login credentials" });
  }
  if (u.pathname === "/auth/v1/user" && init.method === "PUT") {
    if (!uid) return reply(401, {});
    if (srv.confirmEmail) return reply(200, { id: uid, email: "", new_email: body.email });
    srv.users[uid] = { email: body.email, password: body.password }; return reply(200, { id: uid, email: body.email });
  }
  if (u.pathname === "/rest/v1/rpc/delete_my_account") {
    if (srv.noDelete) return reply(404, { code: "PGRST202" });
    if (!uid) return reply(401, {});
    delete srv.users[uid]; delete srv.rows[uid];
    for (const k of Object.keys(srv.tokens)) if (srv.tokens[k] === uid) delete srv.tokens[k];
    for (const k of Object.keys(srv.refresh)) if (srv.refresh[k] === uid) delete srv.refresh[k];
    return reply(204, undefined);
  }
  if (u.pathname === "/rest/v1/cloud_saves") {
    if (!uid) return reply(401, {});
    const q = (k) => (u.searchParams.get(k) || "").replace(/^eq\./, "");
    const method = init.method || "GET";
    if (method === "GET") { const id = q("user_id"); return reply(200, id === uid && srv.rows[id] ? [srv.rows[id]] : []); }
    if (method === "POST") { if (body.user_id !== uid) return reply(403, {}); if (srv.rows[uid]) return reply(409, {}); srv.rows[uid] = { ...body }; return reply(201, undefined); }
    if (method === "PATCH") { const id = q("user_id"), rev = Number(q("revision")); const r = srv.rows[id]; if (id !== uid || !r || r.revision !== rev) return reply(200, []); srv.rows[id] = { ...r, ...body }; return reply(200, [{ revision: body.revision }]); }
  }
  return reply(404, {});
};

// ---- Each "device" gets its own storage and its own copy of the modules ----
function device() {
  const store = {}, cache = {};
  const asyncStub = { __esModule: true, default: { getItem: async (k) => (k in store ? store[k] : null), setItem: async (k, v) => { store[k] = v; }, removeItem: async (k) => { delete store[k]; } } };
  const rn = { Platform: { OS: "ios" } };
  function loadTs(n) { if (cache[n]) return cache[n].exports; const f = path.join(dir, n + ".ts");
    const { outputText } = ts.transpileModule(fs.readFileSync(f, "utf8"), { compilerOptions: { module: 1, target: 7, esModuleInterop: true } });
    const m = new Module(f); cache[n] = m;
    m.require = (r) => (r.startsWith("./") ? loadTs(r.slice(2)) : r === "../content" ? loadTs("../content") : r === "@react-native-async-storage/async-storage" ? asyncStub : r === "react-native" ? rn : require(r));
    m._compile(outputText, f); return m.exports; }
  return { S: loadTs("idleState"), cloud: loadTs("cloudSave"), sb: loadTs("supabaseClient"), store };
}

(async () => {
  const A = device();
  let a = { ...A.S.createIdleState(1e12), phase: "fight", element: "fire", tier: 1, stage: 40, lastSeenAt: 1e12 };
  let r = await A.cloud.backup(a);
  const uidA = A.sb.currentAccount().userId;
  ok(r.ok && srv.rows[uidA].revision === 1 && srv.rows[uidA].save.stage === 40 && srv.rows[uidA].device === "iPhone", "first backup creates the cloud save (revision 1)");
  r = await A.cloud.backup(a);
  ok(r.ok && srv.rows[uidA].revision === 1, "nothing played since: no upload");
  a = { ...a, stage: 45, lastSeenAt: a.lastSeenAt + 60000 };
  r = await A.cloud.backup(a);
  ok(r.ok && srv.rows[uidA].revision === 2 && srv.rows[uidA].save.stage === 45, "played: uploads revision 2");
  ok((await A.cloud.startupChoice(a)).use === "local", "relaunch, cloud unchanged: play the device save");

  // Email
  srv.confirmEmail = true;
  let err = null; try { await A.sb.addEmail("dragon@example.com", "secret1"); } catch (e) { err = e.message; }
  ok(err && /Confirm email/.test(err), "with email confirmation on: a clear message to turn it off");
  srv.confirmEmail = false;
  await A.sb.addEmail("dragon@example.com", "secret1");
  ok(A.sb.currentAccount().userId === uidA && A.sb.currentAccount().email === "dragon@example.com", "email added to the same account (same id, same save)");

  // A second device signs in
  const B = device();
  err = null; try { await B.sb.signInWithEmail("dragon@example.com", "nope"); } catch (e) { err = e.message; }
  ok(err === "Wrong email or password", "wrong password: a plain message");
  await B.sb.signInWithEmail("dragon@example.com", "secret1");
  ok(B.sb.currentAccount().userId === uidA, "signed in on device B as the same player");
  const ch = await B.cloud.startupChoice(null);
  ok(ch.use === "cloud" && ch.cloud.state.stage === 45 && ch.cloud.summary.form.length > 0, "a new device with no save takes the cloud save");
  await B.cloud.adoptCloud(ch.cloud);
  let b = ch.cloud.state;

  // Both play: the second upload is refused, then the player picks
  a = { ...a, stage: 50, lastSeenAt: a.lastSeenAt + 120000 };
  b = { ...b, stage: 47, lastSeenAt: b.lastSeenAt + 90000 };
  r = await A.cloud.backup(a);
  ok(r.ok && srv.rows[uidA].revision === 3, "device A backs up (revision 3)");
  r = await B.cloud.backup(b);
  ok(!r.ok && r.conflict && r.conflict.state.stage === 50 && srv.rows[uidA].save.stage === 50, "device B's upload is refused: it would overwrite A's newer save");
  r = await B.cloud.backup(b, true);
  ok(r.ok && srv.rows[uidA].revision === 4 && srv.rows[uidA].save.stage === 47, "B keeps its own (forced): revision 4");
  const chA = await A.cloud.startupChoice(a);
  ok(chA.use === "cloud", "A relaunches unplayed since its backup: just takes the newer cloud save");
  const chA2 = await A.cloud.startupChoice({ ...a, lastSeenAt: a.lastSeenAt + 5000 });
  ok(chA2.use === "ask" && chA2.cloud.state.stage === 47, "A played too: asks which to keep");

  // Signing in to an account that has a save, from a device with its own
  const C = device();
  let cst = { ...C.S.createIdleState(2e12), phase: "fight", element: "water", stage: 12, lastSeenAt: 2e12 };
  await C.cloud.backup(cst);
  const guest = C.sb.currentAccount().userId;
  await C.sb.signInWithEmail("dragon@example.com", "secret1");
  r = await C.cloud.backup({ ...cst, lastSeenAt: cst.lastSeenAt + 1000 });
  ok(guest !== uidA && !r.ok && r.conflict, "after signing in, the guest save never silently overwrites the account's save");

  // Offline and lost sessions
  srv.down = true;
  ok((await A.cloud.startupChoice(a)).use === "local", "offline at launch: play the device save");
  r = await A.cloud.backup({ ...a, lastSeenAt: a.lastSeenAt + 999999 });
  ok(!r.ok && r.error, "offline backup: an error, nothing lost");
  srv.down = false;
  const users0 = Object.keys(srv.users).length;
  const D = device();
  await D.cloud.backup({ ...D.S.createIdleState(3e12), phase: "fight", element: "dark", lastSeenAt: 3e12 });
  const dUid = D.sb.currentAccount().userId;
  // Force the session stale, then the refresh fails on the network: no new player
  const sess = JSON.parse(D.store["isekai-dragons/arena-session"]);
  const D2 = device(); Object.assign(D2.store, D.store, { "isekai-dragons/arena-session": JSON.stringify({ ...sess, expiresAt: 0 }) });
  srv.refreshDown = true;
  err = null; try { await D2.sb.signedIn(); } catch (e) { err = e.message; }
  ok(err && Object.keys(srv.users).length === users0 + 1, "a failed refresh (offline) never creates a new player");
  srv.refreshDown = false;
  const s2 = await D2.sb.signedIn();
  ok(s2.userId === dUid, "back online: the same player");
  // An email account whose refresh token is gone must sign in again, not become a guest
  const E = device(); Object.assign(E.store, { "isekai-dragons/arena-session": JSON.stringify({ access: "x", refresh: "gone", expiresAt: 0, userId: uidA, email: "dragon@example.com" }) });
  err = null; try { await E.sb.signedIn(); } catch (e) { err = e.message; }
  ok(err && /sign in again/.test(err), "an email account with an expired session is asked to sign in, never replaced by a guest");

  // Deleting the account (Apple requires it in the app)
  const F = device();
  await F.cloud.backup({ ...F.S.createIdleState(4e12), phase: "fight", element: "water", stage: 30, lastSeenAt: 4e12 });
  const fUid = F.sb.currentAccount().userId;
  srv.noDelete = true;
  err = null; try { await F.sb.deleteAccount(); } catch (e) { err = e.message; }
  ok(err && /isn't set up/.test(err) && srv.users[fUid] && F.sb.currentAccount(), "deletion not set up on the server: a clear message, nothing forgotten here");
  srv.noDelete = false;
  await F.sb.deleteAccount(); await F.cloud.forgetCloud();
  ok(!srv.users[fUid] && !srv.rows[fUid], "deleting the account removes it and its cloud save from the server");
  ok(!F.sb.currentAccount() && !F.store["isekai-dragons/arena-session"] && !F.store["isekai-dragons/cloud-meta"], "and this device forgets the session and the backup record");
  r = await F.cloud.backup({ ...F.S.createIdleState(5e12), phase: "fight", element: "light", lastSeenAt: 5e12 });
  ok(r.ok && F.sb.currentAccount().userId !== fUid, "the next backup starts a brand-new guest account");

  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed:", e.stack); process.exit(1); });
