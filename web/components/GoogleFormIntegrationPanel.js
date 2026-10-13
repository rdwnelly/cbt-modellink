'use client';

import { useState } from 'react';
import {
  KeyRound,
  Copy,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Unlink,
  Eye,
  EyeOff,
  Wand2,
} from 'lucide-react';
import { buildAutoSetupScript, PREFILL_FIELD_LABELS, SESSION_QUESTION_TITLE } from '@/lib/googleForm';
import { copyToClipboard, formatDateTime } from '@/lib/utils';
import styles from '@/app/admin/pengaturan/page.module.css';

const PREFILL_ORDER = ['name', 'class', 'nis', 'session'];

function Step({ number, title, description, children, done }) {
  return (
    <section className={styles.stepItem}>
      <div className={`${styles.stepNumber} ${done ? styles.stepNumberDone : ''}`} aria-hidden="true">
        {done ? <CheckCircle2 className="w-4 h-4" /> : number}
      </div>
      <div className={styles.stepBody}>
        <h4 className={styles.stepTitle}>{title}</h4>
        {description && <p className={styles.stepDesc}>{description}</p>}
        {children}
      </div>
    </section>
  );
}

export default function GoogleFormIntegrationPanel({ integration, onRefresh, showToast }) {
  const [busy, setBusy] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  const secret = integration?.webhook_secret || '';
  const forms = integration?.forms || {};
  const formIds = Object.keys(forms);
  const enabled = integration?.enabled !== false;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(origin);
  const script = secret ? buildAutoSetupScript(origin, secret) : '';

  const runAction = async (action, payload, successFallback) => {
    setBusy(action + (payload?.formId || ''));
    try {
      const res = await fetch('/api/admin/pengaturan/integrasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || successFallback, 'success');
        await onRefresh();
      } else {
        showToast(data.error || 'Aksi gagal dijalankan', 'error');
      }
    } catch {
      showToast('Gagal terhubung ke server', 'error');
    } finally {
      setBusy('');
    }
  };

  const copy = async (text, label) => {
    const ok = await copyToClipboard(text);
    showToast(ok ? `${label} disalin.` : `Gagal menyalin ${label.toLowerCase()}.`, ok ? 'success' : 'error');
  };

  return (
    <div className={styles.integrationWrap}>
      {/* Ringkasan status */}
      <div className={`${styles.statusBanner} ${formIds.length > 0 && enabled ? styles.statusBannerOk : ''}`}>
        <div className={styles.statusBannerIcon}>
          {formIds.length > 0 && enabled ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
        </div>
        <div>
          <strong className={styles.statusBannerTitle}>
            {!secret
              ? 'Integrasi belum dikonfigurasi'
              : !enabled
              ? 'Integrasi dinonaktifkan'
              : formIds.length === 0
              ? 'Menunggu formulir pertama dipasang'
              : `${formIds.length} formulir terhubung otomatis`}
          </strong>
          <p className={styles.statusBannerText}>
            Setelah terpasang, identitas siswa terisi otomatis di Google Form dan status siswa langsung
            menjadi <strong>Selesai</strong> begitu formulir dikirim. Tidak perlu lagi mengatur tautan pra-isi
            di setiap sesi ujian.
          </p>
        </div>
        {secret && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => runAction('toggle', { enabled: !enabled }, 'Status integrasi diperbarui.')}
            disabled={busy === 'toggle'}
          >
            {enabled ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
        )}
      </div>

      {isLocalhost && (
        <div className={styles.warningNote}>
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Anda membuka halaman ini dari <code>{origin}</code>. Alamat tersebut tidak bisa dihubungi Google,
            jadi skrip di bawah hanya berfungsi untuk uji coba lokal. Buka halaman ini dari alamat publik
            aplikasi sebelum menyalin skrip.
          </span>
        </div>
      )}

      <div className={styles.stepList}>
        <Step
          number={1}
          title="Buat kode keamanan sekolah"
          description="Kode ini dipakai Google Form untuk membuktikan bahwa kiriman memang berasal dari sekolah Anda. Cukup dibuat satu kali."
          done={Boolean(secret)}
        >
          {secret ? (
            <div className={styles.secretRow}>
              <code className={styles.secretValue}>
                {showSecret ? secret : `${secret.slice(0, 6)}${'•'.repeat(Math.max(0, secret.length - 6))}`}
              </code>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShowSecret((v) => !v)}
                aria-label={showSecret ? 'Sembunyikan kode' : 'Tampilkan kode'}
              >
                {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(secret, 'Kode keamanan')}>
                <Copy className="w-4 h-4" />
                <span>Salin</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => runAction('generate', {}, 'Kode keamanan diganti.')}
                disabled={busy === 'generate'}
                title="Ganti kode bila bocor. Semua formulir harus dipasang ulang."
              >
                <RefreshCw className="w-4 h-4" />
                <span>Ganti</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => runAction('generate', {}, 'Kode keamanan dibuat.')}
              disabled={busy === 'generate'}
            >
              <KeyRound className="w-4 h-4" />
              <span>{busy === 'generate' ? 'Membuat...' : 'Buat Kode Keamanan'}</span>
            </button>
          )}
        </Step>

        <Step
          number={2}
          title="Salin skrip pemasangan"
          description="Skrip ini sudah terisi alamat server dan kode keamanan sekolah Anda. Jangan dibagikan ke siswa."
          done={Boolean(secret)}
        >
          {secret ? (
            <>
              <textarea
                readOnly
                rows={6}
                className={`form-input ${styles.scriptBox}`}
                value={script}
                onFocus={(e) => e.target.select()}
                aria-label="Skrip Apps Script"
              />
              <button type="button" className="btn btn--primary btn--sm" onClick={() => copy(script, 'Skrip')}>
                <Copy className="w-4 h-4" />
                <span>Salin Skrip</span>
              </button>
            </>
          ) : (
            <p className={styles.stepLocked}>Selesaikan langkah 1 terlebih dahulu.</p>
          )}
        </Step>

        <Step
          number={3}
          title="Jalankan skrip di Google Form"
          description="Lakukan sekali untuk setiap Google Form yang dipakai ujian."
          done={formIds.length > 0}
        >
          <ol className={styles.subSteps}>
            <li>Buka Google Form ujian Anda.</li>
            <li>
              Klik menu titik tiga di kanan atas, lalu pilih <strong>Apps Script</strong>.
            </li>
            <li>
              Hapus seluruh isi editor, tempel skrip dari langkah 2, lalu simpan dengan <strong>Ctrl/Cmd + S</strong>.
            </li>
            <li>
              Pada daftar fungsi di bagian atas, pilih <strong>pasangIntegrasiCBT</strong>, lalu klik{' '}
              <strong>Run</strong>.
            </li>
            <li>
              Google akan meminta izin akses. Pilih akun Anda, klik <strong>Advanced</strong> →{' '}
              <strong>Go to … (unsafe)</strong>, lalu <strong>Allow</strong>. Ini normal karena skrip belum
              diverifikasi Google, dan skrip hanya berjalan di formulir Anda sendiri.
            </li>
          </ol>
          <div className={styles.infoNote}>
            <Wand2 className="w-4 h-4 shrink-0" />
            <span>
              Skrip akan menambahkan pertanyaan <strong>{SESSION_QUESTION_TITLE}</strong> di akhir formulir
              (terisi otomatis, jangan dihapus), memasang pemicu kirim formulir, lalu mendeteksi pertanyaan
              Nama, Kelas, dan NIS yang sudah ada.
            </span>
          </div>
        </Step>

        <Step
          number={4}
          title="Periksa hasil pemasangan"
          description="Formulir yang berhasil dipasang akan muncul di daftar berikut."
          done={formIds.length > 0}
        >
          <button type="button" className="btn btn--ghost btn--sm" onClick={onRefresh}>
            <RefreshCw className="w-4 h-4" />
            <span>Periksa Sekarang</span>
          </button>

          {formIds.length === 0 ? (
            <p className={styles.stepLocked}>
              Belum ada formulir terdaftar. Jalankan langkah 3, lalu klik Periksa Sekarang.
            </p>
          ) : (
            <ul className={styles.formList}>
              {formIds.map((id) => {
                const form = forms[id];
                const prefill = form.prefill || {};
                return (
                  <li key={id} className={styles.formItem}>
                    <div className={styles.formItemMain}>
                      <span className={styles.formItemTitle}>{form.title || 'Google Form'}</span>
                      <span className={styles.formItemMeta}>
                        Terhubung {form.registered_at ? formatDateTime(form.registered_at) : '-'}
                      </span>
                      <div className={styles.fieldBadges}>
                        {PREFILL_ORDER.map((field) => (
                          <span
                            key={field}
                            className={`${styles.fieldBadge} ${prefill[field] ? styles.fieldBadgeOn : ''}`}
                            title={
                              prefill[field]
                                ? `${PREFILL_FIELD_LABELS[field]} terhubung (${prefill[field]})`
                                : `Pertanyaan ${PREFILL_FIELD_LABELS[field]} tidak ditemukan di formulir ini`
                            }
                          >
                            {PREFILL_FIELD_LABELS[field]}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className={styles.formItemActions}>
                      {form.published_url && (
                        <a
                          href={form.published_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn--ghost btn--sm"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Buka</span>
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => runAction('disconnect', { formId: id }, 'Formulir dilepas.')}
                        disabled={busy === `disconnect${id}`}
                        title="Lepas formulir dari daftar integrasi"
                      >
                        <Unlink className="w-4 h-4" />
                        <span>Lepas</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Step>
      </div>
    </div>
  );
}
