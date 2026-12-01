import EscalationCard from '@/app/components/math/EscalationCard';
import LiteratureCard from '@/app/components/math/LiteratureCard';
import MemoryCard from '@/app/components/math/MemoryCard';
import ThreadCard from '@/app/components/math/ThreadCard';

export default function Method() {
  return (
    <main className="page">
      <section className="method-grid" aria-label="Method">
        <LiteratureCard />
        <EscalationCard />
        <ThreadCard />
        <MemoryCard />
      </section>
    </main>
  );
}
