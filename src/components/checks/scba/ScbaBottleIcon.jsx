import React from 'react';

/**
 * SCBA bottle icon — drawn in the same stroke style as lucide icons
 * so it sits naturally next to them.
 */
export default function ScbaBottleIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* tank body */}
      <rect x="8" y="7" width="8" height="14" rx="3" />
      {/* neck */}
      <path d="M10 7V5h4v2" />
      {/* valve */}
      <path d="M9.5 3.5h5" />
      <path d="M12 3.5V5" />
      {/* label band */}
      <path d="M8 12.5h8" />
    </svg>
  );
}