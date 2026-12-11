// SpendWise frontend: HTML + JavaScript, memanggil backend lewat HTTP (fetch).
const $ = (s, r = document) => r.querySelector(s);
const view = $("#view");
let token = sessionStorage.getItem("sw_token");
let kategoriCache = [];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rupiah = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const bulanIni = () => new Date().toISOString().slice(0, 7);

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2200);
}

async function api(path, method = "GET", body) {
  const res = await fetch(window.API_BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && token) { logout(); throw new Error("Sesi berakhir, silakan masuk lagi"); }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Terjadi kesalahan");
  return data;
}

function logout() {
  token = null; sessionStorage.removeItem("sw_token"); location.hash = "#/login"; route();
}
$("#logout").onclick = logout;

// ---------- Router ----------
const routes = { "/login": Login, "/register": Register, "/dashboard": Dashboard, "/transaksi": Transaksi, "/kategori": Kategori, "/profil": Profil, "/tim": Tim };
async function route() {
  const path = location.hash.slice(1) || "/login";
  const publicPage = path === "/login" || path === "/register";
  if (!token && !publicPage && path !== "/tim") { location.hash = "#/login"; return; }
  if (token && publicPage) { location.hash = "#/dashboard"; return; }
  $("#topbar").hidden = publicPage || !token;
  document.querySelectorAll("#topbar nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + path));
  try { await (routes[path] || Login)(); } catch (e) { view.innerHTML = `<p class="msg-error">${esc(e.message)}</p>`; }
}
window.addEventListener("hashchange", route);

// ---------- Layar 1 & 2: Login, Register ----------
function Login() {
  view.innerHTML = `<form class="card auth" id="f">
    <h1>Masuk</h1><p>Catat uang masuk dan keluar dengan rapi.</p>
    <label for="email">Email</label><input id="email" type="email" required value="faril@mail.com" />
    <label for="pw">Password</label><input id="pw" type="password" required value="password123" />
    <p class="msg-error" id="err"></p>
    <button class="btn" style="width:100%">Masuk</button>
    <p>Belum punya akun? <a href="#/register">Daftar</a></p>
    <p><a href="#/tim">Lihat profil anggota kelompok</a></p></form>`;
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api("/auth/login", "POST", { email: $("#email").value, password: $("#pw").value });
      token = r.token; sessionStorage.setItem("sw_token", token); location.hash = "#/dashboard";
    } catch (x) { $("#err").textContent = x.message; }
  };
}

function Register() {
  view.innerHTML = `<form class="card auth" id="f">
    <h1>Daftar</h1><p>Buat akun SpendWise.</p>
    <label for="nama">Nama</label><input id="nama" required />
    <label for="email">Email</label><input id="email" type="email" required />
    <label for="pw">Password (min. 6 karakter)</label><input id="pw" type="password" minlength="6" required />
    <p class="msg-error" id="err"></p>
    <button class="btn" style="width:100%">Buat akun</button>
    <p>Sudah punya akun? <a href="#/login">Masuk</a></p></form>`;
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("/auth/register", "POST", { nama: $("#nama").value, email: $("#email").value, password: $("#pw").value });
      toast("Akun dibuat, silakan masuk"); location.hash = "#/login";
    } catch (x) { $("#err").textContent = x.message; }
  };
}

// ---------- Layar 3: Dashboard (ringkasan bulanan) ----------
async function Dashboard() {
  view.innerHTML = `<div class="head"><h1>Ringkasan bulanan</h1>
    <input type="month" id="bulan" value="${bulanIni()}" style="width:auto" aria-label="Bulan" /></div><div id="sum"></div>`;
  const load = async () => {
    const s = await api("/reports/summary?month=" + $("#bulan").value);
    const max = Math.max(1, ...s.pengeluaran_per_kategori.map((r) => r.total));
    $("#sum").innerHTML = `<div class="figures">
      <div class="card"><small>Pemasukan</small><span class="amount in">${rupiah(s.total_pemasukan)}</span></div>
      <div class="card"><small>Pengeluaran</small><span class="amount out">${rupiah(s.total_pengeluaran)}</span></div>
      <div class="card"><small>Saldo</small><span class="amount">${rupiah(s.saldo)}</span></div></div>
      <h2>Pengeluaran per kategori</h2><div class="card">${
        s.pengeluaran_per_kategori.length ? s.pengeluaran_per_kategori.map((r) => `
        <div class="bar-row"><div class="top"><span>${esc(r.nama)}</span><span class="amount">${rupiah(r.total)}</span></div>
        <div class="bar"><i style="width:${(r.total / max) * 100}%"></i></div></div>`).join("")
        : `<p class="empty">Belum ada pengeluaran bulan ini. Tambahkan di halaman Transaksi.</p>`}</div>`;
  };
  $("#bulan").onchange = load; await load();
}

// ---------- Layar 4 & 5: Transaksi + filter + form tambah/ubah ----------
async function Transaksi() {
  kategoriCache = await api("/categories");
  const opt = (sel) => kategoriCache.map((c) => `<option value="${c.id}" ${c.id == sel ? "selected" : ""}>${esc(c.nama)}</option>`).join("");
  view.innerHTML = `<div class="head"><h1>Transaksi</h1><button class="btn" id="add">+ Tambah</button></div>
    <div class="card"><div class="row">
      <div><label for="dari">Dari</label><input type="date" id="dari" /></div>
      <div><label for="sampai">Sampai</label><input type="date" id="sampai" /></div>
      <div><label for="ftipe">Tipe</label><select id="ftipe"><option value="">Semua</option><option value="pemasukan">Pemasukan</option><option value="pengeluaran">Pengeluaran</option></select></div>
      <div><label for="fkat">Kategori</label><select id="fkat"><option value="">Semua</option>${opt()}</select></div>
      <button class="btn ghost" id="reset">Reset</button></div></div>
    <div class="card table-wrap" id="list"></div>
    <dialog id="dlg"><form id="f" method="dialog"></form></dialog>`;

  const load = async () => {
    const q = new URLSearchParams();
    [["dari", "#dari"], ["sampai", "#sampai"], ["tipe", "#ftipe"], ["kategori_id", "#fkat"]].forEach(([k, s]) => $(s).value && q.set(k, $(s).value));
    const list = await api("/transactions?" + q);
    const nama = (id) => esc(kategoriCache.find((c) => c.id === id)?.nama || "-");
    $("#list").innerHTML = list.length ? `<table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Catatan</th><th>Jumlah</th><th></th></tr></thead><tbody>${
      list.map((t) => `<tr><td>${t.tanggal}</td><td>${nama(t.kategori_id)}</td><td>${esc(t.catatan)}</td>
        <td class="amount ${t.tipe === "pemasukan" ? "in" : "out"}">${t.tipe === "pemasukan" ? "+" : "-"}${rupiah(t.jumlah)}</td>
        <td class="actions"><button class="btn ghost small" data-e="${t.id}">Ubah</button> <button class="btn danger small" data-d="${t.id}">Hapus</button></td></tr>`).join("")
    }</tbody></table>` : `<p class="empty">Tidak ada transaksi yang cocok. Ubah filter atau tekan “+ Tambah”.</p>`;
    $("#list").querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => form(list.find((t) => t.id == b.dataset.e))));
    $("#list").querySelectorAll("[data-d]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Hapus transaksi ini?")) return;
      await api("/transactions/" + b.dataset.d, "DELETE"); toast("Transaksi dihapus"); load();
    }));
  };

  const form = (t = null) => {
    if (!kategoriCache.length) { toast("Buat kategori dulu di halaman Kategori"); return; }
    $("#f").innerHTML = `<h1>${t ? "Ubah" : "Tambah"} transaksi</h1>
      <label for="tipe">Tipe</label><select id="tipe"><option value="pengeluaran">Pengeluaran</option><option value="pemasukan">Pemasukan</option></select>
      <label for="kat">Kategori</label><select id="kat">${opt(t?.kategori_id)}</select>
      <label for="jml">Jumlah (Rp)</label><input id="jml" type="number" min="1" required value="${t?.jumlah ?? ""}" />
      <label for="tgl">Tanggal</label><input id="tgl" type="date" required value="${t?.tanggal ?? new Date().toISOString().slice(0, 10)}" />
      <label for="cat">Catatan</label><input id="cat" maxlength="200" value="${esc(t?.catatan)}" />
      <p class="msg-error" id="err"></p>
      <div class="row"><button class="btn" id="save" type="button">Simpan</button><button class="btn ghost" id="cancel" type="button">Batal</button></div>`;
    if (t) $("#tipe").value = t.tipe;
    $("#cancel").onclick = () => $("#dlg").close();
    $("#save").onclick = async () => {
      try {
        const body = { tipe: $("#tipe").value, kategori_id: +$("#kat").value, jumlah: +$("#jml").value, tanggal: $("#tgl").value, catatan: $("#cat").value };
        await api(t ? "/transactions/" + t.id : "/transactions", t ? "PUT" : "POST", body);
        $("#dlg").close(); toast("Transaksi disimpan"); load();
      } catch (x) { $("#err").textContent = x.message; }
    };
    $("#dlg").showModal();
  };

  $("#add").onclick = () => form();
  ["#dari", "#sampai", "#ftipe", "#fkat"].forEach((s) => ($(s).onchange = load));
  $("#reset").onclick = () => { ["#dari", "#sampai", "#ftipe", "#fkat"].forEach((s) => ($(s).value = "")); load(); };
  await load();
}

// ---------- Layar 6: Kategori ----------
async function Kategori() {
  view.innerHTML = `<h1>Kategori</h1>
    <form class="card row" id="f"><div><label for="nama">Nama kategori baru</label><input id="nama" required maxlength="40" /></div><button class="btn">Tambah</button></form>
    <p class="msg-error" id="err"></p><div class="card" id="list"></div>`;
  const load = async () => {
    const cats = await api("/categories");
    $("#list").innerHTML = cats.length ? `<table><tbody>${cats.map((c) => `<tr><td>${esc(c.nama)}</td>
      <td class="actions"><button class="btn ghost small" data-e="${c.id}">Ubah</button> <button class="btn danger small" data-d="${c.id}">Hapus</button></td></tr>`).join("")}</tbody></table>`
      : `<p class="empty">Belum ada kategori. Tambahkan yang pertama, misalnya “Makanan”.</p>`;
    const run = async (fn) => { try { await fn(); $("#err").textContent = ""; load(); } catch (x) { $("#err").textContent = x.message; } };
    $("#list").querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => {
      const c = cats.find((k) => k.id == b.dataset.e), n = prompt("Nama kategori:", c.nama);
      if (n && n.trim()) run(() => api("/categories/" + c.id, "PUT", { nama: n }));
    }));
    $("#list").querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => confirm("Hapus kategori ini?") && run(() => api("/categories/" + b.dataset.d, "DELETE"))));
  };
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/categories", "POST", { nama: $("#nama").value }); $("#nama").value = ""; $("#err").textContent = ""; load(); }
    catch (x) { $("#err").textContent = x.message; }
  };
  await load();
}

// ---------- Layar 7: Profil ----------
async function Profil() {
  const u = await api("/users/me");
  view.innerHTML = `<h1>Profil</h1><form class="card" id="f">
    <label for="nama">Nama</label><input id="nama" required value="${esc(u.nama)}" />
    <label for="email">Email</label><input id="email" type="email" required value="${esc(u.email)}" />
    <label for="pw">Password baru (kosongkan jika tidak diganti)</label><input id="pw" type="password" minlength="6" />
    <p class="msg-error" id="err"></p><button class="btn">Simpan perubahan</button></form>
    <div class="card"><h2 style="margin-top:0">Hapus akun</h2><p>Akun beserta semua kategori dan transaksinya akan dihapus permanen.</p>
    <button class="btn danger" id="del">Hapus akun saya</button></div>`;
  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const body = { nama: $("#nama").value, email: $("#email").value }; if ($("#pw").value) body.password = $("#pw").value;
      await api("/users/me", "PUT", body); toast("Profil diperbarui"); $("#err").textContent = "";
    } catch (x) { $("#err").textContent = x.message; }
  };
  $("#del").onclick = async () => {
    if (!confirm("Yakin hapus akun? Tindakan ini tidak bisa dibatalkan.")) return;
    await api("/users/me", "DELETE"); toast("Akun dihapus"); logout();
  };
}

// ---------- Halaman profil anggota (bisa dibuka tanpa login) ----------
function Tim() {
  view.innerHTML = `<div class="head"><div><h1>Tim SpendWise</h1><p>CAK3EAB3 - Kelompok 3</p></div>
    ${token ? "" : `<a href="#/login">Kembali ke halaman masuk</a>`}</div>
    <div class="team">${window.TEAM.map((m) => `<article class="card member">
      ${m.foto ? `<img class="avatar" src="${esc(m.foto)}" alt="Foto ${esc(m.nama)}" />`
        : `<div class="avatar" aria-hidden="true">${esc(m.nama.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase())}</div>`}
      <h2>${esc(m.nama)}</h2><p class="amount">${esc(m.nim)}</p></article>`).join("")}</div>`;
}

route();
