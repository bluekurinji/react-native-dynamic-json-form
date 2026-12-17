/** Entry for the Hermes CLI: prints each case and a final `RESULT ok` or `RESULT fail`. */
import { runAjvCheck } from './runAjvCheck';

declare const print: ((line: string) => void) | undefined;
const out = (line: string): void => {
  if (typeof print === 'function') print(line);
  else console.log(line);
};

const result = runAjvCheck();
out(`engine ${result.engine}`);
result.lines.forEach(out);
out(`RESULT ${result.ok ? 'ok' : 'fail'}`);
