# OpenArabic Scripts

This directory contains utility scripts for analyzing and maintaining the OpenArabic codebase.

## Available Scripts

### `benchmark-coloring.mjs`

Colours every word in the database and checks what must hold for all of them: no letter is changed, and each colour is on both the Arabic and the English. Prints how many parts of each kind it found, and how long it took.

```bash
node scripts/benchmark-coloring.mjs
```

The words that must be coloured in one exact way are in `__tests__/fixtures/coloredWords.ts`.

## Adding New Scripts

When adding new scripts to this directory:

1. Use TypeScript with `#!/usr/bin/env npx tsx` shebang
2. Create standalone utilities in `utils/` for shared code
3. Document usage in this README
4. Use `executeQuery()` helper for database queries
5. Include CLI argument parsing for flexibility

## Requirements

- Node.js 18+
- TypeScript / tsx
- Supabase access (credentials in `constants/supabase.ts`)
