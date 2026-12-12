// Node 24+. Run with "node scripts/benchmark-coloring.mjs [snapshot.json]".
// An optional snapshot is an array of sentence_words ordered by id. Without
// one, read the current corpus using only the app's public Supabase key.
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// Resolve the app's TS imports without starting React Native or sending telemetry.
const root = new URL('../', import.meta.url);
registerHooks({
  resolve(name, context, next) {
    if (name === '@sentry/react-native') {
      return { shortCircuit: true, url: 'data:text/javascript,export function withScope(){}' };
    }
    const local = name.startsWith('@/')
      ? new URL(name.slice(2), root)
      : name.startsWith('.') && context.parentURL?.startsWith(root.href)
        ? new URL(name, context.parentURL)
        : null;
    if (local) {
      for (const suffix of ['.ts', '/index.ts']) {
        const url = local.href + suffix;
        if (existsSync(fileURLToPath(url))) return next(url, context);
      }
    }
    return next(name, context);
  },
});

const { Colors } = await import('../constants/colors.ts');
const { computeColoredSegments, clearAnalysisCache, getWordColoring } =
  await import('../utils/arabicWordAnalysis.ts');
const { generateColorCodedSegments } = await import('../utils/colorCodedTextUtils.ts');
const { runBenchmark } = await import('../utils/benchmarkUtils.ts');
const { DB_TRAIN_CASES, DB_TEST_CASES } =
  await import('../__tests__/fixtures/grammarGroundTruth.db.ts');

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

function render(row, colors) {
  const { word_form: w, english: e } = row;
  const arabic = computeColoredSegments(w, e, colors);
  const coloring = getWordColoring(w, e);
  const english = generateColorCodedSegments({
    ...coloring,
    text: e,
    colors,
    defaultColor: colors.text,
  });
  return { arabic, english, displayed: coloring.formattedAnalysis?.sections[0]?.content ?? e };
}

function median(label, inputs, fn) {
  const samples = [];
  for (let i = 0; i < 6; i++) {
    clearAnalysisCache();
    const start = process.cpuUsage();
    for (const row of inputs) fn(row);
    if (i) samples.push(process.cpuUsage(start).user / 1000);
  }
  console.log(label, Math.round(samples.sort((a, b) => a - b)[2]), 'ms user CPU');
}

const rows = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], 'utf8'))
  : await fetchCorpus();
const pairs = [...new Map(rows.map(r => [JSON.stringify([r.word_form, r.english]), r])).values()];
console.log(rows.length, 'occurrences,', pairs.length, 'distinct pairs');
if (!rows.length) throw Error('Empty corpus');
for (const [split, cases] of Object.entries({ train: DB_TRAIN_CASES, heldOut: DB_TEST_CASES })) {
  console.log(split, runBenchmark(cases));
}

const join = segments => segments.map(s => s.text).join('');
for (const [theme, colors] of Object.entries(Colors)) {
  const roles = segments =>
    [
      ...new Set(
        segments.map(s => s.color).filter(c => c !== colors.text && c !== colors.arabicText),
      ),
    ]
      .sort()
      .join();
  let errors = 0;
  for (const row of pairs) {
    const { arabic, english, displayed } = render(row, colors);
    if (
      join(arabic) !== row.word_form ||
      join(english) !== displayed ||
      roles(arabic) !== roles(english)
    ) {
      if (++errors <= 5) console.error(theme, row, arabic, english);
    }
  }
  console.log(theme, errors, 'reconstruction or pairing errors');
  if (errors) process.exitCode = 1;
}

// Targeted regression examples, separate from the held-out classifier labels.
const examples = [
  ['رَبِّكَ', 'of your Lord', ['your'], ['كَ']],
  ['كَيْسِكَ', 'of your prudence', ['your']],
  ['قَالَا', 'they two said', ['they two']],
  ['عَنْهُ', 'of him', ['him']],
  ['بَقَائِهِ', 'of their survival', ['their']],
  ['وَأَمَّا', 'and as for', ['and', 'as for']],
  ['عَنَّا', 'from us', ['from', 'us'], ['عَ', 'نَّا']],
  ['إِلَيَّ', 'to me', ['to', 'me']],
  ['أَبِيهِ', 'his father', ['his']],
  ['إِلَيْهِ', 'toward him', ['toward', 'him']],
  ['تَصْبِرُوا', 'you are patient', ['you'], ['تَ', 'وا']],
  ['يُفْسِدُونَ', 'they corrupt', ['they'], ['يُ', 'ونَ']],
  ['تَجَسَّسُوا', 'you spy', ['you'], ['وا']],
  ['الْكِتَابُ', 'book', ['the'], ['الْ']],
  ['سَفِيه', 'his foolish', [], []],
  ['تعجبنَّكما', 'let be amazed you two', ['you two']],
  ['يَشُقُّهَا', 'it splits it open', ['it', 'it']],
];
const colors = Colors.dark;
let misses = 0;
for (const [word_form, english, expected, arabic] of examples) {
  const result = render({ word_form, english }, colors);
  const actual = result.english.filter(s => s.color !== colors.text).map(s => s.text);
  const painted = result.arabic.filter(s => s.type !== 'root');
  const actualArabic = painted.map(s => s.text);
  const sameRole = painted.every(s => result.english.some(t => t.color === s.color));
  const distinct = new Set(painted.map(s => s.color));
  const repeatOK = word_form !== 'يَشُقُّهَا' || distinct.size === 2;
  if (
    JSON.stringify(actual) !== JSON.stringify(expected) ||
    (arabic && JSON.stringify(actualArabic) !== JSON.stringify(arabic)) ||
    !sameRole ||
    !repeatOK
  ) {
    console.error(word_form, english, actual, expected, actualArabic, arabic);
    misses++;
  }
}
console.log(misses, 'of', examples.length, 'incorrect alignment examples');
if (misses) process.exitCode = 1;

const paint = row => computeColoredSegments(row.word_form, row.english, colors);
median('Cold Arabic', pairs, paint);
median('Corpus in ID order', rows, paint);
median('Repeated 200-word block', Array(200).fill(pairs.slice(0, 200)).flat(), paint);
const englishInputs = pairs
  .map(r => ({
    ...getWordColoring(r.word_form, r.english),
    text: r.english,
    colors,
    defaultColor: colors.text,
  }))
  .filter(x => x.formattedAnalysis);
median('Repeated English rendering', englishInputs, generateColorCodedSegments);
