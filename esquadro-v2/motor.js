/* EDR Esquadro v2 — motor de cálculo do modo "Marcar do zero".
 *
 * Método (escopo aprovado em 04/12/2026):
 *  1. Linha F esticada pelo afastamento da rua (medido perto do 2-F e do 9-F).
 *  2. 2-F pelo afastamento da lateral.
 *  3. 9-F a 11,120 m do 2-F sobre a linha F, no sentido que se afasta da lateral.
 *  4. 2-B pelo cruzamento de duas trenas: lado (7,160 do 2-F) e diagonal (13,226 do 9-F),
 *     do lado de dentro (longe da rua).
 *  5. Conferência de ESQUADRO: medir de novo os 3 lados do triângulo 2-F / 9-F / 2-B.
 *  6. Conferência de POSIÇÃO: afastamentos da rua e da lateral + dois pontos, um em cada
 *     braço do L (2-B e 9-F), medidos de uma referência independente do gabarito.
 *  As duas conferências são separadas: casa espelhada fecha o esquadro e só a posição pega.
 *
 * Regras:
 *  - Sem tolerância cadastrada nada sai OK (a tolerância é decisão da Elyda).
 *  - Campo vazio = "não informado". Nenhum valor padrão de projeto.
 *  - Cálculo com valores exatos; a tela arredonda para milímetro.
 *
 * Sistema local: origem no 2-F, x sobre a linha F no sentido do 9-F (longe da lateral),
 * y para dentro da casa (longe da rua). Unidades: metros.
 */
(function expor(raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (raiz) raiz.EDRLocacao = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function fabrica() {
  'use strict';

  const OK = 'OK', FORA = 'FORA', NAO = 'NÃO CONFERIDO', PARAR = 'PARAR';
  // Limite entre duas leituras da mesma trena: PROVISÓRIO, a calibrar no piloto.
  const LIMITE_RELEITURA_PADRAO = 0.005;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function numero(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const t = String(v).trim().replace(/\s/g, '').replace(',', '.');
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }

  function lerCotas(texto) {
    return String(texto || '').trim().split(/[\s;|/]+/).filter(Boolean).map(numero);
  }
  function lerNomes(texto) {
    return String(texto || '').trim().split(/[\s,;|/]+/).filter(Boolean).map((n) => n.toUpperCase());
  }

  function montarEixos(nomes, cotas, rotulo) {
    if (nomes.length < 2) throw new Error(`Informe pelo menos dois eixos ${rotulo}.`);
    if (new Set(nomes).size !== nomes.length) throw new Error(`Há eixo ${rotulo} com nome repetido.`);
    if (cotas.length !== nomes.length - 1) {
      throw new Error(`Eixos ${rotulo}: são ${nomes.length} eixos, então precisam de ${nomes.length - 1} cotas (há ${cotas.length}).`);
    }
    if (cotas.some((c) => c === null || c <= 0)) throw new Error(`Eixos ${rotulo}: toda cota precisa ser um número maior que zero.`);
    const pos = {};
    let acc = 0;
    nomes.forEach((n, i) => { pos[n] = acc; if (i < cotas.length) acc += cotas[i]; });
    return { nomes, pos };
  }

  function achar(eixos, nome, rotulo) {
    const n = String(nome || '').trim().toUpperCase();
    if (!n) throw new Error(`Escolha o eixo ${rotulo}.`);
    if (!(n in eixos.pos)) throw new Error(`O eixo ${n} (${rotulo}) não está na lista.`);
    return n;
  }

  // Intermediários entre dois eixos fixos, com a cota ACUMULADA a partir do eixo da origem.
  function intermediarios(eixos, origem, fim) {
    const p0 = eixos.pos[origem], p1 = eixos.pos[fim];
    const sentido = Math.sign(p1 - p0);
    const lista = eixos.nomes
      .filter((n) => n !== origem && (eixos.pos[n] - p0) * sentido > 0 && (eixos.pos[n] - p1) * sentido <= 0)
      .map((n) => ({ nome: n, acumulada: Math.abs(eixos.pos[n] - p0) }))
      .sort((x, y) => x.acumulada - y.acumulada);
    let ant = 0;
    lista.forEach((e) => { e.parcial = e.acumulada - ant; ant = e.acumulada; e.fecho = e.nome === fim; });
    return lista;
  }

  /*
   * p = { nomesV, cotasV, nomesH, cotasH,
   *       eixoLateral (2), eixoOposto (9), eixoRua (F), eixoFundo (B),
   *       afRua (m, rua -> linha F), afLat (m, lateral -> 2-F) }
   * Os eixos podem ser números ou letras: o que importa é que lateral/oposto sejam de uma
   * família e rua/fundo da outra.
   */
  function montarProjeto(p) {
    const V = montarEixos(lerNomes(p.nomesV), lerCotas(p.cotasV), 'numerados');
    const H = montarEixos(lerNomes(p.nomesH), lerCotas(p.cotasH), 'com letras');
    const lat = achar(V, p.eixoLateral, 'da lateral');
    const opo = achar(V, p.eixoOposto, 'do outro lado');
    const rua = achar(H, p.eixoRua, 'da rua');
    const fun = achar(H, p.eixoFundo, 'do fundo');
    if (lat === opo) throw new Error('O eixo da lateral e o do outro lado precisam ser diferentes.');
    if (rua === fun) throw new Error('O eixo da rua e o do fundo precisam ser diferentes.');
    const a = Math.abs(V.pos[opo] - V.pos[lat]);
    const b = Math.abs(H.pos[fun] - H.pos[rua]);
    const afRua = numero(p.afRua), afLat = numero(p.afLat);
    return {
      lat, opo, rua, fun, a, b,
      diagonal: Math.hypot(a, b),
      P0: `${lat}-${rua}`, P1: `${opo}-${rua}`, P2: `${lat}-${fun}`, P3: `${opo}-${fun}`,
      afRua: afRua !== null && afRua >= 0 ? afRua : null,
      afLat: afLat !== null && afLat >= 0 ? afLat : null,
      linhaRua: intermediarios(V, lat, opo),
      linhaLateral: intermediarios(H, rua, fun),
    };
  }

  // Duas leituras da mesma trena (soltar e esticar de novo). Terceira se divergirem.
  function conciliar(leituras, limite) {
    const lim = Number.isFinite(limite) && limite > 0 ? limite : LIMITE_RELEITURA_PADRAO;
    const v = leituras.map(numero);
    if (v.length < 2 || v[0] === null || v[1] === null) return { estado: 'faltando' };
    if (v.some((x) => x !== null && x <= 0)) return { estado: 'invalida' };
    if (Math.abs(v[0] - v[1]) <= lim) return { estado: 'ok', valor: (v[0] + v[1]) / 2 };
    if (v.length < 3 || v[2] === null) return { estado: 'terceira', diferenca: Math.abs(v[0] - v[1]) };
    const pares = [[0, 2], [1, 2]].filter(([i, j]) => Math.abs(v[i] - v[j]) <= lim);
    if (pares.length) {
      const [i, j] = pares.sort((x, y) => Math.abs(v[x[0]] - v[x[1]]) - Math.abs(v[y[0]] - v[y[1]]))[0];
      return { estado: 'ok', valor: (v[i] + v[j]) / 2, descartada: 1 - i };
    }
    return { estado: 'parar' };
  }

  // Cruzamento de duas trenas: centro c1 raio r1, centro c2 raio r2. Devolve as duas soluções.
  function cruzamentos(c1, r1, c2, r2) {
    const d = dist(c1, c2);
    if (!(d > 0) || r1 + r2 < d || Math.abs(r1 - r2) > d) return [];
    const x = (d * d + r1 * r1 - r2 * r2) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - x * x));
    const ux = (c2.x - c1.x) / d, uy = (c2.y - c1.y) / d;
    const bx = c1.x + ux * x, by = c1.y + uy * x;
    return [{ x: bx - uy * h, y: by + ux * h }, { x: bx + uy * h, y: by - ux * h }];
  }

  // 2-B: escolhe só a solução do lado de dentro (longe da rua, y > 0 no sistema local).
  function cruzarDentro(p0, r0, p1, r1) {
    const s = cruzamentos(p0, r0, p1, r1);
    if (!s.length) return null;
    // "dentro" = do lado esquerdo de P0->P1 (a linha F vai do 2-F para o 9-F, a casa fica à esquerda)
    const lado = (q) => (p1.x - p0.x) * (q.y - p0.y) - (p1.y - p0.y) * (q.x - p0.x);
    return s.find((q) => lado(q) > 0) || null;
  }

  // Ordens de marcação (valores exatos; a tela arredonda).
  function ordens(pr) {
    return {
      p1: { de: pr.P0, distancia: pr.a },
      p2: { lado: { de: pr.P0, distancia: pr.b }, diagonal: { de: pr.P1, distancia: pr.diagonal } },
      linhaRua: pr.linhaRua.map((e) => ({ ...e, de: pr.P0 })),
      linhaLateral: pr.linhaLateral.map((e) => ({ ...e, de: pr.P0 })),
    };
  }

  function tol(cfg) {
    const t = numero(cfg && cfg.tolerancia);
    return t !== null && t > 0 ? t : null;
  }

  function avaliar(dif, t) {
    if (dif === null) return NAO;
    if (t === null) return NAO;
    return Math.abs(dif) <= t + 1e-12 ? OK : FORA;
  }

  function juntar(itens) {
    if (itens.some((i) => i.status === FORA)) return FORA;
    if (itens.length && itens.every((i) => i.status === OK)) return OK;
    return NAO;
  }

  /*
   * Conferência de esquadro. med = { a: P0-P1, b: P0-P2, c: P1-P2 } re-medidos.
   * Ângulo no 2-F pela lei dos cossenos; desvio expresso em cm na ponta de cada braço.
   * desvio > 0: o 2-B está abrindo para o lado da lateral (ângulo maior que 90°).
   */
  function conferirEsquadro(pr, med, cfg) {
    const t = tol(cfg);
    const a = numero(med.a), b = numero(med.b), c = numero(med.c);
    const nomes = { a: `${pr.P0} → ${pr.P1}`, b: `${pr.P0} → ${pr.P2}`, c: `${pr.P1} → ${pr.P2}` };
    if ([a, b, c].some((v) => v === null)) {
      return { status: NAO, motivo: 'Falta medir algum lado do triângulo.', itens: [] };
    }
    if ([a, b, c].some((v) => v <= 0)) return { status: PARAR, motivo: 'Há medida zero ou negativa.', itens: [] };
    const lados = [['a', a], ['b', b], ['c', c]].sort((x, y) => y[1] - x[1]);
    const [maior, m1, m2] = lados;
    if (m1[1] + m2[1] <= maior[1] + 1e-9) {
      return {
        status: PARAR,
        motivo: `As trenas ${nomes[m1[0]]} (${m1[1].toFixed(3)}) e ${nomes[m2[0]]} (${m2[1].toFixed(3)}) somadas dão ${(m1[1] + m2[1]).toFixed(3)} m, e não passam de ${nomes[maior[0]]} (${maior[1].toFixed(3)}). Essas medidas não formam triângulo.`,
        par: [nomes[m1[0]], nomes[m2[0]]],
        itens: [],
      };
    }
    const cos = (a * a + b * b - c * c) / (2 * a * b);
    const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
    const desvRad = ang - Math.PI / 2;
    const desvio2B = b * Math.tan(desvRad); // deslocamento do 2-B ao longo da linha F
    const desvio9F = a * Math.tan(desvRad);
    const itens = [
      { id: 'angulo', nome: `Esquadro no ${pr.P0} (desvio no ${pr.P2})`, dif: desvio2B, status: avaliar(desvio2B, t) },
      { id: 'a', nome: `Lado ${nomes.a}`, dif: a - pr.a, status: avaliar(a - pr.a, t) },
      { id: 'b', nome: `Lado ${nomes.b}`, dif: b - pr.b, status: avaliar(b - pr.b, t) },
    ];
    return {
      status: juntar(itens),
      anguloGraus: (ang * 180) / Math.PI,
      desvio2B, desvio9F,
      diagonalEsperada: Math.hypot(a, b),
      semTolerancia: t === null,
      itens,
    };
  }

  /*
   * Conferência de posição.
   * med = { rua0 (rua→F perto do 2-F), rua1 (rua→F perto do 9-F), lat0 (lateral→2-F),
   *         ref2 (referência→2-B), ref1 (referência→9-F) }
   * ref = { descricao, esp2 (projeto: referência→2-B), esp1 (projeto: referência→9-F) }
   */
  function conferirPosicao(pr, med, ref, cfg) {
    const t = tol(cfg);
    const r0 = numero(med.rua0), r1 = numero(med.rua1), l0 = numero(med.lat0);
    const m2 = numero(med.ref2), m1 = numero(med.ref1);
    const e2 = numero(ref && ref.esp2), e1 = numero(ref && ref.esp1);
    const dif = (m, e) => (m === null || e === null ? null : m - e);
    const item = (id, nome, d, falta) => ({ id, nome, dif: d, status: avaliar(d, t), falta: d === null ? falta : '' });
    const itens = [
      item('rua0', `Rua → linha ${pr.rua} perto do ${pr.P0}`, dif(r0, pr.afRua), pr.afRua === null ? 'afastamento da rua não informado' : 'não medido'),
      item('rua1', `Rua → linha ${pr.rua} perto do ${pr.P1}`, dif(r1, pr.afRua), pr.afRua === null ? 'afastamento da rua não informado' : 'não medido'),
      item('giro', `Linha ${pr.rua} paralela à rua (diferença entre as duas pontas)`, r0 !== null && r1 !== null ? r1 - r0 : null, 'falta medir as duas pontas'),
      item('lat0', `Lateral → ${pr.P0}`, dif(l0, pr.afLat), pr.afLat === null ? 'afastamento da lateral não informado' : 'não medido'),
      item('ref2', `Referência independente → ${pr.P2}`, dif(m2, e2), e2 === null ? 'distância de projeto não informada' : 'não medido'),
      item('ref1', `Referência independente → ${pr.P1} (outro braço do L)`, dif(m1, e1), e1 === null ? 'distância de projeto não informada' : 'não medido'),
    ];
    return { status: juntar(itens), semTolerancia: t === null, referencia: (ref && ref.descricao) || '', itens };
  }


  /* ===================================================================================
   * MODO CORRIGIR — os 4 cantos já estão marcados e a diagonal não bate.
   *
   * A régua (frente = linha da rua, ou lateral) fica fixa: o canto da rua com a lateral
   * (2-F) não anda e a outra ponta da régua só anda sobre a própria linha.
   * Cada canto de trás é achado pelo cruzamento de duas trenas (o lado, do canto vizinho
   * da régua, e a diagonal, da outra ponta da régua). A trena do lado oposto não entra na
   * conta: ela só confere se as seis leituras fecham entre si.
   * Saída: uma ordem por canto (quanto e para onde, com referências da obra, nunca
   * "esquerda/direita"), como remarcar pelo cruzamento e, depois, quais linhas reesticar
   * e quanto anda o prego em cada sarrafo (canto e prego não andam a mesma coisa).
   *
   * Sistema da casa: origem no 2-F; X rumo ao eixo do outro lado (9), Y rumo ao fundo (B).
   * =================================================================================== */
  const MIN_MOVER = 0.0005; // abaixo de meio milímetro não se dá ordem (trena não lê)

  function cantosDaCasa(pr) {
    return {
      [pr.P0]: { x: 0, y: 0 }, [pr.P1]: { x: pr.a, y: 0 },
      [pr.P2]: { x: 0, y: pr.b }, [pr.P3]: { x: pr.a, y: pr.b },
    };
  }

  // Quais cantos ficam e quais andam, para cada régua.
  function configRegua(pr, regua) {
    const lateral = regua === 'lateral';
    const A = pr.P0, O = lateral ? pr.P2 : pr.P1;      // A não anda; O só anda sobre a régua
    const Ma = lateral ? pr.P1 : pr.P2;                 // vizinho de A
    const Mo = pr.P3;                                    // vizinho de O
    const L = lateral ? pr.b : pr.a, h = lateral ? pr.a : pr.b;
    return { regua: lateral ? 'lateral' : 'frente', linhaRegua: lateral ? pr.lat : pr.rua, A, O, Ma, Mo, L, h, D: Math.hypot(L, h) };
  }

  // As seis trenas do modo corrigir, na ordem em que se mede.
  function trenasCorrigir(pr, regua) {
    const c = configRegua(pr, regua);
    return [
      { id: 'ref', de: c.A, ate: c.O, esp: c.L, nome: `Régua (linha ${c.linhaRegua})` },
      { id: 'ladoA', de: c.A, ate: c.Ma, esp: c.h, nome: 'Lado' },
      { id: 'ladoO', de: c.O, ate: c.Mo, esp: c.h, nome: 'Lado' },
      { id: 'diagA', de: c.A, ate: c.Mo, esp: c.D, nome: 'Diagonal' },
      { id: 'diagO', de: c.O, ate: c.Ma, esp: c.D, nome: 'Diagonal' },
      { id: 'oposto', de: c.Ma, ate: c.Mo, esp: c.L, nome: 'Lado de trás (só confere)' },
    ];
  }

  // Frases de direção com referências da obra.
  function frasesDirecao(pr, v) {
    const p = [];
    const f = (m) => (Math.abs(m) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' cm';
    if (Math.abs(v.x) >= MIN_MOVER) p.push(`${f(v.x)} ${v.x > 0 ? `rumo ao ${pr.opo}` : 'rumo à lateral'}`);
    if (Math.abs(v.y) >= MIN_MOVER) p.push(`${f(v.y)} ${v.y > 0 ? 'rumo ao fundo' : 'rumo à rua'}`);
    return p;
  }

  // Linha de eixo entre dois cantos: nome do eixo, direção e sarrafo de cada ponta.
  function linhaEntre(pr, P, Q) {
    const C = cantosDaCasa(pr);
    const p = C[P], q = C[Q];
    const vertical = Math.abs(p.x - q.x) < 1e-9;
    const eixo = vertical ? (p.x === 0 ? pr.lat : pr.opo) : (p.y === 0 ? pr.rua : pr.fun);
    const sarrafo = (pt) => (vertical ? (pt.y === 0 ? 'frente' : 'fundo') : (pt.x === 0 ? 'lateral' : 'outro'));
    return { eixo, vertical, P, Q, sP: sarrafo(p), sQ: sarrafo(q), L: dist(p, q) };
  }

  const NOME_SARRAFO = { frente: 'sarrafo da frente (rua)', fundo: 'sarrafo do fundo', lateral: 'sarrafo da lateral', outro: 'sarrafo do outro lado' };

  /*
   * med = { ref, ladoA, ladoO, diagA, diagO, oposto } (m)
   * cfg = { tolerancia (m|null), limite (m, releitura), fechamento (m, opcional),
   *         sarrafos: { frente, fundo, lateral, outro } (m|null: afastamento do sarrafo até a linha do canto) }
   */
  function corrigir(pr, regua, med, cfg = {}) {
    const c = configRegua(pr, regua);
    const t = tol(cfg);
    const lim = numero(cfg.limite) > 0 ? numero(cfg.limite) : LIMITE_RELEITURA_PADRAO;
    // Fecho: provisório, a calibrar no piloto. O lado de trás depende de cinco trenas e o erro do
    // cruzamento cresce com o braço (h/L): régua na frente ≈ 16 mm, régua na lateral ≈ 26 mm com
    // releitura de 5 mm. Simulação com trena ±3 mm: nenhum falso pedido de releitura.
    const fech = numero(cfg.fechamento) > 0 ? numero(cfg.fechamento) : lim * (2 + 2 * c.h / c.L);
    const m = {};
    for (const k of ['ref', 'ladoA', 'ladoO', 'diagA', 'diagO', 'oposto']) m[k] = numero(med[k]);
    const base = { regua: c.regua, A: c.A, O: c.O, Ma: c.Ma, Mo: c.Mo, semTolerancia: t === null, cantos: [], linhas: [] };
    if (Object.values(m).some((v) => v === null)) return { ...base, estado: 'faltando', motivo: 'Falta medir alguma das seis trenas.' };
    if (Object.values(m).some((v) => v <= 0)) return { ...base, estado: 'parar', motivo: 'Há medida zero ou negativa.' };

    // 1) A régua primeiro: se o comprimento não bate, os cruzamentos de remarcação ficam errados.
    const difRegua = m.ref - c.L;
    if (Math.abs(difRegua) > lim) {
      const ideal = cantosDaCasa(pr);
      const u = { x: (ideal[c.O].x - ideal[c.A].x) / c.L, y: (ideal[c.O].y - ideal[c.A].y) / c.L };
      const mov = { x: -difRegua * u.x, y: -difRegua * u.y };
      return {
        ...base, estado: 'acertar-regua', difRegua,
        motivo: `A régua está ${(Math.abs(difRegua) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} cm ${difRegua > 0 ? 'mais comprida' : 'mais curta'} que o projeto.`,
        ordem: `Acerte o ${c.O} antes de tudo: do ${c.A}, puxe ${c.L.toFixed(3).replace('.', ',')} m sobre a linha ${c.linhaRegua} e remarque o ${c.O} (${frasesDirecao(pr, mov).join(' e ')}). Depois meça as seis trenas de novo.`,
      };
    }

    // 2) Onde cada canto de trás está hoje (cruzamento de duas trenas, do lado de dentro).
    const I = cantosDaCasa(pr);
    const A = I[c.A];
    const u = { x: (I[c.O].x - A.x) / c.L, y: (I[c.O].y - A.y) / c.L };
    const O = { x: A.x + u.x * m.ref, y: A.y + u.y * m.ref };
    const ladoDe = (q) => u.x * (q.y - A.y) - u.y * (q.x - A.x);
    const dentro = (sols, ideal) => sols.find((q) => Math.sign(ladoDe(q)) === Math.sign(ladoDe(ideal))) || null;
    const Ma = dentro(cruzamentos(A, m.ladoA, O, m.diagO), I[c.Ma]);
    const Mo = dentro(cruzamentos(O, m.ladoO, A, m.diagA), I[c.Mo]);
    if (!Ma || !Mo) {
      const par = !Ma ? [`${c.A} → ${c.Ma}`, `${c.O} → ${c.Ma}`] : [`${c.O} → ${c.Mo}`, `${c.A} → ${c.Mo}`];
      return { ...base, estado: 'parar', par, motivo: `As trenas ${par[0]} e ${par[1]} não se cruzam com a régua medida. Reconfira esse par.` };
    }

    // 3) Fecho: o lado de trás medido tem de bater com o que as outras cinco indicam.
    const previsto = dist(Ma, Mo), difFecho = m.oposto - previsto;
    if (Math.abs(difFecho) > fech) {
      return {
        ...base, estado: 'reler', difFecho, previsto,
        motivo: `As seis trenas não fecham entre si: o lado de trás deu ${m.oposto.toFixed(3).replace('.', ',')} m e as outras cinco indicam ${previsto.toFixed(3).replace('.', ',')} m. Alguma leitura está errada. Releia o lado de trás e as duas diagonais antes de mexer em qualquer canto.`,
        par: [`${c.Ma} → ${c.Mo}`, `${c.A} → ${c.Mo}`, `${c.O} → ${c.Ma}`],
      };
    }

    // 4) Ordem por canto.
    const cantos = [[c.Ma, Ma, { de: c.A, dist: c.h }, { de: c.O, dist: c.D }], [c.Mo, Mo, { de: c.O, dist: c.h }, { de: c.A, dist: c.D }]]
      .map(([nome, atual, lado, diag]) => {
        const d = { x: I[nome].x - atual.x, y: I[nome].y - atual.y };
        const tam = Math.hypot(d.x, d.y);
        const status = t === null ? NAO : tam <= t + 1e-12 ? OK : FORA;
        const partes = frasesDirecao(pr, d);
        return {
          nome, d, tamanho: tam, status, mexer: status !== OK && tam >= MIN_MOVER,
          frase: status === OK ? `${nome}: está dentro da tolerância. Não mexa.` : partes.length ? `${nome}: mover ${partes.join(' e ')}.` : `${nome}: no lugar.`,
          remarcar: { lado, diag, texto: `Solte o ${nome}. Puxe ${lado.dist.toFixed(3).replace('.', ',')} m do ${lado.de} e ${diag.dist.toFixed(3).replace('.', ',')} m do ${diag.de}. Onde as duas trenas se cruzam, do lado de dentro, é o ${nome} certo.` },
        };
      });

    // 5) Linhas a reesticar e quanto anda cada prego.
    const mov = {}; [c.A, c.O].forEach((k) => { mov[k] = { x: 0, y: 0 }; });
    cantos.forEach((k) => { mov[k.nome] = k.mexer ? k.d : { x: 0, y: 0 }; });
    const sarr = (cfg && cfg.sarrafos) || {};
    const linhas = [[c.A, c.Ma], [c.O, c.Mo], [c.Ma, c.Mo]].map(([P, Q]) => {
      const ln = linhaEntre(pr, P, Q);
      const perp = (v) => (ln.vertical ? v.x : v.y); // só o que é de través à linha mexe nela
      const dP = perp(mov[P]), dQ = perp(mov[Q]);
      if (Math.abs(dP) < MIN_MOVER && Math.abs(dQ) < MIN_MOVER) return null;
      const prego = (sNome, dEsta, dOutra) => {
        const g = numero(sarr[sNome]);
        const quem = NOME_SARRAFO[sNome];
        if (g === null || g < 0) return { sarrafo: sNome, desloc: null, frase: `Prego no ${quem}: afastamento do sarrafo não informado. Mova o prego até a linha passar no canto remarcado.` };
        const v = dEsta + (dEsta - dOutra) * g / ln.L;
        if (Math.abs(v) < MIN_MOVER) return { sarrafo: sNome, desloc: v, frase: `Prego no ${quem}: não mexe.` };
        const dir = frasesDirecao(pr, ln.vertical ? { x: v, y: 0 } : { x: 0, y: v });
        return { sarrafo: sNome, desloc: v, frase: `Prego no ${quem}: mover ${dir.join('')}.` };
      };
      return { eixo: ln.eixo, P, Q, vertical: ln.vertical, pregos: [prego(ln.sP, dP, dQ), prego(ln.sQ, dQ, dP)] };
    }).filter(Boolean);

    const algumMexer = cantos.some((k) => k.mexer);
    const estado = t === null ? 'sem-tolerancia' : algumMexer ? 'mexer' : 'ok';
    const itens = [
      { id: 'regua', nome: `Régua ${c.A} → ${c.O}`, dif: difRegua, status: avaliar(difRegua, t) },
      ...cantos.map((k) => ({ id: k.nome, nome: `Canto ${k.nome} (quanto está fora)`, dif: k.tamanho, status: k.status })),
      { id: 'fecho', nome: `Lado de trás ${c.Ma} → ${c.Mo} (fecho)`, dif: difFecho, status: avaliar(difFecho, t) },
    ];
    return { ...base, estado, difRegua, difFecho, previsto, cantos, linhas, esquadro: { status: juntar(itens), semTolerancia: t === null, itens } };
  }

  function veredito(esq, pos) {
    return { podeSeguir: esq.status === OK && pos.status === OK };
  }

  return {
    OK, FORA, NAO, PARAR, LIMITE_RELEITURA_PADRAO,
    numero, lerCotas, lerNomes, montarProjeto, conciliar, cruzamentos, cruzarDentro, ordens,
    conferirEsquadro, conferirPosicao, veredito,
    configRegua, trenasCorrigir, corrigir, cantosDaCasa,
  };
});
