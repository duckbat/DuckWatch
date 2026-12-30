// Compiles lib/**/*.ts, db/**/*.ts, the museum's and the movement's into .test-build/ (same folders), so tests can load
// modules that use extensionless imports: `await lib('collectors')`. The Vite-only catalog shard loader is replaced by a
// JSON loader.
import ts from 'typescript';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCES = ['lib', 'db', 'components/museum', 'components/movement'],
  OUT = '.test-build';
/** Tests fill `env` with their bindings and wait for `background` work themselves. */
const WORKERS = `export const env = {};\nexport const background = [];\nexport const waitUntil = (p) => background.push(p);\n`;
const target = (spec) =>
  existsSync(`${spec}.ts`) ? `${spec}.mjs` : existsSync(join(spec, 'index.ts')) ? `${spec}/index.mjs` : null;

function compile(dir) {
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    if (statSync(file).isDirectory()) {
      compile(file);
      continue;
    }
    if (!name.endsWith('.ts') || name.endsWith('.d.ts')) continue;
    const out = join(OUT, file).replace(/\.ts$/, '.mjs');
    mkdirSync(dirname(out), { recursive: true });
    if (name === 'catalog-shards.ts') {
      const shards = readdirSync('data/catalog/shards')
        .filter((f) => f.endsWith('.json'))
        .sort();
      writeFileSync(
        out,
        `import { readFileSync } from 'node:fs';\nexport const catalogRows = ${JSON.stringify(shards)}.flatMap((f) => JSON.parse(readFileSync('data/catalog/shards/' + f, 'utf8')));\n`,
      );
      continue;
    }
    const js = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    // './x' → './x.mjs' or './x/index.mjs'; 'cloudflare:workers' → the stand-in below; next/* stays.
    writeFileSync(
      out,
      js
        .replace("'cloudflare:workers'", `'${pathToFileURL(resolve(OUT, 'workers.mjs')).href}'`)
        // Node wants data files marked as JSON, and they are not copied to .test-build/.
        .replace(
          /from '([^']+\.json)'/g,
          (_, spec) => `from '${pathToFileURL(resolve(dirname(file), spec)).href}' with { type: 'json' }`,
        )
        .replace(/(from\s+|import\s*\(\s*)'(\.{1,2}\/[^']+)'/g, (m, lead, spec) => {
          const t = target(join(dirname(file), spec));
          return t ? `${lead}'${spec}${t.slice(join(dirname(file), spec).length)}'` : m;
        }),
    );
  }
}

let built = false;
async function load(path) {
  if (!built) {
    SOURCES.forEach(compile);
    writeFileSync(join(OUT, 'workers.mjs'), WORKERS);
    built = true;
  }
  const t = target(path);
  if (!t) throw new Error(`${path} not found`);
  return import(pathToFileURL(resolve(OUT, t)).href);
}

/** The stand-in for 'cloudflare:workers'. */
export const workers = async () => {
  await load(join('lib', 'market'));
  return import(pathToFileURL(resolve(OUT, 'workers.mjs')).href);
};
export const lib = (path) => load(join('lib', path));
export const db = (path) => load(join('db', path));
export const museum = (path) => load(join('components/museum', path));
