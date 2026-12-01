'use client';

export default function PrintButton() {
  return <button type="button" className="text-link link-button" onClick={() => window.print()}>PDF</button>;
}
