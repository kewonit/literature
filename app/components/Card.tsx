import Link from 'next/link';
import { type ReactNode } from 'react';

export default function Card({ children, title, description, href, note, className = '' }: {
  children: ReactNode;
  title: string;
  description?: string;
  href?: string;
  note?: ReactNode;
  className?: string;
}) {
  return (
    <figure className={`card ${className}`}>
      <div className="card-face">
        {children}
        {note && <div className="card-note">{note}</div>}
      </div>
      <figcaption className="card-cap">
        {href ? <Link className="card-name" href={href}>{title}</Link> : <span className="card-name">{title}</span>}
        {description && <span className="card-desc">{description}</span>}
      </figcaption>
    </figure>
  );
}
