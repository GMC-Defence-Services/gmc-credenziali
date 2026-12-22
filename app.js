import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  setPersistence, browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, getDocs, doc, setDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// >>> SOSTITUISCI CON IL TUO firebaseConfig (stesso di gmc-hub / gmc-contacts) <<<
const firebaseConfig = {
  apiKey: "AIzaSyCq9ZiemTK1Xfw8VK14Rompuf2iCu_bJcg",
  authDomain: "gmc-flash-briefing.firebaseapp.com",
  projectId: "gmc-flash-briefing",
  storageBucket: "gmc-flash-briefing.firebasestorage.app",
  messagingSenderId: "978730957450",
  appId: "1:978730957450:web:7f9a909a0f324a2e848b73",
  measurementId: "G-MJM4D7C5XN"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const COL_NAME = "gmc_credentials";

let allItems = [];
let activeCat = "TUTTI";
const revealedIds = new Set();

const $ = (id) => document.getElementById(id);
const esc = (s = "") => String(s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

setPersistence(auth, browserSessionPersistence);

onAuthStateChanged(auth, async (user) => {
  if (user) {
    $("login-view").classList.add("hidden");
    $("app-view").classList.remove("hidden");
    await loadData();
  } else {
    $("app-view").classList.add("hidden");
    $("login-view").classList.remove("hidden");
    allItems = [];
  }
});

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("login-email").value.trim(), $("login-password").value);
  } catch (err) {
    $("login-error").textContent = "Accesso negato: verifica email e password.";
  }
});

$("btn-logout").addEventListener("click", () => signOut(auth));

async function loadData() {
  $("status-bar").textContent = "Caricamento credenziali...";
  try {
    const snap = await getDocs(collection(db, COL_NAME));
    allItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.id.localeCompare(b.id));
    renderPills();
    renderCards();
  } catch (err) {
    $("status-bar").textContent = "Errore di lettura (permessi insufficienti o config errata).";
  }
}

function renderPills() {
  const cats = ["TUTTI", ...new Set(allItems.map((i) => i.category).filter(Boolean))];
  $("category-pills").innerHTML = cats.map((c) =>
    `<button class="pill ${c === activeCat ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`
  ).join("");
  $("category-pills").querySelectorAll(".pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCat = btn.dataset.cat;
      renderPills();
      renderCards();
    });
  });
}

function renderCards() {
  const q = $("search-input").value.trim().toLowerCase();
  const filtered = allItems.filter((i) => {
    if (activeCat !== "TUTTI" && i.category !== activeCat) return false;
    if (!q) return true;
    return [i.id, i.name, i.category, i.scope, i.username, i.notes]
      .some((f) => String(f || "").toLowerCase().includes(q));
  });

  $("status-bar").textContent = `Visualizzate ${filtered.length} su ${allItems.length} credenziali`;
  $("cards-grid").innerHTML = filtered.map((i) => {
    const isRev = revealedIds.has(i.id);
    const pwdDisplay = i.password ? (isRev ? esc(i.password) : "••••••••••") : "—";
    return `
      <article class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">${esc(i.name)}</h3>
            <div class="card-meta">${esc(i.id)} · ${esc(i.category)} ${i.scope ? "· " + esc(i.scope) : ""}</div>
          </div>
          <span class="badge ${i.status === "ATTIVO" ? "badge-attivo" : ""}">${esc(i.status || "ATTIVO")}</span>
        </div>
        <div class="field-row">
          <span class="field-val">${esc(i.username || "—")}</span>
          ${i.username ? `<button class="btn-mini" data-copy="${esc(i.username)}">Copia User</button>` : ""}
        </div>
        <div class="field-row">
          <span class="field-val">${pwdDisplay}</span>
          <div style="display:flex;gap:4px">
            ${i.password ? `<button class="btn-mini" data-toggle="${esc(i.id)}">${isRev ? "Nascondi" : "Mostra"}</button>` : ""}
            ${i.password ? `<button class="btn-mini" data-copy="${esc(i.password)}">Copia Pwd</button>` : ""}
          </div>
        </div>
        ${i.twoFaNote ? `<div class="card-meta" style="margin-top:6px">2FA: ${esc(i.twoFaNote)}</div>` : ""}
        ${i.notes ? `<div class="card-meta" style="margin-top:4px">${esc(i.notes)}</div>` : ""}
        <div class="card-actions">
          ${i.url ? `<a class="btn-mini" style="text-decoration:none" href="${esc(i.url)}" target="_blank" rel="noopener">Apri Portale</a>` : ""}
          <button class="btn-mini" data-edit="${esc(i.id)}">Modifica</button>
          <button class="btn-mini btn-danger" data-del="${esc(i.id)}">Elimina</button>
        </div>
      </article>`;
  }).join("");

  $("cards-grid").querySelectorAll("[data-copy]").forEach((b) =>
    b.addEventListener("click", () => {
      navigator.clipboard.writeText(b.dataset.copy);
      const old = b.textContent;
      b.textContent = "Copiato!";
      setTimeout(() => (b.textContent = old), 1200);
    })
  );
  $("cards-grid").querySelectorAll("[data-toggle]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = b.dataset.toggle;
      revealedIds.has(id) ? revealedIds.delete(id) : revealedIds.add(id);
      renderCards();
    })
  );
  $("cards-grid").querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => openModal(allItems.find((x) => x.id === b.dataset.edit)))
  );
  $("cards-grid").querySelectorAll("[data-del]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm(`Eliminare ${b.dataset.del}?`)) return;
      await deleteDoc(doc(db, COL_NAME, b.dataset.del));
      await loadData();
    })
  );
}

$("search-input").addEventListener("input", renderCards);

// Modale CRUD
function openModal(item = null) {
  $("modal-title").textContent = item ? `Modifica ${item.id}` : "Nuova Credenziale";
  $("f-id-orig").value = item?.id || "";
  $("f-id").value = item?.id || `CRED-${String(allItems.length + 1).padStart(3, "0")}`;
  $("f-id").disabled = Boolean(item);
  $("f-category").value = item?.category || "Email / PEC";
  $("f-name").value = item?.name || "";
  $("f-scope").value = item?.scope || "";
  $("f-url").value = item?.url || "";
  $("f-username").value = item?.username || "";
  $("f-password").value = item?.password || "";
  $("f-twofa").value = item?.twoFaNote || "";
  $("f-status").value = item?.status || "ATTIVO";
  $("f-updated").value = item?.updatedAt || new Date().toISOString().slice(0, 10);
  $("f-notes").value = item?.notes || "";
  $("modal-overlay").classList.remove("hidden");
}

$("btn-new").addEventListener("click", () => openModal(null));
$("btn-cancel").addEventListener("click", () => $("modal-overlay").classList.add("hidden"));

$("cred-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = $("f-id").value.trim();
  const payload = {
    id,
    category: $("f-category").value,
    name: $("f-name").value.trim(),
    scope: $("f-scope").value.trim(),
    url: $("f-url").value.trim(),
    username: $("f-username").value.trim(),
    password: $("f-password").value,
    twoFaNote: $("f-twofa").value.trim(),
    status: $("f-status").value,
    updatedAt: $("f-updated").value,
    notes: $("f-notes").value.trim(),
  };
  await setDoc(doc(db, COL_NAME, id), payload);
  $("modal-overlay").classList.add("hidden");
  await loadData();
});

// Importazione rapida da JSON
$("import-json").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const records = JSON.parse(await file.text());
    if (!Array.isArray(records)) throw new Error("Formato non valido");
    if (!confirm(`Importare ${records.length} record in Firestore?`)) return;
    $("status-bar").textContent = "Importazione in corso...";
    for (const r of records) {
      if (r.id) await setDoc(doc(db, COL_NAME, r.id), r);
    }
    await loadData();
    alert(`Importati ${records.length} record!`);
  } catch (err) {
    alert("Errore importazione: " + err.message);
  } finally {
    e.target.value = "";
  }
});
