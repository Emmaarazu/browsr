'use client';

import { useState } from 'react';
import { Globe } from 'lucide-react';

interface SiteFaviconProps {
  src: string | null | undefined;
  title: string;
  sizeClass?: string;
}

export function SiteFavicon({ src, title, sizeClass = 'w-9 h-9' }: SiteFaviconProps) {
  const [failed, setFailed] = useState(false);

  const safeSrc = src && /^https?:\/\//i.test(src) ? src : null;
  const initial = title.trim().charAt(0).toUpperCase();

  if (!safeSrc || failed) {
    return (
      <div
        className={`${sizeClass} rounded-xl bg-[#181C24] border border-white/[0.08] flex items-center justify-center text-xs font-semibold text-[#D1D5DB] shrink-0`}
        aria-hidden="true"
      >
        {initial ? initial : <Globe className="w-4 h-4 text-[#9CA3AF]" />}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl bg-[#181C24] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0 p-1.5`}
    >
      <img
        src={safeSrc}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain rounded-sm"
      />
    </div>
  );
}
