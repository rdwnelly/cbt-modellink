'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Send, ShieldCheck, AlertTriangle, Lock } from 'lucide-react';
import styles from './SecureExamForm.module.css';

const OTHER = '__other_option__';

function readDraft(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isEmpty(v) {
  return v === undefined || v === null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');
}

/**
 * Mode Soal Aman — menampilkan soal Google Form langsung di halaman ujian.
 * Teks soal tidak bisa diseleksi / disalin / dicari (termasuk iPhone), tempel ke jawaban
 * diblokir & dicatat. Jawaban dikirim ke Google Form yang sama lewat server.
 *
 * Props:
 *  - data: { form, prefilled }   (dari GET /api/ujian/[id]/soal)
 *  - sessionId, deviceId, copyPasteAllowed
 *  - onViolation(type, description)
 *  - onSubmitted()
 * Ref: submit({ auto }) — dipanggil halaman saat waktu habis.
 */
const SecureExamForm = forwardRef(function SecureExamForm(
  { data, sessionId, deviceId, copyPasteAllowed, onViolation, onSubmitted },
  ref
) {
  const { form, prefilled = {} } = data;
  const draftKey = `exam_answers_${sessionId}`;
  const [answers, setAnswers] = useState(() => readDraft(draftKey)?.answers || {});
  const [others, setOthers] = useState(() => readDraft(draftKey)?.others || {});
  const [email, setEmail] = useState(() => readDraft(draftKey)?.email || '');
  const [missing, setMissing] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const sentRef = useRef(false);

  // Simpan draf jawaban di perangkat (aman saat halaman dimuat ulang / terkunci sementara)
  useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ answers, others, email, at: Date.now() }));
    } catch {
      // kuota penuh — abaikan
    }
  }, [answers, others, email, draftKey]);

  const questions = useMemo(() => {
    const list = [];
    for (const s of form.sections) {
      for (const item of s.items) {
        if (item.entry || item.rows) list.push(item);
      }
    }
    return list;
  }, [form]);

  // Pertanyaan identitas (nama/kelas/NIS/sesi) diisi otomatis oleh server
  const isLocked = (item) => Boolean(item.entry && prefilled[item.entry]);

  const answeredCount = questions.filter((q) => {
    if (isLocked(q)) return true;
    if (q.rows) return q.rows.some((r) => !isEmpty(answers[r.entry]));
    return !isEmpty(answers[q.entry]);
  }).length;

  const setAnswer = (entry, value) => {
    setAnswers((prev) => ({ ...prev, [entry]: value }));
    setMissing((prev) => prev.filter((m) => m !== entry));
  };

  const toggleCheckbox = (entry, option) => {
    const current = Array.isArray(answers[entry]) ? answers[entry] : [];
    setAnswer(entry, current.includes(option) ? current.filter((o) => o !== option) : [...current, option]);
  };

  // ---------- Perlindungan kolom jawaban ----------
  const blockPaste = (e) => {
    if (copyPasteAllowed) return;
    e.preventDefault();
    onViolation?.('copy_paste', 'Mencoba menempel teks ke kolom jawaban');
  };
  const blockCopy = (e) => {
    if (copyPasteAllowed) return;
    e.preventDefault();
    onViolation?.('copy_paste', e.type === 'cut' ? 'Mencoba memotong teks jawaban' : 'Mencoba menyalin teks jawaban');
  };
  const blockDrop = (e) => {
    if (copyPasteAllowed) return;
    e.preventDefault();
    onViolation?.('copy_paste', 'Mencoba menyeret teks ke kolom jawaban');
  };
  // iOS: tempel lewat menu "Tempel" memicu beforeinput insertFromPaste
  const blockBeforeInput = (e) => {
    if (copyPasteAllowed) return;
    const t = e.nativeEvent?.inputType || '';
    if (t === 'insertFromPaste' || t === 'insertFromDrop' || t === 'insertFromPasteAsQuotation') {
      e.preventDefault();
      onViolation?.('copy_paste', 'Mencoba menempel teks ke kolom jawaban');
    }
  };
  const guardProps = {
    onPaste: blockPaste,
    onCopy: blockCopy,
    onCut: blockCopy,
    onDrop: blockDrop,
    onBeforeInput: blockBeforeInput,
    autoComplete: 'off',
    autoCorrect: 'off',
    autoCapitalize: 'sentences',
    spellCheck: false,
    'data-gramm': 'false',
  };

  const findMissing = () => {
    const list = [];
    for (const q of questions) {
      if (isLocked(q)) continue;
      if (q.rows) {
        for (const r of q.rows) if (r.required && isEmpty(answers[r.entry])) list.push(r.entry);
      } else if (q.required) {
        const v = answers[q.entry];
        const otherEmpty =
          (v === OTHER || (Array.isArray(v) && v.includes(OTHER))) && isEmpty(others[q.entry]);
        if (isEmpty(v) || otherEmpty) list.push(q.entry);
      }
    }
    return list;
  };

  const send = useCallback(
    async ({ auto = false } = {}) => {
      if (sentRef.current) return { ok: true };
      setSending(true);
      setError('');
      try {
        const res = await fetch(`/api/ujian/${sessionId}/soal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers, others, email, deviceId, auto }),
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && (body.success || auto)) {
          sentRef.current = true;
          try {
            localStorage.removeItem(draftKey);
          } catch {
            // abaikan
          }
          onSubmitted?.(body);
          return { ok: true };
        }
        if (Array.isArray(body.missing)) setMissing(body.missing);
        setError(body.error || 'Gagal mengirim jawaban. Coba lagi.');
        return { ok: false };
      } catch {
        setError('Koneksi terputus. Jawaban tetap tersimpan di perangkat, coba kirim lagi.');
        return { ok: false };
      } finally {
        setSending(false);
        setConfirming(false);
      }
    },
    [answers, others, email, deviceId, sessionId, draftKey, onSubmitted]
  );

  useImperativeHandle(ref, () => ({ submit: send }), [send]);

  const handleSubmitClick = () => {
    const list = findMissing();
    if (form.requiresEmail && !/^\S+@\S+\.\S+$/.test(email)) list.unshift('__email__');
    setMissing(list);
    if (list.length > 0) {
      setError(`${list.length} pertanyaan wajib belum dijawab (ditandai merah).`);
      const firstId = list[0] === '__email__' ? 'q-email' : `q-${list[0]}`;
      document.getElementById(firstId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setError('');
    setConfirming(true);
  };

  const isMissing = (item) =>
    item.rows ? item.rows.some((r) => missing.includes(r.entry)) : missing.includes(item.entry);

  let number = 0;

  const renderItem = (item) => {
    if (item.kind === 'text') {
      return (
        <div key={item.id} className={styles.infoBlock}>
          {item.title && <h3 className={styles.infoTitle}>{item.title}</h3>}
          {item.description && <p className={styles.desc}>{item.description}</p>}
          {item.images.map((src) => (
            // Gambar dari Google Form (googleusercontent); next/image butuh konfigurasi domain
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" className={styles.image} draggable={false} />
          ))}
        </div>
      );
    }
    if (item.kind === 'image') {
      return (
        <figure key={item.id} className={styles.infoBlock}>
          {item.images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt={item.title || ''} className={styles.image} draggable={false} />
          ))}
          {item.title && <figcaption className={styles.desc}>{item.title}</figcaption>}
        </figure>
      );
    }

    const locked = isLocked(item);
    if (!locked) number += 1;
    const value = locked ? prefilled[item.entry] : answers[item.entry];

    return (
      <section
        key={item.id}
        id={item.entry ? `q-${item.entry}` : `q-${item.rows?.[0]?.entry}`}
        className={`${styles.question} ${isMissing(item) ? styles.questionMissing : ''} ${locked ? styles.questionLocked : ''}`}
      >
        <div className={styles.qHead}>
          {!locked && <span className={styles.qNumber}>{number}</span>}
          <h3 className={styles.qTitle}>
            {item.title}
            {item.required && !locked && <span className={styles.req} aria-label="wajib"> *</span>}
          </h3>
        </div>
        {item.description && <p className={styles.desc}>{item.description}</p>}
        {item.images.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className={styles.image} draggable={false} />
        ))}

        {locked ? (
          <div className={styles.lockedValue}>
            <Lock className="w-4 h-4" />
            <span>{value}</span>
            <span className={styles.lockedHint}>diisi otomatis</span>
          </div>
        ) : item.kind === 'short' ? (
          <input
            className={styles.input}
            value={value || ''}
            onChange={(e) => setAnswer(item.entry, e.target.value)}
            placeholder="Jawaban Anda"
            aria-label={item.title}
            {...guardProps}
          />
        ) : item.kind === 'paragraph' ? (
          <textarea
            className={`${styles.input} ${styles.textarea}`}
            value={value || ''}
            onChange={(e) => setAnswer(item.entry, e.target.value)}
            placeholder="Jawaban Anda"
            rows={4}
            aria-label={item.title}
            {...guardProps}
          />
        ) : item.kind === 'radio' || item.kind === 'checkbox' ? (
          <div className={styles.options} role={item.kind === 'radio' ? 'radiogroup' : 'group'} aria-label={item.title}>
            {item.options.map((opt) => {
              const checked = item.kind === 'radio' ? value === opt : Array.isArray(value) && value.includes(opt);
              return (
                <label key={opt} className={`${styles.option} ${checked ? styles.optionChecked : ''}`}>
                  <input
                    type={item.kind}
                    name={`e${item.entry}`}
                    checked={checked}
                    onChange={() => (item.kind === 'radio' ? setAnswer(item.entry, opt) : toggleCheckbox(item.entry, opt))}
                  />
                  <span className={styles.optionText}>{opt}</span>
                </label>
              );
            })}
            {item.hasOther && (
              <div className={styles.otherRow}>
                <label
                  className={`${styles.option} ${
                    (item.kind === 'radio' ? value === OTHER : Array.isArray(value) && value.includes(OTHER))
                      ? styles.optionChecked
                      : ''
                  }`}
                >
                  <input
                    type={item.kind}
                    name={`e${item.entry}`}
                    checked={item.kind === 'radio' ? value === OTHER : Array.isArray(value) && value.includes(OTHER)}
                    onChange={() => (item.kind === 'radio' ? setAnswer(item.entry, OTHER) : toggleCheckbox(item.entry, OTHER))}
                  />
                  <span className={styles.optionText}>Lainnya:</span>
                </label>
                <input
                  className={styles.input}
                  value={others[item.entry] || ''}
                  onChange={(e) => {
                    setOthers((p) => ({ ...p, [item.entry]: e.target.value }));
                    if (item.kind === 'radio') setAnswer(item.entry, OTHER);
                    else if (!(Array.isArray(value) && value.includes(OTHER))) toggleCheckbox(item.entry, OTHER);
                  }}
                  aria-label="Jawaban lainnya"
                  {...guardProps}
                />
              </div>
            )}
          </div>
        ) : item.kind === 'dropdown' ? (
          <select
            className={styles.input}
            value={value || ''}
            onChange={(e) => setAnswer(item.entry, e.target.value)}
            aria-label={item.title}
          >
            <option value="">Pilih jawaban</option>
            {item.options.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        ) : item.kind === 'scale' ? (
          <div className={styles.scale}>
            {item.lowLabel && <span className={styles.scaleLabel}>{item.lowLabel}</span>}
            <div className={styles.scaleOptions}>
              {item.options.map((opt) => (
                <label key={opt} className={`${styles.scaleOption} ${value === opt ? styles.optionChecked : ''}`}>
                  <input type="radio" name={`e${item.entry}`} checked={value === opt} onChange={() => setAnswer(item.entry, opt)} />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
            {item.highLabel && <span className={styles.scaleLabel}>{item.highLabel}</span>}
          </div>
        ) : item.kind === 'grid' || item.kind === 'checkgrid' ? (
          <div className={styles.grid}>
            {item.rows.map((row) => (
              <fieldset
                key={row.entry}
                id={`q-${row.entry}`}
                className={`${styles.gridRow} ${missing.includes(row.entry) ? styles.gridRowMissing : ''}`}
              >
                <legend className={styles.gridRowLabel}>
                  {row.label}
                  {row.required && <span className={styles.req}> *</span>}
                </legend>
                <div className={styles.gridCols}>
                  {item.columns.map((col) => {
                    const v = answers[row.entry];
                    const checked = item.kind === 'grid' ? v === col : Array.isArray(v) && v.includes(col);
                    return (
                      <label key={col} className={`${styles.gridCol} ${checked ? styles.optionChecked : ''}`}>
                        <input
                          type={item.kind === 'grid' ? 'radio' : 'checkbox'}
                          name={`e${row.entry}`}
                          checked={checked}
                          onChange={() =>
                            item.kind === 'grid' ? setAnswer(row.entry, col) : toggleCheckbox(row.entry, col)
                          }
                        />
                        <span>{col}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        ) : item.kind === 'date' ? (
          <input
            type="date"
            className={styles.input}
            value={value || ''}
            onChange={(e) => setAnswer(item.entry, e.target.value)}
            aria-label={item.title}
          />
        ) : item.kind === 'time' ? (
          <input
            type="time"
            className={styles.input}
            value={value || ''}
            onChange={(e) => setAnswer(item.entry, e.target.value)}
            aria-label={item.title}
          />
        ) : null}

        {isMissing(item) && (
          <p className={styles.missingNote}>
            <AlertTriangle className="w-4 h-4" /> Pertanyaan ini wajib dijawab.
          </p>
        )}
      </section>
    );
  };

  const total = questions.length;
  const percent = total ? Math.round((answeredCount / total) * 100) : 0;

  return (
    <div className={styles.wrap}>
      {/* Progres pengerjaan */}
      <div className={styles.progress} aria-label={`${answeredCount} dari ${total} pertanyaan dijawab`}>
        <div className={styles.progressBar}>
          <span style={{ width: `${percent}%` }} />
        </div>
        <span className={styles.progressText}>
          {answeredCount}/{total} dijawab
        </span>
        <span className={styles.secureBadge} title="Teks soal dilindungi: tidak bisa diseleksi, disalin, atau dicari">
          <ShieldCheck className="w-3.5 h-3.5" /> Soal terlindungi
        </span>
      </div>

      <div className={styles.paper}>
        <header className={styles.formHead}>
          <h2 className={styles.formTitle}>{form.title}</h2>
          {form.description && <p className={styles.desc}>{form.description}</p>}
          <p className={styles.reqNote}>
            <span className={styles.req}>*</span> wajib diisi
          </p>
        </header>

        {form.requiresEmail && (
          <section id="q-email" className={`${styles.question} ${missing.includes('__email__') ? styles.questionMissing : ''}`}>
            <h3 className={styles.qTitle}>
              Email <span className={styles.req}>*</span>
            </h3>
            <input
              type="email"
              className={styles.input}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setMissing((p) => p.filter((m) => m !== '__email__'));
              }}
              placeholder="nama@contoh.com"
              inputMode="email"
              {...guardProps}
              autoCapitalize="off"
            />
          </section>
        )}

        {form.sections.map((section, si) => (
          <div key={section.id} className={styles.section}>
            {si > 0 && (section.title || section.description) && (
              <div className={styles.sectionHead}>
                {section.title && <h3 className={styles.sectionTitle}>{section.title}</h3>}
                {section.description && <p className={styles.desc}>{section.description}</p>}
              </div>
            )}
            {section.items.map(renderItem)}
          </div>
        ))}

        {error && (
          <p className={styles.error} role="alert">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
          </p>
        )}

        <button type="button" className={`btn btn--primary btn--block ${styles.submit}`} onClick={handleSubmitClick} disabled={sending}>
          {sending ? <span className="spinner spinner--sm" /> : <Send className="w-5 h-5" />}
          <span>{sending ? 'Mengirim…' : 'Kirim Jawaban'}</span>
        </button>
        <p className={styles.footNote}>Jawaban tersimpan otomatis di perangkat ini sampai dikirim.</p>
      </div>

      {confirming && (
        <div className={styles.confirmLayer} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className={styles.confirmCard}>
            <CheckCircle2 className="w-10 h-10 text-emerald-600" />
            <h3 id="confirm-title" className={styles.confirmTitle}>Kirim jawaban sekarang?</h3>
            <p className={styles.confirmText}>
              {answeredCount} dari {total} pertanyaan sudah dijawab. Setelah dikirim, jawaban tidak dapat diubah dan ujian selesai.
            </p>
            <div className={styles.confirmActions}>
              <button type="button" className="btn btn--secondary" onClick={() => setConfirming(false)} disabled={sending}>
                Periksa lagi
              </button>
              <button type="button" className="btn btn--primary" onClick={() => send()} disabled={sending}>
                {sending ? <span className="spinner spinner--sm" /> : 'Ya, kirim'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default SecureExamForm;
