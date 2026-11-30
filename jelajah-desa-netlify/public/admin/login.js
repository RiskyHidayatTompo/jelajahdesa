"use strict";
(async function () {
  const { sb, esc } = window.JD;
  const $ = s => document.querySelector(s);
  const show = (t, type = "danger") => { $("#msg").innerHTML = `<div class="alert alert-${type} py-2" role="alert">${esc(t)}</div>`; };

  $("#tg").onclick = function () {
    const p = $("#pw"), s = p.type === "password";
    p.type = s ? "text" : "password";
    this.innerHTML = `<i class="bi bi-eye${s ? "-slash" : ""}"></i>`;
    this.setAttribute("aria-label", s ? "Sembunyikan password" : "Tampilkan password");
  };

  if (!sb) { show("Supabase belum dikonfigurasi. Isi public/js/config.js."); $("#form").hidden = true; return; }

  async function adminRow(userId) {
    const { data } = await sb.from("admins").select("*").eq("id", userId).maybeSingle();
    return data && data.is_active ? data : null;
  }

  // Sudah login? Tampilkan pilihan (sama seperti login.php lama)
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    const a = await adminRow(session.user.id);
    if (a) {
      $("#who").textContent = a.username; $("#already").hidden = false; $("#form").hidden = true;
      $("#switch").onclick = async () => { await sb.auth.signOut(); location.reload(); };
    } else await sb.auth.signOut();
  }
  if (new URLSearchParams(location.search).has("e")) show("Akun Anda tidak terdaftar sebagai admin aktif.");
  if (new URLSearchParams(location.search).has("r")) show("Password berhasil diubah. Silakan login dengan password baru.", "success");

  // ----- Lupa password -----
  const swap = forgot => { $("#form").hidden = forgot; $("#forgot").hidden = !forgot; $("#msg").innerHTML = ""; if (forgot) $("#femail").value = $("#email").value; };
  $("#forgotLink").onclick = e => { e.preventDefault(); swap(true); $("#femail").focus(); };
  $("#backLogin").onclick = e => { e.preventDefault(); swap(false); };
  $("#forgot").onsubmit = async e => {
    e.preventDefault();
    const email = $("#femail").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return show("Masukkan alamat email yang valid.");
    const btn = $("#fgo"); btn.disabled = true;
    try {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL("reset.html", location.href).href });
      if (error && (error.status === 429 || /rate|too many|seconds/i.test(error.message || ""))) {
        show("Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.");
      } else if (error) {
        show("Permintaan belum dapat diproses. Coba lagi beberapa saat lagi.");
      } else {
        // Pesan sama untuk email terdaftar maupun tidak, agar orang luar tidak bisa menebak akun admin.
        show("Jika email tersebut terdaftar, tautan untuk membuat password baru sudah dikirim. Periksa kotak masuk dan folder spam.", "success");
        let s = 60; btn.textContent = `Kirim ulang dalam ${s} dtk`;
        const t = setInterval(() => { s--; if (s <= 0) { clearInterval(t); btn.disabled = false; btn.textContent = "Kirim tautan reset"; } else btn.textContent = `Kirim ulang dalam ${s} dtk`; }, 1000);
        return;
      }
    } catch (err) { show("Tidak dapat menghubungi server. Coba lagi."); }
    btn.disabled = false;
  };

  $("#form").onsubmit = async e => {
    e.preventDefault();
    const email = $("#email").value.trim(), password = $("#pw").value;
    if (!email || !password) return show("Email dan password wajib diisi.");
    const btn = $("#go"); btn.disabled = true;
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        show(/rate|too many/i.test(error.message) ? "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." : "Email atau password salah.");
        return;
      }
      const a = await adminRow(data.user.id);
      if (!a) { await sb.auth.signOut(); return show("Akun ini tidak terdaftar sebagai admin aktif."); }
      await sb.from("admins").update({ last_login: new Date().toISOString() }).eq("id", a.id);
      await sb.from("activity_logs").insert({ admin_id: a.id, admin_name: a.username, action: "Login berhasil" });
      location.href = "index.html";
    } catch (err) { show("Tidak dapat menghubungi server. Coba lagi."); }
    finally { btn.disabled = false; }
  };
})();
