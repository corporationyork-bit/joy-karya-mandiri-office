// Tambahan Kantor Joy Karya Mandiri: kotak Website + hasil otomatis di menu Tugas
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

  new MutationObserver(() => {
    if (awan.hidden !== tasks.hidden) {
      awan.hidden = tasks.hidden;
      if (!awan.hidden) muat();
    }
  }).observe(tasks, { attributes: true, attributeFilter: ["hidden"] });
})();
