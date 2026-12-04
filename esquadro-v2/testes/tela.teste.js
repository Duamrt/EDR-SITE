/* Teste de tela (T1–T4 + trena nivelada), celular 390 px, sem internet, no arquivo único.
   Rodar: node esquadro-v2/montar.js && node esquadro-v2/testes/tela.teste.js */
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const ARQ = 'file://' + path.resolve(__dirname, '..', 'EDR-Esquadro-v2-piloto.html');
let falhas = 0, total = 0;
const ok = (c, n, x = '') => { total++; if (c) console.log('  ✓ ' + n); else { falhas++; console.log('  ✗ ' + n + (x ? '  → ' + x : '')); } };

async function preencher(pg, campos) { for (const [id, v] of Object.entries(campos)) await pg.fill('#' + id, v); }

async function rodar(pg, { tolerancia, espelhar = false, fotos }) {
  await pg.click('#treino');
  // gabarito de treino: rua e lateral marcadas; referência e afastamentos digitados (valores do teste)
  await preencher(pg, { afRua: '3,00', afLat: '1,50', refDescricao: 'piquete de teste', refEsp2: '2,374', refEsp1: '15,500', tolerancia });
  await pg.click('#comecar');
  const titulos = [], semNivel = [];
  let naoEmende = '';
  const leit = { rua0: 3.0, rua1: 3.0, lat0: 1.5, a: 11.12, b: 7.16, c: 13.2257, ref2: 2.374, ref1: espelhar ? 13.174 : 15.5 };
  for (let i = 0; i < 12; i++) {
    const h1 = await pg.textContent('h1');
    titulos.push(h1);
    if (fotos && i < 5) await pg.screenshot({ path: `${fotos}/passo-${i + 1}.png`, fullPage: true });
    if (/Resultado|Duas conferências/.test(h1)) break;
    if (!(await pg.$('[data-nivel]'))) semNivel.push(h1);
    if (/intermediários/.test(h1)) naoEmende = (await pg.textContent('#nao-emende')) || '';
    if (await pg.$('#l0')) {
      const ordem = ['rua0', 'rua1', 'lat0', 'a', 'b', 'c', 'ref2', 'ref1'];
      const n = Number((await pg.textContent('.passo')).match(/Medida (\d+)/)[1]);
      const v = String(leit[ordem[n - 1]].toFixed(3)).replace('.', ',');
      await pg.fill('#l0', v); await pg.fill('#l1', v);
    }
    await pg.click('#seguir');
  }
  return { titulos, semNivel, naoEmende };
}

(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.setOffline(true);
  const pg = await ctx.newPage();
  const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
  await pg.goto(ARQ);

  console.log('\nT1 — fluxo completo, uma ordem por tela');
  const fotos = process.env.FOTOS;
  const r = await rodar(pg, { tolerancia: '1', fotos });
  ok(r.titulos.length === 12, '12 telas na sequência (cadastro já feito)', r.titulos.join(' | '));
  ok(/afastamento da rua perto do 2-F/.test(r.titulos[0]) && /Ponto 9-F/.test(r.titulos[3]) && /2-B/.test(r.titulos[4]) && /Eixos intermediários/.test(r.titulos[10]), 'ordem: linha F, 2-F, 9-F, 2-B, conferências, intermediários, resultado');
  ok(r.semNivel.length === 0, 'toda ordem de medida/marcação lembra a trena nivelada', r.semNivel.join(' | '));
  ok(/Meça sempre a partir do 2-F\. Não emende\./.test(r.naoEmende), 'intermediários: aviso em destaque "Meça sempre a partir do 2-F. Não emende."', r.naoEmende);
  ok(erros.length === 0, 'sem erro de script', erros.join(' | '));

  console.log('\nT3 — dois blocos separados');
  ok((await pg.$$('[data-bloco]')).length === 2, 'dois blocos de conferência');
  ok((await pg.textContent('#final')).includes('Pode seguir'), 'casa certa com tolerância: pode seguir');

  console.log('\nCronometragem');
  const tempo = await pg.textContent('#tempo');
  ok(/Início\s*\d{2}:\d{2}:\d{2}/.test(tempo) && /Fim\s*\d{2}:\d{2}:\d{2}/.test(tempo) && /Duração\s*\d+ min/.test(tempo), 'resultado mostra hora de início, fim e duração', tempo.replace(/\s+/g, ' ').slice(0, 120));
  const resTempo = await pg.inputValue('#txt');
  ok(/TEMPO: início \d{2}:\d{2}:\d{2} \| fim \d{2}:\d{2}:\d{2} \| duração/.test(resTempo) && (resTempo.match(/→/g) || []).length >= 11, 'resumo traz o tempo total e o de cada passo');
  const fimAntes = (await pg.textContent('#tempo')).match(/Fim\s*(\S+)/)[1];
  await pg.waitForTimeout(1100); await pg.reload();
  ok((await pg.textContent('#tempo')).match(/Fim\s*(\S+)/)[1] === fimAntes, 'reabrir o resultado não muda a hora de fim');
  if (fotos) await pg.screenshot({ path: `${fotos}/resultado-ok.png`, fullPage: true });

  console.log('\nT2 — rede desligada: reabre e calcula');
  await pg.reload();
  ok((await pg.textContent('h1')).length > 0 && erros.length === 0, 'reabre sem internet e continua de onde parou');

  console.log('\nA6 na tela — casa espelhada');
  await pg.evaluate(() => localStorage.clear()); await pg.reload();
  await rodar(pg, { tolerancia: '1', espelhar: true });
  const txtEsp = await pg.textContent('main');
  ok(/Fechou o esquadro\?OK/.test(txtEsp.replace(/\s+/g, '')) || /Fechou o esquadro\?\s*OK/.test(txtEsp), 'esquadro OK');
  ok(/A casa está no lugar\?\s*FORA/.test(txtEsp) && (await pg.textContent('#final')).includes('Não siga'), 'posição FORA e não diz "pode seguir"');
  if (fotos) await pg.screenshot({ path: `${fotos}/resultado-espelhada.png`, fullPage: true });

  console.log('\nT4 — resumo para o WhatsApp');
  await pg.evaluate(() => localStorage.clear()); await pg.reload();
  await pg.click('#treino'); await pg.click('#comecar');
  for (let i = 0; i < 11; i++) { if (await pg.$('#l0')) { await pg.fill('#l0', '5'); await pg.fill('#l1', '5'); } await pg.click('#seguir'); if (await pg.$('.aviso.parar')) break; }
  // as medidas 5/5/5 formam triângulo; segue até o resultado
  while (!(await pg.$('#txt'))) { if (await pg.$('#l0')) { await pg.fill('#l0', '5'); await pg.fill('#l1', '5'); } await pg.click('#seguir'); }
  const resumo = await pg.inputValue('#txt');
  ok(/FECHOU O ESQUADRO\?/.test(resumo) && /A CASA ESTÁ NO LUGAR\?/.test(resumo) && resumo.indexOf('FECHOU') < resumo.indexOf('A CASA'), 'esquadro e posição separados');
  ok(/não informado/.test(resumo) && /não definida \(decisão da Elyda\)/.test(resumo), 'campos vazios aparecem como "não informado"');
  ok(!/PODE SEGUIR/.test(resumo) && (await pg.$$('.pilula.s-OK')).length === 0, 'sem tolerância: nada OK');
  if (fotos) await pg.screenshot({ path: `${fotos}/resultado-vazio.png`, fullPage: true });

  console.log('\nA11 na tela — trenas que não fecham');
  await pg.evaluate(() => localStorage.clear()); await pg.reload();
  await pg.click('#treino'); await pg.click('#comecar');
  const vals = { 'Medida 6': '11,12', 'Medida 7': '7,16', 'Medida 8': '3,00' };
  for (let i = 0; i < 9; i++) {
    if (await pg.$('#l0')) { const p = await pg.textContent('.passo'); const v = Object.entries(vals).find(([k]) => p.startsWith(k + ' '))?.[1] || '3'; await pg.fill('#l0', v); await pg.fill('#l1', v); }
    await pg.click('#seguir');
    if (await pg.$('.aviso.parar')) break;
  }
  const parar = (await pg.$('.aviso.parar')) ? await pg.textContent('.aviso.parar') : '';
  ok(/PARE/.test(parar) && /2-F → 2-B/.test(parar) && /9-F → 2-B/.test(parar), 'para e aponta o par', parar);
  if (fotos) await pg.screenshot({ path: `${fotos}/parar-triangulo.png`, fullPage: true });

  console.log('\nReleitura na tela');
  await pg.evaluate(() => localStorage.clear()); await pg.reload();
  await pg.click('#treino'); await pg.click('#comecar');
  await pg.fill('#l0', '3,000'); await pg.fill('#l1', '3,012'); await pg.click('#seguir');
  ok(await pg.isVisible('#l2'), 'diferença de 12 mm pede a 3ª leitura');
  await pg.fill('#l2', '3,050'); await pg.click('#seguir');
  ok(/PARE/.test(await pg.textContent('#msg')), '3ª leitura que não bate: para');

  await nav.close();
  console.log(`\n${total - falhas}/${total} testes de tela passaram`);
  process.exit(falhas ? 1 : 0);
})();
