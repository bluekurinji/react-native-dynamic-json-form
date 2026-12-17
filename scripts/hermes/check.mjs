// Bundles the Ajv check and compiles it with React Native's Hermes compiler (hermesc), the
// same compiler release builds use. Also compiles every function Ajv generates at runtime.
// If a Hermes runtime is given in HERMES (path to the `hermes` CLI), also runs the bundle on it.
// Usage: node scripts/hermes/check.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const platformDir = { linux: 'linux64-bin', darwin: 'osx-bin', win32: 'win64-bin' }[
  process.platform
];
const hermesc = join(
  dirname(
    require.resolve('hermes-compiler/package.json', {
      paths: [dirname(require.resolve('react-native/package.json'))],
    }),
  ),
  'hermesc',
  platformDir,
  process.platform === 'win32' ? 'hermesc.exe' : 'hermesc',
);
const out = mkdtempSync(join(tmpdir(), 'hermes-check-'));
const bundle = join(out, 'bundle.js');

await build({
  entryPoints: [join(root, 'scripts/hermes/run.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2019',
  platform: 'neutral',
  mainFields: ['main', 'module'],
  outfile: bundle,
  logLevel: 'warning',
});

const compile = (file) =>
  execFileSync(hermesc, ['-emit-binary', '-out', `${file}.hbc`, file], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
compile(bundle);
console.log('hermesc: library + Ajv bundle compiles');

// Capture each body Ajv passes to `new Function` while running the check on Node.
const generated = join(out, 'generated');
mkdirSync(generated);
const NativeFunction = Function;
let count = 0;
globalThis.Function = new Proxy(NativeFunction, {
  construct(target, args) {
    const body = args.at(-1);
    const file = join(generated, `fn-${++count}.js`);
    writeFileSync(file, `(function anonymous(${args.slice(0, -1).join(',')}\n) {\n${body}\n});\n`);
    return Reflect.construct(target, args);
  },
});
const printed = [];
const log = console.log;
console.log = (line) => printed.push(String(line));
try {
  require(bundle);
} finally {
  console.log = log;
  globalThis.Function = NativeFunction;
}
if (!printed.includes('RESULT ok')) {
  console.error(printed.join('\n'));
  throw new Error('The check fails on Node');
}
console.log('node: check passes');
for (let i = 1; i <= count; i += 1) compile(join(generated, `fn-${i}.js`));
console.log(`hermesc: all ${count} functions Ajv generated compile`);

if (process.env.HERMES) {
  const output = execFileSync(process.env.HERMES, [`${bundle}.hbc`]).toString();
  console.log(output.trim());
  if (!output.includes('RESULT ok')) process.exit(1);
} else {
  console.log('Hermes runtime not run: set HERMES to the path of the hermes CLI to run it.');
}
