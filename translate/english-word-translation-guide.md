# English Word Translation Guide

A word's English gloss is what a reader sees when they tap it, and the app colours it: each part of the Arabic word gets a colour, and the English it becomes gets the same one. The colours can only be as good as the gloss. If the Arabic says "and with his book" and the gloss says "book", there is nothing to match.

> **Every part you can see in the Arabic word has its own English in the gloss.**
>
> وَبِكِتَابِهِ is وَ (and) + بِ (with) + كِتَابِ (book) + هِ (his), so its gloss is "and with his book".

A word whose whole gloss is its own meaning (فِي "in", بَيْت "house") isn't coloured, and nothing is ever coloured on one side only.

## What is coloured

One colour for each job, wherever the part stands in the word. The words the app knows are in `constants/arabicGrammar.ts`.

| Job | Arabic | Write |
|---|---|---|
| The, a | الـ, لـ after لِ · tanwīn: رَجُلٌ, رَجُلٍ, رَجُلًا | "the". If English leaves it out ("of truth"), leave it out: the app adds "[the]". "this" in الدُّنْيَا "this world" · "a", "an", "some", "any", and the "one" of "one day" |
| Joining word | وَ, فَـ | and, while, but, or, even · so, then, thus, for |
| Preposition | بِـ, لِـ, كَـ, فِي, مِنْ, عَنْ, عَلَى, إِلَى, بَيْنَ, بَعْدَ … · the kasra of الْبَيْتِ, the fatḥa of مَكَّةَ, the ي of أَبِي · the tanwīn of لَيْلًا, سِرًّا, قَائِمًا and the fatḥa of يَوْمَ · the oath in وَالسَّمَاءِ | with, by, in · to, for, so that · like, as · in · from, of · about · on, upon · to · between · after … · "of" · at, in, on, for, as, while, -ly · by |
| Who does it | يَـ, تَـ, أَ, نَـ, ـتُ, ـتَ, ـتْ, ـنَا, ـُوا, يَـ…ـُونَ, هُوَ … · the fatḥa of كَتَبَ · the ا of كَاتِب, the مُ of مُؤْمِن | he, she, it, I, you, we, they · he, it · -er, -or, "one who" |
| Attached pronoun | ـهُ, ـهَا, ـهُمْ, ـكَ, ـنَا, ـي, ـنِي … · the kasra of رَبِّ, where the ي is left out | his, him, her, it, their, them, your, you, our, us, my, me |
| The doer is also the one it is done to | the ت of اغْتَسَلَ, تَزَيَّنَ, يَتَحَاسَدُونَ (the pronoun's colour) | himself, themselves · each other, one another, together |
| How many, how much | ـُونَ, ـِينَ, ـَات · أَصْحَاب, قُلُوب and other plurals inside the word · ـَانِ, ـَيْنِ, the يْ of يَدَيْهِ, the last ا of هُمَا, كُمَا, تُمَا · أَكْبَر · كُلّ, بَعْض | the English plural in -s · "two", "both" ("on them both") · -er, -est, more, most · every, all, some |
| Negation | لَا, لَمْ, لَنْ, مَا, لَيْسَ | not, no, do not, did not, will not |
| Helper word | سَـ, إِنَّ, أَنَّ, قَدْ, أَ, هَذَا, مَا, مَنْ … · the vowel of كُتِبَ, يُكْتَبُ · the مَـ…ـو of مَذْكُور · the ذِي of الَّذِي · the doubled letter of بَيَّنَ, the أَ of أَضْحَكَ | will · indeed · that · already, had · do, is (a question) · this · what · who · was, is (done to it) · -ed · "one who", with الـ as "the" · made ("he made clear") |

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

In كَتَبَ "he wrote" the last vowel says "he", so the last letter and "he" share a colour. Without "he" there is nothing to match. رَأَى "he saw" stays plain: its ى is a root letter.

A passive verb keeps its "was" or "is": كُتِبَ "it was written", يُقَالُ "it is said". The vowel that makes it passive shares a colour with it.

**Nouns name whose, and what is joined to the front.**

| Arabic | Not | But |
|---|---|---|
| كِتَابِهِ | book | his book |
| وَالْكِتَابِ | book | and the book |
| لِلْكِتَابِ | book | for the book |
| يَدَيْهِ | his hands | his two hands |
| رَجُلٌ | man | a man |
| (بَابُ) الْبَيْتِ | the house | of the house |
| الصَّابِرِينَ | the patient | the patient ones |

A describing word right after an indefinite noun can take "a … one": رَجُلٌ "a man" + صَالِحٌ "a righteous one". Leave it plain anywhere else.

**Small words name their pronoun.**

| Arabic | Not | But |
|---|---|---|
| فِيهِ | in | in it, in him |
| مِنْهَا | from | from it, from her |
| لَهُمْ | to | for them |
| فَإِنَّهُ | indeed | for indeed he |
| وَهَذَا | this | and this |
| الَّذِي (after a noun it stands for) | who | the one who |
| لَسْتُ | not | I am not |
| كُلَّمَا | whenever | every time |

## Rules

1. Never change what the word means. Add only what is written in the Arabic word itself.
2. Use the plainest English: "he", not "one"; "his book", not "the book of him".
3. Keep to 2–4 words, and never more than 5.
4. Put the parts in natural English order. They don't have to follow the Arabic.
5. Give a word with tanwīn its "a" when English would: رَجُلٌ "a man", but عِلْمٌ "knowledge". "some" or "any" is right where the sentence means it: مَاءً "some water", لَا … شَيْئًا "anything". No "the" on a word without ال, and never type the brackets of "[the]" yourself.
6. The second of two nouns that belong together starts with "of" when the two glosses then read well one after the other: بَابُ "door" + الْبَيْتِ "of the house". So does a noun joined to it with وَ: "of worry" + وَالْحُزْنِ "and of sorrow". Not after a verb, a preposition or a number.
7. Contractions are fine: "he'll write", "don't know".
8. Write "Allah", not "God". Leave names as they are.
9. Write "made …" or "himself" only where English says it so and the form adds it: بَيَّنَ "he made clear", but عَلَّمَ "he taught" and تَكَلَّمَ "he spoke".
10. Leave a word alone if it has only one part: هُوَ "he", إِنَّ "indeed".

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

This colours every word in the database and reports any whose text it changed or whose colours don't pair. `__tests__/fixtures/coloredWords.ts` holds more than 700 words with the colours they must have.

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
