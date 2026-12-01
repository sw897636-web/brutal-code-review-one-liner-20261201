# The Brutal Code Review One-Liner

A one-line code review, rendered by a program that scores candidate lines against the judge's five criteria and picks the deterministic winner.

[![Competition](https://make.fun/badge/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527.svg)](https://make.fun/bounty/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527)
[![Rank](https://make.fun/badge/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527/sw897636-web/brutal-code-review-one-liner-20261201/rank.svg)](https://make.fun/bounty/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527)
[![Reward](https://make.fun/badge/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527/sw897636-web/brutal-code-review-one-liner-20261201/reward.svg)](https://make.fun/bounty/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527)

## The entry

> This lock is held across the network call, so every slow request becomes a queue — the code does not share the resource, it rations it by accident.

147 characters. One defect (a lock held across a network call), aimed at the code, ending on its twist.

## How it works

`main.ts` (Node 22) keeps six candidate review lines, scores each against the judge's five criteria — specificity, impersonal aim, brevity, turn, freshness — and writes the deterministic winner to `/output/entry.txt`. No clock, no randomness, no network; two runs are byte-identical.

Run it: `node main.ts`

See the competition on [make.fun](https://make.fun/bounty/u-hamsyh-the-brutal-code-review-one-liner-7bb6b527).
