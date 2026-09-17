# Emy — memória v2: implementação e revisão

Data: 2026-09-15. Repositório: `C:\dev\emy-production`. Base: `67b71e9`, branch `codex/mascot-microphone`.

## Estado da entrega

Implementação local concluída. A migração NÃO foi aplicada, a Edge Function NÃO foi publicada e nenhum commit ou push foi feito nesta tarefa. A nova memória depende da ativação coordenada do banco, backend e frontend. Não confundir build local aprovado com funcionamento validado em produção.

O mecanismo antigo deixou de ser usado pelo adaptador e pela função de chat modificados. A tabela antiga e suas informações não foram apagadas nem importadas automaticamente. Quando o servidor novo ainda não existe, a interface informa a indisponibilidade; a recuperação de memória pode falhar sem impedir uma resposta normal.

## Estrutura

- SOUL: `supabase/functions/emy-chat/emyPersonality.ts` continua sendo a única identidade de execução. Não foi modificado. A descrição na interface é apenas um resumo público.
- Memórias: `emyMemory.ts` define preferências, fatos e acontecimentos, com dono, contexto, modos, origem, validade e revisão.
- Habilidades: `emySkills.ts` contém procedimentos versionados de composição/refinamento Sparks, escuta Mind e análise Insight. Não executam código fornecido por conversas nem se reescrevem automaticamente.
- Aprendizado: somente propostas conservadoras de preferências de comunicação declaradas pelo usuário. Exigem opt-in e aprovação. São contexto persistido, não treinamento dos pesos do modelo.
- Persistência: `emyMemoryStore.ts` centraliza acesso com dono explícito, confirmação de gravação, deduplicação, revisão e aprovação transacional.

A interface separa Alma, Sobre você, Lembranças, Habilidades, Aprendizados e Desativadas. O indicador da conversa distingue gravação confirmada, referências consultadas e propostas ainda pendentes.

## Regras de uso e proteção

A política tem três estados: desligada, automática e fixada. Desligar prevalece sobre campos antigos ou referências de um refinamento anterior. Essa opção impede recuperação e propostas automáticas; um comando manual explícito de salvar continua sendo uma autorização independente.

As configurações de uso/aprendizado são locais por conta e dispositivo. As memórias são remotas por usuário autenticado. Falha ao ler configurações não reativa a memória. O opt-in de aprendizado começa desligado.

A seleção automática usa correspondência textual, contexto, modo, validade e preferência explícita; não usa embeddings. Consulta no máximo 500 registros recentes, seleciona até 6 e limita o contexto a 6.000 caracteres. Os textos enviados pelo navegador não comprovam uma memória salva. IDs são recarregados e validados no servidor, inclusive em refinamentos.

Preferências ajustam a ajuda, sem obrigar uma lembrança a virar assunto ou aparecer em duas opções do Sparks. Fatos de outra pessoa não viram automaticamente fatos do usuário. Contextos vinculados exigem identificador coincidente; uma fixação explícita pode estabelecer uma pessoa/projeto ausente, mas não trocar um contexto diferente já ativo.

Propostas ficam pendentes, associadas ao modo e à frase de origem. Aprovar usa uma transação e revisão esperada; repetir a aprovação não duplica a memória. Clicar/copiar opções não prova envio nem sucesso. Não há inferência automática de contradições: correções de registros existentes devem ser feitas pela edição, com controle de revisão.

Desativar mantém o registro fora da recuperação. Excluir remove a memória v2 e os aprendizados vinculados. A conversa original, os indicadores históricos já salvos nas mensagens e backups não são apagados por essa ação. Não apresentar a exclusão da memória como exclusão de todo o histórico pessoal.

## Compatibilidade preservada

`useEmyMemories` continua retornando uma lista com métodos, para preservar os seletores existentes. O estado é separado por conta, com proteção contra respostas atrasadas. Home recebeu alterações pontuais apenas no fluxo de memória. Refinamentos mantêm referências da origem, respeitando a desativação atual e revalidando exclusão, dono, modo e contexto.

A personalidade e o contrato de atuação não foram alterados. Foram comparadas e preservadas integralmente dez funções existentes de autenticação, cobrança, reserva, confirmação e falha de uso. Arquivos de mascote/Tauri/voz ficaram fora da implementação. Alterações paralelas nesses arquivos foram detectadas e não sobrescritas.

## Verificações executadas

| Verificação | Resultado |
| --- | --- |
| Suíte Node completa disponível ao final | 157 testes aprovados, zero falhas |
| Lint de `src`, sem correção automática | Aprovado |
| Typecheck estrito do núcleo de memória | Aprovado, sem emitir arquivos |
| Typecheck isolado da personalidade/atuação | Aprovado |
| Build Vite de produção em diretório temporário | Aprovado |
| Typecheck geral | Ainda falha: 297 diagnósticos; baseline tinha 342; nenhuma mensagem nova na comparação por arquivo/código/mensagem, desconsiderando deslocamento de linha |
| Revisão de interface isolada | Dados sintéticos, 390×844 e 1366×1000; sem transbordamento horizontal |

A suíte inclui testes de personalidade, modos, voz/mascote disponíveis no repositório e regressões da memória. Houve alterações paralelas e testes novos de mascote durante a execução; o total final não representa somente testes criados nesta tarefa.

Os testes de persistência usam substitutos locais do cliente de banco. Os testes de migração são estáticos. Nenhum teste executou SQL/RLS real, consumiu mensagens do modelo ou acessou conversas reais. A revisão visual usa os componentes novos, CSS do build e um adaptador de teste; não substitui um teste ponta a ponta autenticado.

O build informou apenas o aviso de base Browserslist desatualizada. Não foram atualizadas dependências por causa desse aviso.

## Ativação, somente após revisão

1. Validar a migração `supabase/migrations/20260915000100_emy_memory_v2.sql` em ambiente de teste: tabelas, permissões, gatilhos, função de aprovação e versão do PostgreSQL.
2. Testar com duas contas e acesso anônimo: isolamento, criação, atualização concorrente, desativação, exclusão e aprovação repetida. Verificar limites comerciais no fluxo autenticado; a migração não introduz uma nova política de planos.
3. Publicar a Edge Function e o frontend compatíveis de forma coordenada, depois da migração. O backend antigo não entende integralmente a política v2; não considerar uma combinação de versões pronta para uso.
4. Validar Spark/Mind/Insight e o refinamento com o servidor real: memória desligada, seleção removida, correção explícita, citação/negação, confirmação de gravação e formato dos botões.

Não importar todo o histórico nem apagar a tabela antiga como parte dessa ativação. Uma eventual exclusão dos dados legados é uma decisão separada.

## Revisão e reversão

Os originais anteriores a esta implementação, os logs e as capturas de teste estão em:
`C:\Users\ervin\AppData\Local\Temp\emy-memory-20260915-442szlh_`.

O arquivo `implementation.diff` desse diretório descreve somente esta tarefa, comparando `Home.jsx` com sua cópia imediatamente anterior, e não com HEAD. `verification.json` registra os arquivos, hashes e resultados. São registros locais temporários, não um backup de banco.

Para reverter, conferir primeiro alterações concorrentes e aplicar apenas os trechos desta implementação. Não usar `git reset --hard`, não restaurar todo `Home.jsx` sobre trabalho novo e não apagar tabelas novas para reverter código. Se a ativação já tiver acontecido, preservar os registros novos antes de qualquer decisão sobre dados.

Um futuro commit deve selecionar apenas os arquivos e trechos da memória. `Home.jsx` já possuía modificações de outra tarefa antes deste trabalho; adicionar o arquivo inteiro sem revisão misturaria as duas entregas. Nenhum arquivo de ambiente ou credencial integra o conjunto de mudanças desta tarefa.
