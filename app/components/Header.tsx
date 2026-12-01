import { currentUser } from '@/lib/session';
import Nav from './Nav';

export default async function Header() {
  const user = await currentUser();
  // Admins are not charged, so their balance would only mislead.
  const credits = !user ? undefined : user.role === 'admin' ? 'Admin' : `${user.credits} ${user.credits === 1 ? 'credit' : 'credits'}`;
  return <Nav credits={credits} />;
}
