// Utilitas Google Form: tautan pra-isi (prefill) identitas siswa

// Nilai placeholder yang diketik guru saat membuat "Dapatkan link pra-isi" di Google Form
const PLACEHOLDERS = {
  name: ['NAMA', 'NAME'],
  class: ['KELAS', 'CLASS'],
  nis: ['NIS', 'NOMOR', 'NOMORUJIAN'],
  session: ['SESI', 'SESSION', 'IDSESI'],
};

// Ambil ID form dari berbagai bentuk URL (/forms/d/e/<id>/... atau /forms/d/<id>/...)
export function extractGoogleFormId(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname !== 'docs.google.com') return null;
    const match = pathname.match(/\/forms\/d\/(?:e\/)?([A-Za-z0-9_-]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Ubah tautan pra-isi menjadi peta field → parameter entry.
 * Contoh: ...viewform?usp=pp_url&entry.111=NAMA&entry.222=KELAS&entry.333=SESI
 *   → { name: 'entry.111', class: 'entry.222', session: 'entry.333' }
 */
export function parsePrefillLink(link) {
  let parsed;
  try {
    parsed = new URL(link);
  } catch {
    return { error: 'Tautan pra-isi tidak valid.' };
  }
  if (parsed.hostname !== 'docs.google.com' || !parsed.pathname.includes('/forms/')) {
    return { error: 'Tautan pra-isi harus berasal dari docs.google.com/forms.' };
  }

  const mapping = {};
  for (const [key, value] of parsed.searchParams.entries()) {
    if (!/^entry\.\d+$/.test(key)) continue;
    const normalized = value.toUpperCase().replace(/[^A-Z]/g, '');
    for (const [field, names] of Object.entries(PLACEHOLDERS)) {
      if (names.includes(normalized) && !mapping[field]) mapping[field] = key;
    }
  }

  if (Object.keys(mapping).length === 0) {
    return { error: 'Tidak ada isian NAMA, KELAS, NIS, atau SESI yang ditemukan pada tautan pra-isi.' };
  }
  return { mapping, formId: extractGoogleFormId(link) };
}

/**
 * Bangun URL Google Form untuk siswa: mode embedded + isian pra-isi identitas.
 * values: { name, class, nis, session }
 */
export function buildPrefilledFormUrl(baseUrl, prefill, values) {
  if (!baseUrl) return '';
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    return baseUrl;
  }
  url.searchParams.set('embedded', 'true');

  if (prefill && typeof prefill === 'object') {
    let hasPrefill = false;
    for (const [field, entryKey] of Object.entries(prefill)) {
      const value = values?.[field];
      if (/^entry\.\d+$/.test(entryKey) && value) {
        url.searchParams.set(entryKey, String(value));
        hasPrefill = true;
      }
    }
    if (hasPrefill) url.searchParams.set('usp', 'pp_url');
  }

  return url.toString();
}

export const SESSION_QUESTION_TITLE = 'ID Sesi CBT';

// Skrip Apps Script siap tempel (template lengkap dengan petunjuk: docs/apps-script-form-submit.gs)
export function buildAppsScript(endpoint, secret) {
  return `// CBT E School — tandai siswa selesai saat Google Form dikirim.
// Pasang pemicu: fungsi onFormSubmit, sumber "Dari formulir", jenis "Saat formulir dikirim".
const CBT_ENDPOINT = '${endpoint}';
const CBT_SECRET = '${secret}';
const SESSION_QUESTION_TITLE = '${SESSION_QUESTION_TITLE}';

function onFormSubmit(e) {
  let studentSessionId = '';
  e.response.getItemResponses().forEach(function (itemResponse) {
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
`;
}

// Nama kolom yang dipakai aplikasi untuk mengenali identitas siswa di Google Form
export const PREFILL_FIELD_LABELS = {
  name: 'Nama',
  class: 'Kelas',
  nis: 'NIS / Nomor peserta',
  session: 'ID Sesi CBT',
};

/**
 * Bentuk baku pengaturan integrasi Google Form tingkat sekolah
 * (schools.settings.google_form). webhook_secret dikelola server.
 */
export function normalizeIntegration(settings) {
  const raw = settings?.google_form || {};
  return {
    enabled: raw.enabled !== false,
    webhook_secret: typeof raw.webhook_secret === 'string' ? raw.webhook_secret : '',
    secret_created_at: raw.secret_created_at || null,
    forms: raw.forms && typeof raw.forms === 'object' ? raw.forms : {},
  };
}

/**
 * Skrip Apps Script yang memasang integrasi secara otomatis:
 * membuat kolom "ID Sesi CBT", memasang pemicu kirim form, mendeteksi kolom
 * identitas, lalu mendaftarkan form ke server CBT.
 *
 * Ditulis tanpa template literal agar aman disisipkan ke template literal ini.
 */
export function buildAutoSetupScript(baseUrl, secret) {
  const base = String(baseUrl || '').replace(/\/+$/, '');
  return `/**
 * CBT E School — Integrasi Google Form Otomatis
 *
 * Cara pakai (cukup sekali per Google Form):
 *   1. Tempel seluruh isi berkas ini ke Apps Script milik Google Form Anda.
 *   2. Pilih fungsi "pasangIntegrasiCBT" pada daftar fungsi, lalu klik Run.
 *   3. Izinkan akses saat Google meminta persetujuan.
 *
 * Skrip akan menyiapkan kolom "${SESSION_QUESTION_TITLE}", memasang pemicu kirim
 * formulir, mendeteksi kolom Nama/Kelas/NIS, lalu mendaftarkan form ini ke CBT.
 */

var CBT_BASE = '${base}';
var CBT_SECRET = '${secret}';
var CBT_SESSION_FIELD = '${SESSION_QUESTION_TITLE}';

/** Jalankan sekali untuk memasang integrasi. */
function pasangIntegrasiCBT() {
  var form = FormApp.getActiveForm();
  if (!form) {
    throw new Error('Skrip harus dibuka dari menu Apps Script di dalam Google Form.');
  }

  var sessionItem = cbtSiapkanKolomSesi_(form);
  cbtPasangPemicu_(form);
  var prefill = cbtPetakanKolom_(form, sessionItem);

  var res = UrlFetchApp.fetch(CBT_BASE + '/api/webhook/form-register', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      secret: CBT_SECRET,
      formId: form.getId(),
      formTitle: form.getTitle(),
      publishedUrl: form.getPublishedUrl(),
      prefill: prefill,
    }),
    muteHttpExceptions: true,
  });

  if (res.getResponseCode() !== 200) {
    throw new Error('Gagal mendaftar ke CBT (HTTP ' + res.getResponseCode() + '): ' + res.getContentText());
  }

  var ringkasan = cbtRingkasan_(prefill);
  Logger.log('Integrasi CBT aktif.\\n' + ringkasan);
  try {
    FormApp.getUi().alert('Integrasi CBT E School berhasil dipasang.\\n\\n' + ringkasan);
  } catch (err) {
    // Antarmuka tidak tersedia bila dijalankan dari editor Apps Script — abaikan.
  }
}

/** Dipanggil otomatis oleh pemicu saat siswa mengirim formulir. */
function onFormSubmit(e) {
  var studentSessionId = '';
  var jawaban = e.response.getItemResponses();
  for (var i = 0; i < jawaban.length; i++) {
    if (jawaban[i].getItem().getTitle().trim() === CBT_SESSION_FIELD) {
      studentSessionId = String(jawaban[i].getResponse() || '').trim();
    }
  }
  if (!studentSessionId) return;

  UrlFetchApp.fetch(CBT_BASE + '/api/webhook/form-submit', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ studentSessionId: studentSessionId, secret: CBT_SECRET }),
    muteHttpExceptions: true,
  });
}

/** Cari kolom ID Sesi; buat di akhir formulir bila belum ada. */
function cbtSiapkanKolomSesi_(form) {
  var items = form.getItems(FormApp.ItemType.TEXT);
  for (var i = 0; i < items.length; i++) {
    if (items[i].getTitle().trim() === CBT_SESSION_FIELD) {
      return items[i];
    }
  }
  return form
    .addTextItem()
    .setTitle(CBT_SESSION_FIELD)
    .setHelpText('Terisi otomatis oleh aplikasi CBT. Jangan diubah atau dikosongkan.');
}

/** Pasang pemicu kirim formulir (hapus dulu pemicu lama agar tidak dobel). */
function cbtPasangPemicu_(form) {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'onFormSubmit') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('onFormSubmit').forForm(form).onFormSubmit().create();
}

/** Kenali kolom berdasarkan judul pertanyaan. */
function cbtKenaliKolom_(judul) {
  var t = String(judul || '').toLowerCase();
  if (/\\bnama\\b/.test(t)) return 'name';
  if (/\\bkelas\\b|\\brombel\\b/.test(t)) return 'class';
  if (/\\bnis\\b|nomor\\s*(peserta|ujian|induk)/.test(t)) return 'nis';
  return null;
}

/**
 * Petakan kolom identitas ke parameter "entry.xxxx" dengan membuat satu
 * tautan pra-isi berisi penanda unik, lalu membaca kembali nomor entry-nya.
 */
function cbtPetakanKolom_(form, sessionItem) {
  var targets = [{ field: 'session', item: sessionItem }];
  var terpakai = { session: true };

  var items = form.getItems();
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var tipe = item.getType();
    if (tipe !== FormApp.ItemType.TEXT && tipe !== FormApp.ItemType.PARAGRAPH_TEXT) continue;
    if (item.getId() === sessionItem.getId()) continue;

    var field = cbtKenaliKolom_(item.getTitle());
    if (!field || terpakai[field]) continue;
    terpakai[field] = true;
    targets.push({ field: field, item: item });
  }

  var response = form.createResponse();
  for (var j = 0; j < targets.length; j++) {
    var penanda = 'CBTX' + j;
    var t = targets[j];
    var jawaban = t.item.getType() === FormApp.ItemType.PARAGRAPH_TEXT
      ? t.item.asParagraphTextItem().createResponse(penanda)
      : t.item.asTextItem().createResponse(penanda);
    response = response.withItemResponse(jawaban);
  }

  var url = response.toPrefilledUrl();
  var peta = {};
  for (var k = 0; k < targets.length; k++) {
    var cocok = url.match(new RegExp('(entry\\\\.\\\\d+)=CBTX' + k + '(?![0-9])'));
    if (cocok) peta[targets[k].field] = cocok[1];
  }
  return peta;
}

function cbtRingkasan_(prefill) {
  var label = { name: 'Nama', class: 'Kelas', nis: 'NIS', session: CBT_SESSION_FIELD };
  var baris = [];
  var kunci = ['name', 'class', 'nis', 'session'];
  for (var i = 0; i < kunci.length; i++) {
    baris.push('- ' + label[kunci[i]] + ': ' + (prefill[kunci[i]] ? 'terhubung' : 'tidak ditemukan'));
  }
  return 'Kolom yang terhubung:\\n' + baris.join('\\n');
}
`;
}
