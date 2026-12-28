// Node 24+. Run with "node scripts/benchmark-coloring.mjs [snapshot.json]".
// Colours every word in the database and checks what must hold for all of them:
// the text is unchanged, and each colour is on both sides. Then times it.
//
// An optional snapshot is an array of sentence_words ordered by id. Without
// one, read the current corpus using only the app's public Supabase key.
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// Resolve the app's TS imports without starting React Native.
const root = new URL('../', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    const local = name.startsWith('@/')
      ? new URL(name.slice(2), root)
      : name.startsWith('.') && context.parentURL?.startsWith(root.href)
        ? new URL(name, context.parentURL)
        : null;
    if (local) {
      const url = local.href + '.ts';
      if (existsSync(fileURLToPath(url))) return next(url, context);
    }
    return next(name, context);
  },
});

const { analyzeWord } = await import('../utils/arabicGrammar/analyzeWord.ts');
const { getArabicRuns, getEnglishRuns } = await import('../utils/arabicGrammar/coloring.ts');

async function fetchCorpus() {
  const { SUPABASE_URL, SUPABASE_ANON_KEY: apikey } = await import('../constants/supabase.ts');
  const rows = [];
  let last = 0;
  for (;;) {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/sentence_words?select=id,word_form,english&order=id&id=gt.${last}&limit=1000`,
      { headers: { apikey } },
    );
    if (!response.ok) throw Error(`Supabase HTTP ${response.status}`);
    const page = await response.json();
    if (!page.length) return rows;
    rows.push(...page);
    last = page.at(-1).id;
  }
}

const rows = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], 'utf8'))
  : await fetchCorpus();
if (!rows.length) throw Error('Empty corpus');
const pairs = [
  ...new Map(rows.map(r => [`${r.word_form}\0${r.english}`, [r.word_form, r.english]])).values(),
].filter(([arabic, english]) => arabic && english);

const join = runs => runs.map(run => run.text).join('');
const rolesOf = runs => [...new Set(runs.flatMap(run => run.role ?? []))].sort().join();
const counts = {};
let coloured = 0;
let errors = 0;
for (const [arabic, english] of pairs) {
  const word = analyzeWord(arabic, english);
  const [ar, en] = [getArabicRuns(word), getEnglishRuns(word)];
  if (word.parts.length) coloured++;
  for (const { role } of word.parts) counts[role] = (counts[role] ?? 0) + 1;
  if (join(ar) !== arabic || join(en) !== word.english || rolesOf(ar) !== rolesOf(en)) {
    if (++errors <= 5) console.error(arabic, english, ar, en);
  }
}
console.log(`${rows.length} words, ${pairs.length} different, ${coloured} coloured`, counts);
console.log(errors, 'with changed text or a colour on one side only');
if (errors) process.exitCode = 1;

const times = Array.from({ length: 6 }, () => {
  const start = process.cpuUsage();
  for (const [arabic, english] of pairs) analyzeWord(arabic, english);
  return process.cpuUsage(start).user / 1000;
});
console.log(Math.round(times.slice(1).sort((a, b) => a - b)[2]), 'ms for all of them');
