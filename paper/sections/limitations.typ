#import "common.typ": *

The study is a small pilot and has the following limitations.

- *Sample size.* The paired analysis covers #S.premises premises, one book each per condition. The run stopped when the API account's prepaid balance ran out; the remaining premises can be completed with the released runner, which resumes where it stopped. With four premises the bootstrap intervals are wide, so the absence of a judged effect only shows that none was detectable at this sample size.
- *Length.* Each book had #S.chaptersPerBook chapters of roughly #commas(S.wordsPerBook / S.chaptersPerBook) words, short by the standards of a novel. Consistency errors in LLM fiction pile up with length @li2026constory, so a benefit of the fact ledger or of selection on contradictions may only appear in much longer books.
- *One model family.* Planner, writer, extractor and judge are all DeepSeek models, so any bias they share would go unnoticed. Ruling this out needs a judge from another vendor and, ideally, human readers.
- *No human evaluation.* Every quality figure in the paper comes from an LLM judge, and such judges are imperfect raters @zheng2023judge. Of the quantities we measure, tension is the most subjective, and human readers would not agree on it perfectly either.
- *Style.* In every condition the prose had to respect the sentence-length limits of Simplified Technical English. The writer's answer was very short sentences, about #f(by("open").mean.sentenceWords, d: 0) words on average ("Saturday came." is typical), which keeps the text readable but makes it monotonous. Whether the findings carry over to a writer allowed a looser style is an open question.
- *Failed runs.* In the first pass several books were cut off when a single call hit its output-token limit. We added a retry with a higher limit and regenerated those books from their original plans, and the money spent on the aborted attempts is included in the reported total.
