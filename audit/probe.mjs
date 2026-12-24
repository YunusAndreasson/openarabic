import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const cases = [
  [['İstanbul by sea', 'by', 'by']],
  [['İ İ by BY', 'by', 'by|BY']],
  [
    ['by\u0301 sea', 'by', ''],
    ['a\u0301by sea', 'by', ''],
  ],
  [
    ['𐐀by sea', 'by', ''],
    ['by𐐀 sea', 'by', ''],
  ],
  [
    ['a+b AAB here', 'A+B', 'a+b'],
    ['a.b AXB here', 'a.b', 'a.b'],
  ],
  [
    ['  by\t', 'by', ''],
    ['BY', 'by', ''],
    ['by\tsea', 'by', 'by'],
  ],
  [['[the] book', 'the', 'the', 'book']],
  [
    ['it splits it open', 'it', 'it|it', 'it splits it open', true],
    ["don't go", 'do not', "don't"],
  ],
];
function compile(source) {
  const result = ts.transpileModule(source, {
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      removeComments: true,
    },
  });
  if (result.diagnostics.length) throw Error('build failed');
  return result.outputText;
}
const read = file => readFileSync(file, 'utf8');
const modules = ['constants/contractions', 'utils/colorResolution']
  .map(
    name =>
      'modules["@/' +
      name +
      '"]={}; ((exports)=>{' +
      compile(read(name + '.ts')) +
      '})(modules["@/' +
      name +
      '"]);',
  )
  .join('\n');
function probe(source) {
  const js = compile(source);
  const init =
    'const modules={};' + modules + 'const require=name=>modules[name]; const exports={};' + js;
  const scores = cases.map(group =>
    Number(
      group.every(([display, englishPart, expected, text = display, shared]) => {
        const sections = [
          { type: 'original', content: display },
          ...(shared ? ['tint', 'accent'] : ['tint']).map(colorName => ({
            type: 'components',
            englishPart,
            colorName,
          })),
        ];
        const input = {
          text,
          formattedAnalysis: { sections },
          analysis: null,
          // `tint` is painted in the theme's `affix`, see utils/colorResolution.ts.
          colors: { tint: 't', affix: 't', accent: 'a', text: 'd' },
          defaultColor: 'd',
        };
        try {
          const actual = runInNewContext(
            init +
              ';JSON.stringify(exports.generateColorCodedSegments(' +
              JSON.stringify(input) +
              '))',
            {},
            { timeout: 1000, contextCodeGeneration: { strings: false, wasm: false } },
          );
          const spans = JSON.parse(actual);
          const painted = spans.filter(s => s.color !== 'd');
          return (
            spans.map(s => s.text).join('') === display &&
            painted.map(s => s.text).join('|') === expected &&
            painted.map(s => s.color).join('') ===
              (shared ? 'ta' : 't'.repeat(expected ? expected.split('|').length : 0))
          );
        } catch {
          return false;
        }
      }),
    ),
  );
  return { js, scores };
}
const root = process.argv[2];
if (!root) {
  // Regression for per-offset prefix scanning in two submissions.
  const word = 'a'.repeat(2048) + 'b';
  cases.push([
    ['a'.repeat(32768) + ' ' + word, word, word],
    ['İ sea', 'İ', 'İ'],
  ]);
  const { scores } = probe(read('utils/colorCodedTextUtils.ts'));
  console.log(scores);
  if (scores.includes(0)) process.exitCode = 1;
} else {
  const printer = ts.createPrinter({ removeComments: true });
  for (const id of Object.keys(JSON.parse(read(root + '/key.json')))) {
    const dir = root + '/' + id + '/';
    for (const file of ['repo/utils/colorCodedTextUtils.ts', 'candidate.ts']) {
      if (!existsSync(dir + file)) continue;
      const source = read(dir + file);
      const name = file === 'candidate.ts' ? 'after' : 'before';
      writeFileSync(
        dir + name + '.txt',
        printer.printFile(ts.createSourceFile('input.ts', source, ts.ScriptTarget.Latest)),
      );
      try {
        const { js, scores } = probe(source);
        writeFileSync(dir + name + '.js', js);
        writeFileSync(dir + name + '.json', JSON.stringify(scores));
      } catch {
        console.log(id, 'failed build');
      }
    }
  }
}
