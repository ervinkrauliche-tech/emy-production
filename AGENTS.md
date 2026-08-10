# Emy — Instruções permanentes do projeto

## Contexto do app
Emy é um app mobile de assistente de relacionamentos com IA. O foco é comunicação afetiva, interpretação de conversas, criação de mensagens e orientação emocional.

O app é desenvolvido em React e utiliza uma infraestrutura própria composta por GitHub, Vercel, Supabase e IONOS. Todas as alterações devem ser feitas diretamente no código do projeto, preservando a arquitetura atual e evitando dependências externas desnecessárias.

## Identidade visual
O visual da Emy deve seguir um estilo:
- escuro premium
- minimalista
- elegante
- emocional, mas não infantil
- inspirado em apps como ChatGPT, Apple e interfaces premium
- usando bolhas, cápsulas, círculos integrados e bordas suaves
- fundo principal escuro, próximo de #0B0D12
- cards levemente mais claros
- bordas sutis com rgba branco baixo
- dourado apenas para Deluxe, assinatura, coroa, destaque premium ou ações principais
- roxo apenas para detalhes da Emy, memória, IA ou destaque secundário
- evitar excesso de brilho
- evitar componentes grandes demais
- manter tudo compacto e confortável em mobile

## Regras de UI
Sempre que ajustar componentes visuais:
- priorizar mobile
- manter espaçamentos compactos
- manter altura consistente entre botões
- usar border-radius alto
- preferir cápsulas e bolhas
- evitar botões quadrados
- evitar aparência genérica de dashboard
- evitar cinza apagado em ícones importantes
- ícones principais devem ficar claros/brancos quando estiverem no topo ou em botões de ação
- elementos conectados devem parecer uma peça única, não botões grudados de forma estranha

## Menu lateral
O menu lateral é um ponto central da experiência.

Regras:
- manter visual escuro premium
- botões compactos
- itens alinhados
- títulos recentes discretos
- rodapé com Perfil e Configurações deve ficar elegante
- Perfil deve mostrar avatar + primeiro nome
- Configurações deve mostrar apenas engrenagem
- se Perfil e Configurações forem conectados, devem parecer uma única cápsula limpa
- a engrenagem deve ficar integrada à cápsula, não parecer uma bolha externa pesada
- manter cliques separados:
  - área do perfil abre Perfil
  - engrenagem abre Configurações

## ChatHeader
O botão da Emy no topo do chat deve:
- parecer uma bolha/cápsula premium
- ter círculo à esquerda integrado à bolha
- manter altura compacta
- mostrar "Emy" e símbolo do modo
- quando a Emy estiver respondendo, pode mostrar status como "Analisando sua situação..."
- o círculo da Emy deve ficar estático, sem pulsar ou animar
- o botão de menu lateral e o botão de opções do chat devem usar ícones brancos/claros

## Grade mobile da personagem Emy
Ao posicionar a personagem Emy no chat mobile:
- barra superior ocupa 6–8% da altura
- mensagens ocupam 8–58% da altura
- zona da Emy ocupa 52–88% da altura, ancorada à base e abaixo das mensagens
- campo de mensagem ocupa 88–96% da altura
- manter margem inferior segura de 4–6%
- a Emy não deve cobrir mensagens
- somente braços/mãos podem sobrepor o campo em interações específicas
- bolhas usam margens laterais de cerca de 7%
- bolhas têm largura usual até 68%, podendo chegar a 76% em textos longos
- a última mensagem deve permanecer acima da zona protegida ou o chat deve rolar

## Perfil
A tela de Perfil deve seguir o mesmo padrão novo:
- avatar grande centralizado
- nome e e-mail bem alinhados
- botão Editar Perfil em cápsula
- cards premium para plano, créditos e informações
- configurações em card com linhas
- modal de edição como bottom sheet escuro com bordas arredondadas

## Configurações
A tela de Configurações deve:
- seguir a mesma linguagem visual do Perfil e Menu
- usar cards compactos
- ícones em círculos
- linhas limpas
- toggles premium
- bottom sheets arredondados
- evitar aparência genérica ou pesada

## Modos da Emy
Existem três modos principais:
- sparks: cria mensagens prontas
- insight: interpreta conversas e sinais
- mind: conversa livre e acolhedora

Nunca quebrar a lógica dos modos.

## Arquitetura do projeto
A Emy utiliza exclusivamente a seguinte infraestrutura:

- GitHub para versionamento
- Vercel para hospedagem e deploy
- Supabase para autenticação, banco de dados, storage e funções
- IONOS para gerenciamento do domínio `useemy.com`

Nunca adicionar dependências da Base44, Render ou qualquer outra plataforma anteriormente utilizada, salvo autorização explícita.

## Regras importantes de segurança técnica
Antes de editar:
- identificar o arquivo correto
- alterar o mínimo necessário
- não mexer em arquivos fora do escopo pedido
- não alterar autenticação
- não alterar créditos
- não alterar plano do usuário
- não alterar banco de dados
- não alterar rotas sem pedido explícito
- não alterar lógica do chat sem pedido explícito
- preservar a arquitetura atual baseada em GitHub, Vercel, Supabase e IONOS
- evitar criar novas dependências externas desnecessárias
- manter compatibilidade com o ambiente de produção

## Fluxo de trabalho
Sempre que eu pedir uma mudança:
1. Analise os arquivos envolvidos.
2. Diga quais arquivos serão alterados.
3. Explique brevemente o impacto da alteração.
4. Se a tarefa for pequena, altere somente o necessário.
5. Mostre o diff.
6. Espere minha confirmação antes de eu fazer commit ou push.

## Preferência do dono do projeto
O dono do projeto prefere mudanças manuais, controladas, pequenas e visuais antes de mudanças grandes.

Evite refatorações grandes sem pedir autorização.

Sempre priorize:
- estabilidade
- segurança
- clareza do código
- facilidade de manutenção
- consistência visual
- experiência mobile

Antes de sugerir novas bibliotecas, dependências ou mudanças estruturais, verifique se a solução pode ser implementada utilizando a arquitetura atual.
