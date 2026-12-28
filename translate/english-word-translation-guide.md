# English Word Translation Guide

A word's English gloss is what a reader sees when they tap it, and the app colours it: each part of the Arabic word gets a colour, and the English it becomes gets the same one. The colours can only be as good as the gloss. If the Arabic says "and with his book" and the gloss says "book", there is nothing to match.

> **Every part you can see in the Arabic word has its own English in the gloss.**
>
> وَبِكِتَابِهِ is وَ (and) + بِ (with) + كِتَابِ (book) + هِ (his), so its gloss is "and with his book".

A gloss of one word is never coloured, and nothing is ever coloured on one side only.

## What is coloured

One colour for each job, wherever the part stands in the word. The words the app knows are in `constants/arabicGrammar.ts`.

| Job | Arabic | Write |
|---|---|---|
| Article | الـ, لـ after لِ | "the". If English leaves it out ("of truth"), leave it out: the app adds "[the]" |
| Joining word | وَ, فَـ | and, while, but, or · so, then, thus, for |
| Preposition | بِـ, لِـ, كَـ, فِي, مِنْ, عَنْ, عَلَى, إِلَى … | with, by, in · to, for, so that · like, as · in · from, of · about · on, upon · to |
| Who does it | يَـ, تَـ, أَ, نَـ, ـتُ, ـتَ, ـتْ, ـنَا, ـُوا, يَـ…ـُونَ, هُوَ … | he, she, it, I, you, we, they |
| Attached pronoun | ـهُ, ـهَا, ـهُمْ, ـكَ, ـنَا, ـي, ـنِي … | his, him, her, it, their, them, your, you, our, us, my, me |
| Plural or two | ـُونَ, ـِينَ, ـَات · ـَانِ, ـَيْنِ | the English plural in -s · "two" |
| Negation | لَا, لَمْ, لَنْ, مَا, لَيْسَ | not, no, do not, did not, will not |
| Particle | سَـ, إِنَّ, أَنَّ, قَدْ, أَ, هَذَا, مَا, مَنْ … | will · indeed · that · already, had · do, is (a question) · this · what · who |

## How to write a gloss

**Verbs name who does it.** Arabic says it inside the word.

| Arabic | Not | But |
|---|---|---|
| يَكْتُبُ | writes | he writes |
| تَكْتُبُ | writes | she writes, or "you write": the sentence decides |
| كَتَبُوا | wrote | they wrote |
| كَتَبَهُ | wrote | he wrote it |
| سَيَعْلَمُ | knows | he will know |
| قَالَا | they said | they both said |

كَتَبَ "he wrote" isn't coloured, because no letter in it stands for "he". Write "he" anyway: it is what the word means.

**Nouns name whose, and what is joined to the front.**

| Arabic | Not | But |
|---|---|---|
| كِتَابِهِ | book | his book |
| وَالْكِتَابِ | book | and the book |
| لِلْكِتَابِ | book | for the book |
| يَدَيْهِ | his hands | his two hands |

**Small words name their pronoun.**

| Arabic | Not | But |
|---|---|---|
| فِيهِ | in | in it, in him |
| مِنْهَا | from | from it, from her |
| لَهُمْ | to | for them |
| فَإِنَّهُ | indeed | for indeed he |
| وَهَذَا | this | and this |

## Rules

1. Never change what the word means. Add only what is written in the Arabic word itself.
2. Use the plainest English: "he", not "one"; "his book", not "the book of him".
3. Keep to 2–4 words, and never more than 5.
4. Put the parts in natural English order. They don't have to follow the Arabic.
5. Don't add "a" or "the" to a word without ال, and never type the brackets of "[the]" yourself.
6. Contractions are fine: "he'll write", "don't know".
7. Write "Allah", not "God". Leave names as they are.
8. Leave a word alone if it has only one part: كِتَابٌ "book", هُوَ "he", إِنَّ "indeed".

## Letters that aren't a part

The same letter can belong to the root. The app goes by the vowels and the gloss together, so a wrong gloss makes a wrong colour: "so he rejoiced" for فَرِحَ paints a root letter as "so".

| Arabic | Root | Right | Wrong |
|---|---|---|---|
| وَعَدَ | و ع د | he promised | and he promised |
| فَرِحَ | ف ر ح | he rejoiced | so he rejoiced |
| لَعِبَ | ل ع ب | he played | for he played |
| نَصَرَ | ن ص ر | he helped | we helped |
| اسْتَطَاعَ | ط و ع | he was able | I was able |

The spelling counts too. "I" is أ with its hamza: اكتب "I write" isn't coloured, أكتب is.

## Checking a gloss

```bash
node scripts/benchmark-coloring.mjs
```

This colours every word in the database and reports any whose text it changed or whose colours don't pair. `__tests__/fixtures/coloredWords.ts` holds almost 600 words with the colours they must have.

## Output format for batch review

```json
[
  {
    "word_id": 16048,
    "word_form": "يَكْتُبُ",
    "old_english": "writes",
    "new_english": "he writes",
    "reason": "يَـ is he"
  }
]
```
