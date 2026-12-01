// What a book costs in credits: one per ten pages, rounded up, so 60 pages cost 6.
// The New form shows it and the server charges it, so both read this one function.
export const PAGES_PER_CREDIT = 10;

export function bookCredits(pages: number) {
  return Math.max(1, Math.ceil(pages / PAGES_PER_CREDIT));
}
