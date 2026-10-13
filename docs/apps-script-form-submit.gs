/**
 * CBT E School — Integrasi Google Form Otomatis
 *
 * Cara pakai (cukup sekali per Google Form):
 *   1. Tempel seluruh isi berkas ini ke Apps Script milik Google Form Anda.
 *   2. Pilih fungsi "pasangIntegrasiCBT" pada daftar fungsi, lalu klik Run.
 *   3. Izinkan akses saat Google meminta persetujuan.
 *
 * Skrip akan menyiapkan kolom "ID Sesi CBT", memasang pemicu kirim
 * formulir, mendeteksi kolom Nama/Kelas/NIS, lalu mendaftarkan form ini ke CBT.
 */

var CBT_BASE = 'https://DOMAIN-CBT-ANDA';
var CBT_SECRET = 'GANTI_DENGAN_KODE_KEAMANAN_DARI_PENGATURAN';
var CBT_SESSION_FIELD = 'ID Sesi CBT';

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
  Logger.log('Integrasi CBT aktif.\n' + ringkasan);
  try {
    FormApp.getUi().alert('Integrasi CBT E School berhasil dipasang.\n\n' + ringkasan);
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
  if (/\bnama\b/.test(t)) return 'name';
  if (/\bkelas\b|\brombel\b/.test(t)) return 'class';
  if (/\bnis\b|nomor\s*(peserta|ujian|induk)/.test(t)) return 'nis';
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
    var cocok = url.match(new RegExp('(entry\\.\\d+)=CBTX' + k + '(?![0-9])'));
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
  return 'Kolom yang terhubung:\n' + baris.join('\n');
}
