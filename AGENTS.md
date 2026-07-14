# Emy — Instruções permanentes do projeto

## Contexto do app
Emy é um app mobile de assistente de relacionamentos com IA. O foco é comunicação afetiva, interpretação de conversas, criação de mensagens e orientação emocional.

O app é feito em React, vindo do Base44, sincronizado com GitHub. As alterações devem ser feitas no código, com cuidado para não quebrar a integração com Base44.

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
- mostrar “Emy” e símbolo do modo
- quando a Emy estiver respondendo, pode mostrar status como “Analisando sua situação…”
- o círculo da Emy deve ficar estático, sem pulsar ou animar
- o botão de menu lateral e o botão de opções do chat devem usar ícones brancos/claros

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
- preservar integração com Base44

## Fluxo de trabalho
Sempre que eu pedir uma mudança:
1. Analise os arquivos envolvidos.
2. Diga quais arquivos serão alterados.
3. Se a tarefa for pequena, altere somente o necessário.
4. Mostre o diff.
5. Espere minha confirmação antes de eu fazer commit/push.

## Preferência do dono do projeto
O dono do projeto prefere mudanças manuais, controladas, pequenas e visuais antes de mudanças grandes.
Evite refatorações grandes sem pedir autorização.
