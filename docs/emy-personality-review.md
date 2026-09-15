# Revisão da personalidade da Emy

Data: 15 de setembro de 2026. Base revisada: `492b22b`.
Escopo: personalidade compartilhada Spark/Mind/Insight, contrato `behavior`, atuação da cena principal e inatividade.

## Achados e correções

- Corrigido uso de `activeConversationKey` antes da declaração nos dois novos hooks. A declaração foi movida para antes dos consumidores, sem mudar seu cálculo.
- Adicionado teste de regressão que falhou com o código anterior e passou após a correção.
- Removida a dependência da nova atuação em uma variável pertencente às alterações locais do mascote. O commit é verificável sem levar essas alterações junto.
- `jsconfig.json` agora suporta os imports TypeScript adicionados e impede emissão de arquivos durante a checagem.
- Os dois novos testes Node usam a configuração isolada `jsconfig.emy-behavior.json`, sem introduzir tipos globais de Node no aplicativo de navegador. Nenhuma dependência nova foi instalada.

## Verificações

| Verificação | Resultado |
| --- | --- |
| Testes na árvore local completa | 85 aprovados, nenhuma falha |
| Testes na cópia exata candidata ao commit | 41 aprovados, nenhuma falha |
| Build na árvore local e na cópia isolada | Aprovados |
| `npm run lint` na cópia isolada | Aprovado |
| Lint local excluindo `src-tauri/target/**` | Aprovado |
| Lint específico dos novos hooks, incluindo dependências dos efeitos | Aprovado, sem avisos |
| `node node_modules/typescript/bin/tsc -p jsconfig.emy-behavior.json` | Aprovado na árvore local e na cópia isolada |
| Typecheck completo da cópia candidata | 342 diagnósticos, exatamente os mesmos da base revisada |

Os 44 testes adicionais da árvore local pertencem a arquivos que permanecem fora deste commit.
A comparação de tipos considera arquivo, código e mensagem, sem depender de números de linha deslocados. Nenhum diagnóstico foi acrescentado ou removido.

## Limitações e itens fora do escopo

O lint geral da árvore local encontra 52 erros de parsing exclusivamente em artefatos gerados do Tauri. Esses arquivos não entram no commit; a configuração global de lint não foi alterada para ocultá-los.
O typecheck completo do projeto não está aprovado; seus 342 diagnósticos anteriores exigem um trabalho separado.
O build emite um aviso sobre a base de navegadores do Browserslist estar desatualizada, sem impedir a compilação.
Teste visual autenticado no navegador/celular e geração real de respostas pela função publicada não foram executados nesta revisão.

## Integridade do commit

Foram selecionados arquivos e trechos explicitamente. Em `Home.jsx`, as quatro alterações anteriores ligadas à reprodução de voz do mascote foram mantidas fora do candidato.
Arquivos de Tauri, implementação do mascote flutuante, `.env`, credenciais, temporários e o antigo `docs/emy-personality.diff` ficam fora do commit.
A seleção é validada com uma lista permitida de caminhos, `git diff --check` e varredura de padrões de credenciais, sem imprimir possíveis valores secretos.
Não há push, deploy ou migração de banco neste trabalho.
