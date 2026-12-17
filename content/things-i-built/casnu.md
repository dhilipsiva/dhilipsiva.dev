+++
title = "Casnu"
description = "A distributed forum where you can vote on any argument, follow a rebuttal through a thread and see how the result changes across circles of people you trust."
weight = 2

[extra]
glyph = "☷"
status = "active"
role = "Architected & built"
visibility = "public beta"
category = "personal"
marked = true
featured = false
tech = ["Rust", "WASM", "Nibli KR", "WebRTC", "CRDTs", "Cloudflare Workers"]
repo = "https://github.com/dhilipsiva/casnu"
live = "https://casnu.dhilipsiva.dev/"
writeup = true
writeup_label = "write-up"
+++

## What does a zero mean?

Imagine I ask whether the last bus should run an hour later. Ten people feel
neutral. Across town, five people strongly agree and five strongly disagree.
Both groups give me an average of zero. I'd have a very different conversation
with each of them.

I built [Casnu](https://casnu.dhilipsiva.dev/) to keep that difference visible.
The name comes from the Lojban word *casnu*, meaning “to discuss”.

## Reading a discussion

Every post and every reply has the same five positions, from strongly agree
to strongly disagree. A strip of colour shows how many people picked each
one, with the largest group first. You can also reply without taking a
position. Abstaining leaves the tally alone. Neutral is a vote.

In the bus example, sorting by **consensus** brings the first conversation
to the top. It measures how often two distinct voters picked the same
position. Sorting by **polarization** surfaces the second conversation.
Both sorts work on replies to the same parent, too.

## How a rebuttal travels up the tree

Someone objects that the late bus would run empty. A driver replies with
passenger counts from the night shift. If readers agree with the driver,
that weakens the objection and lends some support to the original proposal.

Casnu keeps the direct votes intact and calculates a separate thread score.
The direction of each reply matters. Agreement with an objection pulls the
score down. Agreement with a rebuttal to that objection pulls it back up.
A second-level reply carries a quarter of the weight of a first-level
reply. That weight falls by the same factor at each step. You can open the score to inspect which arguments moved it.

## Clouds of trust

I'd like to see what riders think, what drivers think and where they agree.
Some drivers take the bus home. Counting them twice would skew the result.

I use [Nibli KR](/things-i-built/nibli/) in the browser to evaluate which
voters belong in a view. You can compare individual circles, their union
and everyone who voted. A key that belongs to two circles counts once in
the union. These are groups you choose, so the result describes those
participants, with no claim to represent the whole city.

## Where the discussion lives

The browser keeps signed records locally. In an invite-only community,
peers can exchange changes over WebRTC and merge their histories using
CRDTs. An optional encrypted archive lets a returning reader catch up
after the other peers go offline.

Public communities choose a home host. Other hosts can mirror the discussion.
If the home goes offline, readers can keep reading a mirror while new votes
and posts wait locally for delivery. I run the first public host on
Cloudflare Workers. The Rust reasoning engine runs in the browser as WebAssembly.

## What's next

I'd like to bring more independent hosts into the network, explore how to
compare demographic groups without exposing individual answers, and let
authors embed interactive models in a post. For the bus proposal, that
could mean letting readers adjust the timetable and see which connections
they'd miss before they vote.
