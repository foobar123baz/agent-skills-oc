#!/usr/bin/env node
/**
 * Copies each shared checklist in `.opencode/references/` into every skill
 * (active under `skills/` and disabled under `skills/.disabled/`) that links
 * it as `references/shared/<file>.md` (from SKILL.md) or
 * `../references/shared/<file>.md` (from the skill's own references/).
 *
 * Adapted for the OpenCode V2 kit layout; self-contained (no dependency on
 * upstream repo scripts/lib or evals).
 *
 * `skills/<name>/references/shared/` (and the same under `.disabled/`)
 * belongs to this script: a run rewrites it, and `--check` exits 1 if it
 * differs from what a run would write.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const DISABLED_SKILLS_DIR = path.join(SKILLS_DIR, '.disabled');
const SHARED_DIR = path.join(ROOT, 'references');

const SKILL_LINK_RE = /(?<![A-Za-z0-9._/-])references\/shared\/([A-Za-z0-9._-]+\.md)/g;
const REFERENCE_FILE_LINK_RE = /(?<![A-Za-z0-9._/-])\.\.\/references\/shared\/([A-Za-z0-9._-]+\.md)/g;

function stripFencedCodeBlocks(content) {
  const lines = content.split(/\r?\n/);
  const out = [];
  let fence = null;
  for (const line of lines) {
    if (!fence) {
      const m = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (m) {
        fence = { char: m[1][0], len: m[1].length };
        continue;
      }
      out.push(line);
    } else {
      const close = line.match(new RegExp(`^\\s{0,3}${fence.char}{${fence.len},}\\s*$`));
      if (close) fence = null;
    }
  }
  return out.join('\n');
}

function linkedNames(file, re) {
  const content = stripFencedCodeBlocks(fs.readFileSync(file, 'utf8'));
  return [...content.matchAll(re)].map((match) => match[1]);
}

function markdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => path.join(dir, entry.name));
}

function skillDirsIn(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'SKILL.md')))
    .map((entry) => path.join(dir, entry.name))
    .sort();
}

function skillDirs() {
  return [...skillDirsIn(SKILLS_DIR), ...skillDirsIn(DISABLED_SKILLS_DIR)];
}

function sharedDir(skillDir) {
  return path.join(skillDir, 'references', 'shared');
}

// Every copy the skills need, keyed by its path: { file -> content }.
function expectedCopies() {
  const copies = new Map();
  const errors = [];
  for (const skillDir of skillDirs()) {
    const names = linkedNames(path.join(skillDir, 'SKILL.md'), SKILL_LINK_RE);
    for (const file of markdownFiles(path.join(skillDir, 'references'))) {
      names.push(...linkedNames(file, REFERENCE_FILE_LINK_RE));
    }

    for (const shared of new Set(names)) {
      const source = path.join(SHARED_DIR, shared);
      if (!fs.existsSync(source)) {
        errors.push(`missing source  references/${shared} (linked from ${path.relative(ROOT, skillDir)})`);
        continue;
      }
      copies.set(path.join(sharedDir(skillDir), shared), fs.readFileSync(source));
    }
  }
  return { copies, errors };
}

function toPosix(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

function check(copies, errors) {
  const problems = [...errors];
  for (const [file, content] of copies) {
    if (!fs.existsSync(file)) problems.push(`missing  ${toPosix(file)}`);
    else if (!fs.readFileSync(file).equals(content)) problems.push(`stale    ${toPosix(file)}`);
  }
  for (const skillDir of skillDirs()) {
    const dir = sharedDir(skillDir);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      const file = path.join(dir, name);
      if (!copies.has(file)) problems.push(`unused   ${toPosix(file)}`);
    }
  }

  for (const problem of problems) console.log(`  ✗  ${problem}`);
  if (problems.length > 0) {
    console.log(`\n${problems.length} shared-reference problems. Run: node .opencode/scripts/sync-shared-references.js`);
    process.exit(1);
  }
  console.log(`${copies.size} shared-reference copies match.`);
}

function sync(copies, errors) {
  if (errors.length > 0) {
    for (const problem of errors) console.log(`  ✗  ${problem}`);
    process.exit(1);
  }
  for (const skillDir of skillDirs()) {
    fs.rmSync(sharedDir(skillDir), { recursive: true, force: true });
    const references = path.dirname(sharedDir(skillDir));
    if (fs.existsSync(references) && fs.readdirSync(references).length === 0) fs.rmdirSync(references);
  }
  for (const [file, content] of copies) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  console.log(`${copies.size} shared-reference copies written.`);
}

const { copies, errors } = expectedCopies();
if (process.argv.includes('--check')) check(copies, errors);
else sync(copies, errors);
