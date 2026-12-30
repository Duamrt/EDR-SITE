/* Ligacao do passeio com o site, por fora do motor (giro.js fica como veio).
   - endereco acompanha o comodo e a planta; Voltar com a planta aberta volta ao ambiente
   - teclado nao mexe na foto escondida enquanto a planta esta aberta
   - endereco com % quebrado nao trava o passeio
   - WhatsApp com o nome da casa e botao de enviar o link proprio da casa (/casa/<nome>/)
   - som mais alto no celular e tocando mesmo com o iPhone no silencioso
   Carrega ANTES do giro.js: o ouvinte de hashchange daqui precisa rodar antes do dele. */
(()=>{'use strict';
const $=s=>document.querySelector(s),WPP='5587981713987';

// medição no Google Analytics: casa, cômodo, planta e tempo no passeio (nada pessoal).
// Dentro da página inicial usa o Analytics dela; aberto sozinho, carrega o próprio.
const mede=(()=>{
 try{if(parent!==self&&typeof parent.gtag==='function'){const pg=parent.gtag;return(n,p)=>{try{pg('event',n,Object.assign({modo:'no_topo',transport_type:'beacon'},p))}catch(_){}}}}catch(_){}
 self.dataLayer=self.dataLayer||[];if(typeof self.gtag!=='function')self.gtag=function(){dataLayer.push(arguments)};
 const sc=document.createElement('script');sc.async=true;sc.src='https://www.googletagmanager.com/gtag/js?id=G-G59WQ0F641';document.head.appendChild(sc);
 gtag('js',new Date());gtag('config','G-G59WQ0F641');
 return(n,p)=>{try{gtag('event',n,Object.assign({modo:'pagina',transport_type:'beacon'},p))}catch(_){}}})();
let passoPlanta=null; // a entrada atual do historico e a da planta? guarda o ambiente que ficou embaixo dela ('' se nao se sabe)

addEventListener('hashchange',e=>{
 try{decodeURIComponent(location.hash)}catch(_){history.replaceState(null,'',location.pathname+location.search)}
 passoPlanta=location.hash.endsWith('-planta')?(history.state&&history.state.antes)||'':null});
try{decodeURIComponent(location.hash)}catch(_){history.replaceState(null,'',location.pathname+location.search)}

// som: dentro de casa o motor toca baixinho demais para alto-falante de celular, e o iPhone no modo silencioso corta o som da pagina.
// Por fora do motor: pede ao iPhone para tratar como midia (toca mesmo no silencioso) e passa a saida por um ganho com limitador, sem estourar.
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(_){}
const AC=self.AudioContext||self.webkitAudioContext;
if(AC){class Alto extends AC{constructor(...a){super(...a);const g=this.createGain(),c=this.createDynamicsCompressor();g.gain.value=2.5;c.threshold.value=-12;c.knee.value=6;c.ratio.value=10;c.attack.value=.004;c.release.value=.25;g.connect(c);c.connect(super.destination);this.edrAlto=g}get destination(){return this.edrAlto||super.destination}}
 self.AudioContext=Alto;if(self.webkitAudioContext)self.webkitAudioContext=Alto}

// quem tocou no alto-falante na versao anterior pode ter desligado o som sem querer (ele so comecava depois do primeiro toque):
// limpa essa escolha uma unica vez
try{if(!localStorage.getItem('edr-som-v2')){if(localStorage.getItem('edr-som')==='nao')localStorage.removeItem('edr-som');localStorage.setItem('edr-som-v2','1')}}catch(_){}

// WhatsApp com o nome da casa aberta (mesmo numero dos cartoes do site)
const wpp=$('#wpp'),nome=$('#nome'),casaAberta=()=>nome.textContent.trim();
const poeWpp=()=>{const n=casaAberta();wpp.href='https://wa.me/'+WPP+'?text='+encodeURIComponent(n?`Olá! Fiz o passeio 360° da casa ${n} no site da EDR e quero saber mais.`:'Olá! Vim pelo passeio 360° das casas EDR e quero saber mais.')};
poeWpp();new MutationObserver(poeWpp).observe(nome,{childList:true,characterData:true,subtree:true});wpp.addEventListener('click',poeWpp);
const casaId=()=>{const m=/^#([a-z]+)/.exec(location.hash);return m?m[1]:'nenhuma'};
wpp.addEventListener('click',()=>mede('contato_whatsapp',{event_category:'conversao',event_label:'WhatsApp do passeio',casa:casaId(),local:'passeio'}));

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
  if(ab){tela.tabIndex=-1;if(!C)return;const h='#'+C.id+'-planta';if(location.hash!==h){const antes=daCasa();troca(antes);history.pushState({planta:true,antes},'',h);passoPlanta=antes}else if(passoPlanta===null)passoPlanta='';return}
  tela.tabIndex=0;if(!C||passoPlanta===null)return; // fechou pelo Voltar: o endereco ja e o do ambiente
  // fechou pelo botao, pelo Esc ou entrando num comodo (o motor ja trocou o endereco para #casa)
  const agora=daCasa(),antes=passoPlanta;passoPlanta=null;
  if(antes&&antes===agora){history.back()} // mesmo ambiente de antes: desfaz o passo da planta, sem deixar entrada repetida
  else troca(agora)}).observe(pas,{attributes:true,attributeFilter:['class']});

 // endereco so com a casa (#thiago) ou com ambiente que nao existe: vai para a fachada, como ao recarregar a pagina
 addEventListener('hashchange',()=>{const C=G.C;if(!C)return;let h=location.hash.slice(1);try{h=decodeURIComponent(h)}catch(_){return}const[c,p]=h.split('-');if(c!==C.id||p==='planta'||G.P.some(q=>q.id===p))return;
  G.E.gira=false;if(G.PL.aberta){if(!G.PL.indo)G.entra(0)}else{G.vai(0,true);troca(daCasa())}});

 // iPhone so libera o som em toque completo: acorda tambem no fim do toque e no clique
 for(const k of['touchend','click'])addEventListener(k,()=>G.SOM.acorda(),{capture:true,passive:true});
 // o alto-falante aparece ligado, mas o som so comeca no primeiro toque: enquanto ainda nao tocou nada,
 // tocar no alto-falante liga o som em vez de desligar (e salvar "sem som" por engano)
 addEventListener('click',e=>{if(!e.target.closest||!e.target.closest('#som'))return;const s=G.SOM.estado;if(s.quer&&!s.vivo){e.stopPropagation();G.SOM.acorda();G.SOM.busca()}},true);

 // com a planta aberta, setas e Enter nao giram nem andam na foto escondida por baixo
 addEventListener('keydown',e=>{if(G.PL.aberta&&e.target===tela&&/^(Arrow(Left|Right|Up|Down)|Enter| )$/.test(e.key))e.stopPropagation()},true);

 // enviar o link proprio da casa aberta (mostra a fachada da casa no WhatsApp)
 const avisa=t=>{dica.textContent=t;dica.classList.remove('fim');clearTimeout(avisa.t);avisa.t=setTimeout(()=>dica.classList.add('fim'),4500)};
 $('#enviar').addEventListener('click',async()=>{const C=G.C,n=casaAberta(),url=location.origin+(C?'/casa/'+C.id+'/':'/passeio/');
  const d={title:n?`Casa ${n} — EDR Engenharia`:'Casas EDR em foto 360°',text:n?`Entre na casa ${n} da EDR em foto 360°:`:'Conheça as casas da EDR em foto 360°:',url};
  if(navigator.share){try{await navigator.share(d);return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);avisa('Link copiado. Cole no WhatsApp para enviar.')}
  catch(_){open('https://wa.me/?text='+encodeURIComponent(d.text+' '+url),'_blank','noopener')}});
 $('#enviar').addEventListener('click',()=>{const C=G.C;mede('passeio_compartilhar',{casa:C?C.id:'nenhuma'})});

 // medição: casa e cômodo visitados, planta aberta e tempo em cada casa
 let casaV='',pontoV='',tempo={};
 const manda=()=>{for(const c in tempo)if(tempo[c]>=3)mede('passeio_tempo',{casa:c,segundos:tempo[c]});tempo={}};
 const olha=()=>{const C=G.C,h=daCasa();if(!C||!h)return;const p=h.slice(C.id.length+2);
  if(C.id!==casaV){if(casaV)manda();casaV=C.id;pontoV='';mede('passeio_casa',{casa:C.id,ponto:p})}
  if(p&&p!==pontoV){pontoV=p;mede('passeio_comodo',{casa:C.id,comodo:p})}};
 new MutationObserver(()=>setTimeout(olha,0)).observe(locais,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
 let plV=false;new MutationObserver(()=>{const ab=pas.classList.contains('naplanta');if(ab&&!plV&&G.C)mede('passeio_planta',{casa:G.C.id});plV=ab}).observe(pas,{attributes:true,attributeFilter:['class']});
 setInterval(()=>{olha();if(casaV&&!pas.hidden&&document.visibilityState==='visible')tempo[casaV]=(tempo[casaV]||0)+1},1000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')manda()});
 addEventListener('pagehide',manda);
});
})();
