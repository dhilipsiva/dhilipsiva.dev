+++
title = "Neuro-Symbolic Lesson 4 · Writing rules and evaluating claims"
description = "Use one shared variable to keep two checks attached to the same parcel."
weight = 4

[extra]
number = 4
subject = "Writing rules and evaluating claims"
video = "https://www.youtube.com/watch?v=GgVYSi_rROQ&list=PLAQKTXMK9CyY"
+++

The clerk has now confirmed A's label. The shop's checklist applies to every parcel, so we can supply a general rule alongside the records.

```
member(ParcelA, PackedParcels).
member(ParcelB, LabeledParcels).
member(ParcelA, LabeledParcels).
all $parcel: member($parcel, PackedParcels) & member($parcel, LabeledParcels) -> member($parcel, DispatchChecklistMet).
```

The predicate `member` expresses membership in a set. The ampersand requires both conditions. The arrow leads from those conditions to the conclusion. The repeated variable `$parcel` makes the engine use the same parcel throughout a single application of the rule.

## Read the proof backwards

Use the following line as a separate claim.

```
member(ParcelA, DispatchChecklistMet).
```

The rule needs two pieces of support for A. The first premise supplies packing and the third supplies labelling. The record about B plays no role in this proof.

Remove A's label entry and evaluate again. B's label cannot fill the gap. Replacing the second occurrence of `$parcel` with a separately bound variable would change the rule and allow one parcel's label to help another. An engine could apply that weaker rule flawlessly and still give the shop the wrong policy.
