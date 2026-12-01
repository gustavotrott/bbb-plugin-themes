// Builds each theme as one static stylesheet for BigBlueButton's custom style
// URL (public.app.customStyleUrl in settings.yml, or userdata-bbb_custom_style_url
// on /join). Each theme's index.tsx lists its stylesheets in order; they are
// joined into one file, local images become data URIs and @import rules move
// to the top.
//
//   node scripts/css.js [cozy,kids]
//     dist/<theme>/theme.css        from themes/<theme>/, for BigBlueButton 4.0.5 or later
//     dist/<theme>/4.0.0/theme.css  from 4.0.0/themes/<theme>/, for 4.0.0 to 4.0.4
//
// dist/<theme>/4.0.1/ and 4.0.3/ are copies of dist/<theme>/4.0.0/, so the URLs
// older versions of the README gave keep working.
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
const all = fs.readdirSync(path.join(repo, 'themes'))
  .filter((t) => fs.existsSync(path.join(repo, 'themes', t, 'manifest.json')));
const themes = args[0] ? args[0].split(',') : all;

const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

function inline(file) {
  const dir = path.dirname(file);
  return fs.readFileSync(file, 'utf8').replace(/url\((['"]?)(\.{1,2}\/[^'")]+)\1\)/g, (m, q, ref) => {
    const asset = path.resolve(dir, ref);
    const type = MIME[path.extname(asset)];
    if (!type) throw new Error(`${file}: no MIME type for ${ref}`);
    return `url("data:${type};base64,${fs.readFileSync(asset).toString('base64')}")`;
  });
}

function build(theme, root) {
  const dir = path.join(root, 'themes', theme);
  const sheets = [...fs.readFileSync(path.join(dir, 'index.tsx'), 'utf8').matchAll(/^import '([^']+\.css)';/gm)]
    .map((m) => path.resolve(dir, m[1]));
  const imports = [];
  const body = sheets.map((file) => inline(file).replace(/^@import\b.*;[ \t]*\n?/gm, (rule) => {
    imports.push(rule.trim());
    return '';
  }).trim()).join('\n\n');
  return (label) => [`/* ${pkg.name} ${pkg.version}: ${theme} theme for BigBlueButton ${label}. ${pkg.license} license. */`, ...imports, '', body, ''].join('\n');
}

function write(file, css) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, css);
  console.log(path.relative(repo, file), `${Math.round(css.length / 1024)} KB`);
}

themes.forEach((theme) => {
  const out = path.join(repo, 'dist', theme);
  write(path.join(out, 'theme.css'), build(theme, repo)('4.0.5 or later'));
  write(path.join(out, '4.0.0', 'theme.css'), build(theme, path.join(repo, '4.0.0'))('4.0.0 to 4.0.4'));
  for (const alias of ['4.0.1', '4.0.3']) {
    fs.cpSync(path.join(out, '4.0.0'), path.join(out, alias), { recursive: true });
  }
  console.log(`dist/${theme}/4.0.1/, 4.0.3/: copies of 4.0.0/`);
});
