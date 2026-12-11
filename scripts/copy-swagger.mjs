// Copia Swagger UI desde node_modules a public/swagger-ui para servirlo desde nuestro dominio
// (sin depender de un CDN externo). Se ejecuta antes de dev y build.
import fs from 'node:fs';
import path from 'node:path';

const src = path.join(process.cwd(), 'node_modules', 'swagger-ui-dist');
const dest = path.join(process.cwd(), 'public', 'swagger-ui');
fs.mkdirSync(dest, { recursive: true });
for (const f of ['swagger-ui-bundle.js', 'swagger-ui.css']) fs.copyFileSync(path.join(src, f), path.join(dest, f));
console.log('✔ Swagger UI copiado a public/swagger-ui');
