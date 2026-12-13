// Madari on Firebase: provides the window.madari.use() storage API the app uses,
// backed by Firebase Auth (email + password) and Firestore with an offline cache.
// Each app doc is stored as a JSON string at users/{uid}/docs/{name} -> {json, at}.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, setDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Firebase Hosting serves this project's own settings here, so no settings file is kept in the project.
// No top-level await: window.madari below must exist before the app's own script runs.
let auth, fs;
const booted = (async () => {
  const r = await fetch("/__/firebase/init.json"); if (!r.ok) throw new Error("init.json " + r.status);
  const app = initializeApp(await r.json());
  auth = getAuth(app);
  fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
})();
booted.catch(e => { console.error(e); const p = document.createElement("p"); p.style.cssText = "padding:24px;text-align:center"; p.textContent = "ما قدر الموقع يتصل بـFirebase. تأكد من النت وحدّث الصفحة."; document.body.prepend(p); });

const report = e => { console.error(e); window.dispatchEvent(new CustomEvent("madari-sync-error", { detail: e?.code || e?.message || String(e) })); };
const unpack = s => {
  const exists = s.exists();
  let data = null;
  if (exists) { try { data = JSON.parse(s.data().json); } catch { data = null; } }
  return { exists: exists && data != null, data: () => data };
};
// A doc missing from this device's cache is NOT proof it does not exist: treating it as empty would let the app
// write defaults over real data. Trust "missing" offline only after the server has said so once on this device.
const missKey = ref => "madari-missing:" + ref.path;
const markMissing = (ref, miss) => { try { miss ? localStorage.setItem(missKey(ref), "1") : localStorage.removeItem(missKey(ref)); } catch {} };
const knownMissing = ref => { try { return localStorage.getItem(missKey(ref)) === "1"; } catch { return false; } };
function wrap(ref){
  return {
    async get(){
      try { const s = await getDoc(ref); if (!s.metadata.fromCache) markMissing(ref, !s.exists()); return unpack(s); }
      catch(e){ if (e?.code === "unavailable" && knownMissing(ref)) return { exists: false, data: () => null }; throw e; }
    },
    // resolves at once: the write lands in the local cache now and reaches the server when online
    set(data){ markMissing(ref, false); setDoc(ref, { json: JSON.stringify(data), at: Date.now() }).catch(report); return Promise.resolve(); },
    delete(){ deleteDoc(ref).catch(report); return Promise.resolve(); },
    onSnapshot(cb, err){ let last; return onSnapshot(ref, { includeMetadataChanges: true }, s => {
      if (!s.metadata.fromCache) markMissing(ref, !s.exists());
      else if (!s.exists() && !knownMissing(ref)) return; // wait for the server
      const now = s.exists() ? s.data().json : null; if (now === last) return; last = now; // metadata-only change
      cb(unpack(s));
    }, e => { report(e); err?.(e); }); },
  };
}
const db = {
  collection(path){ const uid = String(path).split("/").pop(); return { doc: name => wrap(doc(fs, "users", uid, "docs", name)) }; },
};

// ---- sign-in -------------------------------------------------------------
let currentUser = null;
const userReady = booted.then(() => new Promise(resolve => {
  let shown = null;
  onAuthStateChanged(auth, u => {
    if (u) { currentUser = u; shown?.remove(); shown = null; resolve(u); }
    else if (!shown) shown = loginScreen();
  });
}));
function loginScreen(){
  const box = document.createElement("div");
  box.id = "fbLogin";
  box.innerHTML = `
    <form class="card" style="max-width:360px;margin:12vh auto;display:grid;gap:10px">
      <h2 style="margin:0">مداري</h2>
      <div class="muted">سجّل دخولك عشان توصل لبياناتك من أي جهاز.</div>
      <input id="fbEmail" type="email" autocomplete="username" placeholder="الإيميل" dir="ltr" required aria-label="الإيميل">
      <input id="fbPass" type="password" autocomplete="current-password" placeholder="كلمة المرور" dir="ltr" required aria-label="كلمة المرور">
      <button class="btn" type="submit">دخول</button>
      <button class="btn ghost small" type="button" id="fbReset">نسيت كلمة المرور</button>
      <div id="fbMsg" class="muted" role="status"></div>
    </form>`;
  box.style.cssText = "position:fixed;inset:0;z-index:100;background:var(--bg);overflow:auto;padding:16px";
  document.body.append(box);
  const msg = t => { box.querySelector("#fbMsg").textContent = t; };
  box.querySelector("form").addEventListener("submit", async e => {
    e.preventDefault(); msg("لحظة…");
    try { await signInWithEmailAndPassword(auth, box.querySelector("#fbEmail").value.trim(), box.querySelector("#fbPass").value); }
    catch(err){ msg(/invalid|wrong|not-found|credential/.test(err.code || "") ? "الإيميل أو كلمة المرور غلط." : /network/.test(err.code || "") ? "ما فيه نت. أول دخول يحتاج نت." : "ما قدرت أدخلك: " + (err.code || err.message)); }
  });
  box.querySelector("#fbReset").addEventListener("click", async () => {
    const em = box.querySelector("#fbEmail").value.trim(); if (!em) return msg("اكتب إيميلك أول.");
    try { await sendPasswordResetEmail(auth, em); msg("أرسلت لك رابط تغيير كلمة المرور على الإيميل."); } catch(err){ msg("ما قدرت: " + (err.code || err.message)); }
  });
  return box;
}

// ---- the window.madari the app expects -------------------------------------
const downloads = {
  async save({ filename, data }){
    const blob = data instanceof Blob ? data : new Blob([data], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return {};
  },
};
const user = { id: async () => (await userReady).uid, me: async () => ({ id: (await userReady).uid }) };
window.madari = { use: async name => name === "db" ? (await userReady, db) : name === "user" ? user : name === "downloads" ? downloads : null };
window.madariSite = { signOut: () => signOut(auth).then(() => location.reload()), email: () => currentUser?.email || "" };

// offline app shell
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.error));
