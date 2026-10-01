import React from 'react';

/**
 * Logo Madrasah / Kementerian Agama (Ikhlas Beramal)
 * B&W vector line art untuk kop kartu ujian resmi Indonesia
 */
export default function MadrasahLogo({ size = 56, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Madrasah Kemenag"
    >
      {/* Bingkai Segi Lima Luar & Dalam */}
      {/* Titik: Top (50, 4), Right-Top (94, 38), Right-Bottom (77, 93), Left-Bottom (23, 93), Left-Top (6, 38) */}
      <polygon
        points="50,5 94,37 77,91 23,91 6,37"
        stroke="#111"
        strokeWidth="2.5"
        fill="none"
      />
      <polygon
        points="50,9 90,39 74,87 26,87 10,39"
        stroke="#111"
        strokeWidth="1"
        fill="none"
      />

      {/* Bintang Bersudut Lima di Atas */}
      <polygon
        points="50,15 52.5,22 60,22 54,26.5 56.5,33.5 50,29 43.5,33.5 46,26.5 40,22 47.5,22"
        stroke="#111"
        strokeWidth="1.2"
        fill="#222"
      />

      {/* Untaian Padi & Kapas Melingkar */}
      {/* Lingkaran pembatas tengah */}
      <circle cx="50" cy="53" r="28" stroke="#111" strokeWidth="1" strokeDasharray="3 2" />

      {/* Bulir Padi di Kiri (17 butir representasi) */}
      <path
        d="M 27,62 C 24,53 26,42 34,35 C 32,38 31,43 32,48 C 30,52 30,57 32,61"
        stroke="#111"
        strokeWidth="1.5"
        fill="none"
      />
      <circle cx="28" cy="41" r="2" fill="#111" />
      <circle cx="26" cy="47" r="2" fill="#111" />
      <circle cx="26" cy="53" r="2" fill="#111" />
      <circle cx="28" cy="59" r="2" fill="#111" />
      <circle cx="31" cy="65" r="2" fill="#111" />

      {/* Kuntum Kapas di Kanan (8 buah representasi) */}
      <path
        d="M 73,62 C 76,53 74,42 66,35 C 68,38 69,43 68,48 C 70,52 70,57 68,61"
        stroke="#111"
        strokeWidth="1.5"
        fill="none"
      />
      <circle cx="72" cy="41" r="2.2" stroke="#111" strokeWidth="1" fill="#fff" />
      <circle cx="74" cy="47" r="2.2" stroke="#111" strokeWidth="1" fill="#fff" />
      <circle cx="74" cy="53" r="2.2" stroke="#111" strokeWidth="1" fill="#fff" />
      <circle cx="72" cy="59" r="2.2" stroke="#111" strokeWidth="1" fill="#fff" />
      <circle cx="69" cy="65" r="2.2" stroke="#111" strokeWidth="1" fill="#fff" />

      {/* Kitab Suci Al-Qur'an Terbuka */}
      <path
        d="M 50,47 C 45,45 39,45 34,48 L 35,57 C 40,54 46,54 50,56 Z"
        stroke="#111"
        strokeWidth="1.4"
        fill="#fff"
      />
      <path
        d="M 50,47 C 55,45 61,45 66,48 L 65,57 C 60,54 54,54 50,56 Z"
        stroke="#111"
        strokeWidth="1.4"
        fill="#fff"
      />
      {/* Tulisan Arab Ayat Al-Qur'an Simbolik */}
      <line x1="38" y1="50" x2="47" y2="48" stroke="#111" strokeWidth="0.8" />
      <line x1="39" y1="53" x2="47" y2="51" stroke="#111" strokeWidth="0.8" />
      <line x1="62" y1="50" x2="53" y2="48" stroke="#111" strokeWidth="0.8" />
      <line x1="61" y1="53" x2="53" y2="51" stroke="#111" strokeWidth="0.8" />

      {/* Rehal / Dudukan Kayu Al-Qur'an Bersilang (X) */}
      <path
        d="M 40,57 L 60,70 M 60,57 L 40,70"
        stroke="#111"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="50" cy="63.5" r="1.8" fill="#111" />

      {/* Pita di Bagian Bawah: IKHLAS BERAMAL */}
      <path
        d="M 24,78 C 36,81 64,81 76,78 L 78,85 C 64,88 36,88 22,85 Z"
        stroke="#111"
        strokeWidth="1.3"
        fill="#fff"
      />
      {/* Lipatan Ujung Pita */}
      <polygon points="22,85 24,78 18,80 18,87" stroke="#111" strokeWidth="1" fill="#ddd" />
      <polygon points="78,85 76,78 82,80 82,87" stroke="#111" strokeWidth="1" fill="#ddd" />

      {/* Teks Pita */}
      <text
        x="50"
        y="84"
        textAnchor="middle"
        fontSize="6.2"
        fontWeight="800"
        fontFamily="'Times New Roman', Times, serif"
        fill="#111"
        letterSpacing="0.8"
      >
        IKHLAS BERAMAL
      </text>
    </svg>
  );
}
