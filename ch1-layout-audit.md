# Chapter 1 Layout Audit — Isekai Dragons (REPORT ONLY)

Goal: get ch1's exact node layout so we can trim it from 60 → 30 steps and retheme it to a light intro floor. **Make NO code changes.** Report the following.

1. **Full ch1 node walk (steps 1–60):** for every step ch1 traverses, list `step | kind | id | element | scene | title`. Include both the main-pool nodes (steps 1–40) and the `chapterOneExtendedStops` (41–60). Mark which steps are events (shrine/camp/shop/treasure) vs battles/elite/boss.

2. **Where ch1 length is set:** find ch1's `nodeCount` (and anything else that defines its 60-step length / step range). Show the difficulty definition / config line.

3. **Reveal threshold:** find where the stone→meadow `backgroundReveal` / scene flip is configured for ch1 (currently ~step 50) and how the threshold is expressed (absolute step? fraction of nodeCount?).

4. **Boss/finale placement:** confirm whether ch1 has a boss/elite node and at what step, so trimming doesn't drop the chapter's capstone.

5. **Already-light nodes:** flag which of the steps 1–60 nodes are already light-themed (the audit earlier indicated steps 31–40 are light) vs fire/water/earth, so we know what's reusable as-is.

Report all five. No edits — this is purely to plan the trim + retheme accurately.
