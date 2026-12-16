// Collect the license files of local Linux dependencies, deduplicating shared texts.
import { execFileSync } from 'node:child_process'
import { dirname,join } from 'node:path'
import { readFileSync,readdirSync,writeFileSync } from 'node:fs'
const texts = new Map()
const read = path=>readFileSync(path,'utf8').trim()
function collect(name,dir,license) {
  const files=readdirSync(dir,{withFileTypes:true})
    .filter(f=>f.isFile() && /^(licen[sc]e|copying|notice|ofl)(\W|$)/i.test(f.name))
    .sort((a,b)=>a.name.localeCompare(b.name))
  for (const text of files.length ? files.map(f=>read(join(dir,f.name))) : [`SPDX: ${license}`]){
    if(!texts.has(text))texts.set(text,[])
    texts.get(text).push(name)
  }
}
for (const pkg of ['react','react-dom','scheduler','zustand','zod','@fontsource-variable/inter','lucide-react','@tauri-apps/api']){
  const dir=join('node_modules',pkg)
  const {version,license}=JSON.parse(read(join(dir,'package.json')))
  collect(`${pkg} ${version}`,dir,license)
}
const data=JSON.parse(execFileSync('cargo',['metadata','--manifest-path','src-tauri/Cargo.toml','--locked','--format-version=1','--filter-platform','x86_64-unknown-linux-gnu'],{maxBuffer:32*1024*1024}))
for(const pkg of data.packages){
  if(pkg.source)collect(`${pkg.name} ${pkg.version}`,dirname(pkg.manifest_path),pkg.license)
}
const notices=[read('LICENSE'),'Third-party notices · Linux x86_64\nIncludes build dependencies. Each dependency retains its own license.']
for(const [text,names] of texts)notices.push(`${names.join(', ')}\n\n${text}`)
writeFileSync('packaging/NOTICE.txt',notices.join('\n\n----------------\n\n')+'\n')
