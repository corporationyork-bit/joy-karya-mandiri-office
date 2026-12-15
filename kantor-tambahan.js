p// Tambahan Kantor Joy Karya Mandiri: kotak Website + hasil otomatis di menu Tugas
(() => {
  const API = "https://qqqkvnzrzfwkqktwwxar.supabase.co/functions/v1/kantor-baca";
  const q = s => document.querySelector(s);
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const getKode = () => { try { return localStorage.getItem("kantor_kode") || ""; } catch { return ""; } };
  const setKode = v => { try { localStorage.setItem("kantor_kode", v); } catch {} };

  // Kotak Website
  const web = make("button");
  web.append("🌐", make("br"), "Website");
  web.style.gridColumn = "1 / -1";
  web.onclick = () => window.open("https://joy-karya-mandiri.vercel.app/", "_blank", "noopener");
  q(".boxes").append(web);

  // Hasil otomatis di bawah menu Tugas
  const tasks = q("#tasks");
  const awan = make("div");
  awan.hidden = true;
  tasks.after(awan);

  function formKode(pesan) {
    const card = make("div", "card");
    const input = make("input");
    input.type = "password";
    input.placeholder = "Tempel Kode Kantor";
    input.autocomplete = "off";
    const btn = make("button", "", "Hubungkan");
    btn.onclick = () => { setKode(input.value.trim()); muat(); };
    card.append(make("b", "", "Hasil otomatis"), make("p", "", pesan), input, btn);
    awan.replaceChildren(card);
  }

  async function muat() {
    if (!getKode()) return formKode("Masukkan kode sekali saja.");
    awan.replaceChildren(make("div", "card", "Memuat hasil otomatis..."));
    try {
      const r = await fetch(API, { headers: { "x-kantor": getKode() }, signal: AbortSignal.timeout(20000) });
      if (r.status === 401) return formKode("Kode salah. Coba tempel lagi.");
      if (!r.ok) throw Error();
      const data = await r.json();
      const kartu = data.map(t => {
        const c = make("div", "card");
        const salin = make("button", "alt", "Salin hasil");
        salin.onclick = () => navigator.clipboard.writeText(t.hasil).then(() => salin.textContent = "Tersalin");
        c.append(make("b", "", t.pekerja + ": " + t.judul), make("p", "", "Otomatis · " + t.tanggal), make("div", "msg", t.hasil), salin);
        return c;
      });
      awan.replaceChildren(make("h3", "", "Hasil otomatis"), ...(kartu.length ? kartu : [make("div", "card", "Belum ada hasil.")]));
    } catch {
      const card = make("div", "card", "Tidak bisa memuat. Cek internet. ");
      const ulang = make("button", "alt", "Coba lagi");
      ulang.onclick = muat;
      card.append(ulang);
      awan.replaceChildren(card);
    }
  }

  // Kotak Fokus hari ini
  const fokusBtn = make("button");
  fokusBtn.append("🎯", make("br"), "Fokus hari ini");
  fokusBtn.style.gridColumn = "1 / -1";
  q(".boxes").append(fokusBtn);

  const panel = make("div");
  panel.hidden = true;
  awan.after(panel);
  const VIEWS = ["office", "chat", "tasks", "asset", "katalog", "cust", "set"];
  const sembunyiLain = () => {
    VIEWS.forEach(i => { const e = document.getElementById(i); if (e) e.hidden = true; });
    awan.hidden = true;
    document.querySelectorAll("nav button").forEach(b => { if (b.dataset.v) b.className = "alt"; });
  };
  ["nav button", "[data-go]", "#rooms"].forEach(s => document.addEventListener("click", e => {
    if (e.target.closest(s)) panel.hidden = true;
  }, true));

  async function bukaFokus() {
    if (!getKode()) { alert("Buka menu Tugas dulu dan tempel Kode Kantor."); return; }
    sembunyiLain();
    panel.hidden = false;
    const kartu = make("div", "card");
    const isi = make("textarea");
    isi.rows = 4;
    isi.maxLength = 300;
    isi.placeholder = "Contoh: Mulai besok fokus promosi katalog online untuk warung makan.";
    const simpan = make("button", "", "Simpan fokus");
    const kabar = make("p");
    kartu.append(make("b", "", "Fokus hari ini"), make("p", "", "Arah kerja Direktur dan tim. Berlaku mulai jadwal otomatis berikutnya (jam 08.00 WIB)."), isi, simpan, kabar);
    panel.replaceChildren(kartu);
    try {
      const r = await fetch(API + "?fokus=1", { headers: { "x-kantor": getKode() }, signal: AbortSignal.timeout(20000) });
      if (r.ok) isi.value = (await r.json()).isi || "";
    } catch {}
    simpan.onclick = async () => {
      const teks = isi.value.trim();
      if (teks.length < 5) { kabar.textContent = "Tulis minimal 5 huruf."; return; }
      simpan.disabled = true;
      kabar.textContent = "Menyimpan...";
      try {
        const r = await fetch(API, { method: "POST", headers: { "x-kantor": getKode(), "Content-Type": "application/json" }, body: JSON.stringify({ fokus: teks }), signal: AbortSignal.timeout(20000) });
        kabar.textContent = r.ok ? "Tersimpan. Dipakai mulai jadwal berikutnya." : "Gagal menyimpan. Cek Kode Kantor.";
        if (r.ok) muatLog();
      } catch { kabar.textContent = "Gagal menyimpan. Cek internet."; }
      simpan.disabled = false;
    };
  }
  fokusBtn.onclick = bukaFokus;

  // Titik status di kanan menu: hijau berkedip hanya kalau ada hasil hari ini atau kemarin (WIB)
  const gaya = make("style");
  gaya.textContent = "#titik{margin-left:auto;align-self:center;width:18px;height:18px;padding:0;border-radius:50%;background:#9ca3af;flex:none}#titik.aktif{background:#16a34a;animation:kedip 1.2s infinite}#titik.mati{background:#dc2626}@keyframes kedip{50%{opacity:.25}}";
  document.head.append(gaya);
  const titik = make("button");
  titik.id = "titik";
  q("nav").append(titik);

  let info = "Belum terhubung. Buka Tugas lalu tempel Kode Kantor.";
  function tandai(kelas, teks) {
    titik.className = kelas;
    info = teks;
    titik.title = teks;
    titik.setAttribute("aria-label", teks);
  }
  titik.onclick = () => alert(info);

  // Log pergerakan: 5 baris terakhir di bawah kotak para pekerja
  const log = make("div", "card");
  log.style.cssText = "margin:10px 0 0;font-size:.85rem";
  q("#rooms").after(log);
  function catat(data) {
    const baris = (data || []).slice(0, 5).map(t => {
      const jam = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(t.dibuat));
      const b = make("div", "", jam + " · " + t.pekerja + ": " + t.judul);
      b.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:3px 0";
      return b;
    });
    log.replaceChildren(make("b", "", "Log pergerakan"), ...(baris.length ? baris : [make("div", "", "Belum ada data.")]));
  }
  catat();

  // Log pergerakan (6 baris terakhir) di halaman Kantor
  const kartuLog = make("div", "card");
  kartuLog.hidden = true;
  q(".profile").before(kartuLog);
  async function muatLog() {
    if (!getKode()) { kartuLog.hidden = true; return; }
    try {
      const r = await fetch(API + "?log=1", { headers: { "x-kantor": getKode() }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw Error();
      const baris = await r.json();
      const waktu = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
      kartuLog.replaceChildren(make("b", "", "Log kantor"), ...baris.map(b => {
        const p = make("p", "", waktu.format(new Date(b.waktu)) + " · " + b.pesan);
        p.style.cssText = "font-size:.85rem;margin-top:4px;word-break:break-word";
        return p;
      }));
      kartuLog.hidden = false;
    } catch { kartuLog.hidden = true; }
  }

  const hari = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(ms);
  async function cek() {
    muatLog();
    if (!getKode()) return tandai("", "Belum terhubung. Buka Tugas lalu tempel Kode Kantor.");
    try {
      const r = await fetch(API, { headers: { "x-kantor": getKode() }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw Error();
      const data = await r.json();
      catat(data);
      const terakhir = data[0]?.tanggal;
      if (terakhir && terakhir >= hari(Date.now() - 86400000)) tandai("aktif", "Otomatisasi aktif. Hasil terakhir: " + terakhir);
      else tandai("mati", "Tidak ada hasil baru. Hasil terakhir: " + (terakhir || "belum ada"));
    } catch {
      tandai("", "Status tidak bisa dicek. Periksa internet atau Kode Kantor.");
    }
  }
  cek();
  setInterval(() => { if (!document.hidden) cek(); }, 600000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) cek(); });
  awan.addEventListener("click", e => { if (e.target.textContent === "Hubungkan") cek(); });

  new MutationObserver(() => {
    if (awan.hidden !== tasks.hidden) {
      awan.hidden = tasks.hidden;
      if (!awan.hidden) muat();
    }
  }).observe(tasks, { attributes: true, attributeFilter: ["hidden"] });
})();
