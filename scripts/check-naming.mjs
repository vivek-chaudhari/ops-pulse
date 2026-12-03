import fs from 'fs';
import path from 'path';

const KEBAB_FILE_RE = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*\.(ts|tsx)$/;
const ALLOWED_EXCEPTIONS = new Set(['App.tsx', 'main.tsx']);
const TARGET_DIRS = ['api/src', 'api/tests', 'ui/src'];

const violations = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!KEBAB_FILE_RE.test(`${entry.name}.ts`)) {
        violations.push(`Directory "${fullPath}" must be kebab-case.`);
      }
      walk(fullPath);
      continue;
    }

    if (!/\.(ts|tsx)$/.test(entry.name)) {
      continue;
    }
    if (ALLOWED_EXCEPTIONS.has(entry.name)) {
      continue;
    }
    if (!KEBAB_FILE_RE.test(entry.name)) {
      violations.push(`File "${fullPath}" must use kebab-case naming.`);
    }
  }
}

for (const dir of TARGET_DIRS) {
  if (fs.existsSync(dir)) {
    walk(dir);
  }
}

if (violations.length > 0) {
  console.error('Naming convention check failed:');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.info('Naming convention check passed (all source files follow kebab-case).');
