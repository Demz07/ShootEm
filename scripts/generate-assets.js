import { createCanvas } from '@napi-rs/canvas';
import { mkdir,writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { AssetLibrary,SpriteExporter } from '../js/pixel/library.js';
const lib=new AssetLibrary(Number(process.argv[2]||42),()=>createCanvas(1,1));
const files=await new SpriteExporter(lib).files();
for(const [name,bytes] of files){const path=`assets/${name}`;await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes);}
console.log(`Generated ${files.length} files, ${lib.items.length} asset sets, seed ${lib.seed}.`);
