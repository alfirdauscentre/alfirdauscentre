// Kunci "publishable" memang direka untuk didedahkan dalam pelayar.
// Keselamatan data dijamin oleh Row Level Security di Supabase, bukan oleh kunci ini.
// JANGAN letak kunci "service_role" atau "secret" di sini.
window.APP_CONFIG = {
  SUPABASE_URL: 'https://nrcngceygszhitaslvay.supabase.co',
  SUPABASE_KEY: 'sb_publishable_68n0TYSycZRrvU6l_eHfXg_cJVHCQUm',
  // Butang "Cuba demo" di skrin log masuk. Kosongkan senarai ini (DEMO: []) untuk membuangnya
  // apabila aplikasi mula digunakan dengan data sebenar.
  DEMO: [
    { label: 'Masuk sebagai demo pihak pusat', portal: 'pusat', email: 'demo.pusat@example.com', password: 'Pusat533270!' },
    { label: 'Masuk sebagai demo ibu bapa', portal: 'ibubapa', email: 'demo.ibubapa@example.com', password: 'Ibubapacf20bd!' }
  ]
};
