+++
title = "Neuro-Symbolic Lesson 5 · The place you leave empty"
description = "Compare a missing destination with an explicit request for some destination."
weight = 5

[extra]
number = 5
subject = "The place you leave empty"
video = "https://www.youtube.com/watch?v=VB4imPiXErs&list=PLAQKTXMK9CyY"
+++

A driver keeps a log. One entry names the destination. The other stops after the parcel. The predicate `carries` describes the carriage relationship, with places for the carrier, cargo and destination.

```
carries(Van, ParcelA, Riverside).
carries(Van, ParcelB).
```

A reader might mentally shorten the first statement to “the van carries A.” In this example, the two-place and three-place forms are distinct. The supplied records contain no rule connecting them.

## Four claims against the same log

| Claim | Evaluation |
| --- | --- |
| `carries(Van, ParcelA).` | FALSE |
| `carries(Van, ParcelA, $place).` | TRUE |
| `carries(Van, ParcelB).` | TRUE |
| `carries(Van, ParcelB, $place).` | FALSE |

The variable `$place` gives the third place a value to find. Riverside supplies one for A. B's two-place record supplies no destination. Here FALSE reports the result under the example's closed-world evaluation. It says nothing about whether the driver knows the route.

## A rule with a missing case

A rule that looks only for `carries(Van, $p)` will miss the Riverside entry. To collect every parcel on board, cover the two-place records and also write a rule that binds both parcel and destination for the three-place records. The two branches express the intended policy explicitly.
