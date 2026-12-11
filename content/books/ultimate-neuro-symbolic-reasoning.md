+++
title = "Ultimate Neuro-Symbolic Reasoning for AI Engineers"
description = "Auditable Reasoning Engines with Logic, Proof Traces, and WebAssembly (Orange AVA). Uses Nibli as the running case study — from a three-line syllogism to GDPR consent, polypharmacy medication review, and browser WebAssembly."
weight = 1
aliases = ["/books/the-fixed-point-of-thought/"]

[extra]
kind = "authored"
status = "forthcoming"
publisher = "Orange AVA"
subtitle = "Auditable Reasoning Engines with Logic, Proof Traces, and WebAssembly"
cover = "/assets/covers/ultimate-neuro-symbolic-reasoning.svg"
featured = true
link = "/books/ultimate-neuro-symbolic-reasoning/"
action_label = "About the book"
blurb = "Auditable Reasoning Engines with Logic, Proof Traces, and WebAssembly (Orange AVA). Nibli is the running case study — compiling human-readable rules into first-order logic, proof traces, and WebAssembly."
+++

*Auditable Reasoning Engines with Logic, Proof Traces, and WebAssembly* — published by **Orange AVA**.

## What it's about

LLMs predict plausible text; they don't derive valid conclusions. When an answer has real consequences —
authorization, regulatory compliance, clinical review — fluency isn't enough. You need a proof trace back
to the exact premises that licensed the claim.

This book uses [Nibli](/things-i-built/nibli/) (try it live: [guided demo](/nibli/) ·
[playground](/nibli-playground/)) as the running case study to build an auditable symbolic reasoning engine
in Rust from first principles:

- **The Transparency Triad** — keeping English premises, executable Nibli KR rules, and deterministic
  back-translation side by side so a human verifies the encoding instead of trusting an LLM's confidence.
- **Worked queries end to end** — starting from a three-line syllogism (`eats(Adam)` vs. closed-world
  `bird(Adam)`), down through flat `LogicBuffer` graphs, rule indexing, unification, and zero-cost
  `TraceSink` proof collection.
- **Real-world case studies** — scoped GDPR consent, polypharmacy medication review, and explainable HTTP
  authorization in Axum.
- **Portability** — compiling the exact same Rust core to native binaries, browser WebAssembly (Dioxus),
  and WASI Preview 2 components.

## Companion work

The same Nibli engine also powers the executable constitution behind my companion book,
[The Rights Nobody Has to Earn](/books/utopia-reimagined/) ([read online](/rights-nobody-has-to-earn/read/)).
