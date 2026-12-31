+++
title = "Neuro-Symbolic Lesson 1 · How Language Models and Symbolic Rules Work Together"
description = "A note never says which tent passed inspection. Follow one guessed name from a language model’s reply to a rule’s decision, and see where to catch it."
weight = 1

[extra]
number = 1
subject = "How Language Models and Symbolic Rules Work Together"

[extra.watch]
label = "Lesson 1"
title = "How Language Models and Symbolic Rules Work Together"
video = "https://www.youtube.com/watch?v=jP4fAU8VgXY&list=PLAQKTXMK9CyY"
poster = "/assets/videos/lesson-1.jpg"
length = "4:52"

[extra.short]
title = "How a Language Model’s Guess Becomes a Conclusion"
video = "https://www.youtube.com/watch?v=fu2aYMcMxVA&list=PLbrBLGqmFZvg"
poster = "/assets/videos/lesson-1-short.jpg"
length = "0:57"
+++

The Gear Room rents out camping gear. Before a tent can go out, two things have to be true. It has to be available, which means nobody has rented it. And it has to be inspected, which means somebody has opened it up, checked it and passed it. When the same tent is available and inspected, it’s ready.

Here’s one of the notes the staff leave:

> Tent X is available. A tent passed inspection. The inspector forgot to write down which one.

## A hundred times

I asked a small language model to turn that note into two lists: the tents that are available, and the tents that have been inspected. I told it never to fill in a missing name, and gave it the note 100 times.

Here’s what the inspected list had on it, and what a bigger model did with the same note:

| Model | Empty | Tent X | Tent Y |
| --- | --- | --- | --- |
| Smaller | 92 | 8 | 0 |
| Bigger | 99 | 0 | 1 |

Leaving it empty was right. Once a name is on it, a guess looks the same as something the model read.

## What the rule does with it

The two lists go to a rule. If the same tent is on both, mark it ready. All the rule has is the names, so with any of those eight replies it marks Tent X ready. The rule did its job. Nobody has checked whether the tent that passed was Tent X.

The place to catch it is before the rule, by putting the reply next to the note. The note says Tent X is available. It doesn’t say Tent X was inspected, so Tent X comes off that list.

## One row for each tent

An empty space doesn’t mean Tent X failed. The list can’t tell us, but the inspector can. It was Tent Y that passed, and somebody has already rented it.

| Tent | Available | Inspected |
| --- | --- | --- |
| X | Yes | Not yet |
| Y | No, it’s rented | Yes |

Neither row is complete, so neither tent is ready. Later the inspector checks Tent X. It passes, and this time they write down the name. Both facts are now on the same row, and the rule marks Tent X ready.

The model can read an ordinary sentence, and the rule can’t. The rule does the same thing every time, and the model doesn’t. Using them together like this is one kind of neuro-symbolic reasoning.

## What’s real here

The Gear Room and its tents are made up. The replies are real, from models running on my own computer. The smaller one is llama3.1:8b, and the bigger one is qwen3.6:35b-a3b-q4_K_M. I’d first asked each model once at temperature 0 and 20 times at temperature 0.8, and neither filled in a name. The table shows 100 more replies from each at 0.8. These are counts for one note and two models on one day, and they don’t measure language models in general.
