// Os roteiros são convertidos em células comuns do mapa JSON.
var ideiasArranjo = [
    {nome:"Crescimento gradual",descricao:"Introdução com acompanhamento, tema em solo, entrada do naipe, contraste e retorno em conjunto."},
    {nome:"Diálogo entre grupos",descricao:"Alterna os portadores da melodia entre os trechos e reserva o conjunto para o retorno."},
    {nome:"Soli, solo e retomada",descricao:"Apresenta o tema em bloco, reduz a textura no centro e retoma o conjunto no final."}
];
function montarRoteiro(formacao,ideia){
    var modelo=montarModelo(formacao,48,[],-1);
    var cols=modelo.colunas, original=modelo.trechos;
    function tecnica(codigo,voz,grupo,nota){
        return {modo:tecnicaModo(codigo),padrao:voz||0,grupo:grupo||"",nota:nota||""};
    }
    function pausa(){return {modo:-2,padrao:0};}
    var portadores=[];
    cols.forEach(function(col,i){
        var cel=original[1].celulas[i],t=tecnicasMapa[cel.modo-20];
        if(t && t.familia==="mel")portadores.push(i);
    });
    if(!portadores.length)portadores.push(0);
    var grupos=[];
    portadores.forEach(function(i){
        var grupo=original[1].celulas[i].grupo||"Solo "+i;
        var existente=grupos.find(function(g){return g.nome===grupo;});
        if(existente)existente.indices.push(i);
        else grupos.push({nome:grupo,indices:[i]});
    });
    var primeiro=grupos[0], segundo=grupos[1]||primeiro;
    var solo=primeiro.indices[0];
    var alternativo=grupos.length>1?segundo.indices[0]:primeiro.indices[1];
    if(alternativo===undefined)alternativo=solo;
    function base(i,fase,secao){
        var col=cols[i],id=col.id;
        if(col.bateria)return tecnica(fase==="final"?"BRSS":fase==="intro"?"BRPA":ideia===1?"BRPA":ideia===2?"BRSA":secao===1?"BRPA":secao===4?"BRSA":"BRMA");
        if(id==="contrabass" || id==="electric-bass" || id==="tuba")
            return tecnica(fase==="final"?"BRSS":fase==="intro"?"BRPA":ideia===1?"BRPA":ideia===2?"BRSA":secao===1?"BRPA":"BRMA");
        if(["piano","electric-guitar","vibraphone","harp"].indexOf(id)>=0){
            if(fase==="final")return tecnica("BgHS");
            return {modo:16,padrao:ideia===1?1:ideia===2?6:0,estiloProprio:true};
        }
        return null;
    }
    var descricoes=[
        ["Ambiente harmônico e entrada da base","Melodia em solo com acompanhamento leve","Entrada do primeiro naipe","Melodia em outro grupo ou dobrada","Retorno de todos os portadores da melodia"],
        ["Apresentação do motivo de acompanhamento","Primeira fala do instrumento principal","Resposta do segundo portador","Nova fala do primeiro portador","Reunião dos grupos na retomada"],
        ["Acordes sustentados preparando o tema","Tema em soli","Redução para solo","Solo alternativo e resposta melódica","Retomada em soli de conjunto"]
    ];
    var trechos=[
        {nome:"Introdução",de:1,ate:8},
        {nome:"Tema 1",de:9,ate:16},
        {nome:"Tema 2",de:17,ate:24},
        {nome:"Tema 3",de:25,ate:32},
        {nome:"Tema 4",de:33,ate:40},
        {nome:"Fechamento",de:41,ate:46},
        {nome:"Acorde final",de:47,ate:48}
    ];
    trechos.forEach(function(t,s){
        t.celulas={};
        t["Caráter"]=s<5?descricoes[ideia][s]:s===5?"Recolhe a textura e prepara a conclusão":"Sustentação final";
        t["Dinâmica"]=s===0?"mp":s===6?"f":s===4?"f":s===2 && ideia===2?"mp":"mf";
        var fase=s===0?"intro":s===6?"final":"tema";
        cols.forEach(function(col,i){
            var acompanhante=base(i,fase,s);
            t.celulas[i]=acompanhante||pausa();
            if(portadores.indexOf(i)>=0)t.celulas[i]=pausa();
            if(s===0){
                if(!acompanhante && (ideia===2 || i===solo))t.celulas[i]=tecnica("BgHS");
                return;
            }
            if(s===6){
                var sustentado=original[3].celulas[i];
                t.celulas[i]=col.bateria?pausa():Object.assign({},sustentado);
                return;
            }
            if(s===5){
                if(i===solo)t.celulas[i]=tecnica("BgMSU");
                return;
            }
            var indices;
            if(ideia===0)indices=s===1?[solo]:s===2?primeiro.indices:s===3?segundo.indices:portadores;
            if(ideia===1)indices=s===1?[solo]:s===2?[alternativo]:s===3?[solo]:portadores;
            if(ideia===2)indices=s===1?portadores:s===2?[solo]:s===3?[alternativo]:portadores;
            if(indices.indexOf(i)>=0){
                var cel=original[1].celulas[i],tecnicaOriginal=tecnicasMapa[cel.modo-20];
                t.celulas[i]=indices.length>1 && tecnicaOriginal && tecnicaOriginal.familia==="mel"?
                    Object.assign({},cel):tecnica("MelSU");
            }else if(!acompanhante && (s===3 || ideia===1) && i===alternativo){
                t.celulas[i]={modo:0,padrao:1,nota:"Resposta nos espaços da melodia principal."};
            }else if(ideia===2 && s===3 && i===solo && i!==alternativo){
                t.celulas[i]=tecnica("BgMSU");
            }
        });
    });
    return {colunas:cols,trechos:trechos};
}
