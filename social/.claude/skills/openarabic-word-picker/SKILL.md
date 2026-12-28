---
name: openarabic-word-picker
description: Curate the social word queue without publishing.
---

From social/, use `node scripts/fetch-candidates.mjs --limit 180` and
`node scripts/queue-add.mjs vetted.json`. Keep the database read-only.

Pick varied words a beginner can picture. Skip function words, personal names
and duplicate inflections. Choose one citation form per lemma. Check each gloss
against the vocalized Arabic independently. Preserve long vowels, doubled
consonants and emphatics in transliteration (kitāb, ṣalāh, ʿilm). Omit doubtful
entries. Report accepted and skipped counts and the remaining queue length.
