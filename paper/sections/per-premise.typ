#import "common.typ": *

#let R = json("../data/results.json")
#let P = json("../data/premises.json")
#let words(r) = r.chapters.map(c => c.words).sum()
#let row(r) = (
  [#(r.prompt + 1)],
  [#C.find(c => c.key == r.condition).label],
  [#f(r.internal.index)],
  [#f(calc.round(r.chapters.enumerate().map(((i, c)) => calc.abs(r.judge.tension.at(i, default: c.tension) - c.target)).sum() / r.chapters.len(), digits: 3))],
  [#r.judge.contradictions.len()],
  [#r.judge.threads.filter(t => t.paidOff).len() / #r.judge.threads.len()],
  [#usd(r.costUsd)],
)

@tab-books lists every finished book. Premises that were not written under all four conditions before the run stopped are listed but are not part of the paired analysis.

#figure(
  ieee-table(
    (0.55fr, 1.7fr, 0.55fr, 0.75fr, 0.95fr, 0.65fr, 0.65fr),
    ([No.], [Condition], [$cal(L)$], [Judged drift], [Contradictions], [Payoffs], [Cost]),
    R.sorted(key: r => r.prompt * 10 + C.position(c => c.key == r.condition)).map(row),
  ),
  caption: [Every finished book],
) <tab-books>
