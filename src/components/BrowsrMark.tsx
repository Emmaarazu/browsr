export function BrowsrMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="3"
        width="24"
        height="22"
        rx="6"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path d="M2.5 9.5H25.5" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
      <circle cx="7" cy="6.25" r="1" fill="currentColor" fillOpacity="0.6" />
      <circle cx="10.5" cy="6.25" r="1" fill="currentColor" fillOpacity="0.6" />
      <path
        d="M11.5 14.5L14.5 17.5L18.5 13.5"
        stroke="#3B82F6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
