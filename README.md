# Literature

Literature writes coherent books of up to 200 pages. People sign up, pay for books with credits and share the books they write.

## Run

```sh
pnpm install
cp .env.example .env   # set SESSION_SECRET (16+ characters), ADMIN_EMAIL, ADMIN_PASSWORD and OPENROUTER_API_KEY or DEEPSEEK_API_KEY
pnpm dev               # Next.js on port 3000 and the job worker
```

You must have Node 24. The app applies new database migrations to `data/literature.db` when it starts. Log in at `/login` with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, or make an account at `/signup`.

```sh
pnpm seed              # adds the three sample books; the admin gets them at the next admin login
pnpm rescore <bookId>  # measures the tension, facts and threads of a book with DeepSeek (about $0.02)
pnpm test              # unit tests, with a temporary database unless LITERATURE_DATA_DIR is set
```

The reader shows each book as a white hardcover with endpapers, front matter, running heads and page numbers. StPageFlip (MIT) turns the pages with a real curl. You can drag a corner, click a page or use the arrow keys.

A book cover is free when the app sets it in type from the tension curve of the book. FLUX 3 Image Klein on Sunra paints an image cover for $0.011. This option needs `SUNRA_KEY`.

## Settings

| Variable | Use |
|---|---|
| `SESSION_SECRET` | Signs the session cookie. 16 characters or more. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The admin account. See Accounts. |
| `STARTER_CREDITS` | Credits for a new account. The default is 10. |
| `APP_URL` | The public address, for example `https://literature.edbn.me`. Share links and the Polar return page use it. Without it, the app uses the address of the request. |
| `POLAR_ACCESS_TOKEN` | A Polar organization access token that can create checkouts. |
| `POLAR_WEBHOOK_SECRET` | The secret of the Polar webhook endpoint. |
| `POLAR_SERVER` | `sandbox` (the default) or `production`. |
| `POLAR_PACKS` | The credit packs, as `product_id:credits:label`, separated by commas. Example: `prod_1:50:50 credits,prod_2:120:120 credits`. |
| `OPENROUTER_API_KEY`, `DEEPSEEK_API_KEY` | The model provider. OpenRouter is used when its key is set. |
| `SUNRA_KEY` | Image covers. |
| `BOOK_MAX_USD` | The spend limit of one job, per 100 pages. |

## Accounts

- An account has a name, an email and a password of 8 characters or more. The app stores the email in lower case. It stores the password as an scrypt hash with a salt for each user.
- The session cookie holds the user id and an expiry date, signed with `SESSION_SECRET`. It lasts 14 days. The proxy checks only the signature. Each page and API route loads the user from the database, so a deleted account is logged out.
- A login with `ADMIN_EMAIL` and `ADMIN_PASSWORD` makes that account an admin, and makes the account if it does not exist. The admin also gets every book that has no owner: the books from before accounts and the seeded samples. While both variables are set, only `ADMIN_PASSWORD` opens that account, and nobody can sign up with `ADMIN_EMAIL`.
- An admin can read and manage every book and does not pay for books.
- Anyone can open `/`, `/login`, `/signup`, `/method` and shared books. All other pages send a visitor to the login page. All other API routes answer 401.

## Credits

A book costs one credit for each 10 pages, rounded up. A 60-page book costs 6 credits. The app takes the credits when it queues the book, in the same transaction that writes the book and a row in the credit ledger. A retry of a failed book is free. The app does not give credits back for a failed book.

`/credits` shows the balance, the ledger and the credit packs. A pack opens a Polar checkout. Polar then sends `order.paid` to `/api/webhooks/polar`, and the app adds the credits of the pack. The webhook checks the Standard Webhooks signature and ignores an order that it already recorded, so a repeated delivery adds nothing. The number of credits always comes from `POLAR_PACKS`.

To set up Polar:

1. Make one one-time product for each pack.
2. Put the product ids in `POLAR_PACKS`.
3. Add a webhook endpoint at `<APP_URL>/api/webhooks/polar` for the `order.paid` event, and put its secret in `POLAR_WEBHOOK_SECRET`.
4. Make an access token that can write checkouts, and put it in `POLAR_ACCESS_TOKEN`.

Without the token, the secret or a pack, the page says that purchases are not enabled.

## Sharing

The owner of a finished book sees a Share panel under the book.

- **Link.** Anyone with the link can read the book at `/share/<token>`, with no account. The page has no controls and tells search engines not to index it. The owner can revoke a link at any time.
- **Account.** The owner can share the book with an account by its email. The book then shows in that user's library under "Shared with you". The owner can remove the user again.

Only the owner and admins can retry, share or revoke. A user who cannot read a book gets a 404, the same as for a book that does not exist.

## Writing rules

All text follows the writing rules of ASD-STE100 Simplified Technical English:

- Sentences have 25 words or fewer.
- Paragraphs have six sentences or fewer.
- The text uses the active voice and simple tenses.
- The text has no contractions and no dashes.

The writer prompt gives these rules to the model. Then `lib/ste.ts` checks each chapter. It fixes dashes, contractions and long paragraphs without a model. One model pass then splits the sentences that are too long. The checker does not check the approved STE dictionary.

## The Literature equation

𝓛 = e^(−E), where E = (1/N) Σ_k [ (t̂_k − T_k)² / 2σ² + λ·χ_k / c_k + μ·D_k / |Θ| ]

Each chapter gets energy for three faults:

- The chapter tension is far from the plan.
- The chapter breaks a known fact.
- A thread is not paid off by its deadline.

A book with no faults has zero energy and a score of 1. The planned tension comes from the escalation curve:

T(τ) = h + (1 − h)·u^a·[1 − r(1 − u)·sin²(πmu)], u = τ/φ

The curve climbs in m waves to the climax φ. Then it falls to the resolution.

## How a book stays coherent

1. **Plan.** `deepseek-v4-pro` writes a story bible. Then it writes N chapter beats against the escalation curve T(τ). The outline also has a thread ledger. Code checks the ledger before the model writes any prose.
2. **Write.** `deepseek-flash` writes each chapter. The prompt starts with a stable prefix: the bible, the outline and the threads. DeepSeek serves this prefix from its cache. The end of the prompt holds:
   - the summaries that w(k, j) = e^(−λ(k−j)) + μ·J(E_k, E_j) selects,
   - the facts about the cast of the chapter,
   - the threads with a high pressure P_i(k) = ((k − s_i)/(d_i − s_i))^γ,
   - the end of the previous chapter.
3. **Check.** A continuity pass compares the chapter with the fact ledger and corrects sentences that break a fact. The STE pass follows. Then extraction records new facts, the measured tension and the closed threads.
4. **Score.** The app calculates the Literature equation and shows it on `/method` and on each book page.

## Cost

| Item | Cost |
|---|---|
| 100-page book | about $0.12 off-peak, $0.25 at peak (DeepSeek) |

Each job stops at `BOOK_MAX_USD` for each 100 pages. The library shows the real cost of each job.
