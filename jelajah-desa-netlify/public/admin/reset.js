"use strict";
/* Halaman tujuan tautan "lupa password" dari email. Supabase otomatis membaca token di URL
   dan membuat sesi sementara bertipe recovery; di sini pengguna menetapkan password baru. */
(async function () {
  const { sb, esc } = window.JD;
  const $ = s => document.querySelector(s);
  const show = (t, type = "danger") => { $("#msg").innerHTML = `<div class="alert alert-${type} py-2" role="alert">${esc(t)}</div>`; };
  const invalid = () => { $("#wait").hidden = true; $("#form").hidden = true; show("Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru lewat halaman login (Lupa password?)."); };

  if (!sb) { $("#wait").hidden = true; return show("Supabase belum dikonfigurasi. Isi public/js/config.js."); }

  // Catat dulu sebelum library membersihkan URL
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const looksRecovery = hash.get("type") === "recovery";
  if (hash.get("error") || hash.get("error_code")) return invalid();

  let recovery = false;
  sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY") recovery = true; });
  const { data: { session } } = await sb.auth.getSession(); // menunggu library selesai membaca token di URL
  if (!session || !(recovery || looksRecovery)) return invalid();

  $("#wait").hidden = true; $("#form").hidden = false; $("#np").focus();

  $("#form").onsubmit = async e => {
    e.preventDefault();
    const np = $("#np").value, np2 = $("#np2").value;
    if (np.length < 10) return show("Password minimal 10 karakter.");
    if (np !== np2) return show("Konfirmasi password tidak sama.");
    const btn = $("#go"); btn.disabled = true;
    try {
      const { error } = await sb.auth.updateUser({ password: np });
      if (error) {
        show(/different|same/i.test(error.message || "") ? "Password baru harus berbeda dari password lama." :
             /weak|short|at least/i.test(error.message || "") ? "Password terlalu lemah. Gunakan kombinasi huruf dan angka." :
             "Password belum dapat diubah. Minta tautan baru lalu coba lagi.");
        btn.disabled = false; return;
      }
      await sb.auth.signOut();
      location.replace("login.html?r=1");
    } catch (err) { show("Tidak dapat menghubungi server. Coba lagi."); btn.disabled = false; }
  };
})();
