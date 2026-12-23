/**
 * Original geometric NODESPEC isometric chassis/node mark:
 * crisp outer hexagon shell with an internal warm copper compute core.
 */
export function BrandMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2.25L20.5 7.16V16.84L12 21.75L3.5 16.84V7.16L12 2.25Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.2L16.2 9.62V14.38L12 16.8L7.8 14.38V9.62L12 7.2Z"
        stroke="#D9822B"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="1.6" fill="#D9822B" />
    </svg>
  );
}
