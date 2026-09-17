# Personalidade e atuação da Emy

## Escopo
Identidade compartilhada em Spark, Mind e Insight, com atuação na cena principal de `Home.jsx`.
Sem alteração de autenticação, créditos, planos, banco, rotas ou dependências.
O mascote flutuante nativo mantém sua orquestração anterior; não foi refeito nesta etapa.

## Contrato e fluxo
`supabase/functions/emy-chat/emyPersonality.ts` contém a identidade compartilhada.
`supabase/functions/_shared/emyBehavior.ts` valida `behavior` no backend e no frontend.
O campo versionado contém somente intenção, emoção, pose, olhar, intensidade, duração e seriedade.
Ausência/versão inválida mantém o caminho legado. Valores e campos desconhecidos não viram comandos.
A introdução válida gerada pela Emy é preservada; introduções fixas ficam como fallback.
Em Spark, a ironia pertence à fala da Emy, não automaticamente a `options[].text`.
Geração/refinamento, limites de opções, tags, contexto, seleção e ações de Insight permanecem separados da atuação.

## Apresentação
`useEmyPerformance` limita a duração e cancela gestos ao sair da cena ou trocar de mensagem.
Uma atuação explícita substitui a pose inicial de ideia sem bloquear a liberação de texto/voz/botões.
Contato visual usa alvo normalizado; interação manual e olhares de botões têm prioridade.
A atuação funciona sem áudio. Poses manuais voltam a ficar disponíveis ao terminar uma reação.

## Inatividade
Tempos totais configuráveis em `EMY_IDLE_TIMING`: tédio 25 s; preguiça 120 s; recuperação 240 s.
Resposta em andamento, teclado aberto, chamada e interação ativa pausam o ciclo; textos longos recebem tempo adicional de leitura.
Uma nova atividade reinicia o relógio. Sem atividade, a recuperação não dispara ciclos repetitivos.
Não há mensagens automáticas nem chamadas de IA no relógio de inatividade.
A pose apoiada completa usa o asset noturno e o foco mobile existentes. Outros casos usam pose segura; preguiça reduz velocidade/amplitude dos movimentos disponíveis.

## Validação e ativação
Testes novos: `src/components/emy/emyBehavior.test.js` e `emyModePersonality.test.js`.
O segundo arquivo executa os normalizadores reais da Edge Function em ambiente sem rede/autenticação/cobrança.
Comandos principais: `node --test src/components/emy/emyBehavior.test.js src/components/emy/emyModePersonality.test.js` e `npm run build`.
Também foram executados os testes já existentes de PNGs, voz, layout de balão e microfone. Checagem isolada de tipos: `node node_modules/typescript/bin/tsc -p jsconfig.emy-behavior.json`.
A identidade na geração só entra em produção após publicação da função `emy-chat` com seus imports locais.
Push, deploy e migrações ficam fora do escopo. Teste visual no dispositivo e geração real publicada permanecem como validações separadas. Consulte `docs/emy-personality-review.md` para os resultados da revisão.
