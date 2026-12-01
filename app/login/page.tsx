import { redirect } from 'next/navigation';

import AuthHero from '@/app/components/AuthHero';
import { currentUser } from '@/lib/session';
import { safeNext } from '@/lib/url';
import LoginForm from './LoginForm';

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return (
    <main className="home bare">
      <AuthHero />
      <LoginForm next={next} />
    </main>
  );
}
