#import "common.typ": *

// Energies of the drafts of chapter k in the bakers' book (premise 2) under best-of-3.
#let bakers = json("../data/results.json").find(r => r.prompt == 1 and r.condition == "best3")
#let energies(k) = bakers.drafts.at(k - 1).energies.map(e => f(e)).join(", ", last: " and ")

@tab-means gives the mean of every measure for each condition over the #S.premises premises written under all four conditions, and @tab-paired gives the paired difference from open loop on the same premise. In both tables "own drift" is the extractor's number, and every column labelled "judged" comes from the blind judge. Drift, contradictions and cost should be low, $cal(L)$ and payoff high.

#figure(
  placement: top,
  scope: "parent",
  ieee-table(
    (1.5fr, 0.8fr, 0.6fr, 0.75fr, 0.85fr, 1.1fr, 0.65fr, 0.9fr),
    ([Condition], [Cost per \ book], [$cal(L)$], [Own \ drift], [Judged \ drift], [Contradictions \ per 1k words], [Payoff], [Words per \ sentence]),
    C.map(c => (
      [#c.label],
      [#usd(c.mean.cost)],
      [#f(c.mean.literature)],
      [#f(c.mean.selfDrift)],
      [#f(c.mean.judgeDrift)],
      [#f(c.mean.contradictionsPer1k)],
      [#pct(c.mean.payoff)],
      [#f(c.mean.sentenceWords, d: 1)],
    )),
  ),
  caption: [Condition means over the #S.premises premises that were written under all four conditions],
) <tab-means>

#figure(
  placement: top,
  scope: "parent",
  ieee-table(
    (1.25fr, 1.25fr, 1.25fr, 1.25fr, 1.3fr, 1.6fr),
    ([Condition], [$Delta cal(L)$], [$Delta$ own drift], [$Delta$ judged drift], [$Delta$ contradictions \ per 1k words], [$Delta$ cost (USD)]),
    C.slice(1).map(c => (
      [#c.label],
      [#ci(c.vsOpen.literature) \ #muted[#c.vsOpen.literature.better of #c.n better]],
      [#ci(c.vsOpen.selfDrift) \ #muted[#c.vsOpen.selfDrift.better of #c.n better]],
      [#ci(c.vsOpen.judgeDrift) \ #muted[#c.vsOpen.judgeDrift.better of #c.n better]],
      [#ci(c.vsOpen.contradictionsPer1k) \ #muted[#c.vsOpen.contradictionsPer1k.better of #c.n better]],
      [#ci(c.vsOpen.cost, d: 3)],
    )),
  ),
  caption: [Change from open loop on the same premise: mean with 95% bootstrap interval, and the number of premises on which the condition did better],
) <tab-paired>

== Selection Raises the System's Own Score

Best-of-3 selection raised $cal(L)$ from #f(by("open").mean.literature) to #f(by("best3").mean.literature) (paired difference #ci(by("best3").vsOpen.literature)) and improved it on all #by("best3").vsOpen.literature.better premises. The extractor's own drift figure went down on every premise too. Most of the gain is in the continuity term, which dropped from #f(by("open").mean.continuity) to #f(by("best3").mean.continuity), because the selector kept picking whichever draft the continuity editor had found the fewest contradictions in. Averaged over chapters, the kept draft had energy #f(sel("best3").chosen) and the average draft #f(sel("best3").meanDraft) (@fig-selection). In the bakers' book under best-of-3, the three drafts of chapter 1 scored #energies(1) and those of chapter 3 scored #energies(3)\; in both chapters two drafts tied exactly. Best-of-2 moved $cal(L)$ in the same direction, but its interval includes zero.

#figure(
  image("../figures/selection.svg", width: 100%),
  caption: [Mean chapter energy of the average draft and of the draft the selector kept. In best-of-2 the first draft won #sel("best2").firstWins of #sel("best2").chapters chapters, close to the 50% expected by chance; in best-of-3 it won #sel("best3").firstWins of #sel("best3").chapters, against 33% by chance.],
) <fig-selection>

== The Blind Judge Sees No Matching Gain

The judge, reading each finished book without knowing its condition, did not confirm the improvement. Judged arc drift under best-of-3 changed by #ci(by("best3").vsOpen.judgeDrift), contradictions per 1,000 words by #ci(by("best3").vsOpen.contradictionsPer1k), and both intervals include zero. Best-of-2 increased judged drift, by #ci(by("best2").vsOpen.judgeDrift), and did so on every premise. Every open-loop book paid off all its planned threads in the judge's view, so the payoff rate had no room to improve, and the closed-loop conditions paid off slightly fewer (@tab-means). @fig-cost places each condition on the cost axis: compute rises steeply with $K$, and only the system's own score follows it.

#figure(
  placement: top,
  scope: "parent",
  image("../figures/quality-cost.svg", width: 100%),
  caption: [Judged arc drift (a), judged contradictions (b) and self-scored $cal(L)$ (c) against generation cost per book; each point is a condition mean with $plus.minus 1$ standard error. Extra compute buys a higher $cal(L)$ but no visible gain on either judged measure.],
) <fig-cost>

== Course Correction Does Not Move the Writer

#let t = S.tracking.at(0)
With feedback alone, no measure moved far from its open-loop value (@tab-paired), and @fig-tracking suggests why. In open loop the judge put the opening chapter at #f(t.judge.at(0)) although the plan asked for #f(t.target.at(0)), and the chapter-5 climax at #f(t.judge.at(4)) where #f(t.target.at(4)) was planned. Without correction the writer therefore opens too tense and undershoots the climax. The controller did react to these errors, lowering the target for some later chapters and raising it for others, yet the judged tension curve under feedback is hard to tell apart from the open-loop one.

#figure(
  image("../figures/tracking.svg", width: 100%),
  caption: [Tension by chapter position: the plan (dashed) and the blind judge's rating under each condition, averaged over premises.],
) <fig-tracking>

== Measurement Agrees; Selection Does Not Transfer

We checked whether the extractor and the judge measure tension differently. Over the #S.agreement.chapters chapters that both rated, their scores correlate at $r = #f(S.agreement.tension)$, so on tension they largely agree. At book level (#S.agreement.books books) the link between $cal(L)$ and the judge's verdict has the right sign but is weak, with $r = #f(S.agreement.literatureVsJudgedDrift)$ against judged drift and $r = #f(S.agreement.literatureVsContradictions)$ against judged contradictions. One #S.chaptersPerBook\-chapter book cost #usd(by("open").mean.cost) open loop and #usd(by("best3").mean.cost) under best-of-3; because the drafts are requested concurrently, wall-clock time per book only went from #f(by("open").mean.seconds, d: 0) s to #f(by("best3").mean.seconds, d: 0) s.
