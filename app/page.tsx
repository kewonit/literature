import Link from 'next/link';

import BookCover from '@/app/components/book/BookCover';

export default function Home() {
  return (
    <main className="home">
      <h1 className="sr-only">Literature</h1>
      <Link href="/new" className="hero-book" aria-label="Start">
        <div className="hero-tilt">
          <BookCover title="A New Generation of Literature" seed="literature-6" chapters={11} />
          <span className="hero-edge" aria-hidden="true" />
        </div>
      </Link>
      <Link href="/new" className="btn hero-start">Start</Link>
    </main>
  );
}
