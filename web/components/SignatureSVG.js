import React from 'react';

/**
 * SignatureSVG
 * Tanda tangan digital berwarna biru kurva realistis (gaya 'nite')
 * persis seperti tanda tangan Kepala Madrasah pada foto kartu ujian
 */
export default function SignatureSVG({ width = 110, height = 48, className = '' }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 160 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Tanda Tangan Resmi"
    >
      {/* Goresan tinta tanda tangan gaya 'nite' biru pekat */}
      <path
        d="M 16,56 
           C 18,45 22,25 25,18 
           C 26,16 28,15 30,19 
           C 33,26 36,46 39,52 
           C 41,54 44,38 48,26 
           C 51,18 54,16 56,22 
           C 59,32 62,49 64,54 
           C 66,57 70,48 76,38 
           C 82,28 89,26 92,30 
           C 95,34 94,44 89,49 
           C 84,54 75,54 75,44 
           C 75,32 87,22 98,24 
           C 107,26 112,38 114,48 
           C 115,53 118,54 122,50 
           C 127,45 136,36 148,34"
        stroke="#2248ab"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Garis silang huruf t (cross stroke) */}
      <path
        d="M 102,36 
           C 112,33 124,31 138,32"
        stroke="#2248ab"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Sapuan ekor tanda tangan (flourish pen underline) */}
      <path
        d="M 85,58 
           C 102,57 125,54 146,51 
           C 152,50 156,52 153,55 
           C 148,58 135,62 120,64"
        stroke="#1e3fa0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
