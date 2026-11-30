// Os índices rítmicos contam colcheias a partir do início do compasso.
var modos = ["Contracanto nas pausas", "Background rítmico", "Motivo melódico", "Bloco sob a melodia", "Linha de baixo", "Bateria"]
var presets = [
    ["Resposta ascendente", "Resposta descendente", "Eco da última nota"],
    ["Ataques em contratempo", "Acordes sustentados", "Síncope 3–3–2"],
    ["Arpejo em arco", "Célula descendente", "Chamada sincopada"],
    ["Três vozes fechadas", "Três vozes abertas", "Duas vozes"],
    ["Walking com aproximação", "Fundamental e quinta", "Ostinato sincopado"],
    ["Rock com chimbal", "Condução no ride", "Bossa com aro"]
]
var nomes = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}
var intervalos = {"":[0,4,7],m:[0,3,7],"7":[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],mMaj7:[0,3,7,11],
    "6":[0,4,7,9],m6:[0,3,7,9],dim:[0,3,6],dim7:[0,3,6,9],m7b5:[0,3,6,10],
    aug:[0,4,8],sus2:[0,2,7],sus4:[0,5,7],"9":[0,4,7,10,14],m9:[0,3,7,10,14],maj9:[0,4,7,11,14]}
var letras = "CDEFGAB"
var naturais = [14,16,18,13,15,17,19]
function mod(n, m) { return ((n % m) + m) % m }
function tpcNome(t) {
    var letrasQuintas="FCGDAEB", i=mod(t-13,7), acidente=Math.floor((t-13)/7)
    return letrasQuintas[i]+(acidente<0 ? "b".repeat(-acidente) : "#".repeat(acidente))
}
function tpcGrau(raiz, grau, classe) {
    var natural=naturais[mod(letras.indexOf(raiz)+grau,7)]
    var ajuste=mod(classe-mod((natural-14)*7,12)+6,12)-6
    return natural+7*ajuste
}
function acorde(texto) {
    var limpo=texto.trim().replace(/^([a-g])/,function(l){return l.toUpperCase()}).replace(/\/([a-g])/,function(_,l){return "/"+l.toUpperCase()}).replace(/♭/g,"b").replace(/♯/g,"#").replace(/△|Δ/g,"maj").replace(/ø7?/g,"m7b5").replace(/°/g,"dim").replace(/−/g,"m")
    var m=/^([A-G])([#b]{0,2})([^/]*)(?:\/([A-G])([#b]{0,2}))?$/.exec(limpo)
    if(!m) throw Error("Cifra desconhecida: "+texto)
    var menorMaior=/^(?:[mM]|min)(?:\((?:maj7|7M|M7)\)|maj7|7M)$/i.test(m[3]) && !/^maj7$/i.test(m[3])
    var qualidade=menorMaior ? "mMaj7" : /^(?:maj7|Maj7|MAJ7|7M)$/.test(m[3]) ? "maj7" : m[3]
    if(qualidade==="M") qualidade="m"
    var q=qualidade.replace(/^M(7|9)$/,"maj$1").replace(/^maj$/,"").replace(/^min/,"m").replace(/^-/, "m").replace(/\(([^()]*)\)/g,"$1")
    var extras={"7b9":[0,4,7,10,13],"7#9":[0,4,7,10,15],"7#11":[0,4,7,10,18],"13":[0,4,7,10,14,21],"add9":[0,4,7,14],"7sus4":[0,5,7,10]}
    var ints=Object.prototype.hasOwnProperty.call(intervalos,q) ? intervalos[q] : extras[q]
    if(!Array.isArray(ints)) throw Error("Cifra desconhecida: "+texto)
    function token(l,a){return naturais[letras.indexOf(l)]+7*(a.indexOf("b")>=0 ? -a.length : a.length)}
    var rt=token(m[1],m[2]), bt=m[4]?token(m[4],m[5]):rt
    var raiz=mod((rt-14)*7,12), grafia={}
    ints.forEach(function(semi,i){
        var grau=i===0?0:i===1?(q.indexOf("sus2")>=0?1:q.indexOf("sus4")>=0?3:2):i===2?4:semi>=20?12:semi===18?10:semi>=12?8:q==="6"||q==="m6"?5:6
        grafia[(raiz+semi)%12]=tpcGrau(m[1],grau,raiz+semi)
    })
    return {raiz:raiz,baixo:mod((bt-14)*7,12),rt:rt,bt:bt,barra:!!m[4],q:q,intervalos:ints,grafia:grafia}
}
function nomeAcorde(a, deslocamento) {
    return tpcNome(a.rt+deslocamento)+a.q+(a.barra?"/"+tpcNome(a.bt+deslocamento):"")
}
// As vozes permanecem ordenadas do grave ao agudo. Cada posição continua
// pertencendo ao mesmo instrumentista durante as mudanças de harmonia.
function conduzir(a, quantidade, topo, centro, aberto, memoria, teto) {
    var anterior=memoria.vozes, ant=memoria.acorde, melhor=null, custoMin=Infinity
    var dominante=ant && /^7|^9$|^13$/.test(ant.q) && mod(a.raiz-ant.raiz,12)===5
    var graus=a.intervalos.map(function(x){return mod(a.raiz+x,12)})
    var alto=topo===null ? Math.min(centro+10,teto===undefined?127:teto) : topo
    var agudo=topo===null ? Math.max(alto-15,centro-10) : topo
    var larg=aberto ? 22 : 15
    function avaliar(v) {
        if(memoria.naipe) {
            var limites=memoria.limites || [[54,84],[50,80],[42,74],[40,70]]
            for(var linha=0;linha<v.length;linha++) {
                var alcance=limites[v.length-1-linha]
                if(v[linha]<alcance[0] || v[linha]>alcance[1]) return
            }
        }
        var custo=0, classes=v.map(function(p){return p%12})
        graus.forEach(function(g,i){
            if(classes.indexOf(g)<0) custo+=i===1 || i===3 ? 44 : i===0 ? 20 : i===2 ? 6 : 12
        })
        custo+=Math.abs((v[v.length-1]-v[0])-(aberto?17:10))*1.5
        custo+=Math.abs(v[v.length-1]-centro)*0.8
        for(var i=0;i<v.length;i++) {
            if(!anterior) continue
            var mov=v[i]-anterior[i]
            custo+=Math.abs(mov)*2+Math.max(0,Math.abs(mov)-4)*5
            if(mov===0) custo-=3
            if(dominante && anterior[i]%12===mod(ant.raiz+4,12) && mov!==1) custo+=24
            if(ant && (ant.rt!==a.rt || ant.q!==a.q) && ant.intervalos.indexOf(10)>=0 && anterior[i]%12===mod(ant.raiz+10,12) && mov!==-1 && mov!==-2) custo+=15
            for(var j=0;j<i;j++) {
                var d=(v[i]-v[j])%12, old=(anterior[i]-anterior[j])%12
                if((d===0||d===7) && old===d && mov*(v[j]-anterior[j])>0) return
            }
        }
        if(custo<custoMin){custoMin=custo;melhor=v.slice()}
    }
    function descer(v) {
        if(v.length===quantidade){avaliar(v);return}
        for(var p=v[0]-1;p>=Math.max(0,v[v.length-1]-larg,v[0]-12);p--) {
            if(graus.indexOf(p%12)<0) continue
            descer([p].concat(v))
        }
    }
    for(var p=Math.min(127,alto);p>=Math.max(0,agudo);p--) {
        if(topo===null && graus.indexOf(p%12)<0) continue
        descer([p])
    }
    if(!melhor) throw Error("Sem disposição que respeite o registro e as quintas e oitavas paralelas. Experimente outro registro ou menos vozes.")
    memoria.vozes=melhor; memoria.acorde=a
    return melhor
}

function interpretarCifra(texto, anterior) {
    try {return {a:acorde(texto), aviso:""}} catch(err) {}
    var raiz=/^([A-G])([#b]{0,2})([^/]*)(?:\/([A-G][#b]{0,2}))?/.exec(texto.trim().replace(/♭/g,"b").replace(/♯/g,"#"))
    var estimado=anterior || acorde("C")
    if(raiz) {
        var qualidade=raiz[3], prefixos=["mMaj7","maj9","maj7","m7b5","dim7","sus4","sus2","m9","m7","m6","dim","aug","13","9","7","6","m"]
        var simples=prefixos.find(function(q){return qualidade.indexOf(q)===0}) || (/^(min|-|M\()/.test(qualidade) ? "m" : "")
        estimado=acorde(raiz[1]+raiz[2]+simples+(raiz[4]?"/"+raiz[4]:""))
    }
    return {a:estimado,aviso:"“"+(texto||"?")+"” → "+nomeAcorde(estimado,0)+(raiz?" (aproximação)":anterior?" (último acorde)":" (referência inicial)")}
}
function progressao(texto, permitirEstimativa) {
    return texto.split("|").map(function(barra) {
        var nomes = barra.trim().replace(/\s+\(/g,"(").split(/\s+/)
        if (nomes.length>6) throw Error("Use até seis cifras por compasso.")
        return permitirEstimativa ? nomes : nomes.map(acorde)
    })
}
function perto(classe, alvo) { return classe + 12*Math.round((alvo-classe)/12) }
function nota(a, grau, alvo) { return perto(a.raiz+a.intervalos[grau%a.intervalos.length],alvo) }
function bateria(tipo, s) {
    var tons=[tipo===1 ? 51 : 42]
    if(tipo===0 && (s===0 || s===4)) tons.push(36)
    if(tipo===0 && (s===2 || s===6)) tons.push(38)
    if(tipo===1) {
        if(s%2===1 && s!==3 && s!==7) return []
        if(s===2 || s===6) tons.push(44)
        if(s===0) tons.push(36)
    }
    if(tipo===2) {
        if([0,3,4,7].indexOf(s)>=0) tons.push(36)
        if([0,3,6].indexOf(s)>=0) tons.push(37)
    }
    return tons
}
// Cada evento contém posição, duração em colcheias e alturas em som real.
function compor(modo,tipo,acordes,seguinte,melodia,registro,memoria) {
    memoria=memoria || {ultima:67,frase:0}
    if(modo===9 || (tipo>=3 && modo!==3)) return comporVariacao(modo,tipo,acordes,melodia,registro,memoria)
    var saida=[], s=0, frase=memoria.frase, ultima=memoria.ultima
    while(s<8) {
        var a=acordes[s], inicio=s, fim=s+1
        while(inicio>0 && acordes[inicio-1]===a) inicio--
        while(fim<8 && acordes[fim]===a) fim++
        var limite=fim-s, dur=1, tons=[], alvo=65+registro
        var momento=melodia[s]
        if(momento.ocupado) {ultima=momento.altura; memoria.ultimoTpc=momento.tpc}
        if(modo===0) {
            if(momento.ocupado) frase=0
            else {
                var passos=tipo===1 ? [2,1,0,1] : [0,1,2,1]
                var centro=tipo===2 ? ultima : alvo
                var base=perto(a.raiz,centro-3)
                tons=[base+a.intervalos[passos[frase%4]]]
                if(tipo===2 && frase===0) tons=[perto(ultima%12,alvo)]
                if(tipo!==0 && s+1<8 && !melodia[s+1].ocupado) dur=2
                frase++
            }
        } else if(modo===1) {
            if(tipo===1 || (tipo===0 ? s%2===1 : [0,3,6].indexOf(s)>=0)) {
                if(tipo===1) dur=limite
                var teto
                if(memoria.sobMelodia) {
                    for(var u=s;u<s+dur;u++) if(melodia[u].ocupado) teto=Math.min(teto===undefined ? 127 : teto,melodia[u].altura-1)
                }
                // A melodia grave tem prioridade sobre o colchão de sopros.
                if(teto===undefined || teto>=54) tons=conduzir(a,4,null,alvo+4,false,memoria,teto)
            }
        } else if(modo===2) {
            var graus=[[0,1,2,1],[2,1,0,0],[0,2,1,0]]
            var ataques=tipo===2 ? [0,3,5,6] : [0,2,4,6]
            var k=ataques.indexOf(s)
            if(k>=0) {
                tons=[nota(a,graus[tipo][k],alvo+(tipo===0 && k===2 ? 4 : 0))]
                dur=tipo===2 ? 1 : 2
            }
        } else if(modo===3) {
            if(momento.ocupado && (momento.ataque || s===0 || s===inicio)) {
                dur=1
                while(s+dur<8 && melodia[s+dur].ocupado && !melodia[s+dur].ataque) dur++
                tons=conduzir(a,tipo>=3 ? 4 : tipo===2 ? 2 : 3,momento.altura,momento.altura,tipo===1 || tipo===4,memoria)
            }
        } else if(modo===4) {
            var padrao=tipo===2 ? [0,3,4,7] : tipo===1 ? [0,4] : [0,2,4,6]
            if(padrao.indexOf(s)>=0 || s===inicio) {
                var fundamental=perto(a.baixo,42+registro)
                var tom=fundamental
                if(tipo===0 && s!==inicio) {
                    var proximo=fim<8 ? acordes[fim] : seguinte
                    tom=s+2>=8 || s+2===fim ? perto(proximo.baixo,fundamental+3)-1 : nota(a,s===2 ? 1 : 2,fundamental+4)
                } else if(s!==inicio && (s===4 || s===7)) tom=nota(a,2,fundamental+5)
                tons=[tom]; dur=tipo===1 ? Math.min(4,limite) : tipo===2 ? 1 : 2
            }
        } else tons=bateria(tipo,s)
        dur=Math.min(dur,limite,8-s)
        if(tons.length) {
            var escrita=tons.map(function(p){
                if(modo===5) return null
                if(modo===3 && p===momento.altura) return momento.tpc
                if(modo===0 && tipo===2 && frase===1 && memoria.ultimoTpc!==undefined) return memoria.ultimoTpc
                if(modo===4 && p%12===a.baixo) return a.bt
                if(modo===4 && tipo===0 && s!==inicio && s+2>=fim) {
                    var destino=fim<8 ? acordes[fim] : seguinte
                    return tpcGrau(tpcNome(destino.bt)[0],-1,p%12)
                }
                return a.grafia[p%12]
            })
            saida.push({s:s,d:dur,p:tons,tpc:escrita})
        }
        s+=dur
    }
    memoria.frase=frase
    memoria.ultima=ultima
    return saida
}

// Recupera cifras estruturadas do MusicXML que o próprio MuseScore exporta.
// O relógio local acompanha backup/forward das vozes e o offset de cada cifra.
function simbolosXML(xml,divisao) {
    var tipos={major:"",minor:"m",dominant:"7","major-seventh":"maj7","minor-seventh":"m7","major-minor":"mMaj7",
        "major-sixth":"6","minor-sixth":"m6",diminished:"dim","diminished-seventh":"dim7",
        "half-diminished":"m7b5",augmented:"aug","suspended-fourth":"sus4","suspended-second":"sus2",
        "dominant-ninth":"9","major-ninth":"maj9","minor-ninth":"m9","dominant-13th":"13"}
    function campo(b,n){var m=new RegExp("<"+n+"(?: [^>]*)?>([^<]*)</"+n+">").exec(b);return m?m[1]:""}
    function token(b,n){var l=campo(b,n+"-step"),a=Number(campo(b,n+"-alter"));return l+(a<0?"b":"#").repeat(Math.abs(a))}
    var mapa={},partes=/<part\s[^>]*>([\s\S]*?)<\/part>/g, pt, ip=0
    while((pt=partes.exec(xml))){
        var compassos=/<measure\b[^>]*>([\s\S]*?)<\/measure>/g,bar,n=0,div=1,transposicoes={0:0}
        while((bar=compassos.exec(pt[1]))){
            n++
            var elementos=/<(attributes|note|backup|forward|harmony)\b[^>]*>([\s\S]*?)<\/\1>/g,el,t=0
            while((el=elementos.exec(bar[1]))){
                var b=el[2],dur=Number(campo(b,"duration"))*divisao/div
                if(el[1]==="attributes") {
                    div=Number(campo(b,"divisions"))||div
                    var trans=/<transpose\b([^>]*)>([\s\S]*?)<\/transpose>/g,tr
                    while((tr=trans.exec(b))) {
                        var num=/number="(\d+)"/.exec(tr[1])
                        transposicoes[num?Number(num[1]):0]=7*Number(campo(tr[2],"chromatic"))-12*Number(campo(tr[2],"diatonic"))
                    }
                }
                else if(el[1]==="backup") t-=dur
                else if(el[1]==="forward" || el[1]==="note" && !/<(?:chord|grace)\b/.test(b)) t+=dur
                else if(el[1]==="harmony"){
                    var raiz=token(b,"root"),baixo=token(b,"bass"),tipo=campo(b,"kind")
                    var texto=/<kind\b[^>]*\btext="([^"]*)"/.exec(b)
                    var q=texto && texto[1] ? texto[1] : tipos[tipo]
                    var tick=Math.round(t+Number(campo(b,"offset"))*divisao/div)
                    var pauta=Number(campo(b,"staff"))||1, chave=[ip,n,pauta,tick].join("/")
                    if(raiz){
                        if(q===undefined) q=tipo || "?"
                        if(/<degree>/.test(b) && !/[#b]|add/.test(q)) {
                            var deg=Number(campo(b,"degree-value")),alt=Number(campo(b,"degree-alter"))
                            q+=(alt===-1?"b":alt===1?"#":"add")+deg
                        }
                        var nome=raiz+q+(baixo?"/"+baixo:"")
                        var delta=transposicoes[pauta]===undefined ? transposicoes[0] : transposicoes[pauta]
                        var simbolo
                        try {simbolo=nomeAcorde(acorde(nome),delta)} catch(err) {simbolo=tpcNome(acorde(raiz).rt+delta)+q+(baixo?"/"+tpcNome(acorde(baixo).rt+delta):"")}
                        mapa[chave]=simbolo
                        if(!mapa["_todas/"+chave]) mapa["_todas/"+chave]=[]
                        mapa["_todas/"+chave].push(simbolo)
                    }
                }
            }
        }
        ip++
    }
    return mapa
}

// Cada índice marca uma colcheia do compasso. No baixo, -1 indica silêncio,
// 0 indica o baixo da cifra, 1 a terça, 2 a quinta e 3 a oitava do baixo.
var ritmos = [
    {nome:"Rock", baixo:[0,-1,0,-1,2,-1,0,2], bumbo:[0,4], caixa:[2,6], prato:42, conducao:[0,1,2,3,4,5,6,7]},
    {nome:"Bossa nova", baixo:[0,-1,-1,0,2,-1,-1,2], bumbo:[0,3,4,7], aro:[0,3,6], prato:42, conducao:[0,1,2,3,4,5,6,7]},
    {nome:"Baião", baixo:[0,-1,-1,2,0,-1,2,-1], bumbo:[0,3,4,6], aro:[2,5,7], prato:42, conducao:[0,1,2,3,4,5,6,7]},
    {nome:"Reggae", baixo:[-1,0,-1,2,3,-1,2,-1], bumbo:[4], aro:[4], prato:42, conducao:[1,3,5,7]},
    {nome:"Disco", baixo:[0,3,0,3,2,-1,0,3], bumbo:[0,2,4,6], caixa:[2,6], prato:46, conducao:[1,3,5,7]},
    {nome:"Balada pop", baixo:[0,-1,-1,-1,2,-1,-1,-1], bumbo:[0,4,5], caixa:[2,6], prato:42, conducao:[0,2,4,6]}
]
function baseRitmica(modo,estilo,grade) {
    return tocarLevada(modo,ritmos[estilo],grade)
}
function tocarLevada(modo,r,grade,compasso) {
    if(r.tropical){
        var p=r.tropical,tam=grade.length,bar=(compasso||0)%p.bars,eventos=[],hits={}
        p.events.forEach(function(e){
            var slot=e.step*8/p.resolution
            if(Math.floor(slot/tam)!==bar) return
            slot=slot%tam
            if(modo===5){
                if(!hits[slot]) hits[slot]=[]
                var pitch=pecasTropical[e.id]
                if(pitch!==undefined && hits[slot].indexOf(pitch)<0) hits[slot].push(pitch)
            }else if(e.id==="kick") hits[slot]=true
        })
        var ataques=Object.keys(hits).map(Number).sort(function(a,b){return a-b})
        ataques.forEach(function(s,i){
            var a=grade[Math.floor(s)],notas=modo===5?hits[s]:[i%2===0?perto(a.baixo,42):nota(a,2,45)]
            eventos.push({s:s,d:modo===5?0.5:Math.min(2,(ataques[i+1]===undefined?tam:ataques[i+1])-s),p:notas,tpc:notas.map(function(n){return modo===5?null:n%12===a.baixo?a.bt:a.grafia[n%12]})})
        })
        return eventos
    }
    var eventos=[], tamanho=r.baixo.length
    for(var s=0;s<tamanho;s++) {
        if(modo===5) {
            var sons=[]
            if(r.bumbo.indexOf(s)>=0) sons.push(36)
            if(r.caixa && r.caixa.indexOf(s)>=0) sons.push(38)
            if(r.aro && r.aro.indexOf(s)>=0) sons.push(37)
            if(r.conducao.indexOf(s)>=0) sons.push(r.prato)
            if(r.extras) r.extras.forEach(function(hit){if(hit[0]===s && sons.indexOf(hit[1])<0) sons.push(hit[1])})
            if(sons.length) eventos.push({s:s,d:1,p:sons,tpc:sons.map(function(){return null})})
        } else {
            var a=grade[s], grau=r.baixo[s]
            // Na mudança harmônica interna, o baixo apresenta a nova cifra.
            if(s>0 && grade[s-1]!==a) grau=0
            if(grau<0) continue
            var raiz=perto(a.baixo,42), altura=grau===0 ? raiz : grau===3 ? raiz+12 : nota(a,grau,raiz+5)
            var dur=1
            while(s+dur<tamanho && dur<(r.swing ? (s%2 ? 1 : 2) : 4) && grade[s+dur]===a && r.baixo[s+dur]<0) dur++
            eventos.push({s:s,d:dur,p:[altura],tpc:[grau===0||grau===3 ? a.bt : a.grafia[altura%12]]})
        }
    }
    return eventos
}

// Células em colcheias. Os dígitos indicam posições de ataque (0 a 7).
var celulas = [
    ["quatro tempos","0246"],["colcheias","01234567"],["contratempos","1357"],
    ["tresillo","036"],["anacruse interna","1236"],["resposta tardia","3457"],
    ["antecipação do três","0346"],["dois ataques finais","0247"],
    ["síncope central","01356"],["entrada no dois","2457"]
]
var contornos = [
    ["Arco","0120"],["Queda","3210"],["Salto e retorno","0210"],
    ["Bordadura da terça","1210"],["Leque","2031"],["Pedal intercalado","0102"]
]
var baixos = [
    ["Raiz e quinta","0202"],["Terça de passagem","0120"],["Oitava quebrada","0323"],
    ["Descida da oitava","3210"],["Quinta e terça","0212"],["Retorno à raiz","0103"]
]
var artic = [["seco",1],["em pares",2],["longo",4]]
function frases(perfis,quantas) {
    var arr=[]
    perfis.forEach(function(p){
        celulas.slice(0,quantas).forEach(function(c){arr.push({nome:p[0]+" · "+c[0], graus:p[1], ataques:c[1]})})
    })
    return arr
}
var motivosNovos=frases(contornos,10)
var respostasNovas=frases(contornos,5)
var fundosMelodicos=frases(contornos,6)
var baixosNovos=frases(baixos,10)
var ataquesNovos=[]
celulas.concat([["marcação ampla","04"],["pergunta curta","02"],["entrada no quatro","67"],
    ["antecipações","37"],["corte no três","014"],["dois e quatro","26"],
    ["primeiro e último","07"],["baião em colcheias","034"]]).forEach(function(c){
    artic.forEach(function(a){ataquesNovos.push({nome:c[0]+" · "+a[0],ataques:c[1],dur:a[1]})})
})
// Para um par de ataques adjacentes, a duração termina no ataque seguinte.
// Alguns desenhos densos admitem uma única articulação escrita.
function assinaturaRitmica(p) {
    return p.ataques.split("").map(function(s,i){
        var proximo=i+1<p.ataques.length ? Number(p.ataques[i+1]) : 8
        return s+"/"+Math.min(p.dur,proximo-Number(s))
    }).join(" ")
}
var ritmosVistos={"1/1 3/1 5/1 7/1":true,"0/1 3/1 6/1":true}
ataquesNovos=ataquesNovos.filter(function(p){
    var chave=assinaturaRitmica(p)
    if(ritmosVistos[chave]) return false
    ritmosVistos[chave]=true
    return true
})
;[["chamada no um","0"],["resposta no dois","2"],["pulso no três","4"],
  ["antecipação isolada","3"],["par deslocado","15"],["entrada suspensa","25"]].forEach(function(c){
    artic.forEach(function(a){ataquesNovos.push({nome:c[0]+" · "+a[0],ataques:c[1],dur:a[1]})})
})

// Matrizes para bateria convencional em 4/4. Cada família especifica o
// bumbo, a caixa (ou aro), o prato e os ataques e graus do baixo.
var familias=[
    ["Rock de arena","045","26",38,42,"0246","0232"],
    ["Rock alternativo","035","26",38,42,"0357","0203"],
    ["Surf rock","024","26",38,51,"01234567","01232120"],
    ["Soul","047","26",38,42,"0347","0123"],
    ["Funk","036","26",38,42,"01367","03212"],
    ["Motown","0457","246",38,42,"023467","012320"],
    ["Disco oitavado","0246","26",38,46,"01234567","03032323"],
    ["House","0246","26",39,42,"1357","0232"],
    ["Boom bap","057","26",38,44,"036","021"],
    ["Hip-hop espaçado","06","24",38,42,"047","032"],
    ["Dub","4","4",37,42,"1346","0213"],
    ["Ska","04","26",38,42,"0246","0121"],
    ["Samba em 4/4","0347","136",37,51,"0347","0022"],
    ["Partido-alto em 4/4","147","036",37,42,"0367","0232"],
    ["Xote em 4/4","04","26",37,42,"0346","0221"],
    ["Maracatu em 4/4","0346","257",38,51,"0346","0232"],
    ["Pop latino","034","36",37,42,"0347","0202"],
    ["Bolero","04","3467",37,51,"0246","0212"]
]
var variacoes=["Base","Contratempo aberto","Condução no ride","Virada de tons","Pulso marcado","Fecho com ataque"]
var solosBateria=[]
function levada(f,v) {
    var pos=function(s){return s.split("").map(Number)}
    var grade=Array(8).fill(-1)
    pos(f[5]).forEach(function(t,i){grade[t]=Number(f[6][i])})
    if(v===1) grade[7]=3
    if(v===2) grade[6]=1
    if(v===3) {grade[6]=2;grade[7]=1}
    var r={nome:f[0]+" · "+variacoes[v],baixo:grade,bumbo:pos(f[1]),prato:f[4],conducao:pos("01234567"),extras:[]}
    r.caixa=f[3]===38 ? pos(f[2]) : []
    r.aro=f[3]===37 ? pos(f[2]) : []
    if(f[3]===39) pos(f[2]).forEach(function(s){r.extras.push([s,39])})
    if(v===1){r.conducao=pos("1357");r.prato=46}
    if(v===2){r.prato=51;r.conducao=pos("023467");r.extras.push([7,53])}
    if(v===3){r.conducao=pos("012345");r.extras.push([6,47],[7,45])}
    if(v===4){r.conducao=pos("0246");r.extras.push([0,49])}
    if(v===5){r.conducao=pos("012346");r.extras.push([5,48],[7,49])}
    return r
}
familias.forEach(function(f){
    variacoes.forEach(function(_,v){
        var r=levada(f,v)
        solosBateria.push(r)
        if(v<4) ritmos.push(r)
    })
})
function nomesDos(arr){return arr.map(function(p){return p.nome})}
presets[0]=presets[0].concat(nomesDos(respostasNovas))
presets[1]=presets[1].concat(nomesDos(ataquesNovos))
presets[2]=presets[2].concat(nomesDos(motivosNovos))
presets[3].push("Quatro vozes fechadas","Quatro vozes abertas")
presets[4]=presets[4].concat(nomesDos(baixosNovos))
presets[5]=presets[5].concat(nomesDos(solosBateria))
presets[9]=nomesDos(fundosMelodicos)

function comporVariacao(modo,tipo,grade,melodia,registro,memoria) {
    if(modo===5) return tocarLevada(5,solosBateria[tipo-3],grade)
    var colecao=modo===0 ? respostasNovas : modo===1 ? ataquesNovos : modo===2 ? motivosNovos : modo===4 ? baixosNovos : fundosMelodicos
    var p=colecao[modo===9 ? tipo : tipo-3], saida=[], janela=0
    for(var s=0;s<8;s++){
        var a=grade[s], m=melodia[s]
        if(modo===0 && m.ocupado){janela=s+1;continue}
        var fase=modo===0 ? s-janela : s
        var i=p.ataques.indexOf(String(fase))
        var troca=modo===4 && s>0 && grade[s-1]!==a
        if(i<0 && !troca) continue
        var fim=s+1
        while(fim<8 && grade[fim]===a && !(modo===0 && melodia[fim].ocupado) &&
              p.ataques.indexOf(String(fase+fim-s))<0) fim++
        var d=Math.min(fim-s,modo===1 ? p.dur : modo===9 ? 4 : 2)
        var notas, grafias
        if(modo===1) {
            notas=conduzir(a,4,null,69+registro,false,memoria)
            grafias=notas.map(function(n){return a.grafia[n%12]})
        } else {
            var g=troca ? 0 : Number(p.graus[i%p.graus.length])
            var base=perto(modo===4 ? a.baixo : a.raiz, (modo===4 ? 42 : modo===9 ? 57 : 65)+registro)
            var notaReal=modo===4 && g===0 ? base : g===3 ? base+12 : modo===4 ? nota(a,g,base+4) : base+a.intervalos[g]
            if(modo===9) {
                // Deixe espaço sob a melodia por toda a sustentação da nota.
                for(var t=s;t<s+d;t++) if(melodia[t].ocupado) while(notaReal>=melodia[t].altura) notaReal-=12
            }
            notas=[notaReal]
            grafias=[modo===4 && (g===0 || g===3) ? a.bt : a.grafia[notaReal%12]]
        }
        saida.push({s:s,d:d,p:notas,tpc:grafias})
    }
    return saida
}

// A condução, o pedal, a caixa e o baixo são escritos na métrica indicada.
// O dígito do baixo é o grau usado por tocarLevada. Um ponto indica sustentação.
var novosRitmos=[
    ["Jazz swing 4/4 · Ride clássico e walking","4/4","0.1.2.1.","023467","04","","26"],
    ["Jazz swing 4/4 · Two-feel","4/4","0...2...","023467","04","7","26"],
    ["Jazz swing 4/4 · Comping de caixa","4/4","0.2.1.3.","023467","0","357","26"],
    ["Jazz swing 4/4 · Four on the floor","4/4","0.1.2.3.","023467","0246","","26"],
    ["Jazz swing 4/4 · Antecipação do baixo","4/4","0.12..21","023467","04","3","26"],
    ["Jazz swing 4/4 · Ride deslocado","4/4","0.2.3.1.","012457","0","6","26"],
    ["Jazz swing 4/4 · Chimbal fechado","4/4","0.1.2.0.","023467","04","37","26",42],
    ["Jazz swing 4/4 · Quebra no quarto tempo","4/4","0.1.20..","02346","06","6","2"],
    ["Jazz swing 3/4 · Valsa no ride","3/4","0.1.2.","02345","0","","24"],
    ["Jazz swing 3/4 · Baixo em um","3/4","0.....","0245","0","3","4"],
    ["Jazz swing 3/4 · Resposta de caixa","3/4","0.2.1.","01245","04","35","24"],
    ["Valsa 3/4 · Marcação tradicional","3/4","0.2.2.","024","0","24","",42],
    ["Valsa 3/4 · Balada","3/4","0...2.","012345","0","4","",42],
    ["6/8 · Balada composta","6/8","0..2..","012345","0","3","",42],
    ["6/8 · Blues lento","6/8","0.12.3","012345","05","3","",51],
    ["6/8 · Afro-jazz no sino","6/8","0..2.1","0235","03","14","",53],
    ["6/8 · Marcha composta","6/8","0..2..","03","03","1245","",51],
    ["6/8 · Gospel com antecipação","6/8","0.23.2","012345","025","3","",51]
].map(function(v) {
    function pos(x){return x.split("").map(Number)}
    return {nome:v[0],metro:v[1],swing:v[0].indexOf("Jazz swing")===0,baixo:v[2].split("").map(function(x){return x==="."?-1:Number(x)}),
        conducao:pos(v[3]),bumbo:pos(v[4]),caixa:pos(v[5]),extras:pos(v[6]).map(function(x){return [x,44]}),prato:v[7]||51}
})
var inicioNovosBaixos=presets[4].length
var inicioNovasBaterias=presets[5].length
// Acrescente as variações restantes após os índices já usados em mapas antigos.
ritmos=ritmos.concat(novosRitmos,solosBateria.filter(function(r){return ritmos.indexOf(r)<0}))
presets[4]=presets[4].concat(nomesDos(novosRitmos))
presets[5]=presets[5].concat(nomesDos(novosRitmos))
function ritmoDoMenu(modo,indice){
    if(modo===8 || modo===15) return ritmos[indice]
    if(modo===4 && indice>=inicioNovosBaixos) return novosRitmos[indice-inicioNovosBaixos]
    if(modo===5 && indice>=inicioNovasBaterias) return novosRitmos[indice-inicioNovasBaterias]
    return null
}


var levadasAcordesGL=[{"nome": "GL · Bossa 4/4 1", "metro": "4/4", "barras": 2, "eventos": [[0, 2.0], [2.0, 2.0], [5.0, 2.0], [7.0, 1.0], [9.0, 2.0], [11.0, 1.0], [12.0, 2.0], [14.0, 2.0]]}, {"nome": "GL · Bossa 4/4 2", "metro": "4/4", "barras": 2, "eventos": [[2.0, 2.0], [5.0, 2.0], [7.0, 1.0], [9.0, 2.0], [11.0, 1.0], [12.0, 4.0]]}, {"nome": "GL · Bossa 2/4 1", "metro": "2/4", "barras": 2, "eventos": [[0, 1.0], [1.0, 1.0], [2.5, 1.0], [3.5, 0.5], [4.5, 1.0], [5.5, 0.5], [6.0, 1.0], [7.0, 1.0]]}, {"nome": "GL · Bossa 2/4 2", "metro": "2/4", "barras": 2, "eventos": [[1.0, 1.0], [2.5, 1.0], [3.5, 0.5], [4.5, 1.0], [5.5, 0.5], [7.0, 1.0]]}, {"nome": "GL · Bossa 2/4 3", "metro": "2/4", "barras": 2, "eventos": [[1.0, 1.0], [2.0, 0.5], [2.5, 1.0], [3.5, 0.5], [5.5, 0.5]]}, {"nome": "GL · Swing 1", "metro": "4/4", "barras": 1, "eventos": [[1.0, 1.0], [3.0, 1.0], [7.0, 1.0]]}, {"nome": "GL · Swing 2", "metro": "4/4", "barras": 1, "eventos": [[0, 4.0], [5.0, 1.0]]}, {"nome": "GL · Swing 3", "metro": "4/4", "barras": 1, "eventos": [[0, 1.0], [3.0, 1.0]]}, {"nome": "GL · Swing 4", "metro": "4/4", "barras": 1, "eventos": [[0, 2.0], [2.0, 2.0], [4.0, 1.0], [5.0, 1.0], [7.0, 1.0]]}, {"nome": "GL · Swing 5", "metro": "4/4", "barras": 1, "eventos": [[3.0, 1.0]]}, {"nome": "GL · Rock 1", "metro": "4/4", "barras": 1, "eventos": [[0, 4.0], [5.0, 1.0]]}, {"nome": "GL · Rock 2", "metro": "4/4", "barras": 1, "eventos": [[2.0, 1.0], [3.0, 1.0], [6.0, 2.0]]}, {"nome": "GL · Contratempo", "metro": "4/4", "barras": 1, "eventos": [[1.0, 1.0], [3.0, 1.0], [5.0, 1.0], [7.0, 1.0]]}, {"nome": "GL · Colcheias", "metro": "4/4", "barras": 1, "eventos": [[0, 1.0], [1.0, 1.0], [2.0, 1.0], [3.0, 1.0], [4.0, 1.0], [5.0, 1.0], [6.0, 1.0], [7.0, 1.0]]}, {"nome": "GL · Mínima", "metro": "4/4", "barras": 1, "eventos": [[0, 4.0]]}, {"nome": "GL · Semibreve", "metro": "4/4", "barras": 1, "eventos": [[0, 8.0]]}, {"nome": "GL · Levada em 3/4", "metro": "3/4", "barras": 1, "eventos": [[0, 3.0], [3.0, 3.0]]}, {"nome": "GL · Levada em 6/8", "metro": "6/8", "barras": 1, "eventos": [[0, 1.0], [1.0, 1.0], [2.0, 1.0], [3.0, 1.0], [4.0, 1.0], [5.0, 1.0]]}, {"nome": "GL · Levada em 9/8", "metro": "9/8", "barras": 1, "eventos": [[0, 1.0], [1.0, 0.5], [1.5, 0.5], [2.0, 1.0], [3.0, 1.0], [5.0, 1.0], [6.0, 1.0], [7.0, 1.0], [8.0, 1.0]]}, {"nome": "GL · Levada em 12/8", "metro": "12/8", "barras": 1, "eventos": [[0, 1.0], [2.0, 1.0], [3.0, 1.0], [5.0, 1.0]]}]
var bateriasTropical=[{"name": "Bossa nova 4/4", "bars": 2, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "rim", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 110}, {"step": 4, "id": "rim", "velocity": 110}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "rim", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 110}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "rim", "velocity": 82}, {"step": 14, "id": "kick", "velocity": 82}, {"step": 16, "id": "closedHat", "velocity": 82}, {"step": 16, "id": "kick", "velocity": 82}, {"step": 18, "id": "closedHat", "velocity": 82}, {"step": 18, "id": "rim", "velocity": 82}, {"step": 20, "id": "closedHat", "velocity": 110}, {"step": 22, "id": "closedHat", "velocity": 82}, {"step": 22, "id": "rim", "velocity": 55}, {"step": 22, "id": "kick", "velocity": 82}, {"step": 24, "id": "closedHat", "velocity": 82}, {"step": 24, "id": "rim", "velocity": 82}, {"step": 24, "id": "kick", "velocity": 82}, {"step": 26, "id": "closedHat", "velocity": 82}, {"step": 26, "id": "rim", "velocity": 82}, {"step": 28, "id": "closedHat", "velocity": 110}, {"step": 28, "id": "rim", "velocity": 110}, {"step": 30, "id": "closedHat", "velocity": 82}, {"step": 30, "id": "kick", "velocity": 82}]}, {"name": "Bossa nova 2/4", "bars": 2, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 55}, {"step": 0, "id": "rim", "velocity": 55}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 110}, {"step": 2, "id": "rim", "velocity": 110}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "kick", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 5, "id": "rim", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 110}, {"step": 7, "id": "closedHat", "velocity": 82}, {"step": 7, "id": "rim", "velocity": 82}, {"step": 7, "id": "kick", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 55}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 9, "id": "closedHat", "velocity": 82}, {"step": 9, "id": "rim", "velocity": 110}, {"step": 10, "id": "closedHat", "velocity": 110}, {"step": 11, "id": "closedHat", "velocity": 82}, {"step": 11, "id": "rim", "velocity": 82}, {"step": 11, "id": "kick", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "rim", "velocity": 55}, {"step": 12, "id": "kick", "velocity": 82}, {"step": 13, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 110}, {"step": 14, "id": "rim", "velocity": 82}, {"step": 15, "id": "closedHat", "velocity": 82}, {"step": 15, "id": "kick", "velocity": 82}]}, {"name": "Baião", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "openHat", "velocity": 55}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "kick", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "openHat", "velocity": 55}, {"step": 6, "id": "snare", "velocity": 110}, {"step": 7, "id": "closedHat", "velocity": 82}]}, {"name": "Xote", "bars": 1, "resolution": 8, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 110}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 110}, {"step": 7, "id": "closedHat", "velocity": 82}]}, {"name": "Axé", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 7, "id": "snare", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "snare", "velocity": 82}, {"step": 11, "id": "snare", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "snare", "velocity": 82}, {"step": 15, "id": "snare", "velocity": 82}]}, {"name": "Guarânia 3/4", "bars": 1, "resolution": 16, "timeSig": "3/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "pedalHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "rim", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "pedalHat", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "rim", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}]}, {"name": "Valsa", "bars": 1, "resolution": 16, "timeSig": "3/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "snare", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}]}, {"name": "Rock ballad 6/8", "bars": 1, "resolution": 8, "timeSig": "6/8", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 5, "id": "kick", "velocity": 82}]}, {"name": "Blues 12/8", "bars": 1, "resolution": 8, "timeSig": "12/8", "events": [{"step": 0, "id": "ride", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "ride", "velocity": 82}, {"step": 2, "id": "ride", "velocity": 82}, {"step": 3, "id": "ride", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "ride", "velocity": 82}, {"step": 5, "id": "ride", "velocity": 82}, {"step": 6, "id": "ride", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 7, "id": "ride", "velocity": 82}, {"step": 8, "id": "ride", "velocity": 82}, {"step": 9, "id": "ride", "velocity": 82}, {"step": 9, "id": "snare", "velocity": 82}, {"step": 10, "id": "ride", "velocity": 82}, {"step": 11, "id": "ride", "velocity": 82}, {"step": 11, "id": "kick", "velocity": 82}]}, {"name": "Swing shuffle 12/8", "bars": 1, "resolution": 8, "timeSig": "12/8", "events": [{"step": 0, "id": "ride", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "ride", "velocity": 82}, {"step": 3, "id": "ride", "velocity": 82}, {"step": 3, "id": "pedalHat", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 5, "id": "ride", "velocity": 82}, {"step": 6, "id": "ride", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 8, "id": "ride", "velocity": 82}, {"step": 9, "id": "ride", "velocity": 82}, {"step": 9, "id": "pedalHat", "velocity": 82}, {"step": 9, "id": "snare", "velocity": 82}, {"step": 11, "id": "ride", "velocity": 82}]}, {"name": "Chorinho 2/4", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "rim", "velocity": 55}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "kick", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "rim", "velocity": 55}, {"step": 7, "id": "closedHat", "velocity": 82}, {"step": 7, "id": "kick", "velocity": 82}]}, {"name": "Sertanejo", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "kick", "velocity": 82}, {"step": 15, "id": "openHat", "velocity": 82}]}, {"name": "Country", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 110}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "snare", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 110}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "snare", "velocity": 82}]}, {"name": "Funk", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "kick", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 7, "id": "openHat", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 9, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "kick", "velocity": 82}, {"step": 11, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 13, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "kick", "velocity": 82}, {"step": 15, "id": "openHat", "velocity": 82}]}, {"name": "Funk brasileiro", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "snare", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "snare", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}]}, {"name": "Hip hop", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "ride", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "ride", "velocity": 82}, {"step": 3, "id": "kick", "velocity": 82}, {"step": 4, "id": "ride", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 6, "id": "ride", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 8, "id": "ride", "velocity": 82}, {"step": 10, "id": "ride", "velocity": 82}, {"step": 10, "id": "kick", "velocity": 82}, {"step": 12, "id": "ride", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 13, "id": "kick", "velocity": 82}, {"step": 14, "id": "ride", "velocity": 82}]}, {"name": "Frevo", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "pedalHat", "velocity": 82}, {"step": 0, "id": "snare", "velocity": 110}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 55}, {"step": 4, "id": "pedalHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 110}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 7, "id": "snare", "velocity": 55}]}, {"name": "Maracatu", "bars": 2, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "snare", "velocity": 55}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "snare", "velocity": 55}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "pedalHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 55}, {"step": 5, "id": "snare", "velocity": 55}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 7, "id": "snare", "velocity": 82}, {"step": 8, "id": "snare", "velocity": 55}, {"step": 9, "id": "snare", "velocity": 55}, {"step": 10, "id": "snare", "velocity": 82}, {"step": 10, "id": "kick", "velocity": 82}, {"step": 11, "id": "snare", "velocity": 82}, {"step": 12, "id": "pedalHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 55}, {"step": 13, "id": "snare", "velocity": 55}, {"step": 13, "id": "kick", "velocity": 82}, {"step": 14, "id": "snare", "velocity": 82}, {"step": 15, "id": "snare", "velocity": 82}]}, {"name": "Marcha rancho", "bars": 2, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 9, "id": "snare", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 12, "id": "kick", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}]}, {"name": "Marcha militar", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "snare", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 110}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 7, "id": "snare", "velocity": 82}]}, {"name": "Polka", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}]}, {"name": "Jazz waltz 3/4", "bars": 1, "resolution": 8, "timeSig": "3/4", "events": [{"step": 0, "id": "ride", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "ride", "velocity": 82}, {"step": 2, "id": "pedalHat", "velocity": 82}, {"step": 3, "id": "ride", "velocity": 82}, {"step": 3, "id": "snare", "velocity": 82}, {"step": 4, "id": "ride", "velocity": 82}, {"step": 4, "id": "pedalHat", "velocity": 82}, {"step": 5, "id": "ride", "velocity": 82}, {"step": 5, "id": "snare", "velocity": 82}]}, {"name": "Rock 16s", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "crash", "velocity": 110}, {"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 7, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 9, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 11, "id": "closedHat", "velocity": 82}, {"step": 11, "id": "kick", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 13, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 15, "id": "closedHat", "velocity": 82}]}, {"name": "Samba", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "kick", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 7, "id": "closedHat", "velocity": 82}, {"step": 7, "id": "kick", "velocity": 82}]}, {"name": "Samba-reggae", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "floorTom", "velocity": 82}, {"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 6, "id": "floorTom", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "floorTom", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "snare", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 14, "id": "floorTom", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}]}, {"name": "Afoxé / Ijexá", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "rim", "velocity": 82}, {"step": 4, "id": "pedalHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "rim", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "rim", "velocity": 82}, {"step": 12, "id": "pedalHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 13, "id": "rim", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}]}, {"name": "Cateretê", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "rim", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "rim", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 5, "id": "rim", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 7, "id": "rim", "velocity": 82}]}, {"name": "Salsa / Cáscara", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "rim", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "rim", "velocity": 82}, {"step": 4, "id": "pedalHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "rim", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 10, "id": "rim", "velocity": 82}, {"step": 12, "id": "pedalHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "rim", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 15, "id": "rim", "velocity": 82}]}, {"name": "Cumbia", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "rim", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 7, "id": "openHat", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "rim", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "kick", "velocity": 82}, {"step": 15, "id": "openHat", "velocity": 82}]}, {"name": "Merengue", "bars": 1, "resolution": 16, "timeSig": "2/4", "events": [{"step": 0, "id": "ride", "velocity": 82}, {"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 1, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "ride", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "snare", "velocity": 82}, {"step": 3, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "ride", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "kick", "velocity": 82}, {"step": 5, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "ride", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "snare", "velocity": 82}, {"step": 7, "id": "closedHat", "velocity": 82}]}, {"name": "Calypso", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 3, "id": "rim", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 6, "id": "kick", "velocity": 82}, {"step": 7, "id": "rim", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 11, "id": "rim", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}, {"step": 14, "id": "kick", "velocity": 82}, {"step": 15, "id": "openHat", "velocity": 82}, {"step": 15, "id": "rim", "velocity": 82}]}, {"name": "Reggae one drop", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "closedHat", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "rim", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "snare", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "rim", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}]}, {"name": "Ska", "bars": 1, "resolution": 16, "timeSig": "4/4", "events": [{"step": 0, "id": "ride", "velocity": 82}, {"step": 0, "id": "kick", "velocity": 82}, {"step": 2, "id": "ride", "velocity": 82}, {"step": 2, "id": "closedHat", "velocity": 82}, {"step": 4, "id": "ride", "velocity": 82}, {"step": 4, "id": "snare", "velocity": 82}, {"step": 6, "id": "ride", "velocity": 82}, {"step": 6, "id": "closedHat", "velocity": 82}, {"step": 8, "id": "ride", "velocity": 82}, {"step": 8, "id": "kick", "velocity": 82}, {"step": 10, "id": "ride", "velocity": 82}, {"step": 10, "id": "closedHat", "velocity": 82}, {"step": 12, "id": "ride", "velocity": 82}, {"step": 12, "id": "snare", "velocity": 82}, {"step": 14, "id": "ride", "velocity": 82}, {"step": 14, "id": "closedHat", "velocity": 82}]}]
var pecasTropical={kick:36,snare:38,rim:37,closedHat:42,pedalHat:44,openHat:46,floorTom:41,lowTom:45,highTom:50,ride:51,crash:49,splash:55}
bateriasTropical.forEach(function(p){
    var tam=Number(p.timeSig.split("/")[0])*8/Number(p.timeSig.split("/")[1])
    ritmos.push({nome:"Tropical · "+p.name,metro:p.timeSig,baixo:Array(tam).fill(-1),tropical:p})
})
function adaptarRitmo(r,metro){
    if((r.metro||"4/4")===metro)return r
    var jazz=/jazz|swing/i.test(r.nome)
    var referencia=jazz && metro==="3/4"?ritmoPorNome("Jazz swing 3/4 · Valsa no ride"):null
    if(!referencia && metro==="6/8")referencia=ritmoPorNome("6/8 · Balada composta")
    if(referencia)return referencia
    var tam=tamanhoMetro(metro),original=r.baixo.length,novo=Object.assign({},r,{metro:metro,swing:!!r.swing && metro.split("/")[1]==="4"})
    novo.baixo=Array.from({length:tam},function(_,i){return r.baixo[i%original]})
    ;["bumbo","caixa","aro","conducao"].forEach(function(k){
        novo[k]=[]
        for(var i=0;i<tam;i++)if((r[k]||[]).indexOf(i%original)>=0)novo[k].push(i)
    })
    novo.extras=[]
    for(var i=0;i<tam;i++)(r.extras||[]).forEach(function(e){if(e[0]===i%original)novo.extras.push([i,e[1]])})
    if(r.tropical){
        var source=r.tropical,res=source.resolution,events=[]
        for(var bar=0;bar<source.bars;bar++)for(var i=0;i<tam*res/8;i++){
            source.events.forEach(function(e){if(e.step===bar*original*res/8+i%(original*res/8))events.push({step:bar*tam*res/8+i,id:e.id,velocity:e.velocity})})
        }
        novo.tropical=Object.assign({},source,{timeSig:metro,events:events})
    }
    return novo
}
function tamanhoMetro(metro){
    var p=metro.split("/")
    return Number(p[0])*8/Number(p[1])
}
function acompanhamentoAcordes(opcao,grade,compasso,id,memoria,estilo){
    var p=levadasAcordesGL[opcao]
    if(estilo){
        var nome=estilo.nome.toLowerCase()
        var indice=/bossa|samba|bai.o/.test(nome)?0:/swing|jazz/.test(nome)?5+compasso%5:/rock|pop/.test(nome)?10:12
        p=levadasAcordesGL[indice]
        if(p.metro!==(estilo.metro||"4/4")) p=null
    }
    var tam=grade.length, eventos=[]
    var pulsos=p?p.eventos.filter(function(e){return Math.floor(e[0]/tam)===compasso%p.barras}).map(function(e){return [e[0]%tam,e[1]]}):
        grade.map(function(_,i){return [i,1]}).filter(function(e){return e[0]%2===0})
    pulsos.forEach(function(e){
        var inicio=e[0],fim=Math.min(tam,inicio+e[1])
        while(inicio<fim){
            var a=grade[Math.floor(inicio)],proximo=Math.min(fim,Math.floor(inicio)+1)
            while(proximo<fim && grade[Math.floor(proximo)]===a) proximo=Math.min(fim,proximo+1)
            var centro=/guitar/.test(id)?60:65
            var notas=conduzir(a,3,null,centro,false,memoria)
            eventos.push({s:inicio,d:proximo-inicio,p:notas,tpc:notas.map(function(n){return a.grafia[n%12]})})
            inicio=proximo
        }
    })
    return eventos
}
// Limites usuais em som real. Fonte: share/instruments/instruments.xml do MuseScore Studio v4.7.7.
var extensoes={"winds":[24,108],
    "eb-piccolo":[77,108],
    "db-piccolo":[75,106],
    "piccolo":[74,105],
    "treble-flute":[67,100],
    "danso":[67,91],
    "daegeum":[58,89],
    "soprano-flute":[63,96],
    "irish-flute":[62,86],
    "traverso":[62,88],
    "flute":[60,93],
    "alto-flute":[55,88],
    "bass-flute":[48,77],
    "contra-alto-flute":[43,76],
    "contrabass-flute":[36,65],
    "subcontra-alto-flute":[31,60],
    "double-contrabass-flute":[24,53],
    "hyperbass-flute":[12,42],
    "a-dizi":[76,102],
    "g-dizi":[74,100],
    "f-dizi":[72,98],
    "e-dizi":[71,97],
    "d-dizi":[69,95],
    "c-dizi":[67,93],
    "shakuhachi":[62,88],
    "hichiriki":[67,81],
    "fife":[74,103],
    "d-tin-whistle":[74,98],
    "c-tin-whistle":[72,96],
    "bflat-tin-whistle":[70,94],
    "slide-whistle":[69,96],
    "french-flageolet":[80,105],
    "english-flageolet":[74,98],
    "flageolet":[74,98],
    "garklein-recorder":[84,105],
    "sopranino-recorder":[77,100],
    "soprano-recorder":[72,93],
    "recorder":[72,93],
    "alto-recorder":[65,88],
    "tenor-recorder":[60,81],
    "bass-recorder":[53,74],
    "greatbass-recorder":[48,69],
    "contrabass-recorder":[41,62],
    "c-soprano-ocarina":[84,101],
    "ocarina":[84,101],
    "bb-soprano-ocarina":[82,99],
    "g-soprano-ocarina":[79,96],
    "f-soprano-ocarina":[77,94],
    "c-alto-ocarina":[72,89],
    "bb-alto-ocarina":[70,87],
    "g-alto-ocarina":[67,84],
    "f-alto-ocarina":[65,82],
    "c-bass-ocarina":[60,77],
    "gemshorn":[72,87],
    "soprano-gemshorn":[72,87],
    "alto-gemshorn":[65,80],
    "tenor-gemshorn":[60,75],
    "bass-gemshorn":[53,68],
    "pan-flute":[60,96],
    "quena":[72,92],
    "c-quena":[72,92],
    "g-quena":[67,87],
    "f-quena":[65,85],
    "d-quena":[62,82],
    "fs-castilian-dulzaina":[63,91],
    "piccolo-heckelphone":[63,92],
    "piccolo-oboe":[61,90],
    "baroque-oboe":[60,83],
    "oboe":[58,87],
    "oboe-d'amore":[56,84],
    "oboe-da-caccia":[53,79],
    "english-horn":[52,81],
    "bass-oboe":[47,76],
    "heckelphone":[45,75],
    "lupophone":[45,75],
    "sopranino-shawm":[65,81],
    "soprano-shawm":[60,76],
    "alto-shawm":[53,69],
    "tenor-shawm":[48,64],
    "bass-shawm":[41,57],
    "great-bass-shawm":[36,52],
    "cromorne":[60,74],
    "crumhorn":[60,74],
    "soprano-crumhorn":[60,74],
    "alto-crumhorn":[53,67],
    "tenor-crumhorn":[48,62],
    "bass-crumhorn":[41,55],
    "greatbass-crumhorn":[36,50],
    "cornamuse":[60,74],
    "soprano-cornamuse":[60,74],
    "alto-cornamuse":[55,67],
    "tenor-cornamuse":[48,62],
    "bass-cornamuse":[41,55],
    "soprano-kelhorn":[60,74],
    "alto-kelhorn":[53,67],
    "tenor-kelhorn":[48,62],
    "bass-kelhorn":[41,55],
    "greatbass-kelhorn":[36,50],
    "sopranino-rauschpfeife":[65,81],
    "rauschpfeife":[60,76],
    "soprano-rauschpfeife":[60,76],
    "f-duduk":[74,89],
    "e-duduk":[73,88],
    "d-duduk":[71,86],
    "c-duduk":[69,84],
    "b-duduk":[68,83],
    "bb-duduk":[67,82],
    "duduk":[66,81],
    "a-duduk":[66,81],
    "g-duduk":[64,79],
    "a-bass-duduk":[54,69],
    "shenai":[62,84],
    "piccolo-clarinet":[60,99],
    "soprano-clarinet":[59,88],
    "eb-clarinet":[55,94],
    "d-clarinet":[54,93],
    "c-clarinet":[52,89],
    "bb-clarinet":[50,89],
    "clarinet":[50,89],
    "a-clarinet":[49,88],
    "g-clarinet":[47,86],
    "basset-clarinet":[45,88],
    "alto-clarinet":[43,80],
    "basset-horn":[41,84],
    "bass-clarinet":[37,75],
    "bb-bass-clarinet":[37,75],
    "bb-bass-clarinet-bass-clef":[37,75],
    "a-bass-clarinet":[36,74],
    "a-bass-clarinet-bass-clef)":[36,74],
    "contra-alto-clarinet":[30,70],
    "contrabass-clarinet":[25,65],
    "sopranino-chalumeau":[65,79],
    "soprano-chalumeau":[60,74],
    "alto-chalumeau":[53,67],
    "chalumeau":[48,62],
    "tenor-chalumeau":[48,62],
    "bass-chalumeau":[41,55],
    "d-xaphoon":[62,79],
    "xaphoon":[60,77],
    "bb-xaphoon":[58,75],
    "g-xaphoon":[55,72],
    "tarogato":[58,84],
    "octavin":[56,86],
    "sopranissimo-saxophone":[68,92],
    "sopranino-saxophone":[61,87],
    "aulochrome":[56,89],
    "soprano-saxophone":[56,87],
    "mezzo-soprano-saxophone":[51,82],
    "heckelphone-clarinet":[50,84],
    "alto-saxophone":[49,80],
    "melody-saxophone":[46,77],
    "saxophone":[44,75],
    "tenor-saxophone":[44,75],
    "baritone-saxophone":[36,68],
    "bass-saxophone":[32,65],
    "contrabass-saxophone":[25,53],
    "subcontrabass-saxophone":[20,52],
    "bassoon":[34,69],
    "contrabassoon":[22,57],
    "reed-contrabass":[22,57],
    "dulcian":[40,62],
    "rackett":[34,62],
    "sopranino-sarrusophone":[61,87],
    "sarrusophone":[56,87],
    "soprano-sarrusophone":[56,87],
    "alto-sarrusophone":[49,80],
    "tenor-sarrusophone":[44,75],
    "baritone-sarrusophone":[37,68],
    "bass-sarrusophone":[32,63],
    "contrabass-sarrusophone":[25,53],
    "bagpipe":[65,79],
    "accordion":[36,93],
    "bandoneon":[36,93],
    "concertina":[36,93],
    "harmonica":[60,96],
    "harmonica-d10high-g":[67,103],
    "harmonica-d10f":[65,101],
    "harmonica-d10d":[62,98],
    "harmonica-d10c":[60,96],
    "harmonica-d10a":[57,93],
    "harmonica-d10g":[55,91],
    "harmonica-d10low-d":[50,86],
    "harmonica-c12c":[60,98],
    "harmonica-c12g":[55,93],
    "harmonica-c12tenor-c":[48,86],
    "harmonica-c14c":[55,98],
    "harmonica-c16c":[48,98],
    "harmonica-chordet":[58,66],
    "bass-harmonica-hohner":[40,72],
    "bass-harmonica-huang":[40,65],
    "bass-harmonica":[40,64],
    "melodica":[53,84],
    "sho":[69,90],
    "sheng":[55,90],
    "soprano-sheng":[55,90],
    "alto-sheng":[48,83],
    "tenor-sheng":[44,78],
    "bass-sheng":[36,67],
    "brass":[24,108],
    "c-horn-alto":[46,75],
    "bb-horn-alto":[44,77],
    "a-horn":[43,76],
    "ab-horn":[42,75],
    "g-horn":[41,74],
    "e-horn":[38,71],
    "eb-horn":[37,70],
    "d-horn":[36,69],
    "horn":[41,69],
    "c-horn":[34,67],
    "c-horn-bass":[34,67],
    "bb-horn-basso":[32,65],
    "vienna-horn":[35,75],
    "bb-wagner-tuba":[40,75],
    "f-wagner-tuba":[35,74],
    "wagner-tuba":[35,74],
    "eb-cornet":[57,84],
    "c-cornet":[54,82],
    "bb-cornet":[52,79],
    "a-cornet":[51,79],
    "saxhorn":[45,72],
    "f-alto-horn":[47,74],
    "eb-alto-horn":[45,72],
    "baritone-horn":[40,67],
    "baritone-horn-treble":[40,67],
    "baritone-horn-central-europe-treble":[40,67],
    "baritone-horn-central-europe":[40,67],
    "posthorn":[34,67],
    "bb-piccolo-trumpet":[59,86],
    "piccolo-trumpet":[59,86],
    "a-piccolo-trumpet":[58,85],
    "f-trumpet":[65,82],
    "e-trumpet":[58,85],
    "eb-trumpet":[57,84],
    "d-trumpet":[56,83],
    "c-trumpet":[54,82],
    "trumpet":[52,80],
    "bb-trumpet":[52,80],
    "a-trumpet":[51,79],
    "pocket-trumpet":[52,80],
    "slide-trumpet":[52,80],
    "tenor-trumpet":[52,80],
    "eb-bass-trumpet":[44,72],
    "c-bass-trumpet":[42,69],
    "bass-trumpet":[40,67],
    "bb-bass-trumpet":[40,67],
    "f-baroque-trumpet":[65,86],
    "eb-baroque-trumpet":[63,84],
    "d-baroque-trumpet":[62,83],
    "c-baroque-trumpet":[60,81],
    "bb-baroque-trumpet":[58,79],
    "baroque-trumpet":[58,79],
    "bugle":[67,79],
    "soprano-bugle":[67,79],
    "alto-bugle":[62,74],
    "mellophone":[47,74],
    "baritone-bugle":[50,62],
    "euphonium-bugle":[50,62],
    "mellophon-bugle":[41,77],
    "contrabass-bugle":[43,55],
    "fiscorn":[52,79],
    "flugelhorn":[52,79],
    "kuhlohorn":[52,79],
    "f-alto-ophicleide":[52,81],
    "eb-alto-ophicleide":[51,79],
    "ophicleide":[35,63],
    "c-bass-ophicleide":[35,63],
    "bb-bass-ophicleide":[33,62],
    "eb-contrabass-ophicleide":[26,55],
    "cornettino":[72,95],
    "cornett":[60,83],
    "soprano-cornett":[60,83],
    "alto-cornett":[57,80],
    "tenor-cornett":[48,71],
    "serpent":[36,65],
    "soprano-trombone":[52,77],
    "alto-trombone":[45,74],
    "tenor-trombone":[40,70],
    "trombone":[40,71],
    "trombone-treble":[40,71],
    "bass-trombone":[32,65],
    "contrabass-trombone":[28,62],
    "cimbasso":[28,62],
    "alto-sackbut":[45,74],
    "tenor-sackbut":[40,70],
    "bass-sackbut":[36,70],
    "euphonium":[40,70],
    "euphonium-treble":[40,70],
    "tuba":[28,58],
    "f-tuba":[26,64],
    "eb-tuba":[26,64],
    "bass-eb-tuba":[26,64],
    "bass-f-tuba":[26,64],
    "eb-tuba-treble":[26,64],
    "c-tuba":[26,60],
    "bb-tuba":[28,58],
    "bb-tuba-treble":[28,58],
    "subcontrabass-tuba":[16,46],
    "bb-sousaphone":[30,60],
    "bb-sousaphone-treble":[30,60],
    "sousaphone":[28,58],
    "helicon":[28,58],
    "conch":[24,60],
    "horagai":[24,60],
    "alphorn":[34,67],
    "rag-dung":[34,67],
    "didgeridoo":[24,36],
    "shofar":[48,72],
    "vuvuzela":[35,75],
    "timpani":[38,60],
    "roto-toms":[40,76],
    "tubaphone":[84,108],
    "soprano-steel-drums":[60,88],
    "alto-steel-drums":[53,83],
    "tenor-steel-drums":[54,81],
    "guitar-steel-drums":[50,65],
    "cello-steel-drums":[48,71],
    "cello-steel-drums-four":[46,73],
    "tenor-bass-steel-drums":[41,60],
    "steel-drums":[36,88],
    "bass-steel-drums":[36,51],
    "glockenspiel":[79,108],
    "xylophone":[65,96],
    "xylomarimba":[48,108],
    "vibraphone":[53,89],
    "dulcimer":[48,86],
    "cimbalom":[48,88],
    "marimba":[45,96],
    "marimba-single":[45,96],
    "bass-marimba":[36,65],
    "contrabass-marimba":[21,60],
    "crotales":[84,108],
    "almglocken":[60,105],
    "tubular-bells":[60,79],
    "carillon":[48,96],
    "tuned-gongs":[45,57],
    "hand-bells":[36,97],
    "hand-chimes":[36,97],
    "orff-soprano-glockenspiel":[84,105],
    "orff-alto-glockenspiel":[72,93],
    "orff-soprano-metallophone":[72,93],
    "orff-soprano-xylophone":[72,93],
    "metallophone":[60,81],
    "orff-alto-metallophone":[60,81],
    "orff-alto-xylophone":[60,81],
    "orff-bass-metallophone":[48,69],
    "orff-bass-xylophone":[48,69],
    "flexatone":[76,93],
    "musical-saw":[64,100],
    "musical-glasses":[72,91],
    "glass-harmonica":[53,89],
    "tuned-klaxon-horns":[48,72],
    "boy-soprano":[60,81],
    "soprano":[60,79],
    "soprano-c-clef":[60,79],
    "mezzo-soprano":[57,77],
    "mezzo-soprano-c-clef":[57,77],
    "countertenor":[55,76],
    "alto":[55,74],
    "alto-c-clef":[55,74],
    "contralto":[55,74],
    "tenor":[48,69],
    "tenor-c-clef":[48,69],
    "baritone":[43,64],
    "baritone-c-clef":[43,64],
    "voice":[41,79],
    "bass":[41,60],
    "women":[55,81],
    "men":[41,67],
    "kazoo":[41,81],
    "celesta":[48,113],
    "clavichord":[29,89],
    "clavinet":[29,89],
    "harpsichord":[29,89],
    "virginal":[29,89],
    "electric-piano":[21,108],
    "grand-piano":[21,108],
    "honky-tonk-piano":[21,108],
    "piano":[21,108],
    "toy-piano":[21,108],
    "upright-piano":[21,108],
    "harmonium":[29,89],
    "reed-organ":[29,89],
    "atmosphere-synth":[36,96],
    "bass-synthesizer":[36,96],
    "bowed-synth":[36,96],
    "brass-synthesizer":[36,96],
    "brightness-synth":[36,96],
    "choir-synth":[36,96],
    "crystal-synth":[36,96],
    "echoes-synth":[36,96],
    "effect-synth":[36,96],
    "goblins-synth":[36,96],
    "halo-synth":[36,96],
    "metallic-synth":[36,96],
    "new-age-synth":[36,96],
    "pad-synth":[36,96],
    "poly-synth":[36,96],
    "rain-synth":[36,96],
    "saw-synth":[36,96],
    "sci-fi-synth":[36,96],
    "sine-synth":[36,96],
    "soundtrack-synth":[36,96],
    "square-synth":[36,96],
    "string-synthesizer":[36,96],
    "sweep-synth":[36,96],
    "theremin":[36,96],
    "warm-synth":[36,96],
    "harp":[23,104],
    "cavaquinho":[62,93],
    "cavaquinho-tablature":[62,93],
    "soprano-guitar":[52,93],
    "alto-guitar":[47,88],
    "electric-guitar":[40,86],
    "electric-guitar-treble-clef":[40,86],
    "guitar-steel":[40,83],
    "guitar-steel-treble-clef":[40,83],
    "guitar-nylon":[40,83],
    "guitar-nylon-treble-clef":[40,83],
    "electric-guitar-tablature":[40,86],
    "guitar-nylon-tablature":[40,83],
    "guitar-steel-tablature":[40,83],
    "pedal-steel-guitar":[35,84],
    "baritone-guitar":[35,78],
    "contra-guitar":[31,83],
    "7-string-guitar":[35,83],
    "7-string-guitar-tablature":[35,83],
    "11-string-alto-guitar":[34,86],
    "12-string-guitar":[40,83],
    "5-string-electric-bass":[23,65],
    "5-string-electric-bass-high-c":[23,65],
    "5-string-electric-bass-tab":[23,65],
    "5-string-electric-bass-tab-high-c":[23,65],
    "6-string-electric-bass":[23,70],
    "6-string-electric-bass-tab":[23,70],
    "bass-guitar":[28,65],
    "electric-bass":[28,65],
    "fretless-electric-bass":[28,65],
    "acoustic-bass":[28,62],
    "acoustic-bass-guitar":[28,62],
    "double-bass-plucked":[28,62],
    "bass-guitar-tablature":[28,65],
    "electric-bass-4-str-tab":[28,65],
    "banjo":[48,87],
    "tenor-banjo":[48,83],
    "banjo-tablature":[48,87],
    "irish-tenor-banjo":[43,69],
    "irish-tenor-banjo-tablature":[43,69],
    "tenor-ukulele":[60,81],
    "ukulele":[60,81],
    "ukulele-low-g":[55,81],
    "ukulele-4-str-tab":[60,81],
    "baritone-ukulele":[50,76],
    "mandolin":[55,85],
    "mandolin-tablature":[55,85],
    "alto-mandola":[48,87],
    "mandola":[48,87],
    "tenor-mandola":[48,87],
    "octave-mandolin":[43,73],
    "mandocello":[36,75],
    "mtn-dulcimer-std":[50,90],
    "mtn-dulcimer-std-chrom-tab":[50,90],
    "mtn-dulcimer-baritone":[45,80],
    "mtn-dulcimer-bartn-chrom-tab":[45,80],
    "mtn-dulcimer-bass":[38,78],
    "mtn-dulcimer-bass-chrom-tab":[38,78],
    "lute":[33,79],
    "lute-tablature":[33,79],
    "ren.-tenor-lute-5-course":[48,79],
    "ren.-tenor-lute-6-course":[43,79],
    "ren.-tenor-lute-7-course":[38,79],
    "ren.-tenor-lute-8-course":[38,79],
    "ren.-tenor-lute-9-course":[36,79],
    "ren.-tenor-lute-10-course":[36,79],
    "baroque-lute-13-course":[33,77],
    "theorbo-14-course":[31,71],
    "archlute-14-course":[29,77],
    "balalaika-piccolo":[71,98],
    "balalaika":[64,86],
    "balalaika-prima":[64,86],
    "balalaika-secunda":[57,79],
    "balalaika-alto":[52,74],
    "balalaika-bass":[40,67],
    "balalaika-contrabass":[28,55],
    "bouzouki-3-course":[50,89],
    "bouzouki-4-course":[48,88],
    "guzheng":[38,86],
    "guqin":[36,72],
    "pipa":[45,81],
    "yangqin":[48,89],
    "gayageum":[43,74],
    "koto":[57,83],
    "oud":[36,75],
    "shamisen":[48,79],
    "sitar":[36,84],
    "prim":[64,91],
    "brac":[52,79],
    "bugarija":[43,66],
    "berda":[28,66],
    "celo":[3,60],
    "bandurria":[56,98],
    "bandurria-tablature":[56,98],
    "laud":[44,91],
    "laud-tablature":[44,91],
    "timple-canario":[64,86],
    "timple-canario-tablature":[64,86],
    "strings":[24,108],
    "double-bass":[28,62],
    "violin":[55,88],
    "violins":[55,88],
    "viola":[48,79],
    "violas":[48,79],
    "violoncello":[36,67],
    "violoncellos":[36,67],
    "contrabass":[28,62],
    "contrabasses":[28,62],
    "treble-viol":[50,86],
    "alto-viol":[45,81],
    "pardessus-de-viole":[55,91],
    "tenor-viol":[43,79],
    "baryton":[33,74],
    "viola-da-gamba":[33,74],
    "viola-da-gamba-tablature":[33,74],
    "violone":[31,60],
    "d-violone":[26,55],
    "octobass":[21,31],
    "erhu":[62,81],
    "nyckelharpa":[48,79],
    "ajaeng":[48,75]}

function nomeMidi(p) {
    return ["Dó","Dó♯","Ré","Mi♭","Mi","Fá","Fá♯","Sol","Lá♭","Lá","Si♭","Si"][p%12]+(Math.floor(p/12)-1)
}
function limitesDestino(id,modo,manual) {
    var oficial=extensoes[id]
    if(!oficial && !manual) throw Error("Extensão desconhecida para "+id+". Indique os limites em som real da pauta de destino.")
    var lo=Math.max(oficial?oficial[0]:0,manual?manual[0]:0)
    var hi=Math.min(oficial?oficial[1]:127,manual?manual[1]:127)
    if(modo===4 && lo<=48 && hi>=28) hi=Math.min(hi,48)
    if(lo>hi) throw Error("Os limites escolhidos não correspondem à extensão de "+id+".")
    return [lo,hi]
}
function ajustarOitava(notas,limites) {
    var inferior=-10,superior=10
    notas.forEach(function(n,i){
        inferior=Math.max(inferior,Math.ceil((limites[i][0]-n)/12))
        superior=Math.min(superior,Math.floor((limites[i][1]-n)/12))
    })
    if(inferior>superior) throw Error("O acorde não cabe na extensão disponível. Escolha outra disposição ou outro instrumento.")
    var oitavas=Math.max(inferior,Math.min(0,superior))
    return notas.map(function(n){return n+12*oitavas})
}

var ajudaCamadas = [
    "Contracanto nas pausas • Escolha a pauta e a voz que cantam a melodia. A oficina procura os espaços entre as frases e escreve uma resposta com as notas da harmonia. Experimente uma resposta descendente depois de uma frase que sobe. Se a melodia ocupar todo o trecho, pode não haver resposta.",
    "Background rítmico • São acordes de acompanhamento. O padrão escolhe quando o grupo ataca, sustenta ou faz pausa, e a cifra fornece as notas. Para pontuar uma melodia longa, experimente ataques em contratempo. Escolha uma pauta para receber os acordes ou distribua suas notas entre sopros.",
    "Motivo melódico • É uma pequena ideia com ritmo e contorno próprios. Escolha um desenho, como um arpejo em arco, e indique as cifras. A oficina repete o desenho adaptando suas notas à harmonia de cada compasso. Use uma pauta separada para ouvir como ele dialoga com a melodia.",
    "Bloco sob a melodia • A nota da melodia fica no topo. A oficina acrescenta notas do acorde abaixo dela e procura conduzir as vozes de um ataque ao seguinte. Duas, três ou quatro vozes são o total, incluindo a melodia. A posição fechada aproxima as notas e a aberta afasta as vozes. Para um quarteto, escolha quatro vozes e distribua em novos sopros.",
    "Linha de baixo • A cifra orienta a nota de apoio e o padrão escolhe o caminho entre os acordes. Fundamental e quinta alterna pontos de apoio. Walking cria movimento entre eles. Escolha o contrabaixo de destino e ouça a linha junto da melodia.",
    "Bateria • Escolha uma levada e o trecho. A oficina escreve as peças do kit nos pontos previstos pelo padrão. Você pode testar outra condução mantendo a mesma harmonia. A bateria sozinha dispensa cifras.",
    "Arranjo de conjunto • Parta de uma melodia cifrada. Indique a voz da melodia e a pauta das cifras, escolha o padrão e veja a prévia. A oficina combina respostas nas pausas, acordes nos sopros, baixo e bateria em novas pautas.",
    "Escrever somente cifras • Escolha a pauta que receberá os símbolos e digite os acordes em som real. Separe os compassos com |. Por exemplo, Dm7 | G7 | Cmaj7. Confira a prévia e use Escrever na partitura para inserir as cifras.",
    "Ritmo automático • Escolha a levada pelo nome ou procure jazz swing, 3/4 ou 6/8. Em Gerar, selecione baixo e bateria juntos ou apenas um deles. O baixo segue as cifras e a bateria acompanha o mesmo padrão. Escolha compassos com a fórmula indicada, veja a prévia e clique em Gerar ritmo.",
    "Background melódico • É uma segunda linha que acompanha a melodia principal, inclusive enquanto ela soa. Escolha a voz principal, as cifras e um desenho. A oficina procura manter a linha abaixo da melodia nos encontros. Para obter respostas apenas nos silêncios, escolha Contracanto nas pausas."
]
// Técnicas da tabela de Esquematizando um arranjo. O número da voz conta do agudo.
var tecnicasMapa=[]
function tecnica(codigo,nome,familia,vozes){
    tecnicasMapa.push({codigo:codigo,nome:nome,familia:familia,vozes:vozes||1})
}
;[["Mel","Melodia","mel"],["BgM","Background melódico","bgm"],["BgR","Background rítmico","bgr"]].forEach(function(f){
    tecnica(f[0]+"SU",f[1]+" em solo único",f[2])
    tecnica(f[0]+"SD",f[1]+" em solo dobrado",f[2])
    tecnica(f[0]+"SO",f[1]+" em solo oitavado",f[2])
    for(var n=2;n<=4;n++) tecnica(f[0]+"S"+n,f[1]+" em soli a "+n,f[2],n)
})
tecnica("BgHS","Background harmônico sustentado","hs")
tecnica("BgHH","Background harmônico arpejado","hh")
;["Sustentada","Pouco ativa","Medianamente ativa","Superativa"].forEach(function(nome,i){
    tecnica(["BRSS","BRPA","BRMA","BRSA"][i],"Base rítmica · "+nome,"base")
})
function tecnicaModo(codigo){return 20+tecnicasMapa.findIndex(function(t){return t.codigo===codigo})}
function opcoesTecnica(t){
    if(t.vozes>1) return Array.from({length:t.vozes},function(_,i){return "Voz "+(i+1)+(i===0?" · mais aguda":"")})
    if(t.codigo==="BgHS") return ["Acorde sustentado / terça","Fundamental sustentada","Quinta sustentada","Sétima ou terça sustentada"]
    if(t.codigo.endsWith("SO")) return ["Oitava acima","Oitava abaixo","Linha de referência"]
    return [t.codigo.endsWith("SD") ? "Ao uníssono com o outro instrumento" : "Escrita da técnica"]
}
function eventosTecnica(t,opcao,grade,solo,memoria,bateria,baixo,polifonico,usarBackground) {
    var eventos=[],tam=grade.length,base=t.familia==="base",nivel=["BRSS","BRPA","BRMA","BRSA"].indexOf(t.codigo)
    function emitir(s,d,p,notacao){eventos.push({s:s,d:d,p:p,tpc:notacao})}
    function tocar(s,d,alto,tpc){
        var a=grade[Math.floor(s)],p=[alto],grafia=[tpc]
        if(t.vozes>1) {
            var bloco
            // Experimente a posição fechada e depois a aberta antes de transportar o naipe.
            var linhaEscrita=t.familia==="mel" || usarBackground
            var oitavas=linhaEscrita && !memoria.permitirOitava ? [0] : [0,12,-12,24,-24], ultimoErro
            for(var j=0;j<oitavas.length && !bloco;j++){
                var teto=alto+oitavas[j]
                if(memoria.naipe && (teto<memoria.limites[0][0] || teto>memoria.limites[0][1])) continue
                for(var aberto=0;aberto<2 && !bloco;aberto++){
                    try {bloco=conduzir(a,t.vozes,teto,teto,!!aberto,memoria)}
                    catch(err){ultimoErro=err}
                }
            }
            if(!bloco) throw ultimoErro || Error("A voz superior não cabe no registro do naipe.")
            if(linhaEscrita && bloco[t.vozes-1]!==alto) memoria.oitavaAjustada=true
            var v=bloco[t.vozes-1-opcao]
            p=[v];grafia=[opcao===0?tpc:a.grafia[v%12]]
        } else if(t.codigo.endsWith("SO")) p=[alto+([12,-12,0][opcao])]
        emitir(s,d,p,grafia)
    }
    if(t.familia==="mel" || usarBackground) {
        solo.forEach(function(e){tocar(e.s,e.d,e.p[0],e.tpc[0])});return eventos
    }
    for(var s=0;s<tam;s++){
        var a=grade[s], inicio=s===0 || grade[s-1]!==a, fim=s+1
        while(fim<tam && grade[fim]===a) fim++
        var terna=tam===6, pulso=terna?3:2
        var g=0,d=1
        if(t.familia==="bgm"){if(!inicio && s%2)continue;g=[2,1,0,1][Math.floor(s/2)%4];d=Math.min(2,fim-s)}
        else if(t.familia==="bgr"){if((terna?[0,2,4]:[1,3,6]).indexOf(s)<0)continue;g=2}
        else if(t.familia==="hs"){if(!inicio)continue;g=[1,0,2,a.intervalos.length>3?3:1][opcao];d=fim-s}
        else if(t.familia==="hh"){g=[0,1,2,1][s%4]}
        else if(base){
            var intervalo=[tam,pulso*2,pulso,1][nivel]
            if(!inicio && s%intervalo)continue
            d=Math.min(intervalo,fim-s);g=nivel===0?0:[0,2,1,2][Math.floor(s/intervalo)%4]
        }
        if(bateria){
            var notas=nivel===0?[49]:s===0?[36,42]:s%pulso===0?[38,42]:[42]
            emitir(s,d,notas,notas.map(function(){return null}));continue
        }
        var fundamental=perto(a.raiz,base && baixo?40:60)
        var nota=fundamental+a.intervalos[g%a.intervalos.length]
        if(base && baixo && g===0) nota=perto(a.baixo,40)
        if(t.familia==="hs" && polifonico && opcao===0){
            var notas=a.intervalos.slice(0,4).map(function(x){return fundamental+x})
            emitir(s,d,notas,notas.map(function(n){return a.grafia[n%12]}));continue
        }
        tocar(s,d,nota,base && baixo && g===0 ? a.bt : a.grafia[nota%12])
    }
    return eventos
}

var instrumentosMapa={
    sax:["alto-saxophone","Sax alto"],ten:["tenor-saxophone","Sax tenor"],bar:["baritone-saxophone","Sax barítono"],
    tp:["bb-trumpet","Trompete"],tb:["trombone","Trombone"],tbg:["bass-trombone","Trombone baixo"],
    fl:["flute","Flauta"],ob:["oboe","Oboé"],cl:["bb-clarinet","Clarinete"],fg:["bassoon","Fagote"],
    hn:["horn","Trompa"],eu:["euphonium","Eufônio"],tu:["tuba","Tuba"],vn:["violin","Violino"],
    va:["viola","Viola"],vc:["violoncello","Violoncelo"],cb:["contrabass","Contrabaixo"],bx:["electric-bass","Baixo elétrico"],
    gu:["electric-guitar","Guitarra"],vb:["vibraphone","Vibrafone"],pn:["piano","Piano"],bt:["drumset","Bateria"]
}
// Cada instrumento tem uma função por seção, com voz explícita nos soli.
var roteirosMapa={
    lead:["MelSU","BgMSU","MelSD","MelSU"],eco:["BgMSU","MelSD","BgMSO","BgHS"],harm:["BgHS","BgHH","BgRSU","BgHS"],
    piano:["BgHS","BgHH","BRMA","BgHS"],guitarra:["BRPA","BgHH","BgRSU","BgHS"],baixo:["BRPA","BRMA","BRSA","BRSS"],
    kit:["BRPA","BRMA","BRSA","BRSS"],corda:["BgHS","BgMSU","BgHH","BgHS"]
}
function linhaModelo(chave,funcao,numero){return {chave:chave,funcao:funcao,numero:numero||""}}
function soliModelo(chaves,n){
    return chaves.map(function(c,i){var v=i%n+1;var l=linhaModelo(c,["BgMS"+n+":"+v,"MelS"+n+":"+v,"BgRS"+n+":"+v,"BgHS"]);l.grupo=chaves.map(function(c){return instrumentosMapa[c][1]}).filter(function(c,i,a){return a.indexOf(c)===i}).join(" / ");return l})
}
function linhasModelo(texto){return texto.split(" ").map(function(x){var p=x.split("/");return linhaModelo(p[0],roteirosMapa[p[1]])})}
var modelosMapa=[
    {nome:"Combo de jazz · quarteto com sax",linhas:linhasModelo("sax/lead pn/piano cb/baixo bt/kit")},
    {nome:"Combo · trio de piano",linhas:linhasModelo("pn/piano cb/baixo bt/kit")},
    {nome:"Combo · guitarra e vibrafone",linhas:linhasModelo("gu/guitarra vb/lead bx/baixo bt/kit")},
    {nome:"Combo · quinteto com dois sopros",linhas:soliModelo(["tp","ten"],2).concat(linhasModelo("pn/piano cb/baixo bt/kit"))},
    {nome:"Combo brasileiro · flauta e guitarra",linhas:linhasModelo("fl/lead gu/guitarra bx/baixo bt/kit")},
    {nome:"Jazz band · big band",linhas:soliModelo(["sax","sax","ten","ten"],4).concat(linhasModelo("bar/baixo"),soliModelo(["tp","tp","tp","tp"],4),soliModelo(["tb","tb","tb","tbg"],4),linhasModelo("pn/piano gu/guitarra cb/baixo bt/kit"))},
    {nome:"Orquestra de cordas",linhas:soliModelo(["vn","vn","va"],3).concat(linhasModelo("vc/corda cb/baixo"))},
    {nome:"Orquestra sinfônica · formação reduzida",linhas:soliModelo(["fl","ob","cl"],3).concat(linhasModelo("fg/corda hn/harm tp/eco tb/harm"),soliModelo(["vn","vn","va"],3),linhasModelo("vc/corda cb/baixo"))},
    {nome:"Orquestra de sopros",linhas:soliModelo(["fl","ob","cl"],3).concat(linhasModelo("fg/corda sax/eco ten/harm bar/baixo"),soliModelo(["tp","hn","tb"],3),linhasModelo("eu/harm tu/baixo bt/kit"))},
    {nome:"Naipe com quatro · 2 saxes altos, 2 tenores + baixo e bateria",linhas:soliModelo(["sax","sax","ten","ten"],4).concat(linhasModelo("cb/baixo bt/kit"))}
]
function numerarInstrumentos(colunas){
    var totais={},indices={}
    colunas.forEach(function(c){totais[c.id]=(totais[c.id]||0)+1})
    colunas.forEach(function(c){
        indices[c.id]=(indices[c.id]||0)+1
        var chave=Object.keys(instrumentosMapa).find(function(k){return instrumentosMapa[k][0]===c.id})
        if(!chave) return
        var base=instrumentosMapa[chave][1]
        var semNumero=c.nome.replace(/ [0-9]+$/,"")
        if(semNumero===base) c.nome=base+(totais[c.id]>1?" "+indices[c.id]:"")
    })
}
function montarModelo(idx,total,existentes,melodia) {
    var cols=existentes.map(function(c){return Object.assign({},c)}),usados={},contas={}
    usados[melodia]=true
    var n=Math.min(4,total),secoes=[]
    var frase=total>=16 ? 4*Math.ceil(total/16) : 0
    if(3*frase>=total) frase=4*Math.floor(total/16)
    function limite(i){return i===n ? total : frase ? i*frase : Math.floor(i*total/n)}
    for(var i=0;i<n;i++){
        var fase=n===1?0:Math.round(i*3/(n-1))
        secoes.push({nome:["Apresentação","Desenvolvimento","Tutti","Fecho"][fase],de:limite(i)+1,ate:limite(i+1),celulas:{}})
    }
    modelosMapa[idx].linhas.forEach(function(l){
        var inst=instrumentosMapa[l.chave],k=cols.findIndex(function(c,j){return !usados[j] && c.id===inst[0]})
        contas[l.chave]=(contas[l.chave]||0)+1
        if(k<0){k=cols.length;cols.push({id:inst[0],nome:inst[1]+(contas[l.chave]>1?" "+contas[l.chave]:""),pauta:-1,bateria:l.chave==="bt"})}
        usados[k]=true
        secoes.forEach(function(r,i){var fase=n===1?0:Math.round(i*3/(n-1)),p=l.funcao[fase].split(":")
            r.celulas[k]={modo:tecnicaModo(p[0]),padrao:p[1]?Number(p[1])-1:0,grupo:l.grupo||""}
            if(p[0]==="BgHS" && l.grupo) r.celulas[k].padrao=[1,0,2,3][Number(l.funcao[0].split(":")[1])-1]
            if((l.chave==="bt" || l.chave==="cb" || l.chave==="bx") && fase<3 && idx<=5) {
                var modo=l.chave==="bt"?5:4
                var nome=idx===4?"bossa":idx===2?"funk":fase===0?"two-feel":fase===1?"ride clássico":"comping de caixa"
                var padrao=presets[modo].findIndex(function(x){return x.toLowerCase().indexOf(nome)>=0})
                if(padrao>=0) r.celulas[k]={modo:modo,padrao:padrao}
            }
        })
    })
    numerarInstrumentos(cols)
    return {colunas:cols,trechos:secoes}
}
// Formato que o editor web e o importador do MuseScore compartilham.
function opcoesDoMapa(modo) {
    if(modo===-1 || modo===-2) return [modo===-1?"Manter escrita":"Fazer pausa"]
    if(modo===11) return ["Ao uníssono","Oitava acima","Oitava abaixo"]
    if(modo===12) return ["MelS2(1)","MelS2(2)","MelS3(1)","MelS3(2)","MelS3(3)","MelS4(1)","MelS4(2)","MelS4(3)","MelS4(4)"]
    if(modo===16) return levadasAcordesGL.map(function(p){return p.nome})
    if(modo===15) return ritmos.map(function(r){return r.nome})
    if(modo===13 || modo===14) return ritmos.map(function(r){return r.nome})
    if(modo>=20 && tecnicasMapa[modo-20]) return opcoesTecnica(tecnicasMapa[modo-20])
    return presets[modo] || []
}
function modosDaPauta(bateria) {
    var lista=[-1,-2].concat(bateria?[5,14]:[0,1,2,3,4,9,11,12,13,15,16])
    tecnicasMapa.forEach(function(t,i){if(!bateria || t.familia==="base") lista.push(20+i)})
    return lista
}
function ritmoPorNome(nome){return ritmos.find(function(r){return r.nome===nome})}
function modoDaBase(coluna,cel){
    if(!cel) return -1
    var t=tecnicasMapa[cel.modo-20], base=t && t.familia==="base"
    if(["piano","electric-guitar","harp","vibraphone"].indexOf(coluna.id)>=0 && (base || (t && ["hs","hh","bgr"].indexOf(t.familia)>=0) || cel.modo===15)) return 15
    if(coluna.bateria && (base || cel.modo===5 || cel.modo===14)) return 14
    if(cel.modo===13 || cel.modo===4 || (base && ["contrabass","electric-bass","tuba"].indexOf(coluna.id)>=0)) return 13
    return -1
}
function celulaComEstilo(mapa,coluna,cel){
    if(!mapa.estilo || !cel || cel.estiloProprio) return cel
    var modo=modoDaBase(coluna,cel)
    if(modo<0) return cel
    var indice=ritmos.findIndex(function(r){return r.nome===mapa.estilo})
    return Object.assign({},cel,{modo:modo,padrao:indice})
}
function verificarMapa(d) {
    function exigir(ok,msg){if(!ok) throw Error(msg)}
    function inteiro(n,a,b){return Number.isInteger(n) && n>=a && n<=b}
    exigir(d && d.formato==="oficina-de-arranjo" && d.versao===1,"Formato ou versão de mapa incompatível.")
    exigir(typeof d.projeto==="string" && /^[a-zA-Z0-9-]{1,80}$/.test(d.projeto),"Identificador de mapa inválido.")
    exigir(typeof d.titulo==="string" && typeof d.modelo==="string","Informe o título e a formação.")
    exigir(inteiro(d.compassos,1,9999),"Número de compassos inválido.")
    exigir(Array.isArray(d.colunas) && d.colunas.length>0 && Array.isArray(d.trechos) && d.trechos.length>0,"Inclua ao menos um instrumento e um trecho.")
    exigir(inteiro(d.melodia,0,999) && inteiro(d.harmonia,0,999) && inteiro(d.voz,1,4) && inteiro(d.fonte,0,1) && typeof d.cifras==="string" && typeof d.gravar==="boolean","Confira a pauta da melodia e a fonte das cifras.")
    exigir(d.estilo===undefined || d.estilo==="" || !!ritmoPorNome(d.estilo),"Estilo musical desconhecido.")
    var chaves=[],pautas=[],fim=0
    d.colunas.forEach(function(c){
        exigir(c && typeof c.nome==="string" && c.nome.trim() && typeof c.uid==="string" && /^[a-zA-Z0-9-]{1,80}$/.test(c.uid) && chaves.indexOf(c.uid)<0,"Identificação de instrumento inválida.")
        exigir(Object.keys(instrumentosMapa).some(function(k){return instrumentosMapa[k][0]===c.id}) && c.bateria===(c.id==="drumset"),"Instrumento desconhecido.")
        exigir(inteiro(c.pauta,-1,999) && (c.pauta===-1 || pautas.indexOf(c.pauta)<0 && c.pauta!==d.melodia),"Separe as pautas dos instrumentos e a da melodia.")
        chaves.push(c.uid);pautas.push(c.pauta)
    })
    d.trechos.forEach(function(r){
        exigir(r && typeof r.nome==="string" && r.nome.trim() && inteiro(r.de,fim+1,d.compassos) && inteiro(r.ate,r.de,d.compassos),"Confira a ordem e os compassos de cada trecho.")
        fim=r.ate
        exigir(r.celulas && typeof r.celulas==="object" && !Array.isArray(r.celulas),"Tabela de técnicas inválida.")
        Object.keys(r.celulas).forEach(function(k){
            var c=r.celulas[k]
            exigir(/^(0|[1-9]\d*)$/.test(k) && Number(k)<d.colunas.length && c && modosDaPauta(d.colunas[k].bateria).indexOf(c.modo)>=0,"Técnica incompatível com o instrumento.")
            exigir(inteiro(c.padrao,0,opcoesDoMapa(c.modo).length-1),"Padrão ou voz do soli fora da lista.")
        })
    })
    if(d.aplicar){exigir(inteiro(d.aplicar.secao,-1,d.trechos.length-1) && inteiro(d.aplicar.instrumento,-1,d.colunas.length-1) && (d.aplicar.secao>=0 || d.aplicar.instrumento===-1),"Confira o trecho a refazer.")}
    numerarInstrumentos(d.colunas)
    return d
}
