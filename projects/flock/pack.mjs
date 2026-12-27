/** Embed the original assets and scripts, keeping the app completely offline. */
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const source = f => readFileSync(new URL('./'+f,import.meta.url));
const utf = f => source(f).toString('utf8');
if (!process.argv[2]) throw new Error('请指定新 HTML 文件的输出路径');
const css=utf('game.css').replace(/url\("(assets\/[a-z]+\.png)"\)/g, (_,src) =>
  'url("data:image/png;base64,'+source(src).toString('base64')+'")');
const html=utf('index.html')
  .replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+css+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>\n'+utf(src)+'\n</script>');
if(/<script src=|<link rel="stylesheet"|url\("assets\//.test(html)) throw new Error('仍有外部资源');
const out=resolve(process.argv[2]);
writeFileSync(out,html,{flag:'wx'});
console.log('已打包',out);
