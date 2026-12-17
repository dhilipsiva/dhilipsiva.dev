+++
title = "Neuro-Symbolic Lesson 3 · Writing your first Nibli KR statements"
description = "Encode the two packing notes and see why the order of the participants matters."
weight = 3

[extra]
number = 3
subject = "Writing your first Nibli KR statements"
video = "https://www.youtube.com/watch?v=ceEup-8bjyk&list=PLAQKTXMK9CyY"
+++

The clerk wrote “A packed” and “B labelled.” Both notes put a parcel on a list. The predicate `member` expresses that relationship. In each statement the parcel comes first and the list comes second.

```
member(ParcelA, PackedParcels).
member(ParcelB, LabeledParcels).
```

Each full stop closes one statement. Together these are the premises, the records we let the engine rely on.

## When position changes the meaning

Swap the names in the first line and it now says that the list belongs to Parcel A. A parser can accept a line whose meaning is wrong for the shop. Naming the places makes their roles explicit.

```
member(member: ParcelA, set: PackedParcels).
member(set: PackedParcels, member: ParcelA).
```

These two alternatives say the same thing. The first `member`, before the parentheses, names the predicate. Inside the parentheses, `member:` names an argument place. The label travels with the value when the order changes.

## Evaluate separately

In the playground, put the original two notes in the knowledge base. Review the reading and evaluate `member(ParcelA, LabeledParcels).` as a **claim** in the separate field. Nothing in the two notes establishes A's label. Adding the claim to the premises would quietly supply the very evidence we meant to check.
