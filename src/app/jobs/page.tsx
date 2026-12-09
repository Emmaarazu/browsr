export default function JobsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-12 md:py-20 flex flex-col items-center text-center">
      <div className="w-full rounded-2xl bg-[#111318] border border-white/[0.08] p-8 md:p-12 space-y-6">
        {/* Custom minimalist architectural SVG visual */}
        <svg
          viewBox="0 0 160 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-40 h-22 mx-auto text-[#9CA3AF]"
          aria-hidden="true"
        >
          <rect
            x="16"
            y="14"
            width="128"
            height="60"
            rx="12"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          <rect
            x="30"
            y="28"
            width="44"
            height="10"
            rx="4"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <rect
            x="30"
            y="46"
            width="76"
            height="8"
            rx="4"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <circle cx="118" cy="36" r="10" stroke="#3B82F6" strokeWidth="1.75" />
          <path
            d="M118 31.5V36L121 38"
            stroke="#3B82F6"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="space-y-2 max-w-md mx-auto">
          <h2 className="text-xl md:text-2xl font-semibold tracking-tight text-[#F4F4F5]">
            Jobs
          </h2>
          <p className="text-sm text-[#D1D5DB] leading-relaxed">
            Scheduled tasks and recurring browser workflows will live here in a future release.
          </p>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            This area is reserved and currently under development.
          </p>
        </div>
      </div>
    </div>
  );
}
