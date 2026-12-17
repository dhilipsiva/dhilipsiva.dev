+++
title = "Neuro-Symbolic Lesson 2 · Introducing Nibli KR"
description = "Separate the thing being described from its name, its record and the engine evaluating a claim."
weight = 2

[extra]
number = 2
subject = "Introducing Nibli KR"
video = "https://www.youtube.com/watch?v=i0nlnWrlFCw&list=PLAQKTXMK9CyY"
+++

Parcel A sits on the table. The name `ParcelA` lets us refer to it in a record. The shop's list `PackedParcels` records which parcels have a packing confirmation. A clerk could replace the box tomorrow while leaving the old label on it. Keeping the name and the physical object distinct helps us notice that kind of mistake.

## Give the record a purpose

For dispatch, the relationship we need is membership in a list. The word we write in code to express that relationship is called a **predicate**. Here the predicate name is `member`. Its first place identifies the item and the second identifies the set.

```
member(ParcelA, PackedParcels).
```

Read that line back as “Parcel A is on the packed list.” It gives no information about who packed A, how much it weighs or whether its address is legible.

## Language and engine

KR stands for knowledge representation. Nibli KR is the language in which we write the record. Its history runs through Lojban, a constructed language with explicit places for participants. Nibli is the engine that uses the supplied records to evaluate a claim.

That distinction matters when we later add a rule. A machine can apply a perfectly written rule to a mistranscribed parcel name. Reading the encoding back in ordinary language gives the clerk a chance to catch the error.
