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
  await pg.click('#modo-marcar'); await pg.click('#treino');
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
  await pg.click('#modo-marcar'); await pg.click('#treino'); await pg.click('#comecar');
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
  await pg.click('#modo-marcar'); await pg.click('#treino'); await pg.click('#comecar');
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
  await pg.click('#modo-marcar'); await pg.click('#treino'); await pg.click('#comecar');
  await pg.fill('#l0', '3,000'); await pg.fill('#l1', '3,012'); await pg.click('#seguir');
  ok(await pg.isVisible('#l2'), 'diferença de 12 mm pede a 3ª leitura');
  await pg.fill('#l2', '3,050'); await pg.click('#seguir');
  ok(/PARE/.test(await pg.textContent('#msg')), '3ª leitura que não bate: para');

  /* ---------------- MODO CORRIGIR ---------------- */
  const M = require('../motor.js');
  const prA = M.montarProjeto({ nomesV: '1 2 3 4 5 6 7 8 9 10', cotasV: '1,50 0,52 3,34 1,55 1,27 0,96 2,06 1,42 6,05', nomesH: 'A B C D E F', cotasH: '7,74 3,12 1,22 1,40 1,42', eixoLateral: '2', eixoOposto: '9', eixoRua: 'F', eixoFundo: 'B' });
  const IC = M.cantosDaCasa(prA), dd = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const B1 = M.cruzarDentro(IC['2-F'], prA.b, IC['9-F'], prA.diagonal + 0.01);
  const torta = { ...IC, '2-B': B1 };
  const fmt3 = (v) => v.toFixed(3).replace('.', ',');
  async function seisTrenas(obra, regua, extra = {}) {
    const sem = [];
    for (const tr of M.trenasCorrigir(prA, regua)) {
      if (!(await pg.$('[data-nivel]'))) sem.push(await pg.textContent('h1'));
      const v = fmt3(dd(obra[tr.de], obra[tr.ate]) + (extra[tr.id] || 0));
      await pg.fill('#l0', v); await pg.fill('#l1', v); await pg.click('#seguir');
    }
    return sem;
  }
  async function limpar() { await pg.evaluate(() => localStorage.clear()); await pg.reload(); }

  console.log('\nK1 — corrigir: 2-B cruzado com a diagonal 1 cm maior');
  await limpar();
  await pg.click('#modo-corrigir'); await pg.click('#treino');
  await preencher(pg, { afRua: '3,00', afLat: '1,50', refDescricao: 'piquete de teste', refEsp2: '2,374', refEsp1: '15,500', tolerancia: '1', sFrente: '1', sFundo: '1', sLat: '1', sOutro: '1' });
  await pg.click('#comecar');
  ok(await pg.isVisible('#regua-frente') && await pg.isVisible('#regua-lateral'), 'primeiro pergunta qual lado está certo (frente recomendada, lateral opcional)');
  await pg.click('#regua-frente');
  ok(/Trena 1 de 6/.test(await pg.textContent('.passo')) && /Régua \(linha F\): 2-F → 9-F/.test(await pg.textContent('h1')), 'seis trenas, uma por tela, começando pela régua');
  const semNiv = await seisTrenas(torta, 'frente');
  ok(semNiv.length === 0, 'toda trena lembra de esticar nivelada', semNiv.join(' | '));
  const textos = [];
  const visao = await pg.textContent('main'); textos.push(visao);
  ok(/passo 1 de 4/.test(await pg.textContent('.passo')), 'correção guiada em 4 passos: visão geral, canto, linha, medir de novo');
  ok(/2-B: mover 1,2 cm rumo ao 9\./.test(await pg.textContent('[data-canto="2-B"]')) && /9-B: está dentro da tolerância\. Não mexa\./.test(await pg.textContent('#nao-mexer')) && /2-F, 9-F, 9-B/.test(await pg.textContent('#nao-mexer')),
    'visão geral: "Mexer: 2-B 1,2 cm rumo ao 9" e "Não mexer: 2-F, 9-F, 9-B"');
  ok(!!(await pg.$('svg.desenho path')), 'desenho mostra a seta no canto a mexer');
  if (fotos) await pg.screenshot({ path: `${fotos}/corrigir-1-visao.png`, fullPage: true });
  await pg.click('#proximo');
  const rem = await pg.textContent('#remarcar'); textos.push(await pg.textContent('main'));
  ok(/Remarcar o 2-B/.test(await pg.textContent('h1')) && /Trena 1: ponta no 2-F\. Estique até 7,160 m/.test(rem) && /Trena 2: ponta no 9-F\. Estique até 13,226 m/.test(rem) && !!(await pg.$('[data-nivel]')),
    'tela do canto: passos numerados com as duas trenas e o lembrete da trena nivelada', rem.replace(/\s+/g, ' '));
  ok(/o novo deve ficar 1,2 cm rumo ao 9 do antigo/.test(await pg.textContent('main')), 'confere o tamanho da mudança contra o ponto antigo');
  if (fotos) await pg.screenshot({ path: `${fotos}/corrigir-2-canto.png`, fullPage: true });
  await pg.click('#proximo');
  const reest = await pg.textContent('#reesticar'); textos.push(await pg.textContent('main'));
  ok(/Reesticar a linha 2/.test(await pg.textContent('h1')) && /sarrafo do fundo: mover 1,4 cm rumo ao 9/.test(reest) && /sarrafo da frente \(rua\): mover 0,2 cm rumo à lateral/.test(reest) && /passar em cima do 2-B novo/.test(reest),
    'tela da linha 2: prego do fundo 1,4 cm (o canto anda 1,2), prego da frente 0,2 cm ao contrário', reest.replace(/\s+/g, ' '));
  if (fotos) await pg.screenshot({ path: `${fotos}/corrigir-3-linha.png`, fullPage: true });
  await pg.click('#voltar');
  ok(/Remarcar o 2-B/.test(await pg.textContent('h1')), 'voltar volta um passo da correção');
  await pg.click('#proximo'); await pg.click('#proximo');
  ok(!!(await pg.$('#medir-de-novo')) && !(await pg.$('text=Linha 9')) && !(await pg.$('text=Linha B')), 'só a linha 2; depois, medir as seis de novo');
  ok(!textos.some((t) => /esquerd|direit/i.test(t)), 'nenhuma ordem usa "esquerda" ou "direita"');

  console.log('\nK2 — medir de novo, fechar e conferir a posição');
  await pg.click('#medir-de-novo');
  ok(/Trena 1 de 6 · rodada 2/.test(await pg.textContent('.passo')), 'volta para a 1ª trena, rodada 2');
  await seisTrenas(IC, 'frente');
  ok(await pg.isVisible('#fechou') && !(await pg.$('#medir-de-novo')), 'rodada 2: esquadro fechado, nada para mexer');
  await pg.click('#seguir');
  ok(/Posição 1 de 5/.test(await pg.textContent('.passo')), 'segue para a conferência de posição (5 medidas)');
  for (const v of ['3', '3', '1,5', '2,374', '15,5']) { await pg.fill('#l0', v); await pg.fill('#l1', v); await pg.click('#seguir'); }
  ok((await pg.$$('[data-bloco]')).length === 2 && (await pg.textContent('#final')).includes('Pode seguir'), 'resultado com os dois blocos: pode seguir');
  const res = await pg.inputValue('#txt');
  ok(/Modo: corrigir 4 cantos \(régua: frente\)/.test(res) && /Rodada 1:/.test(res) && /2-B: mover 1,2 cm rumo ao 9/.test(res) && /Rodada 2:/.test(res), 'resumo guarda o que foi mandado mexer em cada rodada');
  if (fotos) await pg.screenshot({ path: `${fotos}/corrigir-resultado.png`, fullPage: true });

  console.log('\nK3 — régua na lateral, escolhida na hora');
  await limpar();
  await pg.click('#modo-corrigir'); await pg.click('#treino'); await preencher(pg, { tolerancia: '1,5' }); await pg.click('#comecar');
  await pg.click('#regua-lateral');
  ok(/Régua \(linha 2\): 2-F → 2-B/.test(await pg.textContent('h1')), 'a régua passa a ser a linha 2');
  await seisTrenas({ ...IC, '9-F': { x: IC['9-F'].x + 0.03, y: 0 } }, 'lateral');
  const ol = await pg.textContent('main');
  ok(/9-F: mover 3,0 cm rumo à lateral/.test(ol) && /Não mexa/.test(ol), 'manda mexer o 9-F e não mexer o 9-B', ol.replace(/\s+/g, ' ').slice(0, 200));
  await pg.click('#proximo'); await pg.click('#proximo');
  ok(/não informado/.test(await pg.textContent('#reesticar')) && /passar em cima do 9-F novo/.test(await pg.textContent('#reesticar')), 'sem sarrafo informado, manda passar a linha no canto novo');

  console.log('\nK4 — leitura errada: manda reler, não manda mexer');
  await limpar();
  await pg.click('#modo-corrigir'); await pg.click('#treino'); await pg.click('#comecar'); await pg.click('#regua-frente');
  await seisTrenas(IC, 'frente', { diagA: 0.04 });
  ok(await pg.isVisible('#pare') && /Releia/.test(await pg.textContent('#pare')) && !(await pg.$('[data-canto]')), 'para e manda reler, sem ordem de mexer');
  await pg.click('#reler');
  ok(/Trena \d de 6/.test(await pg.textContent('.passo')) && (await pg.inputValue('#l0')) === '', 'volta para a trena a reler, com o campo limpo');

  await nav.close();
  console.log(`\n${total - falhas}/${total} testes de tela passaram`);
  process.exit(falhas ? 1 : 0);
})();
