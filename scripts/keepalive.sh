#!/usr/bin/env bash
#
# Penjaga aktivitas Supabase.
#
# Supabase paket gratis menjeda proyek setelah 1 minggu tanpa aktivitas. Proyek yang
# dijeda membuat subdomainnya berhenti dikenali DNS, sehingga login guru/admin dan
# ujian siswa gagal total sampai dipulihkan manual dari dashboard.
#
# Skrip ini melakukan satu kueri ringan ke database supaya proyek tidak pernah
# dianggap menganggur. Dijalankan otomatis oleh .github/workflows/supabase-keepalive.yml,
# dan bisa juga dijalankan manual:
#
#   SUPABASE_URL=https://xxx.supabase.co SUPABASE_ANON_KEY=xxx ./scripts/keepalive.sh
#
set -euo pipefail

: "${SUPABASE_URL:?SUPABASE_URL belum diisi}"
: "${SUPABASE_ANON_KEY:?SUPABASE_ANON_KEY belum diisi}"

# Kueri paling ringan yang tetap menyentuh database (RLS boleh mengosongkan hasilnya)
ENDPOINT="${SUPABASE_URL%/}/rest/v1/schools?select=id&limit=1"
BODY_FILE="$(mktemp)"
trap 'rm -f "$BODY_FILE"' EXIT

echo "Menghubungi ${SUPABASE_URL%/} ..."

if ! HTTP_CODE="$(curl -sS \
  -o "$BODY_FILE" \
  -w '%{http_code}' \
  --max-time 30 \
  --retry 2 \
  --retry-delay 5 \
  -H "apikey: ${SUPABASE_ANON_KEY}" \
  -H "Authorization: Bearer ${SUPABASE_ANON_KEY}" \
  "$ENDPOINT")"; then
  echo "GAGAL: tidak bisa menghubungi Supabase sama sekali." >&2
  echo "Penyebab tersering: proyek sedang DIJEDA (subdomain tidak dikenali DNS)." >&2
  echo "Pulihkan dari https://supabase.com/dashboard lalu jalankan ulang." >&2
  exit 1
fi

if [ "$HTTP_CODE" -ge 500 ]; then
  # 5xx (umumnya 521/522 dari Cloudflare) = domain hidup tapi database di belakangnya
  # belum melayani: proyek sedang dijeda atau baru dipulihkan dan masih menyala.
  echo "GAGAL: Supabase menjawab HTTP ${HTTP_CODE} — database belum melayani." >&2
  echo "Proyek kemungkinan sedang dijeda atau masih dalam proses menyala." >&2
  echo "Cek statusnya di https://supabase.com/dashboard (butuh status Active)." >&2
  exit 1
fi

if [ "$HTTP_CODE" -lt 200 ] || [ "$HTTP_CODE" -ge 300 ]; then
  echo "GAGAL: Supabase menjawab HTTP ${HTTP_CODE}." >&2
  echo "Periksa nilai SUPABASE_URL dan SUPABASE_ANON_KEY (pakai kunci anon public)." >&2
  head -c 300 "$BODY_FILE" >&2
  echo >&2
  exit 1
fi

echo "OK (HTTP ${HTTP_CODE}) — database aktif pada $(date -u '+%Y-%m-%d %H:%M UTC')."
