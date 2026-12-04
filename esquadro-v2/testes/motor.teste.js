/* Testes de aceitação do motor (A1–A13 + releitura). Rodar: node esquadro-v2/testes/motor.teste.js */
'use strict';
const M = require('../motor.js');

let falhas = 0, total = 0;
const ok = (cond, nome, extra = '') => { total++; if (cond) console.log('  ✓ ' + nome); else { falhas++; console.log('  ✗ ' + nome + (extra ? '  → ' + extra : '')); } };
const perto = (x, y, e) => Math.abs(x - y) <= e;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cm = (v) => (v * 100).toFixed(2) + ' cm';

// Casa do Arthur (prancha 03). Afastamentos e referência abaixo são SÓ para o teste.
const ARTHUR = {
  nomesV: '1 2 3 4 5 6 7 8 9 10', cotasV: '1,50 0,52 3,34 1,55 1,27 0,96 2,06 1,42 6,05',
  nomesH: 'A B C D E F', cotasH: '7,74 3,12 1,22 1,40 1,42',
  eixoLateral: '2', eixoOposto: '9', eixoRua: 'F', eixoFundo: 'B',
  afRua: '3,00', afLat: '1,50',
};
const pr = M.montarProjeto(ARTHUR);
const CFG = { tolerancia: 0.01 }; // valor só de teste: a tolerância real é decisão da Elyda
const REF = { x: -1.5, y: 9.0 };  // piquete de teste, fora do gabarito
const IDEAL = { P0: { x: 0, y: 0 }, P1: { x: pr.a, y: 0 }, P2: { x: 0, y: pr.b } };
const refProj = { descricao: 'piquete de teste', esp2: d(REF, IDEAL.P2), esp1: d(REF, IDEAL.P1) };

// Simula a equipe marcando na obra. erros em metros; ruído uniforme ±ruido em cada trena.
function marcar({ desloc = { x: 0, y: 0 }, giro = 0, espelhar = false, erroDiag = 0, ruido = 0, rnd = Math.random } = {}) {
  const n = () => (rnd() * 2 - 1) * ruido;
  const c = Math.cos(giro), s = Math.sin(giro);
  const P0 = { x: desloc.x + n(), y: desloc.y + n() };
  const dir = espelhar ? -1 : 1;
  const ua = pr.a + n();
  const P1 = { x: P0.x + dir * ua * c, y: P0.y + dir * ua * s };
  // 2-B: cruzamento a partir do 2-F e do 9-F; do lado de dentro (y maior)
  const sols = M.cruzamentos(P0, pr.b + n(), P1, pr.diagonal + erroDiag + n());
  const P2 = sols.sort((p, q) => q.y - p.y)[0];
  return { P0, P1, P2, n };
}
function medirTudo(obra, ruido = 0, rnd = Math.random) {
  const n = () => (rnd() * 2 - 1) * ruido;
  const { P0, P1, P2 } = obra;
  // rua é a reta y = -afRua; lateral é a reta x = -afLat
  return {
    esq: { a: d(P0, P1) + n(), b: d(P0, P2) + n(), c: d(P1, P2) + n() },
    pos: { rua0: P0.y + pr.afRua + n(), rua1: P1.y + pr.afRua + n(), lat0: P0.x + pr.afLat + n(), ref2: d(REF, P2) + n(), ref1: d(REF, P1) + n() },
  };
}
function conferir(obra, cfg = CFG, ruido = 0, rnd) {
  const m = medirTudo(obra, ruido, rnd);
  const esq = M.conferirEsquadro(pr, m.esq, cfg);
  const pos = M.conferirPosicao(pr, m.pos, refProj, cfg);
  return { esq, pos, v: M.veredito(esq, pos) };
}

console.log('\nA1 — projeto do Arthur');
ok(perto(pr.a, 11.12, 1e-9) && perto(pr.b, 7.16, 1e-9), 'F do 2 ao 9 = 11,12; lado do 2 (F a B) = 7,16');
ok(perto(pr.diagonal, 13.2257, 5e-5) && pr.diagonal.toFixed(3) === '13.226', 'diagonal 13,2257 (tela: 13,226)', pr.diagonal);
ok(pr.P0 === '2-F' && pr.P1 === '9-F' && pr.P2 === '2-B', 'pontos 2-F, 9-F, 2-B');

console.log('\nA2/A3 — cruzamento do 2-B');
const p2 = M.cruzarDentro(IDEAL.P0, 7.16, IDEAL.P1, 13.226);
ok(p2 && d(p2, IDEAL.P2) <= 0.001, '7,160 do 2-F × 13,226 do 9-F cai a até 1 mm do 2-B teórico', p2 && cm(d(p2, IDEAL.P2)));
const duas = M.cruzamentos(IDEAL.P0, 7.16, IDEAL.P1, 13.226);
ok(duas.length === 2 && duas.some((q) => q.y < 0), 'existem duas soluções (uma do lado da rua)');
ok(p2 && p2.y > 0, 'o app escolhe só a do lado de dentro');
ok(M.cruzarDentro(IDEAL.P0, 1, IDEAL.P1, 1) === null, 'trenas que não se cruzam não dão ponto');

console.log('\nA4 — triângulo certo');
const certo = conferir(marcar());
ok(Math.abs(certo.esq.desvio2B) < 1e-9 && certo.esq.itens.every((i) => Math.abs(i.dif) < 1e-9), 'esquadro com diferença 0,0 cm');
ok(certo.esq.status === M.OK && certo.pos.status === M.OK && certo.v.podeSeguir, 'esquadro OK, posição OK, pode seguir');

console.log('\nA5 — diagonal errada ao cruzar o 2-B');
// Desvio no 2-B e prolongado 1 m além do eixo (tabela do prego do plano: 1,36 / 4,07 / 6,79 / −4,06 cm)
[[0.01, 1.19, 1.36], [0.03, 3.57, 4.07], [0.05, 5.95, 6.79], [-0.03, -3.57, -4.06]].forEach(([e, no2B, a1m]) => {
  const r = conferir(marcar({ erroDiag: e }));
  const desv = r.esq.desvio2B * 100;
  const prol = desv * (pr.b + 1) / pr.b;
  ok(perto(desv, no2B, 0.01) && perto(prol, a1m, 0.01) && r.esq.status === M.FORA,
    `diagonal ${e > 0 ? '+' : ''}${e * 100} cm → 2-B ${desv.toFixed(2)} cm ${desv > 0 ? 'para o lado da lateral' : 'para o lado do 9'}; a 1 m: ${prol.toFixed(2)} cm`,
    `${desv.toFixed(3)} / ${prol.toFixed(3)}`);
});

console.log('\nA6 — casa espelhada (9-F marcado na direção da lateral)');
const esp = conferir(marcar({ espelhar: true }));
ok(esp.esq.status === M.OK, 'esquadro OK (o triângulo é perfeito)');
ok(esp.pos.status === M.FORA && esp.pos.itens.find((i) => i.id === 'ref1').status === M.FORA, 'posição FORA pelo ponto do outro braço do L (9-F)');
ok(!esp.v.podeSeguir, 'não diz "pode seguir"');

console.log('\nA7 — casa certa, deslocada 20 cm na linha F');
const desl = conferir(marcar({ desloc: { x: 0.20, y: 0 } }));
ok(desl.esq.status === M.OK && desl.pos.status === M.FORA && !desl.v.podeSeguir, 'esquadro OK e posição FORA');
ok(desl.pos.itens.find((i) => i.id === 'lat0').status === M.FORA, 'acusa no afastamento da lateral');

console.log('\nA8 — linha F girada em relação à rua');
const gir = conferir(marcar({ giro: 0.03 / pr.a }));
ok(gir.pos.status === M.FORA && gir.pos.itens.find((i) => i.id === 'giro').status === M.FORA, 'afastamentos diferentes nas pontas → posição FORA',
  cm(gir.pos.itens.find((i) => i.id === 'giro').dif));

console.log('\nA9 — tolerância vazia');
const semTol = conferir(marcar(), { tolerancia: '' });
const todos = [...semTol.esq.itens, ...semTol.pos.itens];
ok(todos.every((i) => i.status !== M.OK) && semTol.esq.status !== M.OK && semTol.pos.status !== M.OK && !semTol.v.podeSeguir, 'nenhum OK');
ok(semTol.esq.semTolerancia && semTol.pos.semTolerancia && todos.filter((i) => i.dif !== null).length >= 7, 'mostra os números e marca "tolerância não definida"');

console.log('\nA10 — afastamentos de projeto vazios');
const prVazio = M.montarProjeto({ ...ARTHUR, afRua: '', afLat: '' });
const mv = medirTudo(marcar());
const posV = M.conferirPosicao(prVazio, mv.pos, { descricao: '', esp2: '', esp1: '' }, CFG);
ok(posV.status === M.NAO && !M.veredito({ status: M.OK }, posV).podeSeguir, 'posição NÃO CONFERIDO e o app não aprova');
ok(posV.itens.find((i) => i.id === 'rua0').falta === 'afastamento da rua não informado', 'diz o que não foi informado');

console.log('\nA11 — trenas que não fecham');
const naoFecha = M.conferirEsquadro(pr, { a: 11.12, b: 7.16, c: 3.0 }, CFG);
ok(naoFecha.status === M.PARAR, 'o app para');
ok(naoFecha.par && naoFecha.par.includes('2-F → 2-B') && naoFecha.par.includes('9-F → 2-B'), 'aponta o par de trenas', naoFecha.motivo);

console.log('\nA12 — ruído de trena ±3 mm em 2000 casas');
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
// (a) casa perfeita, só a conferência com ruído: nenhum alarme
let falsoEsq = 0, falsoPos = 0, maiorRuido = 0;
for (let i = 0; i < 2000; i++) {
  const r = conferir(marcar(), CFG, 0.003, rnd);
  if (r.esq.status !== M.OK) falsoEsq++;
  if (r.pos.status !== M.OK) falsoPos++;
  maiorRuido = Math.max(maiorRuido, Math.abs(r.esq.desvio2B));
}
ok(falsoEsq === 0, `casa perfeita: nenhum alarme falso de esquadro (o ruído da conferência chega a ${cm(maiorRuido)} no 2-B)`, String(falsoEsq));
ok(falsoPos === 0, 'casa perfeita: nenhum alarme falso de posição', String(falsoPos));
// (b) marcação e conferência com ruído: todo FORA de POSIÇÃO precisa ter causa real
//     (erro verdadeiro de pelo menos metade da tolerância). Casa espelhada nunca passa.
function semCausaReal(cfg, filtro) {
  let n = 0, espelho = 0;
  for (let i = 0; i < 2000; i++) {
    const obra = marcar({ ruido: 0.003, rnd });
    const real = conferir(obra, cfg, 0, rnd), r = conferir(obra, cfg, 0.003, rnd);
    const vs = [...real.esq.itens, ...real.pos.itens];
    [...r.esq.itens, ...r.pos.itens].forEach((it, k) => {
      if (filtro(it) && it.status === M.FORA && Math.abs(vs[k].dif) < cfg.tolerancia / 2) n++;
    });
    const e = conferir(marcar({ ruido: 0.003, rnd, espelhar: true }), cfg, 0.003, rnd);
    if (e.pos.status !== M.FORA || e.v.podeSeguir) espelho++;
  }
  return { n, espelho };
}
const ehPos = (it) => ['rua0', 'rua1', 'giro', 'lat0', 'ref2', 'ref1'].includes(it.id);
const b1 = semCausaReal(CFG, ehPos);
ok(b1.n === 0, 'marcação com ruído: nenhum FORA de posição sem causa real', String(b1.n));
ok(b1.espelho === 0, 'nenhuma casa espelhada passa', String(b1.espelho));
// Esquadro: a conferência pela lei dos cossenos tem ruído próprio (~0,8 cm no 2-B com trena ±3 mm).
// Informação para a decisão da tolerância (Elyda):
const e1 = semCausaReal({ tolerancia: 0.01 }, (it) => it.id === 'angulo').n;
const e15 = semCausaReal({ tolerancia: 0.015 }, (it) => it.id === 'angulo').n;
console.log(`  ℹ esquadro com ruído: alarmes sem causa real em 2000 casas — tolerância 1,0 cm: ${e1}; 1,5 cm: ${e15}`);
ok(e15 === 0, 'esquadro: com tolerância de 1,5 cm nenhum alarme sem causa real', String(e15));

console.log('\nA13 — eixos intermediários pelas cotas acumuladas');
const o = M.ordens(pr);
const ac = (lista) => lista.map((e) => `${e.nome}=${e.acumulada.toFixed(2)}`).join(' ');
ok(ac(o.linhaRua) === '3=0.52 4=3.86 5=5.41 6=6.68 7=7.64 8=9.70 9=11.12', 'linha F, do 2-F: 3=0,52 … 8=9,70 e fecha no 9=11,12', ac(o.linhaRua));
ok(ac(o.linhaLateral) === 'E=1.42 D=2.82 C=4.04 B=7.16', 'linha 2, do 2-F: E=1,42 D=2,82 C=4,04 e fecha no B=7,16', ac(o.linhaLateral));
ok([...o.linhaRua, ...o.linhaLateral].every((e) => e.de === '2-F'), 'toda cota parte do 2-F (acumulada, sem emendar trena)');
ok(o.linhaRua.at(-1).fecho && perto(o.linhaRua.at(-1).acumulada, pr.a, 1e-9) && o.linhaLateral.at(-1).fecho && perto(o.linhaLateral.at(-1).acumulada, pr.b, 1e-9),
  'a última cota cai no ponto já marcado (conferência de fecho)');
// Marcar pela acumulada não soma erro; emendando trena parcial por parcial, o erro se acumula.
let piorAcum = 0, piorEmenda = 0;
seed = 777;
for (let k = 0; k < 500; k++) {
  let pos = 0;
  o.linhaRua.forEach((e) => {
    const n = (rnd() * 2 - 1) * 0.003;
    piorAcum = Math.max(piorAcum, Math.abs(e.acumulada + n - e.acumulada));
    pos += e.parcial + (rnd() * 2 - 1) * 0.003;
    piorEmenda = Math.max(piorEmenda, Math.abs(pos - e.acumulada));
  });
}
ok(piorAcum <= 0.003 + 1e-12 && piorEmenda > piorAcum, `pela acumulada o erro fica em ±3 mm; emendando chega a ${cm(piorEmenda)}`);
const prVert = M.montarProjeto({ ...ARTHUR, eixoLateral: '9', eixoOposto: '2' });
ok(prVert.linhaRua.map((e) => e.nome).join(' ') === '8 7 6 5 4 3 2' && perto(prVert.linhaRua[0].acumulada, 1.42, 1e-9), 'partindo do 9 a ordem se inverte (8=1,42 …)');


/* ============================ MODO CORRIGIR ============================ */
const SARR = { frente: 1, fundo: 1, lateral: 1, outro: 1 }; // afastamento dos sarrafos: 1 m (valor de teste)
const CC = { tolerancia: 0.01, sarrafos: SARR };
const IC = M.cantosDaCasa(pr);
function medirCantos(obra, regua, ruido = 0, rnd2 = Math.random) {
  const n = () => (rnd2() * 2 - 1) * ruido;
  const o = {};
  M.trenasCorrigir(pr, regua).forEach((tr) => { o[tr.id] = d(obra[tr.de], obra[tr.ate]) + n(); });
  return o;
}
const casa = (mud = {}) => { const o = {}; Object.keys(IC).forEach((k) => { o[k] = { x: IC[k].x + ((mud[k] || {}).x || 0), y: IC[k].y + ((mud[k] || {}).y || 0) }; }); return o; };
const aplicar = (obra, r) => { const o = casa(); Object.keys(obra).forEach((k) => { o[k] = { ...obra[k] }; }); r.cantos.forEach((k) => { if (k.mexer) { o[k.nome].x += k.d.x; o[k.nome].y += k.d.y; } }); return o; };
const semEsqDir = (r) => !JSON.stringify(r).match(/esquerd|direit/i);

console.log('\nC1 — casa certa');
let rc = M.corrigir(pr, 'frente', medirCantos(casa(), 'frente'), CC);
ok(rc.estado === 'ok' && rc.cantos.every((k) => !k.mexer) && rc.linhas.length === 0 && rc.esquadro.status === M.OK, 'nenhum canto para mexer, nenhuma linha para reesticar');

console.log('\nC2 — 2-B cruzado com a diagonal 1 cm maior');
const B1 = M.cruzarDentro(IC['2-F'], pr.b, IC['9-F'], pr.diagonal + 0.01);
let obra = casa({ '2-B': { x: B1.x - IC['2-B'].x, y: B1.y - IC['2-B'].y } });
rc = M.corrigir(pr, 'frente', medirCantos(obra, 'frente'), CC);
const k2B = rc.cantos.find((k) => k.nome === '2-B'), k9B = rc.cantos.find((k) => k.nome === '9-B');
ok(rc.estado === 'mexer' && k2B.mexer && k2B.frase === '2-B: mover 1,2 cm rumo ao 9.' && !k9B.mexer && /Não mexa/.test(k9B.frase), 'mexer só no 2-B: "mover 1,2 cm rumo ao 9"; 9-B não mexe', k2B.frase + ' | ' + k9B.frase);
ok(/Puxe 7,160 m do 2-F e 13,226 m do 9-F/.test(k2B.remarcar.texto), 'remarcar pelo cruzamento: 7,160 do 2-F e 13,226 do 9-F');
const l2 = rc.linhas.find((l) => l.eixo === '2');
ok(rc.linhas.length === 1 && l2, 'só a linha 2 precisa ser reesticada', rc.linhas.map((l) => l.eixo).join(','));
const pf = l2.pregos.find((p) => p.sarrafo === 'fundo'), pfr = l2.pregos.find((p) => p.sarrafo === 'frente');
ok(perto(pf.desloc * 100, 1.36, 0.01) && /1,4 cm rumo ao 9/.test(pf.frase), 'prego no sarrafo do fundo anda 1,36 cm (tabela do plano), mais que o canto (1,19)', pf.frase);
ok(perto(pfr.desloc * 100, -0.17, 0.01) && /rumo à lateral/.test(pfr.frase), 'prego no sarrafo da frente anda 0,17 cm para o lado contrário', pfr.frase);
ok(semEsqDir(rc), 'nenhuma ordem usa "esquerda" ou "direita"');
rc = M.corrigir(pr, 'frente', medirCantos(aplicar(obra, rc), 'frente'), CC);
ok(rc.estado === 'ok', 'depois de remarcar, medir de novo dá tudo no lugar');

console.log('\nC3 — 9-B 4 cm para fora (rumo ao 9) e 2 cm rumo à rua');
obra = casa({ '9-B': { x: 0.04, y: -0.02 } });
rc = M.corrigir(pr, 'frente', medirCantos(obra, 'frente'), CC);
const c3 = rc.cantos.find((k) => k.nome === '9-B');
ok(c3.frase === '9-B: mover 4,0 cm rumo à lateral e 2,0 cm rumo ao fundo.' && !rc.cantos.find((k) => k.nome === '2-B').mexer, 'ordem só no 9-B, nos dois sentidos', c3.frase);
const eixos3 = rc.linhas.map((l) => l.eixo).sort().join(',');
ok(eixos3 === '9,B', 'reesticar a linha 9 e a linha B', eixos3);
const lB = rc.linhas.find((l) => l.eixo === 'B'), pLat = lB.pregos.find((p) => p.sarrafo === 'lateral'), pOut = lB.pregos.find((p) => p.sarrafo === 'outro');
ok(perto(pOut.desloc, 0.02 * (pr.a + 1) / pr.a, 1e-4) && perto(pLat.desloc, -0.02 * 1 / pr.a, 1e-4), 'linha B: prego do outro lado anda mais que o canto; o da lateral anda pouco e ao contrário', `${cm(pOut.desloc)} / ${cm(pLat.desloc)}`);
rc = M.corrigir(pr, 'frente', medirCantos(aplicar(obra, rc), 'frente'), CC);
ok(rc.estado === 'ok', 'depois de remarcar, fecha');

console.log('\nC4 — os dois cantos de trás fora');
obra = casa({ '2-B': { x: -0.03, y: 0.01 }, '9-B': { x: 0.02, y: 0.03 } });
rc = M.corrigir(pr, 'frente', medirCantos(obra, 'frente'), CC);
ok(rc.cantos.every((k) => k.mexer) && rc.linhas.length === 3, 'ordem nos dois cantos; reesticar linhas 2, 9 e B');
rc = M.corrigir(pr, 'frente', medirCantos(aplicar(obra, rc), 'frente'), CC);
ok(rc.estado === 'ok', 'uma rodada de correção basta');

console.log('\nC5 — régua curta');
obra = casa({ '9-F': { x: -0.02, y: 0 }, '9-B': { x: -0.02, y: 0 } });
rc = M.corrigir(pr, 'frente', medirCantos(obra, 'frente'), CC);
ok(rc.estado === 'acertar-regua' && /Acerte o 9-F/.test(rc.ordem) && /2,0 cm rumo ao 9/.test(rc.ordem) && rc.cantos.length === 0, 'manda acertar o 9-F primeiro, sem dar ordem nos cantos de trás', rc.ordem);

console.log('\nC6 — leitura errada (lado de trás não fecha com as outras cinco)');
const mErr = medirCantos(casa(), 'frente'); mErr.diagA += 0.04;
rc = M.corrigir(pr, 'frente', mErr, CC);
ok(rc.estado === 'reler' && rc.cantos.length === 0 && /Releia/.test(rc.motivo), 'não manda mexer: manda reler', rc.motivo);

console.log('\nC7 — trenas que não se cruzam');
const mX = medirCantos(casa(), 'frente'); mX.diagO = 2.0;
rc = M.corrigir(pr, 'frente', mX, CC);
ok(rc.estado === 'parar' && rc.par.join() === '2-F → 2-B,9-F → 2-B', 'para e aponta o par', rc.motivo);

console.log('\nC8 — régua na lateral (escolhida na hora)');
obra = casa({ '9-F': { x: 0.03, y: 0 } });
const rl = M.corrigir(pr, 'lateral', medirCantos(obra, 'lateral'), CC);
ok(rl.A === '2-F' && rl.O === '2-B' && rl.cantos.map((k) => k.nome).sort().join() === '9-B,9-F', 'com a lateral fixa, quem anda são 9-F e 9-B');
ok(rl.cantos.find((k) => k.nome === '9-F').frase === '9-F: mover 3,0 cm rumo à lateral.' && !rl.cantos.find((k) => k.nome === '9-B').mexer, 'acha o 9-F fora e manda 3,0 cm rumo à lateral', rl.cantos.map((k) => k.frase).join(' | '));
ok(/Puxe 11,120 m do 2-F e 13,226 m do 2-B/.test(rl.cantos.find((k) => k.nome === '9-F').remarcar.texto), 'remarcar 9-F: 11,120 do 2-F e 13,226 do 2-B');
ok(M.corrigir(pr, 'lateral', medirCantos(aplicar(obra, rl), 'lateral'), CC).estado === 'ok', 'depois de remarcar, fecha');

console.log('\nC9 — ruído de trena ±3 mm em 2000 casas certas (tolerância de teste 1,5 cm)');
seed = 4242;
let releFalso = 0, mexeFalso = 0;
for (let i = 0; i < 2000; i++) {
  const r = M.corrigir(pr, i % 2 ? 'lateral' : 'frente', medirCantos(casa(), i % 2 ? 'lateral' : 'frente', 0.003, rnd), { ...CC, tolerancia: 0.015 });
  if (r.estado === 'reler' || r.estado === 'acertar-regua' || r.estado === 'parar') releFalso++;
  else if (r.cantos.some((k) => k.mexer)) mexeFalso++;
}
ok(releFalso === 0, 'nenhum pedido de releitura sem erro real (fecho provisório: 16 mm frente, 26 mm lateral)', String(releFalso));
ok(mexeFalso === 0, 'nenhuma ordem de mexer em casa certa', String(mexeFalso));

ok(M.corrigir(pr, 'frente', (() => { const o = medirCantos(casa(), 'frente'); o.diagA += 0.02; return o; })(), CC).estado === 'reler', 'diagonal lida 2 cm errada: pede releitura');
console.log('\nC10 — sem tolerância e sem sarrafos informados');
obra = casa({ '2-B': { x: 0.02, y: 0 } });
rc = M.corrigir(pr, 'frente', medirCantos(obra, 'frente'), { tolerancia: '', sarrafos: {} });
ok(rc.estado === 'sem-tolerancia' && rc.esquadro.status !== M.OK && rc.cantos.every((k) => k.status !== M.OK), 'nada sai OK, mas mostra quanto cada canto está fora');
ok(rc.linhas.length > 0 && rc.linhas.every((l) => l.pregos.every((p) => /não informado/.test(p.frase))), 'sarrafo sem afastamento: diz "não informado" e manda passar a linha no canto');

console.log('\nReleitura (limite provisório 5 mm, a calibrar no piloto)');
ok(M.LIMITE_RELEITURA_PADRAO === 0.005, 'limite padrão 5 mm');
ok(M.conciliar(['7,160', '7,163']).estado === 'ok' && perto(M.conciliar(['7,160', '7,163']).valor, 7.1615, 1e-9), 'duas leituras a 3 mm: usa a média');
ok(M.conciliar(['7,160', '7,172']).estado === 'terceira', 'diferença de 12 mm: pede a 3ª leitura');
ok(M.conciliar(['7,160', '7,172', '7,161']).estado === 'ok', '3ª leitura confirma uma das duas');
ok(M.conciliar(['7,160', '7,172', '7,190']).estado === 'parar', '3ª leitura não confirma: para');

console.log('\nCadastro');
let erro = ''; try { M.montarProjeto({ ...ARTHUR, cotasV: '1,50 0,52' }); } catch (e) { erro = e.message; }
ok(/precisam de 9 cotas/.test(erro), 'cotas faltando dão erro claro', erro);
ok(M.montarProjeto({ ...ARTHUR, afRua: '' }).afRua === null, 'afastamento vazio fica "não informado" (sem valor padrão)');

console.log(`\n${total - falhas}/${total} testes passaram`);
process.exit(falhas ? 1 : 0);
