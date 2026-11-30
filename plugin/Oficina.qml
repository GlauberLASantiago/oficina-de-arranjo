import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import MuseScore 3.0
import "Musica.js" as Musica

MuseScore {
    id: oficina
    title: "Oficina de arranjo GL (Groove Lab)"
    description: "Importe o mapa da Oficina de arranjo GL (Groove Lab) e escreva os instrumentos na partitura."
    version: "4.4.0"
    categoryCode: "composing-arranging-tools"
    pluginType: "dialog"
    requiresScore: true

    width: 540
    height: 470
    property var mapa: null
    property var destinos: []
    property int pautaBackground: -1
    property string aviso: ""
    property bool pronto: false
    property string avisoAdaptacao: ""
    onRun: { aviso="Abra o mapa JSON exportado pelo site para conferir os destinos." }
    function parteDaPauta(indice) {
        for(var i=0;i<curScore.parts.length;i++) {
            var parte=curScore.parts[i]
            if(parte.startTrack<=indice*4 && indice*4<parte.endTrack) return parte
        }
        throw Error("Selecione uma pauta de destino disponível na lista.")
    }
    // Intervalo no círculo de quintas entre a escrita da pauta e o som real.
    function deslocamento(staff,tick) {
        if(curScore.style.value("concertPitch")) return 0
        var intervalo=curScore.staves[staff].transpose(fraction(tick,division*4))
        return 7*intervalo.chromatic-12*intervalo.diatonic
    }
    TextEdit { id:leitor; visible:false; textFormat:TextEdit.PlainText }
    property string nomeTemporario: "oficina-"+Date.now()+"-"+Math.random().toString(36).slice(2)+".musicxml"
    function cifrasPersistidas() {
        // Algumas cifras importadas expõem apenas a estrutura nativa, com text vazio.
        // A pasta do plugin é local e gravável na instalação pessoal.
        var url=Qt.resolvedUrl(".").toString().replace(/\/$/,"")
        var pasta=decodeURIComponent(url.replace(/^file:\/\//,"")).replace(/^\/([A-Za-z]:)/,"$1")
        var caminho=pasta+"/"+nomeTemporario
        try {
            if(!writeScore(curScore,caminho,"musicxml")) throw Error("Falha na leitura da cópia temporária da partitura.")
            leitor.textDocument.source=url+"/"+nomeTemporario
            if(leitor.text.indexOf("<score-partwise")<0) throw Error("Falha ao ler a exportação MusicXML.")
            return Musica.simbolosXML(leitor.text,division)
        } finally {
            if(leitor.textDocument.source.toString()) {
                leitor.clear()
                leitor.textDocument.save()
                leitor.textDocument.source=""
            }
        }
    }
    function lerMetro(m,esperado,n) {
        var metro=m.timesigNominal.numerator+"/"+m.timesigNominal.denominator
        var tamanho=m.ticks.ticks/(division/2)
        if(tamanho<=0 || tamanho>Musica.tamanhoMetro(metro))
            throw Error("O padrão é em "+esperado+". Confira a fórmula e a duração do compasso "+n+".")
        return tamanho
    }
    function cifrasDoTrecho(staff,manual,esperado,inicioTrecho,fimTrecho) {
        var primeiro=inicioTrecho, ultimo=fimTrecho
        var vigente=null, barras=[], inserir=[], progressao=manual ? Musica.progressao(oficina.mapa.cifras,true) : []
        var mapa=null, avisos=[]
        function interpretarNome(nome,n,anterior){
            var r=Musica.interpretarCifra(nome||"",anterior)
            if(r.aviso) avisos.push("Compasso "+n+": "+r.aviso)
            return r
        }
        function interpretar(h,tick,inicio,n,anterior,ordem) {
            var nome=h.text
            try {
                if(!nome) {
                    if(!mapa) mapa=cifrasPersistidas()
                    var parte=0
                    while(parte+1<curScore.parts.length && curScore.parts[parte+1].startTrack<=staff*4) parte++
                    var chave=[parte,n,staff-curScore.parts[parte].startTrack/4+1,tick-inicio].join("/")
                    var todas=mapa["_todas/"+chave]
                    nome=todas?todas[ordem||0]:mapa[chave]
                }
                var delta=h.text ? deslocamento(staff,tick) : 0
                var anteriorEscrito=anterior ? Musica.acorde(Musica.nomeAcorde(anterior,-delta)) : null
                var r=interpretarNome(nome,n,anteriorEscrito)
                return {a:delta ? Musica.acorde(Musica.nomeAcorde(r.a,delta)) : r.a, estimado:!!r.aviso}
            } catch(err) {throw Error("Compasso "+n+", cifra “"+(nome||"?")+"”: "+err.message)}
        }
        var precedente=null
        var m=curScore.firstMeasure
        for(var n=1;n<=ultimo;n++,m=m.nextMeasure) {
            var inicio=m.tick.ticks, existentes={}, grade=[]
            var tamanho=n>=primeiro ? lerMetro(m,esperado,n) : 0
            for(var seg=m.firstSegment;seg;seg=seg.nextInMeasure) {
                for(var j=0;j<seg.annotations.length;j++) {
                    var h=seg.annotations[j]
                    if(h.type!==Element.HARMONY || Math.floor(h.track/4)!==staff) continue
                    if(n<primeiro && manual) continue
                    var slot=(seg.tick-inicio)/(division/2)
                    if(n>=primeiro && (slot<0 || slot>=tamanho)) {avisos.push("Compasso "+n+": cifra fora da duração real; posição aproximada.");slot=Math.max(0,Math.min(Math.ceil(tamanho)-1,slot))}
                    if(slot%1){avisos.push("Compasso "+n+": cifra entre colcheias; leitura aproximada na grade.");slot=Math.floor(slot)}
                    if(n<primeiro){precedente={simbolo:h,tick:seg.tick,inicio:inicio,n:n}; continue}
                    if(!existentes[slot]) existentes[slot]=[]
                    existentes[slot].push({h:h,tick:seg.tick,ordem:existentes[slot].length})
                }
            }
            if(n<primeiro) continue
            var posicoes=Object.keys(existentes).map(Number).sort(function(a,b){return a-b}),distribuidos={}
            posicoes.forEach(function(pos,idx){
                var itens=existentes[pos],fim=idx+1<posicoes.length?posicoes[idx+1]:tamanho
                if(itens.length>1) avisos.push("Compasso "+n+": "+itens.length+" cifras sobrepostas na importação; distribuídas igualmente até a próxima posição (estimativa).")
                itens.forEach(function(item,j){var alvo=Math.floor(pos+(fim-pos)*j/itens.length);distribuidos[alvo]=item})
            })
            existentes=distribuidos
            var simbolos=manual ? progressao[(n-(inicioTrecho ? 1 : primeiro))%progressao.length] : []
            if(manual && tamanho%simbolos.length!==0) throw Error("Distribua igualmente as cifras do compasso "+n+" na grade de colcheias.")
            for(var s=0;s<tamanho;s++) {
                if(!vigente && precedente && !manual && !existentes[s]) vigente=interpretar(precedente.simbolo,precedente.tick,precedente.inicio,precedente.n,null).a
                var anterior=existentes[s] ? interpretar(existentes[s].h,existentes[s].tick,inicio,n,vigente,existentes[s].ordem) : null
                if(!manual) {
                    if(anterior) vigente=anterior.a
                    if(!vigente) {vigente=Musica.acorde("C"); avisos.push("Compasso "+n+": sem cifra inicial; referência provisória C.")}
                } else {
                    var passo=tamanho/simbolos.length
                    if(s%passo===0){
                        var r=interpretarNome(simbolos[s/passo],n,vigente)
                        vigente=r.a
                    }
                    if((oficina.mapa.gravar) && anterior && !anterior.estimado && !r.aviso && Musica.nomeAcorde(anterior.a,0)!==Musica.nomeAcorde(vigente,0))
                        throw Error("A cifra digitada conflita com a cifra existente no compasso "+n+". Confira a progressão.")
                    if((oficina.mapa.gravar) && s%passo===0 && !anterior && !r.aviso) inserir.push({tick:inicio+s*division/2,a:vigente,staff:staff})
                }
                grade.push(vigente)
            }
            while(grade.length<Musica.tamanhoMetro(m.timesigNominal.numerator+"/"+m.timesigNominal.denominator)) grade.push(vigente)
            barras.push(grade)
        }
        return {barras:barras,inserir:inserir,avisos:avisos}
    }
    function gravarCifras(lista) {
        var c=curScore.newCursor()
        for(var i=0;i<lista.length;i++) {
            var item=lista[i]
            c.track=item.staff*4
            c.rewindToFraction(fraction(item.tick,division*4))
            if(!c.segment || c.tick!==item.tick) throw Error("Não foi possível posicionar a cifra.")
            var h=item.h || newElement(Element.HARMONY)
            if(!item.h) c.add(h)
            h.text=Musica.nomeAcorde(item.a,-deslocamento(item.staff,item.tick))
        }
    }

    function preparar(modo,tipo,conjunto,harmonia,automatico,ritmo,celula) {
        var dest=celula.pauta>=0 ? 0 : 1, staffDestino=celula.pauta
        var primeiro=celula.de, ultimo=celula.ate
        var acordes=harmonia.barras
        if(primeiro>ultimo) throw Error("O último compasso deve vir depois do primeiro.")
        var alvo=staffDestino*4
        var tecnica=Musica.tecnicasMapa[modo-20]
        var usarBackground=pautaBackground>=0 && (modo===9 || (tecnica && tecnica.familia==="bgm"))
        var lerLinha=usarBackground || (tecnica && tecnica.familia==="mel")
        var fonte=usarBackground ? pautaBackground*4 : mapa.melodia*4+mapa.voz-1
        if(!conjunto && dest===0 && fonte===alvo && (modo===0 || modo===3 || modo===9)) throw Error("A melodia e o resultado precisam ocupar vozes diferentes.")
        var parteAlvo=!conjunto && dest===0 ? parteDaPauta(staffDestino) : null
        if(parteAlvo && parteAlvo.hasDrumStaff !== (modo===5 || !!(celula && celula.bateria)))
            throw Error("Confira o destino. A bateria usa pauta de percussão e as linhas melódicas usam pauta de notas.")
        var compassosAjustados=[]
        var comp=curScore.firstMeasure, plano=[], ataques=0, temFonte=false, memoria={permitirOitava:ajustarRegistro.checked,ultima:67,frase:0,sobMelodia:conjunto,naipe:false}
        if(celula && celula.limitesSoli){memoria.naipe=true;memoria.limites=celula.limitesSoli}
        for(var n=1;n<=ultimo;n++,comp=comp.nextMeasure) {
            if(n<primeiro) continue
            var inicio=comp.tick.ticks, unidade=division/2
            var metroAtual=comp.timesigNominal.numerator+"/"+comp.timesigNominal.denominator
            var ritmoAtual=ritmo?Musica.adaptarRitmo(ritmo,metroAtual):null
            var tamanho=lerMetro(comp,metroAtual,n)
            var substituir=false, grade=[], solo=[]
            for(var k=0;k<Musica.tamanhoMetro(metroAtual);k++) grade.push({ocupado:false,ataque:false,altura:0})
            for(var seg=comp.firstSegment;seg;seg=seg.nextInMeasure) {
                var el=seg.elementAt(fonte)
                if((modo===0 || modo===3 || modo===9 || modo===11 || modo===12 || lerLinha || conjunto) && el && el.type===Element.CHORD) {
                    temFonte=true
                    var ini=(seg.tick-inicio)/unidade, fim=ini+el.actualDuration.ticks/unidade
                    if((modo===3 || modo===11 || modo===12) && (ini%1 || fim%1)) throw Error("No compasso "+n+", este padrão requer notas alinhadas a colcheias.")
                    if(modo===11 || lerLinha) solo.push({s:ini,d:fim-ini,p:[el.upNote.pitch+(lerLinha ? 0 : [0,12,-12][tipo])],tpc:[el.upNote.tpc1]})
                    for(var x=Math.max(0,Math.floor(ini));x<Math.min(tamanho,Math.ceil(fim));x++)
                        grade[x]={ocupado:true,ataque:x===ini,altura:el.upNote.pitch,tpc:el.upNote.tpc1}
                }
                if(!conjunto && dest===0 && seg.segmentType===Segment.ChordRest) {
                    var existente=seg.elementAt(alvo)
                    if(existente && (existente.type!==Element.REST || existente.tuplet || existente.lyrics.length || existente.actualDuration.ticks!==comp.ticks.ticks)) {
                        substituir=true
                    }
                }
            }
            var i=n-primeiro, atual=acordes[i%acordes.length], seguinte=acordes[Math.min(i+1,acordes.length-1)][0]
            memoria.oitavaAjustada=false
            var eventos
            try {
                if(modo===15 || modo===16) eventos=Musica.acompanhamentoAcordes(tipo,atual,i,celula.id,memoria,modo===15?ritmoAtual:null)
                else if(modo===9 && usarBackground) eventos=solo
                else if(tecnica) eventos=Musica.eventosTecnica(tecnica,tipo,atual,solo,memoria,celula.bateria,
                    /bass|contrabass|tuba/.test(celula.id),/piano|guitar|harp|vibraphone/.test(celula.id),usarBackground)
                else if(modo===11) eventos=solo
                else if(modo===12) {
                    var tamanhoBloco=tipo<2 ? 2 : tipo<5 ? 3 : 4
                    var numero=tipo-(tipo<2 ? 0 : tipo<5 ? 2 : 5)
                    eventos=Musica.compor(3,tamanhoBloco===2 ? 2 : tamanhoBloco===3 ? 0 : 3,atual,seguinte,grade,0,memoria)
                    eventos.forEach(function(ev){var v=ev.p.length-1-numero;ev.p=[ev.p[v]];ev.tpc=[ev.tpc[v]]})
                } else eventos=ritmoAtual ? Musica.tocarLevada(modo,ritmoAtual,atual,i) : Musica.compor(modo,tipo,atual,seguinte,grade,0,memoria)} catch(err) {throw Error("Compasso "+n+": "+err.message)}
            eventos=eventos.filter(function(e){return e.s<tamanho}).map(function(e){return Object.assign({},e,{d:Math.min(e.d,tamanho-e.s)})})
            for(var j=0;j<eventos.length;j++) {
                if(eventos[j].p.some(function(p){ return p<0 || p>127 })) throw Error("Altura fora do intervalo MIDI no compasso "+n+".")
            }
            if(modo!==5 && !(celula && celula.bateria)) for(var kNota=0;kNota<eventos.length;kNota++) {
                var ev=eventos[kNota], existente=!conjunto && dest===0
                var tickNota=inicio+ev.s*unidade
                var id=existente ? parteAlvo.instrumentIdAtTick(fraction(tickNota,division*4)) :
                    celula.id
                var limitesNotas=ev.p.map(function(_,idx){return Musica.limitesDestino(id,tecnica && tecnica.familia==="base" && /bass|contrabass|tuba/.test(id) ? 4 : modo,null)})
                if((lerLinha || modo===11) && ev.p.some(function(p,i){return p<limitesNotas[i][0] || p>limitesNotas[i][1]})){
                    if(!ajustarRegistro.checked) throw Error("Compasso "+n+": a linha escrita está fora da extensão de "+id+". Ative o ajuste de oitava ou reveja o registro da fonte.")
                    memoria.oitavaAjustada=true
                }
                ev.p=Musica.ajustarOitava(ev.p,limitesNotas)
            }
            if(memoria.oitavaAjustada) compassosAjustados.push(n)
            ataques+=eventos.length
            plano.push({substituir:substituir,inicio:inicio,eventos:eventos,tamanho:tamanho,swing:ritmoAtual && ritmoAtual.swing})
        }
        if((modo===0 || modo===3 || modo===9) && !temFonte && !celula) throw Error("Escolha uma voz de origem que contenha a melodia.")
        if(!ataques && !conjunto && !celula) throw Error("O trecho não tem espaço para este padrão. Para o contracanto, escolha uma pausa de pelo menos uma colcheia.")
        return {barras:plano,ataques:ataques,alvo:alvo,ajustes:compassosAjustados}
    }
    function escrever(compassos,trilha,linha,reutilizar) {
        var c=curScore.newCursor()
        for(var i=0;i<compassos.length;i++) {
            var b=compassos[i], pos=0, j=0
            var eventos=b.eventos.filter(function(e){return linha<0 || e.p.length>linha})
            if(b.substituir || reutilizar) {
                c.track=trilha
                c.rewindToFraction(fraction(b.inicio,division*4))
                c.setDuration(b.tamanho,8)
                c.addRest()
            }
            if(!eventos.length) continue
            while(pos<b.tamanho) {
                var e=eventos[j], soando=e && e.s===pos
                if(!e && !b.swing) break
                var d=soando ? e.d : (e ? e.s : b.tamanho)-pos
                // Swing marcado: a segunda colcheia entra na quarta semicolcheia do pulso.
                function subdivisao(slot) {return 2*slot+(b.swing && slot%2 ? 1 : 0)}
                var t=b.inicio+subdivisao(pos)*division/4
                c.track=trilha
                c.rewindToFraction(fraction(t,division*4))
                if(!c.segment || c.tick!==t) throw Error("Posição de escrita indisponível no tick "+t+".")
                c.setDuration(subdivisao(pos+d)-subdivisao(pos),16)
                if(soando) {
                    var notas=linha<0 ? e.p : [e.p[e.p.length-1-linha]]
                    c.addNote(notas[0])
                    c.rewindToFraction(fraction(t,division*4))
                    if(!c.element || c.element.type!==Element.CHORD) throw Error("O MuseScore não inseriu a nota.")
                    var ch=c.element
                    for(var h=1;h<notas.length;h++) {
                        var nota=newElement(Element.NOTE)
                        nota.pitch=notas[h]
                        ch.add(nota)
                    }
                    for(var k=0;k<ch.notes.length;k++) {
                        var escrita=ch.notes[k], idx=e.p.indexOf(escrita.pitch), alvo=e.tpc[idx]
                        if(alvo===null || alvo===undefined) continue
                        var intervalo=curScore.staves[Math.floor(trilha/4)].transpose(fraction(t,division*4))
                        var transposta=alvo-(7*intervalo.chromatic-12*intervalo.diatonic)
                        while(transposta>33) transposta-=12
                        while(transposta< -1) transposta+=12
                        if(alvo < -1 || alvo>33 || transposta < -1 || transposta>33) throw Error("Grafia fora dos acidentes suportados para este instrumento.")
                        escrita.tpc1=alvo
                        escrita.tpc2=transposta
                    }
                    j++
                } else c.addRest()
                pos+=d
            }
        }
    }
    function armadurasDaMelodia() {
        var idx=mapa.melodia
        if(idx<0 || parteDaPauta(idx).hasDrumStaff){
            idx=0
            while(idx<curScore.nstaves && parteDaPauta(idx).hasDrumStaff) idx++
        }
        var lista=[]
        if(idx<curScore.nstaves) {
            for(var m=curScore.firstMeasure;m;m=m.nextMeasure){
                for(var seg=m.firstSegment;seg;seg=seg.nextInMeasure){
                    if(seg.segmentType!==Segment.KeySig) continue
                    var arm=seg.elementAt(idx*4)
                    if(arm && !arm.generated && !arm.isCourtesy) lista.push({tick:seg.tick,modelo:arm,tom:arm.concertKey})
                }
            }
        }
        if(!lista.length || lista[0].tick!==0) lista.unshift({tick:0,modelo:null,tom:0})
        return {origem:idx,lista:lista}
    }
    function transferirArmaduras(referencia,idx) {
        if(idx===referencia.origem || parteDaPauta(idx).hasDrumStaff) return
        var cursor=curScore.newCursor(), existentes={}
        for(var m=curScore.firstMeasure;m;m=m.nextMeasure){
            for(var seg=m.firstSegment;seg;seg=seg.nextInMeasure) {
                if(seg.segmentType!==Segment.KeySig) continue
                var k=seg.elementAt(idx*4)
                if(k && !k.isCourtesy) existentes[seg.tick]=k
            }
        }
        var ticksOrigem={}
        referencia.lista.forEach(function(item){ticksOrigem[item.tick]=true})
        Object.keys(existentes).forEach(function(tick){
            if(!ticksOrigem[tick] && !existentes[tick].generated) removeElement(existentes[tick])
        })
        for(var i=0;i<referencia.lista.length;i++){
            var item=referencia.lista[i], chave=existentes[item.tick]
            if(chave && chave.generated) {removeElement(chave);chave=null}
            if(!chave){
                cursor.track=idx*4
                cursor.rewindToFraction(fraction(item.tick,division*4))
                if(!cursor.segment || cursor.tick!==item.tick) throw Error("Não foi possível posicionar a armadura na pauta "+(idx+1)+".")
                chave=item.modelo && (item.tom < -7 || item.tom > 7) ? item.modelo.clone() : newElement(Element.KEYSIG)
                if(item.tom>=-7 && item.tom<=7) chave.concertKey=item.tom
                cursor.add(chave)
            }
            // O MuseScore calcula a grafia escrita depois de vincular o elemento ao instrumento.
            if(item.tom>=-7 && item.tom<=7) {
                chave.concertKey=item.tom
                var tr=curScore.staves[idx].transpose(fraction(item.tick,division*4))
                var escrito=item.tom-(7*tr.chromatic-12*tr.diatonic)
                while(escrito>7) escrito-=12
                while(escrito< -7) escrito+=12
                chave.actualKey=escrito
            }
            chave.keysig_mode=item.modelo ? item.modelo.keysig_mode : 1
        }
    }
    function acrescentarParte(id,referencia) {
        var primeira=curScore.nstaves
        curScore.appendPart(id)
        for(var k=primeira;k<curScore.nstaves;k++) transferirArmaduras(referencia,k)
    }
    function extensoesSoli(cel,r,cols) {
        var t=Musica.tecnicasMapa[cel.modo-20]
        var legado=cel.modo===12
        if(!legado && (!t || t.vozes<=1)) return null
        var vozes=legado ? (cel.padrao<2?2:cel.padrao<5?3:4) : t.vozes
        var offset=legado ? (vozes===2?0:vozes===3?2:5) : 0
        var limites=Array.from({length:vozes},function(){return [0,127]})
        for(var i=0;i<cols.length;i++){
            var outra=r.celulas[i]
            if(!outra || outra.modo!==cel.modo || (outra.grupo||"")!==(cel.grupo||"")) continue
            var faixa=limites[outra.padrao-offset]
            if(!faixa) continue
            var alcance=Musica.limitesDestino(cols[i].id,cel.modo,null)
            faixa[0]=Math.max(faixa[0],alcance[0]);faixa[1]=Math.min(faixa[1],alcance[1])
        }
        return limites
    }
    function executarMapa(aplicar,secao,instrumento) {
        var parcial=secao!==undefined && secao>=0
        var iniciou=false, local=""
        try {
            var cols=destinos.map(function(c){return Object.assign({},c)})
            cols.forEach(function(c){if(c.criada && c.pauta>=curScore.nstaves) c.pauta=-1})
            var anteriores=0, planos=[], inserir=[], avisos=[], contagem=0, usados={}
            if(parcial && secao>=mapa.trechos.length) throw Error("Escolha o trecho a refazer.")
            for(var i=0;i<mapa.trechos.length;i++) {
                var r=mapa.trechos[i], harm={}, cifrasLidas=false
                local=r.nome+" (compassos "+r.de+" a "+r.ate+")"
                if(r.de<=anteriores || r.ate<r.de || r.de<1 || r.ate>curScore.nmeasures) throw Error("Ordene os trechos e confira os limites. Cada compasso só pode pertencer a um trecho.")
                anteriores=r.ate
                if(parcial && i!==secao) continue
                for(var k=0;k<cols.length;k++) {
                    if(parcial && instrumento>=0 && k!==instrumento) continue
                    var c=cols[k], cel=Musica.celulaComEstilo(mapa,c,r.celulas[k])
                    if(!cel || cel.modo===-1) continue
                    local=r.nome+" · "+c.nome+" (compassos "+r.de+" a "+r.ate+")"
                    if(c.pauta>=0 && (c.pauta>=curScore.nstaves || idDaPauta(c.pauta)!==c.id)) throw Error("A pauta mudou desde que o mapa foi guardado. Confira a formação.")
                    if(c.pauta>=0 && (c.pauta===pautaBackground || c.pauta===mapa.melodia)) throw Error("Esta pauta é uma fonte. Escolha outra pauta de destino no mapa.")
                    var barras=[]
                    if(cel.modo===-2) {
                        var m=curScore.firstMeasure
                        for(var n=1;n<=r.ate;n++,m=m.nextMeasure) if(n>=r.de) barras.push({inicio:m.tick.ticks,tamanho:m.ticks.ticks/(division/2),eventos:[]})
                    } else {
                        usados[k]=true
                        var modo=cel.modo===13 ? 4 : cel.modo===14 ? 5 : cel.modo
                        var padrao=cel.padrao
                        if(modo===12){
                            var vozes=padrao<2?2:padrao<5?3:4
                            modo=Musica.tecnicaModo("MelS"+vozes)
                            padrao-=vozes===2?0:vozes===3?2:5
                        }
                        var ritmo=Musica.ritmoDoMenu(cel.modo===13 || cel.modo===14 ? 8 : modo,cel.padrao),metro=ritmo && ritmo.metro || "4/4"
                        if(!ritmo && mapa.estilo && (modo>=20 || modo===11 || (modo===9 && pautaBackground>=0))) metro=Musica.ritmoPorNome(mapa.estilo).metro || "4/4"
                        if(modo===16) metro=Musica.levadasAcordesGL[padrao].metro
                        var h
                        if(modo===5 || modo===11) h={barras:[Array(Musica.tamanhoMetro(metro)).fill(Musica.acorde("C"))]}
                        else {
                            if(!harm[metro]) harm[metro]=cifrasDoTrecho(mapa.harmonia,mapa.fonte===1,metro,r.de,r.ate)
                            h=harm[metro]
                            if(!cifrasLidas){inserir=inserir.concat(h.inserir);avisos=avisos.concat(h.avisos);cifrasLidas=true}
                        }
                        var plano=preparar(modo,padrao,false,h,false,ritmo,{metro:metro,pauta:c.pauta,id:c.id,bateria:c.bateria,limitesSoli:extensoesSoli(cel,r,cols),de:r.de,ate:r.ate})
                        barras=plano.barras;contagem+=plano.ataques
                        if(plano.ajustes.length){
                            var avisoOitava=(cel.grupo || c.nome)+" · oitava ajustada nos compassos "+plano.ajustes.join(", ")+"."
                            if(avisos.indexOf(avisoOitava)<0) avisos.push(avisoOitava)
                        }
                    }
                    planos.push({col:k,barras:barras})
                }
            }
            if(!planos.length) throw Error("Escolha ao menos um padrão ou uma pausa no mapa.")
            var novas=cols.filter(function(c,k){return c.pauta<0 && usados[k]}).length
            var resumo=(parcial ? mapa.trechos[secao].nome+" · compassos "+mapa.trechos[secao].de+" a "+mapa.trechos[secao].ate+(instrumento>=0 ? " · "+cols[instrumento].nome : "") : mapa.trechos.length+" trecho(s)")+", "+contagem+" ataques e "+novas+" novo(s) instrumento(s)."
            if(mapa.trechos[mapa.trechos.length-1].ate<curScore.nmeasures) avisos.push("O mapa termina no compasso "+mapa.trechos[mapa.trechos.length-1].ate+" e a partitura tem "+curScore.nmeasures+" compassos. Amplie o último trecho no editor para incluir o final.")
            var medida=curScore.firstMeasure,curtos=[]
            for(var num=1;medida;num++,medida=medida.nextMeasure) if(medida.ticks.ticks<medida.timesigNominal.ticks) curtos.push(num)
            if(curtos.length) avisos.push("Compassos incompletos adaptados à duração real: "+curtos.join(", ")+".")
            if(avisoAdaptacao) avisos.unshift(avisoAdaptacao)
            var relato=avisos.length ? "\n"+avisos.join("\n") : ""
            if(!aplicar){pronto=true;aviso="Prévia. "+resumo+(pautaBackground>=0?" Background melódico: voz 1 da segunda pauta, incluindo as pausas.":" Background melódico: gerado pelo padrão.")+relato;return}
            var referencia=armadurasDaMelodia()
            curScore.startCmd();iniciou=true
            if(!parcial || instrumento<0 || cols[instrumento].pauta===mapa.harmonia) gravarCifras(inserir)
            for(var k=0;k<cols.length;k++) if(cols[k].pauta<0 && usados[k]){
                cols[k].criada=true;cols[k].pauta=curScore.nstaves;acrescentarParte(cols[k].id,referencia)
                if(curScore.nstaves<=cols[k].pauta) throw Error("Não foi possível criar a pauta de "+cols[k].nome+".")
            }
            cols.forEach(function(col){
                if(col.pauta<0 || col.pauta===mapa.melodia || col.pauta===pautaBackground) return
                var parte=parteDaPauta(col.pauta), tick=fraction(0,1)
                var abreviado=parte.shortName.replace(/<[^>]*>/g,"").replace(/ [0-9]+$/,"")
                var numero=/ ([0-9]+)$/.exec(col.nome)
                curScore.setInstrumentName(parte,tick,col.nome)
                curScore.setInstrumentAbbreviature(parte,tick,abreviado+(numero?" "+numero[1]:""))
            })
            for(var j=0;j<planos.length;j++) {
                var dest=cols[planos[j].col].pauta
                if(dest>=0) escrever(planos[j].barras,dest*4,-1,true)
            }
            curScore.setMetaTag("oficinaWebV1",JSON.stringify({projeto:mapa.projeto,colunas:cols,segundaGerada:pautaBackground<0 && curScore.nstaves>1 ? idDaPauta(1) : ""}))
            curScore.endCmd();iniciou=false;destinos=cols
            for(var agrupamento=0;agrupamento<planos.length;agrupamento++){
                var planoRitmico=planos[agrupamento], pautaRitmica=cols[planoRitmico.col].pauta
                if(pautaRitmica<0) continue
                var barrasRitmicas=planoRitmico.barras
                if(!barrasRitmicas.length) continue
                var finalRitmico=barrasRitmicas[barrasRitmicas.length-1]
                if(!curScore.selection.selectRange(barrasRitmicas[0].inicio,
                    finalRitmico.inicio+finalRitmico.tamanho*division/2,pautaRitmica,pautaRitmica+1))
                    throw Error("Não foi possível selecionar o trecho para reagrupar ritmos.")
                cmd("reset-groupings")
            }
            curScore.selection.clear()
            curScore.doLayout(fraction(0,1),fraction(-1,1))
            aviso=(parcial ? "Trecho refeito. " : "Mapa aplicado. ")+resumo+" Ritmos reagrupados. Ctrl+Z desfaz as alterações em etapas."+relato
        } catch(err){if(iniciou) curScore.endCmd(true);if(!aplicar) pronto=false;aviso="Revise o mapa: "+local+" · "+String(err.message || err)}
    }


    function idDaPauta(i){return parteDaPauta(i).instrumentIdAtTick(fraction(0,1))}
    function abrirMapa(url){
        pronto=false;mapa=null;destinos=[]
        try {
            if(!String(url).startsWith("file:")) throw Error("Escolha um arquivo local.")
            arquivo.textDocument.source=""
            arquivo.textDocument.source=url
            var d=Musica.verificarMapa(JSON.parse(arquivo.text.replace(/^\uFEFF/,"")))
            avisoAdaptacao=""
            if(d.compassos!==curScore.nmeasures){
                avisoAdaptacao="Mapa adaptado de "+d.compassos+" para "+curScore.nmeasures+" compassos. O último trecho foi estendido ou cortado para alcançar o final."
                d.trechos=d.trechos.filter(function(t){return t.de<=curScore.nmeasures})
                if(!d.trechos.length) throw Error("Nenhum trecho do mapa começa dentro da partitura.")
                d.trechos.forEach(function(t){t.ate=Math.min(t.ate,curScore.nmeasures)})
                d.trechos[d.trechos.length-1].ate=curScore.nmeasures
                d.compassos=curScore.nmeasures
            }
            var metros=[],medidaFonte=curScore.firstMeasure
            while(medidaFonte){var mf=medidaFonte.timesigNominal.numerator+"/"+medidaFonte.timesigNominal.denominator;if(metros.indexOf(mf)<0)metros.push(mf);medidaFonte=medidaFonte.nextMeasure}
            if(metros.some(function(m){return m!=="4/4"})) avisoAdaptacao+=(avisoAdaptacao?"\n":"")+"Levadas adaptadas às fórmulas da partitura: "+metros.join(", ")+"."

            if(d.melodia>=curScore.nstaves || d.harmonia>=curScore.nstaves) throw Error("As pautas de origem indicadas no mapa não existem nesta partitura.")
            var salvo=JSON.parse(curScore.metaTag("oficinaWebV1") || "null")
            var anteriores=salvo && salvo.projeto===d.projeto ? salvo.colunas : []
            var legado=JSON.parse(curScore.metaTag("oficinaMapaV1") || "null")
            var segundaGerada=(salvo && curScore.nstaves>1 && salvo.segundaGerada===idDaPauta(1)) || [salvo,legado].some(function(registro){
                return registro && registro.colunas.some(function(c){
                    return c.pauta===1 && curScore.nstaves>1 && c.id===idDaPauta(1)
                })
            })
            pautaBackground=curScore.nstaves>1 && d.melodia!==1 && !segundaGerada && !parteDaPauta(1).hasDrumStaff ? 1 : -1
            var disponiveis=!salvo && legado ? legado.colunas.filter(function(c){return c.criada}) : []
            var ocupadas=d.colunas.filter(function(c){return c.pauta>=0}).map(function(c){return c.pauta})
            destinos=d.colunas.map(function(original){
                var c=Object.assign({},original)
                if(c.pauta<0){
                    var ant=anteriores.find(function(x){return x.uid===c.uid && x.id===c.id})
                    if(!ant) ant=disponiveis.find(function(x){return x.id===c.id && x.pauta<curScore.nstaves && ocupadas.indexOf(x.pauta)<0 && idDaPauta(x.pauta)===c.id})
                    if(ant && ant.pauta>=0 && ant.pauta<curScore.nstaves){
                        if(ocupadas.indexOf(ant.pauta)>=0 || ant.pauta===d.melodia || idDaPauta(ant.pauta)!==c.id) throw Error("Confira o destino de "+c.nome+" no site.")
                        c.pauta=ant.pauta;c.criada=true;ocupadas.push(c.pauta)
                    }
                }
                if(c.pauta>=0 && (c.pauta>=curScore.nstaves || idDaPauta(c.pauta)!==c.id)) throw Error("Pauta incompatível para "+c.nome+". Confira o número no site.")
                return c
            })
            mapa=d;processar(false)
        }catch(err){aviso="Não foi possível abrir o mapa. "+String(err.message || err)}
    }
    function processar(aplicar){
        var escopo=mapa.aplicar || {secao:-1,instrumento:-1}
        executarMapa(aplicar,escopo.secao,escopo.instrumento)
    }
    TextEdit {id:arquivo;visible:false;textFormat:TextEdit.PlainText}
    function abrirCaminho(valor){
        var caminho=String(valor).trim().replace(/^"(.*)"$/,"$1").replace(/\\/g,"/")
        if(!caminho) {aviso="Selecione ou cole o caminho do JSON.";return}
        if(caminho.indexOf("file:")!==0){
            var url=caminho.split("/").map(function(p,i){return i===0 && /^[A-Za-z]:$/.test(p)?p:encodeURIComponent(p)}).join("/")
            caminho=/^[A-Za-z]:\//.test(caminho) ? "file:///"+url : caminho.startsWith("/") ? (caminho.startsWith("//")?"file:":"file://")+url : ""
        }
        abrirMapa(caminho)
    }
    function criarSeletor(){
        return Qt.createQmlObject('import Muse.UiComponents; FilePickerModel {}',oficina,"SeletorDeMapas")
    }
    function procurar(){
        var seletor
        try {
            seletor=criarSeletor()
            seletor.title="Abrir mapa de arranjo"
            seletor.filter=["Mapas de arranjo (*.json)"]
            var nome=seletor.selectFile()
            if(nome){campo.text=nome;abrirCaminho(nome)}
        } catch(err) {aviso="Cole o caminho do arquivo JSON no campo e clique em Abrir."}
        finally {if(seletor) seletor.destroy()}
    }
    Rectangle {anchors.fill:parent;color:"#f8f6f0"}
    ScrollView {id:painel;anchors.fill:parent;contentWidth:availableWidth
        ColumnLayout {width:painel.availableWidth-40;x:20;spacing:10
            Label {text:"Importar mapa de arranjo";font.pixelSize:24;font.bold:true;color:"#204f50";topPadding:16}
            Label {text:"Abra a partitura que contém a melodia e as cifras. Selecione o JSON do site e confira a prévia antes de escrever.";Layout.fillWidth:true;wrapMode:Text.WordWrap;color:"#273844"}
            RowLayout {
                Button {text:"Escolher mapa JSON…";onClicked:procurar()}
                Button {text:"Abrir editor no site";onClicked:Qt.openUrlExternally("https://glauberlasantiago.github.io/oficina-de-arranjo/")}
            }
            RowLayout {Layout.fillWidth:true
                TextField {id:campo;Layout.fillWidth:true;placeholderText:"Ou cole o caminho do JSON";Accessible.name:"Caminho do mapa JSON";onAccepted:abrirCaminho(text)}
                Button {text:"Abrir";enabled:campo.text.trim().length>0;onClicked:abrirCaminho(campo.text)}
            }
            CheckBox {id:ajustarRegistro;checked:true;text:"Permitir ajuste de oitava nas linhas e nos soli";onToggled:if(mapa) processar(false)}
            Button {id:botaoAplicar;enabled:pronto;text:"Aplicar à partitura";onClicked:processar(true)}
            Label {visible:!!mapa;text:mapa ? mapa.titulo+" · "+mapa.modelo : "";font.bold:true;Layout.fillWidth:true;wrapMode:Text.WordWrap;color:"#273844"}
            Label {text:aviso;Layout.fillWidth:true;wrapMode:Text.WordWrap;color:"#273844"}
            Label {visible:!!mapa;text:destinos.map(function(c){return c.nome+" ("+(c.pauta<0?"nova pauta":"pauta "+(c.pauta+1))+")"}).join(" · ");Layout.fillWidth:true;wrapMode:Text.WordWrap;color:"#43535b"}
        }
    }
}
