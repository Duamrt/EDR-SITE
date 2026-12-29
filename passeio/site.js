/* Ligacao do passeio com o site, por fora do motor (giro.js fica como veio).
   - endereco acompanha o comodo e a planta; Voltar com a planta aberta volta ao ambiente
   - teclado nao mexe na foto escondida enquanto a planta esta aberta
   - endereco com % quebrado nao trava o passeio
   - WhatsApp com o nome da casa e botao de enviar o link proprio da casa (/casa/<nome>/)
   Carrega ANTES do giro.js: o ouvinte de hashchange daqui precisa rodar antes do dele. */
(()=>{'use strict';
const $=s=>document.querySelector(s),WPP='5587981713987';
let engole=null; // endereco de um Voltar feito por aqui, que o motor nao precisa tratar

addEventListener('hashchange',e=>{
 try{decodeURIComponent(location.hash)}catch(_){history.replaceState(null,'',location.pathname+location.search)}
 if(engole!==null&&location.hash===engole){engole=null;e.stopImmediatePropagation()}});
try{decodeURIComponent(location.hash)}catch(_){history.replaceState(null,'',location.pathname+location.search)}

// WhatsApp com o nome da casa aberta (mesmo numero dos cartoes do site)
const wpp=$('#wpp'),nome=$('#nome'),casaAberta=()=>nome.textContent.trim();
const poeWpp=()=>{const n=casaAberta();wpp.href='https://wa.me/'+WPP+'?text='+encodeURIComponent(n?`Olá! Fiz o passeio 360° da casa ${n} no site da EDR e quero saber mais.`:'Olá! Vim pelo passeio 360° das casas EDR e quero saber mais.')};
poeWpp();new MutationObserver(poeWpp).observe(nome,{childList:true,characterData:true,subtree:true});wpp.addEventListener('click',poeWpp);

// o resto depende do motor, que carrega logo depois deste arquivo
document.addEventListener('DOMContentLoaded',()=>{const G=self.GIRO;if(!G)return;
 const pas=$('#passeio'),tela=$('#tela'),locais=$('#locais'),dica=$('#dica');
 const daCasa=()=>{const C=G.C,P=G.P;if(!C||!P.length)return null;const i=[...locais.children].findIndex(b=>b.getAttribute('aria-pressed')==='true'),p=P[i>=0?i:G.E.k];return p?'#'+C.id+'-'+p.id:null};
 const troca=h=>{if(h&&location.hash!==h)history.replaceState(history.state,'',h)};

 // andar pela casa troca o endereco sem criar um passo a mais no Voltar
 new MutationObserver(()=>{if(!G.PL.aberta)troca(daCasa())}).observe(locais,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});

 // planta: abrir cria um passo no historico, entao Voltar fecha a planta e retorna ao ambiente de antes
 let naPlanta=false;
 new MutationObserver(()=>{const ab=pas.classList.contains('naplanta');if(ab===naPlanta)return;naPlanta=ab;const C=G.C;
  if(ab){tela.tabIndex=-1;if(!C)return;const h='#'+C.id+'-planta';if(location.hash!==h){const antes=daCasa();troca(antes);history.pushState({planta:true,antes},'',h)}return}
  tela.tabIndex=0;if(!C||!location.hash.endsWith('-planta'))return; // fechou pelo Voltar: o endereco ja e o do ambiente
  const agora=daCasa(),st=history.state;
  if(st&&st.planta&&st.antes===agora){engole=agora;history.back()} // mesmo ambiente de antes: desfaz o passo da planta
  else troca(agora)}).observe(pas,{attributes:true,attributeFilter:['class']});

 // endereco da mesma casa sem ambiente valido com a planta aberta: fecha a planta
 addEventListener('hashchange',()=>{const C=G.C;if(!C||!G.PL.aberta||G.PL.indo)return;const[c,p]=location.hash.slice(1).split('-');if(c===C.id&&p!=='planta'&&!G.P.some(q=>q.id===p))G.fechaPlanta()});

 // com a planta aberta, setas e Enter nao giram nem andam na foto escondida por baixo
 addEventListener('keydown',e=>{if(G.PL.aberta&&e.target===tela&&/^(Arrow(Left|Right|Up|Down)|Enter| )$/.test(e.key))e.stopPropagation()},true);

 // enviar o link proprio da casa aberta (mostra a fachada da casa no WhatsApp)
 const avisa=t=>{dica.textContent=t;dica.classList.remove('fim');clearTimeout(avisa.t);avisa.t=setTimeout(()=>dica.classList.add('fim'),4500)};
 $('#enviar').addEventListener('click',async()=>{const C=G.C,n=casaAberta(),url=location.origin+(C?'/casa/'+C.id+'/':'/passeio/');
  const d={title:n?`Casa ${n} — EDR Engenharia`:'Casas EDR em foto 360°',text:n?`Entre na casa ${n} da EDR em foto 360°:`:'Conheça as casas da EDR em foto 360°:',url};
  if(navigator.share){try{await navigator.share(d);return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);avisa('Link copiado. Cole no WhatsApp para enviar.')}
  catch(_){open('https://wa.me/?text='+encodeURIComponent(d.text+' '+url),'_blank','noopener')}});
});
})();
