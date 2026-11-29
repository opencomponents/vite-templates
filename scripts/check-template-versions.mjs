#!/usr/bin/env node
// Guards the invariant that created components track the workspace versions
// of their compiler, oc-server and vite. build.js is the sync mechanism; this
// script only reports drift so CI fails before publishing stale ranges.
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..');
const templatesDir = path.join(root, 'packages/create-oc/templates');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf-8'));

const hint = 'run `node packages/create-oc/build.js` and commit the result';

const templates = fs
  .readdirSync(templatesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const ocServerVersion = readJson(
  path.join(root, 'packages/oc-server/package.json')
).version;
const viteVersion = readJson(
  path.join(root, 'packages/oc-vite/package.json')
).viteVersion;

const failures = [];
const fail = (message) => failures.push(message);

const parseVersion = (version) => {
  const parts = version.replace(/^v/, '').split('-')[0].split('.').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return null;
  }
  return parts;
};

const compare = (a, b) => {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) {
      return a[i] < b[i] ? -1 : 1;
    }
  }
  return 0;
};

const satisfies = (version, range) => {
  const parsedVersion = parseVersion(version);
  if (!parsedVersion) {
    throw new Error(`cannot parse version "${version}"`);
  }
  const match = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(range.trim());
  if (!match) {
    // Never pass a range shape we do not understand: that would hide drift.
    throw new Error(`cannot parse range "${range}" (expected ^x.y.z)`);
  }
  const base = [Number(match[1]), Number(match[2]), Number(match[3])];
  const upper =
    base[0] > 0
      ? [base[0] + 1, 0, 0]
      : base[1] > 0
        ? [0, base[1] + 1, 0]
        : [0, 0, base[2] + 1];
  return compare(parsedVersion, base) >= 0 && compare(parsedVersion, upper) < 0;
};

const checkDependency = (pkgFile, devDependencies, name, version) => {
  const range = devDependencies[name];
  if (range === undefined) {
    fail(`${pkgFile}: missing devDependency "${name}" (workspace is ${version}) — ${hint}`);
    return;
  }
  try {
    if (!satisfies(version, range)) {
      fail(
        `${pkgFile}: "${name}" is "${range}" but the workspace is ${version} — ${hint}`
      );
    }
  } catch (error) {
    fail(`${pkgFile}: "${name}" — ${error.message} — ${hint}`);
  }
};

const templatePackage = (template) =>
  path.join(templatesDir, template, 'package.json');

for (const template of templates) {
  const base = template.replace(/\..+$/, '');
  const compilerPkg = readJson(
    path.join(root, `packages/oc-template-${base}-compiler/package.json`)
  );
  const pkgFile = path.relative(root, templatePackage(template));
  const devDependencies = readJson(templatePackage(template)).devDependencies;

  checkDependency(
    pkgFile,
    devDependencies,
    `oc-template-${base}-compiler`,
    compilerPkg.version
  );
  checkDependency(pkgFile, devDependencies, 'oc-server', ocServerVersion);
  checkDependency(pkgFile, devDependencies, 'vite', viteVersion);
}

// Compiler scaffolds are published copies of a template. build.js walks the
// templates in sorted order and rewrites the shared ESM scaffold each time,
// so it ends up holding the last ESM variant.
const bases = [...new Set(templates.map((template) => template.replace(/\..+$/, '')))];
for (const base of bases) {
  const sourceTemplate =
    base === 'esm'
      ? [...templates].reverse().find((template) => template.startsWith('esm.'))
      : base;
  const templatePkg = readJson(templatePackage(sourceTemplate));
  const scaffoldFile = path.join(
    root,
    `packages/oc-template-${base}-compiler/scaffold/src/package.json`
  );
  if (!fs.existsSync(scaffoldFile)) {
    fail(
      `${path.relative(root, scaffoldFile)}: missing scaffold copy of templates/${sourceTemplate} — ${hint}`
    );
    continue;
  }
  const scaffoldPkg = readJson(scaffoldFile);
  if (JSON.stringify(scaffoldPkg) !== JSON.stringify(templatePkg)) {
    fail(
      `${path.relative(root, scaffoldFile)}: does not match templates/${sourceTemplate}/package.json — ${hint}`
    );
  }
}

if (failures.length) {
  console.error('Template version drift detected:');
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exit(1);
}

console.log(
  `Template versions match the workspace (${templates.length} templates checked).`
);
