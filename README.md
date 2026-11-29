# Oficina de arranjo GL (Groove Lab)

[Abra o editor de mapas](https://glauberlasantiago.github.io/oficina-de-arranjo/).

Escolha uma formação, indique o número de compassos e carregue a grade. Cada célula define uma técnica e um padrão para um instrumento em um trecho. Em **1.4 Estilo musical**, escolha a levada de baixo e bateria e a fórmula de compasso correspondente à partitura. A grade identifica a levada nas células de acompanhamento. Em **Editar célula**, marque **Usar padrão próprio nesta célula** para escolher uma exceção. Mapas anteriores continuam usando seus padrões individuais até você escolher um estilo. As indicações de caráter, dinâmica e andamento são anotações de planejamento.

Na configuração padrão, a voz 1 da primeira pauta fornece a melodia e a mesma pauta fornece as cifras. Em MelS4, a voz 1 do naipe toca a melodia em som real e as demais harmonizam abaixo dela, no mesmo ritmo. Uma segunda pauta melódica opcional fornece a voz 1 para os backgrounds melódicos, inclusive nos trechos em pausa. Quando ela está ausente, a Oficina gera o background. Reserve as pautas de origem e atribua os instrumentos de destino às células do mapa.

O arquivo JSON contém a formação, os trechos, as técnicas, as vozes de soli, as pautas de origem e o escopo da aplicação. A partitura fica no MuseScore. O editor guarda o rascunho no navegador do dispositivo.

## Aplicar um mapa

1. Baixe o ZIP do plugin na página do editor. Extraia a pasta Oficina_de_Arranjo na pasta de plugins das preferências do MuseScore Studio 4.7. Recarregue e habilite o plugin no gerenciador.
2. No site, exporte o JSON. Abra sua partitura no MuseScore e execute Oficina de arranjo GL (Groove Lab).
3. Abra o JSON, confira os destinos e a prévia e clique em Aplicar à partitura. Ctrl+Z desfaz a escrita.

Para revisar, reabra o mesmo JSON no site, altere a técnica e selecione a seção e o instrumento na etapa 3. O importador reconhece os destinos da aplicação anterior pelo identificador do projeto e do instrumento, guardados na partitura. Salve a partitura para manter essa associação. A opção de carregar uma nova formação inicia um novo projeto.

O site é estático. O catálogo e a validação do formato são compartilhados com o plugin em plugin/Musica.js.

    
## Levadas do Groove Lab e Tropical Drums

A versão 4.3.0 incorpora os 20 desenhos rítmicos de acordes do [GL Groove Lab](https://glauberlasantiago.github.io/gl-maker-groove-lab-maker/) e os 33 padrões de bateria do [Tropical Drums](https://glauberlasantiago.github.io/tropical-drums-gl-maker/). As notas dos acordes são calculadas a partir das cifras da partitura. Os novos baixos usam os ataques do bumbo como referência, alternando fundamental e quinta. A importação atual utiliza as posições rítmicas da bateria. As diferenças de intensidade dos golpes do aplicativo de origem ficam para uma etapa posterior.

O seletor geral possui 165 levadas. Piano e guitarra podem seguir o estilo geral ou usar uma das 20 levadas GL por célula. O ciclo rítmico recomeça no início de cada trecho. Quando um desenho GL ocupa mais compassos do que o número declarado na origem, seu ciclo é ampliado até conter todos os eventos. Ciclos mais curtos são completados com pausas.
