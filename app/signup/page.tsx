import { redirect } from 'next/navigation';

import AuthHero from '@/app/components/AuthHero';
import { currentUser } from '@/lib/session';
import { safeNext } from '@/lib/url';
import { starterCredits } from '@/lib/users';
import SignupForm from './SignupForm';

export default async function Signup({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return (
    <main className="home bare">
      <AuthHero />
      <SignupForm next={next} starter={starterCredits()} />
    </main>
  );
}
