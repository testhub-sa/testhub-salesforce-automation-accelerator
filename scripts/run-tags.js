#!/usr/bin/env node
/**
 * Robot-Framework-style tag selection for this Playwright suite.
 *
 * Playwright's native filtering is a single `--grep`/`--grep-invert` regex.
 * This wrapper gives testers Robot's familiar --include/--exclude vocabulary
 * (comma-separated tag lists, OR'd together) and translates it into the
 * right --grep/--grep-invert regex underneath — reusing the tags already
 * declared via `{ tag: [...] }` on tests (see src/tags/tags.ts).
 *
 * Usage:
 *   node scripts/run-tags.js --env dev --include smoke
 *   node scripts/run-tags.js --env qa  --include regression,login --exclude flaky
 *   node scripts/run-tags.js --env uat --include smoke -- --headed --project=sf-chromium
 *
 * Anything after a literal `--` (or any unrecognized flag) is forwarded
 * as-is to `playwright test`.
 */
const { spawnSync } = require('child_process');

function parseArgs(argv) {
  const result = { env: 'dev', include: [], exclude: [], passthrough: [] };
  let i = 0;

  while (i < argv.length) {
    const arg = argv[i];

    if (arg === '--env') {
      result.env = argv[++i];
    } else if (arg === '--include') {
      result.include.push(...splitTags(argv[++i]));
    } else if (arg === '--exclude') {
      result.exclude.push(...splitTags(argv[++i]));
    } else if (arg === '--') {
      result.passthrough.push(...argv.slice(i + 1));
      break;
    } else {
      result.passthrough.push(arg);
    }
    i++;
  }

  return result;
}

function splitTags(value) {
  return (value ?? '')
    .split(',')
    .map(tag => tag.trim())
    .filter(Boolean)
    .map(tag => (tag.startsWith('@') ? tag : `@${tag}`));
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Builds an OR-regex from a tag list, e.g. ['@smoke', '@login'] -> "@smoke|@login" */
function toGrepPattern(tags) {
  return tags.map(escapeRegExp).join('|');
}

/**
 * With shell:true, Node does NOT escape arguments for you — the caller must.
 * Quoting matters here specifically because --grep/--grep-invert patterns
 * contain "|" (e.g. "@data|@smoke"), which cmd.exe/sh would otherwise treat
 * as a real pipe between commands rather than part of a regex.
 */
function quoteForShell(value) {
  if (/[\s"|&<>^]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

const { env, include, exclude, passthrough } = parseArgs(process.argv.slice(2));

const commandParts = ['npx', 'playwright', 'test'];
if (include.length) commandParts.push('--grep', quoteForShell(toGrepPattern(include)));
if (exclude.length) commandParts.push('--grep-invert', quoteForShell(toGrepPattern(exclude)));
commandParts.push(...passthrough.map(quoteForShell));

console.log(
  `[run-tags] ENV=${env} include=[${include.join(', ') || '(none)'}] exclude=[${exclude.join(', ') || '(none)'}]`
);

const result = spawnSync(commandParts.join(' '), {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, ENV: env },
});

if (result.error) {
  console.error(`[run-tags] Failed to launch playwright: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
