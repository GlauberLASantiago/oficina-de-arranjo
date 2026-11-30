(()=> {
"use strict";
const el=id=>document.getElementById(id), uid=()=>crypto.randomUUID(), chave="oficina.arranjo.mapa.v1";
const criar=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
function lista(id,pares,valor){const e=typeof id==="string"?el(id):id;e.replaceChildren(...pares.map(([v,n])=>new Option(n,v)));e.value=String(valor)}
function nome(m){return m>=20?tecnicasMapa[m-20].codigo+" · "+tecnicasMapa[m-20].nome:({"-1":"Manter escrita","-2":"Fazer pausa",9:"Background melódico",11:"Melodia em solo",12:"Melodia em soli",13:"Ritmo automático · baixo",14:"Ritmo automático · bateria",15:"Acordes de piano/guitarra · conforme estilo",16:"Acordes de piano/guitarra · GL Groove Lab"})[m]||modos[m]}
function modelo(i,n,anterior,ideia=-1){
 const p=ideia>=0?montarRoteiro(i,ideia):montarModelo(i,n,[],-1);
 p.colunas.forEach(c=>c.uid=uid());
 if(ideia<0)p.trechos.forEach(t=>p.colunas.forEach((_,i)=>t.celulas[i]={modo:-2,padrao:0}));
 return {...p,ideia:ideia,estilo:ideia>=0 && anterior?.estilo && (ritmoPorNome(anterior.estilo)?.metro||"4/4")!=="4/4"?"":anterior?.estilo||"",formato:"oficina-de-arranjo",versao:1,projeto:uid(),titulo:anterior?.titulo||"Meu arranjo",modelo:modelosMapa[i].nome,compassos:n,melodia:anterior?.melodia??0,harmonia:anterior?.harmonia??0,voz:anterior?.voz??1,fonte:anterior?.fonte??0,cifras:anterior?.cifras||"",gravar:anterior?.gravar??true,aplicar:{secao:-1,instrumento:-1}};
}
let d=modelo(0,29),r=0,c=0,pendente=null,tempo,copiada=null;
function msg(t){el("estado").textContent=t;clearTimeout(tempo);tempo=setTimeout(()=>el("estado").textContent="",8000)}
function salvar(){try{localStorage.setItem(chave,JSON.stringify(d))}catch{msg("Não foi possível guardar o rascunho. Exporte o JSON para conservá-lo.")}}
function som(){if(!el("som").checked)return;try{const ctx=new AudioContext(),o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.frequency.value=520;g.gain.setValueAtTime(.04,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.08);o.start();o.stop(ctx.currentTime+.08);o.onended=()=>ctx.close()}catch{}}
try{const raw=localStorage.getItem(chave);if(raw)d=verificarMapa(JSON.parse(raw));el("som").checked=localStorage.getItem("edutec.efeitos")==="true"}catch{msg("O rascunho guardado não pôde ser lido. Você pode abrir um JSON.")}
const cel=(ri,ci)=>d.trechos[ri].celulas[ci]||{modo:-2,padrao:0};
function grade(){
 const tab=el("grade");tab.replaceChildren();const tr=tab.createTHead().insertRow();tr.append(criar("th","Instrumento"));
 for(const s of d.trechos){const th=criar("th",s.nome);th.append(criar("small","c. "+s.de+"–"+s.ate));tr.append(th)}
 const corpo=tab.createTBody();d.colunas.forEach((ins,ci)=>{const row=corpo.insertRow();row.append(criar("th",ins.nome));d.trechos.forEach((s,ri)=>{
 const v=celulaComEstilo(d,ins,cel(ri,ci)),b=criar("button",v.modo>=20?tecnicasMapa[v.modo-20].codigo:nome(v.modo));const pat=opcoesDoMapa(v.modo);
 if(v.modo>=0)b.append(criar("small",pat.length>1?pat[v.padrao]:tecnicasMapa[v.modo-20]?.nome||pat[0]));
 b.dataset.celula="true";b.dataset.fam=tecnicasMapa[v.modo-20]?.familia||([4,5,13,14].includes(v.modo)?"base":"");b.setAttribute("aria-pressed",ri===r&&ci===c);b.setAttribute("aria-label",ins.nome+", "+s.nome+", "+nome(v.modo)+", "+pat[v.padrao]);b.onclick=()=>{el("grade").querySelector('[aria-pressed=true]')?.setAttribute("aria-pressed","false");b.setAttribute("aria-pressed","true");r=ri;c=ci;inspetor();if(innerWidth<851)el("inspetor").scrollIntoView({block:"center"})};row.insertCell().append(b);
 })})
}
function inspetor(){const v=cel(r,c),inst=d.colunas[c],t=tecnicasMapa[v.modo-20];el("alvo").textContent=inst.nome+" / "+d.trechos[r].nome;
 const herda=!!d.estilo && modoDaBase(inst,v)>=0;el("rotProprio").hidden=!herda;el("proprio").checked=!!v.estiloProprio;
 lista("tecnica",modosDaPauta(inst.bateria).map(k=>[k,nome(k)]),v.modo);const op=opcoesDoMapa(v.modo);lista("padrao",op.map((n,i)=>[i,n]),v.padrao);el("rotPadrao").hidden=op.length<=1 || (herda && !v.estiloProprio);el("rotGrupo").hidden=!(t?.vozes>1);el("grupo").value=v.grupo||"";el("nota").value=v.nota||"";el("excluirInst").disabled=d.colunas.length<=1;el("excluirTrecho").disabled=d.trechos.length<=1;el("excluirInst").title="Excluir "+inst.nome;el("excluirTrecho").title="Excluir "+d.trechos[r].nome;el("ajuda").textContent=herda && !v.estiloProprio?"Esta célula usa a levada "+d.estilo+".":t?.vozes>1?"A voz 1 é a mais aguda. Use o mesmo nome de naipe nas células que formam o soli.":ajudaCamadas[v.modo]|| (v.modo===-1?"A escrita existente será preservada.":v.modo===-2?"A voz 1 receberá pausas neste trecho.":"A técnica escolhida será escrita na voz 1 da pauta de destino.");
}
function copiarCelula(){
 const origem=celulaComEstilo(d,d.colunas[c],cel(r,c));
 copiada=structuredClone(origem);
 // Preserve a levada mostrada ao copiar para outra célula.
 if(d.estilo && modoDaBase(d.colunas[c],origem)>=0) copiada.estiloProprio=true;
 el("colarCelula").disabled=false;
 msg("Célula copiada. Selecione o destino e cole.");
}
function colarCelula(){
 if(!copiada){msg("Copie uma célula primeiro.");return}
 if(!modosDaPauta(d.colunas[c].bateria).includes(copiada.modo)){
  msg("Esta técnica é incompatível com o instrumento de destino.");return;
 }
 atualizar(structuredClone(copiada));som();msg("Célula colada.");
}
el("copiarCelula").onclick=copiarCelula;
el("colarCelula").onclick=colarCelula;
el("grade").addEventListener("keydown",e=>{
 if(!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey)return;
 if(e.key.toLowerCase()==="c"){e.preventDefault();copiarCelula()}
 if(e.key.toLowerCase()==="v"){e.preventDefault();colarCelula();el("grade").querySelector('[aria-pressed=true]')?.focus()}
});
el("limparMapa").onclick=()=>{
 if(!confirm("Colocar todas as células em Fazer pausa e apagar suas anotações?"))return;
 d.trechos.forEach(t=>d.colunas.forEach((_,i)=>t.celulas[i]={modo:-2,padrao:0}));
 d.ideia=-1;d.aplicar={secao:-1,instrumento:-1};salvar();tela();som();msg("Mapa limpo. Todas as células estão em Fazer pausa.");
};
function atualizar(v){d.trechos[r].celulas[c]={...cel(r,c),...v};salvar();grade();inspetor()}
function campo(parent,tipo,valor,texto,fn){const l=criar("label",texto),i=criar("input");i.type=tipo;i.value=valor;if(tipo==="number")i.min="0";i.onchange=()=>fn(tipo==="number"?i.valueAsNumber:i.value);l.append(i);parent.append(l);return i}
function excluirInstrumento(i){
 if(d.colunas.length<=1){msg("Mantenha ao menos um instrumento no mapa.");return;}
 if(!confirm("Excluir "+d.colunas[i].nome+" e suas células do mapa?"))return;
 d.colunas.splice(i,1);
 for(const trecho of d.trechos){
  const novas={};
  Object.entries(trecho.celulas).forEach(([k,v])=>{if(+k!==i)novas[+k>i?+k-1:+k]=v});
  trecho.celulas=novas;
 }
 c=Math.min(c,d.colunas.length-1);d.aplicar.instrumento=-1;
 salvar();tela();som();
}
function excluirTrecho(i){
 if(d.trechos.length<=1){msg("Mantenha ao menos um trecho no mapa.");return;}
 if(!confirm("Excluir "+d.trechos[i].nome+" do mapa? Os demais trechos mantêm seus números de compasso."))return;
 d.trechos.splice(i,1);r=Math.min(r,d.trechos.length-1);
 d.aplicar={secao:-1,instrumento:-1};salvar();tela();som();
}
function botaoExcluir(parent,label,fn){
 const b=criar("button","Excluir");b.className="perigo";b.setAttribute("aria-label",label);b.onclick=fn;parent.append(b);
}
el("excluirInst").onclick=()=>excluirInstrumento(c);
el("excluirTrecho").onclick=()=>excluirTrecho(r);
function ajustarCompassos(){
 const n=el("compassos").valueAsNumber;
 if(!Number.isInteger(n)||n<1||n>9999){el("compassos").value=d.compassos;msg("Informe de 1 a 9999 compassos.");return;}
 if(n===d.compassos)return;
 if(n<d.compassos && !confirm("Reduzir para "+n+" compassos? Os trechos posteriores serão retirados e o último trecho será cortado nesse limite.")){
  el("compassos").value=d.compassos;return;
 }
 const selecionado=el("modelo").value,ideia=el("roteiro").value;
 if(n>d.compassos){
  const ultimo=d.trechos[d.trechos.length-1];
  ultimo.ate=n;
 }else{
  d.trechos=d.trechos.filter(t=>t.de<=n);
  d.trechos.forEach(t=>t.ate=Math.min(t.ate,n));
  if(!d.trechos.length)d.trechos=[{nome:"Trecho",de:1,ate:n,celulas:Object.fromEntries(d.colunas.map((_,i)=>[i,{modo:-2,padrao:0}]))}];
 }
 d.compassos=n;r=Math.min(r,d.trechos.length-1);
 d.aplicar={secao:-1,instrumento:-1};salvar();tela();
 el("modelo").value=selecionado;el("roteiro").value=ideia;
 descreverRoteiro();atualizarEstadoCarga();som();msg("Mapa ajustado para "+n+" compassos.");
}
function registros(){
 const ins=el("instrumentos"),sec=el("secoes");ins.replaceChildren();sec.replaceChildren();
 d.colunas.forEach((v,i)=>{const box=criar("div");box.className="registro";campo(box,"text",v.nome,"Nome",x=>{v.nome=x;salvar();tela()});campo(box,"number",v.pauta+1,"Destino",x=>{v.pauta=x-1;salvar()});if(d.colunas.length>1)botaoExcluir(box,"Excluir "+v.nome,()=>excluirInstrumento(i));ins.append(box)});
 d.trechos.forEach((v,i)=>{const box=criar("div");box.className="registro";for(const [k,t] of [["nome","Nome"],["de","Do"],["ate","Até"],["Caráter","Caráter"],["Dinâmica","Dinâmica"],["Levada / andamento","Levada"]])campo(box,["de","ate"].includes(k)?"number":"text",v[k]??"",t,x=>{v[k]=x;salvar();tela()});if(d.trechos.length>1)botaoExcluir(box,"Excluir "+v.nome,()=>excluirTrecho(i));sec.append(box)})
}
function escopo(){lista("escopo",[[-1,"Mapa inteiro"],...d.trechos.map((s,i)=>[i,s.nome+" · c. "+s.de+"–"+s.ate])],d.aplicar.secao);lista("umInst",[[-1,"Todos os instrumentos"],...d.colunas.map((s,i)=>[i,s.nome])],d.aplicar.instrumento);el("umInst").disabled=d.aplicar.secao<0}
el("estilo").onchange=e=>{d.estilo=e.target.value;salvar();grade();inspetor();som()};
el("proprio").onchange=e=>atualizar({estiloProprio:e.target.checked});
function atualizarEstadoCarga(){
 const modeloAtual=Math.max(0,modelosMapa.findIndex(m=>m.nome===d.modelo));
 const pendente=+el("modelo").value!==modeloAtual ||
     +el("roteiro").value!==(d.ideia??-1);
 el("carregar").classList.toggle("carga-pendente",pendente);
 el("carregar").textContent=pendente?"Carregar alterações":"Carregar formação";
 el("estadoCarga").textContent=pendente?
     "Seleção alterada. Clique em Carregar alterações para atualizar a grade.":
     "A grade corresponde à formação e à ideia selecionadas.";
}
el("modelo").onchange=atualizarEstadoCarga;
el("compassos").onchange=ajustarCompassos;
function tela(){if(!Number.isInteger(d.ideia)||d.ideia<0||d.ideia>=ideiasArranjo.length)d.ideia=-1;lista("roteiro",[[-1,"Mapa em pausa"],...ideiasArranjo.map((v,i)=>[i,v.nome])],d.ideia??-1);descreverRoteiro();numerarInstrumentos(d.colunas);lista("estilo",[["","Usar os padrões individuais do mapa"],...ritmos.map(v=>[v.nome,v.nome+" ("+(v.metro||"4/4")+")"])],d.estilo||"");d.aplicar??={secao:-1,instrumento:-1};el("titulo").value=d.titulo;el("compassos").value=d.compassos;lista("modelo",modelosMapa.map((m,i)=>[i,m.nome]),Math.max(0,modelosMapa.findIndex(m=>m.nome===d.modelo)));
 for(const k of ["melodia","harmonia"])el(k).value=d[k]+1;el("voz").value=d.voz;el("fonte").selectedIndex=d.fonte;el("cifras").value=d.cifras;el("gravar").checked=d.gravar;el("manual").hidden=!d.fonte;
 el("resumo").textContent=d.modelo+(d.ideia>=0?" · "+ideiasArranjo[d.ideia].nome:"")+" · "+d.colunas.length+" instrumentos · "+d.trechos.length+" trechos";grade();inspetor();registros();escopo();atualizarEstadoCarga()}
function modal(t,fn){el("dt").textContent=t;el("df").replaceChildren();pendente=fn;el("dlg").showModal();return el("df")}
el("dlg").onclose=()=>{if(el("dlg").returnValue==="ok"&&pendente){pendente();salvar();tela()}pendente=null};
el("novoInst").onclick=()=>{let sel=criar("select");sel.setAttribute("aria-label","Instrumento");lista(sel,Object.entries(instrumentosMapa).map(([k,v])=>[k,v[1]]),"fl");modal("Adicionar instrumento",()=>{const [id,nome]=instrumentosMapa[sel.value];d.colunas.push({uid:uid(),nome,id,bateria:id==="drumset",pauta:-1});c=d.colunas.length-1;d.trechos.forEach(t=>t.celulas[c]={modo:-2,padrao:0})}).append(sel)};
el("novoTrecho").onclick=()=>{const s=d.trechos[r];if(s.de>=s.ate){msg("Selecione um trecho com dois ou mais compassos para dividi-lo.");return}
 let pos,nom;const box=modal("Dividir "+s.nome,()=>{const split=pos.valueAsNumber;if(!Number.isInteger(split)||split<=s.de||split>s.ate){msg("O novo trecho deve começar dentro da seção.");return}const novo=structuredClone(s);novo.de=split;novo.nome=nom.value.trim()||"Trecho";s.ate=split-1;d.trechos.splice(++r,0,novo);d.aplicar={secao:-1,instrumento:-1}});nom=campo(box,"text","","Nome da nova seção",()=>{});pos=campo(box,"number",Math.floor((s.de+s.ate)/2)+1,"Compasso inicial",()=>{});pos.min=s.de+1;pos.max=s.ate};
function descreverRoteiro(){
 const ideia=+el("roteiro").value;
 el("descricaoRoteiro").textContent=ideia<0?"Comece com todas as células em Fazer pausa.":ideiasArranjo[ideia].descricao+" Roteiro inicial de 48 compassos. Você pode ajustar a quantidade depois de carregar. A dinâmica e o caráter são indicações de planejamento.";

}
el("roteiro").onchange=()=>{descreverRoteiro();atualizarEstadoCarga()};
el("carregar").onclick=()=>{const n=+el("roteiro").value>=0?48:el("compassos").valueAsNumber;if(!Number.isInteger(n)||n<1||n>9999){msg("Informe de 1 a 9999 compassos.");return}if(!confirm("Substituir a grade em edição pela formação selecionada?"))return;d=modelo(+el("modelo").value,n,d,+el("roteiro").value);r=c=0;salvar();tela();som()};
el("tecnica").onchange=e=>atualizar({modo:+e.target.value,padrao:0});el("padrao").onchange=e=>atualizar({padrao:+e.target.value});for(const k of ["grupo","nota"])el(k).oninput=e=>{d.trechos[r].celulas[c]={...cel(r,c),[k]:e.target.value};salvar()};
el("escopo").onchange=e=>{d.aplicar={secao:+e.target.value,instrumento:-1};escopo();salvar()};el("umInst").onchange=e=>{d.aplicar.instrumento=+e.target.value;salvar()};
for(const k of ["melodia","harmonia","voz","titulo","cifras","fonte","gravar"])el(k).onchange=e=>{const i=e.target;d[k]=k==="gravar"?i.checked:k==="fonte"?i.selectedIndex:k==="titulo"||k==="cifras"?i.value:i.valueAsNumber-(["melodia","harmonia"].includes(k)?1:0);el("manual").hidden=!d.fonte;salvar()};
el("som").onchange=()=>{localStorage.setItem("edutec.efeitos",el("som").checked);som()};
function exportar(){try{verificarMapa(d);const u=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));const a=criar("a");a.href=u;a.download=(d.titulo.replace(/[^\p{L}\p{N} -]/gu,"").trim()||"mapa")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);salvar();som();msg("Mapa exportado. Abra o JSON no plugin do MuseScore.")}catch(err){msg(err.message)}}
el("exportar").onclick=el("exportarFim").onclick=exportar;el("abrir").onclick=()=>el("arquivo").click();el("arquivo").onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const novo=verificarMapa(JSON.parse((await f.text()).replace(/^\uFEFF/,"")));if(!confirm("Abrir este mapa no lugar do rascunho atual?"))return;d=novo;r=c=0;salvar();tela();msg("Mapa aberto.")}catch(err){msg("Não foi possível abrir o mapa. "+err.message)}finally{e.target.value=""}};
tela();
})();
