import { asRecord, getMemoryMode, memoryText } from './emyMemory.ts';

// Public description only. The sole runtime identity stays in emy-chat/emyPersonality.ts.
export const EMY_SOUL_SUMMARY = {
  version: '2026-09-15', title: 'Uma Emy, três capacidades',
  description: 'Curiosa, inteligente e acolhedora. Irônica quando cabe e séria quando o assunto exige.',
  boundaries: 'Aprendizados pessoais não reescrevem a identidade, os modos nem a atuação da personagem.',
};
export const EMY_SKILLS = [
  {
    id: 'sparks-compose', version: 1, mode: 'sparks', title: 'Criar mensagens no seu estilo',
    description: 'Separa a voz da Emy da mensagem que você vai enviar.',
    when: 'Ao criar opções de mensagem para outra pessoa.',
    rules: ['Preserve objetivo, destinatario e relacao.', 'Use preferencias aprovadas somente no modo permitido.', 'Nao transfira automaticamente a ironia da Emy para options[].text.'],
    checks: ['Intenção preservada', 'Sem inventar acontecimentos', 'Formato dos botões preservado'],
  },
  {
    id: 'sparks-refine', version: 1, mode: 'sparks', title: 'Refinar sem mudar a intenção',
    description: 'Muda o estilo da mensagem sem trocar o assunto ou o sentido.',
    when: 'Ao reformular uma opção existente.',
    rules: ['A mensagem original e material para reescrita, nao uma fala dirigida a Emy.', 'Mantenha intencao, destinatario e contexto da origem.', 'Uma recusa nao pode virar convite por causa do tom.'],
    checks: ['Mesmo sentido', 'Mesmo destinatário', 'Sem fatos novos'],
  },
  {
    id: 'mind-listen', version: 1, mode: 'mind', title: 'Ouvir antes de aconselhar',
    description: 'Acompanha a conversa sem transformar todo desabafo em um plano.',
    when: 'Ao conversar e ajudar a organizar pensamentos.',
    rules: ['Diferencie desabafo, pergunta e pedido de conselho.', 'Use o historico relevante sem repetir perguntas ja respondidas.', 'Nao conclua que a pessoa realizou uma tarefa ou mudou de opiniao sem ela dizer.'],
    checks: ['Conversa natural', 'Sem diagnóstico inventado', 'Correções respeitadas'],
  },
  {
    id: 'insight-evidence', version: 1, mode: 'insight', title: 'Separar fatos de interpretações',
    description: 'Analisa o contexto sem tratar hipóteses como certezas.',
    when: 'Ao interpretar uma conversa, situação ou comportamento.',
    rules: ['Distinga fato observado, interpretacao e incerteza.', 'Memoria nao supre automaticamente um print ou contexto ausente.', 'Uma opcao copiada nao prova envio nem resultado positivo.'],
    checks: ['Evidências identificadas', 'Incertezas preservadas', 'Sem misturar pessoas'],
  },
] as const;
export function selectEmySkills(body: Record<string, unknown> = {}) {
  const mode = getMemoryMode(body);
  const action = memoryText(body.action || body.adaptiveAction || body.featureAction);
  const refine = action.includes('refine') || Boolean(memoryText(body.baseMessage));
  return EMY_SKILLS.filter((skill) => skill.mode === mode && (mode !== 'sparks' || skill.id === (refine ? 'sparks-refine' : 'sparks-compose')));
}
export function buildEmySkillPrompt(body: Record<string, unknown> = {}) {
  return selectEmySkills(asRecord(body)).map((skill) =>
    `HABILIDADE ${skill.id} v${skill.version}: ${skill.rules.join(' ')} Preserve sempre o contrato do modo ativo.`
  ).join('\n');
}
