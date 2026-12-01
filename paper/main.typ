// Closed-loop narrative control, in IEEE conference format (charged-ieee, see ieee/LOCAL-CHANGES.md).
// Compile from the repository root:
//   pnpm paper:data   (only after a new experiment run)
//   pnpm paper        → paper/main.pdf
#import "ieee/lib.typ": ieee
#import "sections/common.typ": *

// Names are left blank until the author list is settled.
#let author = (name: "", department: [Dept. of Information Technology], organization: [Pimpri Chinchwad College of Engineering], location: [Pune, India])

#show: ieee.with(
  title: [Closing the Loop on Long-Form Story Generation: Feedback Control and Energy-Based Draft Selection with Interpretable Narrative Formulas],
  authors: (author, author, author, author),
  abstract: { show parbreak: none; include "sections/abstract.typ" },
  index-terms: ("story generation", "large language models", "PI control", "best-of-K sampling", "optimizer’s curse", "LLM-as-a-judge"),
  paper-size: "us-letter",
  bibliography: bibliography("refs.bib"),
)

// Body text as in the earlier IEEE drafts: Times 10 pt on a 12 pt baseline.
#set text(font: "Times New Roman", size: 10pt, lang: "en", top-edge: 0.7em, bottom-edge: -0.2em)
#show math.equation: set text(font: "STIX Two Math")
#set par(justify: true, first-line-indent: 1em, leading: 3pt, spacing: 3pt)
#show link: set text(fill: black)

= Introduction

Large language models (LLMs) can now write a convincing page of fiction from almost any premise. Writing a whole book that holds together is a different task. Over a book, tension has to build and ease at the right places; a scar or a street name introduced in chapter two must still be right in chapter twenty; and the questions a reader was handed early on should be answered by the end. Recent studies show that unaided LLM stories fail at all three. Their tension stays flat or collapses early @tian2024human @sui2026spoiler, their consistency errors grow with length @li2026constory, and they contain far more plot holes than human-written stories @ahuja2025flawed.

The standard remedy is to plan first: draft a premise, an outline and a cast, then write chapter by chapter against the plan @yang2022re3 @yang2023doc @wang2025dome. Seen as a control system, such a pipeline is open-loop. Its targets are frozen once the outline exists and any evaluation waits until after the final chapter, so a chapter that overshoots its planned tension is never corrected, and if the writer could have produced two equally plausible versions of a chapter, the first one sampled is simply kept.

The pipeline described here closes this loop with four formulas that carry the structure of the story: a parametric escalation curve assigns each chapter a target tension, a pressure function decides when each narrative thread is due to pay off, a memory weight ranks the earlier chapters the writer is shown, and an energy $cal(L) = e^(-E)$ folds arc drift, broken facts and overdue threads into one number per book. They are applied while the book is being written instead of afterwards. After every chapter, a proportional-integral (PI) controller compares the measured tension with the plan and moves the next chapter's target to compensate; in addition, the writer can be asked for several drafts of a chapter, of which only the lowest-energy one survives. With selection switched on, $cal(L)$ is optimised directly, and much of @results is about how far gains in $cal(L)$ carry over to an independent reading of the same books (for the most part they do not).

Our contributions are:
+ An interpretable, training-free formulation of narrative structure for LLM writers: escalation, thread pressure, memory and a narrative energy, each of which can be switched off on its own (@method).
+ Closed-loop control of long-form generation: course correction of chapter tension and energy-based selection among chapter drafts, which turns extra compute into a measurable change in quality (@control).
+ A controlled study in which every condition writes from the same plan and a blind, separate judge scores every book, with cost reported for each condition (Sections #ref(<setup>, supplement: none) and #ref(<results>, supplement: none)).

= Related Work

*Long-form story generation.* Re3 @yang2022re3 and DOC @yang2023doc showed that recursive planning and detailed outlines keep stories of several thousand words coherent. DOME @wang2025dome updates its outline as the story grows and retrieves memories by entity. Multi-stage pipelines with explicit turning points raise the tension of LLM stories @tian2024human. All of these set their structure in advance; our controller instead reacts to what each chapter actually turned out to be.

*Tension and story shape.* Freytag's pyramid @freytag1863 describes rising action, climax and falling action, and large-scale analyses find that most stories follow a few emotional arcs @reagan2016arcs. Early story generators steered toward tension curves: MEXICA rejects continuations that break its tension pattern @perez2001mexica, and Façade's drama manager picks the dramatic beat that best matches an ideal tension arc @mateas2005facade. Suspense has been modelled as a shrinking set of plans for the protagonist @oneill2014dramatis. For LLMs, EC-Script steers scripts along a preset emotional trajectory @wang2026ecscript, and the 100-Endings metric measures tension as the failure rate of ending forecasts @sui2026spoiler. Our escalation curve is a closed-form member of this family, and our contribution is to use it inside a feedback loop.

*Setups and payoffs.* Codified foreshadowing-payoff generation mines setup, trigger and payoff triples from books and trains models to resolve them @yun2026cfpg. Our thread pressure involves no training; the payoff chapter of each thread is taken from the outline, and the prompt words the thread more insistently as that chapter approaches.

*Memory and consistency.* Generative agents @park2023agents retrieve a memory according to its recency, importance and relevance. Our memory weight keeps an exponential recency term and replaces the other two with the Jaccard overlap @jaccard1901 between the characters, places and objects named in two chapter beats. Consistency benchmarks such as ConStory-Bench @li2026constory and FlawedFictions @ahuja2025flawed show that contradictions remain the dominant failure of long LLM stories, which motivates both our fact ledger and our blind contradiction audit.

*Test-time compute and selection.* Snell et al. @snell2024scaling report that extra inference compute, spent for instance on sampling several candidates and keeping the best one, can pay off more than a larger model. Gao et al. @gao2023overoptimization measured what happens when a policy is optimised hard against a proxy reward model, and found that past some point the gold-standard reward falls while the proxy keeps rising. With that in mind, no condition in our study is graded with the energy it was selected on. Grading is left to a separate LLM judge, keeping in mind that such judges show position and verbosity biases @zheng2023judge. Our energy follows the energy-based view of scoring, in which lower energy means a more compatible configuration @lecun2006ebm, and our controller is a textbook proportional-integral law @astrom2008feedback.

= Method <method>

== Pipeline

The system writes a book in three stages. A planner model turns a one-line idea into a story bible (title, cast with fixed physical details, world rules and style) and then into an outline: one beat per chapter, each with a goal, a conflict and an outcome, together with a set of narrative threads that open and close in named chapters. A writer model then produces the chapters in order. For chapter $k$ it sees the bible, the outline, summaries of the most relevant earlier chapters, the facts established so far about the characters and places in the chapter, directives for the threads that are due, and the closing passage of chapter $k - 1$. After each chapter a continuity editor checks the text against the facts and the world rules, repairs any contradiction it finds, and an extractor records a summary, a tension rating $hat(t)_k in [0, 1]$, the new durable facts and the threads the chapter paid off. All prose is held to the sentence and paragraph limits of ASD-STE100 Simplified Technical English @asd2025ste.

== Escalation

The planned tension of chapter $k$ of $N$ is $T_k = T(k slash N)$, with

$ T(tau) = cases(
  h + (1 - h) u^a S(u)\, & tau <= phi,
  rho + (1 - rho) e^(-(tau - phi) slash delta)\, & tau > phi.
) $
where $u = tau slash phi$ and $S(u) = 1 - r (1 - u) sin^2 (pi m u)$. The curve starts at the hook level $h$, climbs as a power $a$ toward the climax at $phi$, and breathes on the way up: $m$ waves of rising action each release part of the tension, by an amount $r$ that shrinks as the climax nears. After the climax it decays toward the resolution floor $rho$ with time constant $delta$. The curve is continuous at $phi$, where $T = 1$.

== Thread Pressure

A thread $i$ opens in chapter $s_i$ and is due in chapter $d_i$. Its pressure at chapter $k$ is

$ P_i (k) = ((k - s_i) / (d_i - s_i))^gamma, quad s_i <= k <= d_i. $

With $gamma > 1$ pressure stays low after a setup and rises steeply before the payoff. The writer is told to plant a thread in $s_i$, to advance it when $P_i (k) >= 1 slash 2$, to pay it off in $d_i$, and to pay it off at once if it is overdue.

== Memory

Chapter $k$ recalls the earlier chapters $j$ with the highest weight

$ w(k, j) = e^(-beta (k - j)) + eta J(E_k, E_j), $

where $E_k$ is the set of characters, places and objects in beat $k$ and $J$ is the Jaccard index. Recency decays exponentially, but a distant chapter that shares the same people and places is still recalled.

== Narrative Energy

A finished chapter receives an energy built from three penalties, namely its squared deviation from the planned tension, the fraction of its factual claims that clash with the ledger, and the fraction of all threads it leaves overdue:

$ E_k = (hat(t)_k - T_k)^2 / (2 sigma^2) + lambda chi_k / c_k + mu D_k / abs(Theta), $

Here $chi_k$ is the number of contradictions still present after the repair rounds, $c_k$ the number of durable facts asserted in chapter $k$, $D_k$ the number of threads due by chapter $k$ that are still unresolved, and $Theta$ the thread set. Averaging over the $N$ chapters gives the book score

$ cal(L) = e^(-E), quad E = 1 / N sum_(k=1)^N E_k, $

so that $cal(L)$ reaches 1 only if $E_k = 0$ for every $k$. Disabling a formula removes its term (with escalation off there is no arc to drift from, and with threads off $D_k = 0$), so the score stays defined in every ablation.

== Closed-Loop Control <control>

*Course correction.* Let $e_j = hat(t)_j - T_j$ be the tension error measured on chapter $j$. Before writing chapter $k$, the controller replaces the planned target with

$ T_k^* = op("clip")_([0, 1]) (T_k - K_p e_(k-1) - K_i sum_(j < k) e_j). $

$K_p$ weights the error of the previous chapter only, while the $K_i$ term accumulates the whole history and so cancels a persistent offset, typically a writer whose chapters always come out tenser than requested. In our first version the corrected target reached the writer as a bare number between 0 and 1, and in a pilot run this made almost no difference to the prose. The number now comes with one of five band descriptions of what that level looks like on the page, from "calm: aftermath and reflection" up to "peak: the crisis itself". If the last error lies outside a dead band, an extra sentence tells the writer that the previous chapter read more tense (or calmer) than planned, and if that chapter broke any ledger facts, the prompt says how many.

*Energy-based draft selection.* For $K > 1$, the same prompt is sampled $K$ times. Each candidate is checked against the ledger by the continuity editor and rated by the extractor, and the chapter that enters the book is

$ x_k^* = op("arg min", limits: #true)_(x in {x^((1)), ..., x^((K))}) E_k (x). $

Repair, reformatting and storage are applied to the selected draft alone, which keeps facts and payoffs from the rejected drafts out of the ledger. Since the $K$ requests run concurrently, a chapter takes roughly as long as a single draft, but the API bill rises about linearly in $K$.

= Experimental Setup <setup>

*Premises and plans.* We wrote #S.premisesPlanned one-line premises by hand (@appendix). They range from a ghost story on a night ferry and a comedy about two rival village bakers to a coming-of-age story built around a radio telescope in a barn, a mystery about forged tide tables, and several speculative pieces. The planner turned each premise into a bible and a #S.chaptersPerBook\-chapter outline exactly once, and all conditions then wrote from that same bible, beat list and thread set; any difference between conditions is therefore due to the control layer and not to the plan. Finished books averaged about #commas(S.wordsPerBook) words. The paired analysis uses the #S.premises premises that were written under all four conditions before the run stopped (@limitations).

*Conditions.* *Open loop* corresponds to earlier outline-driven systems: one draft per chapter, written against the planned target. *Feedback* is open loop plus PI course correction. *Best of 2* and *best of 3* add energy-based selection among two or three drafts to feedback. Escalation, thread and memory parameters and the continuity editor were identical in all four (@hyper).

*Models.* Writing, continuity editing and extraction run on `deepseek-flash`; planning and judging use `deepseek-v4-pro` with reasoning effort set to low @deepseek2024v3. Every request went to the public DeepSeek API inside its off-peak discount window, and costs are the per-call charges reported by the API, summed. The complete study came to #usd(S.studyUsd, d: 2), which also covers planning, judging and the books lost in the first pass (@limitations).

*Measures.* We report $cal(L)$ and its three terms, but they cannot serve as the main outcome, because best-of-$K$ optimises exactly these quantities. Every finished book is therefore also read in full by a separate judge. It runs on a different model with a different prompt from the extractor and is never told which condition produced the book. For each book the judge returns a tension rating per chapter, a list of statement pairs that cannot both be true, and, for every planned thread, whether it was set up and whether it was paid off. Most of the contradictions it lists are small continuity slips. In one beekeeping book, hive four is "the last" to be loaded onto a truck that later carries six hives; in a chess book, a player pays two coins for a room and later stakes six. From this output we compute *judged arc drift* (the mean absolute gap between judged and planned tension), *contradictions per 1,000 words* and the *payoff rate* of planned threads, and we add words per sentence and generation cost per book.

*Statistics.* With one book per premise and condition, we compare each closed-loop condition with open loop on the same premise and report the mean paired difference with a 95% bootstrap interval over premises (10,000 resamples, fixed seed), together with the number of premises on which the condition did better.

= Results <results>

#include "sections/results.typ"

= Discussion

#include "sections/discussion.typ"

= Limitations <limitations>

#include "sections/limitations.typ"

= Ethics and Use of AI

No human participants or personal data were involved, and the #S.premisesPlanned premises were invented for this paper. The books are machine-generated fiction, and anyone who shares them should label them that way. We used AI assistants while writing the code and while drafting and revising this manuscript. Responsibility for the content stays with the authors, who checked every claim, number and citation against the experiment logs and the original sources.

= Conclusion

#include "sections/conclusion.typ"

= Appendix <appendix>

== Premises

#for (i, p) in json("data/premises.json").enumerate() [+ #p]

== Hyperparameters <hyper>

#figure(
  ieee-table(
      (0.9fr, 2.1fr, 1fr),
    ([Formula], [Parameter], [Value]),
    (
      ([Escalation], [climax $phi$, waves $m$, hook $h$, power $a$], [0.86, 3, 0.15, 1.2]),
      ([Escalation], [release $r$, floor $rho$, decay $delta$], [0.9, 0.22, 0.06]),
      ([Threads], [exponent $gamma$, advance threshold], [2, 0.5]),
      ([Memory], [decay $beta$, overlap weight $eta$, chapters recalled], [0.35, 1.2, 6]),
      ([Energy], [tolerance $sigma$, fact cost $lambda$, thread cost $mu$], [0.15, 4, 2]),
      ([Control], [gains $K_p$, $K_i$, dead band], [0.6, 0.15, 0.08]),
      ([Writer], [temperature, continuity rounds], [1.1, 2]),
    ),
  ),
  caption: [Hyperparameters used in every condition],
) <tab-hyper>

== Per-Premise Results

#include "sections/per-premise.typ"
