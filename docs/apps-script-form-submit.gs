/**
 * CBT E School — Deteksi Pengiriman Google Form (Google Apps Script)
 *
 * Saat siswa menekan "Kirim" di Google Form, skrip ini memberi tahu server CBT
 * sehingga status siswa di Live Dashboard langsung menjadi "Selesai".
 *
 * PERSIAPAN (sekali per Google Form):
 * 1. Tambahkan pertanyaan "Jawaban singkat" berjudul persis: ID Sesi CBT
 *    (boleh diletakkan di bagian akhir; siswa tidak perlu mengisinya).
 * 2. Di CBT E School > Manajemen Sesi > Edit Sesi > "Integrasi Google Form",
 *    tempel tautan pra-isi form dengan nilai SESI pada pertanyaan "ID Sesi CBT",
 *    sehingga isian ini terisi otomatis untuk setiap siswa.
 * 3. Di Google Form: menu titik tiga > Apps Script. Hapus isi editor, tempel skrip ini,
 *    lalu ganti CBT_ENDPOINT dan CBT_SECRET dengan nilai dari panel Integrasi Google Form
 *    (panel tersebut juga menyediakan versi skrip yang sudah terisi otomatis).
 * 4. Menu Pemicu (ikon jam) > Tambahkan Pemicu:
 *    fungsi onFormSubmit, sumber "Dari formulir", jenis "Saat formulir dikirim". Simpan & beri izin.
 */

const CBT_ENDPOINT = 'https://DOMAIN-CBT-ANDA/api/webhook/form-submit';
const CBT_SECRET = 'GANTI_DENGAN_SECRET_SESI';
const SESSION_QUESTION_TITLE = 'ID Sesi CBT';

function onFormSubmit(e) {
  const responses = e.response.getItemResponses();
  let studentSessionId = '';

  responses.forEach(function (itemResponse) {
    if (itemResponse.getItem().getTitle().trim() === SESSION_QUESTION_TITLE) {
      studentSessionId = String(itemResponse.getResponse() || '').trim();
    }
  });

  if (!studentSessionId) return;

  UrlFetchApp.fetch(CBT_ENDPOINT, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ studentSessionId: studentSessionId, secret: CBT_SECRET }),
    muteHttpExceptions: true,
  });
}
