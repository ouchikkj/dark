# DARK · Lanterna 0.5.0

Extensão de iluminação para Owlbear Rodeo. Base: Dynamic Fog oficial, GPL-3.0.

## Atualização
Instale https://ouchikkj.github.io/dark/lantern/manifest-0.5.0.json e desative a instalação anterior. Não mantenha Dynamic Fog / Smoke & Spectre gerando luzes na mesma sala. As paredes desenhadas e os metadados da versão 0.1 são preservados. O menu de importação copia luzes e portas do Dynamic Fog original.

## Na sessão
- Botão direito no token → Acender lanterna. O painel principal também permite adicionar.
- Aba Lanterna: ligar/desligar, feixe aberto/fechado/ambiente, alcance e Apontar no mapa. Clique ou arraste para apontar; Esc encerra. Não gira a arte do personagem.
- Ajustes: direção fina, suavidade de sombra e dono da visão. Somente o mestre atribui o dono.
- Aba Cena (mestre): Escuridão, Apagão, visão compartilhada/individual, prévia por jogador, feixe natural e atmosfera opcional.
- Visão individual usa o dono definido em Ajustes; se não houver dono explícito, usa o criador do token. Isso não concede permissão de edição do token. Configure permissões pelo próprio Owlbear.
- Luzes ambientes são secundárias: disponíveis somente quando alcançadas pela visão primária do jogador. Em visão individual, as lanternas primárias de outros jogadores não revelam áreas para você.
- Falhar 4 s cria três quedas lentas de intensidade. Normalizar cancela a falha. A expiração usa um timestamp compartilhado e não depende do mestre continuar conectado. Apagão apaga todas as luzes até o mestre encerrá-lo.
- Escurecer salva a cor e preenchimento anteriores. Restaurar névoa anterior, em Preparar mapa e importar, recupera essas configurações e encerra apagão.

## Visual
O motor nativo calcula paredes, portas e penumbra. O shader próprio processa a cena já composta, com irregularidade discreta, contraste entre centro e borda e poeira/névoa leves opcionais. Não amostra imagens escondidas nem borra a visibilidade. Preto RGB zero permanece zero em todos os modos; cores naturais e alfa são preservados. O acabamento considera até 16 fontes simultâneas; fontes adicionais mantêm a iluminação nativa. Não é ray tracing 3D nem simulação volumétrica física.

A textura usa a visibilidade já composta, não uma máscara de oclusão separada para cada fonte. Em áreas visíveis por múltiplas lanternas, o acabamento pode se sobrepor sem a mesma separação física das sombras individuais. A névoa do mestre pode ser semitransparente: a prévia filtra as fontes, mas a opacidade final deve ser conferida em um cliente de jogador.

## Testes
npm ci; npx playwright install chromium; npm test; npm run build.
- Shader compilado e renderizado no Skia/CanvasKit real: preto opaco, centro/borda e queda de intensidade.
- SDK simulado no Chromium: permissão de apontar, atribuição de dono, visão individual, remoção de fontes ao trocar observador, apagão, expiração de evento, restauração da névoa, painel e botões.
- A aparência no Owlbear e o comportamento simultâneo de mestre e jogador continuam exigindo validação em sala real. Não confundir estes testes com validação completa do host.

## Roteiro em sala
Use um corredor com esquina e porta. Confira do cliente do jogador: luz não atravessa parede/porta; abrir porta revela passagem; movimentar/apontar acompanha o personagem; apagar elimina a fonte; trocar de dono remove a visão antiga; recarregar mantém configurações; trocar de cena não deixa fontes anteriores. Poeira/névoa não devem iluminar preto. Comece com Atmosfera: Nenhuma e compare os modos depois. Se um efeito não for compatível com o cliente, desligue Feixe natural e Atmosfera para manter a iluminação nativa.

## Fonte e licença
Código completo em source.zip. Publicar dist/ sob /dark/lantern/. Origem: https://github.com/owlbear-rodeo/dynamic-fog. LICENSE e NOTICE.md acompanham a distribuição.

## Correção 0.5.0
O feixe natural usa composição SRC_OVER com alfa limitado a 0,32, sem reler a textura da cena. Não clareia áreas ocultas. A atmosfera varia discretamente a sombra, sem pintar fumaça sobre o mapa. Testado no Skia com textura, deslocamento e escala; isso não substitui validação em uma sala real.

## Alterações 0.5.0
O acabamento saiu de POST_PROCESS e usa DRAWING, abaixo da névoa e dos personagens. Feixe natural também altera a luz nativa: borda angular ampla, queda radial mais suave e pequena luz auxiliar próxima, sujeita às paredes. Não altera os parâmetros salvos dos tokens; desligar restaura o perfil básico. Não simula iluminação 3D ou luz indireta física. Validação automatizada inclui a camada do efeito e alternância do perfil; resultado visual na sala ainda requer confirmação.

## Iluminação 0.5.0
Penumbra: Breu, Sutil (padrão) ou Mais visível. A luz auxiliar ao redor do personagem usa as paredes nativas e não ativa luzes secundárias. Feixe natural combina núcleo, transição angular ampla e espalhamento frontal curto. A névoa global permanece opaca. Três fontes nativas por lanterna, incluindo duas auxiliares sem sombras suaves para limitar custo. Não é iluminação indireta física; exige avaliação visual na sala real.

## Origem da luz 0.5.0
Ajustes > Saída da luz: avanço e lado em casas da grade, independentes do alcance. Padrão 0,3 casa à frente, lateral zero. A posição acompanha a direção do feixe; não reconhece automaticamente a mão na imagem. Espelhar o token inverte o lado. Feixe, espalhamento e textura compartilham a origem; penumbra e luz ambiente continuam no centro. Voltar ao centro zera os dois ajustes. Testes automatizados de posição, rotação, espelhamento, alcance independente e controles; alinhamento visual depende da arte de cada token.

## HUD e atmosfera 0.5.0
Controles visuais no início da aba Cena; atalhos Limpo, Poeira e Neblina; visão e jogadores recolhidos. Atmosfera com cor premultiplicada, partículas em movimento e névoa em duas escalas; intensidade ajustável de 25 a 200%. Composição DRAWING abaixo da névoa nativa, sem ler a cena ou usar pós-processamento. Testes Skia confirmam diferença visível, movimento, intensidade e oclusão por máscara opaca composta depois; não substituem validação do motor Owlbear.

## Atmosfera ambiental 0.5.0
Poeira e névoa agora cobrem o ambiente com intensidade base de 45%, com destaque adicional dentro do feixe. Continuam na camada DRAWING sob a névoa nativa: nenhum novo item de luz, alteração de parede ou transparência da névoa é usado. Apagão remove também a atmosfera. A proteção depende da névoa e das paredes configuradas na cena; a visão do mestre pode mostrar áreas que os jogadores não veem.

## Origem presa à mão 0.5.0
Tokens de imagem usam uma âncora a 24% da largura e 73% da altura, ajustada à pose fornecida de Kevin. Conversão usa DPI, offset da imagem, escala, espelhamento e rotação do corpo. Apontar não gira a âncora ao redor do peito; apenas o avanço de 0,08 casa acompanha o feixe. Lanternas anteriores adotam o novo padrão sem os deslocamentos antigos, até salvar explicitamente um modo. Restaurar posição da mão reaplica o padrão. Não é reconhecimento automático de pose e imagens com margens diferentes podem exigir ajustes.

## Atmosfera, Forecast e direção 0.5.0
Composição na camada RULER, zIndex 0, como o Weather oficial para mapas, acima das imagens e abaixo da névoa. Direção inicial de 180 graus; o antigo zero sem marca de ajuste migra para baixo. Forecast deve ser executado pela interface nativa: o plugin consome formas FOG e cria paredes blocking=true; botão reconhece formas e importa metadados de portas Dynamic Fog existentes. Não chama APIs privadas do Forecast e não detecta portas automaticamente. Validação automatizada aprovada; atmosfera com escuridão e colisões Forecast requerem validação na sala real.

## Portas sincronizadas 0.5.0
Quando existem metadados de portas do Dynamic Fog original, eles são a fonte de verdade para colisões, indicadores e edição pelo DARK, em vez da cópia importada. Inclui lista vazia para exclusões. Corrige também conexão indevida entre contornos abertos e reconstrução de recortes ao alterar portas. Não amplia automaticamente aberturas nem apaga paredes da cena. Validação automatizada; passagem no mapa real ainda precisa ser confirmada.

## Holofote 0.5.0
Tipo Holofote: luz PRIMARY circular 360 graus, falloff 2,4, centrada no token. Funciona sem outra lanterna, respeita paredes, visão individual e apagão. Mantém alcance ao alternar tipo. Acabamento e atmosfera suportam perfil circular sem divisão angular degenerada. Não muda automaticamente lanternas existentes.
