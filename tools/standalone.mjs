import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const assets = {};
for (const name of readdirSync('public/assets')) {
  const input = readFileSync('public/assets/' + name);
  assets[name] = (name.endsWith('.jpg') ? input : gzipSync(input, { level: 9 })).toString('base64');
}
for (const name of readdirSync('public/region')) {
  assets['region/' + name] = readFileSync('public/region/' + name).toString('base64');
}
const app = await build({
  entryPoints: ['src/main.js'],
  write: false,
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
});
const icon = 'data:image/svg+xml;base64,' + readFileSync('public/swiss.svg').toString('base64');
const code = app.outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = read('index.html')
  .replaceAll('./public/swiss.svg', icon)
  .replace(/<link[^>]+href="\.\/src\/style.css"[^>]*>/, () => '<style>' + read('src/style.css') + '</style>')
  .replace(
    /<script[^>]+src="\.\/src\/main.js"[^>]*><\/script>/,
    () => '<script type="module">const bundledAssets=' + JSON.stringify(assets) + ';' + code + '</script>',
  );
if (page.includes('/src/main.js') || page.includes('/src/style.css')) throw Error('Fehlender Inline-Code');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/Aarau.html', page);
console.log('dist/Aarau.html', Math.round((page.length / 1024 / 1024) * 10) / 10, 'MB');
