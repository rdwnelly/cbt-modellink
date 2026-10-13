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
