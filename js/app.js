/* Al Firdaus Learning Centre - sistem pengurusan pusat tahfiz
   Pelanggan statik (tanpa pembinaan) + Supabase (Auth, Postgres, RLS). */
(() => {
  'use strict';

  const cfg = window.APP_CONFIG;
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
  const app = document.getElementById('app');
  // Portal ditetapkan oleh pusat/index.html atau ibubapa/index.html. Tiada = halaman pilihan portal.
  const PORTAL = window.PORTAL || null;
  const PORTAL_INFO = {
    pusat: { title: 'Portal Pihak Pusat', path: 'pusat/', sub: 'Untuk pentadbir dan ustaz / ustazah' },
    ibubapa: { title: 'Portal Ibu Bapa', path: 'ibubapa/', sub: 'Pantau hafazan, kehadiran dan yuran anak' }
  };
  const portalUrl = (k) => new URL(PORTAL_INFO[k].path, document.baseURI).href;

  /* ---------- Utiliti ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => isoDate(new Date());
  const monthStart = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };
  const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const shiftMonth = (s, n) => { const d = parseDate(s); d.setMonth(d.getMonth() + n); return monthStart(d); };
  const fmtDate = (s, o = { day: 'numeric', month: 'short' }) => parseDate(s).toLocaleDateString('ms-MY', o);
  const fmtMonth = (s) => parseDate(s).toLocaleDateString('ms-MY', { month: 'long', year: 'numeric' });
  const rm = (n) => 'RM ' + Number(n || 0).toLocaleString('ms-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sum = (a, f) => a.reduce((t, x) => t + Number(f(x) || 0), 0);
  const byId = (list, id) => list.find((x) => x.id === id);
  const hijri = () => {
    try { return new Intl.DateTimeFormat('ms-MY-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); }
    catch { return ''; }
  };
  const localDay = (ts) => isoDate(new Date(ts)); // timestamptz -> tarikh waktu tempatan (bukan UTC)
  const ageOf = (dob) => (dob ? Math.floor((Date.now() - parseDate(dob).getTime()) / 31557600000) : null);

  const SURAH = ['Al-Fatihah', 'Al-Baqarah', 'Ali Imran', "An-Nisa'", "Al-Ma'idah", "Al-An'am", "Al-A'raf", 'Al-Anfal', 'At-Taubah', 'Yunus', 'Hud', 'Yusuf', "Ar-Ra'd", 'Ibrahim', 'Al-Hijr', 'An-Nahl', "Al-Isra'", 'Al-Kahf', 'Maryam', 'Taha', "Al-Anbiya'", 'Al-Hajj', "Al-Mu'minun", 'An-Nur', 'Al-Furqan', "Asy-Syu'ara'", 'An-Naml', 'Al-Qasas', "Al-'Ankabut", 'Ar-Rum', 'Luqman', 'As-Sajdah', 'Al-Ahzab', "Saba'", 'Fatir', 'Yasin', 'As-Saffat', 'Sad', 'Az-Zumar', 'Ghafir', 'Fussilat', 'Asy-Syura', 'Az-Zukhruf', 'Ad-Dukhan', 'Al-Jathiyah', 'Al-Ahqaf', 'Muhammad', 'Al-Fath', 'Al-Hujurat', 'Qaf', 'Az-Zariyat', 'At-Tur', 'An-Najm', 'Al-Qamar', 'Ar-Rahman', "Al-Waqi'ah", 'Al-Hadid', 'Al-Mujadalah', 'Al-Hasyr', 'Al-Mumtahanah', 'As-Saff', "Al-Jumu'ah", 'Al-Munafiqun', 'At-Taghabun', 'At-Talaq', 'At-Tahrim', 'Al-Mulk', 'Al-Qalam', 'Al-Haqqah', "Al-Ma'arij", 'Nuh', 'Al-Jinn', 'Al-Muzzammil', 'Al-Muddaththir', 'Al-Qiyamah', 'Al-Insan', 'Al-Mursalat', "An-Naba'", "An-Nazi'at", "'Abasa", 'At-Takwir', 'Al-Infitar', 'Al-Mutaffifin', 'Al-Insyiqaq', 'Al-Buruj', 'At-Tariq', "Al-A'la", 'Al-Ghasyiyah', 'Al-Fajr', 'Al-Balad', 'Asy-Syams', 'Al-Lail', 'Ad-Duha', 'Asy-Syarh', 'At-Tin', "Al-'Alaq", 'Al-Qadr', 'Al-Bayyinah', 'Az-Zalzalah', "Al-'Adiyat", "Al-Qari'ah", 'At-Takathur', "Al-'Asr", 'Al-Humazah', 'Al-Fil', 'Quraisy', "Al-Ma'un", 'Al-Kauthar', 'Al-Kafirun', 'An-Nasr', 'Al-Masad', 'Al-Ikhlas', 'Al-Falaq', 'An-Nas'];
  const AYAT = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
  const surahIndex = (name) => SURAH.findIndex((x) => x.toLowerCase() === String(name || '').trim().toLowerCase());
  const GRED = { mumtaz: 'Mumtaz', jayyid_jiddan: 'Jayyid jiddan', jayyid: 'Jayyid', maqbul: 'Maqbul', rasib: 'Rasib' };
  // Nilai dalam pangkalan data kekal sabaq/sabqi/manzil; hanya label dipaparkan ditukar.
  const KIND = { sabaq: 'Talaqi', sabqi: 'Tasmik', manzil: 'Murajaah', iqra: 'Iqra', tilawah: 'Bacaan Al-Quran' };
  const KIND_LONG = { sabaq: 'Talaqi (baca hafazan baharu)', sabqi: 'Tasmik (baca hafazan yang dihafaz)', manzil: 'Murajaah (ulangan hafazan lama)' };
  const KIND_MENGAJI = { iqra: 'Iqra', tilawah: 'Al-Quran' };
  const CAT = { mengaji: 'Kelas Iqra dan Al-Quran kanak-kanak', tahfiz: 'Kelas Tahfiz mingguan kanak-kanak', individu: 'Kelas Al-Quran individu (dewasa dan kanak-kanak)' };
  // Maklumat program untuk muka hadapan (awam, sebelum log masuk). Kemas kini di sini bila jadual atau yuran berubah.
  const PROGRAMS = [
    { name: "Kelas Mengaji Al-Quran & Iqra'", who: 'Kanak-kanak 4 hingga 15 tahun', fee: 'RM50 sebulan',
      groups: [
        { name: 'Al Firdaus 1', days: 'Selasa, Rabu & Khamis', times: ['Sesi 1: 6.00-7.00 petang', 'Sesi 2: 7.15-8.15 malam', 'Sesi 3: 8.15-9.15 malam'] },
        { name: 'Al Firdaus 2', days: 'Sabtu, Ahad & Isnin', times: ['Sesi 1: 6.00-7.00 petang', 'Sesi 2: 7.15-8.15 malam', 'Sesi 3: 8.15-9.15 malam'] }
      ],
      wa: "Assalamualaikum, saya ingin mendaftar Kelas Mengaji Al-Quran & Iqra'.\nNama anak: \nUmur anak: \nKumpulan (Al Firdaus 1 / 2): \nPilihan sesi (1 / 2 / 3): ",
      facts: [['Lokasi', 'Cawangan Kota Bharu, Kelantan'], ['Sesi', 'Pilih 1 sesi sahaja'], ['Yuran pendaftaran', 'RM20 (sekali sahaja)'], ['Yuran pengajian', 'RM50 sebulan'],
        ['Percuma untuk pendaftaran awal', "Al-Quran atau Iqra' dan Buku Rekod Pengajian"]] },
    { name: 'Kelas Tahfiz Mingguan Kanak-kanak', who: 'Kanak-kanak 7 hingga 15 tahun', fee: 'RM100 sebulan',
      groups: [
        { name: 'Tahfiz Abu Bakar', days: 'Jumaat, 8.30 pagi-12.00 tengah hari', times: [] },
        { name: 'Tahfiz Umar', days: 'Sabtu, 8.30 pagi-12.00 tengah hari', times: [] }
      ],
      wa: 'Assalamualaikum, saya ingin mendaftar Kelas Tahfiz Mingguan Kanak-kanak.\nNama anak: \nUmur anak: \nKelas (Abu Bakar, Jumaat / Umar, Sabtu): ',
      facts: [['Lokasi', 'Cawangan Kota Bharu, Kelantan'], ['Syarat', 'Anak sudah boleh membaca Al-Quran'], ['Yuran pendaftaran', 'RM50'],
        ['Yuran pengajian', 'RM100 sebulan'], ['Percuma untuk pendaftaran awal', 'Al-Quran, Buku Rekod Pengajian, Buku Penulisan Ayat dan Fail Pengajian']] },
    { name: 'Kelas Al-Quran Individu', who: 'Dewasa dan kanak-kanak', fee: '',
      wa: 'Assalamualaikum, saya ingin bertanya tentang Kelas Al-Quran Individu.\nNama pelajar: \nUmur: \nWaktu yang sesuai: ',
      groups: [], facts: [['Jadual dan yuran', 'Mengikut persetujuan. Sila hubungi pihak pusat.'], ['Telefon', '010-242 7232']] }
  ];
  const WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/><path d="M8.8 8.3c.2-.5.5-.5.8-.5h.5c.2 0 .4 0 .6.5l.7 1.7c.1.2.1.4 0 .6l-.5.7c-.1.2-.1.3 0 .5.7 1.2 1.6 2 2.8 2.6.2.1.3.1.5-.1l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.2.1.4.2.4.4 0 .5-.2 1.2-.7 1.6-.5.4-1.2.6-2 .4-1.1-.3-2.4-.9-3.6-2s-1.9-2.3-2.3-3.3c-.3-.9-.2-1.7.1-2.1z" fill="currentColor" stroke="none"/></svg>';
  const CAT_SHORT = { mengaji: 'Iqra & Quran', tahfiz: 'Tahfiz', individu: 'Individu' };
  // Program yang diajar oleh guru yang log masuk (pentadbir: semua). Kosong = semua program.
  const myProgs = () => { if (isAdmin()) return Object.keys(CAT); const p = (myTeacher()?.programs || []).filter((k) => CAT[k]); return p.length ? p : Object.keys(CAT); };
  const progOk = (h) => !h || myProgs().includes(h.category || 'mengaji');
  const myClasses = () => S.d.halaqah.filter(progOk);
  // Program yang direkod mengikut muka surat Iqra / Al-Quran (bukan surah dan ayat hafazan)
  const PAGE_CATS = ['mengaji', 'individu'];
  const HADIR = { hadir: 'Hadir', lewat: 'Lewat', sakit: 'Sakit', tidak_hadir: 'Tidak' };
  const HADIR_BTN = ['hadir', 'tidak_hadir']; // butang yang dipaparkan; lewat/sakit hanya untuk rekod lama
  const HADIR_LONG = { hadir: 'Hadir', lewat: 'Lewat', sakit: 'Sakit', tidak_hadir: 'Tidak hadir' };
  const JUZ_LBL = { none: 'belum mula', sedang: 'sedang dihafaz', selesai: 'selesai' };

  const ICON = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M17 14.2c2.5 0 4.5 2 4.5 4.8"/>',
    book: '<path d="M12 6c-2-1.3-4.7-2-8-2v14c3.3 0 6 .7 8 2 2-1.3 4.7-2 8-2V4c-3.3 0-6 .7-8 2z"/><path d="M12 6v14"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.6-.8-1.6-1.2-2.8-1.2-1.6 0-2.7.8-2.7 2 0 3 5.6 1.2 5.6 4.2 0 1.2-1.1 2-2.9 2-1.2 0-2.3-.5-3-1.3M12 6.5V8m0 8v1.5"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    check: '<rect x="3.5" y="4" width="17" height="16.5" rx="2"/><path d="M8 12.5l2.7 2.7L16 10"/>',
    school: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.3V16c0 1.3 2.2 3 5 3s5-1.7 5-3v-4.7"/>',
    teacher: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5c.6-3.8 3.4-6 7-6s6.4 2.2 7 6"/><path d="M12 14.5v6"/>',
    family: '<circle cx="8" cy="7" r="2.8"/><circle cx="16.5" cy="9" r="2.2"/><path d="M3 20c0-3.4 2.2-6 5-6s5 2.6 5 6"/><path d="M13.5 20c.2-2.8 1.4-4.6 3-4.6s3 1.8 3.2 4.6"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/>',
    pin: '<path d="M12 21s-6.5-6.1-6.5-11.2A6.5 6.5 0 0 1 12 3.3a6.5 6.5 0 0 1 6.5 6.5C18.5 14.9 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c.8-4 3.8-6.3 7.5-6.3s6.7 2.3 7.5 6.3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    megaphone: '<path d="M3.5 10v4a1 1 0 0 0 1 1H7l6 4V5L7 9H4.5a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>'
  };
  const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  /* ---------- Keadaan ---------- */
  const S = {
    user: null, profile: null, loading: true, error: '',
    authMode: 'in', notice: '',
    tab: 'home', rekod: 'hadir', childId: null,
    month: monthStart(), attDate: today(), attHalaqah: null, search: '',
    sheet: null, stuHaf: {}, kiosk: false, guruDate: null,
    d: { students: [], sc: [], halaqah: [], guardians: [], profiles: [], juz: [], attendance: [], hafazan: [], fees: [], feesWaived: [], myatt: [], notices: [], feeskips: [], ann: [], teachers: [], tfaces: [], tatt: [], tattToday: [], claims: [], site: null, sfaces: [], tetapan: {}, tclasses: [] }
  };
  let JI = {};
  const isAdmin = () => S.profile?.role === 'admin';
  const isStaff = () => S.profile?.role === 'admin' || S.profile?.role === 'ustaz';
  const isKiosk = () => S.profile?.role === 'kiosk';
  const ROLE = { admin: 'Pentadbir', ustaz: 'Ustaz / ustazah', penjaga: 'Ibu bapa', kiosk: 'Peranti kiosk' };
  // Panggilan ikut jantina: L = Ustaz, P = Ustazah. Jika tiada, teka daripada nama ("Ustazah …").
  const genderOf = (g, name) => g || (/^\s*ustazah\b/i.test(name || '') ? 'P' : /^\s*ustaz\b/i.test(name || '') ? 'L' : '');
  const titleOf = (g) => (g === 'P' ? 'Ustazah' : g === 'L' ? 'Ustaz' : 'Ustaz / ustazah');
  // "Zamri" -> "Ustaz Zamri"; nama yang sudah bermula dengan Ustaz/Ustazah dibiarkan.
  const honor = (name, g) => { const n = String(name || '').trim(); if (!n) return ''; if (/^\s*ustaz(ah)?\b/i.test(n)) return n; return g ? `${titleOf(g)} ${n}` : n; };
  const myGender = () => { const t = (S.d.teachers || []).find((x) => x.profile_id && x.profile_id === S.user?.id); return genderOf(t?.gender, t?.full_name || S.profile?.full_name); };
  const myTitle = () => titleOf(myGender());
  const buildJI = () => {
    JI = {};
    for (const j of S.d.juz) (JI[j.student_id] ||= {})[j.juz] = j.status;
  };
  const juzDone = (sid) => Object.values(JI[sid] || {}).filter((v) => v === 'selesai').length;
  const juzNow = (sid) => Object.entries(JI[sid] || {}).filter(([, v]) => v === 'sedang').map(([k]) => +k).sort((a, b) => a - b);
  const halName = (id) => byId(S.d.halaqah, id)?.name || 'Tiada kelas';
  const stuName = (id) => byId(S.d.students, id)?.full_name || 'Pelajar';

  /* ---------- Data ---------- */
  async function q(p) { const { data, error } = await p; if (error) throw error; return data; }

  const LOAD = {
    students: async () => { S.d.students = await q(sb.from('students').select('*').order('full_name')); },
    sc: async () => { S.d.sc = await q(sb.from('student_classes').select('student_id,halaqah_id')); },
    halaqah: async () => { S.d.halaqah = await q(sb.from('halaqah').select('*').order('name')); },
    guardians: async () => { S.d.guardians = await q(sb.from('student_guardians').select('*')); },
    linkreqs: async () => { S.d.linkreqs = await q(sb.from('parent_link_requests').select('*').order('created_at', { ascending: false }).limit(500)); },
    profiles: async () => { S.d.profiles = await q(sb.from('profiles').select('id,full_name,email,phone,role,gender,staff_request,created_at').order('full_name')); },
    juz: async () => { S.d.juz = await q(sb.from('juz_progress').select('*')); },
    attendance: async () => { S.d.attendance = await q(sb.from('attendance').select('*').gte('attended_on', addDays(-60))); },
    hafazan: async () => {
      S.d.hafazan = await q(sb.from('hafazan_records').select('*')
        .order('recorded_on', { ascending: false }).order('created_at', { ascending: false }).limit(isStaff() ? 300 : 1000));
    },
    fees: async () => {
      const all = await q(sb.from('fees').select('*').gte('period', shiftMonth(monthStart(), -12)).order('period', { ascending: false }));
      // 'tiada_kehadiran': pelajar tidak hadir langsung bulan itu, yuran tidak dikenakan (diasingkan supaya tidak dikira tunggakan)
      S.d.fees = all.filter((f) => f.status !== 'tiada_kehadiran');
      S.d.feesWaived = all.filter((f) => f.status === 'tiada_kehadiran');
    },
    teachers: async () => { S.d.teachers = await q(sb.from('teachers').select('*').order('full_name')); },
    tclasses: async () => { S.d.tclasses = await q(sb.from('teacher_classes').select('teacher_id,halaqah_id')); },
    sfaces: async () => { S.d.sfaces = await q(sb.from('student_faces').select('student_id')); },
    tfaces: async () => { S.d.tfaces = await q(sb.from('teacher_faces').select('id,teacher_id,created_at')); },
    tatt: async () => {
      const m = (S.guruDate || klDay()).slice(0, 7) + '-01';
      S.d.tatt = await q(sb.from('teacher_attendance').select('*').gte('work_date', m).lt('work_date', shiftMonth(m, 1)));
    },
    claims: async () => {
      const m = S.claimMonth || monthStart();
      S.d.claims = await q(sb.from('teacher_claims').select('*').gte('work_date', m).lt('work_date', shiftMonth(m, 1)).order('work_date', { ascending: false }).order('created_at', { ascending: false }));
    },
    tetapan: async () => { const r = await q(sb.from('site_content').select('data').eq('key', 'tetapan').maybeSingle()); S.d.tetapan = r?.data || {}; },
    site: async () => { const r = await q(sb.from('site_content').select('data,updated_at').eq('key', 'program').maybeSingle()); S.d.site = r?.data || null; S.siteAt = r?.updated_at || null; },
    feeskips: async () => { S.d.feeskips = await q(sb.from('fee_skips').select('student_id,period')); },
    notices: async () => { S.d.notices = await q(sb.from('payment_notices').select('*').order('created_at', { ascending: false }).limit(300)); },
    myatt: async () => {
      const m = S.myAttMonth || (S.myAttMonth = klDay().slice(0, 7) + '-01');
      S.d.myatt = await q(sb.from('teacher_attendance').select('*').gte('work_date', m).lt('work_date', shiftMonth(m, 1)).order('work_date', { ascending: false }));
    },
    tattToday: async () => { S.d.tattToday = await q(sb.from('teacher_attendance').select('*').eq('work_date', klDay())); },
    ann: async () => { S.d.ann = await q(sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(30)); }
  };
  const loadKeys = (keys) => Promise.all(keys.map((k) => LOAD[k]()));
  async function refresh(...keys) {
    try { await loadKeys(keys); buildJI(); } catch (e) { fail(e); }
  }

  function friendly(e) {
    const m = String(e?.message || e || '');
    if (/Invalid login credentials/i.test(m)) return 'E-mel atau kata laluan salah.';
    if (/Email not confirmed/i.test(m)) return 'Sila sahkan e-mel anda dahulu melalui pautan yang dihantar.';
    if (/already registered/i.test(m)) return 'E-mel ini sudah berdaftar. Sila log masuk.';
    if (/Password should be/i.test(m)) return 'Kata laluan terlalu lemah. Guna sekurang-kurangnya 8 aksara.';
    if (/row-level security|permission denied/i.test(m)) return 'Anda tidak mempunyai kebenaran untuk tindakan ini.';
    if (/duplicate key/i.test(m)) return 'Rekod ini sudah wujud.';
    if (/rate limit|over_email_send_rate_limit|too many requests/i.test(m)) return 'Terlalu ramai mendaftar dalam masa terdekat. Sila cuba lagi selepas 1 jam, atau hubungi pusat di WhatsApp 010-242 7232.';
    if (/email_address_invalid|invalid email|Unable to validate email/i.test(m)) return 'Alamat e-mel tidak sah. Semak semula ejaan e-mel.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Tiada sambungan internet. Cuba lagi.';
    return m || 'Berlaku ralat. Cuba lagi.';
  }
  const fail = (e) => { console.error(e); toast(friendly(e), true); };
  async function run(fn, okMsg) {
    try { await fn(); if (okMsg) toast(okMsg); return true; } catch (e) { fail(e); return false; }
  }

  /* ---------- Toast & helaian ---------- */
  let toastTimer;
  function toast(msg, bad, undo) {
    const t = $('#toast');
    t.textContent = msg;
    if (undo) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.textContent = 'Batal';
      b.onclick = () => { clearTimeout(toastTimer); t.className = 'toast'; undo(); };
      t.appendChild(b);
    }
    t.className = 'toast show' + (bad ? ' bad' : '') + (undo ? ' has-undo' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, undo ? 7000 : 3400);
  }

  // Simpan / padam satu tanda kehadiran dan kemas kini data tempatan.
  async function setAtt(sid, date, st, hid = attHid(sid, date)) {
    const del = () => { let x = sb.from('attendance').delete().eq('student_id', sid).eq('attended_on', date); return hid ? x.eq('halaqah_id', hid) : x.is('halaqah_id', null); };
    const ok = await run(() => q(st
      ? sb.from('attendance').upsert({ student_id: sid, attended_on: date, status: st, halaqah_id: hid }, { onConflict: 'student_id,attended_on,halaqah_id' })
      : del()));
    if (!ok) return false;
    const i = S.d.attendance.findIndex((a) => a.student_id === sid && a.attended_on === date && (a.halaqah_id || null) === hid);
    if (!st) { if (i >= 0) S.d.attendance.splice(i, 1); }
    else if (i >= 0) S.d.attendance[i].status = st; else S.d.attendance.push({ student_id: sid, attended_on: date, status: st, halaqah_id: hid });
    return true;
  }
  S.attHidOf = attHid;

  function openSheet(title, html, state) {
    S.sheet = state || { type: 'plain' };
    const el = $('#sheet');
    el.innerHTML = `<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="grab"></div>
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-act="close" aria-label="Tutup">${icon('close')}</button></div>
      <div class="sheet-body">${html}</div></div>`;
    el.hidden = false;
    document.body.classList.add('lock');
  }
  function closeSheet() {
    if (S.sheet?.type === 'enroll') { stopCamera(); enroll = null; }
    if (S.sheet?.type === 'selfScan') stopSelfScan();
    if (S.sheet?.type === 'quickRec' && S.sscan) { SS.paused = false; SS.buf = []; SS.until = Date.now() + 1200; setTimeout(() => { if (S.sscan) { sscanSide(); kMsg('Sila hadapkan muka ke kamera'); } }, 0); }
    S.sheet = null;
    $('#sheet').hidden = true;
    $('#sheet').innerHTML = '';
    document.body.classList.remove('lock');
  }
  function updateSheetBody(html) {
    const b = $('#sheet .sheet-body');
    if (!b) return;
    const y = b.scrollTop;
    b.innerHTML = html;
    b.scrollTop = y;
  }
  async function loadStudentHafazan(id) {
    try {
      S.stuHaf[id] = await q(sb.from('hafazan_records').select('*').eq('student_id', id)
        .order('recorded_on', { ascending: false }).order('created_at', { ascending: false }).limit(5));
    } catch (e) { fail(e); }
  }
  function refreshSheet() {
    if (S.sheet?.type === 'student') updateSheetBody(studentSheetHtml(S.sheet.id));
  }

  /* ---------- Komponen kecil ---------- */
  // Status kehadiran pelajar pada satu tarikh (atau undefined jika belum direkod)
  // Kehadiran direkod ikut kelas (pelajar boleh ikut lebih satu program)
  const attIn = (a, hid) => !hid || !a.halaqah_id || a.halaqah_id === hid;
  const attDay = (d, hid) => S.d.attendance.filter((a) => a.attended_on === d && attIn(a, hid));
  const attRow = (sid, d, hid) => { const l = S.d.attendance.filter((a) => a.student_id === sid && a.attended_on === d && attIn(a, hid)); return l.find((a) => a.status === 'hadir' || a.status === 'lewat') || l[0]; };
  const attOn = (sid, d, hid) => attRow(sid, d, hid)?.status;
  // Kelas bagi tanda kehadiran: kelas yang sedang dibuka, atau kelas pelajar yang berjadual pada hari itu
  function attHid(sid, date = today()) {
    const st = byId(S.d.students, sid); if (!st) return S.attHalaqah || null;
    const cls = classesOf(st);
    return (cls.find((h) => h.id === S.attHalaqah) || cls.find((h) => onDay(h, date) && progOk(h)) || cls.find(progOk) || cls[0])?.id || null;
  }
  const absentNote = (sid, d) => {
    const st = attOn(sid, d);
    return st === 'tidak_hadir' || st === 'sakit' ? `${stuName(sid)} ditanda ${HADIR_LONG[st].toLowerCase()} pada ${fmtDate(d, { day: 'numeric', month: 'long' })}.` : '';
  };
  const optList = (items, sel, valueKey = 'id', labelKey = 'name') =>
    items.map((o) => `<option value="${esc(o[valueKey])}"${o[valueKey] === sel ? ' selected' : ''}>${esc(o[labelKey])}</option>`).join('');

  const strip = (sid) => `<div class="strip" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<i class="${JI[sid]?.[i + 1] || ''}"></i>`).join('')}</div>`;

  function juzGrid(sid, editable) {
    const cells = Array.from({ length: 30 }, (_, i) => {
      const n = i + 1;
      const st = JI[sid]?.[n] || 'none';
      const lbl = `Juzuk ${n}: ${JUZ_LBL[st]}`;
      return editable
        ? `<button type="button" class="juz ${st}" data-act="juz" data-sid="${sid}" data-juz="${n}" aria-label="${lbl}">${n}</button>`
        : `<span class="juz ${st}" role="img" aria-label="${lbl}">${n}</span>`;
    }).join('');
    return `<div class="juz-grid${editable ? '' : ' sm'}" role="group" aria-label="Peta juzuk">${cells}</div>
      <div class="legend"><span>Belum mula</span><span class="l-sedang">Sedang dihafaz</span><span class="l-selesai">Selesai</span></div>`;
  }

  const gradeBadge = (g) => `<span class="badge g-${g}">${GRED[g]}</span>`;
  const empty = (title, text, btn = '') => `<div class="empty"><strong>${esc(title)}</strong>${esc(text)}${btn}</div>`;

  // Kelas pelajar (berbilang). students.halaqah_id ialah kelas utama; student_classes senarai penuh.
  let SCI = null;
  const scIndex = () => {
    if (SCI && SCI.src === S.d.sc) return SCI.map;
    const map = new Map();
    for (const r of S.d.sc || []) { if (!map.has(r.student_id)) map.set(r.student_id, []); map.get(r.student_id).push(r.halaqah_id); }
    SCI = { src: S.d.sc, map }; return map;
  };
  const classIds = (s) => {
    const ids = (scIndex().get(s.id) || []).slice();
    if (s.halaqah_id) { const i = ids.indexOf(s.halaqah_id); if (i > 0) { ids.splice(i, 1); ids.unshift(s.halaqah_id); } else if (i < 0) ids.unshift(s.halaqah_id); }
    return ids.filter((id) => byId(S.d.halaqah, id));
  };
  const classesOf = (s) => classIds(s).map((id) => byId(S.d.halaqah, id));
  const inClass = (s, hid) => classIds(s).includes(hid);
  const classNames = (s) => { const c = classesOf(s); return c.length ? c.map((h) => h.name).join(' · ') : 'Tiada kelas'; };
  const monthlyFeeOf = (s) => { const f = classesOf(s).filter((h) => h.monthly_fee != null); return f.length ? sum(f, (h) => h.monthly_fee) : null; };
  const isMonthly = (f) => (f.fee_type || 'bulanan') === 'bulanan';
  const feeLabel = (f) => (isMonthly(f) ? `Yuran ${fmtMonth(f.period)}` : 'Yuran pendaftaran');
  const feeExtra = (f) => [Number(f.discount) > 0 ? `diskaun ${rm(f.discount)}` : '', f.note].filter(Boolean).join(', ');
  const CONTACT = { phone: '010-242 7232', tel: '+60102427232', wa: '60102427232' };
  const PORTAL_IBUBAPA = 'https://alfirdauscentre.com/ibubapa/';
  // No. telefon dalam format WhatsApp (60...). Kosong jika tiada/tidak sah.
  const waNum = (p) => { const d = String(p || '').replace(/\D/g, '').replace(/^0/, '60'); return d.length >= 10 ? d : ''; };
  // Telefon penjaga: dari rekod pelajar, atau dari akaun ibu bapa yang dipautkan.
  function parentPhone(s) {
    if (waNum(s?.parent_phone)) return waNum(s.parent_phone);
    for (const g of S.d.guardians || []) if (g.student_id === s?.id) { const p = byId(S.d.profiles || [], g.guardian_id); if (waNum(p?.phone)) return waNum(p.phone); }
    return '';
  }
  function parentName(s) {
    if (s?.parent_name) return s.parent_name;
    const g = (S.d.guardians || []).find((x) => x.student_id === s?.id); return (g && byId(S.d.profiles || [], g.guardian_id)?.full_name) || '';
  }
  // Keluarga = pelajar aktif yang berkongsi telefon penjaga atau akaun ibu bapa yang sama.
  let famMemo = null;
  function families() {
    if (famMemo && famMemo.s === S.d.students && famMemo.g === S.d.guardians) return famMemo.v;
    const v = familiesRaw(); famMemo = { s: S.d.students, g: S.d.guardians, v }; return v;
  }
  function familiesRaw() {
    const act = S.d.students.filter((x) => x.status === 'aktif');
    const par = new Map(act.map((x) => [x.id, x.id]));
    const find = (x) => { while (par.get(x) !== x) x = par.get(x); return x; };
    const join = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par.set(ra, rb); };
    const by = new Map();
    const add = (k, id) => { if (!k) return; if (by.has(k)) join(by.get(k), id); else by.set(k, id); };
    act.forEach((x) => add(waNum(x.parent_phone) && 'p' + waNum(x.parent_phone), x.id));
    (S.d.guardians || []).forEach((g) => { if (par.has(g.student_id)) add('g' + g.guardian_id, g.student_id); });
    const groups = new Map();
    act.forEach((x) => { const r = find(x.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(x); });
    // Anak sulung (daftar paling awal) dahulu.
    return [...groups.values()].map((g) => g.sort((a, b) => String(a.enrolled_at || a.created_at || '').localeCompare(String(b.enrolled_at || b.created_at || '')) || a.full_name.localeCompare(b.full_name)));
  }
  const sibDisc = () => Number(S.d.tetapan?.sib_disc || 0);
  const receiptNo = (f) => `AF${String(f.period || '').slice(2, 4)}${String(f.period || '').slice(5, 7)}-${String(f.id).replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  const waLink = (text) => `https://wa.me/${CONTACT.wa}?text=${encodeURIComponent(text)}`;
  const pages = (a, b) => (a ? (b && b !== a ? `muka surat ${a}-${b}` : `muka surat ${a}`) : '');
  function hafTitle(h) {
    if (h.kind === 'iqra') return `Iqra ${h.iqra_book}, ${pages(h.page_from, h.page_to)}`;
    if (h.kind === 'tilawah') return `Al-Quran, ${pages(h.page_from, h.page_to)}${h.surah ? ` (${esc(h.surah)})` : ''}`;
    return `${esc(h.surah)} ${h.ayat_from}-${h.ayat_to}${h.page_from ? `, ${pages(h.page_from, h.page_to)}` : ''}`;
  }
  function hafEditSheet(h) {
    const num = (name, label, min, max, v) => `<label class="f"><span>${label}</span><input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" value="${v ?? ''}"></label>`;
    const tahfiz = (h.category || 'tahfiz') === 'tahfiz';
    const canDel = isAdmin() || h.recorded_on >= addDays(-7);
    openSheet('Ubah rekod bacaan', `<p class="s" style="margin:0 0 10px"><b>${esc(stuName(h.student_id))}</b> · ${esc(CAT_SHORT[h.category || 'tahfiz'] || '')}</p>
      <form data-form="hafEdit"><input type="hidden" name="id" value="${h.id}"><input type="hidden" name="category" value="${esc(h.category || 'tahfiz')}">
        <label class="f"><span>Tarikh</span><input type="date" name="recorded_on" value="${h.recorded_on}" max="${today()}" required></label>
        ${tahfiz ? `<label class="f"><span>Jenis</span><select name="kind">${Object.entries(KIND_LONG).map(([k, v]) => `<option value="${k}"${h.kind === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="f"><span>Surah</span><input name="surah" class="surah-in" required autocomplete="off" value="${esc(h.surah || '')}"></label>
          <div class="two">${num('ayat_from', 'Ayat dari', 1, 286, h.ayat_from)}${num('ayat_to', 'Ayat hingga', 1, 286, h.ayat_to)}</div>`
        : `<label class="f"><span>Bacaan</span><select name="kind">${Object.entries(KIND_MENGAJI).map(([k, v]) => `<option value="${k}"${h.kind === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          ${h.kind === 'iqra' ? `<label class="f"><span>Buku Iqra</span><select name="iqra_book">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${Number(h.iqra_book) === n ? ' selected' : ''}>Iqra ${n}</option>`).join('')}</select></label>` : `<label class="f"><span>Surah (pilihan)</span><input name="surah" class="surah-in" autocomplete="off" value="${esc(h.surah || '')}"></label>`}`}
        <div class="two">${num('page_from', 'Muka surat dari', 1, 604, h.page_from)}${num('page_to', 'Muka surat hingga', 1, 604, h.page_to)}</div>
        <label class="f"><span>Gred</span><select name="grade">${Object.entries(GRED).map(([k, v]) => `<option value="${k}"${h.grade === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="f"><span>Catatan pengajar (pilihan)</span><textarea name="teacher_note" rows="2">${esc(h.teacher_note || '')}</textarea></label>
        <button class="btn block" type="submit" style="margin-top:10px">Simpan perubahan</button></form>
      ${canDel ? `<button class="btn danger block" data-act="hafDel" data-id="${h.id}" style="margin-top:10px">Padam rekod ini</button>` : '<p class="hint" style="margin-top:10px">Rekod lebih 7 hari hanya boleh dipadam oleh pentadbir.</p>'}`, { type: 'hafEdit', id: h.id });
  }
  function hafRow(h, withName) {
    return `<div class="row"><div class="grow">
      <div class="t">${withName ? esc(stuName(h.student_id)) + ': ' : ''}${hafTitle(h)}</div>
      <div class="s">${KIND[h.kind] || esc(h.kind)}, ${fmtDate(h.recorded_on)}${h.category && h.category !== 'tahfiz' ? `, ${esc(CAT_SHORT[h.category] || '')}` : ''}</div>
      ${h.teacher_name ? `<div class="s">Pengajar: ${esc(h.teacher_name)}</div>` : ''}
      ${h.teacher_note ? `<div class="s">${esc(h.teacher_note)}</div>` : ''}
    </div>${gradeBadge(h.grade)}${isStaff() ? `<button class="btn ghost sm" data-act="hafEdit" data-id="${h.id}" aria-label="Ubah rekod bacaan">Ubah</button>` : ''}</div>`;
  }

  function annList(limit) {
    const list = S.d.ann.slice(0, limit);
    if (!list.length) return empty('Tiada pengumuman', 'Pengumuman daripada pusat akan dipaparkan di sini.');
    return `<div class="panel">${list.map((a) => `<div class="ann"><div class="t">${esc(a.title)}</div><div class="s">${fmtDate(localDay(a.created_at), { day: 'numeric', month: 'long', year: 'numeric' })}</div><div class="body">${esc(a.body)}</div></div>`).join('')}</div>`;
  }

  function attRate(sid) {
    const since = addDays(-30);
    const r = S.d.attendance.filter((a) => a.student_id === sid && a.attended_on >= since);
    if (!r.length) return null;
    return Math.round((100 * r.filter((a) => a.status === 'hadir' || a.status === 'lewat').length) / r.length);
  }

  /* ---------- Paparan: log masuk ---------- */
  function renderChooser() {
    app.innerHTML = `<div class="auth front">
      <div class="auth-hero">
        <img class="hero-photo" src="images/hero.jpg" width="1200" height="900" fetchpriority="high"
          alt="Pelajar, ustaz dan ustazah Al Firdaus Learning Centre bergambar bersama di pusat">
      </div>
      <div class="auth-brand">
        <img class="auth-logo" src="icons/logo.svg" width="76" height="76" alt="Logo Al Firdaus Learning Centre">
        <h1>Al Firdaus Learning Centre</h1>
        <p class="ar" lang="ar" dir="rtl">خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ</p>
        <p class="sub">Sebaik-baik kamu ialah yang mempelajari al-Quran dan mengajarkannya.</p>
      </div>
      <div class="auth-body"><p class="demo-title" style="margin:22px 0 12px">Pilih portal anda</p>
        ${['ibubapa', 'pusat'].map((k, i) => `<a class="portal-card${i ? ' alt' : ''}" href="${PORTAL_INFO[k].path}">
          <strong>${PORTAL_INFO[k].title}</strong><span>${PORTAL_INFO[k].sub}</span></a>`).join('')}
        <h2 class="prog-title">Program kami</h2>
        ${PROGRAMS.map((p) => `<details class="prog">
          <summary><div><strong>${esc(p.name)}</strong><span>${esc(p.who)}</span></div>${p.fee ? `<b class="prog-fee">${esc(p.fee)}</b>` : ''}</summary>
          <div class="prog-body">
            ${p.groups.map((g) => `<div class="prog-group"><div class="t">${esc(g.name)}</div><div class="s">${esc(g.days)}</div>
              ${g.times.length ? `<ul>${g.times.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`).join('')}
            <dl class="prog-facts">${p.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
            <a class="btn wa block" href="${waLink(p.wa)}" target="_blank" rel="noopener">${WA_ICON}Daftar melalui WhatsApp</a>
          </div></details>`).join('')}
        <div class="contact-card">
          <div class="t">Hubungi kami</div>
          <div class="s">Al Firdaus Learning Centre, Cawangan Kota Bharu</div>
          <div class="contact-phone">${CONTACT.phone}</div>
          <div class="actions" style="margin-top:12px">
            <a class="btn wa" href="${waLink('Assalamualaikum, saya ingin bertanya tentang kelas di Al Firdaus Learning Centre.')}" target="_blank" rel="noopener">${WA_ICON}WhatsApp</a>
            <a class="btn ghost" href="tel:${CONTACT.tel}">Panggil</a>
          </div>
        </div>
      </div></div>`;
  }

  const kidRow = (i) => `<div class="kid-in"><label class="f"><span>Nama penuh anak ${i}</span><input name="kid_name" autocomplete="off" maxlength="120" placeholder="cth. Muhammad Adam bin Ahmad"${i === 1 ? ' required' : ''}></label>
    <label class="f"><span>Tarikh lahir</span><input name="kid_dob" type="date" max="${today()}"></label></div>`;
  function renderAuth() {
    const reg = S.authMode === 'up';
    const forgot = S.authMode === 'lupa';
    const staffPortal = PORTAL === 'pusat';
    const demos = (cfg.DEMO || []).filter((d) => !d.portal || d.portal === PORTAL);
    app.innerHTML = `<div class="auth front">
      <div class="auth-hero">
        <img class="hero-photo" src="images/hero.jpg" width="1200" height="900" fetchpriority="high"
          alt="Pelajar, ustaz dan ustazah Al Firdaus Learning Centre bergambar bersama di pusat">
      </div>
      <div class="auth-brand">
        <img class="auth-logo" src="icons/logo.svg" width="76" height="76" alt="Logo Al Firdaus Learning Centre">
        <h1>Al Firdaus Learning Centre</h1>
        <p class="ar" lang="ar" dir="rtl">خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ</p>
        <p class="portal-tag">${esc(PORTAL_INFO[PORTAL].title)}</p>
      </div>
      <div class="auth-body">
        <div class="seg" style="margin:18px 0 0" role="group" aria-label="Pilih tindakan">
          <button type="button" data-act="authMode" data-mode="in" aria-pressed="${!reg}">Log masuk</button>
          <button type="button" data-act="authMode" data-mode="up" aria-pressed="${reg}">${staffPortal ? 'Daftar staf' : 'Daftar ibu bapa'}</button>
        </div>
        ${forgot ? `<form data-form="forgot" novalidate>
          <p class="note" style="margin:14px 0 0;text-align:left">Masukkan e-mel akaun anda. Kami akan menghantar pautan untuk menetapkan kata laluan baharu.</p>
          <label class="f"><span>E-mel</span><input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" required></label>
          ${S.notice ? `<p class="msg" role="status">${esc(S.notice)}</p>` : ''}
          <button class="btn block" type="submit">Hantar pautan</button>
          <button class="btn ghost block" type="button" data-act="authMode" data-mode="in" style="margin-top:8px">Kembali ke log masuk</button>
        </form>` : `<form data-form="auth" novalidate>
          ${reg ? `<label class="f"><span>Nama penuh</span><input name="full_name" autocomplete="name" required></label>` : ''}
          ${reg && !staffPortal ? `<div class="two"><label class="f"><span>No. telefon</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="cth. 012-345 6789"></label>
            <label class="f"><span>Hubungan</span><select name="relationship"><option>Bapa</option><option>Ibu</option><option>Penjaga</option></select></label></div>
            <fieldset class="kids-fs"><legend>Maklumat anak</legend>
              <p class="hint" style="margin:0 0 6px">Tulis nama penuh anak seperti dalam sijil lahir. Akaun anda akan dipautkan kepada anak secara automatik.</p>
              <div id="kidRows">${kidRow(1)}</div>
              <button type="button" class="btn ghost sm" data-act="kidAdd" style="margin-top:6px">+ Tambah anak</button></fieldset>` : ''}
          ${reg && staffPortal ? `<div class="two"><label class="f"><span>No. telefon</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="cth. 012-345 6789"></label>
            <label class="f"><span>Panggilan</span><select name="gender" required><option value="">Pilih</option><option value="L">Ustaz (lelaki)</option><option value="P">Ustazah (perempuan)</option></select></label></div>` : ''}
          <label class="f"><span>E-mel</span><input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" required></label>
          <label class="f"><span>Kata laluan</span><input name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" minlength="8" required></label>
          ${reg ? '<p class="hint" style="margin-top:-4px">Sekurang-kurangnya 8 aksara.</p>' : '<button type="button" class="link-btn" data-act="authMode" data-mode="lupa">Lupa kata laluan?</button>'}
          ${S.notice ? `<p class="msg" role="status">${esc(S.notice)}</p>` : ''}
          <button class="btn block" type="submit">${reg ? 'Daftar akaun' : 'Log masuk'}</button>
        </form>`}
        ${!reg && demos.length ? `<div class="demo">
          <p class="demo-title">Cuba demo, tekan untuk terus masuk</p>
          ${demos.map((d) => `<button type="button" class="btn ${staffPortal ? '' : 'gold'} block" data-act="demo" data-i="${cfg.DEMO.indexOf(d)}">${esc(d.label)}</button>`).join('')}
        </div>` : ''}
        <p class="note">${staffPortal
          ? (reg ? 'Untuk ustaz / ustazah. Selepas mendaftar dan mengesahkan e-mel, pentadbir akan meluluskan akaun anda.' : 'Ustaz / ustazah baharu? Pilih “Daftar staf”. Akaun aktif selepas diluluskan pentadbir.')
          : (reg ? 'Akaun ini untuk ibu bapa atau penjaga. Selepas mendaftar, pihak pusat akan memautkan akaun anda kepada anak anda.' : 'Belum ada akaun? Pilih “Daftar ibu bapa”.')}</p>
        <p class="note"><a href="${portalUrl(staffPortal ? 'ibubapa' : 'pusat')}">${staffPortal ? 'Ibu bapa? Buka Portal Ibu Bapa' : 'Pihak pusat? Buka Portal Pihak Pusat'}</a></p>
      </div></div>`;
  }

  /* ---------- Kerangka selepas log masuk ---------- */
  const ADMIN_TABS = [['home', 'Ringkasan', 'home'], ['students', 'Pelajar', 'users'], ['rekod', 'Rekod', 'book'], ['fees', 'Yuran', 'coin'], ['more', 'Lagi', 'more']];
  const USTAZ_TABS = [['home', 'Ringkasan', 'home'], ['students', 'Pelajar', 'users'], ['rekod', 'Rekod', 'book'], ['more', 'Lagi', 'more']];
  // Menu sisi terperinci (portal pusat). Kunci 'rekod:hadir' = tab rekod dengan sub-paparan.
  const ADMIN_NAV = [
    ['Utama', [['home', 'Ringkasan', 'grid']]],
    ['Operasi', [['students', 'Pelajar', 'users'], ['rekod:hadir', 'Kehadiran', 'check'], ['rekod:hafazan', 'Bacaan', 'book'], ['fees', 'Yuran', 'coin']]],
    ['Pengurusan', [['kelas', 'Kelas', 'school'], ['guru', 'Guru', 'teacher'], ['tuntutan', 'Tuntutan guru', 'clock'], ['ibubapa', 'Ibu bapa', 'family'], ['ann', 'Pengumuman', 'bell'], ['iklan', 'Halaman iklan', 'megaphone']]],
    ['Tetapan', [['users', 'Pengguna & peranan', 'shield'], ['akaun', 'Akaun saya', 'user']]]
  ];
  const USTAZ_NAV = [
    ['Utama', [['home', 'Ringkasan', 'grid']]],
    ['Operasi', [['students', 'Pelajar', 'users'], ['rekod:hadir', 'Kehadiran', 'check'], ['rekod:hafazan', 'Bacaan', 'book']]],
    ['Saya', [['kehadiransaya', 'Kehadiran saya', 'cal'], ['tuntutan', 'Tuntutan saya', 'clock'], ['akaun', 'Akaun saya', 'user']]]
  ];
  const navKey = () => (S.tab === 'rekod' ? `rekod:${S.rekod}` : S.tab);
  const PARENT_TABS = [['home', 'Anak', 'home'], ['hafazan', 'Bacaan', 'book'], ['hadir', 'Kehadiran', 'cal'], ['fees', 'Yuran', 'coin'], ['more', 'Lagi', 'more']];

  function render() {
    if (!S.user) {
      if (S.authReady) renderAuth();
      else app.innerHTML = '<div class="center"><div><div class="spin"></div>Memuatkan…</div></div>';
      return;
    }
    if (S.loading) { app.innerHTML = '<div class="center"><div><div class="spin"></div>Memuatkan data…</div></div>'; return; }
    if (S.error) {
      app.innerHTML = `<div class="center"><div><strong style="color:var(--ink)">Data tidak dapat dimuatkan</strong><p style="margin:6px 0 16px">${esc(S.error)}</p>
        <button class="btn" data-act="reload">Cuba lagi</button> <button class="btn ghost" data-act="logout">Log keluar</button></div></div>`;
      return;
    }
    if (S.recovery) {
      app.innerHTML = `<div class="center"><form data-form="newpass" style="max-width:340px;width:100%;text-align:left" novalidate>
        <strong style="color:var(--ink);font-size:18px">Tetapkan kata laluan baharu</strong>
        <p style="margin:6px 0 4px">${esc(S.profile?.email || '')}</p>
        <label class="f"><span>Kata laluan baharu</span><input name="p1" type="password" autocomplete="new-password" minlength="8" required></label>
        <label class="f"><span>Ulang kata laluan</span><input name="p2" type="password" autocomplete="new-password" minlength="8" required></label>
        <button class="btn block" type="submit" style="margin-top:12px">Simpan kata laluan</button></form></div>`;
      return;
    }
    const staffSide = isStaff() || isKiosk();
    if (PORTAL === 'pusat' && !staffSide && S.profile?.staff_request) {
      app.innerHTML = `<div class="center"><div style="max-width:360px">
        <img src="icons/logo.svg" width="64" height="64" alt="" style="margin-bottom:10px">
        <strong style="color:var(--ink);font-size:19px">Menunggu kelulusan pentadbir</strong>
        <p style="margin:8px 0 16px">Terima kasih${S.profile?.full_name ? ', ' + esc(S.profile.full_name) : ''}. Akaun anda (${esc(S.profile?.email || '')}) telah didaftarkan. Pentadbir akan meluluskannya tidak lama lagi.</p>
        <button class="btn block" data-act="reload">Semak semula</button>
        <a class="btn wa block" style="margin-top:10px" target="_blank" rel="noopener" href="${waLink(`Assalamualaikum, saya ${S.profile?.full_name || ''} telah mendaftar akaun staf (${S.profile?.email || ''}). Mohon diluluskan.`)}">${WA_ICON}Maklumkan pentadbir</a>
        <button class="btn ghost block" style="margin-top:10px" data-act="logout">Log keluar</button></div></div>`;
      return;
    }
    if ((PORTAL === 'pusat') !== staffSide) {
      const other = staffSide ? 'pusat' : 'ibubapa';
      app.innerHTML = `<div class="center"><div style="max-width:340px">
        <strong style="color:var(--ink);font-size:18px">Akaun ini untuk ${esc(PORTAL_INFO[other].title)}</strong>
        <p style="margin:6px 0 16px">${esc(S.profile?.email || '')} ialah akaun ${staffSide ? 'pihak pusat' : 'ibu bapa'}. Sila guna portal yang betul.</p>
        <a class="btn block" href="${portalUrl(other)}">Buka ${esc(PORTAL_INFO[other].title)}</a>
        <button class="btn ghost block" style="margin-top:10px" data-act="logout">Log keluar dan guna akaun lain</button></div></div>`;
      return;
    }
    if (isKiosk() || S.kiosk) { if (!$('.kiosk')) renderKiosk(); return; }
    if (S.sscan) { if (!$('.sscan')) renderSScan(); return; }
    buildJI();
    const admin = isAdmin();
    const staff = isStaff();
    const tabs = admin ? ADMIN_TABS : staff ? USTAZ_TABS : PARENT_TABS;
    const views = admin ? ADMIN_VIEWS : staff ? USTAZ_VIEWS : PARENT_VIEWS;
    if (!views[S.tab]) S.tab = 'home';
    document.body.classList.toggle('dark', staff);
    document.body.classList.toggle('parent', !staff);
    const y = window.scrollY;
    if (staff) { renderStaffShell(admin, tabs, views); window.scrollTo(0, y); return; }
    app.innerHTML = `<div class="shell">
      <div class="side">
        <header class="top">
          <img src="icons/logo.svg" width="38" height="38" alt="">
          <div class="name"><strong>Al Firdaus Learning Centre</strong><span>${admin ? 'Pihak pusat' : staff ? myTitle() : 'Portal ibu bapa'}</span></div>
          <button class="icon-btn" data-act="reload" aria-label="Muat semula data">${icon('refresh')}</button>
        </header>
        <nav class="tabs" aria-label="Menu utama">
          ${tabs.map(([k, label, ic]) => `<button class="tab" data-act="tab" data-tab="${k}" ${S.tab === k || (S.tab === 'guru' && k === 'more') ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></button>`).join('')}
        </nav>
      </div>
      <main id="view" tabindex="-1">${(admin ? ADMIN_VIEWS : staff ? USTAZ_VIEWS : PARENT_VIEWS)[S.tab]()}</main>
    </div>`;
    syncHafForm();
    window.scrollTo(0, y);
  }

  /* Kerangka portal pusat: menu sisi berkumpulan (desktop), laci menu (telefon), bar atas dengan carian */
  function renderStaffShell(admin, tabs, views) {
    const nav = admin ? ADMIN_NAV : USTAZ_NAV;
    const cur = navKey();
    const aktif = S.d.students.filter((s) => s.status === 'aktif');
    const ids = new Set(aktif.map((s) => s.id));
    const todayAtt = S.d.attendance.filter((a) => a.attended_on === today() && ids.has(a.student_id));
    const hadir = todayAtt.filter((a) => a.status === 'hadir' || a.status === 'lewat').length;
    const unpaid = admin ? S.d.fees.filter((f) => f.period === monthStart() && f.status !== 'dibayar').length : 0;
    const guru = (S.d.teachers || []).filter((x) => x.is_active !== false);
    const guruIn = guru.filter((g) => (S.d.tattToday || []).some((a) => a.teacher_id === g.id)).length;
    const p = S.profile || {};
    const navHtml = nav.map(([group, items]) => `<div class="sn-g">${esc(group)}</div>${items.map(([k, label, ic]) => {
      const [tab, r] = k.split(':');
      const badge = k === 'fees' && unpaid ? `<span class="sn-badge">${unpaid}</span>` : '';
      return `<button class="sn-i" data-act="nav" data-tab="${tab}"${r ? ` data-r="${r}"` : ''}${cur === k || (S.tab === k) ? ' aria-current="page"' : ''}>${icon(ic)}<span>${esc(label)}</span>${badge}</button>`;
    }).join('')}`).join('');
    app.innerHTML = `<div class="sshell${S.navOpen ? ' nav-open' : ''}">
      <aside class="snav" aria-label="Menu utama">
        <div class="sn-brand"><img src="icons/logo.svg" width="40" height="40" alt=""><div><strong>Al Firdaus</strong><span>Learning Centre</span></div>
          <button class="icon-btn sn-close" data-act="navClose" aria-label="Tutup menu">${icon('close')}</button></div>
        <nav class="sn-list">${navHtml}</nav>
        <div class="sn-user"><span class="av">${esc((p.full_name || '?').trim()[0] || '?').toUpperCase()}</span>
          <div class="grow"><b>${esc(p.full_name || 'Pengguna')}</b><small>${admin ? 'Pentadbir' : myTitle()}</small></div>
          <button class="icon-btn" data-act="logout" aria-label="Log keluar" title="Log keluar">${icon('logout')}</button></div>
      </aside>
      <div class="sn-scrim" data-act="navClose"></div>
      <div class="smain">
        <header class="top stop">
          <button class="icon-btn" data-act="navOpen" aria-label="Buka menu">${icon('menu')}</button>
          <img src="icons/logo.svg" width="34" height="34" alt="">
          <div class="name"><strong>Al Firdaus Learning Centre</strong><span>${admin ? 'Pihak pusat' : myTitle()}</span></div>
          ${admin ? notifBtn('icon-btn') : ''}
          <button class="icon-btn" data-act="reload" aria-label="Muat semula data">${icon('refresh')}</button>
        </header>
        <div class="stbar">
          <label class="tb-search">${icon('search')}<input id="gsearch" type="search" placeholder="Cari nama pelajar, tekan Enter" value="${esc(S.search)}" autocomplete="off" aria-label="Cari pelajar"></label>
          <span class="tb-chip">${icon('check')}<b class="num">${todayAtt.length ? hadir : '-'}</b>/${aktif.length} hadir</span>
          ${admin ? `<button class="tb-chip" data-act="tab" data-tab="fees">${icon('coin')}<b class="num">${unpaid}</b> belum bayar</button>` : ''}
          ${admin && guru.length ? `<button class="tb-chip" data-act="tab" data-tab="guru">${icon('teacher')}<b class="num">${guruIn}/${guru.length}</b> guru</button>` : ''}
          <span class="tb-sp"></span>
          <button class="tb-icon" data-act="reload" aria-label="Muat semula data" title="Muat semula">${icon('refresh')}</button>
          ${admin ? notifBtn('tb-icon') : ''}
          ${admin ? `<button class="tb-icon" data-act="tab" data-tab="ann" aria-label="Pengumuman" title="Pengumuman">${icon('megaphone')}</button>` : ''}
          ${admin ? `<button class="tb-cta" data-act="newStudent">${icon('plus')}Pelajar baharu</button>`
            : `<button class="tb-cta" data-act="nav" data-tab="rekod" data-r="hafazan">${icon('plus')}Rekod bacaan</button>`}
        </div>
        <main id="view" class="${S.tab === 'home' ? 'wide' : ''}" tabindex="-1">${views[S.tab]()}</main>
      </div>
      <nav class="tabs" aria-label="Menu ringkas">
        ${tabs.map(([k, label, ic]) => `<button class="tab" data-act="tab" data-tab="${k}" ${S.tab === k || (k === 'more' && !tabs.some((t) => t[0] === S.tab)) ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></button>`).join('')}
      </nav>
    </div>`;
    syncHafForm();
  }

  /* Borang rekod bacaan: tunjuk medan ikut kategori dan jenis; medan tersembunyi dimatikan
     supaya tidak dihantar dan tidak diwajibkan. */
  function syncHafForm() {
    const f = document.getElementById('hafForm');
    if (!f) return;
    const cat = f.elements.category.value;
    const kindM = f.querySelector('#hafKindM')?.value;
    f.querySelectorAll('[data-cat]').forEach((g) => { g.hidden = !g.dataset.cat.split(' ').includes(cat); });
    f.querySelectorAll('[data-kind]').forEach((g) => { g.hidden = g.dataset.kind !== kindM; });
    f.querySelectorAll('[data-cat] input, [data-cat] select').forEach((el) => {
      el.disabled = !!el.closest('[hidden]');
    });
  }
  // Pelajar yang dicari/ditekan di Kehadiran terus dipilih dalam borang Bacaan.
  function carryStudent(id) {
    const st = byId(S.d.students, id); if (!st) return;
    S.lastStudent = id;
    S.hafHal = S.attHalaqah && inClass(st, S.attHalaqah) ? S.attHalaqah : '';
    const h = byId(S.d.halaqah, S.hafHal) || classesOf(st)[0];
    if (h?.category) S.recCat = h.category;
  }
  function setRecCat(cat) {
    S.recCat = cat;
    const f = document.getElementById('hafForm');
    if (!f) return;
    f.elements.category.value = cat;
    f.querySelectorAll('[data-act="recCat"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === cat)));
    const hint = f.querySelector('.seg + input + .hint');
    if (hint) hint.textContent = CAT[cat];
    syncHafForm();
  }

  /* ---------- Paparan: pihak pusat ---------- */
  const ADMIN_VIEWS = {
    home() {
      const admin = isAdmin();
      const aktif = S.d.students.filter((s) => s.status === 'aktif');
      const aktifIds = new Set(aktif.map((s) => s.id));
      const t = today();
      const present = (a) => a.status === 'hadir' || a.status === 'lewat';
      const todayAtt = S.d.attendance.filter((a) => a.attended_on === t && aktifIds.has(a.student_id));
      const hereSet = new Set(todayAtt.filter(present).map((a) => a.student_id));
      const hadirN = hereSet.size;
      const absentN = new Set(todayAtt.filter((a) => (a.status === 'tidak_hadir' || a.status === 'sakit') && !hereSet.has(a.student_id)).map((a) => a.student_id)).size;
      const readsToday = S.d.hafazan.filter((h) => h.recorded_on === t);
      const m = monthStart();
      const feeM = S.d.fees.filter((f) => f.period === m);
      const paidM = feeM.filter((f) => f.status === 'dibayar');
      const unpaidM = feeM.filter((f) => f.status !== 'dibayar');
      const target = sum(feeM, (f) => f.amount); const got = sum(paidM, (f) => f.amount);
      const pct = target ? Math.round((100 * got) / target) : 0;
      const notGen = aktif.filter((s) => !feeM.some((f) => f.student_id === s.id && isMonthly(f))).length;
      const owe = {};
      S.d.fees.filter((f) => f.status !== 'dibayar' && f.period <= m).forEach((f) => { (owe[f.student_id] ||= { n: 0, amt: 0 }); owe[f.student_id].n++; owe[f.student_id].amt += Number(f.amount || 0); });
      const oweList = Object.entries(owe).sort((a, b) => b[1].amt - a[1].amt);
      const oweTotal = sum(oweList, ([, o]) => o.amt);
      const months = Array.from({ length: 6 }, (_, i) => shiftMonth(m, i - 5));
      const trend = months.map((mm) => { const fs = S.d.fees.filter((f) => f.period === mm); return { mm, target: sum(fs, (f) => f.amount), got: sum(fs.filter((f) => f.status === 'dibayar'), (f) => f.amount) }; });
      const peak = Math.max(1, ...trend.map((x) => x.target));
      const paidOn = (d) => sum(S.d.fees.filter((f) => f.status === 'dibayar' && f.paid_on === d), (f) => f.amount);
      const cntOn = (d) => S.d.fees.filter((f) => f.status === 'dibayar' && f.paid_on === d).length;
      const days7 = Array.from({ length: 7 }, (_, i) => addDays(i - 6));
      const daily = days7.map((d) => ({ d, got: paidOn(d), n: cntOn(d) }));
      const dpeak = Math.max(1, ...daily.map((x) => x.got));
      const kMode = S.dashK || 'today';
      const kVal = kMode === 'today' ? daily[6].got : kMode === 'yday' ? daily[5].got : sum(daily, (x) => x.got);
      const kCnt = kMode === 'today' ? daily[6].n : kMode === 'yday' ? daily[5].n : sum(daily, (x) => x.n);
      const cMode = S.dashC || 'day';
      const dayShort = (d) => parseDate(d).toLocaleDateString('ms-MY', { weekday: 'short' }).slice(0, 3);
      const kfmt = (v) => (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(Math.round(v)));
      const prevGot = trend[4].got;
      const mon = (mm) => parseDate(mm).toLocaleDateString('ms-MY', { month: 'short' });
      const guru = (S.d.teachers || []).filter((x) => x.is_active !== false);
      const tToday = S.d.tattToday || [];
      const guruHadir = guru.filter((g) => tToday.some((a) => a.teacher_id === g.id)).length;
      const noClass = aktif.filter((s) => !classIds(s).length);
      const since30 = addDays(-30);
      const absent3 = aktif.filter((s) => S.d.attendance.filter((a) => a.student_id === s.id && a.attended_on >= since30 && a.status === 'tidak_hadir').length >= 3);
      const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()));
      const greet = hour < 12 ? 'Selamat pagi' : hour < 15 ? 'Selamat tengah hari' : hour < 19 ? 'Selamat petang' : 'Selamat malam';
      const who = admin ? (firstName(S.profile?.full_name) || 'Pentadbir')
        : (() => { const nm = firstName(String(S.profile?.full_name || '').replace(/^\s*((ustaz|ustazah|tuan|encik|en\.?|puan|pn\.?|cik|haji|hj\.?|hajah|hjh\.?)\s+)+/i, ''));
          const nice = nm ? nm.charAt(0).toUpperCase() + nm.slice(1).toLowerCase() : '';
          return myGender() ? (nice ? `${myTitle()} ${nice}` : myTitle()) : (nice || 'Ustaz / ustazah'); })();
      const hj = hijri();
      const dot = (c) => `<i class="dot dot-${c}"></i>`;

      // ---- Jubin statistik
      const tile = (n, label, ic, tone, frac) => `<div class="dt dt-${tone}"><div class="dt-ic">${icon(ic)}</div><div class="dt-n num">${n}</div><div class="dt-l">${esc(label)}</div>
        <div class="dt-bar"><i style="width:${Math.max(0, Math.min(100, Math.round((frac || 0) * 100)))}%"></i></div></div>`;
      const tiles = [
        tile(aktif.length, 'Pelajar aktif', 'users', 'blue', 1),
        tile(todayAtt.length ? hadirN : '-', 'Hadir hari ini', 'cal', 'green', aktif.length ? hadirN / aktif.length : 0),
        tile(absentN, 'Tidak hadir', 'close', 'red', todayAtt.length ? absentN / todayAtt.length : 0),
        tile(readsToday.length, 'Bacaan hari ini', 'book', 'violet', aktif.length ? readsToday.length / aktif.length : 0),
        admin && guru.length ? tile(`${guruHadir}/${guru.length}`, 'Guru hadir', 'users', 'gold', guruHadir / guru.length) : tile(S.d.halaqah.length, 'Kelas', 'home', 'gold', 1)
      ].join('');

      // ---- Perlu perhatian
      const att = [];
      if (aktif.length && !todayAtt.length) att.push(['cal', 'warn', 'Kehadiran hari ini belum direkod', 'Tekan untuk merekod', 'data-act="nav" data-tab="rekod" data-r="hadir"']);
      if (admin && notGen) att.push(['coin', 'warn', `Yuran ${fmtMonth(m).split(' ')[0]} belum dijana`, `${notGen} pelajar aktif`, 'data-act="tab" data-tab="fees"']);
      if (admin && oweList.filter(([, o]) => o.n > 1).length) att.push(['coin', 'bad', `${oweList.filter(([, o]) => o.n > 1).length} pelajar tertunggak lebih sebulan`, `Jumlah tunggakan ${rm(oweTotal)}`, 'data-act="tab" data-tab="fees"']);
      if (absent3.length) att.push(['close', 'bad', `${absent3.length} pelajar tidak hadir 3 kali atau lebih`, absent3.slice(0, 2).map((s) => s.full_name).join(', ') + (absent3.length > 2 ? '…' : ''), `data-act="student" data-id="${absent3[0].id}"`]);
      const pendR = pendingReads(t, '');
      if (pendR.length) att.push(['book', 'warn', `${pendR.length} pelajar hadir hari ini belum direkod bacaan`, pendR.slice(0, 2).map((x) => x.full_name).join(', ') + (pendR.length > 2 ? '…' : ''), 'data-act="nav" data-tab="rekod" data-r="hadir"']);
      const claimWait = (S.d.claims || []).filter((c) => c.status === 'menunggu');
      const staffReq = admin ? (S.d.profiles || []).filter((p) => p.staff_request && p.role === 'penjaga').length : 0;
      const linkReq = admin ? (S.d.linkreqs || []).filter((r) => r.status === 'menunggu').length : 0;
      if (admin && (S.d.guardians || []).length) { const rc = regCounts(); const left = rc.act.length - rc.done; if (left > 0) att.push(['user', 'warn', `${left} pelajar belum ada ibu bapa berdaftar`, `${rc.done}/${rc.act.length} sudah daftar · tekan untuk semak`, 'data-act="regGo"']); }
      const qrWait = admin ? pendingNotices().length : 0;
      if (qrWait) att.push(['coin', 'warn', `${qrWait} bayaran QR menunggu pengesahan`, `Jumlah ${rm(sum(pendingNotices(), (n) => n.amount))} · semak di Yuran`, 'data-act="nav" data-tab="fees"']);
      if (linkReq) att.push(['user', 'warn', `${linkReq} permohonan pautan anak`, 'Semak dan pautkan di Ibu bapa', 'data-act="nav" data-tab="ibubapa"']);
      if (staffReq) att.push(['user', 'warn', `${staffReq} permohonan staf baharu`, 'Luluskan di Pengguna & peranan', 'data-act="nav" data-tab="users"']);
      if (admin && claimWait.length) att.push(['clock', 'warn', `${claimWait.length} tuntutan guru menunggu kelulusan`, `Jumlah ${rm(sum(claimWait, (c) => c.amount))}`, 'data-act="nav" data-tab="tuntutan"']);
      const claimOwe = (S.d.claims || []).filter((c) => c.status === 'belum' && c.work_date >= m);
      if (admin && claimOwe.length) att.push(['clock', 'info', `Tuntutan guru belum dibayar ${rm(sum(claimOwe, (c) => c.amount))}`, `${claimOwe.length} sesi bulan ini`, 'data-act="nav" data-tab="tuntutan"']);
      if (noClass.length) att.push(['users', 'info', `${noClass.length} pelajar belum ada kelas`, noClass.slice(0, 2).map((s) => s.full_name).join(', '), 'data-act="tab" data-tab="students"']);
      if (admin && guru.length && guruHadir < guru.length) att.push(['users', 'info', `${guru.length - guruHadir} guru belum imbas masuk`, 'Kehadiran guru hari ini', 'data-act="tab" data-tab="guru"']);
      const attHtml = att.length ? att.map(([ic, tone, a, b, act]) => `<button class="att-item at-${tone}" ${act}><span class="ai-ic">${icon(ic)}</span><span class="grow"><b>${esc(a)}</b><small>${esc(b)}</small></span></button>`).join('')
        : '<div class="att-ok">Semua teratur. Tiada perkara yang perlu perhatian.</div>';

      // ---- Kelas
      const kelasHtml = Object.keys(CAT).map((cat) => {
        const hs = S.d.halaqah.filter((h) => (h.category || 'tahfiz') === cat);
        if (!hs.length) return '';
        const n = aktif.filter((s) => hs.some((h) => inClass(s, h.id))).length;
        return `<div class="kc-head">${dot(cat)}<b>${esc(CAT_SHORT[cat])}</b><span>${n} pelajar · ${hs.length} kelas</span></div>
          <div class="kc-grid">${hs.map((h) => {
            const ids = aktif.filter((s) => inClass(s, h.id)).map((s) => s.id);
            const rec = todayAtt.filter((a) => ids.includes(a.student_id) && attIn(a, h.id));
            const hd = rec.filter(present).length;
            return `<button class="kc kc-${cat}" data-act="classAtt" data-id="${h.id}"><div class="kc-top"><b>${esc(h.name)}</b>${dot(rec.length ? 'live' : 'idle')}</div>
              <div class="kc-sch">${esc(h.schedule || 'Tiada jadual')}</div>
              <div class="kc-n"><span class="num">${ids.length}</span> pelajar</div>
              <div class="kc-st">${rec.length ? `${hd} hadir hari ini` : 'Belum direkod hari ini'}</div>
              <div class="kc-bar"><i style="width:${ids.length ? Math.round((100 * hd) / ids.length) : 0}%"></i></div></button>`;
          }).join('')}</div>`;
      }).join('');

      // ---- Lajur kanan
      const recent = S.d.hafazan.slice(0, 6);
      const recentHtml = recent.length ? recent.map((h) => `<button class="rl" data-act="student" data-id="${h.student_id}"><span class="rl-ic k-${esc(h.kind)}">${icon('book')}</span>
          <span class="grow"><b>${esc(stuName(h.student_id))}</b><small>${hafTitle(h)}${h.teacher_name ? ' · ' + esc(h.teacher_name) : ''}</small></span>${gradeBadge(h.grade)}</button>`).join('')
        : '<p class="hint" style="padding:8px 2px">Belum ada rekod bacaan.</p>';
      const oweHtml = oweList.length ? oweList.slice(0, 5).map(([sid, o]) => `<button class="rl" data-act="student" data-id="${sid}"><span class="rl-ic k-owe">${icon('coin')}</span>
          <span class="grow"><b>${esc(stuName(sid))}</b><small>${o.n} bulan belum dibayar</small></span><span class="badge ${o.n > 1 ? 'bad' : 'warn'}">${rm(o.amt)}</span></button>`).join('')
        : '<p class="hint" style="padding:8px 2px">Tiada tunggakan.</p>';
      const guruHtml = guru.length ? guru.slice(0, 6).map((g) => {
          const a = tToday.find((x) => x.teacher_id === g.id);
          const late = a && isLate(a, g);
          return `<div class="rl"><span class="av">${esc((g.full_name.replace(/^(Ustazah|Ustaz)\s+/i, '')[0] || '?').toUpperCase())}</span>
            <span class="grow"><b>${esc(g.full_name)}</b><small>${a ? `Masuk ${klClock(a.clock_in)}` : 'Belum imbas'}</small></span>
            <span class="badge ${a ? (late ? 'warn' : 'ok') : ''}">${a ? (late ? 'Lewat' : 'Hadir') : 'Belum'}</span></div>`;
        }).join('') : '<p class="hint" style="padding:8px 2px">Belum ada guru berdaftar.</p>';

      const spark = (() => {
        const v = trend.map((x) => x.got); const mx = Math.max(1, ...v);
        const pts = v.map((y, i) => `${(i * 100) / 5},${30 - (y / mx) * 26}`).join(' ');
        return `<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
      })();

      return `<div class="dash">
        <div class="dcol dcol-l">
          <section class="dcard greet">
            <div class="greet-hi">${esc(greet)}, ${esc(who)} <span aria-hidden="true">👋</span></div>
            <div class="clock num" id="dashClock">${esc(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()).replace(':', ' : '))}</div>
            <div class="greet-d">${esc(fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${hj ? `<br><span class="gold-t">${esc(hj)}</span>` : ''}</div>
            <ul class="greet-l">
              <li>${icon('users')}<span>${aktif.length} pelajar aktif dalam ${S.d.halaqah.length} kelas</span></li>
              <li>${icon('cal')}<span>${todayAtt.length ? `${hadirN} hadir, ${absentN} tidak hadir hari ini` : 'Kehadiran hari ini belum direkod'}</span></li>
              <li>${icon('book')}<span>${readsToday.length} rekod bacaan hari ini</span></li>
              ${admin ? `<li>${icon('coin')}<span>Kutipan ${esc(fmtMonth(m).split(' ')[0])}: ${rm(got)} (${paidM.length} bayaran)</span></li>` : ''}
            </ul>
          </section>
          <section class="dcard"><div class="dh">${icon('more')}<b>Perlu perhatian</b><span>${att.length} perkara</span></div>${attHtml}</section>
        </div>

        <div class="dcol dcol-m">
          <div class="dtiles">${tiles}</div>
          ${admin ? `<div class="money">
            <section class="dcard mc mc-main"><div class="mc-h">${icon('coin')}<span>Kutipan</span>${spark}</div>
              <div class="mc-tabs">${[['today', 'Hari ini'], ['yday', 'Semalam'], ['7d', '7 hari']].map(([k, l]) => `<button data-act="dashK" data-k="${k}" aria-pressed="${kMode === k}">${l}</button>`).join('')}</div>
              <div class="mc-v"><small>RM</small>${esc(Number(kVal).toLocaleString('ms-MY', { maximumFractionDigits: 2 }))}</div>
              <div class="mc-s">${kCnt} bayaran</div></section>
            <section class="dcard mc"><div class="mc-h">${icon('cal')}<span>Bulan ini</span></div>
              <div class="mc-v"><small>RM</small>${esc(Number(got).toLocaleString('ms-MY', { maximumFractionDigits: 0 }))}</div>
              <div class="mc-s">${prevGot ? `${got >= prevGot ? '↑' : '↓'} ${Math.abs(Math.round(((got - prevGot) / prevGot) * 100))}% vs bulan lepas` : `${pct}% daripada sasaran`}</div><div class="dt-bar"><i style="width:${pct}%"></i></div></section>
            <section class="dcard mc mc-red"><div class="mc-h">${icon('coin')}<span>Belum bayar</span></div>
              <div class="mc-v"><small>RM</small>${esc(Number(sum(unpaidM, (f) => f.amount)).toLocaleString('ms-MY', { maximumFractionDigits: 0 }))}</div>
              <div class="mc-s">${unpaidM.length} yuran bulan ini</div></section>
          </div>` : ''}
          ${dailyReport(false)}
          <section class="dcard"><div class="dh">${icon('home')}<b>Status kelas</b><span>${aktif.length} pelajar</span></div>
            ${kelasHtml || '<p class="hint">Belum ada kelas. Tambah di Pengurusan → Kelas.</p>'}</section>
          ${admin ? `<section class="dcard dchart"><div class="dh">${icon('coin')}<b>${cMode === 'day' ? 'Kutipan 7 hari' : 'Kutipan 6 bulan'}</b>
              <span class="mc-tabs sm">${[['day', '7 hari'], ['mon', '6 bulan']].map(([k, l]) => `<button data-act="dashC" data-k="${k}" aria-pressed="${cMode === k}">${l}</button>`).join('')}</span>
              <span>${rm(cMode === 'day' ? sum(daily, (x) => x.got) : sum(trend, (x) => x.got))}</span></div>
            <div class="dtrend${cMode === 'day' ? ' d7' : ''}">${cMode === 'day'
              ? daily.map((x, i) => `<div class="dtc${i === 6 ? ' now' : ''}" title="${esc(fmtDate(x.d))}: ${rm(x.got)}"><div class="dtv num">${kfmt(x.got)}</div>
                  <div class="dtb"><i class="v" style="height:${Math.max(3, Math.round((100 * x.got) / dpeak))}%"></i></div><div class="dtl">${esc(dayShort(x.d))}</div></div>`).join('')
              : trend.map((x) => `<div class="dtc${x.mm === m ? ' now' : ''}" title="${esc(fmtMonth(x.mm))}: ${rm(x.got)} daripada ${rm(x.target)}">
              <div class="dtv num">${kfmt(x.got)}</div>
              <div class="dtb"><i class="g" style="height:${Math.round((100 * x.target) / peak)}%"></i><i class="v" style="height:${Math.round((100 * x.got) / peak)}%"></i></div>
              <div class="dtl">${esc(mon(x.mm))}</div></div>`).join('')}</div></section>` : ''}
        </div>

        <div class="dcol dcol-r">
          <section class="dcard"><div class="dh">${icon('book')}<b>Bacaan terkini</b><button class="link" data-act="nav" data-tab="rekod" data-r="hafazan">Rekod baharu</button></div>${recentHtml}</section>
          ${admin ? `<section class="dcard"><div class="dh">${icon('coin')}<b>Tunggakan</b><span>${oweList.length ? rm(oweTotal) : ''}</span></div>${oweHtml}</section>` : ''}
          ${admin ? `<section class="dcard"><div class="dh">${icon('users')}<b>Guru hari ini</b><span>${guruHadir}/${guru.length} hadir</span></div>${guruHtml}</section>` : ''}
          <section class="dcard"><div class="dh">${icon('more')}<b>Pengumuman</b>${admin ? '<button class="link" data-act="tab" data-tab="ann">Urus</button>' : ''}</div>
            ${S.d.ann.slice(0, 2).map((a) => `<div class="rl"><span class="grow"><b>${esc(a.title)}</b><small>${esc(a.body).slice(0, 90)}</small></span></div>`).join('') || '<p class="hint" style="padding:8px 2px">Tiada pengumuman.</p>'}</section>
        </div>
      </div>`;
    },

    students() {
      return `<div class="page-head"><h1>Pelajar</h1><p class="sub">${S.d.students.length} pelajar didaftarkan</p></div>
        <div class="search"><input type="search" id="search" placeholder="Cari nama pelajar" value="${esc(S.search)}" aria-label="Cari pelajar" autocomplete="off"></div>
        ${isAdmin() ? `<div style="margin:12px 16px 0"><button class="btn block" data-act="newStudent">${icon('plus')}Tambah pelajar</button></div>` : ''}
        ${studentFilter()}
        <div class="panel" id="studentList">${studentList()}</div>`;
    },

    rekod() {
      return `<div class="page-head"><h1>Rekod harian</h1></div>
        <div class="seg" role="group" aria-label="Jenis rekod">
          <button data-act="recTab" data-r="hadir" aria-pressed="${S.rekod === 'hadir'}">Kehadiran</button>
          <button data-act="recTab" data-r="hafazan" aria-pressed="${S.rekod === 'hafazan'}">Bacaan</button>
        </div>${S.rekod === 'hadir' ? attendanceView() : hafazanForm()}`;
    },

    fees() {
      if (onlinePay() && !S.payTokBusy) setTimeout(() => ensurePayTokens(true), 0);
      const feeM = S.d.fees.filter((f) => f.period === S.month);
      const paid = feeM.filter((f) => f.status === 'dibayar');
      const unpaid = feeM.filter((f) => f.status !== 'dibayar');
      const waivedM = (S.d.feesWaived || []).filter((f) => f.period === S.month);
      const missing = feePlan(0).length;
      const noClassFee = missing - feePlan(null).length;
      if (S.month <= monthStart() && S.month >= AUTO_FEE_FROM && missing > noClassFee && !(S.autoFeeDone || {})[S.month]) setTimeout(() => autoFees([S.month]), 0);
      const row = (f) => `<div class="row"><div class="grow"><div class="t">${esc(stuName(f.student_id))}</div>
        <div class="s">${esc(classNames(byId(S.d.students, f.student_id) || {}) || 'Tiada kelas')} · ${isMonthly(f) ? '' : 'Yuran pendaftaran, '}<b>${rm(f.amount)}</b>${f.status === 'dibayar' && f.paid_on ? ` · dibayar ${fmtDate(f.paid_on)} (${esc(viaTxt(f).toLowerCase())})` : ''}${f.paid_via === 'online' ? ' <span class="badge ok">Online</span>' : ''}</div>
        ${f.paid_via && f.paid_via !== 'tunai' && f.reference ? `<div class="s">Rujukan: ${esc(f.reference)}</div>` : ''}
        ${feeExtra(f) ? `<div class="s">${esc(feeExtra(f))}</div>` : ''}</div>
        <div class="row-btns">${f.status === 'dibayar'
          ? `<button class="btn ghost sm" data-act="feeEdit" data-id="${f.id}" aria-label="Ubah yuran ${esc(stuName(f.student_id))}">Ubah</button><button class="btn ghost sm" data-act="feeReceipt" data-id="${f.id}">Resit</button><button class="btn ghost sm" data-act="feeUnpay" data-id="${f.id}" aria-label="Batalkan bayaran ${esc(stuName(f.student_id))}">Dibayar</button>`
          : `${(() => { const l = remindLink(famOf(f.student_id)); return l ? `<a class="btn wa sm icon-only" target="_blank" rel="noopener" href="${l}" title="Peringatan WhatsApp" aria-label="Peringatan WhatsApp kepada penjaga ${esc(stuName(f.student_id))}">${WA_ICON}</a>` : ''; })()}<button class="btn ghost sm" data-act="feeEdit" data-id="${f.id}" aria-label="Ubah yuran ${esc(stuName(f.student_id))}">Ubah</button>${isPendingFee(f) ? '<span class="badge warn">QR menunggu</span>' : ''}<button class="btn sm" data-act="feePay" data-id="${f.id}">Tanda dibayar</button>`}</div></div>`;
      return `<div class="page-head"><h1>Yuran</h1></div>
        <div class="month-nav"><button class="icon-btn" data-act="feeMonth" data-n="-1" aria-label="Bulan sebelum">‹</button><strong>${esc(fmtMonth(S.month))}</strong><button class="icon-btn" data-act="feeMonth" data-n="1" aria-label="Bulan seterusnya">›</button></div>
        <div class="panel"><dl class="ledger">
          <div><dt>Dikutip</dt><dd style="font-size:20px">${rm(sum(paid, (f) => f.amount))}</dd></div>
          <div><dt>Belum dijelaskan</dt><dd style="font-size:20px">${rm(sum(unpaid, (f) => f.amount))}</dd></div></dl></div>
        <p class="hint" style="margin:8px 16px 0">Yuran bulanan dijana secara automatik mengikut yuran kelas setiap pelajar. Pelajar yang langsung tidak hadir sepanjang bulan digugurkan yurannya secara automatik selepas bulan tamat.${S.month > monthStart() ? ' Yuran bulan ini akan dijana bila bulan bermula.' : ''}</p>
        ${noClassFee && S.month <= monthStart() ? `<div class="alert warn" style="margin:10px 16px 0">${noClassFee} pelajar aktif tiada yuran kelas, jadi yuran mereka tidak dapat dijana. Tetapkan yuran bulanan di <b>Kelas → Ubah</b>, atau masukkan pelajar ke dalam kelas. <button class="link" data-act="genFees">Jana secara manual</button></div>` : ''}
        ${noticeBlock()}
        ${classFeeTable(feeM)}
        ${unpaid.length ? `<div style="margin:10px 16px 0"><button class="btn wa block" data-act="feeRemindAll">${WA_ICON}Peringatan yuran WhatsApp</button></div>` : ''}
        ${feeReport()}${sibBlock()}
        ${onlinePay() ? payCard(paid) : ''}
        ${feeM.length > 8 ? `<div class="search"><input type="search" id="feeSearch" placeholder="Cari nama pelajar" value="${esc(S.feeSearch || '')}" autocomplete="off" aria-label="Cari yuran pelajar"></div>` : ''}
        <div id="feeLists">${feeLists(unpaid, paid, row)}</div>
        ${waivedBlock()}
        ${!onlinePay() ? `<p class="hint" style="margin:20px 16px 0;text-align:center">${qrOn() ? 'Ibu bapa boleh bayar dengan QR DuitNow di portal dan pusat mengesahkannya.' : 'Bayaran tunai sahaja.'} <button class="btn ghost sm" data-act="qrToggle" style="margin-left:6px">${qrOn() ? 'Matikan QR' : 'Hidupkan QR'}</button> <button class="btn ghost sm" data-act="onlineToggle" style="margin-left:6px">Hidupkan Bayarcash</button></p>` : ''}
        ${!feeM.length && !missing ? empty('Tiada yuran bulan ini', S.month > monthStart() ? 'Yuran akan dijana secara automatik bila bulan ini bermula.' : 'Tambah pelajar aktif dan tetapkan yuran kelas.') : ''}`;
    },

    more() {
      const parents = S.d.profiles.filter((p) => p.role === 'penjaga');
      const link = (tab, t, sub) => `<button class="panel pad link-card" data-act="tab" data-tab="${tab}"><div class="grow"><div class="t">${t}</div><div class="s">${sub}</div></div><span aria-hidden="true">›</span></button>`;
      return `<div class="page-head"><h1>Lagi</h1></div>
        ${link('kelas', `Kelas (${S.d.halaqah.length})`, 'Tambah kelas, jadual, yuran dan lokasi')}
        ${link('guru', 'Guru dan kehadiran guru', 'Imbasan muka, laporan masuk dan keluar, mod kiosk')}
        ${link('tuntutan', 'Tuntutan guru', 'Bayaran guru mengikut jam mengajar')}
        ${link('iklan', 'Halaman iklan', 'Ubah program, jadual dan yuran di alfirdauscentre.com/program')}
        ${link('ibubapa', `Ibu bapa (${parents.length})`, 'Ibu bapa berdaftar dan anak yang dipautkan')}
        ${link('ann', `Pengumuman (${S.d.ann.length})`, 'Hantar dan urus pengumuman kepada ibu bapa')}
        ${link('users', `Pengguna dan peranan (${S.d.profiles.length})`, 'Pentadbir, ustaz, ibu bapa dan peranti kiosk')}
        ${accountBlock()}`;
    },
    ann() { return `<div class="page-head"><h1>Pengumuman</h1></div><div class="panel pad">
          <form data-form="announcement">
            <label class="f"><span>Tajuk</span><input name="title" required maxlength="120"></label>
            <label class="f"><span>Mesej</span><textarea name="body" required></textarea></label>
            <button class="btn block" type="submit">Hantar pengumuman</button>
          </form>
          ${S.d.ann.length ? `<div class="panel" style="margin:16px 0 0">${S.d.ann.map((a) => `<div class="ann"><div style="display:flex;gap:8px;align-items:flex-start"><div class="grow"><div class="t">${esc(a.title)}</div><div class="s">${fmtDate(localDay(a.created_at))}</div></div><button class="btn danger sm" data-act="annDel" data-id="${a.id}">Padam</button></div><div class="body">${esc(a.body)}</div></div>`).join('')}</div>` : ''}
        </div>`; },
    kelas() { return `<div class="page-head"><h1>Kelas</h1><p class="sub">${S.d.halaqah.length} kelas</p></div>
          <details class="fold"><summary>+ Tambah kelas baharu</summary><div class="inner">${halaqahForm(null)}</div></details><div class="panel pad">
          ${S.d.halaqah.length ? `<div class="panel" style="margin:0">${S.d.halaqah.map((h) => `<div class="row"><div class="grow"><div class="t">${esc(h.name)}</div><div class="s">${esc([CAT_SHORT[h.category] || CAT_SHORT.tahfiz, h.teacher_name, h.schedule].filter(Boolean).join(', '))}</div><div class="s">${esc([h.monthly_fee != null ? rm(h.monthly_fee) + ' sebulan' : '', h.registration_fee != null ? 'daftar ' + rm(h.registration_fee) : '', h.location].filter(Boolean).join(', '))}</div><div class="s">Bayaran guru ${rm(h.hourly_rate ?? 18)} sejam, ${Number(h.session_hours ?? 1)} jam setiap sesi</div></div><button class="btn ghost sm" data-act="halEdit" data-id="${h.id}">Ubah</button></div>`).join('')}</div>` : ''}
        </div>`; },
    ibubapa() {
      const regView = regStatusView();
      if (S.parTab === 'pelajar') return regView;
      const parents = S.d.profiles.filter((p) => p.role === 'penjaga');
      const term = (S.parentSearch || '').trim().toLowerCase();
      const list = parents.filter((p) => !term || `${p.full_name || ''} ${p.email || ''} ${p.phone || ''}`.toLowerCase().includes(term));
      const reqs = (S.d.linkreqs || []).filter((r) => r.status === 'menunggu');
      const autos = (S.d.linkreqs || []).filter((r) => r.status === 'dipautkan' && r.auto).slice(0, 8);
      const pName = (id) => { const p = byId(S.d.profiles, id); return p ? (p.full_name || p.email) : 'Ibu bapa'; };
      if (reqs.length && !S.sugBusy) setTimeout(loadSuggestions, 0);
      return `<div class="page-head"><h1>Ibu bapa</h1><p class="sub">${parents.length} berdaftar</p></div>${parTabs()}
        ${reqs.length ? `<h2 class="sec-title">Permohonan pautan anak (${reqs.length})</h2><div class="panel">${reqs.map((r) => {
          const sug = (S.sug || {})[r.id];
          return `<div class="row req-row" style="flex-wrap:wrap;gap:8px 12px;align-items:flex-start"><div class="grow"><div class="t">${esc(r.child_name)}</div>
            <div class="s">${r.child_dob ? `Lahir ${esc(fmtDate(r.child_dob, { day: 'numeric', month: 'short', year: 'numeric' }))} · ` : ''}${esc(r.relationship)}: ${esc(pName(r.guardian_id))} · ${esc(fmtDate(String(r.created_at).slice(0, 10)))}</div>
            <div class="sug">${sug ? (sug.length ? sug.map((x) => `<button class="btn sm ${x.score >= 0.5 ? '' : 'ghost'}" data-act="linkOk" data-id="${r.id}" data-sid="${x.student_id}" title="Padanan ${Math.round(x.score * 100)}%">Pautkan: ${esc(x.full_name)}</button>`).join('') : '<span class="hint">Tiada cadangan.</span>') : '<span class="hint">Mencari nama terdekat…</span>'}</div></div>
            <div class="row-btns"><button class="btn ghost sm" data-act="linkPick" data-id="${r.id}">Cari lain</button><button class="btn ghost sm" data-act="linkNo" data-id="${r.id}">Tolak</button></div></div>`;
        }).join('')}</div><p class="hint" style="margin:6px 16px 0">Nama yang ditaip ibu bapa tidak sama tepat dengan rekod, atau maklumat bercanggah. Tekan cadangan yang betul untuk memautkan.</p>` : ''}
        ${autos.length ? `<details class="fold" style="margin:12px 16px 0"><summary>Dipautkan automatik baru-baru ini (${autos.length})</summary><div class="inner">${autos.map((r) => `<div class="row"><div class="grow"><div class="t">${esc(stuName(r.student_id))}</div><div class="s">${esc(r.relationship)}: ${esc(pName(r.guardian_id))} · ${esc(fmtDate(String(r.created_at).slice(0, 10)))}</div></div>
          <button class="btn ghost sm" data-act="parentEdit" data-id="${r.guardian_id}">Semak</button></div>`).join('')}</div></details>` : ''}
        ${parents.length > 5 ? `<div class="search"><input type="search" id="parentSearch" placeholder="Cari nama, e-mel atau telefon" value="${esc(S.parentSearch || '')}" autocomplete="off" aria-label="Cari ibu bapa"></div>` : ''}
        <div class="panel" id="parentList">${parentRows(list, parents.length)}</div>
        <p class="hint" style="margin:10px 16px 0">Ibu bapa mendaftar sendiri di Portal Ibu Bapa. Tekan <b>Ubah</b> untuk menukar nama, telefon atau anak yang dipautkan.</p>`;
    },
    users() { const reqs = S.d.profiles.filter((p) => p.staff_request && p.role === 'penjaga');
      return `<div class="page-head"><h1>Pengguna dan peranan</h1></div>
      ${reqs.length ? `<h2 class="sec-title">Permohonan staf baharu (${reqs.length})</h2><div class="panel">${reqs.map((p) => `<div class="row urow"><div class="grow"><div class="t">${esc(honor(p.full_name || 'Tanpa nama', p.gender))}</div>
          <div class="s">${esc([p.email, p.phone].filter(Boolean).join(' · '))}${p.created_at ? ` · daftar ${esc(fmtDate(p.created_at.slice(0, 10)))}` : ''}</div></div>
          <div class="row-btns"><button class="btn sm" data-act="staffOk" data-id="${p.id}">Luluskan sebagai ${titleOf(p.gender)}</button><button class="btn ghost sm" data-act="staffNo" data-id="${p.id}">Tolak</button></div></div>`).join('')}</div>
        <p class="hint" style="margin:6px 16px 0">Luluskan = peranan Ustaz / ustazah ditetapkan, dan rekod guru dicipta serta dipautkan secara automatik.</p>` : ''}
      ${userTabs()}
      <div class="search"><input type="search" id="userSearch" placeholder="Cari nama, e-mel atau telefon" value="${esc(S.userSearch || '')}" autocomplete="off" aria-label="Cari pengguna"></div>
      <div class="panel" id="userList">${userRows()}</div>
      <p class="hint" style="margin:10px 16px 0">${USER_HINT[userTab()]}</p>`; },
    akaun() { return `<div class="page-head"><h1>Akaun saya</h1></div>${accountBlock(true)}`; }
  };

  /* Pengguna: dipecahkan ikut peranan; peranan ditukar melalui butang (bukan dropdown) supaya tidak tertukar */
  const USER_TABS = [['ustaz', 'Pengajar'], ['penjaga', 'Ibu bapa'], ['admin', 'Pentadbir'], ['kiosk', 'Kiosk']];
  const USER_HINT = {
    ustaz: 'Pengajar boleh merekod kehadiran dan bacaan, tetapi tidak boleh mengurus pelajar, yuran atau pengumuman. Guru baharu mendaftar sendiri dan muncul di <b>Permohonan staf baharu</b>.',
    penjaga: 'Ibu bapa hanya nampak maklumat anak sendiri. Urus pautan anak di <b>Lagi → Ibu bapa</b>.',
    admin: 'Pentadbir mempunyai akses penuh ke semua data dan tetapan.',
    kiosk: 'Peranti kiosk ialah akaun khas untuk tablet imbasan muka guru di pusat: ia hanya boleh mengimbas, tidak boleh melihat data lain.'
  };
  const userTab = () => (USER_TABS.some(([k]) => k === S.userTab) ? S.userTab : 'ustaz');
  function userTabs() {
    const n = (k) => S.d.profiles.filter((p) => p.role === k && !(k === 'penjaga' && p.staff_request)).length;
    const tabs = USER_TABS.filter(([k]) => k !== 'kiosk' || n('kiosk'));
    return `<div class="seg fee-tabs user-tabs" role="tablist" aria-label="Jenis pengguna">${tabs.map(([k, v]) => `<button type="button" role="tab" data-act="userTab" data-t="${k}" aria-pressed="${userTab() === k}"><b>${v}</b><small>${n(k)} akaun</small></button>`).join('')}</div>`;
  }
  function userRows() {
    const tab = userTab(); const t = (S.userSearch || '').trim().toLowerCase();
    const all = S.d.profiles.filter((p) => p.role === tab && !(tab === 'penjaga' && p.staff_request))
      .sort((a, b) => (a.full_name || a.email || '').localeCompare(b.full_name || b.email || '', 'ms'));
    const list = all.filter((p) => !t || `${p.full_name || ''} ${p.email || ''} ${p.phone || ''}`.toLowerCase().includes(t));
    if (!all.length) return `<div class="empty">Tiada akaun ${esc((USER_TABS.find(([k]) => k === tab) || [])[1] || '').toLowerCase()}.</div>`;
    if (!list.length) return '<div class="empty">Tiada padanan.</div>';
    return list.map((p) => {
      const nm = tab === 'ustaz' ? honor(p.full_name || 'Tanpa nama', p.gender) : (p.full_name || 'Tanpa nama');
      const kids = tab === 'penjaga' ? S.d.guardians.filter((g) => g.guardian_id === p.id).length : 0;
      const sub = [p.email, p.phone, tab === 'penjaga' ? (kids ? `${kids} anak` : 'belum ada anak') : ''].filter(Boolean).join(' · ');
      return `<div class="row urow"><div class="grow"><div class="t">${esc(nm)}</div><div class="s">${esc(sub)}</div></div>
        ${p.id === S.user.id ? '<span class="badge">Anda</span>'
          : `<div class="row-btns"><button class="btn ghost sm" data-act="roleSheet" data-id="${p.id}">Tukar peranan</button>
            <button class="btn danger sm" data-act="userDel" data-id="${p.id}" aria-label="Padam akaun ${esc(p.full_name || p.email || '')}">Padam</button></div>`}</div>`;
    }).join('');
  }

  ADMIN_VIEWS.guru = () => guruView();
  ADMIN_VIEWS.tuntutan = () => claimView();
  ADMIN_VIEWS.iklan = () => siteView();

  /* Ustaz: sama seperti pihak pusat tetapi tanpa yuran dan pentadbiran */
  const USTAZ_VIEWS = {
    home: () => teacherHome(),
    students: () => ADMIN_VIEWS.students(),
    rekod: () => ADMIN_VIEWS.rekod(),
    tuntutan: () => myClaimView(),
    kehadiransaya: () => myAttReport(),
    more: () => `<div class="page-head"><h1>Lagi</h1></div><button class="panel pad link-card" data-act="tab" data-tab="kehadiransaya"><div class="grow"><div class="t">Kehadiran saya</div><div class="s">Laporan berapa hari anda hadir setiap bulan</div></div><span aria-hidden="true">›</span></button><button class="panel pad link-card" data-act="tab" data-tab="tuntutan"><div class="grow"><div class="t">Tuntutan saya</div><div class="s">Isi borang tuntutan jam mengajar dan semak status bayaran</div></div><span aria-hidden="true">›</span></button><h2 class="sec-title">Pengumuman</h2>${annList(30)}${accountBlock()}`,
    akaun: () => ADMIN_VIEWS.akaun()
  };

  const stuRow = (s, hid) => {
    const others = classesOf(s).filter((h) => h.id !== hid).map((h) => h.name);
    const sub = hid ? (others.length ? 'Juga dalam: ' + others.join(', ') : '') : classNames(s);
    return `<button class="row" data-act="student" data-id="${s.id}" style="flex-wrap:wrap;gap:8px 12px">
      <div class="grow"><div class="t">${esc(s.full_name)}</div><div class="s">${esc(sub)}${s.status !== 'aktif' ? `${sub ? ', ' : ''}<span class="badge warn">${esc(s.status)}</span>` : ''}</div></div>
      <div style="flex-basis:100%">${strip(s.id)}</div></button>`;
  };
  function studentFilter() {
    const cur = S.stuClass || '';
    const n = (hid) => S.d.students.filter((s) => inClass(s, hid)).length;
    const none = S.d.students.filter((s) => !classIds(s).length).length;
    const chip = (v, label, count, cls = '') => `<button class="chip ${cls}" data-act="stuClass" data-v="${v}" aria-pressed="${cur === v}">${esc(label)} <b class="num">${count}</b></button>`;
    return `<div class="cls-filter">
      <div class="cf-row">${chip('', 'Semua', S.d.students.length)}${none ? chip('none', 'Tiada kelas', none, 'warn') : ''}</div>
      ${Object.keys(CAT).map((cat) => {
        const hs = S.d.halaqah.filter((h) => (h.category || 'tahfiz') === cat);
        return hs.length ? `<div class="cf-cat"><span class="cf-lbl"><i class="dot dot-${cat}"></i>${esc(CAT_SHORT[cat])}</span><div class="cf-row">${hs.map((h) => chip(h.id, h.name.replace(/^Al Firdaus /, 'AF').replace(/^Individu /, ''), n(h.id))).join('')}</div></div>` : '';
      }).join('')}</div>`;
  }
  function studentList() {
    const term = S.search.trim().toLowerCase();
    const cur = S.stuClass || '';
    const match = (s) => !term || s.full_name.toLowerCase().includes(term);
    const byName = (a, b) => a.full_name.localeCompare(b.full_name);
    if (!S.d.students.length) return empty('Belum ada pelajar', 'Tambah pelajar pertama untuk mula merekod hafazan dan kehadiran.');
    // Satu kelas dipilih
    if (cur && cur !== 'none') {
      const h = byId(S.d.halaqah, cur);
      const all = S.d.students.filter((s) => inClass(s, cur)).sort(byName);
      const list = all.filter(match);
      const aktif = all.filter((s) => s.status === 'aktif').length;
      return `<div class="cls-head"><div class="grow"><div class="t">${esc(h?.name || 'Kelas')}</div>
          <div class="s">${esc([CAT_SHORT[h?.category], h?.schedule].filter(Boolean).join(' · '))}</div>
          <div class="s">${all.length} pelajar${aktif !== all.length ? `, ${aktif} aktif` : ''}</div></div>
          <button class="btn ghost sm" data-act="classAtt" data-id="${cur}">Rekod kehadiran</button></div>
        ${list.map((s) => stuRow(s, cur)).join('') || empty('Tiada padanan', term ? `Tiada pelajar bernama “${S.search}” dalam kelas ini.` : 'Belum ada pelajar dalam kelas ini.')}`;
    }
    if (cur === 'none') {
      const list = S.d.students.filter((s) => !classIds(s).length && match(s)).sort(byName);
      return `<div class="cls-head"><div class="grow"><div class="t">Pelajar tanpa kelas</div><div class="s">Buka pelajar dan tandakan kelas yang disertai.</div></div></div>
        ${list.map((s) => stuRow(s)).join('') || empty('Tiada padanan', 'Semua pelajar sudah ada kelas.')}`;
    }
    // Semua: carian = senarai rata; tanpa carian = dikumpul mengikut kelas
    if (term) {
      const list = S.d.students.filter(match).sort(byName);
      return list.map((s) => stuRow(s)).join('') || empty('Tiada padanan', `Tiada pelajar bernama “${S.search}”.`);
    }
    const groups = Object.keys(CAT).flatMap((cat) => S.d.halaqah.filter((h) => (h.category || 'tahfiz') === cat)).map((h) => {
      const list = S.d.students.filter((s) => inClass(s, h.id)).sort(byName);
      return `<details class="cls-sec"${S.stuOpen?.[h.id] ? ' open' : ''} data-hid="${h.id}"><summary><i class="dot dot-${h.category || 'tahfiz'}"></i><span class="grow"><b>${esc(h.name)}</b><small>${esc(h.schedule || CAT_SHORT[h.category] || '')}</small></span><span class="badge">${list.length}</span></summary>
        ${list.map((s) => stuRow(s, h.id)).join('') || '<p class="hint" style="padding:10px 0">Belum ada pelajar.</p>'}</details>`;
    }).join('');
    const none = S.d.students.filter((s) => !classIds(s).length).sort(byName);
    return groups + (none.length ? `<details class="cls-sec"${S.stuOpen?.none ? ' open' : ''} data-hid="none"><summary><i class="dot"></i><span class="grow"><b>Tiada kelas</b><small>Belum ditetapkan kelas</small></span><span class="badge warn">${none.length}</span></summary>${none.map((s) => stuRow(s)).join('')}</details>` : '');
  }

  /* Jadual kelas: kenal pasti kelas hari ini dan kelas yang sedang berjalan */
  const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  const dayName = (d) => HARI[parseDate(d).getDay()];
  const onDay = (h, d) => new RegExp(`\\b${dayName(d)}\\b`, 'i').test(h.schedule || '');
  function slotOf(h) {
    const m = String(h.schedule || '').match(/(\d{1,2})[.:](\d{2})\s*(pagi|petang|malam|tengah hari)?\s*[-–]\s*(\d{1,2})[.:](\d{2})\s*(pagi|petang|malam|tengah hari)?/i);
    if (!m) return null;
    const conv = (hh, mm, per) => { let x = Number(hh); per = (per || '').toLowerCase(); if ((per === 'petang' || per === 'malam') && x < 12) x += 12; return x * 60 + Number(mm); };
    return { start: conv(m[1], m[2], m[3] || m[6]), end: conv(m[4], m[5], m[6] || m[3]) };
  }
  const nowMin = () => { const [hh, mm] = klHM(Date.now()).split(':').map(Number); return hh * 60 + mm; };
  const todayClasses = (d = today()) => S.d.halaqah.filter((h) => onDay(h, d) && progOk(h)).sort((a, b) => (slotOf(a)?.start ?? 9999) - (slotOf(b)?.start ?? 9999));
  function currentClass() {
    const n = nowMin();
    return todayClasses().find((h) => { const sl = slotOf(h); return sl && n >= sl.start - 30 && n <= sl.end + 15; }) || null;
  }
  function pickClass() {
    if (S.attHalaqah !== null && S.attHalaqah !== undefined) return;
    const cur = currentClass();
    const last = localGet('af_lastClass');
    S.attHalaqah = cur ? cur.id : (last && progOk(byId(S.d.halaqah, last)) && byId(S.d.halaqah, last) ? last : (myProgs().length < 3 ? myClasses()[0]?.id || '' : ''));
  }
  function todayChips(d, curId, act) {
    const hs = todayClasses(d);
    if (!hs.length) return '';
    const now = d === today() ? currentClass()?.id : null;
    return `<div class="today-cls"><span class="tc-lbl">Kelas ${d === today() ? 'hari ini' : dayName(d)}</span><div class="cf-row">${hs.map((h) =>
      `<button class="chip" data-act="${act}" data-v="${h.id}" aria-pressed="${curId === h.id}">${now === h.id ? '<i class="dot dot-live"></i>' : ''}${esc(h.name.replace(/^Al Firdaus /, 'AF'))}</button>`).join('')}</div></div>`;
  }

  // Kehadiran dipecah ikut program -> kelas -> pelajar.
  function progClasses(cat) {
    return S.d.halaqah.filter((h) => (h.category || 'mengaji') === cat).sort((a, b) => a.name.localeCompare(b.name, 'ms', { numeric: true }));
  }
  function classShort(h) {
    const i = h.name.indexOf(', ');
    if (i > 0) return { grp: h.name.slice(0, i), lbl: h.name.slice(i + 2) };
    return { grp: '', lbl: h.name.replace(/^(Tahfiz|Individu)\s+/i, '') };
  }
  function attCount(h, date) {
    const st = S.d.students.filter((x) => x.status === 'aktif' && inClass(x, h.id) && (!x.enrolled_at || x.enrolled_at <= date));
    let hd = 0, t = 0, b = 0;
    st.forEach((x) => { const v = attOn(x.id, date, h.id); if (v === 'hadir' || v === 'lewat') hd++; else if (v) t++; else b++; });
    return { n: st.length, h: hd, t, b };
  }
  function progPicker(date) {
    const cur = byId(S.d.halaqah, S.attHalaqah);
    let cat = S.attProg || cur?.category || myProgs()[0];
    if (!myProgs().includes(cat)) cat = myProgs()[0];
    const cls = progClasses(cat);
    const todays = new Set(todayClasses(date).map((h) => h.id));
    const live = date === today() ? currentClass()?.id : null;
    const card = (h) => {
      const rec = new Set(attDay(date, h.id).map((a) => a.student_id));
      const st = S.d.students.filter((x) => x.status === 'aktif' && inClass(x, h.id));
      const d = st.filter((x) => rec.has(x.id)).length;
      const c = attCount(h, date);
      const { lbl } = classShort(h);
      return `<button class="pc-card" data-act="attPick" data-v="${h.id}" aria-pressed="${S.attHalaqah === h.id}">
        <b>${live === h.id ? '<i class="dot dot-live"></i>' : ''}${esc(lbl)}</b>
        <small>${st.length} pelajar${todays.has(h.id) ? ' · hari ini' : ''}</small>
        <span class="pc-prog${d && d >= st.length ? ' ok' : ''}">${d}/${st.length} direkod</span>
        ${d ? `<span class="pc-ht"><i class="p-ok">${c.h} hadir</i>${c.t ? `<i class="p-bad">${c.t} tidak</i>` : ''}</span>` : ''}</button>`;
    };
    // Ringkasan kehadiran setiap kumpulan: semua sesi dan jumlah
    const grpSum = (g) => {
      const hs = g.hs.filter((h) => todays.has(h.id) || attDay(date, h.id).length);
      if (!hs.length) return '';
      const rows = hs.map((k) => ({ ...attCount(k, date), cls: k }));
      const T = rows.reduce((a, r) => ({ n: a.n + r.n, h: a.h + r.h, t: a.t + r.t, b: a.b + r.b }), { n: 0, h: 0, t: 0, b: 0 });
      const pct = (x) => (x.n ? Math.round((x.h / x.n) * 100) + '%' : '-');
      const tr = (lbl, x, cls = '') => `<tr class="${cls}"><th>${esc(lbl)}</th><td class="ok">${x.h}</td><td class="${x.t ? 'bad' : ''}">${x.t}</td><td class="${x.b ? 'warn' : ''}">${x.b}</td><td>${x.n}</td><td>${pct(x)}</td></tr>`;
      return `<div class="grp-sum"><div class="gs-h"><b>Kehadiran ${esc(g.g || CAT_SHORT[cat])}</b><span>${esc(date === today() ? 'Hari ini' : fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' }))}</span></div>
        <table><thead><tr><th>Sesi</th><th>Hadir</th><th>Tidak</th><th>Belum</th><th>Pelajar</th><th>%</th></tr></thead>
        <tbody>${rows.map((r) => tr(classShort(r.cls).lbl, r)).join('')}</tbody>
        ${rows.length > 1 ? `<tfoot>${tr('Jumlah', T, 'tot')}</tfoot>` : ''}</table></div>`;
    };
    const groups = [];
    cls.forEach((h) => { const g = classShort(h).grp; let x = groups.find((y) => y.g === g); if (!x) groups.push(x = { g, hs: [] }); x.hs.push(h); });
    return `<div class="seg seg-prog prog-tabs" role="group" aria-label="Program">
        ${myProgs().length > 1 ? myProgs().map((k) => `<button type="button" data-act="attProg" data-c="${k}" aria-pressed="${cat === k}">${CAT_SHORT[k]}<small>${progClasses(k).length} kelas</small></button>`).join('') : `<span class="prog-one">${CAT_SHORT[cat]}</span>`}
      </div>
      <p class="hint" style="margin:6px 16px 0">${CAT[cat]}</p>
      ${groups.length ? groups.map((g) => `<div class="pc-grp">${g.g ? `<span class="tc-lbl">${esc(g.g)}</span>` : ''}<div class="pc-row">${g.hs.map(card).join('')}</div>${grpSum(g)}</div>`).join('')
        : '<p class="hint" style="margin:10px 16px">Tiada kelas untuk program ini. Tambah di Kelas.</p>'}`;
  }

  function attendanceView() {
    pickClass();
    {
      const cur = byId(S.d.halaqah, S.attHalaqah);
      if (cur && progOk(cur)) S.attProg = cur.category || 'mengaji';
      else { S.attProg = myProgs().includes(S.attProg) ? S.attProg : myProgs()[0]; S.attHalaqah = progClasses(S.attProg)[0]?.id || ''; }
    }
    const pendIds = new Set(pendingReads(S.attDate, S.attHalaqah).map((x) => x.id));
    const readIds = new Set(S.d.hafazan.filter((h) => h.recorded_on === S.attDate).map((h) => h.student_id));
    const date = S.attDate;
    const list = S.d.students.filter((s) => s.status === 'aktif' && (S.attHalaqah ? inClass(s, S.attHalaqah) : myClasses().some((h) => inClass(s, h.id))));
    const rec = new Map(list.map((s) => [s.id, attOn(s.id, date, S.attHalaqah || attHid(s.id, date))]).filter(([, v]) => v));
    const done = list.filter((s) => rec.has(s.id)).length;
    const curH = byId(S.d.halaqah, S.attHalaqah);
    return `<div style="margin:12px 16px 0">
        <label class="f" style="margin:0"><span>Tarikh</span><input type="date" id="attDate" value="${date}" max="${today()}"></label></div>
      ${progPicker(date)}
      ${curH ? `<div class="pc-head"><b>${esc(curH.name)}</b><small>${esc([curH.schedule, `${list.length} pelajar`].filter(Boolean).join(' · '))}</small></div>` : ''}
      ${(() => {
        const pend = pendingReads(date, S.attHalaqah).length;
        return pend ? `<button class="pend-card" data-act="pendList"><b>${pend} pelajar hadir belum direkod bacaan</b><small>Pastikan semua direkod sebelum pelajar pulang. Tekan untuk lihat.</small></button>` : '';
      })()}
      <div style="margin:12px 16px 0;display:flex;align-items:center;gap:12px"><div class="grow s">${done} daripada ${list.length} direkod</div>
        ${list.length > done ? `<button class="btn gold sm" data-act="attAll">Tandakan baki hadir</button>` : ''}</div>
      ${list.length ? `<div class="search" style="margin-top:12px"><input type="search" id="attSearch" placeholder="Cari nama pelajar dalam senarai ini" value="${esc(S.attSearch || '')}" aria-label="Cari nama pelajar" autocomplete="off"></div>` : ''}
      ${curH?.category === 'mengaji' ? '<p class="hint" style="margin:8px 16px 0">Pelajar yang belum ditanda selepas <b>9.30 malam</b> akan direkod Tidak hadir secara automatik.</p>' : ''}
      <p class="hint" style="margin:8px 16px 0">Tekan nama pelajar untuk lihat butiran dan rekod bacaan. Tersalah tanda? Tekan butang yang sama sekali lagi, atau tekan <b>Batal</b> pada mesej di bawah.</p>
      ${curH?.category === 'tahfiz' ? tahfizLists(list, rec, date) : ''}
      <div class="panel att-list" id="attList"${curH?.category === 'tahfiz' ? ' hidden' : ''}>${list.length ? list.map((s, i) => `<div class="att" data-st="${rec.get(s.id) || ''}" data-sid="${s.id}" data-name="${esc(s.full_name.toLowerCase())}"${S.attSearch && !s.full_name.toLowerCase().includes(S.attSearch.trim().toLowerCase()) ? ' hidden' : ''}><span class="att-no">${i + 1}</span><button class="t att-name" data-act="quickRec" data-id="${s.id}">${esc(s.full_name)}${pendIds.has(s.id) ? ' <span class="badge warn">Belum bacaan</span>' : readIds.has(s.id) ? ' <span class="badge ok">Bacaan ✓</span>' : ''}</button>
        <div class="att-btns" role="group" aria-label="Kehadiran ${esc(s.full_name)}">${HADIR_BTN.map((k) =>
          `<button class="${k}" data-act="att" data-sid="${s.id}" data-st="${k}" aria-pressed="${rec.get(s.id) === k}">${HADIR_LONG[k]}</button>`).join('')}</div></div>`).join('')
        : empty('Tiada pelajar aktif', 'Tambah pelajar di tab Pelajar.')}</div>

      <p class="hint" id="attNone" style="margin:10px 16px 0" hidden>Tiada pelajar dengan nama itu dalam senarai ini.</p>`;
  }

  /* ---------- Kelas Tahfiz: hadir / tidak hadir / belum, dan 3 bacaan (Talaqi, Tasmik, Murajaah) ---------- */
  // Sejarah bacaan pelajar (minggu lepas dan sebelumnya), dikumpul ikut tarikh
  S.tfHist = {};
  async function loadHist(sid) {
    try {
      S.tfHist[sid] = await q(sb.from('hafazan_records').select('*').eq('student_id', sid)
        .order('recorded_on', { ascending: false }).order('created_at', { ascending: false }).limit(40));
    } catch (e) { console.error(e); S.tfHist[sid] = S.tfHist[sid] || []; }
  }
  // Satu senarai ringkas: dikumpul ikut tarikh, satu baris setiap bacaan
  function recList(recs, maxDays = 8) {
    const order = ['sabaq', 'sabqi', 'manzil', 'iqra', 'tilawah'];
    const days = []; for (const h of recs) { let d = days.find((x) => x.d === h.recorded_on); if (!d) days.push(d = { d: h.recorded_on, l: [] }); d.l.push(h); }
    const who = (h) => (h.teacher_name ? h.teacher_name.split(' ').slice(0, 2).join(' ') : '');
    return days.slice(0, maxDays).map((d) => `<div class="hist-day"><div class="hist-d">${d.d === today() ? 'Hari ini · ' : ''}${esc(fmtDate(d.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}${who(d.l[0]) ? `<span>${esc(who(d.l[0]))}</span>` : ''}</div>
      ${d.l.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).map((h) => `<div class="hist-r"><b>${esc(KIND[h.kind] || h.kind)}</b><span>${hafTitle(h)}${h.grade ? ` <i class="g-${esc(h.grade)}">${esc(GRED[h.grade] || h.grade)}</i>` : ''}</span>${isStaff() ? `<button class="link" data-act="hafEdit" data-id="${h.id}">Ubah</button>` : ''}${h.teacher_note ? `<small>${esc(h.teacher_note)}</small>` : ''}</div>`).join('')}</div>`).join('');
  }
  function histHtml(sid, exceptDate) {
    if (!S.tfHist[sid]) return '<p class="hint">Memuatkan rekod bacaan…</p>';
    const recs = S.tfHist[sid].filter((h) => h.recorded_on !== exceptDate);
    return recs.length ? recList(recs) : '<p class="hint">Belum ada rekod bacaan sebelum ini.</p>';
  }
  async function showHist(sid, exceptDate, boxSel = '#histBox') {
    const paint = () => { const b = $(boxSel); if (b) b.innerHTML = histHtml(sid, exceptDate); };
    paint(); await loadHist(sid); paint();
  }


  const TF_KINDS = ['sabaq', 'sabqi', 'manzil'];
  const TF_CUTOFF = 11 * 60; // 11.00 pagi
  const tfDone = (sid, date) => new Set(S.d.hafazan.filter((h) => h.student_id === sid && h.recorded_on === date && TF_KINDS.includes(h.kind)).map((h) => h.kind));
  async function tahfizAutoAbsent(list, rec, date) {
    if (date !== today() || nowMin() < TF_CUTOFF || S.tfAutoBusy) return;
    const h = byId(S.d.halaqah, S.attHalaqah);
    if (!h || h.category !== 'tahfiz' || !onDay(h, date)) return;
    const key = `${date}|${h.id}`; S.tfAutoDone = S.tfAutoDone || {}; if (S.tfAutoDone[key]) return;
    S.tfAutoDone[key] = true;
    const rows = list.filter((x) => !rec.has(x.id)).map((x) => ({ student_id: x.id, attended_on: date, status: 'tidak_hadir', note: 'Auto: tidak ditanda sebelum 11 pagi', halaqah_id: h.id }));
    if (!rows.length) return;
    S.tfAutoBusy = true;
    try {
      const { error } = await sb.from('attendance').upsert(rows, { onConflict: 'student_id,attended_on,halaqah_id', ignoreDuplicates: true });
      if (!error) { await loadAttendanceFor(date); render(); toast(`${rows.length} pelajar belum ditanda selepas 11 pagi dimasukkan ke senarai Tidak hadir. Tekan Hadir jika pelajar baru sampai.`); }
    } finally { S.tfAutoBusy = false; }
  }
  function tahfizLists(list, rec, date) {
    setTimeout(() => tahfizAutoAbsent(list, rec, date), 0);
    const t = (S.attSearch || '').trim().toLowerCase();
    const hid = (x) => (t && !x.full_name.toLowerCase().includes(t) ? ' hidden' : '');
    const hadir = list.filter((x) => ['hadir', 'lewat'].includes(rec.get(x.id)));
    const tidak = list.filter((x) => rec.get(x.id) === 'tidak_hadir' || rec.get(x.id) === 'sakit');
    const belum = list.filter((x) => !rec.has(x.id));
    const after = date === today() && nowMin() >= TF_CUTOFF;
    const full = hadir.filter((x) => tfDone(x.id, date).size === 3).length;
    const btns = (x, opts) => `<div class="att-btns" role="group" aria-label="Kehadiran ${esc(x.full_name)}">${opts.map((k) => `<button class="${k}" data-act="att" data-sid="${x.id}" data-st="${k}" aria-pressed="${rec.get(x.id) === k}">${HADIR_LONG[k]}</button>`).join('')}</div>`;
    const hadirRow = (x, i) => { const d = tfDone(x.id, date);
      return `<div class="att tf-row" data-st="hadir" data-sid="${x.id}" data-name="${esc(x.full_name.toLowerCase())}"${hid(x)}><span class="att-no">${i + 1}</span>
        <div class="grow"><button class="t att-name" data-act="tfDay" data-id="${x.id}">${esc(x.full_name)}${d.size === 3 ? ' ✅' : ''}</button>
          <div class="tf-kinds">${TF_KINDS.map((k) => `<button class="tf-k${d.has(k) ? ' done' : ''}" data-act="tfRec" data-id="${x.id}" data-k="${k}">${d.has(k) ? '✅' : '○'} ${KIND[k]}</button>`).join('')}</div></div>
        <button class="btn ghost sm tf-undo" data-act="att" data-sid="${x.id}" data-st="hadir" title="Batalkan tanda hadir">✕</button></div>`; };
    const simple = (x, i, opts) => `<div class="att" data-st="${rec.get(x.id) || ''}" data-sid="${x.id}" data-name="${esc(x.full_name.toLowerCase())}"${hid(x)}><span class="att-no">${i + 1}</span><button class="t att-name" data-act="tfDay" data-id="${x.id}">${esc(x.full_name)}</button>${btns(x, opts)}</div>`;
    return `<div class="tf-lists">
      <div class="counts c3 day-counts tf-counts"><div class="ok"><b class="num">${hadir.length}</b><span>Hadir</span></div><div class="${tidak.length ? 'bad' : ''}"><b class="num">${tidak.length}</b><span>Tidak hadir</span></div><div><b class="num">${belum.length}</b><span>Belum ditanda</span></div></div>
      <h2 class="sec-title">Hadir <span class="badge ok">${hadir.length}</span>${hadir.length ? `<small class="tf-sum">${full}/${hadir.length} lengkap 3 bacaan</small>` : ''}</h2>
      <div class="panel att-list">${hadir.map(hadirRow).join('') || '<p class="hint" style="padding:12px 16px">Belum ada pelajar ditanda hadir.</p>'}</div>
      <h2 class="sec-title">Tidak hadir <span class="badge ${tidak.length ? 'bad' : ''}">${tidak.length}</span></h2>
      <div class="panel att-list">${tidak.map((x, i) => simple(x, i, ['hadir'])).join('') || '<p class="hint" style="padding:12px 16px">Tiada.</p>'}</div>
      ${belum.length ? `<h2 class="sec-title">Belum ditanda <span class="badge">${belum.length}</span></h2>
        <p class="hint" style="margin:0 16px 8px">${after ? 'Sudah lepas 11 pagi: pelajar ini akan dimasukkan ke senarai Tidak hadir.' : 'Pelajar yang belum ditanda sebelum 11 pagi akan dimasukkan ke senarai Tidak hadir secara automatik.'}</p>
        <div class="panel att-list">${belum.map((x, i) => simple(x, i, ['hadir', 'tidak_hadir'])).join('')}</div>` : ''}
      <p class="hint" style="margin:8px 16px 0">Pelajar baru sampai? Tekan <b>Hadir</b> di senarai Tidak hadir. Tekan nama pelajar untuk lihat dan ubah bacaan hari ini. Tekan Talaqi / Tasmik / Murajaah untuk rekod atau ubah bacaan itu.</p></div>`;
  }
  function tahfizDaySheet(sid, date = S.attDate || today(), hid = '') {
    const st = byId(S.d.students, sid); if (!st) return;
    const h0 = hid ? byId(S.d.halaqah, hid) : null;
    const isTf = h0 ? h0.category === 'tahfiz' : S.d.halaqah.some((h) => h.category === 'tahfiz' && inClass(st, h.id));
    const recs = S.d.hafazan.filter((h) => h.student_id === sid && h.recorded_on === date);
    const att = attOn(sid, date, hid || S.tfHal || attHid(sid, date));
    openSheet(st.full_name, `<p class="s" style="margin:0 0 8px">${esc(fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' }))} · ${att ? `<span class="badge ${['hadir', 'lewat'].includes(att) ? 'ok' : 'bad'}">${esc(HADIR_LONG[att])}</span>` : '<span class="badge">Belum ditanda</span>'}</p>
      ${isTf ? `<div class="tf-kinds tf-kinds-lg">${TF_KINDS.map((k) => { const r = recs.find((x) => x.kind === k);
        return `<button class="tf-k${r ? ' done' : ''}" data-act="tfRec" data-id="${sid}" data-k="${k}">${r ? '✅' : '＋'} ${KIND[k]}</button>`; }).join('')}</div>`
        : `<button class="btn block" data-act="quickRec" data-id="${sid}">${icon('plus')}${recs.length ? 'Tambah rekod bacaan' : 'Rekod bacaan hari ini'}</button>`}
      <h3>Rekod bacaan</h3><div class="panel pad hist" id="histBox">${recs.length ? recList(recs) : ''}</div>
      <button class="btn ghost block" data-act="close" style="margin-top:12px">Tutup</button>`, { type: 'tfDay', id: sid });
    showHist(sid, null);
  }
  /* Laporan harian Iqra & Quran: kehadiran semua sesi dan bacaan setiap pelajar pada satu hari */
  const MJ_CUTOFF = 21 * 60 + 30;
  const shiftDay = (d, n) => { const x = parseDate(d); x.setDate(x.getDate() + n); return isoDate(x); };
  S.rptHaf = S.rptHaf || {};
  async function loadRptHaf(date, force) {
    if (S.rptHaf[date] && !force) return;
    S.rptHaf[date] = 'loading';
    try { S.rptHaf[date] = await q(sb.from('hafazan_records').select('*').eq('recorded_on', date).order('created_at')); }
    catch (e) { S.rptHaf[date] = null; }
    render();
  }
  function dailyReport(mine) {
    const date = S.rptDate || today();
    const cls = S.d.halaqah.filter((h) => h.category === 'mengaji' && onDay(h, date) && (!mine || myClasses().some((m) => m.id === h.id)))
      .sort((a, b) => a.name.localeCompare(b.name, 'ms'));
    const nav = `<span class="rpt-nav"><button class="btn ghost sm" data-act="rptDay" data-n="-1" aria-label="Hari sebelum">‹</button>
      <b>${esc(date === today() ? 'Hari ini' : fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' }))}</b>
      <button class="btn ghost sm" data-act="rptDay" data-n="1" aria-label="Hari seterusnya"${date >= today() ? ' disabled' : ''}>›</button></span>`;
    const head = `<div class="dh">${icon('book')}<b>Laporan harian Iqra & Quran</b>${nav}</div>`;
    if (!cls.length) return mine && !myClasses().some((h) => h.category === 'mengaji') ? ''
      : `<section class="dcard rpt">${head}<p class="hint" style="margin:4px 0 0">Tiada kelas Iqra & Quran pada ${esc(fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' }))}.</p></section>`;
    const hafAll = date === today() ? S.d.hafazan.filter((h) => h.recorded_on === date) : S.rptHaf[date];
    if (date !== today() && !S.rptHaf[date]) setTimeout(() => loadRptHaf(date), 0);
    const loading = !Array.isArray(hafAll);
    const haf = loading ? [] : hafAll.filter((h) => !h.category || h.category === 'mengaji');
    const after = date < today() || nowMin() >= MJ_CUTOFF;
    let T = { n: 0, h: 0, t: 0, b: 0, r: 0 };
    const rows = cls.map((h) => {
      const st = S.d.students.filter((x) => x.status === 'aktif' && inClass(x, h.id) && (!x.enrolled_at || x.enrolled_at <= date)).sort((a, b) => a.full_name.localeCompare(b.full_name, 'ms'));
      const stOf = (x) => attOn(x.id, date, h.id);
      const hadir = st.filter((x) => ['hadir', 'lewat'].includes(stOf(x)));
      const tidak = st.filter((x) => ['tidak_hadir', 'sakit'].includes(stOf(x)));
      const belum = st.filter((x) => !stOf(x));
      const recOf = (x) => haf.filter((r) => r.student_id === x.id);
      const dibaca = hadir.filter((x) => recOf(x).length).length;
      T.n += st.length; T.h += hadir.length; T.t += tidak.length; T.b += belum.length; T.r += dibaca;
      const sesi = (slotOf(h) ? String(h.schedule).split(',').pop().trim() : '');
      const line = (x) => { const rs = recOf(x);
        return `<button class="rpt-r" data-act="student" data-id="${x.id}"><span class="grow"><b>${esc(x.full_name)}</b>
          <small>${rs.length ? rs.map((r) => `${hafTitle(r)}${r.teacher_note ? ` · <i>${esc(r.teacher_note)}</i>` : ''}`).join('<br>') : '<span class="warn-t">Belum direkod bacaan</span>'}</small></span>
          ${rs.length ? gradeBadge(rs[rs.length - 1].grade) : ''}</button>`; };
      const names = (l) => l.map((x) => `<button class="chip-n" data-act="student" data-id="${x.id}">${esc(x.full_name)}</button>`).join('');
      return `<details class="rpt-c"${S.rptOpen?.[h.id] ? ' open' : ''} data-rpt="${h.id}"><summary>
          <span class="grow"><b>${esc(h.name)}</b><small>${esc(sesi)}${sesi ? ' · ' : ''}${st.length} pelajar</small></span>
          <span class="rpt-pills"><i class="p-ok">${hadir.length} hadir</i>${tidak.length ? `<i class="p-bad">${tidak.length} tidak</i>` : ''}${belum.length ? `<i class="p-wait">${belum.length} belum</i>` : ''}<i class="p-read">${loading ? '…' : dibaca}/${hadir.length} bacaan</i></span></summary>
        ${hadir.length ? `<h4>Hadir (${hadir.length})</h4><div class="rpt-list">${loading ? '<p class="hint">Memuatkan bacaan…</p>' : hadir.map(line).join('')}</div>` : '<p class="hint">Belum ada pelajar ditanda hadir.</p>'}
        ${tidak.length ? `<h4>Tidak hadir (${tidak.length})</h4><div class="chips-n">${names(tidak)}</div>` : ''}
        ${belum.length ? `<h4>Belum ditanda (${belum.length})</h4><p class="hint" style="margin:0 0 6px">${after ? 'Akan direkod Tidak hadir secara automatik.' : 'Akan direkod Tidak hadir secara automatik selepas 9.30 malam.'}</p><div class="chips-n">${names(belum)}</div>` : ''}
        <div class="row-btns" style="margin-top:10px"><button class="btn ghost sm" data-act="attPick" data-v="${h.id}" data-go="1" data-d="${date}">Buka kehadiran kelas ini</button></div>
      </details>`;
    }).join('');
    const share = [`*Laporan harian Iqra & Quran*`, fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), '',
      ...cls.map((h) => { const st = S.d.students.filter((x) => x.status === 'aktif' && inClass(x, h.id));
        const hd = st.filter((x) => ['hadir', 'lewat'].includes(attOn(x.id, date, h.id))).length;
        const rd = st.filter((x) => ['hadir', 'lewat'].includes(attOn(x.id, date, h.id)) && haf.some((r) => r.student_id === x.id)).length;
        return `${h.name}: ${hd}/${st.length} hadir, ${rd} bacaan direkod`; }),
      '', `Jumlah: ${T.h}/${T.n} hadir, ${T.t} tidak hadir${T.b ? `, ${T.b} belum ditanda` : ''}, ${T.r} bacaan direkod`].join('\n');
    return `<section class="dcard rpt">${head}
      <div class="counts rpt-tot"><div><b class="num">${T.n}</b><span>Pelajar</span></div><div class="ok"><b class="num">${T.h}</b><span>Hadir</span></div>
        <div class="${T.t ? 'bad' : ''}"><b class="num">${T.t}</b><span>Tidak</span></div><div class="${T.b ? 'warn' : ''}"><b class="num">${T.b}</b><span>Belum</span></div>
        <div><b class="num">${loading ? '…' : T.r}</b><span>Bacaan</span></div></div>
      ${rows}
      <div style="display:flex;justify-content:flex-end;margin-top:10px"><a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(share)}">${WA_ICON}Kongsi laporan</a></div>
    </section>`;
  }

  /* Dashboard guru: hanya perkara yang guru perlukan untuk kelas mereka */
  function teacherHome() {
    const t = today();
    const mine = myClasses();
    const inMine = (x) => mine.some((h) => inClass(x, h.id));
    const stu = S.d.students.filter((x) => x.status === 'aktif' && inMine(x));
    const ids = new Set(stu.map((x) => x.id));
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()));
    const greet = hour < 12 ? 'Selamat pagi' : hour < 15 ? 'Selamat tengah hari' : hour < 19 ? 'Selamat petang' : 'Selamat malam';
    const nm = firstName(String(S.profile?.full_name || '').replace(/^\s*((ustaz|ustazah|tuan|encik|en\.?|puan|pn\.?|cik|haji|hj\.?|hajah|hjh\.?)\s+)+/i, ''));
    const nice = nm ? nm.charAt(0).toUpperCase() + nm.slice(1).toLowerCase() : '';
    const who = myGender() ? (nice ? `${myTitle()} ${nice}` : myTitle()) : (nice || 'Ustaz / ustazah');
    const hj = hijri();
    const todayCls = todayClasses();
    // Kelas seterusnya jika tiada kelas hari ini
    let next = '';
    if (!todayCls.length) for (let i = 1; i <= 7 && !next; i++) { const d = addDays(i); const hs = todayClasses(d); if (hs.length) next = `${fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}: ${hs.map((h) => h.name).join(', ')}`; }
    // Perlu perhatian (kelas guru sahaja)
    const att = [];
    const unmarked = todayCls.reduce((n, h) => n + stu.filter((x) => inClass(x, h.id) && !attOn(x.id, t, h.id)).length, 0);
    if (todayCls.length && unmarked) att.push(['cal', 'warn', `${unmarked} pelajar belum ditanda kehadiran hari ini`, 'Tekan untuk tanda kehadiran', 'data-act="nav" data-tab="rekod" data-r="hadir"']);
    const pendR = pendingReads(t, '').filter((x) => ids.has(x.id));
    if (pendR.length) att.push(['book', 'warn', `${pendR.length} pelajar hadir belum direkod bacaan`, pendR.slice(0, 2).map((x) => x.full_name).join(', ') + (pendR.length > 2 ? '…' : ''), 'data-act="nav" data-tab="rekod" data-r="hadir"']);
    const since30 = addDays(-30);
    const absent3 = stu.filter((x) => S.d.attendance.filter((a) => a.student_id === x.id && a.attended_on >= since30 && a.status === 'tidak_hadir').length >= 3);
    const attHtml = att.map(([ic, tone, a, b, act]) => `<button class="att-item at-${tone}" ${act}><span class="ai-ic">${icon(ic)}</span><span class="grow"><b>${esc(a)}</b><small>${esc(b)}</small></span></button>`).join('');
    const absHtml = absent3.length ? `<section class="dcard"><div class="dh">${icon('close')}<b>Kerap tidak hadir</b><span>30 hari lepas</span></div>
      ${absent3.slice(0, 8).map((x) => { const n = S.d.attendance.filter((a) => a.student_id === x.id && a.attended_on >= since30 && a.status === 'tidak_hadir').length;
        return `<button class="rl" data-act="student" data-id="${x.id}"><span class="rl-ic k-owe">${icon('user')}</span><span class="grow"><b>${esc(x.full_name)}</b><small>${esc(classNames(x) || '')}</small></span><span class="badge bad">${n} kali</span></button>`; }).join('')}</section>` : '';
    const recent = S.d.hafazan.filter((h) => ids.has(h.student_id)).slice(0, 5);
    const recentHtml = recent.length ? recent.map((h) => `<button class="rl" data-act="student" data-id="${h.student_id}"><span class="rl-ic k-${esc(h.kind)}">${icon('book')}</span>
        <span class="grow"><b>${esc(stuName(h.student_id))}</b><small>${hafTitle(h)}${h.recorded_on === t ? ' · hari ini' : ' · ' + esc(fmtDate(h.recorded_on, { day: 'numeric', month: 'short' }))}</small></span>${gradeBadge(h.grade)}</button>`).join('')
      : '<p class="hint" style="padding:8px 2px">Belum ada rekod bacaan.</p>';
    const ann = S.d.ann.slice(0, 2);
    return `<div class="thome">
      <section class="dcard greet tgreet"><div class="greet-hi">${esc(greet)}, ${esc(who)} <span aria-hidden="true">👋</span></div>
        <div class="greet-d">${esc(fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${hj ? ` · <span class="gold-t">${esc(hj)}</span>` : ''}</div></section>
      ${myTeacher() ? `<div class="myatt-wrap">${myAttCard()}</div>` : myAttCard()}
      ${todayCls.length ? tahfizTodayCard(true) : `<h2 class="sec-title">Kelas hari ini</h2><div class="panel pad"><b>Tiada kelas anda hari ini.</b>${next ? `<p class="hint" style="margin:6px 0 0">Kelas seterusnya: ${esc(next)}</p>` : ''}</div>`}
      ${dailyReport(true)}
      ${attHtml ? `<section class="dcard"><div class="dh">${icon('more')}<b>Perlu tindakan</b><span>${att.length} perkara</span></div>${attHtml}</section>` : ''}
      ${absHtml}
      <section class="dcard"><div class="dh">${icon('book')}<b>Bacaan terkini</b><button class="link" data-act="nav" data-tab="rekod" data-r="hafazan">Rekod baharu</button></div>${recentHtml}</section>
      ${ann.length ? `<section class="dcard"><div class="dh">${icon('more')}<b>Pengumuman</b></div>${ann.map((a) => `<div class="rl"><span class="grow"><b>${esc(a.title)}</b><small>${esc(a.body).slice(0, 120)}</small></span></div>`).join('')}</section>` : ''}
    </div>`;
  }

  function tahfizTodayCard(all) {
    const cls = todayClasses().filter((h) => all || h.category === 'tahfiz' || myProgs().length < 3);
    if (!cls.length) return '';
    const d = today();
    return `<h2 class="sec-title">Kehadiran pelajar hari ini</h2>${cls.map((h) => {
      const rec = new Map(attDay(d, h.id).map((a) => [a.student_id, a.status]));
      const st = S.d.students.filter((x) => x.status === 'aktif' && inClass(x, h.id)).sort((a, b) => a.full_name.localeCompare(b.full_name, 'ms'));
      const ha = st.filter((x) => ['hadir', 'lewat'].includes(rec.get(x.id))); const ti = st.filter((x) => ['tidak_hadir', 'sakit'].includes(rec.get(x.id))); const be = st.filter((x) => !rec.has(x.id));
      const names = (l, cls2) => l.map((x) => `<button class="chip ${cls2}" data-act="tfDayHome" data-id="${x.id}" data-h="${h.id}">${esc(x.full_name.split(' ').slice(0, 2).join(' '))}${h.category === 'tahfiz' && tfDone(x.id, d).size === 3 ? ' ✅' : ''}</button>`).join('');
      return `<div class="panel pad tday"><div class="tday-h"><b>${esc(h.name)}</b><button class="btn ghost sm" data-act="attPick" data-v="${h.id}" data-go="1">Buka kehadiran</button></div>
        <div class="counts c3 day-counts"><div class="ok"><b class="num">${ha.length}</b><span>Hadir</span></div><div class="${ti.length ? 'bad' : ''}"><b class="num">${ti.length}</b><span>Tidak hadir</span></div><div><b class="num">${be.length}</b><span>Belum</span></div></div>
        ${ha.length ? `<details class="tday-d" open><summary>Hadir (${ha.length})</summary><div class="cf-row">${names(ha, 'ok')}</div></details>` : ''}
        ${ti.length ? `<details class="tday-d"><summary>Tidak hadir (${ti.length})</summary><div class="cf-row">${names(ti, 'bad')}</div></details>` : ''}
        ${be.length ? `<details class="tday-d"><summary>Belum ditanda (${be.length})</summary><div class="cf-row">${names(be, '')}</div></details>` : ''}</div>`;
    }).join('')}`;
  }

  function hafHalOf() {
    if (S.hafHal === undefined) { pickClass(); S.hafHal = S.attHalaqah || ''; }
    return S.hafHal;
  }
  function hafStudentOpts() {
    const hid = hafHalOf();
    const list = S.d.students.filter((s) => s.status === 'aktif' && (hid ? inClass(s, hid) : myClasses().some((h) => inClass(s, h.id)))).sort((a, b) => a.full_name.localeCompare(b.full_name));
    return `<option value="">Pilih pelajar (${list.length})</option>` + list.map((s) => {
      const st = attOn(s.id, today(), hid || attHid(s.id));
      const tag = st === 'tidak_hadir' ? ' (tidak hadir)' : st === 'sakit' ? ' (sakit)' : st === 'hadir' || st === 'lewat' ? ' ✓' : '';
      return `<option value="${esc(s.id)}"${s.id === S.lastStudent ? ' selected' : ''}>${esc(s.full_name + tag)}</option>`;
    }).join('');
  }
  function syncHafStudents() { const el = $('#hafStudent'); if (el) { el.innerHTML = hafStudentOpts(); el.dispatchEvent(new Event('change', { bubbles: true })); } }

  function hafazanForm() {
    const aktif = S.d.students.filter((s) => s.status === 'aktif');
    if (!aktif.length) return empty('Tiada pelajar aktif', 'Tambah pelajar di tab Pelajar dahulu.');
    let cat = S.recCat || byId(S.d.halaqah, hafHalOf())?.category || myProgs()[0];
    if (!myProgs().includes(cat)) cat = myProgs()[0];
    S.recCat = cat;
    const guru = S.d.teachers.filter((t) => t.is_active !== false);
    const num = (name, label, min, max, req) => `<label class="f"><span>${label}</span><input name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}"${req ? ' required' : ''}></label>`;
    const fixed = !!S.qrFixed;
    const fh = fixed ? byId(S.d.halaqah, hafHalOf()) : null;
    return `<form class="panel pad" data-form="hafazan" id="hafForm">
        ${fixed ? `<div class="qr-fixed"><span class="badge">${esc(CAT_SHORT[cat])}</span><b>${esc(fh?.name || 'Tiada kelas')}</b></div>` : ''}
        <div class="seg seg-prog" style="margin:0" role="group" aria-label="Program"${fixed ? ' hidden' : ''}>
          ${myProgs().map((k) => `<button type="button" data-act="recCat" data-c="${k}" aria-pressed="${cat === k}">${CAT_SHORT[k]}</button>`).join('')}
        </div>
        <input type="hidden" name="category" value="${cat}">
        <div${fixed ? ' hidden' : ''}><p class="hint" style="margin-top:8px">${CAT[cat]}</p>
        <label class="f"><span>Kelas</span><select id="hafHal"><option value="">Semua kelas saya</option>${optList(myClasses(), hafHalOf())}</select></label>
        <label class="f"><span>Pelajar</span><select name="student_id" id="hafStudent" required>${hafStudentOpts()}</select></label></div>
        <p class="hint warn-hint" id="hafAbsent" hidden></p>
        ${fixed ? '' : (() => { const pre = S.lastStudent && byId(S.d.students, S.lastStudent); if (pre) setTimeout(() => showHist(pre.id, null, '#hafHist'), 0);
          return `<details class="hist-fold" id="hafHistWrap"${pre ? ' open' : ' hidden'}><summary>Bacaan sebelum ini</summary><div class="hist" id="hafHist"></div></details>`; })()}
        <div>
          <label class="f"><span>Pengajar</span>${guru.length
            ? `<select name="teacher_id" required><option value="">Pilih pengajar</option>${optList(guru, S.lastTeacher || myTeacher()?.id, 'id', 'full_name')}</select>`
            : `<input name="teacher_name" required autocomplete="off" placeholder="Nama pengajar">`}</label>
          <label class="f"><span>Tarikh</span><input type="date" name="recorded_on" value="${today()}" max="${today()}" required></label>
        </div>
        ${guru.length ? '' : '<p class="hint" style="margin-top:6px">Daftar guru di Lagi → Guru supaya nama boleh dipilih dari senarai.</p>'}

        <div data-cat="mengaji individu"${PAGE_CATS.includes(cat) ? '' : ' hidden'}>
          <label class="f"><span>Bacaan</span><select name="kind" id="hafKindM">${Object.entries(KIND_MENGAJI).map(([k, v]) => `<option value="${k}"${S.lastKindM === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          <div data-kind="iqra"><label class="f"><span>Buku Iqra</span><select name="iqra_book">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${S.lastIqra == n ? ' selected' : ''}>Iqra ${n}</option>`).join('')}</select></label></div>
          <div class="two">${num('page_from', 'Muka surat dari', 1, 604, true)}${num('page_to', 'Muka surat hingga', 1, 604, false)}</div>
          <div data-kind="tilawah"><label class="f"><span>Surah (pilihan)</span><input name="surah" class="surah-in" autocomplete="off" placeholder="Tekan untuk pilih atau taip"></label></div>
        </div>

        <div data-cat="tahfiz"${cat === 'tahfiz' ? '' : ' hidden'}>
          <label class="f"><span>Jenis</span><select name="kind">${Object.entries(KIND_LONG).map(([k, v]) => `<option value="${k}"${S.tfKind === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="f"><span>Surah</span><input name="surah" class="surah-in" required autocomplete="off" placeholder="Tekan untuk pilih atau taip"></label>
          <div class="two">${num('ayat_from', 'Ayat dari', 1, 286, true)}${num('ayat_to', 'Ayat hingga', 1, 286, true)}</div>
          <div class="two">${num('page_from', 'Muka surat dari (pilihan)', 1, 604, false)}${num('page_to', 'Muka surat hingga', 1, 604, false)}</div>
        </div>

        <label class="f"><span>Gred</span><select name="grade">${Object.entries(GRED).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="f"><span>Catatan pengajar (pilihan)</span><textarea name="teacher_note" rows="2"></textarea></label>
        <button class="btn block" type="submit">Simpan rekod</button></form>
      <h2 class="sec-title">Rekod terkini</h2><div class="panel">${S.d.hafazan.filter((h) => isAdmin() || myProgs().includes(h.category || 'tahfiz')).slice(0, 8).map((h) => hafRow(h, true)).join('') || empty('Belum ada rekod', 'Rekod pertama anda akan muncul di sini.')}</div>`;
  }

  function studentForm(s) {
    return `<form data-form="student"><input type="hidden" name="id" value="${s?.id || ''}">
      <label class="f"><span>Nama penuh</span><input name="full_name" required value="${esc(s?.full_name)}" autocomplete="off"></label>
      <div class="two"><label class="f"><span>Tarikh lahir</span><input type="date" name="date_of_birth" value="${s?.date_of_birth || ''}" max="${today()}"></label>
      <label class="f"><span>Tarikh mula kelas</span><input type="date" name="enrolled_at" value="${s?.enrolled_at || today()}"><small class="hint">Yuran bulanan bermula pada bulan ini. Untuk pelajar yang masuk bulan depan, pilih tarikh bulan depan.</small></label></div>
      <div class="f"><span>Kelas (boleh pilih lebih daripada satu)</span>
        ${Object.keys(CAT).map((cat) => { const hs = S.d.halaqah.filter((h) => (h.category || 'tahfiz') === cat); if (!hs.length) return '';
          const mine = s ? classIds(s) : [];
          return `<div class="cls-group"><div class="cls-cat">${esc(CAT_SHORT[cat])}</div>${hs.map((h) => `<label class="check"><input type="checkbox" name="classes" value="${h.id}"${mine.includes(h.id) ? ' checked' : ''}> ${esc(h.name)}${h.schedule ? `<small>${esc(h.schedule)}</small>` : ''}</label>`).join('')}</div>`; }).join('')}
      </div>
      ${s ? `<label class="f"><span>Status</span><select name="status">${['aktif', 'tamat', 'berhenti'].map((v) => `<option value="${v}"${s.status === v ? ' selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select></label>` : ''}
      <div class="two"><label class="f"><span>Nama penjaga</span><input name="parent_name" value="${esc(s?.parent_name)}" autocomplete="off" maxlength="120"></label>
      <label class="f"><span>No. telefon penjaga</span><input name="parent_phone" type="tel" inputmode="tel" value="${esc(s?.parent_phone)}" placeholder="cth. 012-345 6789" maxlength="30"></label></div>
      <p class="hint" style="margin-top:-4px">Untuk peringatan yuran melalui WhatsApp. Adik-beradik dikenal pasti melalui nombor penjaga yang sama.</p>
      <label class="f"><span>Catatan (pilihan)</span><textarea name="notes" rows="2">${esc(s?.notes)}</textarea></label>
      <button class="btn block" type="submit">${s ? 'Simpan perubahan' : 'Tambah pelajar'}</button></form>`;
  }

  function studentSheetHtml(id) {
    const s = byId(S.d.students, id);
    if (!s) return empty('Pelajar tidak ditemui', 'Rekod ini mungkin telah dipadam.');
    const links = S.d.guardians.filter((g) => g.student_id === id);
    const linked = new Set(links.map((l) => l.guardian_id));
    const avail = S.d.profiles.filter((p) => p.role === 'penjaga' && !linked.has(p.id));
    const recs = S.stuHaf[id] || S.d.hafazan.filter((h) => h.student_id === id).slice(0, 5);
    const admin = isAdmin();
    const age = ageOf(s.date_of_birth);
    return `<p class="s">${esc(classNames(s))}${age !== null ? `, ${age} tahun` : ''} <span class="badge ${s.status === 'aktif' ? 'ok' : 'warn'}">${esc(s.status)}</span></p>
      ${admin ? `<h3>Ibu bapa atau penjaga</h3>
      <div class="panel">${links.length ? links.map((l) => {
        const p = byId(S.d.profiles, l.guardian_id);
        return `<div class="row"><div class="grow"><div class="t">${esc(p?.full_name || p?.email || 'Penjaga')}</div><div class="s">${esc(l.relationship || 'Penjaga')}${p?.phone ? `, ${esc(p.phone)}` : ''}</div></div>
          <button class="btn danger sm" data-act="rmGuardian" data-sid="${id}" data-gid="${l.guardian_id}">Buang</button></div>`;
      }).join('') : '<p class="hint" style="padding:12px 0">Belum dipautkan kepada sesiapa.</p>'}</div>
      ${avail.length ? `<form data-form="guardian" class="two" style="align-items:end"><input type="hidden" name="student_id" value="${id}">
        <label class="f" style="margin-top:8px"><span>Pautkan secara manual (jika perlu)</span><select name="guardian_id" required><option value="" selected>Pilih ibu bapa</option>${avail.map((p) => `<option value="${p.id}">${esc(p.full_name || p.email)}</option>`).join('')}</select></label>
        <label class="f" style="margin-top:8px"><span>Hubungan</span><select name="relationship"><option>Bapa</option><option>Ibu</option><option>Penjaga</option></select></label>
        <button class="btn ghost block" style="grid-column:1/-1;margin-top:8px" type="submit">Pautkan</button>
        <p class="hint" style="grid-column:1/-1;margin:4px 0 0">Biasanya tidak perlu: ibu bapa yang mendaftar dan menulis nama anak ini akan dipautkan secara automatik.</p></form>`
        : '<p class="hint">Tiada akaun ibu bapa lain untuk dipautkan. Ibu bapa perlu mendaftar dahulu di halaman log masuk.</p>'}` : ''}
      ${admin ? regFeeHtml(s) : ''}
      <h3>Bacaan terkini</h3><div class="panel pad hist">${recs.length ? recList(recs) : '<p class="hint">Belum ada rekod.</p>'}</div>
      ${admin ? `<div class="actions"><button class="btn ghost" data-act="editStudent" data-id="${id}">Sunting</button><button class="btn danger" data-act="delStudent" data-id="${id}">Padam</button></div>` : ''}`;
  }

  /* Yuran pendaftaran: sekali sahaja, jumlah lalai ikut kelas, boleh diberi diskaun atau dikecualikan */
  function regFeeHtml(s) {
    const f = S.d.fees.find((x) => x.student_id === s.id && !isMonthly(x));
    if (f) {
      return `<h3>Yuran pendaftaran</h3><div class="panel"><div class="row"><div class="grow">
        <div class="t">${rm(f.amount)}${Number(f.amount) === 0 ? ' (dikecualikan)' : ''}</div>
        <div class="s">${f.status === 'dibayar' ? `Dibayar${f.paid_on ? ' ' + fmtDate(f.paid_on) : ''}` : 'Belum dibayar'}</div>
        ${feeExtra(f) ? `<div class="s">${esc(feeExtra(f))}</div>` : ''}</div>
        <button class="btn danger sm" data-act="regFeeDel" data-id="${f.id}">Padam</button></div></div>`;
    }
    const regByCat = {};
    classesOf(s).forEach((h) => { if (h.registration_fee != null) regByCat[h.category] = Math.max(regByCat[h.category] || 0, Number(h.registration_fee)); });
    const base = Object.keys(regByCat).length ? sum(Object.values(regByCat), (x) => x) : null;
    return `<h3>Yuran pendaftaran</h3>
      <form data-form="regFee" class="panel pad" style="margin:8px 0"><input type="hidden" name="student_id" value="${s.id}">
        <div class="two"><label class="f" style="margin-top:0"><span>Yuran asal (RM)</span><input name="base" id="regBase" type="number" inputmode="decimal" min="0" step="0.01" required value="${base != null ? Number(base) : ''}"></label>
        <label class="f" style="margin-top:0"><span>Diskaun (RM)</span><input name="discount" id="regDisc" type="number" inputmode="decimal" min="0" step="0.01" value="0"></label></div>
        <label class="f"><span>Sebab diskaun (pilihan)</span><input name="note" placeholder="Cth: adik-beradik, asnaf, pendaftaran awal"></label>
        <label class="check"><input type="checkbox" name="waive" id="regWaive"> Kecualikan sepenuhnya (RM0)</label>
        <label class="check"><input type="checkbox" name="paid" checked> Sudah dibayar hari ini</label>
        <p class="reg-total">Jumlah dikenakan: <b id="regTotal">${base != null ? rm(base) : rm(0)}</b></p>
        <button class="btn block" type="submit">Simpan yuran pendaftaran</button>
        ${base == null ? '<p class="hint" style="margin-top:8px">Kelas pelajar ini belum ada yuran pendaftaran. Isi jumlah secara manual.</p>' : ''}
      </form>`;
  }
  function regFeeTotal(f) {
    const base = Number(f.elements.base.value || 0); const disc = Number(f.elements.discount.value || 0);
    return f.elements.waive.checked ? 0 : Math.max(0, base - disc);
  }

  /* ---------- Paparan: ibu bapa ---------- */
  const myKids = () => S.d.students;
  function currentChild() {
    const kids = myKids();
    if (!kids.length) return null;
    return byId(kids, S.childId) || kids[0];
  }
  function childSwitcher() {
    const kids = myKids();
    const c = currentChild();
    return `<div class="chips" role="group" aria-label="Pilih anak">${kids.length > 1 ? kids.map((k) => `<button class="chip" data-act="child" data-id="${k.id}" aria-pressed="${k.id === c.id}">${esc(k.full_name.split(' ')[0])}</button>`).join('') : ''}
      <button class="chip chip-add" data-act="addChildSheet" aria-label="Tambah anak">+ Tambah anak</button></div>${reqNote()}`;
  }
  const myReqs = () => (S.d.linkreqs || []).filter((r) => r.status === 'menunggu');
  const reqNote = () => myReqs().length ? `<div class="panel pad" style="margin:12px 16px 0"><b>Menunggu semakan pihak pusat</b>
      <ul class="plain-list">${myReqs().map((r) => `<li>${esc(r.child_name)}${r.child_dob ? ` · ${esc(fmtDate(r.child_dob, { day: 'numeric', month: 'short', year: 'numeric' }))}` : ''}</li>`).join('')}</ul>
      <p class="hint" style="margin:6px 0 0">Biasanya disemak dalam masa 1 hari bekerja. Tekan muat semula selepas itu.</p></div>` : '';
  const noChild = () => `<div class="page-head"><h1>Belum ada anak dipautkan</h1></div>` + reqNote() +
    empty(myReqs().length ? 'Permohonan sedang disemak' : 'Tambah anak anda', 'Isi nama penuh dan tarikh lahir anak. Jika nama sepadan dengan rekod pusat, anak terus dipautkan.',
      '<button class="btn" data-act="addChildSheet">+ Tambah anak</button> <button class="btn ghost" data-act="reload">Muat semula</button>');

  /* ---------- Komponen paparan ibu bapa ---------- */
  const relDay = (d) => {
    const n = Math.round((parseDate(today()) - parseDate(d)) / 86400000);
    return n <= 0 ? 'Hari ini' : n === 1 ? 'Semalam' : `${n} hari lalu`;
  };
  // "TUAN MOHAMMAD ZAMRI" -> "Tuan Mohammad"; "AMINAH BINTI ALI" -> "Aminah"
  const firstName = (n) => {
    const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '');
    const ws = String(n || '').trim().split(/\s+/).filter(Boolean);
    if (ws.length > 1 && /^(tuan|puan|encik|en\.?|cik|haji|hj\.?|hajah|hjh\.?|dr\.?|prof\.?|datuk|dato'?|datin)$/i.test(ws[0])) return `${cap(ws[0])} ${cap(ws[1])}`;
    return cap(ws[0] || '');
  };
  function ring(val, max, big, small) {
    const r = 38; const c = 2 * Math.PI * r; const f = max ? Math.min(1, val / max) : 0;
    return `<div class="ring" role="img" aria-label="${esc(big)} ${esc(small)}"><svg viewBox="0 0 92 92"><circle class="trk" cx="46" cy="46" r="${r}" fill="none" stroke-width="8"/>
      <circle class="val" cx="46" cy="46" r="${r}" fill="none" stroke-width="8" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}"/></svg>
      <div class="ring-txt"><b${String(big).length > 6 ? ' class="long"' : ''}>${esc(big)}</b><span>${esc(small)}</span></div></div>`;
  }
  function tlItem(h) {
    return `<div class="tl-item k-${esc(h.kind)}"><div class="tl-top"><div class="tl-title">${hafTitle(h)}</div>${gradeBadge(h.grade)}</div>
      <div class="tl-meta"><span class="kind-tag k-${esc(h.kind)}">${KIND[h.kind] || esc(h.kind)}</span>${h.teacher_name ? `Pengajar: ${esc(h.teacher_name)}` : ''}</div>
      ${h.teacher_note ? `<div class="tl-note">${esc(h.teacher_note)}</div>` : ''}</div>`;
  }
  function timeline(list) {
    let last = '';
    return `<div class="tl">${list.map((h) => {
      const head = h.recorded_on !== last ? `<div class="tl-day">${esc(fmtDate(h.recorded_on, { weekday: 'long', day: 'numeric', month: 'long' }))}</div>` : '';
      last = h.recorded_on; return head + tlItem(h);
    }).join('')}</div>`;
  }
  function attCalendar(sid) {
    // 5 minggu terakhir, Isnin hingga Ahad
    const t = parseDate(today()); const dow = (t.getDay() + 6) % 7;
    const start = new Date(t); start.setDate(t.getDate() - dow - 28);
    const map = new Map();
    S.d.attendance.filter((a) => a.student_id === sid).forEach((a) => { const p = map.get(a.attended_on); if (!p || a.status === 'hadir' || a.status === 'lewat') map.set(a.attended_on, a.status); });
    const cells = [];
    for (let i = 0; i < 35; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i); const iso = isoDate(d);
      if (d > t) { cells.push('<div class="d blank"></div>'); continue; }
      const st = map.get(iso);
      cells.push(`<div class="d ${st || ''}${iso === today() ? ' today' : ''}" title="${esc(fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }))}${st ? ': ' + HADIR_LONG[st] : ''}">${d.getDate()}</div>`);
    }
    return `<div class="att-cal" role="img" aria-label="Kalendar kehadiran lima minggu">${['Is', 'Se', 'Ra', 'Kh', 'Ju', 'Sa', 'Ah'].map((x) => `<div class="dow">${x}</div>`).join('')}${cells.join('')}</div>
      <div class="att-legend">${HADIR_BTN.map((k) => `<span class="${k}">${HADIR_LONG[k]}</span>`).join('')}</div>`;
  }

  const PARENT_VIEWS = {
    home() {
      const c = currentChild();
      if (!c) return noChild();
      const rate = attRate(c.id);
      const m = monthStart();
      const fee = S.d.fees.find((f) => f.student_id === c.id && f.period === m && isMonthly(f));
      const waivedNow = !fee && (S.d.feesWaived || []).some((f) => f.student_id === c.id && f.period === m && isMonthly(f));
      const owed = sum(S.d.fees.filter((f) => f.student_id === c.id && f.status !== 'dibayar'), (f) => f.amount);
      const kls = classesOf(c); const kelas = kls[0];
      const cat = kelas?.category || 'tahfiz';
      const recs = S.d.hafazan.filter((h) => h.student_id === c.id);
      const last = recs[0];
      // Cincin: surah terkini untuk tahfiz; buku Iqra / muka surat untuk kelas Iqra & Al-Quran
      let ringHtml;
      if (last && KIND_LONG[last.kind]) ringHtml = ring(1, 1, String(last.surah || '-'), KIND[last.kind]);
      else if (last?.kind === 'iqra') ringHtml = ring(last.iqra_book, 6, `Iqra ${last.iqra_book}`, `ms ${last.page_to || last.page_from}`);
      else if (last?.kind === 'tilawah') ringHtml = ring(last.page_to || last.page_from, 604, `${last.page_to || last.page_from}`, 'muka surat');
      else ringHtml = ring(0, 1, '-', 'belum mula');
      const parent = firstName(S.profile?.full_name);
      return `${childSwitcher()}
        <section class="hero-kid">
          <div class="hero-greet">Assalamualaikum${parent ? ', ' + esc(parent) : ''}</div>
          <div class="hero-row"><div class="grow"><h1 class="hero-name">${esc(c.full_name)}</h1>
            <div class="hero-chips"><span class="hero-chip gold">${esc(CAT_SHORT[cat])}</span>${kls.length ? kls.map((h) => `<span class="hero-chip">${esc(h.name)}</span>`).join('') : '<span class="hero-chip">Tiada kelas</span>'}</div></div>
            ${ringHtml}</div>
          ${kls.filter((h) => h.schedule).map((h, i) => `<div class="hero-greet" style="margin-top:${i ? 2 : 12}px">${kls.length > 1 ? esc(h.name) + ': ' : 'Jadual: '}${esc(h.schedule)}</div>`).join('')}
        </section>
        <div class="tiles">
          <div class="tile t-green"><div class="ic">${icon('cal')}</div><div class="k">Kehadiran 30 hari</div><div class="v">${rate === null ? '<small>Tiada rekod</small>' : rate + '<small>%</small>'}</div></div>
          <div class="tile t-blue"><div class="ic">${icon('book')}</div><div class="k">Bacaan terakhir</div><div class="v" style="font-size:15px">${last ? esc(relDay(last.recorded_on)) : '<small>Belum ada</small>'}</div></div>
          <div class="tile ${owed ? 't-red' : 't-gold'}"><div class="ic">${icon('coin')}</div><div class="k">Yuran ${esc(fmtMonth(m).split(' ')[0])}</div>
            <div class="v ${fee?.status === 'dibayar' ? 'ok' : fee ? 'bad' : ''}" style="font-size:15px">${fee ? (fee.status === 'dibayar' ? 'Dibayar' : rm(fee.amount)) : waivedNow ? '<small>Belum dikira</small>' : '<small>Belum dijana</small>'}</div></div>
        </div>
        <h2 class="sec-title fancy">Bacaan terkini</h2>
        ${recs.length ? timeline(recs.slice(0, 3)) + (recs.length > 3 ? `<div style="margin:4px 16px 0"><button class="btn ghost block" data-act="tab" data-tab="hafazan">Lihat semua bacaan</button></div>` : '')
          : `<div class="panel">${empty('Belum ada rekod bacaan', 'Rekod daripada pengajar akan dipaparkan di sini.')}</div>`}
        ${owed ? `<div class="fee-hero owe" style="margin-top:14px"><div class="lbl">Yuran belum dijelaskan</div><div class="amt">${rm(owed)}</div>
          ${onlinePay() ? `<button class="btn block pay-btn" style="margin-top:12px" data-act="payOnline" data-sid="${c.id}">${icon('coin')}Bayar online ${rm(owed)}</button>`
            : `<a class="btn wa block" style="margin-top:12px" href="${waLink(`Assalamualaikum, saya ingin membuat bayaran yuran untuk ${c.full_name}.`)}" target="_blank" rel="noopener">${WA_ICON}Hubungi pusat untuk bayaran</a>`}</div>` : ''}
        <h2 class="sec-title fancy">Pengumuman</h2>${annList(2)}`;
    },

    hafazan() {
      const c = currentChild();
      if (!c) return noChild();
      const list = S.d.hafazan.filter((h) => h.student_id === c.id);
      return `<div class="page-head"><h1>Bacaan</h1><p class="sub">${esc(c.full_name)}${list.length ? `, ${list.length} rekod` : ''}</p></div>${childSwitcher()}
        ${list.length ? timeline(list) : `<div class="panel">${empty('Belum ada rekod bacaan', 'Rekod Iqra, Al-Quran dan hafazan akan muncul selepas pengajar mengisinya.')}</div>`}`;
    },

    hadir() {
      const c = currentChild();
      if (!c) return noChild();
      const since = addDays(-30);
      const list = S.d.attendance.filter((a) => a.student_id === c.id && a.attended_on >= since).sort((a, b) => b.attended_on.localeCompare(a.attended_on));
      const n = (k) => list.filter((a) => a.status === k).length;
      const rate = attRate(c.id);
      return `<div class="page-head"><h1>Kehadiran</h1><p class="sub">${esc(c.full_name)}, 30 hari lepas</p></div>${childSwitcher()}
        <div class="panel pad">
          <div class="rate-big"><b>${rate === null ? '-' : rate + '%'}</b><span class="s">hadir dalam 30 hari</span></div>
          <div class="bar fee-bar" aria-hidden="true"><i style="width:${rate || 0}%"></i></div>
        </div>
        <div class="counts">${Object.keys(HADIR).filter((k) => HADIR_BTN.includes(k) || n(k)).map((k) => `<div><b>${n(k)}</b><span>${HADIR_LONG[k]}</span></div>`).join('')}</div>
        <h2 class="sec-title fancy">Kalendar</h2>
        <div class="panel pad">${list.length ? attCalendar(c.id) : empty('Belum ada rekod kehadiran', 'Kehadiran direkod oleh pihak pusat setiap kelas.')}</div>`;
    },

    fees() {
      const c = currentChild();
      if (!c) return noChild();
      const list = [...S.d.fees, ...(S.d.feesWaived || [])].filter((f) => f.student_id === c.id).sort((a, b) => (a.period < b.period ? 1 : -1));
      const owedAll = sum(list.filter((f) => f.status === 'belum_bayar'), (f) => f.amount);
      const pend = sum(list.filter((f) => f.status === 'belum_bayar' && isPendingFee(f)), (f) => f.amount);
      const owed = owedAll - pend;
      const kidsOwe = S.d.fees.filter((f) => f.status === 'belum_bayar' && !isPendingFee(f) && Number(f.amount) > 0 && myKids().some((k) => k.id === f.student_id));
      const rejected = (S.d.notices || []).filter((n) => n.status === 'ditolak' && n.decided_at && Date.now() - new Date(n.decided_at).getTime() < 14 * 864e5).slice(0, 2);
      const paidTotal = sum(list.filter((f) => f.status === 'dibayar'), (f) => f.amount);
      const waivedNote = (f) => 'Tidak dikenakan: tiada kehadiran';
      const seal = '<svg class="seal" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l11 27 27-11-11 27 27 11-27 11 11 27-27-11-11 27-11-27-27 11 11-27L4 50l27-11L20 12l27 11z" fill="currentColor"/></svg>';
      return `<div class="page-head"><h1>Yuran</h1><p class="sub">${esc(c.full_name)}</p></div>${childSwitcher()}
        <div class="fee-hero ${owed ? 'owe' : 'clear'}">${seal}
          <div class="lbl">${owed ? 'Belum dijelaskan' : 'Status yuran'}</div>
          <div class="amt">${owed ? rm(owed) : 'Tiada tunggakan'}</div>
          ${pend ? `<div class="fee-pend">${rm(pend)} menunggu pengesahan pusat</div>` : ''}
          <div class="fee-msg">${owed ? (onlinePay() ? `Bayar terus secara online (${chanText()}). Status yuran dikemas kini secara automatik sebaik bayaran berjaya.` : qrOn() ? 'Bayar dengan QR DuitNow di bawah. Status dikemas kini selepas pusat mengesahkan bayaran.' : 'Sila hubungi pihak pusat untuk membuat bayaran. Status dikemas kini oleh pihak pusat.') : pend ? 'Terima kasih. Bayaran anda sedang disemak oleh pihak pusat.' : `Terima kasih. Jumlah dibayar setakat ini: ${rm(paidTotal)}.`}</div>
          ${(() => { const kids = myKids(); const all = S.d.fees.filter((f) => f.status !== 'dibayar' && Number(f.amount) > 0 && kids.some((k) => k.id === f.student_id));
            const nk = new Set(all.map((f) => f.student_id)).size;
            return onlinePay() && nk > 1 ? `<button class="btn block pay-btn" style="margin-top:14px" data-act="payOnline" data-all="1">${icon('coin')}Bayar semua anak (${nk}) ${rm(sum(all, (f) => f.amount))}</button>
            <p class="pay-note">Satu bayaran untuk semua tunggakan anak-anak.</p>` : ''; })()}
          ${owed && onlinePay() ? (() => { const multi = myKids().filter((k) => S.d.fees.some((f) => f.student_id === k.id && f.status !== 'dibayar' && Number(f.amount) > 0)).length > 1;
            return `<button class="btn block ${multi ? 'ghost ' : ''}pay-btn" style="margin-top:10px" data-act="payOnline" data-sid="${c.id}">${icon('coin')}${multi ? `Bayar ${esc(c.full_name.split(' ')[0])} sahaja` : 'Bayar semua online'} ${rm(owed)}</button>
            <p class="pay-note">${esc(chanText())} melalui Bayarcash.</p>`; })() : ''}
          ${kidsOwe.length && !onlinePay() && qrOn() ? qrCard(sum(kidsOwe, (f) => f.amount), !owed ? `Anak lain ada tunggakan ${rm(sum(kidsOwe, (f) => f.amount))}.` : new Set(kidsOwe.map((f) => f.student_id)).size > 1 ? `Jumlah untuk semua anak: ${rm(sum(kidsOwe, (f) => f.amount))}.` : '') : ''}
          ${owed && !onlinePay() && !qrOn() ? `<a class="btn wa block" style="margin-top:14px" href="${waLink(`Assalamualaikum, saya ingin membuat bayaran yuran untuk ${c.full_name}.`)}" target="_blank" rel="noopener">${WA_ICON}WhatsApp pusat (${CONTACT.phone})</a>` : ''}
        </div>
        ${rejected.map((n) => `<div class="alert warn" style="margin:12px 16px 0">Notis bayaran ${rm(n.amount)} (${fmtDate(n.paid_on)}) <b>tidak dapat disahkan</b> oleh pusat${n.admin_note ? `: ${esc(n.admin_note)}` : '.'} Sila hubungi ${CONTACT.phone}.</div>`).join('')}
        <h2 class="sec-title fancy">Sejarah yuran</h2>
        <div class="panel">${list.length ? list.map((f) => `<div class="row"><div class="grow"><div class="t">${esc(isMonthly(f) ? fmtMonth(f.period) : 'Yuran pendaftaran')}</div><div class="s">${f.status === 'tiada_kehadiran' ? esc(waivedNote(f)) : rm(f.amount)}${f.paid_on ? `, dibayar ${fmtDate(f.paid_on)}` : ''}</div>${f.status !== 'tiada_kehadiran' && feeExtra(f) ? `<div class="s">${esc(feeExtra(f))}</div>` : ''}</div>
          ${f.status === 'tiada_kehadiran' ? `<span class="badge">${f.period === monthStart() ? 'Belum dikira' : 'Tidak dikenakan'}</span>` : f.status === 'dibayar' ? `<span class="badge ok">${f.paid_via === 'online' ? 'Dibayar online' : f.paid_via === 'pindahan' ? 'Dibayar (QR)' : 'Dibayar'}</span><button class="btn ghost sm" data-act="feeReceipt" data-id="${f.id}" style="margin-left:6px">Resit</button>`
            : isPendingFee(f) ? '<span class="badge warn">Menunggu pengesahan</span>' : onlinePay() ? `<button class="btn sm" data-act="payOnline" data-fid="${f.id}">Bayar</button>` : '<span class="badge bad">Belum bayar</span>'}</div>`).join('')
          : empty('Tiada rekod yuran', 'Yuran bulanan akan dipaparkan di sini.')}</div>`;
    },

    more() {
      return `<div class="page-head"><h1>Lagi</h1></div>
        <h2 class="sec-title">Pengumuman</h2>${annList(30)}${accountBlock()}`;
    }
  };

  /* ---------- Akaun, pasang aplikasi ---------- */
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (S.user && !S.loading && S.tab === 'more') render(); });
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

  function accountBlock(open) {
    const p = S.profile || {};
    return `<details class="fold"${open ? ' open' : ''}><summary>Akaun saya</summary><div class="inner">
        <form data-form="profile">
          <label class="f" style="margin-top:0"><span>Nama</span><input name="full_name" required value="${esc(p.full_name)}" autocomplete="name"></label>
          <label class="f"><span>No. telefon</span><input name="phone" type="tel" inputmode="tel" value="${esc(p.phone)}" autocomplete="tel"></label>
          <p class="hint" style="margin-top:10px">E-mel: ${esc(p.email || S.user?.email || '')}</p>
          <button class="btn block" type="submit">Simpan</button>
        </form></div></details>
      ${!standalone() ? `<div class="panel pad"><div class="t">Pasang di skrin utama</div>
        ${installEvt ? '<p class="s" style="margin:2px 0 12px">Buka terus seperti aplikasi biasa, tanpa pelayar.</p><button class="btn block" data-act="install">Pasang aplikasi</button>'
          : isIOS() ? '<p class="s" style="margin-top:2px">Di Safari, ketik butang Kongsi, kemudian pilih “Tambah ke Skrin Utama”.</p>'
          : '<p class="s" style="margin-top:2px">Di Chrome, buka menu pelayar dan pilih “Pasang aplikasi” atau “Tambah ke skrin utama”.</p>'}</div>` : ''}
      <div style="margin:12px 16px 0"><button class="btn ghost block" data-act="logout">Log keluar</button></div>`;
  }


  /* ---------- Kehadiran guru: imbasan muka ----------
     Pengecaman muka berjalan dalam pelayar (face-api). Hanya vektor ciri muka (128 nombor) dihantar;
     gambar tidak pernah disimpan atau dimuat naik. Padanan dan masa ditentukan oleh pelayan (teacher_clock). */
  const FACE_LIB = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.js';
  const FACE_MODELS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model/';
  const KL = 'Asia/Kuala_Lumpur';
  function klDay(d = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: KL }).format(d); }
  const klHM = (ts) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: KL }).format(new Date(ts));
  const klClock = (ts) => new Date(ts).toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit', timeZone: KL });
  // Waktu mula guru = masa imbas masuk sebenar; tiada waktu mula tetap, jadi tiada status lewat
  const isLate = () => false;
  const minsOf = (a) => (a?.clock_out ? Math.round((new Date(a.clock_out) - new Date(a.clock_in)) / 60000) : 0);
  const hm = (m) => `${Math.floor(m / 60)}j ${m % 60}m`;

  let facePromise = null;
  function loadFace() {
    if (facePromise) return facePromise;
    facePromise = new Promise((ok, bad) => {
      if (window.faceapi) { ok(); return; }
      const sc = document.createElement('script');
      sc.src = FACE_LIB; sc.onload = () => ok();
      sc.onerror = () => bad(new Error('Pustaka pengecaman muka gagal dimuatkan. Semak sambungan internet.'));
      document.head.appendChild(sc);
    }).then(() => Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODELS),
      faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODELS),
      faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODELS)
    ]));
    // Jangan tergantung: had masa 60 saat untuk muat turun model (~7 MB)
    facePromise = Promise.race([facePromise, new Promise((_, bad) => setTimeout(() => bad(new Error('Model imbasan muka terlalu lama dimuatkan. Semak internet, atau guna butang "Saya hadir".')), 60000))])
      .catch((e) => { facePromise = null; throw e; });
    return facePromise;
  }

  let camStream = null;
  async function startCamera(video) {
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Peranti atau pelayar ini tidak menyokong kamera.');
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: video.dataset.facing || 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) {
      throw new Error(e?.name === 'NotAllowedError' ? 'Akses kamera ditolak. Benarkan kamera untuk laman ini dalam tetapan pelayar.' : 'Kamera tidak dapat dibuka.');
    }
    if (!video.isConnected) { stopCamera(); throw new Error('Dibatalkan.'); }
    video.srcObject = camStream;
    await video.play().catch(() => {});
  }
  function stopCamera() {
    if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
  }

  // Imbas satu bingkai: mesti tepat satu muka dan cukup dekat
  async function scanFace(video) {
    if (!video || !video.videoWidth) return { n: 0 };
    const res = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
      .withFaceLandmarks().withFaceDescriptors();
    if (res.length !== 1) return { n: res.length };
    if (res[0].detection.box.width < video.videoWidth * 0.2) return { n: 1, far: true };
    return { n: 1, desc: Array.from(res[0].descriptor) };
  }
  const fdist = (a, b) => Math.sqrt(a.reduce((t, x, i) => t + (x - b[i]) ** 2, 0));
  const avgDesc = (list) => list[0].map((_, i) => list.reduce((t, d) => t + d[i], 0) / list.length);

  /* Mod kiosk */
  const K = { run: false, timer: null, buf: [], busy: false, until: 0, lock: null, clock: null, mode: 'masuk' };
  // Lalai: imbas keluar selepas jam 9 malam atau jika dipilih sebelum ini dalam sesi yang sama
  function kSetMode(m) {
    K.mode = m === 'keluar' ? 'keluar' : 'masuk'; K.buf = []; K.until = 0;
    document.querySelectorAll('.k-mbtn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === K.mode)));
    const c = $('#kCam'); if (c) c.className = 'k-cam ' + (K.mode === 'keluar' ? 'mode-out' : 'mode-in');
    const bd = $('#kBadge'); if (bd) bd.textContent = K.mode === 'keluar' ? 'IMBAS KELUAR' : 'IMBAS MASUK';
    if (K.run && !K.busy) kMsg(K.mode === 'keluar' ? 'Imbas keluar: hadapkan muka ke kamera' : 'Imbas masuk: hadapkan muka ke kamera');
  }
  function renderKiosk() {
    const own = isKiosk();
    app.innerHTML = `<div class="kiosk">
      <div class="k-top"><img src="icons/logo.svg" width="40" height="40" alt=""><div class="grow"><strong>Al Firdaus Learning Centre</strong><span>Kehadiran guru</span></div>
        <button class="k-exit" data-act="${own ? 'logout' : 'kioskExit'}">${own ? 'Log keluar' : 'Tutup kiosk'}</button></div>
      <div class="k-clock"><div id="kTime"></div><div id="kDate"></div></div>
      <div class="k-mode" role="group" aria-label="Jenis imbasan">
        <button type="button" class="k-mbtn in" data-act="kMode" data-m="masuk" aria-pressed="${K.mode === 'masuk'}">${icon('check')}<b>Imbas masuk</b><small>Sampai di kelas</small></button>
        <button type="button" class="k-mbtn out" data-act="kMode" data-m="keluar" aria-pressed="${K.mode === 'keluar'}">${icon('logout')}<b>Imbas keluar</b><small>Selesai mengajar</small></button></div>
      <div class="k-cam ${K.mode === 'keluar' ? 'mode-out' : 'mode-in'}" id="kCam"><video id="kVideo" playsinline muted autoplay></video><div class="k-ring" id="kRing"></div>
        <span class="k-badge" id="kBadge">${K.mode === 'keluar' ? 'IMBAS KELUAR' : 'IMBAS MASUK'}</span></div>
      <div class="k-msg" id="kMsg" role="status" aria-live="assertive">Memuatkan…</div>
      <p class="k-note">Pilih <b>Imbas masuk</b> semasa sampai dan <b>Imbas keluar</b> semasa pulang. Gambar tidak disimpan.</p>
    </div>`;
    startKiosk();
  }
  function kMsg(text, cls = '') {
    const m = $('#kMsg'); if (m) { m.textContent = text; m.className = 'k-msg ' + cls; }
    const r = $('#kRing'); if (r) r.className = 'k-ring ' + cls;
  }
  function kTick() {
    const t = $('#kTime'); if (!t) return;
    const now = new Date();
    t.textContent = now.toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: KL });
    $('#kDate').textContent = now.toLocaleDateString('ms-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: KL });
  }
  async function startKiosk() {
    stopKiosk();
    K.run = true; K.buf = []; K.until = 0;
    kTick(); K.clock = setInterval(kTick, 1000);
    kMsg('Memuatkan pengecaman muka… (kali pertama mengambil masa sedikit)');
    try { await Promise.all([loadFace(), startCamera($('#kVideo'))]); }
    catch (e) { if (K.run) kMsg(e.message || 'Kamera tidak dapat dibuka.', 'bad'); return; }
    if (!K.run) { stopCamera(); return; }
    try { K.lock = await navigator.wakeLock?.request('screen'); } catch { /* tidak disokong */ }
    kMsg('Sila hadapkan muka ke kamera');
    kLoop();
  }
  function stopKiosk() {
    K.run = false; clearTimeout(K.timer); clearInterval(K.clock); stopCamera();
    try { K.lock?.release(); } catch { /* abaikan */ }
    K.lock = null;
  }
  async function kLoop() {
    if (!K.run) return;
    const video = $('#kVideo');
    if (!video) { stopKiosk(); return; }
    if (Date.now() >= K.until && !K.busy) {
      try {
        const r = await scanFace(video);
        if (!K.run) return;
        if (r.n === 0) { K.buf = []; kMsg('Sila hadapkan muka ke kamera'); }
        else if (r.n > 1) { K.buf = []; kMsg('Seorang sahaja di hadapan kamera', 'warn'); }
        else if (r.far) { K.buf = []; kMsg('Dekatkan muka ke kamera', 'warn'); }
        else {
          // 3 bingkai berturut-turut daripada muka yang sama, kemudian purata
          if (K.buf.length && fdist(K.buf[K.buf.length - 1], r.desc) > 0.45) K.buf = [];
          K.buf.push(r.desc);
          kMsg('Tahan sebentar…', 'busy');
          if (K.buf.length >= 3) { const d = avgDesc(K.buf); K.buf = []; await kClock(d); }
        }
      } catch (e) { console.error(e); }
    }
    if (K.run) K.timer = setTimeout(kLoop, 300);
  }
  async function kClock(desc) {
    K.busy = true;
    try {
      const { data, error } = await sb.rpc('teacher_clock', { descriptor: desc, p_mode: K.mode });
      if (error) throw error;
      if (!data.matched) {
        kMsg('Muka tidak dikenali. Sila hubungi pentadbir.', 'bad'); K.until = Date.now() + 3000;
      } else {
        const time = data.at ? klClock(data.at) : '';
        const nm = honor(data.name, genderOf(data.gender, data.name));
        const txt = {
          masuk: `Selamat datang, ${nm}. Masuk ${time}`,
          keluar: `Terima kasih, ${nm}. Keluar ${time}. Jangan lupa isi tuntutan.`,
          sudah_masuk: `${nm}, anda sudah imbas masuk pada ${time}. Pilih Imbas keluar semasa pulang.`,
          belum_masuk: `${nm}, anda belum imbas masuk hari ini. Pilih Imbas masuk dahulu.`,
          sudah_keluar: `${nm}, imbas keluar sudah direkod pada ${time}.`,
        }[data.action] || `${nm}, anda sudah direkod pada ${time}`;
        kMsg(txt, ['masuk', 'keluar'].includes(data.action) ? 'ok' : 'warn');
        try { navigator.vibrate?.(150); } catch { /* abaikan */ }
        K.until = Date.now() + 5000;
      }
    } catch (e) { kMsg(friendly(e), 'bad'); K.until = Date.now() + 3000; }
    K.busy = false;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && K.run && !K.lock) navigator.wakeLock?.request('screen').then((l) => { K.lock = l; }).catch(() => {});
  });

  /* Imbasan muka guru dari telefon sendiri (masuk / keluar) */
  const MS = { run: false, timer: null, buf: [], busy: false, mode: 'masuk' };
  async function openSelfScan(mode) {
    MS.mode = mode === 'keluar' ? 'keluar' : 'masuk';
    openSheet(MS.mode === 'keluar' ? 'Imbas keluar' : 'Imbas masuk', `<p class="s" style="margin:0 0 8px">Hadapkan muka ke kamera hadapan. Rekod disimpan secara automatik bila muka anda dikenali.</p>
      <div class="k-cam sm ${MS.mode === 'keluar' ? 'mode-out' : 'mode-in'}" style="margin:6px auto 0"><video id="msVideo" playsinline muted autoplay></video><div class="k-ring" id="msRing"></div>
        <span class="k-badge">${MS.mode === 'keluar' ? 'IMBAS KELUAR' : 'IMBAS MASUK'}</span></div>
      <p class="hint" id="msMsg" role="status" style="text-align:center;margin:12px 0 4px;font-size:15px">Memuatkan kamera dan pengecaman muka…</p>
      <p class="hint" style="text-align:center">Gambar tidak disimpan. Muka hanya dibandingkan dengan data muka anda sendiri.</p>`, { type: 'selfScan' });
    MS.run = true; MS.buf = []; MS.busy = false;
    try { await Promise.all([loadFace(), startCamera($('#msVideo'))]); }
    catch (e) { msMsg(e.message || 'Kamera tidak dapat dibuka. Benarkan akses kamera dalam tetapan pelayar.', 'bad'); MS.run = false; return; }
    if (!MS.run || S.sheet?.type !== 'selfScan') { stopSelfScan(); return; }
    msMsg('Hadapkan muka ke kamera'); msLoop();
  }
  function msMsg(t, cls = '') { const m = $('#msMsg'); if (m) { m.textContent = t; m.className = 'hint ' + cls; } const r = $('#msRing'); if (r) r.className = 'k-ring ' + cls; }
  function stopSelfScan() { MS.run = false; clearTimeout(MS.timer); stopCamera(); }
  async function msLoop() {
    if (!MS.run) return;
    if (S.sheet?.type !== 'selfScan' || !$('#msVideo')) { stopSelfScan(); return; }
    if (!MS.busy) {
      try {
        const r = await scanFace($('#msVideo'));
        if (!MS.run) return;
        if (r.n === 0) { MS.buf = []; msMsg('Hadapkan muka ke kamera'); }
        else if (r.n > 1) { MS.buf = []; msMsg('Seorang sahaja di hadapan kamera', 'warn'); }
        else if (r.far) { MS.buf = []; msMsg('Dekatkan muka ke kamera', 'warn'); }
        else {
          if (MS.buf.length && fdist(MS.buf[MS.buf.length - 1], r.desc) > 0.45) MS.buf = [];
          MS.buf.push(r.desc); msMsg('Tahan sebentar…', 'busy');
          if (MS.buf.length >= 3) { const d = avgDesc(MS.buf); MS.buf = []; await msSubmit(d); }
        }
      } catch (e) { console.error(e); }
    }
    if (MS.run) MS.timer = setTimeout(msLoop, 300);
  }
  async function msSubmit(desc) {
    MS.busy = true;
    try {
      const { data, error } = await sb.rpc('teacher_self_face', { p_action: MS.mode, p_data: Array.from(desc) });
      if (error) throw error;
      if (!data.matched) { msMsg('Muka tidak sepadan dengan muka yang didaftar. Cuba lagi, atau daftar semula muka.', 'bad'); await new Promise((r) => setTimeout(r, 2500)); MS.busy = false; return; }
      const time = data.at ? klClock(data.at) : '';
      try { navigator.vibrate?.(150); } catch { /* abaikan */ }
      stopSelfScan(); closeSheet();
      await refresh('tattToday', ...(isAdmin() ? [] : ['myatt']));
      render();
      if (data.action === 'masuk') {
        toast(`Selamat datang, ${honor(firstName(S.profile?.full_name) || '', myGender()) || myTitle()}. Masuk ${time}.`);
        try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch { /* abaikan */ }
        scheduleClaimReminder();
      } else if (data.action === 'keluar') {
        toast(`Keluar ${time}. Sila isi tuntutan hari ini.`);
        if (!claimedToday()) claimNowSheet();
      } else if (data.action === 'sudah_masuk') toast(`Anda sudah imbas masuk pada ${time}.`);
      else if (data.action === 'belum_masuk') toast('Anda belum imbas masuk hari ini.', true);
    } catch (e) { msMsg(friendly(e), 'bad'); await new Promise((r) => setTimeout(r, 2500)); MS.busy = false; }
  }

  /* Pendaftaran muka (pentadbir) */
  const ENROLL_N = 3;
  let enroll = null;
  async function startEnroll(id, kind = 'teacher', queue = null) {
    const who = kind === 'student' ? byId(S.d.students, id) : kind === 'self' ? myTeacher() : byId(S.d.teachers, id);
    if (!who) return;
    enroll = { id, kind, samples: [], queue };
    const name = who.full_name;
    const consent = kind === 'student'
      ? `Ibu bapa atau penjaga <strong>${esc(name)}</strong> telah memberi kebenaran ciri muka anak digunakan untuk merekod kehadiran. Gambar tidak disimpan, dan data muka boleh dipadam bila-bila masa.`
      : kind === 'self' ? 'Saya bersetuju ciri muka saya digunakan untuk merekod kehadiran saya. Gambar tidak disimpan, dan data muka boleh dipadam bila-bila masa.'
      : `${esc(name)} bersetuju ciri mukanya digunakan untuk merekod kehadiran. Gambar tidak disimpan, dan data muka boleh dipadam bila-bila masa.`;
    const left = queue ? queue.length : 0;
    openSheet(kind === 'student' ? 'Daftar muka pelajar' : kind === 'self' ? 'Daftar muka saya' : 'Daftar muka guru', `${queue ? `<p class="s" style="margin:0 0 4px">Berturut-turut: ${left} lagi selepas ini</p>` : ''}
      <p class="s">Daftar muka <strong>${esc(name)}</strong>. Ambil ${ENROLL_N} sampel: pandang terus, kemudian toleh sedikit ke kiri, dan ke kanan.</p>
      <label class="check"><input type="checkbox" id="consent"${S.consentKeep && kind === 'student' && queue ? ' checked' : ''}><span>${consent}</span></label>
      <div class="k-cam sm"><video id="eVideo" playsinline muted autoplay></video><div class="k-ring" id="eRing"></div></div>
      <div class="dots" id="eDots">${Array.from({ length: ENROLL_N }, () => '<i></i>').join('')}</div>
      <p class="hint" id="eMsg" role="status" style="text-align:center;margin:8px 0 12px">Memuatkan kamera dan pengecaman muka…</p>
      <button class="btn block" data-act="enrollShot" id="eShot" disabled>Ambil sampel</button>
      ${queue ? `<button class="btn ghost block" data-act="enrollSkip" style="margin-top:8px">Langkau pelajar ini</button>` : ''}`, { type: 'enroll', id });
    try { await Promise.all([loadFace(), startCamera($('#eVideo'))]); }
    catch (e) { const m = $('#eMsg'); if (m) m.textContent = e.message; return; }
    const m = $('#eMsg'); if (m) m.textContent = 'Sedia. Tandakan kebenaran, kemudian tekan “Ambil sampel”.';
    const b = $('#eShot'); if (b) b.disabled = false;
  }
  function enrollNext() {
    const q2 = enroll?.queue;
    if (q2 && q2.length) { const next = q2.shift(); startEnroll(next, 'student', q2); return true; }
    return false;
  }

  /* ---------- Kehadiran pelajar: imbasan muka ---------- */
  const hasFace = (sid) => S.d.sfaces.some((f) => f.student_id === sid);
  const SS = { run: false, timer: null, buf: [], busy: false, until: 0, last: null, lock: null, recent: [] };
  // Pelajar hadir pada tarikh itu tetapi belum ada rekod bacaan
  function pendingReads(date = S.attDate || today(), hid = S.attHalaqah) {
    const cat = hid ? byId(S.d.halaqah, hid)?.category : null;
    const done = new Set(S.d.hafazan.filter((h) => h.recorded_on === date && (!cat || (h.category || cat) === cat)).map((h) => h.student_id));
    const here = new Set(attDay(date, hid).filter((a) => ['hadir', 'lewat'].includes(a.status)).map((a) => a.student_id));
    return S.d.students.filter((x) => x.status === 'aktif' && here.has(x.id) && !done.has(x.id) && (!hid || inClass(x, hid)))
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }
  function openQuickRec(sid) {
    const st = byId(S.d.students, sid);
    if (!st) return;
    const cls = classesOf(st);
    const h = cls.find((x) => x.id === S.qrHal) || cls.find((x) => x.id === S.attHalaqah) || cls[0];
    S.qrHal = '';
    S.lastStudent = sid;
    S.hafHal = h ? h.id : '';
    if (h?.category) S.recCat = h.category;
    const att = attOn(sid, today(), h?.id);
    const last = S.d.hafazan.filter((x) => x.student_id === sid).slice(0, 3);
    const doneToday = S.d.hafazan.some((x) => x.student_id === sid && x.recorded_on === today());
    openSheet(st.full_name, `<div class="qr-head">
        <div class="qr-av">${esc((st.full_name.trim()[0] || '?').toUpperCase())}</div>
        <div class="grow"><div class="t">${esc(st.full_name)}</div><div class="s">${esc(classNames(st) || 'Tiada kelas')}</div>
          <div class="qr-badges">${att ? `<span class="badge ${att === 'hadir' || att === 'lewat' ? 'ok' : 'warn'}">${esc(HADIR_LONG[att])} hari ini</span>` : '<span class="badge">Belum direkod hadir</span>'}
          ${doneToday ? '<span class="badge ok">Bacaan hari ini sudah direkod</span>' : '<span class="badge warn">Bacaan hari ini belum direkod</span>'}</div></div></div>
      <h3>Rekod bacaan</h3><div class="panel pad hist" id="histBox">${last.length ? recList(last) : ''}</div>
      <h3>Rekod bacaan hari ini</h3>
      ${(S.qrFixed = true, hafazanForm())}
      <button class="btn ghost block" data-act="close" style="margin-top:10px">${S.sscan ? 'Langkau, imbas pelajar seterusnya' : 'Tutup'}</button>`, { type: 'quickRec', id: sid });
    S.qrFixed = false;
    syncHafForm();
    showHist(sid, null);
  }

  function sscanList() {
    const list = S.d.students.filter((x) => x.status === 'aktif' && (!S.attHalaqah || inClass(x, S.attHalaqah)));
    const rec = new Map(attDay(S.attDate, S.attHalaqah).map((a) => [a.student_id, a.status]));
    const here = list.filter((x) => ['hadir', 'lewat'].includes(rec.get(x.id)));
    return { list, here, wait: list.filter((x) => !['hadir', 'lewat'].includes(rec.get(x.id))) };
  }
  function sscanSide() {
    const { list, here, wait } = sscanList();
    const c = $('#ssCount'); if (c) c.innerHTML = `<b class="num">${here.length}</b> / ${list.length} hadir`;
    const bar = $('#ssBar'); if (bar) bar.style.width = `${list.length ? Math.round((100 * here.length) / list.length) : 0}%`;
    const r = $('#ssRecent'); if (r) r.innerHTML = SS.recent.map((x) => `<li><span class="ss-ok">✓</span>${esc(x.name)}<small>${esc(x.at)}</small></li>`).join('') || '<li class="ss-empty">Belum ada imbasan</li>';
    const w = $('#ssWait'); if (w) w.innerHTML = wait.map((x) => `<li>${esc(x.full_name)}${hasFace(x.id) ? '' : ' <span class="ss-nf">tiada muka</span>'}</li>`).join('') || '<li class="ss-empty">Semua sudah hadir 🎉</li>';
    const wn = $('#ssWaitN'); if (wn) wn.textContent = wait.length;
    const pend = pendingReads();
    const pn = $('#ssPendN'); if (pn) pn.textContent = pend.length;
    const pe = $('#ssPend'); if (pe) pe.innerHTML = pend.map((x) => `<li><button class="ss-link" data-act="quickRec" data-id="${x.id}">${esc(x.full_name)}<small>Rekod →</small></button></li>`).join('') || '<li class="ss-empty">Semua pelajar hadir sudah direkod ✓</li>';
  }
  function renderSScan() {
    const h = byId(S.d.halaqah, S.attHalaqah);
    app.innerHTML = `<div class="kiosk sscan">
      <div class="k-top"><img src="icons/logo.svg" width="40" height="40" alt=""><div class="grow"><strong>${esc(h ? h.name : 'Semua kelas')}</strong><span>Imbas pelajar · ${esc(fmtDate(S.attDate, { weekday: 'long', day: 'numeric', month: 'long' }))}</span></div>
        <button class="k-exit" data-act="sscanExit">Selesai</button></div>
      <div class="ss-body">
        <div class="ss-main">
          <div class="k-cam${S.camFacing === 'environment' ? ' rear' : ''}"><video id="kVideo" data-facing="${S.camFacing || 'user'}" playsinline muted autoplay></video><div class="k-ring" id="kRing"></div></div>
          <div class="ss-tools"><button class="k-exit" data-act="sscanFlip">Tukar kamera (${S.camFacing === 'environment' ? 'belakang' : 'depan'})</button>
            <button class="k-exit${S.ssRecord !== false ? ' on' : ''}" data-act="ssRecordToggle" aria-pressed="${S.ssRecord !== false}">${S.ssRecord !== false ? '✓ Buka rekod bacaan selepas imbas' : 'Kehadiran sahaja'}</button></div>
          <div class="k-msg" id="kMsg" role="status" aria-live="assertive">Memuatkan…</div>
          <div class="ss-prog"><div id="ssCount"></div><div class="ss-track"><i id="ssBar"></i></div></div>
        </div>
        <div class="ss-side">
          <h4>Hadir, belum direkod bacaan (<span id="ssPendN"></span>)</h4><ul id="ssPend" class="ss-list wait"></ul>
          <h4>Baru direkod</h4><ul id="ssRecent" class="ss-list"></ul>
          <h4>Belum hadir (<span id="ssWaitN"></span>)</h4><ul id="ssWait" class="ss-list wait"></ul>
        </div>
      </div>
      <p class="k-note">Seorang demi seorang di hadapan kamera. Kehadiran ditanda secara automatik. Gambar tidak disimpan.</p>
    </div>`;
    sscanSide();
    startSScan();
  }
  async function startSScan() {
    stopSScan();
    SS.run = true; SS.buf = []; SS.until = 0; SS.last = null;
    kMsg('Memuatkan pengecaman muka… (kali pertama mengambil masa sedikit)');
    try { await Promise.all([loadFace(), startCamera($('#kVideo'))]); }
    catch (e) { if (SS.run) kMsg(e.message || 'Kamera tidak dapat dibuka.', 'bad'); return; }
    if (!SS.run) { stopCamera(); return; }
    try { SS.lock = await navigator.wakeLock?.request('screen'); } catch { /* tidak disokong */ }
    kMsg('Sila hadapkan muka ke kamera');
    ssLoop();
  }
  function stopSScan() {
    SS.run = false; clearTimeout(SS.timer); stopCamera();
    try { SS.lock?.release(); } catch { /* abaikan */ }
    SS.lock = null;
  }
  async function ssLoop() {
    if (!SS.run) return;
    const video = $('#kVideo');
    if (!video) { stopSScan(); return; }
    if (Date.now() >= SS.until && !SS.busy && !SS.paused) {
      try {
        const r = await scanFace(video);
        if (!SS.run) return;
        if (r.n === 0) { SS.buf = []; kMsg('Sila hadapkan muka ke kamera'); }
        else if (r.n > 1) { SS.buf = []; kMsg('Seorang sahaja di hadapan kamera', 'warn'); }
        else if (r.far) { SS.buf = []; kMsg('Dekatkan muka ke kamera', 'warn'); }
        else {
          if (SS.buf.length && fdist(SS.buf[SS.buf.length - 1], r.desc) > 0.45) SS.buf = [];
          SS.buf.push(r.desc);
          kMsg('Tahan sebentar…', 'busy');
          if (SS.buf.length >= 2) { const d = avgDesc(SS.buf); SS.buf = []; await ssCheck(d); }
        }
      } catch (e) { console.error(e); }
    }
    if (SS.run) SS.timer = setTimeout(ssLoop, 250);
  }
  function beep(ok) {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      SS.ac ||= new C(); const o = SS.ac.createOscillator(), g = SS.ac.createGain();
      o.frequency.value = ok ? 880 : 300; g.gain.value = 0.08; o.connect(g); g.connect(SS.ac.destination);
      o.start(); o.stop(SS.ac.currentTime + (ok ? 0.12 : 0.25));
    } catch { /* abaikan */ }
  }
  async function ssCheck(desc) {
    SS.busy = true;
    try {
      const { data, error } = await sb.rpc('student_checkin', { descriptor: desc, p_halaqah: S.attHalaqah || null, p_date: S.attDate });
      if (error) throw error;
      if (!data.matched) {
        kMsg(data.unsure ? 'Kurang pasti. Dekatkan muka dan cuba lagi, atau tanda secara manual.' : 'Muka tidak dikenali. Daftar muka pelajar ini dahulu.', data.unsure ? 'warn' : 'bad');
        beep(false); SS.until = Date.now() + 2200;
      } else {
        const i = S.d.attendance.findIndex((a) => a.student_id === data.student_id && a.attended_on === S.attDate);
        if (i >= 0) { if (S.d.attendance[i].status !== 'lewat') S.d.attendance[i].status = 'hadir'; }
        else S.d.attendance.push({ student_id: data.student_id, attended_on: S.attDate, status: 'hadir' });
        const name = stuName(data.student_id) || data.name;
        if (data.already) kMsg(`${name} sudah direkod hadir`, 'ok');
        else {
          kMsg(`✓ ${name} hadir`, 'ok');
          SS.recent.unshift({ name, at: new Date().toLocaleTimeString('ms-MY', { hour: 'numeric', minute: '2-digit', timeZone: KL }) });
          SS.recent = SS.recent.slice(0, 8);
          beep(true); try { navigator.vibrate?.(120); } catch { /* abaikan */ }
        }
        sscanSide();
        SS.until = Date.now() + (SS.last === data.student_id ? 3000 : 1800);
        // Buka butiran pelajar dan borang bacaan; imbasan berhenti sehingga helaian ditutup
        if (S.ssRecord !== false && !(SS.last === data.student_id && SS.lastAt && Date.now() - SS.lastAt < 15000)) {
          SS.paused = true; kMsg(`${name}: isi rekod bacaan`, 'ok'); openQuickRec(data.student_id);
        }
        SS.last = data.student_id; SS.lastAt = Date.now();
      }
    } catch (e) { kMsg(friendly(e), 'bad'); SS.until = Date.now() + 3000; }
    SS.busy = false;
  }

  function guruTodayCard() {
    const act = S.d.teachers.filter((t) => t.is_active);
    if (!act.length) return '';
    const at = S.d.tattToday.filter((a) => act.some((t) => t.id === a.teacher_id));
    const late = at.filter((a) => isLate(a, byId(act, a.teacher_id))).length;
    return `<button class="panel pad link-card" data-act="tab" data-tab="guru"><div class="grow"><div class="s">Guru hadir hari ini</div>
      <div style="font-size:24px;font-weight:700">${at.length}<small style="font-size:14px;color:var(--mut);font-weight:600"> / ${act.length}</small>${late ? ` <span class="badge warn">${late} lewat</span>` : ''}</div></div><span aria-hidden="true">›</span></button>`;
  }

  function halaqahForm(h) {
    const v = (k) => esc(h?.[k] ?? '');
    return `<form data-form="halaqah"><input type="hidden" name="id" value="${h?.id || ''}">
      <label class="f" style="margin-top:0"><span>Nama kelas</span><input name="name" required maxlength="80" value="${v('name')}"></label>
      <label class="f"><span>Kategori kelas</span><select name="category">${Object.entries(CAT).map(([k, c]) => `<option value="${k}"${(h?.category || 'mengaji') === k ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <div class="two"><label class="f"><span>Yuran bulanan (RM)</span><input name="monthly_fee" type="number" inputmode="decimal" min="0" step="0.01" value="${v('monthly_fee')}"></label>
      <label class="f"><span>Yuran pendaftaran (RM)</span><input name="registration_fee" type="number" inputmode="decimal" min="0" step="0.01" value="${v('registration_fee')}"></label></div>
      <div class="two"><label class="f"><span>Bayaran guru sejam (RM)</span><input name="hourly_rate" type="number" inputmode="decimal" min="0" step="0.01" required value="${h ? v('hourly_rate') : '18'}"></label>
      <label class="f"><span>Jam setiap sesi</span><input name="session_hours" type="number" inputmode="decimal" min="0.25" step="0.25" required value="${h ? Number(h.session_hours ?? 1) : '1'}"></label></div>
      <label class="f"><span>Lokasi</span><input name="location" placeholder="Cth: Cawangan Kota Bharu" value="${v('location')}"></label>
      <div class="two"><label class="f"><span>Ustaz / ustazah</span><input name="teacher_name" value="${v('teacher_name')}"></label>
      <label class="f"><span>Jadual</span><input name="schedule" placeholder="Cth: Selasa, Rabu & Khamis, 8.15-9.15 malam" value="${v('schedule')}"></label></div>
      <button class="btn block" type="submit" style="margin-top:12px">${h ? 'Simpan perubahan' : 'Tambah kelas'}</button>
      ${h ? `<div class="actions"><button class="btn danger" type="button" data-act="halDel" data-id="${h.id}">Padam kelas</button></div>` : ''}</form>`;
  }

  /* ---------- Tuntutan guru (bayaran mengikut jam) ---------- */
  const claimHal = (id) => byId(S.d.halaqah, id);
  const jam = (n) => `${Number(n).toLocaleString('ms-MY', { maximumFractionDigits: 2 })} jam`;
  const CLAIM_ST = { menunggu: ['warn', 'Menunggu kelulusan'], belum: ['warn', 'Belum dibayar'], dibayar: ['ok', 'Dibayar'], ditolak: ['bad', 'Ditolak'] };
  const claimBadge = (st) => { const [c, l] = CLAIM_ST[st] || ['', st]; return `<span class="badge ${c}">${l}</span>`; };
  const countable = (c) => c.status !== 'ditolak';
  const myTeacher = () => S.d.teachers.find((t) => t.profile_id && t.profile_id === S.user?.id) || null;
  function claimRows(list, actions) {
    return list.map((c) => `<div class="row"><div class="grow"><div class="t">${esc(c.class_name)}</div>
      <div class="s">${esc(fmtDate(c.work_date, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${jam(c.hours)} × ${rm(c.rate)}${String(c.note || '').startsWith('Auto:') ? ' <span class="badge">Auto</span>' : ''}</div>${c.note ? `<div class="s">${esc(String(c.note).replace(/^Auto: /, ''))}</div>` : ''}</div>
      <div style="text-align:right"><div class="t num"${c.status === 'ditolak' ? ' style="text-decoration:line-through;opacity:.6"' : ''}>${rm(c.amount)}</div>${claimBadge(c.status)}</div>
      ${actions === 'review' && c.status === 'menunggu' ? `<div class="row-btns"><button class="btn sm" data-act="claimApprove" data-id="${c.id}">Lulus</button><button class="btn danger sm" data-act="claimReject" data-id="${c.id}">Tolak</button></div>` : ''}
      ${(actions === true && c.status !== 'dibayar') || (actions === 'mine' && (c.status === 'menunggu' || c.status === 'belum')) ? `<button class="icon-btn" data-act="claimDel" data-id="${c.id}" aria-label="Padam tuntutan">${icon('close')}</button>` : ''}</div>`).join('');
  }
  function claimForm() {
    const d = S.claimDraft || {};
    const teachers = S.d.teachers.filter((t) => t.is_active !== false);
    const h = claimHal(d.halaqah_id);
    return `<form data-form="claim" id="claimForm">
      <div class="two"><label class="f" style="margin-top:0"><span>Guru</span><select name="teacher_id" required><option value="">Pilih guru</option>${teachers.map((t) => `<option value="${t.id}"${d.teacher_id === t.id ? ' selected' : ''}>${esc(t.full_name)}</option>`).join('')}</select></label>
      <label class="f" style="margin-top:0"><span>Tarikh mengajar</span><input name="work_date" type="date" required max="${today()}" value="${esc(d.work_date || today())}"></label></div>
      <label class="f"><span>Kelas</span><select name="halaqah_id" id="claimHal" required><option value="">Pilih kelas</option>${Object.keys(CAT).map((cat) => {
        const hs = S.d.halaqah.filter((x) => (x.category || 'tahfiz') === cat);
        return hs.length ? `<optgroup label="${esc(CAT_SHORT[cat])}">${hs.map((x) => `<option value="${x.id}"${d.halaqah_id === x.id ? ' selected' : ''}>${esc(x.name)} (${rm(x.hourly_rate ?? 18)}/jam)</option>`).join('')}</optgroup>` : '';
      }).join('')}</select></label>
      <div class="two"><label class="f"><span>Jumlah jam</span><input name="hours" id="claimHours" type="number" inputmode="decimal" min="0.25" max="24" step="0.25" required value="${esc(d.hours ?? (h ? Number(h.session_hours ?? 1) : ''))}"></label>
      <label class="f"><span>Kadar sejam (RM)</span><input name="rate" id="claimRate" type="number" inputmode="decimal" min="0" step="0.01" required value="${esc(d.rate ?? (h ? h.hourly_rate ?? 18 : ''))}"></label></div>
      <label class="f"><span>Catatan (pilihan)</span><input name="note" maxlength="120" placeholder="Cth: ganti Ustaz Zamri"></label>
      <div class="claim-total">Jumlah tuntutan <b id="claimTotal">${rm(claimCalc(d))}</b></div>
      <button class="btn block" type="submit">Simpan tuntutan</button></form>`;
  }
  const claimCalc = (d) => Math.round(Number(d.hours || 0) * Number(d.rate || 0) * 100) / 100;
  function claimView() {
    const m = S.claimMonth || (S.claimMonth = monthStart());
    const all = S.d.claims;
    const list = all.filter(countable);
    const pending = all.filter((c) => c.status === 'menunggu');
    const tot = sum(list, (c) => c.amount), totH = sum(list, (c) => c.hours);
    const unpaid = sum(list.filter((c) => c.status !== 'dibayar'), (c) => c.amount);
    const rates = {};
    S.d.halaqah.forEach((h) => { const r = Number(h.hourly_rate ?? 18); (rates[r] ||= []).push(h); });
    const rateHtml = Object.entries(rates).sort((a, b) => a[0] - b[0]).map(([r, hs]) => {
      const cats = [...new Set(hs.map((h) => h.category))];
      const label = hs.length <= 2 && cats.includes('individu') ? hs.map((h) => h.name).join(', ')
        : cats.map((c) => ({ mengaji: 'Kelas malam (Iqra & Quran)', tahfiz: 'Tahfiz', individu: 'Individu' }[c] || c)).join(' dan ');
      return `<div class="rate-chip"><b>${rm(r)}</b><span>sejam</span><small>${esc(label)}</small></div>`;
    }).join('');
    const per = S.d.teachers.map((t) => {
      const cs = list.filter((c) => c.teacher_id === t.id);
      if (!cs.length) return '';
      const owe = cs.filter((c) => c.status !== 'dibayar');
      const wait = cs.filter((c) => c.status === 'menunggu').length;
      return `<div class="row"><button class="grow plain" data-act="claimTeacher" data-id="${t.id}"><div class="t">${esc(t.full_name)}</div>
          <div class="s">${cs.length} sesi · ${jam(sum(cs, (c) => c.hours))}${owe.length ? ` · belum dibayar ${rm(sum(owe, (c) => c.amount))}` : ''}${wait ? ` · ${wait} menunggu kelulusan` : ''}</div>${t.profile_id ? '' : '<div class="s" style="color:var(--gold, #B8860B)">Belum dipautkan kepada akaun log masuk</div>'}</button>
        <div style="text-align:right"><div class="t num">${rm(sum(cs, (c) => c.amount))}</div>${owe.length ? '<span class="badge warn">Belum</span>' : '<span class="badge ok">Selesai</span>'}</div></div>`;
    }).join('');
    return `<div class="page-head"><h1>Tuntutan guru</h1><p class="sub">Bayaran mengikut jam mengajar</p></div>
      <div class="month-nav"><button class="icon-btn" data-act="claimMonth" data-n="-1" aria-label="Bulan sebelum">‹</button>
        <strong>${esc(fmtMonth(m))}</strong>
        <button class="icon-btn" data-act="claimMonth" data-n="1" aria-label="Bulan seterusnya"${m >= monthStart() ? ' disabled' : ''}>›</button></div>
      <div class="counts claim-counts"><div><b class="num">${jam(totH)}</b><span>Jumlah jam</span></div><div><b class="num">${rm(tot)}</b><span>Jumlah tuntutan</span></div><div><b class="num" style="color:var(--red)">${rm(unpaid)}</b><span>Belum dibayar</span></div></div>
      <h2 class="sec-title">Jumlah tuntutan setiap guru</h2>
      ${claimSummary(list)}
      ${pending.length ? `<h2 class="sec-title">Menunggu kelulusan (${pending.length})</h2>
      <div class="panel">${S.d.teachers.filter((t) => pending.some((c) => c.teacher_id === t.id)).map((t) => `<div class="cls-head" style="padding:10px 0 4px;border:0"><div class="grow"><div class="t" style="font-size:15px">${esc(t.full_name)}</div></div></div>${claimRows(pending.filter((c) => c.teacher_id === t.id), 'review')}`).join('')}</div>
      <div style="margin:10px 16px 0"><button class="btn block" data-act="claimApproveAll">Lulus semua (${pending.length} tuntutan, ${rm(sum(pending, (c) => c.amount))})</button></div>` : ''}
      <h2 class="sec-title">Kadar bayaran</h2>
      <div class="rate-row">${rateHtml}</div>
      <p class="hint" style="margin:6px 16px 0">Kadar diubah di Pengurusan → Kelas. Tuntutan lama kekal dengan kadar semasa ia direkod.</p>
      <details class="fold"><summary>+ Rekod tuntutan bagi pihak guru</summary><div class="inner">${S.d.teachers.length ? claimForm() : '<p class="hint">Tambah guru dahulu di halaman Guru.</p>'}</div></details>`;
  }
  function claimSummary(list) {
    const rows = S.d.teachers.map((t) => {
      const cs = list.filter((c) => c.teacher_id === t.id);
      if (!cs.length) return null;
      const paid = sum(cs.filter((c) => c.status === 'dibayar'), (c) => c.amount);
      return { t, n: cs.length, h: sum(cs, (c) => c.hours), amt: sum(cs, (c) => c.amount), paid, owe: sum(cs, (c) => c.amount) - paid };
    }).filter(Boolean).sort((a, b) => b.amt - a.amt);
    if (!rows.length) return `<div class="panel">${empty('Belum ada tuntutan bulan ini', 'Guru mengisi tuntutan di menu Tuntutan saya selepas mengajar.')}</div>`;
    const tot = (k) => sum(rows, (r) => r[k]);
    return `<div class="panel" style="overflow-x:auto"><table class="tbl claim-tbl"><thead><tr><th>Guru</th><th class="num hide-sm">Sesi</th><th class="num">Jam</th><th class="num">Jumlah</th><th class="num">Belum dibayar</th><th class="hide-sm"></th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><button class="plain" data-act="claimTeacher" data-id="${r.t.id}"><b>${esc(r.t.full_name)}</b></button></td><td class="num hide-sm">${r.n}</td><td class="num">${Number(r.h).toLocaleString('ms-MY', { maximumFractionDigits: 2 })}</td><td class="num"><b>${rm(r.amt)}</b></td>
        <td class="num">${r.owe ? `<span style="color:var(--red)">${rm(r.owe)}</span>` : '<span class="badge ok">Selesai</span>'}</td>
        <td class="num hide-sm"><button class="btn ghost sm" data-act="claimTeacher" data-id="${r.t.id}">Butiran</button></td></tr>`).join('')}
      </tbody><tfoot><tr><td><b>Jumlah</b></td><td class="num hide-sm"><b>${tot('n')}</b></td><td class="num"><b>${Number(tot('h')).toLocaleString('ms-MY', { maximumFractionDigits: 2 })}</b></td><td class="num"><b>${rm(tot('amt'))}</b></td><td class="num"><b>${rm(tot('owe'))}</b></td><td class="hide-sm"></td></tr></tfoot></table></div>`;
  }
  function myAttToday() { const t = myTeacher(); return t ? (S.d.tattToday || []).find((a) => a.teacher_id === t.id && a.work_date === klDay()) || null : null; }
  const claimedToday = () => { const t = myTeacher(); return !!t && S.d.claims.some((c) => c.teacher_id === t.id && c.work_date === today() && c.status !== 'ditolak'); };
  function myClaimForm() {
    const d = S.myClaimDraft || {};
    pickClass();
    const hid = d.halaqah_id || S.attHalaqah || '';
    const h = claimHal(hid);
    const hours = d.hours ?? (h ? Number(h.session_hours ?? 1) : '');
    const att = myAttToday();
    return `      <form class="panel pad" data-form="myClaim">${att?.clock_in ? `<p class="hint" style="margin:0 0 10px">Kehadiran anda hari ini: masuk ${klClock(att.clock_in)}${att.clock_out ? `, keluar ${klClock(att.clock_out)} (${hm(minsOf(att))})` : ''}.</p>` : ''}
        <div class="two"><label class="f" style="margin-top:0"><span>Tarikh mengajar</span><input name="work_date" type="date" required max="${today()}" min="${addDays(-62)}" value="${esc(d.work_date || today())}"></label>
        <label class="f" style="margin-top:0"><span>Jumlah jam</span><input name="hours" id="myHours" type="number" inputmode="decimal" min="0.25" max="12" step="0.25" required value="${esc(hours)}"></label></div>
        <label class="f"><span>Kelas</span><select name="halaqah_id" id="myHal" required><option value="">Pilih kelas</option>${Object.keys(CAT).map((cat) => {
          const hs = S.d.halaqah.filter((x) => (x.category || 'tahfiz') === cat);
          return hs.length ? `<optgroup label="${esc(CAT_SHORT[cat])}">${hs.map((x) => `<option value="${x.id}"${hid === x.id ? ' selected' : ''}>${esc(x.name)} (${rm(x.hourly_rate ?? 18)}/jam)</option>`).join('')}</optgroup>` : '';
        }).join('')}</select></label>
        <label class="f"><span>Catatan (pilihan)</span><input name="note" maxlength="120" placeholder="Cth: ganti Ustaz Mad"></label>
        <div class="claim-total">Anggaran tuntutan <b id="myTotal">${rm(claimCalc({ hours, rate: h?.hourly_rate ?? 0 }))}</b></div>
        <button class="btn block" type="submit">Hantar tuntutan</button>
        <p class="hint" style="margin-top:8px">Isi selepas setiap sesi mengajar. Kadar mengikut kelas. Tuntutan disimpan terus dan dibayar oleh pihak pusat pada hujung bulan.</p>
      </form>`;
  }
  // Slot kehadiran guru (sahkan hadir / pulang) + peringatan tuntutan
  /* Lokasi: guru sahkan hadir dengan satu butang, lokasi telefon disemak oleh pelayan */
  const centreSet = () => S.d.tetapan?.centre_lat != null && S.d.tetapan?.centre_lng != null;
  const fmtDist = (m) => (m == null ? '-' : Number(m) >= 1000 ? `${(Number(m) / 1000).toFixed(1)} km` : `${Math.round(Number(m))} m`);
  function getPos() {
    return new Promise((ok, bad) => {
      if (!navigator.geolocation) { bad(new Error('Telefon atau pelayar ini tidak menyokong lokasi.')); return; }
      navigator.geolocation.getCurrentPosition(
        (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
        (e) => bad(new Error(e.code === 1 ? 'Akses lokasi ditolak. Benarkan Lokasi untuk alfirdauscentre.com dalam tetapan pelayar, kemudian cuba lagi.'
          : e.code === 3 ? 'Lokasi mengambil masa terlalu lama. Pastikan GPS / Lokasi telefon dihidupkan, kemudian cuba lagi.'
          : 'Lokasi tidak dapat dikesan. Hidupkan GPS / Lokasi telefon, kemudian cuba lagi.')),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
    });
  }
  function centreCard() {
    const c = S.d.tetapan || {}; const r = Number(c.centre_radius || 150);
    return `<div class="pay-card centre-card"><div class="grow"><b>${icon('pin')}Lokasi pusat untuk kehadiran guru</b>
      <small>${centreSet() ? `Ditetapkan. Guru hanya boleh tekan "Saya hadir" dalam lingkungan ${fmtDist(r)} dari pusat.` : '<span style="color:var(--red)">Belum ditetapkan.</span> Guru boleh sahkan hadir dari mana-mana. Tetapkan sambil anda berada di pusat.'}</small>
      <div class="pay-ch" role="group" aria-label="Jarak dibenarkan">${[100, 150, 300].map((m) => `<button class="chip" data-act="centreRadius" data-m="${m}" aria-pressed="${r === m}">${m} m</button>`).join('')}</div></div>
      <button class="btn ${centreSet() ? 'ghost ' : ''}sm" data-act="centreSet">${centreSet() ? 'Tetapkan semula' : 'Tetapkan di sini'}</button></div>`;
  }
  const methodTxt = (m, d) => (m === 'lokasi' ? ` · lokasi ${fmtDist(d)}` : m === 'tanpa_lokasi' ? ' · tanpa lokasi' : '');

  // Laporan kehadiran guru sendiri: berapa hari hadir dalam sebulan
  function myAttReport() {
    const t = myTeacher();
    if (!t) return `<div class="page-head"><h1>Kehadiran saya</h1></div>${empty('Akaun belum dipautkan', 'Minta pentadbir luluskan akaun anda sebagai guru, kemudian muat semula.')}`;
    const m = S.myAttMonth || klDay().slice(0, 7) + '-01';
    const cur = m === klDay().slice(0, 7) + '-01';
    const list = (S.d.myatt || []).filter((a) => a.teacher_id === t.id && a.work_date.startsWith(m.slice(0, 7))).sort((x, y) => (x.work_date < y.work_date ? 1 : -1));
    const mins = sum(list, minsOf);
    const done = list.filter((a) => a.clock_out).length;
    const claimDays = new Set((S.d.claims || []).filter((c) => c.teacher_id === t.id).map((c) => c.work_date));
    const how = (a) => (a.in_method === 'lokasi' ? 'Butang hadir' : a.in_method === 'tanpa_lokasi' ? 'Butang hadir' : a.in_distance != null ? 'Imbas muka' : 'Direkod pentadbir');
    const rows = list.map((a) => `<div class="row"><div class="grow"><div class="t">${esc(fmtDate(a.work_date, { weekday: 'long', day: 'numeric', month: 'short' }))}</div>
        <div class="s">Masuk ${klClock(a.clock_in)}${a.clock_out ? ` · Pulang ${klClock(a.clock_out)} · ${hm(minsOf(a))}` : a.work_date === klDay() ? ' · sedang mengajar' : ' · tiada rekod pulang'} · ${how(a)}</div></div>
        ${claimDays.has(a.work_date) ? '<span class="badge ok">Tuntutan diisi</span>' : '<span class="badge warn">Tiada tuntutan</span>'}</div>`).join('');
    return `<div class="page-head"><h1>Kehadiran saya</h1><p class="sub">${esc(honor(t.full_name, t.gender))}</p></div>
      <div class="month-nav"><button class="icon-btn" data-act="myAttMon" data-n="-1" aria-label="Bulan sebelum">‹</button>
        <strong>${esc(fmtMonth(m))}</strong>
        <button class="icon-btn" data-act="myAttMon" data-n="1" aria-label="Bulan seterusnya"${cur ? ' disabled' : ''}>›</button></div>
      <div class="counts c3"><div><b class="num">${list.length}</b><span>Hari hadir</span></div><div><b class="num">${hm(mins)}</b><span>Jumlah masa</span></div><div><b class="num">${list.length ? hm(Math.round(mins / Math.max(done, 1))) : '-'}</b><span>Purata sehari</span></div></div>
      <div class="panel">${rows || empty(cur ? 'Belum hadir bulan ini' : 'Tiada kehadiran', cur ? 'Tekan "Saya hadir" di Ringkasan bila tiba di pusat.' : 'Tiada rekod kehadiran pada bulan ini.')}</div>
      ${list.some((a) => !a.clock_out && a.work_date !== klDay()) ? '<p class="hint" style="margin:10px 16px 0">Hari tanpa rekod pulang tidak dikira dalam jumlah masa. Minta pentadbir betulkan jika anda terlupa tekan Pulang.</p>' : ''}`;
  }

  function myAttCard() {
    const t = myTeacher();
    if (!t) return isAdmin() ? '' : `<div class="myatt"><div class="grow"><b>Akaun belum dipautkan kepada rekod guru</b>
      <small>Minta pentadbir tekan Luluskan di Pengguna & peranan, kemudian tekan butang muat semula.</small></div><button class="btn ghost sm" data-act="reload">Muat semula</button></div>`;
    const askG = !genderOf(t.gender, t.full_name) ? `<div class="myatt-face ok" style="color:inherit;border-style:dashed">${icon('user')}<span>Panggilan anda?</span>
      <span class="row-btns" style="margin-left:auto"><button class="btn sm" data-act="setGender" data-g="L">Ustaz</button><button class="btn sm" data-act="setGender" data-g="P">Ustazah</button></span></div>` : '';
    const a = myAttToday();
    const remind = a && !claimedToday();
    const face = (S.d.tfaces || []).some((f) => f.teacher_id === t.id);
    const btn = !a ? `<button class="btn" data-act="selfClock" data-a="masuk">${icon('pin')}Saya hadir</button>`
        : !a.clock_out ? `<button class="btn gold" data-act="selfClock" data-a="keluar">${icon('pin')}Pulang</button>` : '<span class="badge ok">Selesai</span>';
    const faceAlt = face && (!a || !a.clock_out) ? `<button class="link" data-act="selfScan" data-m="${a ? 'keluar' : 'masuk'}">atau imbas muka</button>` : '';
    return `<div class="myatt${a ? (a.clock_out ? ' done' : ' in') : ''}">
        <div class="grow"><b>Kehadiran saya hari ini</b>
          <small>${a ? `Masuk ${klClock(a.clock_in)}${a.clock_out ? ` · Pulang ${klClock(a.clock_out)} · ${hm(minsOf(a))}` : ' · sedang mengajar'}` : 'Tekan "Saya hadir" bila tiba di pusat. Lokasi telefon akan disemak.'}</small></div>
        <div class="myatt-btns">${btn}${faceAlt}</div>
      </div>
      ${askG}${face ? `<div class="myatt-face ok">${icon('check')}<span>Imbas muka (pilihan) sudah didaftar.</span><button class="link" data-act="selfEnroll">Daftar semula</button></div>`
        : `<div class="myatt-face ok" style="color:inherit">${icon('user')}<span>Imbas muka ialah pilihan. Butang "Saya hadir" sudah mencukupi.</span><button class="link" data-act="selfEnroll">Daftar muka</button></div>`}
      <button class="link myatt-rep" data-act="tab" data-tab="kehadiransaya">Laporan kehadiran saya bulan ini (${(S.d.myatt || []).filter((x) => x.teacher_id === t.id && x.work_date.startsWith(klDay().slice(0, 7))).length} hari) ›</button>
      ${remind ? `<button class="remind-card" data-act="claimNow"><b>🔔 Jangan lupa isi tuntutan hari ini</b><small>${a.clock_out ? 'Anda sudah pulang tetapi tuntutan hari ini belum diisi.' : 'Isi tuntutan sebelum pulang. Tekan di sini.'}</small></button>` : ''}`;
  }
  function claimNowSheet() {
    openSheet('Isi tuntutan hari ini', `<p class="s" style="margin:0 0 10px">Sebelum pulang, isi tuntutan untuk sesi yang anda ajar hari ini. Tekan sekali lagi untuk kelas lain.</p>${myClaimForm()}`, { type: 'claimNow' });
  }
  let remindTimer = null;
  function scheduleClaimReminder() {
    clearTimeout(remindTimer);
    const a = myAttToday();
    if (!a || a.clock_out || claimedToday()) return;
    // Peringatan bila kelas semasa hampir tamat (jika aplikasi masih dibuka)
    const h = currentClass(); const sl = h && slotOf(h);
    const mins = sl ? sl.end - 10 - nowMin() : null;
    if (mins == null || mins < 0) return;
    remindTimer = setTimeout(() => notifyClaim(), Math.min(mins, 600) * 60000);
  }
  async function notifyClaim() {
    if (claimedToday()) return;
    toast('🔔 Kelas hampir tamat. Jangan lupa isi tuntutan sebelum pulang.');
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const reg = await navigator.serviceWorker?.getRegistration?.();
        const opt = { body: 'Kelas hampir tamat. Isi tuntutan hari ini sebelum pulang.', icon: 'icons/icon-192.png', tag: 'tuntutan' };
        if (reg) reg.showNotification('Al Firdaus: isi tuntutan', opt); else new Notification('Al Firdaus: isi tuntutan', opt);
      }
    } catch { /* abaikan */ }
  }

  function myClaimView() {
    const t = myTeacher();
    const m = S.claimMonth || (S.claimMonth = monthStart());
    const head = `<div class="page-head"><h1>Tuntutan saya</h1><p class="sub">Bayaran mengikut jam mengajar</p></div>`;
    if (!t) return head + empty('Akaun belum dipautkan', 'Minta pentadbir memautkan akaun anda kepada rekod guru di halaman Guru. Selepas itu tekan Muat semula.', '<button class="btn" data-act="reload">Muat semula</button>');
    const mine = S.d.claims.filter((c) => c.teacher_id === t.id);
    const ok = mine.filter(countable);
    return head + `${myAttCard()}
      <div class="month-nav"><button class="icon-btn" data-act="claimMonth" data-n="-1" aria-label="Bulan sebelum">‹</button>
        <strong>${esc(fmtMonth(m))}</strong>
        <button class="icon-btn" data-act="claimMonth" data-n="1" aria-label="Bulan seterusnya"${m >= monthStart() ? ' disabled' : ''}>›</button></div>
      <div class="counts claim-counts"><div><b class="num">${jam(sum(ok, (c) => c.hours))}</b><span>Jumlah jam</span></div>
        <div><b class="num">${rm(sum(ok, (c) => c.amount))}</b><span>Jumlah tuntutan</span></div>
        <div><b class="num">${rm(sum(ok.filter((c) => c.status === 'dibayar'), (c) => c.amount))}</b><span>Sudah dibayar</span></div></div>
      <h2 class="sec-title">Isi borang tuntutan</h2>
      ${myClaimForm()}
      <h2 class="sec-title">Tuntutan ${esc(fmtMonth(m))} (${mine.length})</h2>
      <div class="panel">${claimRows(mine, 'mine') || empty('Belum ada tuntutan', 'Isi borang di atas selepas setiap sesi mengajar.')}</div>`;
  }

  function claimTeacherSheet(id) {
    const t = byId(S.d.teachers, id);
    if (!t) return;
    const cs = S.d.claims.filter((c) => c.teacher_id === id && countable(c));
    const owe = cs.filter((c) => c.status === 'belum');
    openSheet(t.full_name, `<p class="s" style="margin:0 0 8px">${esc(fmtMonth(S.claimMonth))} · ${cs.length} sesi · ${jam(sum(cs, (c) => c.hours))}</p>
      <div class="claim-total big">Jumlah <b>${rm(sum(cs, (c) => c.amount))}</b>${owe.length && owe.length < cs.length ? `<small>Diluluskan, belum dibayar ${rm(sum(owe, (c) => c.amount))}</small>` : ''}${cs.some((c) => c.status === 'menunggu') ? '<small>Tuntutan "Menunggu kelulusan" perlu diluluskan dahulu sebelum boleh dibayar.</small>' : ''}</div>
      <div class="panel" style="margin:12px 0">${claimRows(cs, true) || '<p class="hint" style="padding:12px 0">Tiada tuntutan.</p>'}</div>
      <div class="actions">${owe.length ? `<button class="btn" data-act="claimPay" data-id="${id}">Tanda dibayar (${rm(sum(owe, (c) => c.amount))})</button>` : ''}
        ${cs.length ? `<a class="btn wa" target="_blank" rel="noopener" href="${claimSlipLink(t, cs)}">${WA_ICON}Hantar slip WhatsApp</a>` : ''}</div>`, { type: 'claimTeacher', id });
  }
  function claimSlipLink(t, cs) {
    const by = {};
    cs.slice().sort((a, b) => a.work_date.localeCompare(b.work_date)).forEach((c) => { (by[c.class_name + '|' + c.rate] ||= []).push(c); });
    const lines = Object.values(by).map((g) => `• ${g[0].class_name}: ${g.length} sesi, ${jam(sum(g, (c) => c.hours))} × ${rm(g[0].rate)} = ${rm(sum(g, (c) => c.amount))}`);
    const txt = `Assalamualaikum ${t.full_name}.\n\nSlip tuntutan mengajar ${fmtMonth(S.claimMonth)}, Al Firdaus Learning Centre:\n${lines.join('\n')}\n\nJumlah: ${jam(sum(cs, (c) => c.hours))}, ${rm(sum(cs, (c) => c.amount))}\nStatus: ${cs.every((c) => c.status === 'dibayar') ? 'Telah dibayar' : 'Dalam proses'}\n\nJazakallahu khairan.`;
    const ph = String(t.phone || '').replace(/\D/g, '').replace(/^0/, '60');
    return `https://wa.me/${ph}?text=${encodeURIComponent(txt)}`;
  }

  /* ---------- Halaman iklan awam (/program/) ---------- */
  const SITE_URL = 'https://alfirdauscentre.com/program/';
  const SITE_COLORS = { hijau: 'Hijau', emas: 'Emas', biru: 'Biru' };
  const SITE_ICONS = { buku: 'Buku', bintang: 'Bintang', orang: 'Orang', keluarga: 'Keluarga', jam: 'Jam' };
  const siteBlank = () => ({ color: 'hijau', icon: 'buku', badge: '', title: '', who: '', price: '', price_unit: 'sebulan', price_note: '', schedule: [], features: [], gift_title: 'Percuma untuk pendaftaran awal', gift: '', button: 'Daftar kelas ini', wa: '', hidden: false });
  const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
  function collectSite(f) {
    const g = (n) => (f.elements[n]?.value ?? '').trim();
    const d = { tag: g('tag'), headline: g('headline'), lead: g('lead'), phone: g('phone'), location: g('location'), maps_url: g('maps_url'),
      quick: [0, 1, 2].map((i) => ({ v: g(`qv${i}`), l: g(`ql${i}`) })), programs: [], faq: [] };
    const n = Number(f.dataset.np || 0);
    for (let i = 0; i < n; i++) {
      d.programs.push({ color: g(`p${i}_color`), icon: g(`p${i}_icon`), badge: g(`p${i}_badge`), title: g(`p${i}_title`), who: g(`p${i}_who`),
        image: g(`p${i}_image`), price: g(`p${i}_price`), price_unit: g(`p${i}_price_unit`), price_note: g(`p${i}_price_note`), schedule: lines(f.elements[`p${i}_schedule`]?.value),
        features: lines(f.elements[`p${i}_features`]?.value), gift_title: g(`p${i}_gift_title`), gift: g(`p${i}_gift`), button: g(`p${i}_button`),
        wa: (f.elements[`p${i}_wa`]?.value || '').replace(/\r/g, ''), hidden: !!f.elements[`p${i}_hidden`]?.checked });
    }
    const nf = Number(f.dataset.nf || 0);
    for (let i = 0; i < nf; i++) d.faq.push({ q: g(`f${i}_q`), a: g(`f${i}_a`) });
    d.gallery_title = g('gallery_title');
    const ng = Number(f.dataset.ng || 0);
    d.gallery = [];
    for (let i = 0; i < ng; i++) d.gallery.push({ type: g(`g${i}_type`), url: g(`g${i}_url`), caption: g(`g${i}_caption`) });
    return d;
  }
  function siteView() {
    const d = S.siteDraft || S.d.site || { quick: [], programs: [], faq: [] };
    const inp = (name, label, val, extra = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(val ?? '')}" ${extra}></label>`;
    const ta = (name, label, val, rows = 3, hint = '') => `<label class="f"><span>${label}</span><textarea name="${name}" rows="${rows}">${esc(val ?? '')}</textarea>${hint ? `<small class="hint">${hint}</small>` : ''}</label>`;
    const sel = (name, label, opts, val) => `<label class="f"><span>${label}</span><select name="${name}">${Object.entries(opts).map(([k, v]) => `<option value="${k}"${val === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;
    const progs = d.programs || [];
    const faq = d.faq || [];
    const gal = d.gallery || [];
    const galHtml = gal.map((m, i) => `<div class="gal-item">
        <div class="gal-media">${m.type === 'youtube' ? (ytId(m.url) ? `<img src="https://i.ytimg.com/vi/${ytId(m.url)}/hqdefault.jpg" alt=""><span class="gal-play">▶</span>` : '<div class="site-img-empty">Link YouTube tidak sah</div>')
          : m.type === 'video' ? `<video src="${esc(m.url)}" muted playsinline preload="metadata"></video><span class="gal-play">▶</span>` : `<img src="${esc(m.url)}" alt="" loading="lazy">`}</div>
        <input type="hidden" name="g${i}_type" value="${esc(m.type)}"><input type="hidden" name="g${i}_url" value="${esc(m.url)}">
        <input name="g${i}_caption" value="${esc(m.caption || '')}" placeholder="Kapsyen (pilihan)" maxlength="80" aria-label="Kapsyen">
        <div class="gal-btns"><button type="button" class="icon-btn" data-act="galMove" data-i="${i}" data-n="-1" aria-label="Ke kiri"${i === 0 ? ' disabled' : ''}>‹</button>
          <button type="button" class="icon-btn" data-act="galMove" data-i="${i}" data-n="1" aria-label="Ke kanan"${i === gal.length - 1 ? ' disabled' : ''}>›</button>
          <button type="button" class="icon-btn danger" data-act="galDel" data-i="${i}" aria-label="Padam">${icon('close')}</button></div></div>`).join('');
    const progHtml = progs.map((p, i) => `<details class="fold site-p"${S.siteOpen === i ? ' open' : ''}><summary>${esc(p.title || 'Program baharu')}${p.hidden ? ' <span class="badge warn">Disembunyikan</span>' : ''}</summary><div class="inner">
        <div class="site-img">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : '<div class="site-img-empty">Tiada gambar</div>'}
          <input type="hidden" name="p${i}_image" value="${esc(p.image || '')}">
          <div class="site-img-btns"><label class="btn ghost sm">${p.image ? 'Tukar gambar' : '+ Tambah gambar'}<input type="file" accept="image/*" class="site-img-file" data-i="${i}" hidden></label>
          ${p.image ? `<button type="button" class="btn danger sm" data-act="siteImgDel" data-i="${i}">Buang</button>` : ''}</div>
          <small class="hint">Gambar dikecilkan secara automatik. Paling sesuai gambar melintang (landskap).</small></div>
        ${inp(`p${i}_title`, 'Nama program', p.title, 'required maxlength="80"')}
        ${inp(`p${i}_who`, 'Untuk siapa / kekerapan', p.who, 'placeholder="Cth: Kanak-kanak 4 hingga 15 tahun · 3 kali seminggu"')}
        <div class="two">${inp(`p${i}_price`, 'Harga', p.price, 'placeholder="Cth: RM50"')}${inp(`p${i}_price_unit`, 'Unit harga', p.price_unit, 'placeholder="Cth: sebulan"')}</div>
        ${inp(`p${i}_price_note`, 'Nota harga', p.price_note, 'placeholder="Cth: Yuran pendaftaran RM20 (sekali sahaja)"')}
        ${ta(`p${i}_schedule`, 'Jadual', (p.schedule || []).join('\n'), 5, 'Satu baris satu jadual, format <b>Nama | Waktu</b>. Mulakan dengan * untuk baris berwarna (tajuk). Biarkan kosong jika tiada jadual.')}
        ${ta(`p${i}_features`, 'Kelebihan (satu baris satu perkara)', (p.features || []).join('\n'), 4)}
        <div class="two">${inp(`p${i}_gift_title`, 'Tajuk hadiah', p.gift_title)}${inp(`p${i}_gift`, 'Hadiah (kosongkan jika tiada)', p.gift)}</div>
        <div class="two">${inp(`p${i}_badge`, 'Lencana (pilihan)', p.badge, 'placeholder="Cth: Paling popular"')}${inp(`p${i}_button`, 'Teks butang', p.button)}</div>
        <div class="two">${sel(`p${i}_color`, 'Warna kad', SITE_COLORS, p.color)}${sel(`p${i}_icon`, 'Ikon', SITE_ICONS, p.icon)}</div>
        ${ta(`p${i}_wa`, 'Mesej WhatsApp yang disediakan', p.wa, 5, 'Mesej ini muncul automatik bila orang menekan butang program ini.')}
        <label class="check"><input type="checkbox" name="p${i}_hidden"${p.hidden ? ' checked' : ''}><span>Sembunyikan program ini daripada halaman</span></label>
        <div class="actions"><button type="button" class="btn ghost sm" data-act="siteMove" data-i="${i}" data-n="-1"${i === 0 ? ' disabled' : ''}>↑ Naik</button>
          <button type="button" class="btn ghost sm" data-act="siteMove" data-i="${i}" data-n="1"${i === progs.length - 1 ? ' disabled' : ''}>↓ Turun</button>
          <button type="button" class="btn danger sm" data-act="siteDelP" data-i="${i}">Padam program</button></div>
      </div></details>`).join('');
    const faqHtml = faq.map((f, i) => `<div class="site-faq">${inp(`f${i}_q`, `Soalan ${i + 1}`, f.q)}${ta(`f${i}_a`, 'Jawapan', f.a, 2)}
      <button type="button" class="btn danger sm" data-act="siteDelF" data-i="${i}">Padam soalan</button></div>`).join('');
    return `<div class="page-head"><h1>Halaman iklan</h1><p class="sub">${S.siteAt ? `Dikemas kini ${esc(fmtDate(localDay(S.siteAt)))}` : 'Kandungan halaman awam'}</p></div>
      <div class="site-link panel pad"><div class="grow"><div class="s">Link untuk dikongsi</div><b>${SITE_URL.replace('https://', '')}</b></div>
        <div class="actions" style="margin:0"><button class="btn ghost sm" data-act="siteCopy">Salin link</button><a class="btn sm" href="program/" target="_blank" rel="noopener">Lihat halaman</a></div></div>
      ${S.siteDraft ? '<div class="warn-hint" style="margin:12px 16px 0">Ada perubahan yang belum disimpan.</div>' : ''}
      <form data-form="site" id="siteForm" data-np="${progs.length}" data-nf="${faq.length}" data-ng="${gal.length}">
        <h2 class="sec-title">Bahagian atas</h2>
        <div class="panel pad">
          ${inp('tag', 'Label kecil', d.tag)}
          ${inp('headline', 'Tajuk utama', d.headline, 'required')}<small class="hint">Letak perkataan di antara * * untuk warna emas. Cth: Bimbing anak *membaca Al-Quran* dengan yakin</small>
          ${ta('lead', 'Penerangan ringkas', d.lead, 3)}
          <div class="site-quick">${[0, 1, 2].map((i) => `<div class="two">${inp(`qv${i}`, `Angka ${i + 1}`, d.quick?.[i]?.v, 'placeholder="Cth: RM50"')}${inp(`ql${i}`, 'Keterangan', d.quick?.[i]?.l)}</div>`).join('')}</div>
        </div>
        <h2 class="sec-title">Hubungi</h2>
        <div class="panel pad">
          <div class="two">${inp('phone', 'No. telefon / WhatsApp', d.phone, 'required inputmode="tel"')}${inp('location', 'Lokasi', d.location)}</div>
          ${inp('maps_url', 'Link Google Maps (pilihan)', d.maps_url, 'type="url" placeholder="https://maps.app.goo.gl/..."')}
        </div>
        <h2 class="sec-title">Program (${progs.length})</h2>
        <div class="site-progs">${progHtml}</div>
        <div style="margin:10px 16px 0"><button type="button" class="btn ghost block" data-act="siteAddP">+ Tambah program</button></div>
        <h2 class="sec-title">Galeri gambar &amp; video (${gal.length})</h2>
        <div class="panel pad">
          ${inp('gallery_title', 'Tajuk galeri', d.gallery_title ?? 'Suasana pembelajaran di Al Firdaus')}
          <div class="gal-grid">${galHtml || '<p class="hint">Belum ada gambar atau video. Galeri disembunyikan sehingga ada sekurang-kurangnya satu.</p>'}</div>
          <div class="gal-add">
            <label class="btn ghost sm">+ Gambar<input type="file" accept="image/*" multiple class="gal-file" data-kind="image" hidden></label>
            <label class="btn ghost sm">+ Video pendek (maks 25MB)<input type="file" accept="video/mp4,video/webm,video/quicktime" class="gal-file" data-kind="video" hidden></label>
            <button type="button" class="btn ghost sm" data-act="galYt">+ Link YouTube</button>
          </div>
          <small class="hint">Disyorkan: muat naik video ke YouTube (boleh "Tidak disenaraikan"), kemudian tampal linknya di sini. Video tidak menggunakan kuota simpanan pusat.</small>
        </div>
        <h2 class="sec-title">Soalan lazim (${faq.length})</h2>
        <div class="panel pad">${faqHtml || '<p class="hint">Tiada soalan.</p>'}<button type="button" class="btn ghost block" data-act="siteAddF" style="margin-top:10px">+ Tambah soalan</button></div>
        <div class="site-save"><button class="btn block" type="submit">Simpan dan terbitkan</button>
          ${S.siteDraft ? '<button type="button" class="btn ghost block" data-act="siteReset" style="margin-top:8px">Batal perubahan</button>' : ''}</div>
      </form>`;
  }
  // Kecilkan gambar dalam pelayar (maks 1200px, JPEG) sebelum dimuat naik
  function shrinkImage(file, max = 1200) {
    return new Promise((ok, bad) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? ok(b) : bad(new Error('Gambar tidak dapat diproses.'))), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('Fail ini bukan gambar yang sah.')); };
      img.src = url;
    });
  }
  const ytId = (u) => { const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; };
  async function galUpload(input) {
    const files = [...(input.files || [])]; if (!files.length) return;
    const kind = input.dataset.kind;
    const added = [];
    try {
      for (const [n, file] of files.slice(0, 12).entries()) {
        toast(kind === 'video' ? 'Memuat naik video… (mungkin ambil masa)' : `Memuat naik gambar ${n + 1}/${Math.min(files.length, 12)}…`);
        let blob = file, ext = 'jpg', type = 'image/jpeg';
        if (kind === 'video') {
          if (file.size > 25 * 1024 * 1024) throw new Error('Video melebihi 25MB. Pendekkan video atau guna link YouTube.');
          type = file.type || 'video/mp4'; ext = type.includes('webm') ? 'webm' : type.includes('quicktime') ? 'mov' : 'mp4';
        } else blob = await shrinkImage(file, 1400);
        const path = `galeri/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await sb.storage.from('iklan').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
        if (error) throw error;
        added.push({ type: kind, url: sb.storage.from('iklan').getPublicUrl(path).data.publicUrl, caption: '' });
      }
    } catch (e) { fail(e); }
    if (added.length) { siteEdit((d) => { (d.gallery ||= []).push(...added); }); toast(`${added.length} ${kind === 'video' ? 'video' : 'gambar'} ditambah. Tekan "Simpan dan terbitkan".`); }
  }
  async function siteImgUpload(input) {
    const file = input.files?.[0]; if (!file) return;
    const i = Number(input.dataset.i);
    toast('Memuat naik gambar…');
    try {
      const blob = await shrinkImage(file);
      const path = `program/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await sb.storage.from('iklan').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (error) throw error;
      const url = sb.storage.from('iklan').getPublicUrl(path).data.publicUrl;
      siteEdit((d) => { d.programs[i].image = url; S.siteOpen = i; });
      toast('Gambar dimuat naik. Tekan "Simpan dan terbitkan" untuk paparkan.');
    } catch (e) { fail(e); }
  }
  function siteEdit(fn) {
    const f = $('#siteForm');
    const d = f ? collectSite(f) : structuredClone(S.d.site || { quick: [], programs: [], faq: [] });
    fn(d); S.siteDraft = d; render();
  }

  /* ---------- Status pendaftaran ibu bapa ikut pelajar (kesan keciciran) ---------- */
  function regCounts() {
    const act = S.d.students.filter((x) => x.status === 'aktif');
    const linked = new Set((S.d.guardians || []).map((g) => g.student_id));
    return { act, linked, done: act.filter((x) => linked.has(x.id)).length };
  }
  function parTabs() {
    const { act, done } = regCounts();
    const tab = S.parTab === 'pelajar' ? 'pelajar' : 'akaun';
    return `<div class="seg fee-tabs" role="tablist" aria-label="Paparan ibu bapa">
      <button type="button" data-act="parTab" data-t="akaun" aria-pressed="${tab === 'akaun'}"><b>Akaun ibu bapa</b><small>${S.d.profiles.filter((p) => p.role === 'penjaga').length} akaun</small></button>
      <button type="button" data-act="parTab" data-t="pelajar" aria-pressed="${tab === 'pelajar'}"><b>Semakan pelajar</b><small>${done}/${act.length} sudah daftar</small></button></div>`;
  }
  function regStatusView() {
    const { act, linked, done } = regCounts();
    const pct = act.length ? Math.round((100 * done) / act.length) : 0;
    const st = S.regTab === 'sudah' ? 'sudah' : 'belum';
    const prog = S.regProg || '';
    const t = (S.regSearch || '').trim().toLowerCase();
    const label = { ...CAT_SHORT, lain: 'Tiada kelas' };
    const clsOf = (x) => byId(S.d.halaqah, x.halaqah_id) || classesOf(x)[0] || null;
    const cats = [...new Set(act.map((x) => clsOf(x)?.category || 'lain'))];
    const base = act.filter((x) => (!prog || (clsOf(x)?.category || 'lain') === prog) && (!t || x.full_name.toLowerCase().includes(t)));
    const yes = base.filter((x) => linked.has(x.id)), no = base.filter((x) => !linked.has(x.id));
    const list = (st === 'sudah' ? yes : no).sort((a, b) => a.full_name.localeCompare(b.full_name));
    const parentsOf = (sid) => (S.d.guardians || []).filter((g) => g.student_id === sid).map((g) => { const p = byId(S.d.profiles, g.guardian_id); return `${p?.full_name || p?.email || 'Ibu bapa'} (${g.relationship || 'Penjaga'})`; });
    const invite = (x) => { const ph = waNum(x.parent_phone); if (!ph) return ''; const msg = `Assalamualaikum${x.parent_name ? ' ' + x.parent_name : ''}. Al Firdaus Learning Centre kini ada Portal Ibu Bapa untuk melihat kehadiran, bacaan dan yuran ${x.full_name}.\n\nSila daftar di ${PORTAL_IBUBAPA} dan tulis nama penuh anak: ${x.full_name}\n\nTerima kasih.`;
      return `<a class="btn wa sm icon-only" target="_blank" rel="noopener" href="https://wa.me/${ph}?text=${encodeURIComponent(msg)}" title="Jemput daftar melalui WhatsApp" aria-label="Jemput penjaga ${esc(x.full_name)} daftar">${WA_ICON}</a>`; };
    const row = (x) => `<div class="row"><div class="grow"><button class="t plain kid-name" data-act="student" data-id="${x.id}">${esc(x.full_name)}</button>
      <div class="s">${st === 'sudah' ? esc(parentsOf(x.id).join(', ')) : (x.parent_phone ? `Tel. penjaga ${esc(x.parent_phone)}` : '<span style="color:var(--gold)">Tiada no. telefon penjaga</span>')}</div></div>
      ${st === 'sudah' ? '<span class="badge ok">Berdaftar</span>' : invite(x)}</div>`;
    let body;
    if (!list.length) body = empty(st === 'sudah' ? 'Belum ada yang berdaftar' : 'Semua sudah berdaftar', st === 'sudah' ? 'Pelajar yang ibu bapanya sudah daftar dan dipautkan akan disenaraikan di sini.' : 'Tiada pelajar tertinggal untuk tapisan ini.');
    else if (t) body = `<div class="panel">${list.map(row).join('')}</div>`;
    else {
      const groups = new Map();
      list.forEach((x) => { const k = clsOf(x)?.name || 'Tiada kelas'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
      body = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ms', { numeric: true })).map(([k, l]) => {
        const all = act.filter((x) => (clsOf(x)?.name || 'Tiada kelas') === k); const d = all.filter((x) => linked.has(x.id)).length;
        return `<div class="fee-grp"><span>${esc(k)}</span><small>${l.length} pelajar · kelas ini ${d}/${all.length} berdaftar</small></div><div class="panel">${l.map(row).join('')}</div>`;
      }).join('');
    }
    return `<div class="page-head"><h1>Ibu bapa</h1><p class="sub">Semakan pendaftaran ikut pelajar</p></div>${parTabs()}
      <div class="panel pad reg-prog" style="margin:12px 16px 0"><div class="rp-top"><b>${done} daripada ${act.length} pelajar</b><span>${pct}%</span></div>
        <div class="dt-bar"><i style="width:${pct}%"></i></div><p class="hint" style="margin:6px 0 0">Pelajar dikira berdaftar bila sekurang-kurangnya seorang ibu bapa atau penjaga sudah daftar dan dipautkan.</p></div>
      <div class="seg fee-tabs" role="tablist" aria-label="Status pendaftaran">
        <button type="button" data-act="regTab" data-t="belum" aria-pressed="${st === 'belum'}"><b>Belum daftar</b><small>${no.length} pelajar</small></button>
        <button type="button" data-act="regTab" data-t="sudah" aria-pressed="${st === 'sudah'}"><b>Sudah daftar</b><small>${yes.length} pelajar</small></button></div>
      ${cats.length > 1 ? `<div class="chips" role="group" aria-label="Tapis program"><button class="chip" data-act="regProg" data-c="" aria-pressed="${!prog}">Semua</button>${cats.map((c) => `<button class="chip" data-act="regProg" data-c="${c}" aria-pressed="${prog === c}">${esc(label[c] || c)}</button>`).join('')}</div>` : ''}
      <div class="search" style="margin-top:10px"><input type="search" id="regSearch" placeholder="Cari nama pelajar" value="${esc(S.regSearch || '')}" autocomplete="off" aria-label="Cari pelajar"></div>
      <div class="fee-tools"><span class="hint">${st === 'belum' ? 'Tekan butang WhatsApp untuk menjemput penjaga mendaftar.' : 'Tekan nama untuk membuka rekod pelajar.'}</span><button class="btn ghost sm" data-act="regCsv">Muat turun senarai (Excel)</button></div>
      ${body}`;
  }

  function parentRows(list, total) {
    if (!total) return '<p class="hint" style="padding:12px 0">Belum ada ibu bapa mendaftar.</p>';
    if (!list.length) return '<p class="hint" style="padding:12px 0">Tiada padanan.</p>';
    return list.map((p) => {
      const kids = S.d.guardians.filter((g) => g.guardian_id === p.id).map((g) => stuName(g.student_id));
      return `<div class="row"><div class="grow"><div class="t">${esc(p.full_name || 'Tanpa nama')}</div>
        <div class="s">${esc([p.email, p.phone].filter(Boolean).join(' · '))}</div>
        <div class="s">${kids.length ? 'Anak: ' + esc(kids.join(', ')) : '<span style="color:var(--gold, #B8860B)">Belum dipautkan kepada pelajar</span>'}</div></div>
        <div class="row-btns"><button class="btn ghost sm" data-act="parentEdit" data-id="${p.id}">Ubah</button>
        <button class="btn danger sm" data-act="parentDel" data-id="${p.id}">Padam</button></div></div>`;
    }).join('');
  }
  async function loadSuggestions() {
    const reqs = (S.d.linkreqs || []).filter((r) => r.status === 'menunggu' && !(S.sug || {})[r.id]);
    if (!reqs.length) return;
    S.sugBusy = true; S.sug = S.sug || {};
    try { await Promise.all(reqs.slice(0, 30).map(async (r) => { S.sug[r.id] = (await q(sb.rpc('link_suggestions', { p_request: r.id }))).filter((x) => x.score > 0.15).slice(0, 3); })); }
    catch (e) { console.warn(e); } finally { S.sugBusy = false; }
    if (S.tab === 'ibubapa') render();
  }

  function parentSheet(id) {
    const p = byId(S.d.profiles, id);
    if (!p) { closeSheet(); return; }
    const links = S.d.guardians.filter((g) => g.guardian_id === id);
    const linked = new Set(links.map((l) => l.student_id));
    const avail = S.d.students.filter((x) => !linked.has(x.id)).sort((a, b) => a.full_name.localeCompare(b.full_name));
    openSheet(p.full_name || 'Ibu bapa', `<form data-form="parent"><input type="hidden" name="id" value="${id}">
        <label class="f" style="margin-top:0"><span>Nama penuh</span><input name="full_name" required maxlength="120" value="${esc(p.full_name || '')}"></label>
        <div class="two"><label class="f"><span>No. telefon</span><input name="phone" type="tel" inputmode="tel" maxlength="30" value="${esc(p.phone || '')}"></label>
        <label class="f"><span>E-mel log masuk</span><input value="${esc(p.email || '')}" disabled></label></div>
        <p class="hint" style="margin-top:6px">Akaun didaftar ${p.created_at ? esc(fmtDate(String(p.created_at).slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })) : '-'} · ${links.length} anak dipautkan</p>
        <button class="btn block" type="submit" style="margin-top:12px">Simpan perubahan</button></form>
      <h3>Anak yang dipautkan</h3>
      <div class="panel">${links.map((l) => { const st = byId(S.d.students, l.student_id) || {}; const age = ageOf(st.date_of_birth); const rate = attRate(l.student_id);
          const owe = sum(S.d.fees.filter((f) => f.student_id === l.student_id && f.status !== 'dibayar'), (f) => f.amount);
          const last = S.d.hafazan.find((h) => h.student_id === l.student_id);
          const kv = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
          return `<div class="row kid-row" style="flex-wrap:wrap;align-items:flex-start"><div class="grow"><button class="t plain kid-name" data-act="student" data-id="${l.student_id}">${esc(stuName(l.student_id))} ›</button><div class="s">${esc(l.relationship || 'Penjaga')}${st.status && st.status !== 'aktif' ? ` · <span class="badge warn">${esc(st.status)}</span>` : ''}</div>
            <dl class="kid-dl">${kv('Kelas', esc(classNames(st) || 'Tiada kelas'))}${kv('Tarikh daftar', st.enrolled_at ? esc(fmtDate(st.enrolled_at, { day: 'numeric', month: 'long', year: 'numeric' })) : '-')}
              ${kv('Umur', age !== null ? `${age} tahun` : '-')}${kv('Kehadiran 30 hari', rate === null ? 'Tiada rekod' : rate + '%')}
              ${kv('Bacaan terakhir', last ? `${esc(fmtDate(last.recorded_on))}${KIND[last.kind] ? ' · ' + esc(KIND[last.kind]) : ''}` : 'Belum ada')}
              ${kv('Yuran tertunggak', owe ? `<span style="color:var(--red)">${rm(owe)}</span>` : 'Tiada')}${st.parent_phone ? kv('Telefon penjaga', esc(st.parent_phone)) : ''}</dl></div>
        <button class="btn danger sm" data-act="parentUnlink" data-sid="${l.student_id}" data-gid="${id}">Buang</button></div>`; }).join('') || '<p class="hint" style="padding:12px 0">Belum dipautkan kepada pelajar.</p>'}</div>
      ${avail.length ? `<form data-form="parentLink" class="two" style="align-items:end"><input type="hidden" name="guardian_id" value="${id}">
        <div class="f pick" style="margin-top:8px;grid-column:1/-1"><span>Pautkan anak</span>
          <input type="search" class="pick-q" placeholder="Taip nama anak untuk cari" autocomplete="off" aria-label="Cari nama anak">
          <input type="hidden" name="student_id"><div class="pick-list" role="listbox" data-ids="${avail.map((x) => x.id).join(',')}"></div></div>
        <label class="f" style="margin-top:8px"><span>Hubungan</span><select name="relationship"><option>Bapa</option><option>Ibu</option><option>Penjaga</option></select></label>
        <button class="btn ghost block" style="grid-column:1/-1;margin-top:8px" type="submit">Pautkan</button></form>` : ''}
      <h3>Padam akaun</h3>
      <p class="s">Log masuk ibu bapa ini dibuang dan pautan kepada anak terputus. Rekod anak (kehadiran, bacaan, yuran) kekal. Tindakan ini tidak boleh dibatalkan.</p>
      <div class="actions"><button class="btn danger" data-act="parentDel" data-id="${id}">Padam akaun ibu bapa</button></div>`, { type: 'parent', id });
  }

  /* ---------- Notifikasi pentadbir: perkara perlu tindakan + aktiviti terkini staf/ibu bapa ---------- */
  const notifSeen = () => Number(localGet('notif_seen') || 0);
  const ago = (iso) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 1 ? 'baru sahaja' : m < 60 ? `${m} min lalu` : m < 1440 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`; };
  function notifTodo() {
    const out = [];
    const qr = pendingNotices();
    if (qr.length) out.push({ ic: 'coin', n: qr.length, t: `${qr.length} bayaran QR menunggu pengesahan`, s: `Jumlah ${rm(sum(qr, (x) => x.amount))}`, act: 'data-act="notifGo" data-tab="fees"' });
    const staff = (S.d.profiles || []).filter((p) => p.staff_request && p.role === 'penjaga');
    if (staff.length) out.push({ ic: 'shield', n: staff.length, t: `${staff.length} permohonan staf baharu`, s: staff.slice(0, 2).map((p) => p.full_name).join(', '), act: 'data-act="notifGo" data-tab="users"' });
    const link = (S.d.linkreqs || []).filter((r) => r.status === 'menunggu');
    if (link.length) out.push({ ic: 'family', n: link.length, t: `${link.length} permohonan pautan anak`, s: link.slice(0, 2).map((r) => r.child_name).join(', '), act: 'data-act="notifGo" data-tab="ibubapa"' });
    const cl = (S.d.claims || []).filter((c) => c.status === 'menunggu');
    if (cl.length) out.push({ ic: 'clock', n: cl.length, t: `${cl.length} tuntutan guru menunggu kelulusan`, s: `Jumlah ${rm(sum(cl, (c) => c.amount))}`, act: 'data-act="notifGo" data-tab="tuntutan"' });
    return out;
  }
  function notifFeed() {
    const ev = []; const since = Date.now() - 3 * 864e5;
    const who = (id) => byId(S.d.profiles || [], id)?.full_name || 'Pengguna';
    const tname = (id) => { const t = byId(S.d.teachers || [], id); return t ? honor(t.full_name, t.gender) : 'Guru'; };
    for (const n of S.d.notices || []) {
      ev.push({ at: n.created_at, ic: 'coin', t: `${who(n.guardian_id)} menghantar bayaran QR ${rm(n.amount)}`, s: n.status === 'menunggu' ? 'Menunggu pengesahan' : n.status === 'disahkan' ? 'Sudah disahkan' : 'Ditolak', act: 'data-act="notifGo" data-tab="fees"' });
      if (n.decided_at) ev.push({ at: n.decided_at, ic: 'check', t: `Bayaran QR ${rm(n.amount)} ${n.status === 'disahkan' ? 'disahkan' : 'ditolak'} oleh ${who(n.decided_by)}`, s: who(n.guardian_id), act: 'data-act="notifGo" data-tab="fees"' });
    }
    for (const a of S.d.tattToday || []) {
      ev.push({ at: a.clock_in, ic: 'pin', t: `${tname(a.teacher_id)} hadir`, s: a.in_method === 'lokasi' ? `Butang hadir · ${fmtDist(a.in_geo_m)} dari pusat` : a.in_distance != null ? 'Imbas muka' : 'Direkod', act: 'data-act="notifGo" data-tab="guru"' });
      if (a.clock_out) ev.push({ at: a.clock_out, ic: 'pin', t: `${tname(a.teacher_id)} pulang`, s: `Tempoh ${hm(minsOf(a))}`, act: 'data-act="notifGo" data-tab="guru"' });
    }
    for (const c of S.d.claims || []) if (c.created_at) ev.push({ at: c.created_at, ic: 'clock', t: `${tname(c.teacher_id)} menghantar tuntutan ${rm(c.amount)}`, s: `${fmtDate(c.work_date)} · ${c.status === 'menunggu' ? 'menunggu' : c.status}`, act: 'data-act="notifGo" data-tab="tuntutan"' });
    for (const p of S.d.profiles || []) if (p.created_at && p.role !== 'admin') ev.push({ at: p.created_at, ic: 'user', t: `${p.full_name || p.email} mendaftar akaun`, s: p.staff_request ? 'Permohonan staf' : p.role === 'penjaga' ? 'Ibu bapa' : ROLE[p.role] || p.role, act: `data-act="notifGo" data-tab="${p.staff_request ? 'users' : 'ibubapa'}"` });
    for (const r of S.d.linkreqs || []) if (r.created_at) ev.push({ at: r.created_at, ic: 'family', t: `Permohonan pautan: ${r.child_name}`, s: r.status === 'dipautkan' ? (r.auto ? 'Dipautkan automatik' : 'Dipautkan') : r.status === 'menunggu' ? 'Menunggu semakan' : r.status, act: 'data-act="notifGo" data-tab="ibubapa"' });
    return ev.filter((e) => e.at && new Date(e.at).getTime() >= since).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 40);
  }
  const notifCount = () => sum(notifTodo(), (x) => x.n);
  const notifNew = () => notifFeed().some((e) => new Date(e.at).getTime() > notifSeen());
  function notifBtn(cls) {
    const n = notifCount(); const dot = !n && notifNew();
    return `<button class="${cls} notif-btn" data-act="notifOpen" aria-label="Notifikasi${n ? `, ${n} perlu tindakan` : ''}" title="Notifikasi">${icon('bell')}<span class="notif-badge${n ? '' : dot ? ' dot' : ' none'}">${n ? (n > 99 ? '99+' : n) : ''}</span></button>`;
  }
  function notifSheet() {
    const todo = notifTodo(); const feed = notifFeed(); const seen = notifSeen();
    openSheet('Notifikasi', `${todo.length ? `<h3 class="nf-h">Perlu tindakan</h3><div class="nf-list">${todo.map((x) => `<button class="nf-item todo" ${x.act}><span class="nf-ic">${icon(x.ic)}</span><span class="grow"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>`
        : '<div class="nf-ok">' + icon('check') + '<span>Tiada perkara yang perlu tindakan sekarang.</span></div>'}
      <h3 class="nf-h">Aktiviti terkini <small>3 hari lepas</small></h3>
      <div class="nf-list">${feed.map((e) => `<button class="nf-item${new Date(e.at).getTime() > seen ? ' new' : ''}" ${e.act}><span class="nf-ic">${icon(e.ic)}</span><span class="grow"><b>${esc(e.t)}</b><small>${esc(e.s)} · ${ago(e.at)}</small></span></button>`).join('') || '<p class="hint">Tiada aktiviti.</p>'}</div>
      <p class="hint" style="margin-top:10px">Senarai dikemas kini sendiri setiap minit semasa sistem dibuka.</p>`, { type: 'notif' });
    localSet('notif_seen', String(Date.now()));
    document.querySelectorAll('.notif-badge.dot').forEach((b) => b.classList.replace('dot', 'none'));
  }
  // Semak perkara baharu setiap minit (pentadbir sahaja). Paparkan mesej bila ada tindakan baharu.
  let notifTimer = null;
  function startNotifPoll() {
    if (notifTimer || !isAdmin()) return;
    S.notifKnown = new Set(notifTodo().map((x) => x.t));
    notifTimer = setInterval(async () => {
      if (document.hidden || !S.user || !isAdmin()) return;
      const before = notifCount();
      try { await loadKeys(['notices', 'linkreqs', 'profiles', 'tattToday', 'claims']); } catch { return; }
      const after = notifCount();
      document.querySelectorAll('.notif-btn').forEach((b) => { b.outerHTML = notifBtn(b.className.replace(' notif-btn', '')); });
      if (after > before) {
        const fresh = notifTodo().filter((x) => !(S.notifKnown || new Set()).has(x.t));
        toast(`🔔 ${fresh[0]?.t || 'Ada perkara baharu perlu tindakan'}`);
        try { navigator.vibrate?.(120); } catch { /* abaikan */ }
      }
      S.notifKnown = new Set(notifTodo().map((x) => x.t));
      const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if (!S.sheet && !typing && (S.tab === 'home' || S.tab === 'fees')) render();
    }, 60000);
  }

  /* ---------- Bayaran QR DuitNow (statik): ibu bapa hantar notis, pusat sahkan ---------- */
  const QR_IMG = '/images/qr-duitnow.png';
  const qrOn = () => S.d.tetapan?.qr_pay !== false;
  const pendingNotices = () => (S.d.notices || []).filter((n) => n.status === 'menunggu');
  const pendingFeeIds = () => new Set(pendingNotices().flatMap((n) => n.fee_ids || []));
  const isPendingFee = (f) => pendingFeeIds().has(f.id);
  async function shrinkImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900000) return file;
    try {
      const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(file); });
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.82));
      return blob ? new File([blob], 'resit.jpg', { type: 'image/jpeg' }) : file;
    } catch { return file; }
  }
  function qrCard(total, note) {
    return `<div class="qr-pay"><div class="qr-pay-h">${icon('card')}<b>Bayar dengan QR DuitNow</b></div>${note ? `<p class="qr-note">${note}</p>` : ''}
      <img src="${QR_IMG}" alt="Kod QR DuitNow Al Firdaus Learning Enterprise" width="404" height="379" loading="lazy">
      <ol class="qr-steps"><li>Imbas QR dengan aplikasi bank atau e-dompet (atau simpan gambar QR, kemudian pilih dari galeri).</li>
        <li>Masukkan jumlah <b>${rm(total)}</b> dan tulis <b>nama anak</b> di ruangan rujukan.</li>
        <li>Selepas berjaya, tekan <b>Saya sudah bayar</b> di bawah.</li></ol>
      <div class="qr-btns"><a class="btn ghost sm" href="${QR_IMG}" download="QR-DuitNow-Al-Firdaus.png">Simpan gambar QR</a>
        <button class="btn sm" data-act="qrPaid">Saya sudah bayar</button></div></div>`;
  }
  function noticeFeesTxt(n) {
    const all = [...S.d.fees, ...(S.d.feesWaived || [])];
    return (n.fee_ids || []).map((id) => all.find((f) => f.id === id)).filter(Boolean).map((f) => `${stuName(f.student_id).split(' ').slice(0, 2).join(' ')}: ${feeLabel(f)}`).join(' · ');
  }
  function noticeBlock() {
    const list = pendingNotices();
    if (!list.length) return '';
    return `<h2 class="sec-title">Bayaran QR untuk disahkan <span class="badge warn">${list.length}</span></h2>
      <p class="hint" style="margin:0 16px 8px">Semak notifikasi bank / penyata Maybank. Jika wang sudah masuk, tekan <b>Sahkan</b>: yuran terus ditanda dibayar (pindahan / QR).</p>
      <div class="panel">${list.map((n) => { const p = byId(S.d.profiles || [], n.guardian_id);
        return `<div class="row urow"><div class="grow"><div class="t">${esc(p?.full_name || 'Ibu bapa')} · ${rm(n.amount)}</div>
          <div class="s">${esc(noticeFeesTxt(n))}</div>
          <div class="s">Dibayar ${fmtDate(n.paid_on)}${n.reference ? ` · Rujukan: ${esc(n.reference)}` : ''} · dihantar ${fmtDate(n.created_at.slice(0, 10))}</div></div>
          <div class="row-btns">${n.receipt_path ? `<button class="btn ghost sm" data-act="noticeReceipt" data-id="${n.id}">Lihat resit</button>` : '<span class="badge">Tiada resit</span>'}
            <button class="btn ghost sm" data-act="noticeNo" data-id="${n.id}">Tolak</button><button class="btn sm" data-act="noticeOk" data-id="${n.id}">Sahkan</button></div></div>`; }).join('')}</div>`;
  }

  /* ---------- Yuran: peringatan WhatsApp, resit, laporan, diskaun adik-beradik ---------- */
  const famOf = (sid) => families().find((g) => g.some((x) => x.id === sid)) || [byId(S.d.students, sid)].filter(Boolean);
  function remindText(fam) {
    const owe = S.d.fees.filter((f) => f.status !== 'dibayar' && !isPendingFee(f) && fam.some((x) => x.id === f.student_id) && Number(f.amount) > 0)
      .sort((a, b) => a.period.localeCompare(b.period));
    if (!owe.length) return '';
    const nm = parentName(fam[0]);
    const lines = owe.map((f) => `• ${stuName(f.student_id)}: ${feeLabel(f)}, ${rm(f.amount)}`);
    return `Assalamualaikum${nm ? ' ' + nm : ' tuan/puan'}.\n\nPeringatan mesra yuran Al Firdaus Learning Centre:\n${lines.join('\n')}\n\nJumlah: ${rm(sum(owe, (f) => f.amount))}\n\n`
      + (onlinePay() ? (payLinkOf(fam) ? `Bayar semua sekali secara online (${chanText()}), tanpa perlu log masuk:\n${payLinkOf(fam)}\n\n` : `Bayar online (${chanText()}) melalui Portal Ibu Bapa:\n${PORTAL_IBUBAPA}\n\n`) : '')
      + (!onlinePay() && qrOn() ? `Bayar dengan QR DuitNow di Portal Ibu Bapa (menu Yuran), kemudian tekan "Saya sudah bayar":\n${PORTAL_IBUBAPA}\n\n` : '')
      + `Untuk bayaran tunai atau pertanyaan, hubungi ${CONTACT.phone}. Abaikan mesej ini jika sudah membayar. Terima kasih.`;
  }
  // Pautan bayar keluarga (tanpa log masuk), dijana oleh pangkalan data untuk pentadbir.
  const famKey = (fam) => fam.map((x) => x.id).sort().join(',');
  const PAY_URL = 'https://alfirdauscentre.com/bayar/?t=';
  const payLinkOf = (fam) => (S.payTok && S.payTok[famKey(fam)] ? PAY_URL + S.payTok[famKey(fam)] : '');
  async function ensurePayTokens(redraw) {
    if (!isAdmin() || !onlinePay() || S.payTokBusy) return;
    S.payTok = S.payTok || {};
    const owing = new Set(S.d.fees.filter((f) => f.status !== 'dibayar' && Number(f.amount) > 0).map((f) => f.student_id));
    const need = families().filter((g) => g.some((x) => owing.has(x.id)) && !S.payTok[famKey(g)]);
    if (!need.length) return;
    S.payTokBusy = true;
    try {
      for (let i = 0; i < need.length; i += 400) {
        const r = await q(sb.rpc('family_pay_tokens', { p_groups: need.slice(i, i + 400).map((g) => g.map((x) => x.id)) }));
        (r || []).forEach((x) => { S.payTok[x.k] = x.t; });
      }
    } catch (e) { console.warn('Pautan bayar', e); } finally { S.payTokBusy = false; }
    if (redraw && S.tab === 'fees') render();
  }
  const remindLink = (fam) => { const ph = parentPhone(fam.find((x) => parentPhone(x)) || fam[0]); const t = remindText(fam); return ph && t ? `https://wa.me/${ph}?text=${encodeURIComponent(t)}` : ''; };

  function receiptHtml(f) {
    const st = byId(S.d.students, f.student_id);
    const base = Number(f.amount) + Number(f.discount || 0);
    return `<div class="receipt" id="receiptBox">
      <div class="rc-head"><img src="icons/logo.svg" alt="" width="44" height="44"><div><b>Al Firdaus Learning Centre</b><small>Kota Bharu, Kelantan · ${CONTACT.phone}</small></div></div>
      <div class="rc-title">RESIT BAYARAN</div>
      <dl class="rc-dl">
        <div><dt>No. resit</dt><dd>${receiptNo(f)}</dd></div>
        <div><dt>Tarikh bayar</dt><dd>${f.paid_on ? fmtDate(f.paid_on, { day: 'numeric', month: 'long', year: 'numeric' }) : '-'}</dd></div>
        <div><dt>Pelajar</dt><dd>${esc(st?.full_name || 'Pelajar')}</dd></div>
        <div><dt>Kelas</dt><dd>${esc(classesOf(st || {}).map((h) => h.name).join(', ') || '-')}</dd></div>
        <div><dt>Perkara</dt><dd>${esc(feeLabel(f))}</dd></div>
        ${Number(f.discount) > 0 ? `<div><dt>Jumlah asal</dt><dd>${rm(base)}</dd></div><div><dt>Diskaun</dt><dd>- ${rm(f.discount)}${f.note ? ` (${esc(f.note)})` : ''}</dd></div>` : ''}
        <div><dt>Kaedah</dt><dd>${esc(viaTxt(f))}${f.paid_via !== 'tunai' && f.reference ? `<br><small>${esc(f.reference)}</small>` : ''}</dd></div>
      </dl>
      <div class="rc-total"><span>Jumlah dibayar</span><b>${rm(f.amount)}</b></div>
      <p class="rc-foot">Terima kasih. Resit ini dijana oleh sistem dan sah tanpa tandatangan.</p></div>`;
  }
  const PAY_VIA = { tunai: 'Tunai', pindahan: 'Pindahan bank / QR', online: 'Online (Bayarcash)' };
  const viaTxt = (f) => (Number(f.amount) > 0 || f.paid_via ? PAY_VIA[f.paid_via] || 'Tunai' : 'Dikecualikan');
  function receiptText(f) {
    return `Assalamualaikum. Resit bayaran Al Firdaus Learning Centre\n\nNo. resit: ${receiptNo(f)}\nPelajar: ${stuName(f.student_id)}\nPerkara: ${feeLabel(f)}\nJumlah dibayar: ${rm(f.amount)}\nTarikh: ${f.paid_on ? fmtDate(f.paid_on, { day: 'numeric', month: 'long', year: 'numeric' }) : '-'}\nKaedah: ${viaTxt(f)}\n\nTerima kasih.`;
  }
  // Hantar peringatan kepada semua keluarga, satu persatu (wa.me tidak membenarkan hantar pukal automatik).
  function remindStep() {
    const Q = S.remindQ || []; const i = S.remindI || 0;
    if (i >= Q.length) {
      openSheet('Peringatan yuran WhatsApp', `<div class="rq-done"><b>Selesai</b><p class="s">${S.remindDone || 0} daripada ${Q.length} keluarga telah dibuka di WhatsApp.</p></div>
        <button class="btn block" data-act="feeRemindAll" style="margin-top:12px">Kembali ke senarai</button>`, { type: 'remindQ' });
      return;
    }
    const r = Q[i];
    openSheet('Peringatan yuran WhatsApp', `<div class="rq-prog"><span>Keluarga ${i + 1} daripada ${Q.length}</span><div class="dt-bar"><i style="width:${Math.round((100 * i) / Q.length)}%"></i></div></div>
      <div class="rq-card"><div class="t">${esc(r.names)}</div><div class="s">${esc(r.parent)} · tertunggak <b>${rm(r.owe)}</b></div></div>
      <a class="btn wa block rq-open" target="_blank" rel="noopener" href="${r.link}" id="rqOpen">${WA_ICON}Buka WhatsApp</a>
      <div class="two" style="margin-top:10px"><button class="btn ghost" data-act="remindNext">Langkau</button><button class="btn" data-act="remindNext" data-sent="1" id="rqNext" disabled>Seterusnya ›</button></div>
      <p class="hint" style="margin-top:10px">Tekan <b>Buka WhatsApp</b>, tekan Hantar dalam WhatsApp, kemudian kembali ke sini.</p>`, { type: 'remindQ' });
  }
  // Selepas WhatsApp dibuka dan pengguna kembali ke tab ini, terus ke keluarga seterusnya.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('#rqOpen'); if (!a) return;
    S.remindOpened = true; const n = $('#rqNext'); if (n) n.disabled = false;
    a.classList.add('sent'); a.innerHTML = `${WA_ICON}Dibuka, tekan Seterusnya`;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.remindOpened && S.sheet?.type === 'remindQ') {
      S.remindOpened = false; S.remindDone = (S.remindDone || 0) + 1; S.remindI = (S.remindI || 0) + 1; setTimeout(remindStep, 250);
    }
  });

  function openReceipt(id) {
    const f = byId(S.d.fees, id); if (!f) return;
    const ph = isStaff() ? parentPhone(byId(S.d.students, f.student_id)) : '';
    openSheet('Resit bayaran', `${receiptHtml(f)}
      <div class="actions" style="margin-top:14px"><button class="btn" data-act="receiptPrint">Cetak / simpan PDF</button>
      ${isStaff() ? (ph ? `<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/${ph}?text=${encodeURIComponent(receiptText(f))}">${WA_ICON}Hantar WhatsApp</a>` : '<span class="hint">Tiada no. telefon penjaga untuk WhatsApp.</span>') : ''}</div>`, { type: 'receipt', id });
  }

  function feeReport() {
    const feeM = S.d.fees.filter((f) => f.period === S.month);
    const progOf = (f) => { const st = byId(S.d.students, f.student_id); const h = byId(S.d.halaqah, st?.halaqah_id) || classesOf(st || {})[0]; return h?.category || 'lain'; };
    const label = { ...CAT_SHORT, lain: 'Tiada kelas' };
    const progs = [...new Set(feeM.map(progOf))].sort((a, b) => Object.keys(label).indexOf(a) - Object.keys(label).indexOf(b));
    const sumOf = (l) => sum(l, (f) => f.amount);
    const paidOf = (l) => l.filter((f) => f.status === 'dibayar');
    const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '-');
    const tr = (n, l) => { const g = sumOf(l), p = sumOf(paidOf(l)); return `<tr><td>${n}</td><td class="num">${rm(g)}</td><td class="num">${rm(p)}</td><td class="num">${rm(g - p)}</td><td class="num">${pct(p, g)}</td></tr>`; };
    const paid = paidOf(feeM);
    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(S.month, -5 + i));
    return `<details class="fold" style="margin-top:12px"><summary>Laporan kutipan ${esc(fmtMonth(S.month))}</summary><div class="inner">
      ${feeM.length ? `<div class="tbl-wrap"><table class="rep-tbl"><thead><tr><th>Program</th><th class="num">Dijana</th><th class="num">Dikutip</th><th class="num">Tertunggak</th><th class="num">%</th></tr></thead>
        <tbody>${progs.map((k) => tr(label[k] || k, feeM.filter((f) => progOf(f) === k))).join('')}</tbody><tfoot>${tr('<b>Jumlah</b>', feeM)}</tfoot></table></div>
      <h3 class="rep-h">Kaedah bayaran</h3>
      <div class="rep-pills"><span>Tunai <b>${rm(sumOf(paid.filter((f) => !f.paid_via || f.paid_via === 'tunai')))}</b> · ${paid.filter((f) => !f.paid_via || f.paid_via === 'tunai').length} bayaran</span>
        ${paid.some((f) => f.paid_via === 'pindahan') ? `<span>Pindahan / QR <b>${rm(sumOf(paid.filter((f) => f.paid_via === 'pindahan')))}</b> · ${paid.filter((f) => f.paid_via === 'pindahan').length} bayaran</span>` : ''}
        ${onlinePay() || paid.some((f) => f.paid_via === 'online') ? `<span>Online <b>${rm(sumOf(paid.filter((f) => f.paid_via === 'online')))}</b> · ${paid.filter((f) => f.paid_via === 'online').length} bayaran</span>` : ''}
        ${feeM.some((f) => Number(f.discount) > 0) ? `<span>Diskaun diberi <b>${rm(sum(feeM, (f) => Number(f.discount || 0)))}</b></span>` : ''}</div>` : '<p class="hint">Tiada yuran untuk bulan ini.</p>'}
      <h3 class="rep-h">6 bulan terakhir</h3>
      <div class="tbl-wrap"><table class="rep-tbl"><thead><tr><th>Bulan</th><th class="num">Dijana</th><th class="num">Dikutip</th><th class="num">Tertunggak</th><th class="num">%</th></tr></thead>
        <tbody>${months.map((m) => tr(esc(fmtMonth(m)), S.d.fees.filter((f) => f.period === m))).join('')}</tbody></table></div>
    </div></details>`;
  }

  function sibBlock() {
    const fams = families().filter((g) => g.length > 1);
    const d = sibDisc();
    return `<details class="fold" style="margin-top:12px"><summary>Diskaun adik-beradik${d ? ` (${rm(d)} sebulan)` : ' (tidak aktif)'}</summary><div class="inner">
      <p class="hint" style="margin-top:0">Anak kedua dan seterusnya dalam satu keluarga diberi potongan ini secara automatik semasa yuran bulanan dijana. Anak yang paling awal didaftarkan membayar penuh. Keluarga dikenal pasti melalui no. telefon penjaga yang sama, atau akaun ibu bapa yang sama.</p>
      <form data-form="sibDisc" class="two" style="align-items:end"><label class="f" style="margin:0"><span>Potongan setiap anak (RM, 0 = tiada)</span><input name="sib" type="number" inputmode="decimal" min="0" step="0.01" value="${d || 0}"></label>
        <button class="btn" type="submit">Simpan</button></form>
      <p class="hint">${fams.length ? `${fams.length} keluarga dengan lebih daripada seorang anak aktif: ${fams.slice(0, 4).map((g) => esc(g.map((x) => x.full_name.split(' ')[0]).join(' & '))).join('; ')}${fams.length > 4 ? '…' : ''}` : 'Belum ada keluarga dikenal pasti. Isi <b>No. telefon penjaga</b> pada rekod pelajar.'}</p>
    </div></details>`;
  }

  /* Yuran dijana automatik: setiap pelajar aktif yang ada yuran kelas dikenakan yuran bulan semasa
     (dan bulan yang sedang dilihat, jika bukan bulan akan datang). Tiada butang "Jana yuran". */
  const AUTO_FEE_FROM = '2026-12-01';
  async function autoFees(months) {
    if (!isAdmin() || S.autoFeeBusy) return;
    const cur = monthStart();
    const list = [...new Set(months)].filter((m) => m && m >= AUTO_FEE_FROM && m <= cur && !(S.autoFeeDone || {})[m]);
    if (!list.length) return;
    S.autoFeeBusy = true; let made = 0;
    try {
      for (const m of list) {
        const rows = feePlan(null, m);
        for (let i = 0; i < rows.length; i += 200) {
          const { error } = await sb.from('fees').insert(rows.slice(i, i + 200));
          if (error && error.code !== '23505') throw error; // 23505: sudah dijana oleh pentadbir lain
          if (!error) made += rows.slice(i, i + 200).length;
        }
        S.autoFeeDone = { ...(S.autoFeeDone || {}), [m]: true };
      }
      if (made) { await refresh('fees'); if (S.tab === 'fees') render(); toast(`${made} yuran bulanan dijana secara automatik`); }
    } catch (e) { console.error(e); } finally { S.autoFeeBusy = false; }
  }
  // Kutipan mengikut kelas (kelas utama pelajar) untuk bulan yang dilihat
  function classFeeTable(feeM) {
    if (!feeM.length) return '';
    const groups = new Map();
    for (const f of feeM.filter(isMonthly)) {
      const h = feeClassOf(f.student_id); const k = h?.id || 'none';
      if (!groups.has(k)) groups.set(k, { h, l: [] });
      groups.get(k).l.push(f);
    }
    const order = Object.keys(CAT);
    const rows = [...groups.values()].sort((a, b) => (order.indexOf(a.h?.category) - order.indexOf(b.h?.category)) || String(a.h?.name || 'zz').localeCompare(String(b.h?.name || 'zz'), 'ms'));
    const tr = (name, l, bold) => {
      const g = sum(l, (f) => f.amount), p = sum(l.filter((f) => f.status === 'dibayar'), (f) => f.amount);
      const nb = l.filter((f) => f.status !== 'dibayar').length;
      return `<tr${bold ? ' class="tot"' : ''}><td>${name}<small>${l.length} pelajar${nb ? ` · ${nb} belum` : ''}</small></td><td class="num">${rm(p)}</td><td class="num${g - p > 0 ? ' due' : ''}">${rm(g - p)}</td><td class="num">${g ? Math.round((100 * p) / g) : 0}%</td></tr>`;
    };
    const all = feeM.filter(isMonthly);
    return `<h2 class="sec-title">Kutipan mengikut kelas</h2>
      <div class="panel"><div class="tbl-wrap"><table class="rep-tbl cls-fee"><thead><tr><th>Kelas</th><th class="num">Dikutip</th><th class="num">Baki</th><th class="num">%</th></tr></thead>
      <tbody>${rows.map((g) => tr(esc(g.h?.name || 'Tiada kelas'), g.l)).join('')}</tbody><tfoot>${tr('<b>Jumlah</b>', all, true)}</tfoot></table></div></div>`;
  }

  // Rancangan jana yuran bulanan (termasuk diskaun adik-beradik).
  function feePlan(amtFallback, month = S.month) {
    const have = new Set([...S.d.fees, ...(S.d.feesWaived || [])].filter((x) => x.period === month && isMonthly(x)).map((x) => x.student_id));
    const d = sibDisc();
    const rank = new Map();
    families().forEach((g) => g.filter((x) => monthlyFeeOf(x) != null).forEach((x, i) => rank.set(x.id, i)));
    const skip = new Set((S.d.feeskips || []).filter((k) => k.period === month).map((k) => k.student_id));
    const started = (x) => !x.enrolled_at || String(x.enrolled_at).slice(0, 7) + '-01' <= month;
    return S.d.students.filter((x) => x.status === 'aktif' && !have.has(x.id) && !skip.has(x.id) && started(x)).map((x) => {
      const base = monthlyFeeOf(x) != null ? Number(monthlyFeeOf(x)) : amtFallback;
      if (base == null) return null;
      const disc = d > 0 && (rank.get(x.id) || 0) > 0 ? Math.min(d, base) : 0;
      return disc ? { student_id: x.id, period: month, amount: Math.round((base - disc) * 100) / 100, discount: disc, note: 'Diskaun adik-beradik' }
        : { student_id: x.id, period: month, amount: base, discount: 0, note: null };
    }).filter(Boolean);
  }

  // Program & kelas utama pelajar (untuk tapis dan kumpulkan senarai yuran)
  const feeClassOf = (sid) => { const st = byId(S.d.students, sid); return byId(S.d.halaqah, st?.halaqah_id) || classesOf(st || {})[0] || null; };
  function feeFiltered(unpaid, paid) {
    const t = (S.feeSearch || '').trim().toLowerCase();
    const prog = S.feeProg || '';
    const m = (f) => (!t || stuName(f.student_id).toLowerCase().includes(t)) && (!prog || (feeClassOf(f.student_id)?.category || 'lain') === prog);
    const byName = (a, b) => stuName(a.student_id).localeCompare(stuName(b.student_id));
    return { t, prog, u: unpaid.filter(m).sort(byName), pd: paid.filter(m).sort((a, b) => String(b.paid_on || '').localeCompare(String(a.paid_on || '')) || byName(a, b)) };
  }
  // Yuran yang tidak dikenakan kerana pelajar tidak hadir langsung bulan itu (dikawal oleh pangkalan data)
  function waivedBlock() {
    const list = (S.d.feesWaived || []).filter((f) => f.period === S.month)
      .sort((a, b) => stuName(a.student_id).localeCompare(stuName(b.student_id), 'ms'));
    if (!list.length) return '';
    return `<details class="fold waived"><summary><span>Tidak dikenakan: tiada kehadiran</span><span class="badge">${list.length} pelajar · ${rm(sum(list, (f) => f.amount))}</span></summary>
      <p class="hint" style="margin:0 16px 8px">Pelajar ini tidak hadir langsung bulan itu, jadi yuran digugurkan secara automatik pada akhir bulan. Yuran ini tidak dikira sebagai tunggakan dan tidak dihantar peringatan.</p>
      ${list.map((f) => `<div class="row urow"><div class="grow"><div class="t">${esc(stuName(f.student_id))}</div><div class="s">${esc(classNames(byId(S.d.students, f.student_id) || {}) || 'Tiada kelas')} · ${rm(f.amount)}</div></div>
        <div class="row-btns"><button class="btn ghost sm" data-act="feePay" data-id="${f.id}" title="Ibu bapa bayar lebih awal">Tanda dibayar</button></div></div>`).join('')}</details>`;
  }

  function feeLists(unpaid, paid, row) {
    const { t, prog, u, pd } = feeFiltered(unpaid, paid);
    const tab = S.feeTab === 'sudah' ? 'sudah' : 'belum';
    const list = tab === 'sudah' ? pd : u;
    const cats = [...new Set([...unpaid, ...paid].map((f) => feeClassOf(f.student_id)?.category || 'lain'))];
    const label = { ...CAT_SHORT, lain: 'Tiada kelas' };
    // Kumpul ikut kelas bila tidak mencari (lebih mudah disemak)
    let body;
    if (!list.length) body = t || prog ? empty('Tiada padanan', 'Tiada yuran untuk carian atau tapisan ini.') : empty(tab === 'sudah' ? 'Belum ada bayaran' : 'Semua sudah bayar', tab === 'sudah' ? 'Yuran yang ditanda dibayar akan disenaraikan di sini.' : 'Tiada tunggakan untuk bulan ini.');
    else if (t) body = `<div class="panel">${list.map(row).join('')}</div>`;
    else {
      const groups = new Map();
      list.forEach((f) => { const h = feeClassOf(f.student_id); const k = h?.name || 'Tiada kelas'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(f); });
      body = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ms', { numeric: true }))
        .map(([k, l]) => `<div class="fee-grp"><span>${esc(k)}</span><small>${l.length} pelajar · ${rm(sum(l, (f) => f.amount))}</small></div><div class="panel">${l.map(row).join('')}</div>`).join('');
    }
    return `<div class="seg fee-tabs" role="tablist" aria-label="Status yuran">
        <button type="button" role="tab" data-act="feeTab" data-t="belum" aria-pressed="${tab === 'belum'}"><b>Belum bayar</b><small>${u.length} pelajar · ${rm(sum(u, (f) => f.amount))}</small></button>
        <button type="button" role="tab" data-act="feeTab" data-t="sudah" aria-pressed="${tab === 'sudah'}"><b>Sudah bayar</b><small>${pd.length} pelajar · ${rm(sum(pd, (f) => f.amount))}</small></button></div>
      ${cats.length > 1 ? `<div class="chips fee-prog" role="group" aria-label="Tapis program"><button class="chip" data-act="feeProg" data-c="" aria-pressed="${!prog}">Semua</button>${cats.map((c) => `<button class="chip" data-act="feeProg" data-c="${c}" aria-pressed="${prog === c}">${esc(label[c] || c)}</button>`).join('')}</div>` : ''}
      <div class="fee-tools"><span class="hint">${list.length} ${tab === 'sudah' ? 'bayaran' : 'pelajar belum bayar'}${prog ? ` · ${esc(label[prog] || prog)}` : ''}</span><button class="btn ghost sm" data-act="feeCsv">Muat turun senarai (Excel)</button></div>
      ${body}`;
  }

  /* ---------- Bayaran online (Bayarcash) ---------- */
  const onlinePay = () => !!S.d.tetapan?.online_pay;
  const PAY_CH = { 1: 'FPX (perbankan online)', 6: 'DuitNow QR', 16: "Touch 'n Go eWallet", 12: 'Kad debit / kredit' };
  const PAY_CH_SHORT = { 1: 'FPX', 6: 'DuitNow QR', 16: "Touch 'n Go", 12: 'kad' };
  const payChannels = () => { const c = (S.d.tetapan?.pay_channels || []).map(Number).filter((n) => PAY_CH[n]); return c.length ? c : [1]; };
  const chanText = () => { const c = payChannels().map((n) => PAY_CH_SHORT[n]); return c.length > 1 ? c.slice(0, -1).join(', ') + ' atau ' + c[c.length - 1] : c[0]; };
  const PAY_URL_OK = /^https:\/\/([a-z0-9-]+\.)*(bayar\.cash|bayarcash\.com|bayarcash-sandbox\.com)\//i;
  async function callPay(body) {
    const { data, error } = await sb.functions.invoke('bayarcash', { body });
    if (error) {
      let msg = error.message;
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* abaikan */ }
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  function payCard(paid) {
    const n = paid.filter((f) => f.paid_via === 'online').length;
    if (S.payCfg === undefined) { S.payCfg = null; callPay({ action: 'config' }).then((c) => { S.payCfg = c; if (S.tab === 'fees') render(); }).catch(() => { S.payCfg = { error: true }; if (S.tab === 'fees') render(); }); }
    const c = S.payCfg;
    const keys = !c ? '<span class="badge">Menyemak kunci…</span>' : c.error ? '<span class="badge warn">Tidak dapat menyemak kunci</span>'
      : c.ready ? `<span class="badge ok">Kunci Bayarcash lengkap${c.sandbox ? ' (mod ujian / sandbox)' : ''}</span>${c.secret ? '' : ' <span class="badge warn">Tiada API Secret Key</span>'}`
      : `<span class="badge bad">Kunci belum dimasukkan: ${[!c.token && 'API token', !c.portal && 'Portal key', !c.secret && 'Secret key'].filter(Boolean).join(', ')}</span>`;
    const on = payChannels();
    return `<div class="pay-card"><div class="grow"><b>${icon('coin')}Bayaran online (Bayarcash)</b>
        <small>Aktif. Ibu bapa boleh bayar dari portal atau pautan WhatsApp, dan yuran ditanda dibayar secara automatik.${n ? ` ${n} bayaran online bulan ini.` : ''}</small>
        <div class="pay-keys">${keys}</div>
        <div class="pay-ch" role="group" aria-label="Cara bayar yang dibuka">${Object.entries(PAY_CH).map(([k, v]) => `<button class="chip" data-act="payCh" data-ch="${k}" aria-pressed="${on.includes(Number(k))}">${esc(v)}</button>`).join('')}</div>
        <small>Pilih cara bayar yang sudah dibuka untuk portal anda di console.bayar.cash.</small></div>
      <button class="btn ghost sm" data-act="onlineToggle">Matikan</button></div>`;
  }
  async function payStart(ids, channel, btn) {
    const label = btn?.innerHTML; if (btn) { btn.disabled = true; btn.textContent = 'Menyediakan bayaran…'; }
    try {
      const r = await callPay({ action: 'create', fee_ids: ids, channel });
      if (!r?.url || !PAY_URL_OK.test(r.url)) throw new Error('Pautan bayaran tidak sah.');
      location.href = r.url;
    } catch (e) { fail(e); if (btn) { btn.disabled = false; btn.innerHTML = label; } }
  }
  async function payReturn() {
    const u = new URL(location.href);
    if (!u.searchParams.has('bayar')) return;
    const order = u.searchParams.get('o') || u.searchParams.get('order_number');
    const st = u.searchParams.get('status');
    history.replaceState(null, '', u.pathname);
    S.tab = 'fees'; render();
    if (!order) return;
    if (['2', '4', '5'].includes(st)) { toast('Bayaran tidak berjaya atau dibatalkan. Tiada wang ditolak.', true); return; }
    toast('Menyemak bayaran…');
    for (let i = 0; i < 5; i++) {
      try {
        const r = await callPay({ action: 'verify', order });
        if (r.status === 'paid') { await refresh('fees'); render(); toast('Terima kasih! Bayaran berjaya dan yuran telah ditanda dibayar.'); return; }
        if (r.status === 'failed') { toast('Bayaran tidak berjaya. Sila cuba lagi.', true); return; }
      } catch (e) { console.error(e); }
      await new Promise((ok) => setTimeout(ok, 2500));
    }
    toast('Bayaran sedang diproses. Status akan dikemas kini secara automatik sebentar lagi.');
  }

  // Ubah / tambah / padam rekod kehadiran guru (pentadbir) jika tersilap imbas
  function tattSheet(tid) {
    const day = S.guruDate || klDay();
    const t = byId(S.d.teachers, tid); if (!t) return;
    const a = S.d.tatt.find((x) => x.teacher_id === tid && x.work_date === day);
    openSheet(`${a ? 'Ubah' : 'Tambah'} kehadiran`, `<p class="s" style="margin:0 0 10px"><b>${esc(t.full_name)}</b> · ${esc(fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p>
      <form data-form="tattEdit"><input type="hidden" name="tid" value="${tid}"><input type="hidden" name="id" value="${a?.id || ''}"><input type="hidden" name="day" value="${day}">
        <div class="two"><label class="f" style="margin-top:0"><span>Masa masuk</span><input type="time" name="in" required value="${a ? klHM(a.clock_in) : ''}"></label>
        <label class="f" style="margin-top:0"><span>Masa keluar (pilihan)</span><input type="time" name="out" value="${a?.clock_out ? klHM(a.clock_out) : ''}"></label></div>
        <p class="hint">Kosongkan masa keluar jika guru belum keluar. Jumlah masa dikira semula secara automatik.</p>
        <button class="btn block" type="submit">${a ? 'Simpan perubahan' : 'Tambah kehadiran'}</button></form>
      ${a ? `<button class="btn danger block" data-act="tattDel" data-id="${a.id}" style="margin-top:10px">Padam rekod kehadiran ini</button>` : ''}`, { type: 'tattEdit', id: tid });
  }

  function guruView() {
    const day = S.guruDate || (S.guruDate = klDay());
    const todayKL = klDay();
    const isToday = day === todayKL;
    const act = S.d.teachers.filter((t) => t.is_active);
    const att = new Map(S.d.tatt.filter((a) => a.work_date === day).map((a) => [a.teacher_id, a]));
    const faceN = (id) => S.d.tfaces.filter((f) => f.teacher_id === id).length;
    const rowOf = (t) => {
      const a = att.get(t.id);
      const how = a ? (a.in_method ? methodTxt(a.in_method, a.in_geo_m) : a.in_distance != null ? ' · imbas muka' : ' · direkod pentadbir') : '';
      const detail = a ? `Masuk ${klClock(a.clock_in)}${a.clock_out ? `, pulang ${klClock(a.clock_out)} (${hm(minsOf(a))})` : isToday ? ', sedang mengajar' : ', tiada rekod pulang'}${how}`
        : isToday ? 'Belum hadir' : 'Tiada rekod';
      const badge = a ? (a.clock_out ? '<span class="badge ok">Hadir</span>' : isToday ? '<span class="badge info">Di pusat</span>' : '<span class="badge warn">Tiada pulang</span>')
        : isToday ? '<span class="badge">Belum</span>' : '<span class="badge bad">Tidak hadir</span>';
      return `<div class="row urow"><div class="grow"><div class="t">${esc(honor(t.full_name, t.gender))}</div><div class="s">${detail}</div></div>
        <div class="row-btns">${badge}<button class="btn ghost sm" data-act="tattEdit" data-tid="${t.id}" aria-label="${a ? 'Ubah' : 'Tambah'} kehadiran ${esc(t.full_name)}">${a ? 'Ubah' : 'Tambah'}</button></div></div>`;
    };
    const hadir = act.filter((t) => att.has(t.id)).sort((x, y) => (att.get(x.id).clock_in < att.get(y.id).clock_in ? -1 : 1));
    const tiada = act.filter((t) => !att.has(t.id)).sort((x, y) => x.full_name.localeCompare(y.full_name, 'ms'));
    const diPusat = hadir.filter((t) => !att.get(t.id).clock_out).length;
    const shareTxt = `Kehadiran guru ${fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}\n\nHadir (${hadir.length}):\n${hadir.map((t, i) => `${i + 1}. ${honor(t.full_name, t.gender)} (${klClock(att.get(t.id).clock_in)})`).join('\n') || '-'}\n\n${isToday ? 'Belum hadir' : 'Tidak hadir'} (${tiada.length}):\n${tiada.map((t, i) => `${i + 1}. ${honor(t.full_name, t.gender)}`).join('\n') || '-'}`;
    const dayRows = act.length ? `<div class="counts c3 day-counts"><div class="ok"><b class="num">${hadir.length}</b><span>Hadir</span></div>
        <div><b class="num">${isToday ? diPusat : hadir.filter((t) => att.get(t.id).clock_out).length}</b><span>${isToday ? 'Masih di pusat' : 'Lengkap pulang'}</span></div>
        <div class="${tiada.length ? 'bad' : ''}"><b class="num">${tiada.length}</b><span>${isToday ? 'Belum hadir' : 'Tidak hadir'}</span></div></div>
      <div style="margin:10px 16px 0;display:flex;justify-content:flex-end"><a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(shareTxt)}">${WA_ICON}Kongsi senarai</a></div>
      <h2 class="sec-title">Hadir <span class="badge ok">${hadir.length}</span></h2>
      <div class="panel">${hadir.map(rowOf).join('') || `<p class="hint" style="padding:12px 16px">${isToday ? 'Belum ada guru hadir hari ini.' : 'Tiada guru hadir pada hari ini.'}</p>`}</div>
      <h2 class="sec-title">${isToday ? 'Belum hadir' : 'Tidak hadir'} <span class="badge ${tiada.length ? 'bad' : ''}">${tiada.length}</span></h2>
      <div class="panel">${tiada.map(rowOf).join('') || '<p class="hint" style="padding:12px 16px">Semua guru hadir. Alhamdulillah.</p>'}</div>` : '';
    const mon = day.slice(0, 7);
    const monAtt = S.d.tatt.filter((a) => a.work_date.startsWith(mon));
    const summary = act.map((t) => {
      const list = monAtt.filter((a) => a.teacher_id === t.id);
      return `<tr><td>${esc(t.full_name)}</td><td class="num">${list.length}</td><td class="num">${hm(sum(list, minsOf))}</td></tr>`;
    }).join('');
    const tlist = S.d.teachers.map((t) => {
      const n = faceN(t.id);
      return `<div class="row urow"><button class="grow plain" data-act="teacher" data-id="${t.id}"><div class="t">${esc(t.full_name)}${t.is_active ? '' : ' <span class="badge warn">Tidak aktif</span>'}</div>
        <div class="s">${(() => { const a = (S.d.tattToday || []).find((x) => x.teacher_id === t.id); return a ? `Masuk hari ini ${klClock(a.clock_in)}, ` : ''; })()}${n ? `<span style="color:var(--g6)">imbas muka didaftar</span>` : 'imbas muka belum didaftar (pilihan)'}</div>
        <div class="s">${t.profile_id ? 'Akaun log masuk dipautkan' : '<span style="color:var(--gold, #B8860B)">Belum dipautkan kepada akaun log masuk</span>'}</div></button>
        <button class="btn ghost sm" data-act="enroll" data-id="${t.id}">${n ? 'Daftar semula muka' : 'Daftar muka'}</button>
        <div class="t-progs" role="group" aria-label="Program diajar ${esc(t.full_name)}"><span>Program diajar:</span>${Object.keys(CAT).map((k) => `<button class="chip" data-act="progSet" data-id="${t.id}" data-c="${k}" aria-pressed="${(t.programs || []).includes(k)}">${CAT_SHORT[k]}</button>`).join('')}${(t.programs || []).length ? '' : '<small>Belum dipilih: guru nampak semua program</small>'}</div></div>`;
    }).join('');
    return `<div class="page-head"><button class="back" data-act="tab" data-tab="more">‹ Lagi</button><h1>Kehadiran guru</h1></div>
      <div class="month-nav"><button class="icon-btn" data-act="guruDay" data-n="-1" aria-label="Hari sebelum">‹</button>
        <strong>${esc(fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</strong>
        <button class="icon-btn" data-act="guruDay" data-n="1" aria-label="Hari seterusnya"${isToday ? ' disabled' : ''}>›</button></div>
      ${!isToday ? `<div style="text-align:center;margin-top:-4px"><button class="btn ghost sm" data-act="guruDay" data-n="0">Hari ini</button></div>` : ''}
      ${dayRows || `<div class="panel">${empty('Belum ada guru', 'Tambah guru di bawah.')}</div>`}
      <h2 class="sec-title">Tetapan kehadiran</h2>
      <div style="margin:0 16px">${centreCard()}</div>
      <div style="margin:12px 16px 0"><button class="btn ghost block" data-act="kioskOpen">Buka mod kiosk (imbas muka, pilihan)</button>
        <p class="hint" style="margin-top:8px">Letakkan tablet atau telefon di pintu masuk. Untuk peranti khas, daftar akaun di Portal Pihak Pusat dan tukar peranannya kepada “Peranti kiosk”.</p></div>
      ${act.length ? `<h2 class="sec-title">Ringkasan ${esc(fmtMonth(mon + '-01'))}</h2>
      <div class="panel" style="overflow-x:auto"><table class="tbl"><thead><tr><th>Guru</th><th class="num">Hari hadir</th><th class="num">Jumlah masa</th></tr></thead><tbody>${summary}</tbody></table></div>` : ''}
      <h2 class="sec-title">Senarai guru</h2>
      <div class="panel">${tlist || '<p class="hint" style="padding:12px 0">Belum ada guru.</p>'}</div>
      <details class="fold"><summary>Tambah guru</summary><div class="inner">${teacherForm(null)}</div></details>`;
  }

  function teacherForm(t) {
    return `<form data-form="teacher"><input type="hidden" name="id" value="${t?.id || ''}">
      <label class="f" style="margin-top:0"><span>Nama penuh</span><input name="full_name" required maxlength="100" value="${esc(t?.full_name)}" autocomplete="off"></label>
      <div class="two"><label class="f"><span>No. telefon</span><input name="phone" type="tel" inputmode="tel" value="${esc(t?.phone)}"></label>
      <label class="f"><span>Jantina (panggilan)</span><select name="gender"><option value="">Pilih</option>
        <option value="L"${genderOf(t?.gender, t?.full_name) === 'L' ? ' selected' : ''}>Lelaki (Ustaz)</option>
        <option value="P"${genderOf(t?.gender, t?.full_name) === 'P' ? ' selected' : ''}>Perempuan (Ustazah)</option></select></label></div>
      <p class="hint" style="margin-top:6px">Waktu mula kerja direkod secara automatik mengikut masa guru imbas masuk di kiosk.</p>
      <label class="f"><span>Akaun log masuk (untuk isi tuntutan sendiri)</span><select name="profile_id"><option value="">Belum dipautkan</option>${S.d.profiles
        .filter((p) => ['ustaz', 'admin'].includes(p.role) && (p.id === t?.profile_id || !S.d.teachers.some((x) => x.profile_id === p.id)))
        .map((p) => `<option value="${p.id}"${p.id === t?.profile_id ? ' selected' : ''}>${esc(p.full_name || p.email)} (${esc(p.email || '')})</option>`).join('')}</select>
        <small class="hint">Hanya akaun berperanan Ustaz / ustazah atau Pentadbir disenaraikan.</small></label>
      ${t ? `<label class="check"><input type="checkbox" name="is_active"${t.is_active ? ' checked' : ''}><span>Aktif (boleh mengimbas dan dikira dalam laporan)</span></label>` : ''}
      <button class="btn block" type="submit" style="margin-top:12px">${t ? 'Simpan perubahan' : 'Tambah guru'}</button></form>`;
  }
  function teacherSheet(id) {
    const t = byId(S.d.teachers, id);
    if (!t) return;
    const n = S.d.tfaces.filter((f) => f.teacher_id === id).length;
    openSheet(t.full_name, `${teacherForm(t)}
      <h3>Data muka</h3>
      <p class="s">${n ? `Didaftar (${n} sampel). Hanya ciri muka disimpan, bukan gambar.` : 'Belum didaftar.'}</p>
      <div class="actions"><button class="btn ghost" data-act="enroll" data-id="${id}">${n ? 'Daftar semula' : 'Daftar muka'}</button>
        ${n ? `<button class="btn danger" data-act="delFaces" data-id="${id}">Padam data muka</button>` : ''}</div>
      <div class="actions"><button class="btn danger" data-act="delTeacher" data-id="${id}">Padam guru</button></div>`, { type: 'teacher', id });
  }

  /* ---------- Tindakan (klik) ---------- */
  const ACT = {
    tab(el) {
      S.tab = el.dataset.tab; render(); window.scrollTo(0, 0);
      // Status yuran berubah bila kehadiran direkod (yuran tiada kehadiran), jadi muat semula bila halaman Yuran dibuka
      if (S.tab === 'fees' && (isAdmin() || S.profile?.role === 'penjaga') && Date.now() - (S.feesAt || 0) > 20000) { S.feesAt = Date.now(); refresh('fees', 'notices').then(() => { if (S.tab === 'fees') render(); }).catch(() => {}); }
    },
    goRekod() { S.tab = 'rekod'; S.rekod = 'hadir'; render(); window.scrollTo(0, 0); },
    kidAdd(el) {
      const box = $('#kidRows'); if (!box) return;
      const n = box.querySelectorAll('.kid-in').length; if (n >= 8) { toast('Maksimum 8 anak.', true); return; }
      box.insertAdjacentHTML('beforeend', kidRow(n + 1)); box.lastElementChild.querySelector('input')?.focus();
    },
    addChildSheet() {
      openSheet('Tambah anak', `<p class="s" style="margin:0 0 10px">Tulis nama penuh anak seperti dalam sijil lahir. Jika nama sepadan dengan rekod pusat, anak terus dipautkan. Jika tidak, pihak pusat akan menyemak.</p>
        <form data-form="addChild">${kidRow(1).replace(' 1</span>', '</span>')}
          <label class="f"><span>Hubungan</span><select name="relationship"><option>Bapa</option><option>Ibu</option><option>Penjaga</option></select></label>
          <button class="btn block" type="submit" style="margin-top:12px">Hantar</button></form>`, { type: 'addChild' });
    },
    async linkOk(el) {
      if (await run(() => q(sb.rpc('approve_link', { p_request: el.dataset.id, p_student: el.dataset.sid })), 'Dipautkan')) { await refresh('linkreqs', 'guardians', 'students'); render(); }
    },
    async linkNo(el) {
      if (await run(() => q(sb.from('parent_link_requests').update({ status: 'ditolak' }).eq('id', el.dataset.id)), 'Permohonan ditolak')) { await refresh('linkreqs'); render(); }
    },
    linkPick(el) {
      const r = (S.d.linkreqs || []).find((x) => x.id === el.dataset.id); if (!r) return;
      const avail = S.d.students.filter((x) => x.status === 'aktif');
      openSheet('Pilih pelajar', `<p class="s" style="margin:0 0 10px">Permohonan: <b>${esc(r.child_name)}</b>${r.child_dob ? ` · lahir ${esc(fmtDate(r.child_dob, { day: 'numeric', month: 'long', year: 'numeric' }))}` : ''}</p>
        <form data-form="linkPick"><input type="hidden" name="req" value="${r.id}">
        <div class="f pick" style="margin-top:0"><span>Cari pelajar</span><input type="search" class="pick-q" placeholder="Taip nama pelajar" autocomplete="off" value="${esc(r.child_name.split(/\s+/)[0])}">
          <input type="hidden" name="student_id"><div class="pick-list" data-ids="${avail.map((x) => x.id).join(',')}"></div></div>
        <button class="btn block" type="submit" style="margin-top:12px">Pautkan</button></form>`, { type: 'linkPick' });
      const w = $('#sheet .pick'); if (w) pickFill(w);
    },
    authMode(el) { S.authMode = el.dataset.mode; S.notice = ''; renderAuth(); },
    async staffOk(el) {
      const p = byId(S.d.profiles, el.dataset.id);
      if (!confirm(`Luluskan ${p?.full_name || p?.email} sebagai ${titleOf(p?.gender)}? Rekod guru akan dicipta dan dipautkan.`)) return;
      if (await run(() => q(sb.rpc('approve_staff', { target: el.dataset.id, p_role: 'ustaz' })), 'Diluluskan. Rekod guru dicipta dan dipautkan.')) { await refresh('profiles', 'teachers'); render(); }
    },
    async staffNo(el) {
      if (!confirm('Tolak permohonan ini? Akaun kekal tetapi tiada akses ke sistem pusat. Anda boleh memadamnya kemudian.')) return;
      if (await run(() => q(sb.rpc('reject_staff', { target: el.dataset.id })), 'Permohonan ditolak')) { await refresh('profiles'); render(); }
    },
    userTab(el) { S.userTab = el.dataset.t; S.userSearch = ''; render(); },
    roleSheet(el) {
      const p = byId(S.d.profiles, el.dataset.id); if (!p) return;
      openSheet('Tukar peranan', `<p class="s" style="margin:0 0 4px"><b>${esc(p.full_name || p.email || '')}</b></p>
        <p class="s" style="margin:0 0 12px">Peranan sekarang: <b>${esc(ROLE[p.role] || p.role)}</b></p>
        <div class="role-pick">${Object.entries(ROLE).filter(([k]) => k !== p.role).map(([k, v]) => `<button class="btn ghost block" data-act="roleSet" data-id="${p.id}" data-role="${k}">Tukar kepada ${esc(v)}</button>`).join('')}</div>`, { type: 'role' });
    },
    async roleSet(el) {
      const uid = el.dataset.id; const role = el.dataset.role; const p = byId(S.d.profiles, uid);
      if (!confirm(`Tukar peranan ${p?.full_name || p?.email || 'pengguna ini'} daripada ${ROLE[p?.role] || p?.role} kepada ${ROLE[role]}?`)) return;
      if (await run(() => q(sb.rpc('set_user_role', { target: uid, new_role: role })), role === 'ustaz' ? 'Peranan dikemas kini. Rekod guru dicipta dan dipautkan.' : 'Peranan dikemas kini')) { closeSheet(); S.userTab = role; await refresh('profiles', 'teachers'); render(); }
    },
    close() { closeSheet(); },
    kioskOpen() { S.kiosk = true; closeSheet(); render(); },
    kMode(el) { kSetMode(el.dataset.m); },
    tattEdit(el) { tattSheet(el.dataset.tid); },
    async tattDel(el) {
      if (!confirm('Padam rekod kehadiran guru ini? Tindakan ini tidak boleh dibatalkan.')) return;
      if (await run(() => q(sb.from('teacher_attendance').delete().eq('id', el.dataset.id)), 'Rekod kehadiran dipadam')) { await refresh('tatt', 'tattToday'); closeSheet(); render(); }
    },
    async kioskExit() {
      stopKiosk(); S.kiosk = false; S.tab = 'guru';
      await refresh('tatt', 'tattToday'); render(); window.scrollTo(0, 0);
    },
    async guruDay(el) {
      const n = +el.dataset.n;
      const cur = S.guruDate || klDay();
      const d = parseDate(cur); d.setDate(d.getDate() + n);
      let next = n === 0 ? klDay() : isoDate(d);
      if (next > klDay()) next = klDay();
      const monthChanged = next.slice(0, 7) !== cur.slice(0, 7);
      S.guruDate = next;
      if (monthChanged) await refresh('tatt');
      render();
    },
    teacher(el) { teacherSheet(el.dataset.id); },
    enroll(el) { startEnroll(el.dataset.id); },
    enrollStu(el) { stopCamera(); startEnroll(el.dataset.id, 'student'); },
    enrollSkip() { stopCamera(); if (!enrollNext()) { closeSheet(); render(); } },
    enrollClass() {
      const ids = S.d.students.filter((x) => x.status === 'aktif' && (!S.attHalaqah || inClass(x, S.attHalaqah)) && !hasFace(x.id))
        .sort((a, b) => a.full_name.localeCompare(b.full_name)).map((x) => x.id);
      if (!ids.length) { toast('Semua pelajar sudah didaftar muka.'); return; }
      S.consentKeep = false;
      startEnroll(ids.shift(), 'student', ids);
    },
    async delSFaces(el) {
      if (!confirm('Padam data muka pelajar ini?')) return;
      if (await run(() => q(sb.from('student_faces').delete().eq('student_id', el.dataset.id)), 'Data muka dipadam')) { await refresh('sfaces'); refreshSheet(); }
    },
    pendList() {
      const list = pendingReads(S.attDate, S.attHalaqah);
      openSheet('Belum direkod bacaan', `<p class="s" style="margin:0 0 8px">${list.length} pelajar hadir pada ${esc(fmtDate(S.attDate))} tetapi belum ada rekod bacaan.</p>
        <div class="panel">${list.map((x) => `<div class="row"><div class="grow"><div class="t">${esc(x.full_name)}</div><div class="s">${esc(classNames(x))}</div></div><button class="btn sm" data-act="quickRec" data-id="${x.id}">Rekod</button></div>`).join('') || '<p class="hint" style="padding:12px 0">Semua sudah direkod ✓</p>'}</div>`, { type: 'plain' });
    },
    quickRec(el) { if (S.sscan) SS.paused = true; if (S.sheet?.type === 'tfDay') S.qrHal = S.tfHal || ''; carryStudent(el.dataset.id); openQuickRec(el.dataset.id); },
    ssRecordToggle() { S.ssRecord = S.ssRecord === false; const b = $('[data-act=ssRecordToggle]'); if (b) { b.classList.toggle('on', S.ssRecord); b.setAttribute('aria-pressed', String(S.ssRecord)); b.textContent = S.ssRecord ? '✓ Buka rekod bacaan selepas imbas' : 'Kehadiran sahaja'; } },
    faceSearch() {
      S.attDate = today();
      if (S.tab === 'students' && S.stuClass && S.stuClass !== 'none') S.attHalaqah = S.stuClass; else pickClass();
      if (!S.d.sfaces.length) { toast('Belum ada pelajar yang didaftar muka. Daftar muka di Kehadiran → Daftar muka.', true); return; }
      S.sscan = true; SS.recent = []; closeSheet(); render();
    },
    sscanOpen() { S.sscan = true; SS.recent = []; closeSheet(); render(); },
    sscanFlip() { S.camFacing = S.camFacing === 'environment' ? 'user' : 'environment'; stopSScan(); renderSScan(); },
    sscanExit() { stopSScan(); S.sscan = false; render(); window.scrollTo(0, 0); },
    async enrollShot(el) {
      if (!enroll) return;
      if (!$('#consent')?.checked) { toast(enroll.kind === 'student' ? 'Tandakan kebenaran ibu bapa dahulu.' : 'Tandakan persetujuan guru dahulu.', true); return; }
      const m = $('#eMsg');
      el.disabled = true; m.textContent = 'Mengimbas…';
      let r;
      try { r = await scanFace($('#eVideo')); } catch (e) { r = { n: 0 }; console.error(e); }
      if (!enroll) return;
      if (!r.desc) {
        m.textContent = r.n > 1 ? 'Lebih daripada satu muka dikesan. Seorang sahaja.' : r.far ? 'Dekatkan muka ke kamera.' : 'Muka tidak dikesan. Pastikan cahaya cukup dan cuba lagi.';
        el.disabled = false; return;
      }
      if (enroll.samples.length && fdist(enroll.samples[0], r.desc) > 0.6) {
        m.textContent = 'Sampel ini tidak sepadan dengan sampel pertama. Pastikan orang yang sama, kemudian cuba lagi.';
        el.disabled = false; return;
      }
      enroll.samples.push(r.desc);
      document.querySelectorAll('#eDots i').forEach((d, i) => d.classList.toggle('on', i < enroll.samples.length));
      if (enroll.samples.length < ENROLL_N) {
        m.textContent = `Sampel ${enroll.samples.length} diambil. ${enroll.samples.length === 1 ? 'Toleh sedikit ke kiri' : 'Toleh sedikit ke kanan'}, kemudian tekan lagi.`;
        el.disabled = false; return;
      }
      m.textContent = 'Menyimpan…';
      const { id, kind } = enroll;
      const consent = new Date().toISOString();
      const stu = kind === 'student';
      const tbl = stu ? 'student_faces' : 'teacher_faces', col = stu ? 'student_id' : 'teacher_id';
      const rows = enroll.samples.map((d) => ({ [col]: id, descriptor: d, consent_at: consent }));
      const ok = kind === 'self'
        ? await run(() => q(sb.rpc('teacher_self_face', { p_action: 'daftar', p_data: enroll.samples.map((d) => Array.from(d)) })), 'Muka anda didaftarkan. Kini boleh imbas masuk dan keluar.')
        : await run(async () => {
          await q(sb.from(tbl).delete().eq(col, id));
          await q(sb.from(tbl).insert(rows));
        }, stu ? `Muka ${stuName(id)} didaftarkan` : 'Muka guru didaftarkan');
      if (ok) {
        if (stu) S.consentKeep = true;
        await refresh(stu ? 'sfaces' : 'tfaces');
        if (stu && enrollNext()) { render(); return; }
        const fromQueue = !!enroll?.queue;
        stopCamera(); closeSheet(); render();
        if (stu && !fromQueue) openSheet(stuName(id), studentSheetHtml(id), { type: 'student', id });
      } else { el.disabled = false; m.textContent = 'Gagal menyimpan. Cuba lagi.'; }
    },
    async delFaces(el) {
      if (!confirm('Padam data muka guru ini? Guru perlu didaftar semula sebelum boleh mengimbas.')) return;
      if (await run(() => q(sb.from('teacher_faces').delete().eq('teacher_id', el.dataset.id)), 'Data muka dipadam')) { await refresh('tfaces'); teacherSheet(el.dataset.id); render(); }
    },
    async delTeacher(el) {
      const t = byId(S.d.teachers, el.dataset.id);
      if (!confirm(`Padam ${t?.full_name || 'guru ini'}? Data muka dan semua rekod kehadirannya akan turut dipadam.`)) return;
      if (await run(() => q(sb.from('teachers').delete().eq('id', el.dataset.id)), 'Guru dipadam')) { await refresh('teachers', 'tfaces', 'tatt', 'tattToday'); closeSheet(); render(); }
    },
    async demo(el) {
      const d = (cfg.DEMO || [])[+el.dataset.i];
      if (!d) return;
      const f = $('form[data-form=auth]');
      if (f) { f.email.value = d.email; f.password.value = d.password; }
      document.querySelectorAll('[data-act=demo]').forEach((b) => { b.disabled = true; });
      el.textContent = 'Sedang masuk…';
      const { error } = await sb.auth.signInWithPassword({ email: d.email, password: d.password });
      if (error) { toast(friendly(error), true); renderAuth(); }
    },
    child(el) { S.childId = el.dataset.id; render(); },
    recTab(el) { S.rekod = el.dataset.r; render(); },
    recCat(el) { setRecCat(el.dataset.c); },
    nav(el) { S.tab = el.dataset.tab; if (el.dataset.r) S.rekod = el.dataset.r; S.navOpen = false; render(); window.scrollTo(0, 0); },
    halEdit(el) { const h = claimHal(el.dataset.id); if (h) openSheet(h.name, halaqahForm(h), { type: 'halaqah', id: h.id }); },
    async claimMonth(el) { S.claimMonth = shiftMonth(S.claimMonth || monthStart(), Number(el.dataset.n)); await refresh('claims'); render(); },
    claimTeacher(el) { claimTeacherSheet(el.dataset.id); },
    async claimDel(el) {
      if (!confirm('Padam tuntutan ini?')) return;
      if (await run(() => q(sb.from('teacher_claims').delete().eq('id', el.dataset.id)), 'Tuntutan dipadam')) { await refresh('claims'); render(); if (S.sheet?.type === 'claimTeacher') claimTeacherSheet(S.sheet.id); }
    },
    async selfClock(el) {
      const a = el.dataset.a;
      if (a === 'keluar' && !confirm('Sahkan anda mahu pulang sekarang?')) return;
      el.disabled = true; const label = el.innerHTML; el.textContent = 'Menyemak lokasi…';
      try {
        let pos = null;
        if (centreSet()) pos = await getPos();
        const { data, error } = await sb.rpc('teacher_self_clock', { p_action: a, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_acc: pos?.acc ?? null });
        if (error) throw error;
        if (data && data.ok === false) {
          el.disabled = false; el.innerHTML = label;
          const why = data.reason === 'jauh' ? `Anda berada kira-kira ${fmtDist(data.distance)} dari pusat. Kehadiran hanya boleh disahkan dalam lingkungan ${fmtDist(data.radius)} dari pusat.`
            : data.reason === 'kurang_tepat' ? `Lokasi telefon kurang tepat (±${fmtDist(data.accuracy)}). Hidupkan GPS / Lokasi, keluar ke kawasan terbuka sebentar, kemudian cuba lagi.`
            : 'Lokasi telefon diperlukan. Benarkan akses lokasi untuk laman ini, kemudian cuba lagi.';
          toast(why, true); return;
        }
        await refresh('tattToday', 'myatt');
        if (data.action === 'masuk') {
          toast(`Kehadiran disahkan. Masuk ${klClock(data.at)}.`);
          try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch { /* abaikan */ }
          render(); scheduleClaimReminder();
        } else if (data.action === 'keluar') {
          toast(`Pulang ${klClock(data.at)}. Sila isi tuntutan hari ini.`);
          render(); if (!claimedToday()) claimNowSheet();
        } else { toast('Kehadiran hari ini sudah disahkan.'); render(); }
      } catch (e) { fail(e); el.disabled = false; el.innerHTML = label; }
    },
    claimNow() { claimNowSheet(); },
    tfDay(el) { S.tfHal = S.attHalaqah || ''; tahfizDaySheet(el.dataset.id); },
    rptDay(el) { const n = Number(el.dataset.n); const d = shiftDay(S.rptDate || today(), n); S.rptDate = d > today() ? today() : d; render(); },
    tfDayHome(el) { S.attDate = today(); S.tfHal = el.dataset.h || ''; tahfizDaySheet(el.dataset.id, today(), S.tfHal); },
    tfRec(el) {
      const sid = el.dataset.id; const k = el.dataset.k; const date = S.attDate || today();
      const r = S.d.hafazan.find((h) => h.student_id === sid && h.recorded_on === date && h.kind === k);
      if (r) { hafEditSheet(r); return; }
      S.recCat = 'tahfiz'; S.tfKind = k; S.qrHal = S.tfHal || ''; carryStudent(sid); openQuickRec(sid);
    },
    hafEdit(el) { const h = byId(S.d.hafazan, el.dataset.id) || Object.values(S.stuHaf || {}).flat().find((x) => x.id === el.dataset.id); if (h) hafEditSheet(h); },
    async hafDel(el) {
      if (!confirm('Padam rekod bacaan ini? Tindakan ini tidak boleh dibatalkan.')) return;
      if (await run(() => q(sb.from('hafazan_records').delete().eq('id', el.dataset.id)), 'Rekod bacaan dipadam')) { S.stuHaf = {}; await refresh('hafazan'); closeSheet(); render(); }
    },
    async progSet(el) {
      const t = byId(S.d.teachers, el.dataset.id); if (!t) return;
      const k = el.dataset.c; const cur = t.programs || [];
      const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k].sort((a, b) => Object.keys(CAT).indexOf(a) - Object.keys(CAT).indexOf(b));
      if (await run(() => q(sb.from('teachers').update({ programs: next.length ? next : null }).eq('id', t.id)), `Program ${honor(t.full_name, t.gender)} dikemas kini`)) { await refresh('teachers'); render(); }
    },
    notifOpen() { notifSheet(); },
    notifGo(el) { closeSheet(); S.tab = el.dataset.tab; render(); window.scrollTo(0, 0); },
    qrPaid() {
      const kids = myKids(); const c = currentChild();
      const owe = S.d.fees.filter((f) => f.status === 'belum_bayar' && !isPendingFee(f) && Number(f.amount) > 0 && kids.some((k) => k.id === f.student_id))
        .sort((a, b) => stuName(a.student_id).localeCompare(stuName(b.student_id)) || a.period.localeCompare(b.period));
      if (!owe.length) { toast('Tiada yuran tertunggak untuk dilaporkan.'); return; }
      openSheet('Saya sudah bayar', `<form data-form="qrPaid">
          <p class="s" style="margin:0 0 8px">Tandakan yuran yang anda sudah bayar melalui QR DuitNow:</p>
          <div class="qr-fees">${owe.map((f) => `<label class="qr-fee"><input type="checkbox" name="fee" value="${f.id}" data-amt="${Number(f.amount)}"${!c || !owe.some((x) => x.student_id === c.id) || f.student_id === c.id ? ' checked' : ''}><span><b>${esc(stuName(f.student_id).split(' ').slice(0, 3).join(' '))}</b> · ${esc(feeLabel(f))}</span><b class="num">${rm(f.amount)}</b></label>`).join('')}</div>
          <div class="claim-total">Jumlah dibayar <b id="qrTotal">-</b></div>
          <div class="two"><label class="f"><span>Tarikh bayar</span><input type="date" name="paid_on" value="${today()}" max="${today()}" required></label>
          <label class="f"><span>No. rujukan (pilihan)</span><input name="reference" maxlength="60" data-noupper placeholder="dari resit bank"></label></div>
          <label class="f"><span>Gambar resit / tangkapan skrin <b style="color:var(--red)">(wajib)</b></span><input type="file" name="receipt" accept="image/*,application/pdf" required></label>
          <p class="hint">Pihak pusat akan menyemak bayaran dan mengesahkannya. Status yuran bertukar kepada <b>Dibayar</b> selepas disahkan.</p>
          <button class="btn block" type="submit" style="margin-top:10px">Hantar kepada pusat</button></form>`, { type: 'qrPaid' });
      const upd = () => { const t = [...document.querySelectorAll('.qr-fee input:checked')].reduce((a, i) => a + Number(i.dataset.amt), 0); const el = $('#qrTotal'); if (el) el.textContent = rm(t); };
      document.querySelectorAll('.qr-fee input').forEach((i) => i.addEventListener('change', upd)); upd();
    },
    async noticeReceipt(el) {
      const n = (S.d.notices || []).find((x) => x.id === el.dataset.id); if (!n?.receipt_path) return;
      const w = window.open('', '_blank');
      const { data, error } = await sb.storage.from('resit').createSignedUrl(n.receipt_path, 600);
      if (error || !data?.signedUrl) { if (w) w.close(); fail(error || new Error('Resit tidak dapat dibuka.')); return; }
      if (w) w.location.href = data.signedUrl; else location.href = data.signedUrl;
    },
    async noticeOk(el) {
      const n = (S.d.notices || []).find((x) => x.id === el.dataset.id); if (!n) return;
      if (!confirm(`Sahkan bayaran ${rm(n.amount)}? Pastikan wang sudah masuk ke akaun bank pusat. Yuran berkaitan akan ditanda dibayar.`)) return;
      if (await run(() => q(sb.rpc('decide_payment_notice', { p_id: n.id, p_approve: true })), 'Bayaran disahkan. Yuran ditanda dibayar.')) { await refresh('notices', 'fees'); render(); }
    },
    async noticeNo(el) {
      const n = (S.d.notices || []).find((x) => x.id === el.dataset.id); if (!n) return;
      const note = prompt('Sebab ditolak (akan dilihat oleh ibu bapa), cth. "Wang belum diterima":', 'Wang belum diterima dalam akaun pusat');
      if (note === null) return;
      if (await run(() => q(sb.rpc('decide_payment_notice', { p_id: n.id, p_approve: false, p_note: note })), 'Notis bayaran ditolak')) { await refresh('notices'); render(); }
    },
    async qrToggle() {
      const on = qrOn();
      if (on && !confirm('Matikan bayaran QR DuitNow di portal ibu bapa?')) return;
      const data = { ...(S.d.tetapan || {}), qr_pay: !on };
      if (await run(() => q(sb.from('site_content').upsert({ key: 'tetapan', data, updated_at: new Date().toISOString() })), on ? 'QR dimatikan' : 'QR dihidupkan')) { await refresh('tetapan'); render(); }
    },

    async myAttMon(el) {
      const cur = klDay().slice(0, 7) + '-01';
      const m = shiftMonth(S.myAttMonth || cur, Number(el.dataset.n));
      if (m > cur) return;
      S.myAttMonth = m; await refresh('myatt'); render();
    },
    async centreSet(el) {
      if (!confirm('Pastikan anda sedang berada di pusat sekarang. Lokasi telefon ini akan dijadikan lokasi pusat. Teruskan?')) return;
      el.disabled = true; const label = el.textContent; el.textContent = 'Mengesan lokasi…';
      try {
        const p = await getPos();
        if (p.acc > 100) { toast(`Lokasi kurang tepat (±${fmtDist(p.acc)}). Hidupkan GPS dan cuba lagi di kawasan terbuka di pusat.`, true); return; }
        const data = { ...(S.d.tetapan || {}), centre_lat: Number(p.lat.toFixed(6)), centre_lng: Number(p.lng.toFixed(6)), centre_radius: Number(S.d.tetapan?.centre_radius || 150) };
        if (await run(() => q(sb.from('site_content').upsert({ key: 'tetapan', data, updated_at: new Date().toISOString() })), `Lokasi pusat disimpan (ketepatan ±${fmtDist(p.acc)})`)) { await refresh('tetapan'); render(); }
      } catch (e) { fail(e); } finally { el.disabled = false; el.textContent = label; }
    },
    async centreRadius(el) {
      const data = { ...(S.d.tetapan || {}), centre_radius: Number(el.dataset.m) };
      if (await run(() => q(sb.from('site_content').upsert({ key: 'tetapan', data, updated_at: new Date().toISOString() })), `Jarak dibenarkan: ${el.dataset.m} m`)) { await refresh('tetapan'); render(); }
    },
    async setGender(el) {
      if (await run(() => q(sb.rpc('teacher_set_gender', { p_gender: el.dataset.g })), `Panggilan ditetapkan: ${titleOf(el.dataset.g)}`)) { await refresh('teachers'); render(); }
    },
    selfEnroll() { const t = myTeacher(); if (t) startEnroll(t.id, 'self'); },
    selfScan(el) { openSelfScan(el.dataset.m); },
    async claimApprove(el) {
      if (await run(() => q(sb.from('teacher_claims').update({ status: 'belum', reviewed_at: new Date().toISOString() }).eq('id', el.dataset.id).eq('status', 'menunggu')), 'Tuntutan diluluskan')) { await refresh('claims'); render(); }
    },
    async claimReject(el) {
      if (!confirm('Tolak tuntutan ini?')) return;
      if (await run(() => q(sb.from('teacher_claims').update({ status: 'ditolak', reviewed_at: new Date().toISOString() }).eq('id', el.dataset.id).eq('status', 'menunggu')), 'Tuntutan ditolak')) { await refresh('claims'); render(); }
    },
    async claimApproveAll() {
      const ids = S.d.claims.filter((c) => c.status === 'menunggu').map((c) => c.id);
      if (!ids.length || !confirm(`Luluskan ${ids.length} tuntutan?`)) return;
      if (await run(() => q(sb.from('teacher_claims').update({ status: 'belum', reviewed_at: new Date().toISOString() }).in('id', ids).eq('status', 'menunggu')), `${ids.length} tuntutan diluluskan`)) { await refresh('claims'); render(); }
    },
    async claimPay(el) {
      const ids = S.d.claims.filter((c) => c.teacher_id === el.dataset.id && c.status === 'belum').map((c) => c.id);
      if (!ids.length || !confirm(`Tandakan ${ids.length} tuntutan sebagai dibayar?`)) return;
      if (await run(() => q(sb.from('teacher_claims').update({ status: 'dibayar', paid_on: today() }).in('id', ids)), 'Ditandakan dibayar')) { await refresh('claims'); render(); claimTeacherSheet(el.dataset.id); }
    },
    siteAddP() { siteEdit((d) => { d.programs.push(siteBlank()); S.siteOpen = d.programs.length - 1; }); },
    siteDelP(el) { if (!confirm('Padam program ini dari halaman iklan?')) return; siteEdit((d) => { d.programs.splice(Number(el.dataset.i), 1); S.siteOpen = null; }); },
    siteMove(el) { siteEdit((d) => { const i = Number(el.dataset.i), j = i + Number(el.dataset.n); if (j < 0 || j >= d.programs.length) return; [d.programs[i], d.programs[j]] = [d.programs[j], d.programs[i]]; S.siteOpen = j; }); },
    siteImgDel(el) { siteEdit((d) => { d.programs[Number(el.dataset.i)].image = ''; S.siteOpen = Number(el.dataset.i); }); },
    galYt() {
      const u = prompt('Tampal link video YouTube (cth: https://youtu.be/...)');
      if (!u) return;
      if (!ytId(u)) { toast('Link YouTube tidak sah.', true); return; }
      siteEdit((d) => { (d.gallery ||= []).push({ type: 'youtube', url: u.trim(), caption: '' }); });
    },
    galDel(el) { if (!confirm('Buang item ini daripada galeri?')) return; siteEdit((d) => { d.gallery.splice(Number(el.dataset.i), 1); }); },
    galMove(el) { siteEdit((d) => { const i = Number(el.dataset.i), j = i + Number(el.dataset.n); if (j < 0 || j >= d.gallery.length) return; [d.gallery[i], d.gallery[j]] = [d.gallery[j], d.gallery[i]]; }); },
    siteAddF() { siteEdit((d) => { d.faq.push({ q: '', a: '' }); }); },
    siteDelF(el) { siteEdit((d) => { d.faq.splice(Number(el.dataset.i), 1); }); },
    siteReset() { if (!confirm('Buang semua perubahan yang belum disimpan?')) return; S.siteDraft = null; S.siteOpen = null; render(); },
    async siteCopy() { try { await navigator.clipboard.writeText(SITE_URL); toast('Link disalin'); } catch { prompt('Salin link ini:', SITE_URL); } },
    attPick(el) { if (el.dataset.go) { S.tab = 'rekod'; S.rekod = 'hadir'; S.attDate = el.dataset.d || today(); const hh = byId(S.d.halaqah, el.dataset.v); if (hh) S.attProg = hh.category || S.attProg; window.scrollTo(0, 0); } S.attHalaqah = el.dataset.v; S.attSearch = ''; localSet('af_lastClass', S.attHalaqah); const h = byId(S.d.halaqah, S.attHalaqah); if (h) localSet('af_lastClass_' + (h.category || 'mengaji'), h.id); render(); },
    attProg(el) { if (S.attProg === el.dataset.c) return; S.attProg = el.dataset.c; S.attSearch = ''; const f = progClasses(S.attProg); const last = localGet('af_lastClass_' + S.attProg); S.attHalaqah = (last && f.some((h) => h.id === last) ? last : f[0]?.id) || ''; render(); },
    stuClass(el) { S.stuClass = el.dataset.v; render(); },
    dashK(el) { S.dashK = el.dataset.k; render(); },
    dashC(el) { S.dashC = el.dataset.k; render(); },
    navOpen() { S.navOpen = true; $('.sshell')?.classList.add('nav-open'); },
    navClose() { S.navOpen = false; $('.sshell')?.classList.remove('nav-open'); },
    classAtt(el) { S.tab = 'rekod'; S.rekod = 'hadir'; S.attHalaqah = el.dataset.id; localSet('af_lastClass', el.dataset.id); render(); window.scrollTo(0, 0); },
    async reload() { await bootData(); },
    async logout() {
      if (isKiosk() && !confirm('Log keluar peranti kiosk ini?')) return;
      stopKiosk(); S.kiosk = false; stopSScan(); S.sscan = false;
      S.stuHaf = {};
      await sb.auth.signOut();
      S.user = null; S.profile = null; S.d = { students: [], sc: [], halaqah: [], guardians: [], profiles: [], juz: [], attendance: [], hafazan: [], fees: [], feesWaived: [], myatt: [], notices: [], feeskips: [], ann: [], teachers: [], tfaces: [], tatt: [], tattToday: [], claims: [], site: null, sfaces: [], tetapan: {}, tclasses: [] };
      S.tab = 'home'; closeSheet(); render();
    },
    async install() { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); },

    async student(el) {
      const id = el.dataset.id;
      openSheet(stuName(id), studentSheetHtml(id), { type: 'student', id });
      await loadStudentHafazan(id);
      if (S.sheet?.type === 'student' && S.sheet.id === id) refreshSheet();
    },
    newStudent() { openSheet('Pelajar baharu', studentForm(null)); },
    editStudent(el) { const s = byId(S.d.students, el.dataset.id); openSheet('Sunting pelajar', studentForm(s)); },
    async delStudent(el) {
      const id = el.dataset.id;
      if (!confirm(`Padam ${stuName(id)}? Semua rekod hafazan, kehadiran dan yuran pelajar ini akan turut dipadam.`)) return;
      if (await run(() => q(sb.from('students').delete().eq('id', id)), 'Pelajar dipadam')) {
        await refresh('students', 'guardians', 'attendance', 'hafazan', 'fees');
        closeSheet(); render();
      }
    },
    async juz(el) {
      const sid = el.dataset.sid; const n = +el.dataset.juz;
      const cur = JI[sid]?.[n];
      let ok;
      if (!cur) ok = await run(() => q(sb.from('juz_progress').upsert({ student_id: sid, juz: n, status: 'sedang', updated_at: new Date().toISOString() })));
      else if (cur === 'sedang') ok = await run(() => q(sb.from('juz_progress').upsert({ student_id: sid, juz: n, status: 'selesai', updated_at: new Date().toISOString() })));
      else ok = await run(() => q(sb.from('juz_progress').delete().eq('student_id', sid).eq('juz', n)));
      if (ok) { await refresh('juz'); refreshSheet(); }
    },
    async userDel(el) {
      const p = byId(S.d.profiles, el.dataset.id);
      if (!p) return;
      const kids = S.d.guardians.filter((g) => g.guardian_id === p.id).length;
      const teacher = S.d.teachers.find((t) => t.profile_id === p.id);
      const notes = [kids ? `pautan kepada ${kids} anak akan terputus` : '', teacher ? `pautan ke rekod guru ${teacher.full_name} akan terputus (rekod guru, kehadiran dan tuntutan kekal)` : ''].filter(Boolean);
      if (!confirm(`Padam akaun ${p.full_name || p.email} (${ROLE[p.role] || p.role})?\n\nLog masuk akan dibuang${notes.length ? ', ' + notes.join(', ') : ''}. Rekod pelajar kekal. Tindakan ini tidak boleh dibatalkan.`)) return;
      if (await run(() => q(sb.rpc('admin_delete_user', { target: p.id })), 'Akaun dipadam')) {
        await refresh('profiles', 'guardians', 'teachers'); render();
      }
    },
    parentEdit(el) { parentSheet(el.dataset.id); },
    async parentDel(el) {
      const p = byId(S.d.profiles, el.dataset.id);
      if (!p) return;
      const kids = S.d.guardians.filter((g) => g.guardian_id === p.id).length;
      if (!confirm(`Padam akaun ${p.full_name || p.email}?\n\nLog masuk akan dibuang${kids ? ` dan pautan kepada ${kids} anak terputus` : ''}. Rekod anak kekal. Tindakan ini tidak boleh dibatalkan.`)) return;
      if (await run(() => q(sb.rpc('admin_delete_parent', { target: p.id })), 'Akaun ibu bapa dipadam')) {
        if (S.sheet?.type === 'parent') closeSheet();
        await refresh('profiles', 'guardians'); render();
      }
    },
    async parentUnlink(el) {
      if (!confirm('Buang pautan anak ini daripada ibu bapa?')) return;
      if (await run(() => q(sb.from('student_guardians').delete().eq('student_id', el.dataset.sid).eq('guardian_id', el.dataset.gid)), 'Pautan dibuang')) {
        await refresh('guardians'); parentSheet(el.dataset.gid); render();
      }
    },
    async rmGuardian(el) {
      if (!confirm('Buang pautan ibu bapa ini daripada pelajar?')) return;
      if (await run(() => q(sb.from('student_guardians').delete().eq('student_id', el.dataset.sid).eq('guardian_id', el.dataset.gid)), 'Pautan dibuang')) {
        await refresh('guardians'); refreshSheet();
      }
    },

    async att(el) {
      const sid = el.dataset.sid; const date = S.attDate;
      const hid = attHid(sid, date);
      const prev = attRow(sid, date, hid)?.halaqah_id === hid ? attOn(sid, date, hid) : null;
      // Tekan butang yang sama sekali lagi = batalkan tanda (kembali belum ditanda).
      const st = prev === el.dataset.st ? null : el.dataset.st;
      if (!(await setAtt(sid, date, st, hid))) return;
      render();
      toast(st ? `${stuName(sid)}: ${HADIR_LONG[st]}, disimpan` : `${stuName(sid)}: tanda dibatalkan`, false,
        async () => { if (await setAtt(sid, date, prev, hid)) { render(); toast(`${stuName(sid)}: dikembalikan`); } });
    },
    async attAll() {
      const rows = S.d.students.filter((s) => s.status === 'aktif' && (!S.attHalaqah || inClass(s, S.attHalaqah)))
        .map((s) => ({ s, hid: attHid(s.id, S.attDate) })).filter(({ s, hid }) => !S.d.attendance.some((a) => a.student_id === s.id && a.attended_on === S.attDate && (a.halaqah_id || null) === hid))
        .map(({ s, hid }) => ({ student_id: s.id, attended_on: S.attDate, status: 'hadir', halaqah_id: hid }));
      if (!rows.length) return;
      const date = S.attDate;
      if (await run(() => q(sb.from('attendance').upsert(rows, { onConflict: 'student_id,attended_on,halaqah_id' })))) {
        await loadAttendanceFor(date); render();
        toast(`${rows.length} pelajar ditandakan hadir`, false, async () => {
          if (await run(() => q(sb.from('attendance').delete().eq('attended_on', date).in('student_id', rows.map((r) => r.student_id)).in('halaqah_id', [...new Set(rows.map((r) => r.halaqah_id).filter(Boolean))])))) {
            await loadAttendanceFor(date); render(); toast('Tanda hadir beramai dibatalkan');
          }
        });
      }
    },

    feeMonth(el) { S.month = shiftMonth(S.month, +el.dataset.n); render(); },
    genFees() {
      const have = new Set([...S.d.fees, ...(S.d.feesWaived || [])].filter((x) => x.period === S.month && isMonthly(x)).map((x) => x.student_id));
      const todo = S.d.students.filter((s) => s.status === 'aktif' && !have.has(s.id));
      const feeOf = (s) => monthlyFeeOf(s);
      const withFee = todo.filter((s) => feeOf(s) != null);
      const noFee = todo.length - withFee.length;
      const total = sum(withFee, (s) => feeOf(s));
      openSheet('Jana yuran', `<p class="s">Yuran ${esc(fmtMonth(S.month))} akan dicipta untuk ${todo.length} pelajar aktif yang belum ada yuran bulan ini. Setiap pelajar dikenakan yuran bulanan kelasnya.</p>
        ${withFee.length ? `<div class="panel" style="margin:12px 0 0">${S.d.halaqah.filter((h) => h.monthly_fee != null && withFee.some((s) => inClass(s, h.id)))
          .map((h) => { const n = withFee.filter((s) => inClass(s, h.id)).length; return `<div class="row"><div class="grow"><div class="t">${esc(h.name)}</div><div class="s">${n} pelajar x ${rm(h.monthly_fee)}</div></div><div class="right t num">${rm(n * h.monthly_fee)}</div></div>`; }).join('')}
          <div class="row"><div class="grow t">Jumlah</div><div class="right t num">${rm(total)}</div></div></div>` : ''}
        <form data-form="genFees">
        ${noFee ? `<label class="f"><span>Yuran untuk ${noFee} pelajar tanpa kelas atau tanpa yuran kelas (RM)</span>
          <input name="amount" type="number" inputmode="decimal" min="0" step="0.01" required value="${esc(localGet('fee_amount') || '')}"></label>` : ''}
        ${(() => { const pl = feePlan(0).filter((r) => r.discount); return pl.length ? `<p class="hint">Diskaun adik-beradik ${rm(sibDisc())} akan diberi kepada ${pl.length} pelajar (jumlah ${rm(sum(pl, (r) => r.discount))}).</p>` : ''; })()}
        <button class="btn block" type="submit">Jana ${todo.length} yuran</button></form>`);
    },
    feeReceipt(el) { openReceipt(el.dataset.id); },
    receiptPrint() {
      const box = $('#receiptBox'); if (!box) return;
      const css = [...document.styleSheets].map((ss) => { try { return [...ss.cssRules].filter((r) => /receipt|rc-/.test(r.cssText)).map((r) => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
      const w = window.open('', '_blank');
      if (!w) { window.print(); return; }
      w.document.write(`<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>Resit ${esc(box.querySelector('.rc-dl dd')?.textContent || '')}</title><base href="${location.origin}/"><style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:24px;color:#111;background:#fff}${css}.receipt{max-width:520px;margin:0 auto;background:#fff!important;color:#111!important;border:1px solid #ccc}</style></head><body>${box.outerHTML}<script>window.onload=()=>{setTimeout(()=>window.print(),300)}<\/script></body></html>`);
      w.document.close();
    },
    remindStart() { S.remindI = 0; S.remindDone = 0; remindStep(); },
    remindNext(el) { S.remindOpened = false; if (el.dataset.sent) S.remindDone++; S.remindI++; remindStep(); },
    async feeRemindAll() {
      if (onlinePay() && isAdmin()) { toast('Menyediakan pautan bayaran…'); await ensurePayTokens(false); }
      const fams = families();
      const extra = S.d.students.filter((x) => x.status !== 'aktif').map((x) => [x]);
      const rows = [...fams, ...extra].map((g) => ({ g, t: remindText(g), l: remindLink(g) })).filter((r) => r.t);
      const withPh = rows.filter((r) => r.l), noPh = rows.filter((r) => !r.l);
      const oweOf = (g) => sum(S.d.fees.filter((f) => f.status !== 'dibayar' && g.some((x) => x.id === f.student_id)), (f) => f.amount);
      S.remindQ = withPh.map((r) => ({ names: r.g.map((x) => x.full_name).join(', '), parent: parentName(r.g[0]) || 'Penjaga', owe: oweOf(r.g), link: r.l }));
      openSheet('Peringatan yuran WhatsApp', `${withPh.length ? `<button class="btn wa block" data-act="remindStart">${WA_ICON}Hantar kepada semua (${withPh.length} keluarga)</button>
        <p class="hint" style="margin:6px 0 12px">WhatsApp akan dibuka satu persatu. Selepas tekan Hantar dalam WhatsApp, kembali ke sini dan keluarga seterusnya sudah sedia.</p>` : ''}
        <p class="s">Atau tekan <b>WhatsApp</b> bagi setiap keluarga. Mesej siap ditulis dengan senarai yuran tertunggak${onlinePay() ? ' dan pautan bayaran online' : ''}; anda hanya tekan Hantar dalam WhatsApp.</p>
        ${withPh.length ? `<div class="panel" style="margin:12px 0 0">${withPh.map((r) => `<div class="row"><div class="grow"><div class="t">${esc(r.g.map((x) => x.full_name).join(', '))}</div><div class="s">${esc(parentName(r.g[0]) || 'Penjaga')} · tertunggak ${rm(oweOf(r.g))}</div></div>
          <a class="btn wa sm wa-remind-a" target="_blank" rel="noopener" href="${r.l}">${WA_ICON}WhatsApp</a></div>`).join('')}</div>` : ''}
        ${noPh.length ? `<h3 class="rep-h">Tiada no. telefon penjaga (${noPh.length})</h3><div class="panel" style="margin:6px 0 0">${noPh.map((r) => `<button class="row" data-act="editStudent" data-id="${r.g[0].id}"><div class="grow"><div class="t">${esc(r.g.map((x) => x.full_name).join(', '))}</div><div class="s">Tertunggak ${rm(oweOf(r.g))} · tekan untuk isi no. telefon</div></div><span aria-hidden="true">›</span></button>`).join('')}</div>` : ''}`);
    },
    async regFeeDel(el) {
      if (!confirm('Padam rekod yuran pendaftaran ini?')) return;
      if (await run(() => q(sb.from('fees').delete().eq('id', el.dataset.id)), 'Yuran pendaftaran dipadam')) { await refresh('fees'); refreshSheet(); }
    },
    async payOnline(el) {
      const kidIds = el.dataset.all ? myKids().map((k) => k.id) : [el.dataset.sid];
      const ids = el.dataset.fid ? [el.dataset.fid]
        : S.d.fees.filter((f) => kidIds.includes(f.student_id) && f.status !== 'dibayar' && Number(f.amount) > 0).map((f) => f.id);
      if (!ids.length) return;
      const ch = payChannels();
      if (ch.length === 1) return payStart(ids, ch[0], el);
      const total = sum(S.d.fees.filter((f) => ids.includes(f.id)), (f) => f.amount);
      S.payIds = ids;
      openSheet('Pilih cara bayar', `<p class="s" style="margin:0 0 12px">Jumlah: <b>${rm(total)}</b></p>
        <div class="role-pick">${ch.map((n) => `<button class="btn block ${n === ch[0] ? '' : 'ghost'}" data-act="payGo" data-ch="${n}">${esc(PAY_CH[n])}</button>`).join('')}</div>
        <p class="hint" style="margin:12px 0 0">Anda akan dibawa ke halaman selamat Bayarcash untuk melengkapkan bayaran.</p>`, { type: 'payPick' });
    },
    payGo(el) { if (S.payIds?.length) payStart(S.payIds, Number(el.dataset.ch), el); },
    async payCh(el) {
      const n = Number(el.dataset.ch); const cur = payChannels();
      const next = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n].sort((a, b) => [1, 6, 16, 12].indexOf(a) - [1, 6, 16, 12].indexOf(b));
      if (!next.length) { toast('Sekurang-kurangnya satu cara bayar mesti dibuka.', true); return; }
      const data = { ...(S.d.tetapan || {}), pay_channels: next };
      if (await run(() => q(sb.from('site_content').upsert({ key: 'tetapan', data, updated_at: new Date().toISOString() })), 'Cara bayar dikemas kini')) { await refresh('tetapan'); render(); }
    },
    async onlineToggle() {
      const on = !onlinePay();
      if (on && !confirm('Hidupkan bayaran online?\n\nPastikan anda sudah memasukkan BAYARCASH_TOKEN, BAYARCASH_SECRET dan BAYARCASH_PORTAL_KEY di Supabase. Ibu bapa akan nampak butang "Bayar online".')) return;
      const data = { ...(S.d.tetapan || {}), online_pay: on };
      if (await run(() => q(sb.from('site_content').upsert({ key: 'tetapan', data, updated_at: new Date().toISOString() })), on ? 'Bayaran online dihidupkan' : 'Bayaran online dimatikan')) { await refresh('tetapan'); render(); }
    },
    regGo() { S.parTab = 'pelajar'; S.regTab = 'belum'; S.tab = 'ibubapa'; render(); window.scrollTo(0, 0); },
    parTab(el) { S.parTab = el.dataset.t; render(); window.scrollTo(0, 0); },
    regTab(el) { S.regTab = el.dataset.t; render(); },
    regProg(el) { S.regProg = el.dataset.c; render(); },
    regCsv() {
      const { act, linked } = regCounts();
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const rows = act.slice().sort((a, b) => (classNames(a) || '').localeCompare(classNames(b) || '', 'ms', { numeric: true }) || a.full_name.localeCompare(b.full_name)).map((x) => {
        const g = (S.d.guardians || []).filter((y) => y.student_id === x.id).map((y) => byId(S.d.profiles, y.guardian_id));
        return [x.full_name, classNames(x), linked.has(x.id) ? 'Sudah daftar' : 'Belum daftar', g.map((p) => p?.full_name || p?.email).join('; '), g.map((p) => p?.phone).filter(Boolean).join('; '), x.parent_name || '', x.parent_phone || ''].map(q).join(',');
      });
      const csv = ['Nama pelajar', 'Kelas', 'Status pendaftaran ibu bapa', 'Akaun ibu bapa', 'Telefon akaun', 'Nama penjaga (rekod)', 'Telefon penjaga (rekod)'].map(q).join(',') + '\r\n' + rows.join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `Status pendaftaran ibu bapa ${today()}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      toast(`${rows.length} pelajar dimuat turun`);
    },
    feeTab(el) { S.feeTab = el.dataset.t; const b = $('#feeLists'); if (b) { render(); } },
    feeProg(el) { S.feeProg = el.dataset.c; render(); },
    feeCsv() {
      const feeM = S.d.fees.filter((f) => f.period === S.month);
      const { u, pd } = feeFiltered(feeM.filter((f) => f.status !== 'dibayar'), feeM.filter((f) => f.status === 'dibayar'));
      const list = S.feeTab === 'sudah' ? pd : u;
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [['Nama pelajar', 'Kelas', 'Perkara', 'Jumlah (RM)', 'Diskaun (RM)', 'Status', 'Tarikh bayar', 'Kaedah', 'No. resit', 'Penjaga', 'Telefon penjaga'].map(q).join(',')]
        .concat(list.map((f) => { const st = byId(S.d.students, f.student_id) || {}; return [st.full_name, classNames(st), feeLabel(f), Number(f.amount).toFixed(2), Number(f.discount || 0).toFixed(2),
          f.status === 'dibayar' ? 'Dibayar' : 'Belum dibayar', f.paid_on || '', f.status === 'dibayar' ? viaTxt(f) : '', f.status === 'dibayar' ? receiptNo(f) : '', parentName(st), st.parent_phone || ''].map(q).join(','); }));
      const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `Yuran ${fmtMonth(S.month)} - ${S.feeTab === 'sudah' ? 'sudah bayar' : 'belum bayar'}.csv`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      toast(`${list.length} rekod dimuat turun`);
    },
    feeEdit(el) {
      const f = byId(S.d.fees, el.dataset.id); if (!f) return;
      const base = Number(f.amount) + Number(f.discount || 0);
      const paid = f.status === 'dibayar';
      openSheet('Ubah yuran', `<p class="s" style="margin:0 0 10px"><b>${esc(stuName(f.student_id))}</b> · ${esc(feeLabel(f))}</p>
        <form data-form="feeEdit"><input type="hidden" name="id" value="${f.id}">
          <div class="two"><label class="f" style="margin-top:0"><span>Jenis</span><select name="fee_type">
            <option value="bulanan"${isMonthly(f) ? ' selected' : ''}>Yuran bulanan</option><option value="pendaftaran"${isMonthly(f) ? '' : ' selected'}>Yuran pendaftaran</option></select></label>
          <label class="f" style="margin-top:0"><span>Bulan</span><input type="month" name="period" required value="${esc(String(f.period).slice(0, 7))}"></label></div>
          <div class="two"><label class="f"><span>Jumlah asal (RM)</span><input name="base" id="feBase" type="number" inputmode="decimal" min="0" step="0.01" required value="${base.toFixed(2)}"></label>
          <label class="f"><span>Diskaun (RM)</span><input name="discount" id="feDisc" type="number" inputmode="decimal" min="0" step="0.01" value="${Number(f.discount || 0).toFixed(2)}"></label></div>
          <div class="claim-total">Perlu dibayar <b id="feNet">${rm(f.amount)}</b></div>
          <label class="f"><span>Catatan (pilihan)</span><input name="note" maxlength="120" value="${esc(f.note || '')}" placeholder="cth. Diskaun adik-beradik"></label>
          <div class="two"><label class="f"><span>Status</span><select name="status"><option value="belum_bayar"${paid ? '' : ' selected'}>Belum dibayar</option><option value="dibayar"${paid ? ' selected' : ''}>Dibayar</option></select></label>
          <label class="f"><span>Tarikh bayar</span><input type="date" name="paid_on" value="${esc(f.paid_on || '')}" max="${today()}"></label></div>
          <label class="f"><span>Cara bayar (jika dibayar)</span><select name="paid_via">${Object.entries(PAY_VIA).filter(([k]) => k !== 'online' || f.paid_via === 'online').map(([k, v]) => `<option value="${k}"${(f.paid_via || 'tunai') === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
          <button class="btn block" type="submit" style="margin-top:12px">Simpan perubahan</button></form>
        <button class="btn danger block" data-act="feeDel" data-id="${f.id}" style="margin-top:10px">Padam yuran ini</button>`, { type: 'feeEdit', id: f.id });
    },
    async feeDel(el) {
      const f = byId(S.d.fees, el.dataset.id);
      if (!confirm(`Padam ${f ? feeLabel(f) : 'yuran'} untuk ${f ? stuName(f.student_id) : 'pelajar ini'}? Tindakan ini tidak boleh dibatalkan.`)) return;
      if (await run(() => q(sb.from('fees').delete().eq('id', el.dataset.id)), 'Yuran dipadam. Sistem tidak akan menjananya semula.')) { await refresh('fees', 'feeskips'); closeSheet(); render(); }
    },
    feePay(el) {
      const f = byId([...S.d.fees, ...(S.d.feesWaived || [])], el.dataset.id); if (!f) return;
      const last = localGet('pay_via') === 'pindahan' ? 'pindahan' : 'tunai';
      openSheet('Tanda dibayar', `<p class="s" style="margin:0 0 4px"><b>${esc(stuName(f.student_id))}</b></p>
        <p class="s" style="margin:0 0 12px">${esc(feeLabel(f))} · <b>${rm(f.amount)}</b></p>
        <form data-form="feePay"><input type="hidden" name="id" value="${f.id}">
          <fieldset class="via-pick"><legend>Cara bayar</legend>
            <label><input type="radio" name="via" value="tunai"${last === 'tunai' ? ' checked' : ''}><span>${icon('coin')}Tunai (cash)</span></label>
            <label><input type="radio" name="via" value="pindahan"${last === 'pindahan' ? ' checked' : ''}><span>${icon('card')}Pindahan bank / DuitNow QR</span></label></fieldset>
          <div class="two"><label class="f"><span>Tarikh bayar</span><input type="date" name="paid_on" value="${today()}" max="${today()}" required></label>
          <label class="f via-ref"><span>No. rujukan (pilihan)</span><input name="reference" maxlength="60" placeholder="cth. resit bank" data-noupper></label></div>
          <button class="btn block" type="submit" style="margin-top:12px">Sahkan bayaran ${rm(f.amount)}</button></form>`, { type: 'feePay', id: f.id });
    },
    async feeUnpay(el) {
      if (!confirm('Batalkan status dibayar untuk yuran ini?')) return;
      if (await run(() => q(sb.from('fees').update({ status: 'belum_bayar', paid_on: null, paid_via: null }).eq('id', el.dataset.id)), 'Status dikembalikan')) { await refresh('fees'); render(); }
    },
    async annDel(el) {
      if (!confirm('Padam pengumuman ini?')) return;
      if (await run(() => q(sb.from('announcements').delete().eq('id', el.dataset.id)), 'Pengumuman dipadam')) { await refresh('ann'); keepOpen(render); }
    },
    async halDel(el) {
      if (!confirm('Padam kelas ini? Pelajar di dalamnya akan menjadi “tiada kelas”.')) return;
      if (await run(() => q(sb.from('halaqah').delete().eq('id', el.dataset.id)), 'Kelas dipadam')) { if (S.sheet?.type === 'halaqah') closeSheet(); await refresh('halaqah', 'students'); keepOpen(render); }
    }
  };

  /* Pastikan bahagian <details> yang terbuka kekal terbuka selepas render semula */
  function keepOpen(fn) {
    const open = [...document.querySelectorAll('details.fold')].map((d) => d.open);
    fn();
    document.querySelectorAll('details.fold').forEach((d, i) => { d.open = !!open[i]; });
  }

  const localGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const localSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };

  async function loadAttendanceFor(date) {
    try {
      const rows = await q(sb.from('attendance').select('*').eq('attended_on', date));
      S.d.attendance = S.d.attendance.filter((a) => a.attended_on !== date).concat(rows);
    } catch (e) { fail(e); }
  }

  /* ---------- Borang ---------- */
  const val = (fd, k) => { const v = fd.get(k); return typeof v === 'string' ? v.trim() : v; };
  const nul = (v) => (v === '' || v == null ? null : v);

  const FORM = {
    async addChild(f) {
      const fd = new FormData(f);
      const name = String(fd.get('kid_name') || '').trim();
      if (name.length < 2) { toast('Isi nama penuh anak.', true); return; }
      const nk = (x) => String(x || '').toLowerCase().replace(/[\s.@'`-]+(bin|binti|bte|bt|b|ibni|binte)[\s.@'`-]+/g, ' ').replace(/[^a-z0-9]/g, '');
      const dup = myKids().find((k) => nk(k.full_name) === nk(name));
      if (dup) { toast(`${dup.full_name} sudah dipautkan kepada akaun anda.`); closeSheet(); return; }
      const r = await run(() => q(sb.rpc('parent_add_child', { p_name: name, p_dob: String(fd.get('kid_dob') || '') || null, p_rel: val(fd, 'relationship') || 'Penjaga' })));
      if (!r) return;
      closeSheet();
      await refresh('linkreqs', 'students', 'guardians', 'attendance', 'hafazan', 'fees');
      toast(r.linked ? `${name} berjaya dipautkan.` : `Permohonan dihantar. Pihak pusat akan menyemak dan memautkan ${name}.`);
      render();
    },
    async linkPick(f) {
      const fd = new FormData(f);
      if (!val(fd, 'student_id')) { toast('Taip nama, kemudian tekan nama pelajar dalam senarai.', true); return; }
      if (await run(() => q(sb.rpc('approve_link', { p_request: val(fd, 'req'), p_student: val(fd, 'student_id') })), 'Dipautkan')) { await refresh('linkreqs', 'guardians', 'students'); closeSheet(); render(); }
    },
    async hafEdit(f) {
      const fd = new FormData(f); const id = val(fd, 'id');
      const n = (k) => { const v = val(fd, k); return v === '' || v == null ? null : Number(v); };
      const row = { recorded_on: val(fd, 'recorded_on'), kind: val(fd, 'kind'), grade: val(fd, 'grade'), teacher_note: nul(val(fd, 'teacher_note')),
        page_from: n('page_from'), page_to: n('page_to') };
      if (fd.has('surah')) row.surah = nul(val(fd, 'surah'));
      if (fd.has('ayat_from')) { row.ayat_from = n('ayat_from'); row.ayat_to = n('ayat_to'); if (row.ayat_from && row.ayat_to && row.ayat_to < row.ayat_from) { toast('Ayat hingga mesti sama atau lebih besar daripada ayat dari.', true); return; } }
      if (fd.has('iqra_book')) row.iqra_book = n('iqra_book');
      if (await run(() => q(sb.from('hafazan_records').update(row).eq('id', id)), 'Rekod bacaan dikemas kini')) { S.stuHaf = {}; await refresh('hafazan'); closeSheet(); render(); }
    },
    async qrPaid(f) {
      const fd = new FormData(f);
      const ids = fd.getAll('fee');
      if (!ids.length) { toast('Tandakan sekurang-kurangnya satu yuran.', true); return; }
      const rf = fd.get('receipt');
      if (!rf || !rf.size) { toast('Sila muat naik gambar resit atau tangkapan skrin bayaran. Resit wajib untuk pengesahan.', true); return; }
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Menghantar…';
      try {
        let path = null;
        const file = fd.get('receipt');
        if (file && file.size) {
          const up = await shrinkImage(file);
          if (up.size > 5 * 1024 * 1024) throw new Error('Gambar resit terlalu besar (had 5 MB).');
          const ext = up.type === 'application/pdf' ? 'pdf' : up.type === 'image/png' ? 'png' : up.type === 'image/webp' ? 'webp' : 'jpg';
          path = `${S.user.id}/${Date.now()}.${ext}`;
          const { error: ue } = await sb.storage.from('resit').upload(path, up, { contentType: up.type || 'image/jpeg', upsert: false });
          if (ue) throw ue;
        }
        const { error } = await sb.rpc('submit_payment_notice', { p_fee_ids: ids, p_paid_on: val(fd, 'paid_on') || today(), p_reference: nul(val(fd, 'reference')), p_receipt_path: path });
        if (error) throw error;
        closeSheet(); await refresh('notices'); render();
        toast('Terima kasih! Notis bayaran dihantar. Pihak pusat akan mengesahkannya.');
      } catch (e) { fail(e); btn.disabled = false; btn.textContent = 'Hantar kepada pusat'; }
    },
    async feePay(f) {
      const fd = new FormData(f);
      const via = val(fd, 'via') === 'pindahan' ? 'pindahan' : 'tunai';
      const row = { status: 'dibayar', paid_on: val(fd, 'paid_on') || today(), paid_via: via, reference: via === 'pindahan' ? nul(val(fd, 'reference')) : null };
      localSet('pay_via', via);
      if (await run(() => q(sb.from('fees').update(row).eq('id', val(fd, 'id'))), via === 'tunai' ? 'Dibayar secara tunai' : 'Dibayar melalui pindahan / QR')) { await refresh('fees'); closeSheet(); render(); }
    },
    async feeEdit(f) {
      const fd = new FormData(f);
      const base = Number(val(fd, 'base')), disc = Number(val(fd, 'discount') || 0);
      if (!(base >= 0) || !(disc >= 0)) { toast('Masukkan jumlah yang sah.', true); return; }
      if (disc > base) { toast('Diskaun tidak boleh melebihi jumlah asal.', true); return; }
      const status = val(fd, 'status');
      const old = byId(S.d.fees, val(fd, 'id'));
      const row = { fee_type: val(fd, 'fee_type'), period: `${val(fd, 'period')}-01`, amount: Math.round((base - disc) * 100) / 100, discount: disc, note: nul(val(fd, 'note')), status };
      if (status === 'dibayar') { row.paid_on = val(fd, 'paid_on') || old?.paid_on || today(); row.paid_via = ['tunai', 'pindahan', 'online'].includes(val(fd, 'paid_via')) ? val(fd, 'paid_via') : (old?.paid_via || 'tunai'); }
      else { row.paid_on = null; row.paid_via = null; }
      if (await run(() => q(sb.from('fees').update(row).eq('id', val(fd, 'id'))), 'Yuran dikemas kini')) { await refresh('fees'); closeSheet(); render(); }
    },
    async tattEdit(f) {
      const fd = new FormData(f);
      const day = val(fd, 'day'), tin = val(fd, 'in'), tout = val(fd, 'out'), id = val(fd, 'id');
      if (!/^\d{2}:\d{2}$/.test(tin)) { toast('Isi masa masuk.', true); return; }
      if (tout && tout <= tin) { toast('Masa keluar mesti selepas masa masuk.', true); return; }
      const iso = (hm2) => new Date(`${day}T${hm2}:00+08:00`).toISOString();
      const row = { clock_in: iso(tin), clock_out: tout ? iso(tout) : null };
      const ok = await run(() => q(id ? sb.from('teacher_attendance').update(row).eq('id', id)
        : sb.from('teacher_attendance').insert({ ...row, teacher_id: val(fd, 'tid'), work_date: day })), id ? 'Kehadiran dikemas kini' : 'Kehadiran ditambah');
      if (ok) { await refresh('tatt', 'tattToday'); closeSheet(); render(); }
    },
    async sibDisc(f) {
      const v = Number(new FormData(f).get('sib'));
      if (!(v >= 0)) { toast('Masukkan jumlah yang sah.', true); return; }
      const data = { ...(S.d.tetapan || {}), sib_disc: v };
      if (await run(() => q(sb.from('site_content').upsert({ key: 'tetapan', data, updated_at: new Date().toISOString() })), v ? `Diskaun adik-beradik ${rm(v)} disimpan` : 'Diskaun adik-beradik dimatikan')) { await refresh('tetapan'); keepOpen(render); }
    },
    async forgot(f) {
      const email = val(new FormData(f), 'email');
      if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Masukkan e-mel yang sah.', true); return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw error;
      S.notice = 'Jika e-mel ini berdaftar, pautan menetapkan kata laluan baharu telah dihantar. Semak e-mel anda (termasuk folder Spam).';
      renderAuth();
    },
    async newpass(f) {
      const fd = new FormData(f); const a = String(fd.get('p1') || ''), b = String(fd.get('p2') || '');
      if (a.length < 8) { toast('Kata laluan sekurang-kurangnya 8 aksara.', true); return; }
      if (a !== b) { toast('Kedua-dua kata laluan tidak sama.', true); return; }
      const { error } = await sb.auth.updateUser({ password: a });
      if (error) throw error;
      S.recovery = false; toast('Kata laluan baharu disimpan.');
      if (S.user) { render(); } else { location.reload(); }
    },
    async auth(f) {
      const fd = new FormData(f);
      const email = val(fd, 'email'); const password = fd.get('password');
      if (!email || !password) { toast('Isi e-mel dan kata laluan.', true); return; }
      if (S.authMode === 'up') {
        if (password.length < 8) { toast('Kata laluan sekurang-kurangnya 8 aksara.', true); return; }
        const staffSignup = PORTAL === 'pusat';
        if (!val(fd, 'full_name')) { toast('Isi nama penuh.', true); return; }
        if (staffSignup && (!val(fd, 'phone') || !val(fd, 'gender'))) { toast('Isi no. telefon dan pilih Ustaz atau Ustazah.', true); return; }
        let meta;
        if (staffSignup) meta = { full_name: val(fd, 'full_name'), phone: val(fd, 'phone'), gender: val(fd, 'gender'), signup_as: 'staf' };
        else {
          const names = fd.getAll('kid_name').map((x) => String(x).trim()), dobs = fd.getAll('kid_dob').map(String);
          const kids = names.map((n, i) => ({ name: n, dob: dobs[i] || '' })).filter((k) => k.name.length >= 2);
          if (!val(fd, 'phone')) { toast('Isi no. telefon.', true); return; }
          if (!kids.length) { toast('Isi nama penuh sekurang-kurangnya seorang anak.', true); return; }
          meta = { full_name: val(fd, 'full_name'), phone: val(fd, 'phone'), relationship: val(fd, 'relationship') || 'Penjaga', kids };
        }
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: meta, emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (!data.session) {
          S.authMode = 'in';
          S.notice = PORTAL === 'pusat' ? 'Pendaftaran berjaya. Semak e-mel anda (termasuk folder Spam) dan tekan pautan pengesahan. Selepas itu pentadbir akan meluluskan akaun anda.'
            : 'Pendaftaran berjaya. Semak e-mel anda untuk pautan pengesahan, kemudian log masuk.';
          renderAuth();
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    },
    async student(f) {
      const fd = new FormData(f);
      const row = {
        full_name: val(fd, 'full_name'), date_of_birth: nul(val(fd, 'date_of_birth')), enrolled_at: nul(val(fd, 'enrolled_at')) || today(),
        notes: nul(val(fd, 'notes')), parent_name: nul(val(fd, 'parent_name')), parent_phone: nul(val(fd, 'parent_phone'))
      };
      const classes = fd.getAll('classes').map(String);
      let id = val(fd, 'id');
      const prev = id && byId(S.d.students, id)?.halaqah_id;
      row.halaqah_id = prev && classes.includes(prev) ? prev : classes[0] || null;
      if (id) row.status = val(fd, 'status');
      if (id) delete S.stuHaf[id];
      const ok = await run(async () => {
        if (id) await q(sb.from('students').update(row).eq('id', id));
        else id = (await q(sb.from('students').insert(row).select('id').single())).id;
        // Selaraskan senarai kelas pelajar
        const cur = (S.d.sc || []).filter((r) => r.student_id === id).map((r) => r.halaqah_id);
        const del = cur.filter((h) => !classes.includes(h)); const add = classes.filter((h) => !cur.includes(h));
        if (del.length) await q(sb.from('student_classes').delete().eq('student_id', id).in('halaqah_id', del));
        if (add.length) await q(sb.from('student_classes').insert(add.map((h) => ({ student_id: id, halaqah_id: h }))));
      }, val(fd, 'id') ? 'Perubahan disimpan' : 'Pelajar ditambah');
      if (ok) {
        await refresh('students', 'sc'); id = val(fd, 'id') || null;
        if (id) { openSheet(stuName(id), studentSheetHtml(id), { type: 'student', id }); loadStudentHafazan(id).then(refreshSheet); } else closeSheet();
        render();
      }
    },
    async parent(f) {
      const fd = new FormData(f);
      const id = val(fd, 'id');
      if (!val(fd, 'full_name')) { toast('Isi nama.', true); return; }
      if (await run(() => q(sb.rpc('admin_update_parent', { target: id, new_name: val(fd, 'full_name'), new_phone: val(fd, 'phone') })), 'Maklumat ibu bapa disimpan')) {
        await refresh('profiles'); closeSheet(); render();
      }
    },
    async parentLink(f) {
      const fd = new FormData(f);
      const gid = val(fd, 'guardian_id');
      if (!val(fd, 'student_id')) { toast('Taip nama anak, kemudian tekan nama itu dalam senarai.', true); return; }
      if (await run(() => q(sb.from('student_guardians').insert({ student_id: val(fd, 'student_id'), guardian_id: gid, relationship: val(fd, 'relationship') })), 'Anak dipautkan')) {
        await refresh('guardians'); parentSheet(gid); render();
      }
    },
    async guardian(f) {
      const fd = new FormData(f);
      if (!val(fd, 'guardian_id')) { toast('Pilih ibu bapa dahulu.', true); return; }
      const ok = await run(() => q(sb.from('student_guardians').insert({ student_id: val(fd, 'student_id'), guardian_id: val(fd, 'guardian_id'), relationship: val(fd, 'relationship') })), 'Ibu bapa dipautkan');
      if (ok) { await refresh('guardians'); refreshSheet(); }
    },
    async hafazan(f) {
      const fd = new FormData(f);
      if (!val(fd, 'student_id')) { toast('Pilih pelajar.', true); return; }
      const absent = absentNote(val(fd, 'student_id'), val(fd, 'recorded_on'));
      if (absent && !confirm(`${absent} Simpan rekod bacaan juga?`)) return;
      const cat = CAT[val(fd, 'category')] ? val(fd, 'category') : 'tahfiz';
      const kind = val(fd, 'kind');
      const intOr = (k) => { const v = val(fd, k); return v === '' || v == null ? null : Math.trunc(Number(v)); };
      // Pengajar: dari senarai guru, atau nama ditaip jika belum ada guru berdaftar
      const tid = nul(val(fd, 'teacher_id'));
      const tname = tid ? byId(S.d.teachers, tid)?.full_name : nul(val(fd, 'teacher_name'));
      if (!tname) { toast('Pilih pengajar yang mengajar pada hari ini.', true); return; }
      // Muka surat (Al-Quran 1-604, Iqra mengikut buku)
      const pf = intOr('page_from'); let pt = intOr('page_to');
      if (pt !== null && pf === null) { toast('Isi “muka surat dari” dahulu.', true); return; }
      if (pf !== null && (pf < 1 || pf > 604)) { toast('Muka surat mesti antara 1 dan 604.', true); return; }
      if (pt !== null && (pt < 1 || pt > 604)) { toast('Muka surat mesti antara 1 hingga 604.', true); return; }
      if (pt === null) pt = pf;
      const row = { student_id: val(fd, 'student_id'), category: cat, kind, recorded_on: val(fd, 'recorded_on'),
        teacher_id: tid, teacher_name: tname, page_from: pf, page_to: pt, iqra_book: null,
        surah: null, ayat_from: null, ayat_to: null, grade: val(fd, 'grade'), teacher_note: nul(val(fd, 'teacher_note')) };
      if (kind === 'iqra') {
        if (pf === null) { toast('Isi muka surat Iqra.', true); return; }
        row.iqra_book = intOr('iqra_book');
      } else if (kind === 'tilawah') {
        if (pf === null) { toast('Isi muka surat Al-Quran.', true); return; }
        const s = val(fd, 'surah');
        if (s) { const si = surahIndex(s); if (si < 0) { toast('Pilih nama surah daripada senarai, atau biarkan kosong.', true); return; } row.surah = SURAH[si]; }
      } else {
        const from = intOr('ayat_from'); const to = intOr('ayat_to');
        const si = surahIndex(val(fd, 'surah'));
        if (si < 0) { toast('Pilih nama surah daripada senarai.', true); return; }
        if (!(from > 0) || to === null || to < from) { toast('Ayat “hingga” mesti sama atau lebih besar daripada ayat “dari”.', true); return; }
        if (to > AYAT[si]) { toast(`Surah ${SURAH[si]} hanya ada ${AYAT[si]} ayat.`, true); return; }
        Object.assign(row, { surah: SURAH[si], ayat_from: from, ayat_to: to });
      }
      if (await run(() => q(sb.from('hafazan_records').insert(row)), 'Rekod disimpan')) {
        S.lastStudent = row.student_id; S.lastTeacher = tid; S.recCat = cat;
        if (PAGE_CATS.includes(cat)) { S.lastKindM = kind; if (row.iqra_book) S.lastIqra = row.iqra_book; }
        delete S.stuHaf[row.student_id];
        await refresh('hafazan');
        if (S.sheet?.type === 'quickRec') closeSheet();
        render();
      }
    },
    async genFees(f) {
      const raw = new FormData(f).get('amount');
      const amt = raw == null ? null : Number(raw);
      if (raw != null && !(amt >= 0)) { toast('Masukkan jumlah yuran yang sah.', true); return; }
      const have = new Set([...S.d.fees, ...(S.d.feesWaived || [])].filter((x) => x.period === S.month && isMonthly(x)).map((x) => x.student_id));
      void have;
      const rows = feePlan(amt);
      if (!rows.length) { toast('Semua pelajar aktif sudah ada yuran bulan ini.'); closeSheet(); return; }
      if (amt != null) localSet('fee_amount', String(amt));
      if (await run(() => q(sb.from('fees').insert(rows)), `${rows.length} yuran dijana`)) { await refresh('fees'); closeSheet(); render(); }
    },
    async regFee(f) {
      const fd = new FormData(f);
      const base = Number(fd.get('base')); const disc = Number(fd.get('discount') || 0);
      if (!(base >= 0)) { toast('Masukkan yuran asal yang sah.', true); return; }
      if (!(disc >= 0)) { toast('Diskaun tidak sah.', true); return; }
      const waive = fd.get('waive') === 'on';
      if (!waive && disc > base) { toast('Diskaun tidak boleh melebihi yuran asal.', true); return; }
      const amount = regFeeTotal(f);
      const note = [waive ? 'Dikecualikan' : '', nul(val(fd, 'note'))].filter(Boolean).join(': ') || null;
      const paid = fd.get('paid') === 'on' || amount === 0;
      const row = { student_id: val(fd, 'student_id'), fee_type: 'pendaftaran', period: monthStart(), amount,
        discount: waive ? base : disc, note, status: paid ? 'dibayar' : 'belum_bayar', paid_on: paid ? today() : null };
      if (await run(() => q(sb.from('fees').insert(row)), 'Yuran pendaftaran disimpan')) { await refresh('fees'); refreshSheet(); }
    },
    async announcement(f) {
      const fd = new FormData(f);
      if (await run(() => q(sb.from('announcements').insert({ title: val(fd, 'title'), body: val(fd, 'body') })), 'Pengumuman dihantar')) { await refresh('ann'); keepOpen(render); }
    },
    async halaqah(f) {
      const fd = new FormData(f);
      const id = val(fd, 'id');
      const row = { name: val(fd, 'name'), category: val(fd, 'category') || 'tahfiz', teacher_name: nul(val(fd, 'teacher_name')), schedule: nul(val(fd, 'schedule')), monthly_fee: nul(val(fd, 'monthly_fee')), registration_fee: nul(val(fd, 'registration_fee')), location: nul(val(fd, 'location')),
        hourly_rate: Number(val(fd, 'hourly_rate') || 18), session_hours: Number(val(fd, 'session_hours') || 1) };
      if (!row.name) { toast('Isi nama kelas.', true); return; }
      const ok = await run(() => q(id ? sb.from('halaqah').update(row).eq('id', id) : sb.from('halaqah').insert(row)), id ? 'Kelas dikemas kini' : 'Kelas ditambah');
      if (ok) { await refresh('halaqah'); if (id) closeSheet(); keepOpen(render); }
    },
    async site(f) {
      const d = collectSite(f);
      if (!d.headline) { toast('Isi tajuk utama.', true); return; }
      if (d.programs.some((p) => !p.title)) { toast('Setiap program perlu ada nama.', true); return; }
      if (d.maps_url && !/^https:\/\//.test(d.maps_url)) { toast('Link peta mesti bermula dengan https://', true); return; }
      if (await run(() => q(sb.from('site_content').upsert({ key: 'program', data: d, updated_at: new Date().toISOString() })), 'Halaman iklan dikemas kini')) {
        S.siteDraft = null; S.siteOpen = null; await refresh('site'); render();
      }
    },
    async myClaim(f) {
      const fd = new FormData(f);
      const args = { p_halaqah: val(fd, 'halaqah_id'), p_date: val(fd, 'work_date'), p_hours: Number(val(fd, 'hours')), p_note: nul(val(fd, 'note')) };
      if (!args.p_halaqah || !args.p_date || !(args.p_hours > 0)) { toast('Isi tarikh, kelas dan jumlah jam.', true); return; }
      const h = claimHal(args.p_halaqah);
      if (await run(() => q(sb.rpc('submit_teacher_claim', args)), `Tuntutan ${rm(claimCalc({ hours: args.p_hours, rate: h?.hourly_rate ?? 0 }))} disimpan`)) {
        S.myClaimDraft = { work_date: args.p_date };
        const mm = args.p_date.slice(0, 7) + '-01'; if (mm !== S.claimMonth) S.claimMonth = mm;
        await refresh('claims');
        if (S.sheet?.type === 'claimNow') closeSheet();
        render(); clearTimeout(remindTimer);
      }
    },
    async claim(f) {
      const fd = new FormData(f);
      const h = claimHal(val(fd, 'halaqah_id'));
      const row = { teacher_id: val(fd, 'teacher_id'), halaqah_id: h?.id || null, class_name: h?.name || '', work_date: val(fd, 'work_date'),
        hours: Number(val(fd, 'hours')), rate: Number(val(fd, 'rate')), note: nul(val(fd, 'note')) };
      if (!row.teacher_id || !h || !row.work_date) { toast('Pilih guru, tarikh dan kelas.', true); return; }
      if (!(row.hours > 0) || !(row.rate >= 0)) { toast('Isi jumlah jam dan kadar.', true); return; }
      if (S.d.claims.some((c) => c.teacher_id === row.teacher_id && c.halaqah_id === row.halaqah_id && c.work_date === row.work_date)
        && !confirm('Tuntutan untuk guru, kelas dan tarikh ini sudah ada. Simpan juga?')) return;
      if (await run(() => q(sb.from('teacher_claims').insert(row)), `Tuntutan ${rm(claimCalc(row))} disimpan`)) {
        S.claimDraft = { teacher_id: row.teacher_id, work_date: row.work_date };
        if (row.work_date.slice(0, 7) + '-01' !== S.claimMonth) S.claimMonth = row.work_date.slice(0, 7) + '-01';
        await refresh('claims'); render();
      }
    },
    async teacher(f) {
      const fd = new FormData(f);
      const id = val(fd, 'id');
      const row = { full_name: val(fd, 'full_name'), phone: nul(val(fd, 'phone')), profile_id: nul(val(fd, 'profile_id')), gender: nul(val(fd, 'gender')) };
      if (!row.full_name) { toast('Isi nama guru.', true); return; }
      if (id) row.is_active = fd.get('is_active') === 'on';
      const ok = await run(() => q(id ? sb.from('teachers').update(row).eq('id', id) : sb.from('teachers').insert(row)), id ? 'Perubahan disimpan' : 'Guru ditambah');
      if (ok) { await refresh('teachers'); if (id) closeSheet(); render(); }
    },
    async profile(f) {
      const fd = new FormData(f);
      const patch = { full_name: val(fd, 'full_name'), phone: nul(val(fd, 'phone')) };
      if (await run(() => q(sb.from('profiles').update(patch).eq('id', S.user.id)), 'Profil disimpan')) { Object.assign(S.profile, patch); keepOpen(render); }
    }
  };

  /* ---------- Peristiwa ---------- */
  document.addEventListener('click', (e) => {
    const wa = e.target.closest('a.wa-remind-a');
    if (wa) setTimeout(() => { wa.classList.add('sent'); wa.textContent = '✓ Dibuka'; }, 400);
    const el = e.target.closest('[data-act]');
    if (el) { const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); Promise.resolve(fn(el, e)).catch(fail); } return; }
    if (e.target.id === 'sheet') closeSheet();
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    if (f.dataset.form !== 'site' && !f.closest('[data-noupper]')) {
      f.querySelectorAll('input:not([type]), input[type=text], textarea').forEach((t) => { if (!t.closest('[data-noupper]')) t.value = t.value.toLocaleUpperCase('ms-MY'); });
    }
    const btn = f.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try { await FORM[f.dataset.form](f); } catch (err) { fail(err); }
    if (btn && btn.isConnected) btn.disabled = false;
  });
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (d.classList?.contains('cls-sec')) { (S.stuOpen ||= {})[d.dataset.hid] = d.open; }
    if (d.classList?.contains('rpt-c')) { (S.rptOpen ||= {})[d.dataset.rpt] = d.open; }
  }, true);
  // Pemilih pelajar dengan carian (ganti senarai pilihan yang panjang)
  function pickFill(wrap) {
    const q = wrap.querySelector('.pick-q').value.trim().toLowerCase();
    const box = wrap.querySelector('.pick-list');
    const ids = new Set((box.dataset.ids || '').split(',').filter(Boolean));
    if (!q) { box.innerHTML = ''; return; }
    const words = q.split(/\s+/);
    const hits = S.d.students.filter((x) => ids.has(x.id) && words.every((w) => x.full_name.toLowerCase().includes(w)))
      .sort((a, b) => a.full_name.localeCompare(b.full_name)).slice(0, 8);
    box.innerHTML = hits.length ? hits.map((x) => `<button type="button" class="pick-opt" data-id="${x.id}" role="option"><b>${esc(x.full_name)}</b><small>${esc(classNames(x) || 'Tiada kelas')}</small></button>`).join('')
      : '<p class="pick-none">Tiada nama sepadan.</p>';
  }
  document.addEventListener('click', (e) => {
    const o = e.target.closest?.('.pick-opt'); if (!o) return;
    const wrap = o.closest('.pick');
    wrap.querySelector('input[type=hidden]').value = o.dataset.id;
    wrap.querySelector('.pick-q').value = byId(S.d.students, o.dataset.id)?.full_name || '';
    wrap.querySelector('.pick-list').innerHTML = `<p class="pick-ok">✓ Dipilih. Tekan Pautkan.</p>`;
  });

  // Senarai surah sendiri (datalist tidak dipaparkan dengan baik di iPhone/Android).
  function surahPop(inp, show) {
    const wrap = inp.parentElement; let pop = wrap.querySelector('.surah-pop');
    if (!show) { if (pop) pop.remove(); return; }
    if (!pop) { pop = document.createElement('div'); pop.className = 'surah-pop'; pop.setAttribute('role', 'listbox'); wrap.appendChild(pop); }
    const t = inp.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const hits = SURAH.map((n, i) => [i + 1, n]).filter(([i, n]) => !t || String(i) === t || n.toLowerCase().replace(/[^a-z0-9]/g, '').includes(t));
    pop.innerHTML = hits.length ? hits.map(([i, n]) => `<button type="button" class="surah-opt" data-v="${esc(n)}" role="option"><small>${i}</small>${esc(n)}</button>`).join('')
      : '<p class="surah-none">Tiada surah sepadan. Nama yang ditaip akan disimpan.</p>';
  }
  document.addEventListener('focusin', (e) => { if (e.target.classList?.contains('surah-in')) surahPop(e.target, true); });
  document.addEventListener('focusout', (e) => { if (e.target.classList?.contains('surah-in')) { const t = e.target; setTimeout(() => { if (document.activeElement !== t) surahPop(t, false); }, 200); } });
  document.addEventListener('pointerdown', (e) => {
    const o = e.target.closest?.('.surah-opt'); if (!o) return;
    e.preventDefault();
    const inp = o.closest('.f').querySelector('.surah-in'); inp.value = o.dataset.v;
    inp.dispatchEvent(new Event('change', { bubbles: true })); surahPop(inp, false); inp.blur();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'regSearch') { S.regSearch = e.target.value; const y = window.scrollY; render(); const r2 = $('#regSearch'); if (r2) { r2.focus(); r2.setSelectionRange(r2.value.length, r2.value.length); } window.scrollTo(0, y); }
    if (e.target.id === 'feeSearch') { S.feeSearch = e.target.value; const y = window.scrollY; render(); const fsx = $('#feeSearch'); if (fsx) { fsx.focus(); fsx.setSelectionRange(fsx.value.length, fsx.value.length); } window.scrollTo(0, y); }
    if (e.target.id === 'userSearch') { S.userSearch = e.target.value; const ul = $('#userList'); if (ul) ul.innerHTML = userRows(); }
    if (e.target.id === 'parentSearch') { S.parentSearch = e.target.value; const pl = $('#parentList'); if (pl) { const all = S.d.profiles.filter((p) => p.role === 'penjaga'); const t = S.parentSearch.trim().toLowerCase(); pl.innerHTML = parentRows(all.filter((p) => !t || `${p.full_name || ''} ${p.email || ''} ${p.phone || ''}`.toLowerCase().includes(t)), all.length); } }
    // Semua teks yang diisi ditukar kepada HURUF BESAR (kecuali e-mel, kata laluan dan kandungan halaman iklan)
    { const t = e.target;
      if (t.matches?.('input:not([type]), input[type=text], input[type=search], textarea') && !t.closest('[data-form="site"], [data-noupper]') && !e.isComposing) {
        const v = t.value.toLocaleUpperCase('ms-MY');
        if (v !== t.value) { const a0 = t.selectionStart, b0 = t.selectionEnd; t.value = v; try { t.setSelectionRange(a0, b0); } catch { /* sesetengah input tiada kursor */ } }
      } }
    if (e.target.classList?.contains('surah-in')) surahPop(e.target, true);
    if (e.target.classList?.contains('pick-q')) { const w = e.target.closest('.pick'); w.querySelector('input[type=hidden]').value = ''; pickFill(w); }
    if (e.target.id === 'feBase' || e.target.id === 'feDisc') { const n = $('#feNet'); if (n) n.textContent = rm(Math.max(0, Number($('#feBase')?.value || 0) - Number($('#feDisc')?.value || 0))); }
    if (e.target.id === 'attSearch') { S.attSearch = e.target.value; const t = S.attSearch.trim().toLowerCase(); let n = 0, last = ''; document.querySelectorAll('#attList:not([hidden]) .att, .tf-lists .att').forEach((r) => { const ok = !t || r.dataset.name.includes(t); r.hidden = !ok; if (ok) { n++; last = r.dataset.sid; } }); const nn = $('#attNone'); if (nn) nn.hidden = n > 0; if (t && n === 1) carryStudent(last); }
    if (e.target.id === 'search') { S.search = e.target.value; $('#studentList').innerHTML = studentList(); }
    if (e.target.id === 'regBase' || e.target.id === 'regDisc') $('#regTotal').textContent = rm(regFeeTotal(e.target.form));
    if (e.target.id === 'myHours') { const hh = claimHal($('#myHal')?.value); $('#myTotal').textContent = rm(claimCalc({ hours: e.target.value, rate: hh?.hourly_rate ?? 0 })); }
    if (e.target.id === 'claimHours' || e.target.id === 'claimRate') $('#claimTotal').textContent = rm(claimCalc({ hours: $('#claimHours').value, rate: $('#claimRate').value }));
  });
  document.addEventListener('change', async (e) => {
    if (e.target.classList?.contains('site-img-file')) { siteImgUpload(e.target); return; }
    if (e.target.classList?.contains('gal-file')) { galUpload(e.target); return; }
    if (e.target.id === 'attDate') {
      if (!e.target.value) return;
      S.attDate = e.target.value; await loadAttendanceFor(S.attDate); render();
    }
    if (e.target.id === 'attHal') { S.attHalaqah = e.target.value; if (S.attHalaqah) localSet('af_lastClass', S.attHalaqah); render(); }
    if (e.target.id === 'hafHal') { S.hafHal = e.target.value; syncHafStudents(); }
    if (e.target.id === 'myHal') {
      const hh = claimHal(e.target.value);
      if (hh) $('#myHours').value = Number(hh.session_hours ?? 1);
      $('#myTotal').textContent = rm(claimCalc({ hours: $('#myHours').value, rate: hh?.hourly_rate ?? 0 }));
    }
    if (e.target.id === 'claimHal') {
      const f = e.target.form, h = claimHal(e.target.value);
      if (h) {
        $('#claimHours').value = Number(h.session_hours ?? 1); $('#claimRate').value = Number(h.hourly_rate ?? 18);
        const t = h.category === 'individu' && S.d.teachers.find((x) => h.name.toLowerCase().includes(x.full_name.toLowerCase().replace(/^(ustazah|ustaz)\s+/, '')));
        if (t) f.teacher_id.value = t.id;
      }
      $('#claimTotal').textContent = rm(claimCalc({ hours: $('#claimHours').value, rate: $('#claimRate').value }));
    }
    if (e.target.id === 'hafKindM') syncHafForm();
    if (['regBase', 'regDisc', 'regWaive'].includes(e.target.id)) {
      const f = e.target.form; $('#regTotal').textContent = rm(regFeeTotal(f));
    }
    if (e.target.id === 'hafStudent' || (e.target.name === 'recorded_on' && e.target.form?.id === 'hafForm')) {
      const f = document.getElementById('hafForm'); const w = $('#hafAbsent');
      const msg = absentNote(f.elements.student_id.value, f.elements.recorded_on.value);
      if (w) { w.textContent = msg ? `${msg} Rekod bacaan biasanya tidak perlu diisi.` : ''; w.hidden = !msg; }
    }
    if (e.target.id === 'hafStudent') {
      // Ikut kategori halaqah pelajar secara lalai; pengajar masih boleh menukarnya.
      const s = byId(S.d.students, e.target.value);
      const h = s && classesOf(s)[0];
      if (h?.category && h.category !== S.recCat) setRecCat(h.category);
      const wrap = $('#hafHistWrap');
      if (wrap) { wrap.hidden = !e.target.value; if (e.target.value) { wrap.open = true; showHist(e.target.value, null, '#hafHist'); } }
    }
    if (e.target.classList.contains('role-select')) {
      const sel = e.target; const uid = sel.dataset.uid; const role = sel.value;
      const p = byId(S.d.profiles, uid);
      if (!confirm(`Tukar peranan ${p?.full_name || p?.email || 'pengguna ini'} kepada ${ROLE[role]}?`)) { sel.value = p?.role || 'penjaga'; return; }
      if (await run(() => q(sb.rpc('set_user_role', { target: uid, new_role: role })), role === 'ustaz' ? 'Peranan dikemas kini. Rekod guru dicipta dan dipautkan.' : 'Peranan dikemas kini')) { await refresh('profiles', 'teachers'); keepOpen(render); }
      else sel.value = p?.role || 'penjaga';
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.id === 'gsearch' && e.key === 'Enter') { e.preventDefault(); S.search = e.target.value; S.stuClass = ''; S.tab = 'students'; render(); const g = $('#gsearch'); if (g) g.focus(); return; } if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

  /* ---------- Permulaan ---------- */
  async function bootData() {
    S.loading = true; S.error = ''; render();
    try {
      S.profile = await q(sb.from('profiles').select('*').eq('id', S.user.id).single());
      const role = S.profile.role;
      const keys = role === 'kiosk' ? [] : ['students', 'sc', 'halaqah', 'attendance', 'hafazan', 'ann'];
      if (role === 'admin' || role === 'penjaga') keys.push('fees', 'guardians', 'tetapan', 'linkreqs', 'notices');
      if (role === 'admin') keys.push('profiles', 'teachers', 'tfaces', 'tatt', 'tattToday', 'claims', 'site', 'feeskips');
      if (role === 'ustaz') keys.push('teachers', 'claims', 'tattToday', 'tfaces', 'tetapan', 'myatt');
      await loadKeys(keys);
      buildJI();
      if (role === 'penjaga') setTimeout(payReturn, 0);
      if (role === 'admin') { setTimeout(() => autoFees([monthStart()]), 1500); setTimeout(startNotifPoll, 3000); }
      if (role === 'ustaz' || role === 'admin') setTimeout(scheduleClaimReminder, 0);
    } catch (e) {
      console.error(e);
      S.error = friendly(e);
    }
    S.loading = false; render();
  }

  function onSession(session) {
    if (!session) {
      if (S.user) { S.user = null; S.profile = null; render(); }
      else if (!S.authReady) { S.authReady = true; render(); }
      return;
    }
    S.authReady = true;
    if (S.user?.id === session.user.id) return;
    S.user = session.user;
    bootData();
  }

  if (!PORTAL_INFO[PORTAL] && /type=(recovery|signup|invite|magiclink)|access_token=|error_description=/.test(location.hash + location.search)) {
    // Pautan e-mel (sahkan akaun / tetapkan kata laluan) yang jatuh ke laman utama: hantar ke portal pusat
    location.replace(portalUrl('pusat') + location.search + location.hash);
  } else if (!PORTAL_INFO[PORTAL]) {
    renderChooser();
  } else {
    setInterval(() => {
    const c = document.getElementById('dashClock');
    if (c) c.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()).replace(':', ' : ');
  }, 15000);

  sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') { S.recovery = true; setTimeout(render, 0); }
      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return;
      setTimeout(() => onSession(session), 0);
    });
    sb.auth.getSession().then(({ data }) => onSession(data.session)).catch(() => { S.authReady = true; render(); });
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();

