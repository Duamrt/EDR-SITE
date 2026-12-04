/* Junta index.html + motor.js num arquivo único para mandar ao celular (funciona sem internet).
   Rodar: node esquadro-v2/montar.js  →  esquadro-v2/EDR-Esquadro-v2-piloto.html */
'use strict';
const fs = require('fs'), path = require('path');
const dir = __dirname;
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const motor = fs.readFileSync(path.join(dir, 'motor.js'), 'utf8');
const tag = '<script src="motor.js"></script>';
if (!html.includes(tag)) throw new Error('index.html sem a linha do motor');
const saida = html.replace(tag, () => `<script>\n${motor}\n</script>`);
fs.writeFileSync(path.join(dir, 'EDR-Esquadro-v2-piloto.html'), saida);
console.log('ok:', path.join(dir, 'EDR-Esquadro-v2-piloto.html'), (saida.length / 1024).toFixed(0) + ' KB');
