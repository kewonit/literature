import BookCover from '@/app/components/book/BookCover';

export default function AuthHero() {
  return (
    <div className="hero-book hero-small" aria-hidden="true">
      <div className="hero-tilt">
        <BookCover title="Literature" seed="literature-6" chapters={11} />
        <span className="hero-edge" />
      </div>
    </div>
  );
}
