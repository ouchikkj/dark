# DARK · Lanterna — protótipo 0.1.0

Extensão independente baseada no Dynamic Fog oficial (GPL-3.0).

## Instalar
https://ouchikkj.github.io/dark/lantern/manifest-0.1.0.json

Desative Dynamic Fog e Smoke & Spectre nesta sala ao experimentar esta alternativa. Não apague as formas de névoa existentes. Instale e habilite DARK · Lanterna. O painel do mestre oferece importar luzes e portas do Dynamic Fog sem remover os metadados originais.

## Usar
1. Clique com o botão direito no token → Acender lanterna.
2. Em Lanterna · ajustar e apontar, escolha feixe Aberto ou Fechado e alcance em casas da grade.
3. Botão direito → Apontar lanterna. Clique ou arraste sobre o mapa; Esc volta à ferramenta anterior. A direção também pode ser regulada pelo controle deslizante.
4. No painel DARK · Lanterna, o mestre escolhe Escurecer a cena. Essa ação salva cor e preenchimento anteriores; Restaurar névoa anterior os recupera.
5. Desenhe paredes com as ferramentas de névoa e use Portas na barra de névoa. A imagem do mapa não gera paredes automaticamente.

## Incluído
Feixes com ângulos interno/externo distintos, queda gradual de alcance, raio de fonte pequeno para penumbra nativa, movimento por vínculo nativo, luz ambiente secundária, ligar/desligar preservando ajustes, direção separada da rotação do personagem. Luzes locais reconstruídas em cada cliente a partir dos metadados compartilhados. Visão compartilhada como na base oficial; não é visão individual por dono. Cores do mapa preservadas.

## Limites do protótipo
A suavidade e o bloqueio usam o motor nativo, não um renderizador físico 3D. Não há poeira, irregularidade de textura, fumaça, tremores, falhas ou iluminação volumétrica nesta versão. Esses efeitos dependem de validar recorte seguro por paredes. A pequena luz auxiliar ao redor do token facilita selecioná-lo. O mestre pode enxergar a névoa de maneira diferente: avalie a opacidade com um jogador real.

## Verificação em sala (ainda necessária)
Use um corredor com esquina e porta; dois clientes, mestre e jogador. Confira: cone aponta para o clique; porta bloqueia/abre sem vazamento; arrastar personagem acompanha luz; apagar elimina o feixe; recarregar e trocar cena não duplicam luzes; atualizar direção não gira token. Compare a visão do jogador, não apenas a do mestre. Ajuste a orientação se o motor divergir da convenção adotada no protótipo.

## Desenvolvimento
Node.js, npm ci, npm run build. Publicar dist/ em /dark/lantern/. Código original e modificações sob GPL-3.0; veja LICENSE e NOTICE.md.
