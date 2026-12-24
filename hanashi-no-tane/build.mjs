// src/ をまとめて index.html を 1 枚作る。--dev を付けると圧縮しない。
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const minify = !process.argv.includes('--dev');
const bundle = async (entry, opts = {}) =>
  (await build({ entryPoints: [dir + entry], bundle: true, minify, write: false, charset: 'utf8', legalComments: 'none', ...opts })).outputFiles[0].text;

const js = (await bundle('src/main.js', { format: 'iife', target: 'es2022' })).replace(/<\/script/gi, () => '<\\/script').replace(/<!--/g, () => '<\\!--');
const css = await bundle('src/style.css');
// 置き換えは関数で渡す。文字列で渡すと、コード中の $ が特別な記号として扱われる。
const html = readFileSync(dir + 'src/index.src.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync(dir + 'index.html', html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`);
