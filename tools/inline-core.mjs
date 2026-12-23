// Copies core/replay-core.js into index.html. With --check it only reports whether they match.
import fs from 'node:fs';
const root=new URL('../',import.meta.url),page=new URL('index.html',root);
const html=fs.readFileSync(page,'utf8'),core=fs.readFileSync(new URL('core/replay-core.js',root),'utf8');
if(core.includes('</script'))throw new Error('replay-core.js must not contain a closing script tag');
const m=/(<script id="core">\n)[\s\S]*?(<\/script>)/.exec(html);
if(!m)throw new Error('index.html has no <script id="core">');
const next=html.slice(0,m.index)+m[1]+core+m[2]+html.slice(m.index+m[0].length);
if(process.argv.includes('--check')){if(next!==html){console.error('index.html is out of date, run: node tools/inline-core.mjs');process.exit(1)}}
else fs.writeFileSync(page,next);
