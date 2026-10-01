import React from 'react';

/**
 * Logo Tut Wuri Handayani - Kemendikbud
 * B&W vector line art untuk kop kartu ujian resmi Indonesia
 */
export default function TutWuriLogo({ size = 56, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Tut Wuri Handayani"
    >
      {/* Lingkaran Luar Ganda */}
      <circle cx="50" cy="50" r="47" stroke="#111" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="43" stroke="#111" strokeWidth="1" />

      {/* Teks Lengkung Atas: TUT WURI HANDAYANI */}
      <path
        id="tutwuri-curve"
        d="M 18,50 A 32,32 0 1,1 82,50"
        fill="none"
      />
      <text
        fill="#111"
        fontSize="7.5"
        fontWeight="800"
        letterSpacing="1.2"
        fontFamily="'Times New Roman', Times, serif"
      >
        <textPath href="#tutwuri-curve" startOffset="50%" textAnchor="middle">
          TUT WURI HANDAYANI
        </textPath>
      </text>

      {/* Sayap Garuda Kiri & Kanan */}
      {/* Sayap Kiri */}
      <path
        d="M 50,44 C 42,42 34,44 26,49 C 23,51 25,54 28,54 C 33,54 39,52 44,53 C 41,56 34,58 29,61 C 27,62 28,65 31,65 C 36,65 42,61 46,62 C 44,65 38,68 34,71 C 32,73 34,75 37,75 C 42,74 46,70 50,67"
        stroke="#111"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Sayap Kanan */}
      <path
        d="M 50,44 C 58,42 66,44 74,49 C 77,51 75,54 72,54 C 67,54 61,52 56,53 C 59,56 66,58 71,61 C 73,62 72,65 69,65 C 64,65 58,61 54,62 C 56,65 62,68 66,71 C 68,73 66,75 63,75 C 58,74 54,70 50,67"
        stroke="#111"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Nyala Api / Belencong di Tengah */}
      <path
        d="M 50,26 C 46,31 45,36 47,40 C 48,42 50,44 50,47 C 50,44 52,42 53,40 C 55,36 54,31 50,26 Z"
        stroke="#111"
        strokeWidth="1.5"
        fill="#222"
      />
      <path
        d="M 50,30 C 48,34 48,37 49,39 C 50,41 50,42 50,44 C 50,42 50,41 51,39 C 52,37 52,34 50,30 Z"
        fill="#fff"
      />

      {/* Wadah / Batang Api */}
      <path
        d="M 46,47 L 54,47 L 52,53 L 48,53 Z"
        stroke="#111"
        strokeWidth="1.2"
        fill="#111"
      />

      {/* Buku Terbuka di Bagian Bawah */}
      {/* Halaman Kiri */}
      <path
        d="M 50,69 C 45,67 38,67 31,70 L 32,80 C 39,77 46,77 50,79 Z"
        stroke="#111"
        strokeWidth="1.4"
        fill="#fff"
      />
      {/* Halaman Kanan */}
      <path
        d="M 50,69 C 55,67 62,67 69,70 L 68,80 C 61,77 54,77 50,79 Z"
        stroke="#111"
        strokeWidth="1.4"
        fill="#fff"
      />
      {/* Garis Lembaran Buku */}
      <line x1="36" y1="73" x2="48" y2="71" stroke="#111" strokeWidth="0.8" />
      <line x1="37" y1="76" x2="48" y2="74" stroke="#111" strokeWidth="0.8" />
      <line x1="64" y1="73" x2="52" y2="71" stroke="#111" strokeWidth="0.8" />
      <line x1="63" y1="76" x2="52" y2="74" stroke="#111" strokeWidth="0.8" />

      {/* Tulisan Bawah / Pita Landasan */}
      <path
        d="M 28,82 C 38,85 62,85 72,82 L 70,86 C 60,89 40,89 30,86 Z"
        stroke="#111"
        strokeWidth="1"
        fill="#111"
      />
    </svg>
  );
}
