// Mode Soal Aman — ambil & urai Google Form publik di server (HANYA dipakai di server).
//
// Halaman viewform Google memuat seluruh struktur soal di variabel FB_PUBLIC_LOAD_DATA_.
// Kita mengurainya menjadi struktur sederhana untuk ditampilkan ulang oleh aplikasi, lalu
// jawaban dikirim kembali ke endpoint formResponse milik Google (form & webhook tetap sama).
//
// Bila form memakai fitur yang tidak bisa ditampilkan ulang dengan aman (wajib login Google,
// unggah file, lompatan bagian bersyarat, gambar pada pilihan, dsb.) fungsi mengembalikan
// { supported: false, reason } dan halaman ujian kembali memakai iframe biasa.

const FORM_HOST = 'https://docs.google.com';
const CACHE_TTL_MS = 2 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12000;
const cache = new Map(); // url → { at, value }

// Kode tipe item Google Form
const T = {
  SHORT: 0,
  PARAGRAPH: 1,
  RADIO: 2,
  DROPDOWN: 3,
  CHECKBOX: 4,
  SCALE: 5,
  TEXT: 6,
  GRID: 7,
  SECTION: 8,
  DATE: 9,
  TIME: 10,
  IMAGE: 11,
  VIDEO: 12,
  FILE: 13,
};

const UNSUPPORTED = { reason: '' };

function unsupported(reason) {
  return { supported: false, reason };
}

function decodeHtml(str) {
  return String(str)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function extractLoadData(html) {
  const start = html.indexOf('FB_PUBLIC_LOAD_DATA_');
  if (start === -1) return null;
  const eq = html.indexOf('=', start);
  const end = html.indexOf(';</script>', eq);
  if (eq === -1 || end === -1) return null;
  try {
    return JSON.parse(html.slice(eq + 1, end).trim());
  } catch {
    return null;
  }
}

/**
 * Peta id item → URL gambar yang tampil pada item itu di HTML viewform.
 * Gambar di Google Form hanya ada di HTML (bukan di FB_PUBLIC_LOAD_DATA_).
 */
function extractItemImages(html) {
  const map = new Map();
  const marker = /data-params="%\.@\.\[(\d+),|data-item-id="(\d+)"/g;
  const hits = [];
  let m;
  while ((m = marker.exec(html))) hits.push({ id: Number(m[1] || m[2]), index: m.index });
  for (let i = 0; i < hits.length; i++) {
    const chunk = html.slice(hits[i].index, i + 1 < hits.length ? hits[i + 1].index : undefined);
    const imgRe = /<img[^>]+src="(https:\/\/lh\d+(?:-[a-z]+)?\.googleusercontent\.com\/[^"]+)"/g;
    let im;
    while ((im = imgRe.exec(chunk))) {
      const list = map.get(hits[i].id) || [];
      const url = decodeHtml(im[1]);
      if (!list.includes(url)) list.push(url);
      map.set(hits[i].id, list);
    }
  }
  return map;
}

function hasImageData(value) {
  return Array.isArray(value) && typeof value[0] === 'string' && value[0].length > 10;
}

/** Urai FB_PUBLIC_LOAD_DATA_ menjadi struktur sederhana untuk tampilan aman. */
export function parseGoogleForm(data, html, publicPath) {
  const info = data?.[1];
  const rawItems = info?.[1];
  if (!Array.isArray(rawItems)) return unsupported('Struktur form tidak dikenali.');

  const images = extractItemImages(html);
  const sections = [{ id: 'awal', title: '', description: '', items: [] }];
  let questionCount = 0;

  for (const item of rawItems) {
    const [itemId, title, description, type, answers] = item;
    const base = {
      id: itemId,
      title: title || '',
      description: description || '',
      images: images.get(itemId) || [],
    };
    // Item punya data gambar tapi URL-nya tidak ditemukan → jangan tampilkan soal tanpa gambar
    const wantsImage = type === T.IMAGE || hasImageData(item[9]);
    if (wantsImage && base.images.length === 0) {
      return unsupported('Gambar soal tidak dapat dimuat.');
    }

    if (type === T.SECTION) {
      sections.push({ id: String(itemId), title: base.title, description: base.description, items: [] });
      continue;
    }
    const section = sections[sections.length - 1];

    if (type === T.FILE) return unsupported('Form memakai unggah file.');
    if (type === T.VIDEO) return unsupported('Form memuat video.');

    if (type === T.TEXT || type === T.IMAGE) {
      section.items.push({ ...base, kind: type === T.IMAGE ? 'image' : 'text' });
      continue;
    }

    const first = Array.isArray(answers) ? answers[0] : null;
    if (!first) continue;
    const entryId = first[0];
    const required = first[2] === 1 || first[2] === true;

    if (type === T.SHORT || type === T.PARAGRAPH) {
      section.items.push({ ...base, kind: type === T.SHORT ? 'short' : 'paragraph', entry: String(entryId), required });
      questionCount++;
      continue;
    }

    if (type === T.RADIO || type === T.DROPDOWN || type === T.CHECKBOX) {
      const rawOptions = Array.isArray(first[1]) ? first[1] : [];
      const options = [];
      let hasOther = false;
      for (const opt of rawOptions) {
        // opt[2] = lompat ke bagian lain berdasarkan jawaban → logika bersyarat tidak didukung
        if (opt[2] !== null && opt[2] !== undefined) return unsupported('Form memakai lompatan bagian bersyarat.');
        if (hasImageData(opt[5])) return unsupported('Pilihan jawaban memakai gambar.');
        if (opt[4] === 1 || opt[4] === true) {
          hasOther = true;
          continue;
        }
        options.push(String(opt[0] ?? ''));
      }
      section.items.push({
        ...base,
        kind: type === T.RADIO ? 'radio' : type === T.DROPDOWN ? 'dropdown' : 'checkbox',
        entry: String(entryId),
        required,
        options,
        hasOther,
      });
      questionCount++;
      continue;
    }

    if (type === T.SCALE) {
      const opts = (Array.isArray(first[1]) ? first[1] : []).map((o) => String(o[0]));
      const labels = Array.isArray(first[3]) ? first[3] : [];
      section.items.push({
        ...base,
        kind: 'scale',
        entry: String(entryId),
        required,
        options: opts,
        lowLabel: labels[0] || '',
        highLabel: labels[1] || '',
      });
      questionCount++;
      continue;
    }

    if (type === T.GRID) {
      const rows = (Array.isArray(answers) ? answers : []).map((row) => ({
        entry: String(row[0]),
        label: Array.isArray(row[3]) ? String(row[3][0] ?? '') : '',
        required: row[2] === 1 || row[2] === true,
      }));
      const columns = (Array.isArray(first[1]) ? first[1] : []).map((c) => String(c[0]));
      // row[11][0] = 1 → kotak centang per baris (checkbox grid)
      const multi = Array.isArray(first[11]) && first[11][0] === 1;
      section.items.push({ ...base, kind: multi ? 'checkgrid' : 'grid', rows, columns, required: rows.some((r) => r.required) });
      questionCount++;
      continue;
    }

    if (type === T.DATE) {
      const flags = Array.isArray(first[7]) ? first[7] : [];
      if (flags[0] === 1) return unsupported('Pertanyaan tanggal + jam tidak didukung.');
      if (flags[1] === 0) return unsupported('Pertanyaan tanggal tanpa tahun tidak didukung.');
      section.items.push({ ...base, kind: 'date', entry: String(entryId), required });
      questionCount++;
      continue;
    }

    if (type === T.TIME) {
      const flags = Array.isArray(first[6]) ? first[6] : [];
      if (flags[0] === 1) return unsupported('Pertanyaan durasi tidak didukung.');
      section.items.push({ ...base, kind: 'time', entry: String(entryId), required });
      questionCount++;
      continue;
    }

    return unsupported(`Jenis pertanyaan belum didukung (kode ${type}).`);
  }

  if (questionCount === 0) return unsupported('Form tidak memiliki pertanyaan.');

  const fbzx = html.match(/name="fbzx"\s+value="(-?\d+)"/)?.[1] || '';
  const requiresEmail = /name="emailAddress"/.test(html);

  return {
    supported: true,
    form: {
      title: info?.[8] || data?.[3] || '',
      description: info?.[0] || '',
      requiresEmail,
      sections: sections.filter((s, i) => i === 0 || s.items.length > 0 || s.title),
    },
    meta: { publicPath, fbzx, pageCount: sections.length },
  };
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
        ...(options.headers || {}),
      },
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ambil & urai form (dengan cache singkat agar ratusan siswa tidak membebani Google).
 * Mengembalikan { supported, reason?, form?, meta? }.
 */
export async function loadGoogleForm(formUrl) {
  let url;
  try {
    url = new URL(formUrl);
  } catch {
    return unsupported('Tautan Google Form tidak valid.');
  }
  if (url.hostname !== 'docs.google.com' || !url.pathname.includes('/forms/')) {
    return unsupported('Tautan bukan Google Form.');
  }
  // Selalu buka halaman viewform polos (tanpa embedded / prefill)
  url.search = '';
  url.pathname = url.pathname.replace(/\/(edit|viewform|formResponse|prefill)[^/]*$/, '/viewform');
  if (!url.pathname.endsWith('/viewform')) url.pathname = url.pathname.replace(/\/?$/, '/viewform');
  const key = url.toString();

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  let value;
  try {
    const res = await fetchWithTimeout(key, { redirect: 'follow' });
    const finalUrl = new URL(res.url);
    if (finalUrl.hostname.includes('accounts.google.com') || finalUrl.pathname.includes('ServiceLogin')) {
      value = unsupported('Form mewajibkan login akun Google.');
    } else if (!res.ok) {
      value = unsupported(`Google Form tidak dapat dibuka (HTTP ${res.status}).`);
    } else {
      const html = await res.text();
      const publicMatch = finalUrl.pathname.match(/\/forms\/d\/e\/([A-Za-z0-9_-]+)/);
      const data = extractLoadData(html);
      if (!data) {
        value = unsupported(
          /closedform|tidak lagi menerima|no longer accepting/i.test(html)
            ? 'Form sudah tidak menerima jawaban.'
            : 'Data form tidak ditemukan.'
        );
      } else if (!publicMatch) {
        value = unsupported('Alamat publik form tidak ditemukan.');
      } else {
        value = parseGoogleForm(data, html, `/forms/d/e/${publicMatch[1]}`);
      }
    }
  } catch (err) {
    value = unsupported(err?.name === 'AbortError' ? 'Google Form terlalu lama merespons.' : 'Gagal menghubungi Google Form.');
  }

  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Semua entry yang ada di form (untuk memvalidasi jawaban kiriman klien). */
export function collectEntries(form) {
  const entries = new Map(); // entry → item
  for (const section of form.sections) {
    for (const item of section.items) {
      if (item.entry) entries.set(item.entry, item);
      if (item.rows) for (const row of item.rows) entries.set(row.entry, { ...item, rowRequired: row.required });
    }
  }
  return entries;
}

/**
 * Kirim jawaban ke Google (formResponse). answers: { [entry]: string | string[] }
 * Mengembalikan { ok, status }.
 */
export async function submitGoogleForm(meta, form, answers, { email, others } = {}) {
  const body = new URLSearchParams();
  const items = collectEntries(form);

  for (const [entry, value] of Object.entries(answers)) {
    const item = items.get(entry);
    if (!item) continue;
    if (item.kind === 'date' && typeof value === 'string') {
      const [y, mo, d] = value.split('-');
      if (y && mo && d) {
        body.append(`entry.${entry}_year`, y);
        body.append(`entry.${entry}_month`, String(Number(mo)));
        body.append(`entry.${entry}_day`, String(Number(d)));
      }
      continue;
    }
    if (item.kind === 'time' && typeof value === 'string') {
      const [h, mi] = value.split(':');
      if (h && mi) {
        body.append(`entry.${entry}_hour`, h);
        body.append(`entry.${entry}_minute`, mi);
      }
      continue;
    }
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) {
      if (v === '__other_option__') {
        body.append(`entry.${entry}`, '__other_option__');
        body.append(`entry.${entry}.other_option_response`, String(others?.[entry] || ''));
      } else if (v !== '' && v !== null && v !== undefined) {
        body.append(`entry.${entry}`, String(v));
      }
    }
  }

  if (email) body.append('emailAddress', email);
  body.append('fvv', '1');
  body.append('pageHistory', Array.from({ length: meta.pageCount }, (_, i) => i).join(','));
  if (meta.fbzx) body.append('fbzx', meta.fbzx);

  const res = await fetchWithTimeout(`${FORM_HOST}${meta.publicPath}/formResponse`, {
    method: 'POST',
    redirect: 'follow',
    body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
  });
  const text = await res.text().catch(() => '');
  // Bila ditolak, Google menampilkan ulang form (berisi item pertanyaan); halaman konfirmasi tidak
  const showsFormAgain = /data-params="%\.@\./.test(text);
  return { ok: res.ok && !showsFormAgain, status: res.status };
}

export { UNSUPPORTED };
