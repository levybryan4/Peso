import React from 'react';

/**
 * Logo oficial de Peso: Moneda acuñada flotante con monograma "P" y sombra de levitación.
 */
export default function PesoLogo({ size = 28, animated = true }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Logo de Peso"
    >
      <g className={animated ? 'peso-coin-float' : ''}>
        <circle
          cx="32"
          cy="26"
          r="16.5"
          stroke="#0f172a"
          strokeWidth="3.6"
          fill="#10b981"
          fillOpacity="0.14"
        />
        <path
          d="M27.5 33.5V18.5H33.5C36.5 18.5 38.5 20.3 38.5 23C38.5 25.7 36.5 27.5 33.5 27.5H27.5"
          stroke="#0f172a"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25.2 23.5H31.5"
          stroke="#0f172a"
          strokeWidth="2.3"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
      <ellipse cx="32" cy="51.5" rx="13" ry="3" fill="#0f172a" opacity="0.2" />
      <ellipse cx="32" cy="51.5" rx="6.5" ry="1.5" fill="#0f172a" opacity="0.36" />
    </svg>
  );
}
