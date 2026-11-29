import fs from 'fs';

// Stay runnable as `node packages/create-oc/build.js` from the repo root.
process.chdir(import.meta.dirname);

const templates = fs
  .readdirSync('./templates', { withFileTypes: true })
  .filter((x) => x.isDirectory)
  .map((x) => x.name)
  .sort();
const agentsMd = fs.readFileSync('./agents.md', 'utf8');

for (const template of templates) {
  // Ship the same project guide to every generated component.
  fs.writeFileSync(`./templates/${template}/AGENTS.md`, agentsMd);
  const baseTemplate = template.replace(/\..+$/, '');

  const compilerPkg = JSON.parse(
    fs.readFileSync(
      `../oc-template-${baseTemplate}-compiler/package.json`,
      'utf8'
    )
  );
  const templatePkg = JSON.parse(
    fs.readFileSync(`./templates/${template}/package.json`, 'utf8')
  );
  const ocServerPkg = JSON.parse(
    fs.readFileSync(`../oc-server/package.json`, 'utf8')
  );
  const viteVersion = JSON.parse(
    fs.readFileSync(`../oc-vite/package.json`, 'utf8')
  ).viteVersion;

  // Update dependencies
  templatePkg.devDependencies[
    `oc-template-${baseTemplate}-compiler`
  ] = `^${compilerPkg.version}`;
  templatePkg.devDependencies['oc-server'] = `^${ocServerPkg.version}`;
  templatePkg.devDependencies['vite'] = `^${viteVersion}`;

  // Write and copy
  fs.writeFileSync(
    `./templates/${template}/package.json`,
    JSON.stringify(templatePkg, null, 2)
  );
  // ESM variants share one compiler scaffold. Replace it on every copy
  // so the result is one coherent variant, not a merge of several.
  const scaffoldPath = `../oc-template-${baseTemplate}-compiler/scaffold/src`;
  if (baseTemplate === 'esm') {
    fs.rmSync(scaffoldPath, { recursive: true, force: true });
  }
  fs.cpSync(`./templates/${template}`, scaffoldPath, { recursive: true });
}
