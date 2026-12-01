'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// The webhook can arrive after the buyer returns, so look again for a minute.
export default function Refresh({ every = 3000, times = 20 }: { every?: number; times?: number }) {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => {
      if (++count > times) clearInterval(timer);
      else router.refresh();
    }, every);
    return () => clearInterval(timer);
  }, [every, times, router]);
  return null;
}
