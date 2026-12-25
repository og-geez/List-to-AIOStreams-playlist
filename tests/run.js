// Runs every *.test.js, or only those whose name starts with an argument.
const {spawnSync} = require('child_process');
const fs = require('fs');

const only = process.argv.slice(2);
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js'))
  .filter(f => !only.length || only.some(o => f.startsWith(o))).sort();
if (!files.length) { console.error('No tests match.'); process.exit(1); }

const failed = files.filter(file => {
  console.log(`\n== ${file}`);
  return spawnSync(process.execPath, [file], {cwd: __dirname, stdio: 'inherit', timeout: 300000}).status !== 0;
});
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\nAll ${files.length} test files passed.`);
process.exit(failed.length ? 1 : 0);
