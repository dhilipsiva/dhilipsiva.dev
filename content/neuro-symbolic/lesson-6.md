+++
title = "Neuro-Symbolic Lesson 6 · And, or and not at the parcel shop"
description = "A digital receipt exposes the difference between two nearly identical dispatch rules."
weight = 6

[extra]
number = 6
subject = "And, or and not at the parcel shop"
video = "https://www.youtube.com/watch?v=UGRi9cXxcMs&list=PLAQKTXMK9CyY"
+++

The shop needs a shipping label and at least one receipt. A paper receipt, a digital receipt or both will do. Let **L** mean the label is listed on the dispatch note, **P** the paper receipt and **D** the digital receipt.

## Keep the choice inside the rule

The intended reading is `L & (P | D)`. The predicate `member` expresses membership in the note's set of entries. Written in full, the claim is

```
member(ShippingLabel, DispatchNote) & (member(PaperReceipt, DispatchNote) | member(DigitalReceipt, DispatchNote)).
```

The alternative `(L & P) | D` lets the digital entry satisfy the entire claim by itself. One carefully chosen note makes the difference visible.

| Entries on the note | Label and either receipt | Label with paper, or digital alone |
| --- | --- | --- |
| Label and digital | TRUE | TRUE |
| Digital alone | FALSE | TRUE |
| Label alone | FALSE | FALSE |
| Label and both receipts | TRUE | TRUE |

## What the negative claim covers

On the first row, the closed-world reading of “no paper receipt is listed” succeeds. “No receipt is listed” fails because the digital receipt is there. Moving the negation outside the whole receipt choice changes its scope.

The shop can now test a policy change against the digital-only row before relying on it. Keep that counterexample alongside the rule. It catches a misplaced pair of parentheses even when the usual cases all pass.
