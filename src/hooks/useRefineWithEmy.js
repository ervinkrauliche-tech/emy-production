import { useCallback } from 'react';

function normalizeTone(style) {
  if (typeof style === 'object' && style !== null) {
    return {
      id: String(style.id || 'mais_natural'),
      label: String(style.label || 'Mais natural'),
      instruction: String(
        style.instruction ||
          'reescreva mantendo a intencao, mas deixando mais natural e brasileiro'
      ),
    };
  }

  const label = String(style || 'Mais natural');

  return {
    id: label.toLowerCase().replace(/\s+/g, '_'),
    label,
    instruction: `reescreva com tom ${label}, mantendo a intencao principal`,
  };
}

function firstText(...values) {
  return values
    .map((value) => String(value || '').trim())
    .find(Boolean) || '';
}

function buildOriginalGoalLine(actionType = '', actionLabel = '') {
  const source = `${actionType} ${actionLabel}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (source.includes('reply') || source.includes('responder')) {
    return 'As novas opcoes continuam sendo respostas para a mensagem original, nao frases soltas.';
  }

  if (source.includes('invite') || source.includes('sair') || source.includes('convite')) {
    return 'As novas opcoes continuam sendo convites/chamadas para sair.';
  }

  if (source.includes('continue') || source.includes('manter') || source.includes('interesse')) {
    return 'As novas opcoes continuam puxando continuidade e mantendo o interesse da conversa.';
  }

  if (source.includes('bold') || source.includes('ousad') || source.includes('atitude')) {
    return 'As novas opcoes continuam com a proposta de ter mais atitude, sem exagerar.';
  }

  if (source.includes('start') || source.includes('comecar') || source.includes('come') || source.includes('assunto')) {
    return 'As novas opcoes continuam sendo mensagens para comecar assunto.';
  }

  return 'As novas opcoes continuam cumprindo o objetivo original da acao pai.';
}

function getOptionTexts(options = []) {
  return (Array.isArray(options) ? options : [])
    .map((option) => (typeof option === 'string' ? option : option?.text))
    .map((text) => String(text || '').trim())
    .filter(Boolean);
}

export function useRefineWithEmy({ sendToEmy, sparksMemory } = {}) {
  return useCallback(
    async (baseMessage, style, refinementContext = {}) => {
      const cleanBase = String(baseMessage || '').trim();

      if (!cleanBase || typeof sendToEmy !== 'function') return;

      const tone = normalizeTone(style);
      const selectedOptionText = firstText(refinementContext.selectedOptionText, cleanBase);
      const selectedOptionLabel = firstText(refinementContext.selectedOptionLabel);
      const rootActionLabel = firstText(
        refinementContext.rootActionLabel,
        refinementContext.message?.rootActionLabel,
        refinementContext.message?.sparkContext?.rootActionLabel,
        refinementContext.originalActionLabel,
        refinementContext.actionLabel,
        refinementContext.message?.originalActionLabel,
        refinementContext.message?.actionLabel,
        'acao Sparks'
      );
      const rootActionType = firstText(
        refinementContext.rootActionType,
        refinementContext.message?.rootActionType,
        refinementContext.message?.sparkContext?.rootActionType,
        refinementContext.originalActionType,
        refinementContext.actionType,
        refinementContext.message?.originalActionType,
        refinementContext.message?.actionType
      );
      const rootStyleLabel = firstText(
        refinementContext.rootStyleLabel,
        refinementContext.message?.rootStyleLabel,
        refinementContext.message?.sparkContext?.rootStyleLabel,
        refinementContext.originalStyle,
        refinementContext.styleLabel,
        refinementContext.message?.originalStyle,
        refinementContext.message?.styleLabel
      );
      const rootUserIntent = firstText(
        refinementContext.rootUserIntent,
        refinementContext.message?.rootUserIntent,
        refinementContext.message?.sparkContext?.rootUserIntent,
        refinementContext.originalUserIntent,
        refinementContext.message?.originalUserIntent,
        refinementContext.sourceUserMessage,
        refinementContext.message?.sourceUserMessage,
        rootActionLabel
      );
      const rootProfileMeta = firstText(
        refinementContext.rootProfileMeta,
        refinementContext.message?.rootProfileMeta,
        refinementContext.message?.sparkContext?.rootProfileMeta,
        refinementContext.conversationProfileMeta,
        refinementContext.message?.conversationProfileMeta
      );
      const rootSourceMessage = firstText(
        refinementContext.rootSourceMessage,
        refinementContext.message?.rootSourceMessage,
        refinementContext.message?.sparkContext?.rootSourceMessage,
        refinementContext.sourceUserMessage,
        refinementContext.message?.sourceUserMessage
      );
      const originalActionLabel = firstText(
        rootActionLabel,
        refinementContext.originalActionLabel,
        refinementContext.actionLabel
      );
      const originalActionType = firstText(
        rootActionType,
        refinementContext.originalActionType,
        refinementContext.actionType
      );
      const originalStyle = firstText(
        rootStyleLabel,
        refinementContext.originalStyle,
        refinementContext.styleLabel
      );
      const originalMode = firstText(
        refinementContext.originalMode,
        refinementContext.message?.originalMode,
        'sparks'
      );
      const originalUserIntent = firstText(
        rootUserIntent,
        refinementContext.originalUserIntent,
        originalActionLabel
      );
      const conversationProfileMeta = firstText(
        rootProfileMeta,
        refinementContext.conversationProfileMeta
      );
      const sourceUserMessage = firstText(
        rootSourceMessage,
        refinementContext.sourceUserMessage
      );
      const parentMessageId = firstText(refinementContext.parentMessageId, refinementContext.message?.id);
      const parentGroupId = firstText(refinementContext.parentGroupId, refinementContext.message?.parentGroupId);
      const sourceGroupId = firstText(
        refinementContext.sourceGroupId,
        refinementContext.message?.sourceGroupId,
        refinementContext.message?.sparkContext?.sourceGroupId,
        parentGroupId
      );
      const previousGeneratedOptions = getOptionTexts(refinementContext.message?.options);
      const originalGoalLine = buildOriginalGoalLine(originalActionType, originalActionLabel);
      const visibleMessage = `Ajustar tom · ${tone.label}\n"${cleanBase}"`;
      const recentImportantMessages = [
        sourceUserMessage,
        originalUserIntent,
        selectedOptionText,
      ].filter(Boolean);

      const refinePrompt = [
        'Pegue a mensagem escolhida abaixo como base e crie novas versoes dela.',
        '',
        'Contexto original da acao pai:',
        `- Objetivo raiz: ${rootActionLabel}`,
        rootActionType ? `- Tipo raiz: ${rootActionType}` : '',
        rootStyleLabel ? `- Estilo raiz: ${rootStyleLabel}` : '',
        conversationProfileMeta ? `- Perfil da conversa: ${conversationProfileMeta}` : '',
        rootSourceMessage ? `- Bolha raiz do usuario: ${rootSourceMessage}` : '',
        rootUserIntent ? `- Objetivo/instrucao raiz: ${rootUserIntent}` : '',
        '',
        `Opcao escolhida: "${selectedOptionText}"`,
        selectedOptionLabel ? `Etiqueta da opcao escolhida, apenas tom/categoria: ${selectedOptionLabel}` : '',
        `Refinamento pedido: ${tone.label}`,
        `Instrucao do refinamento: ${tone.instruction}`,
        '',
        'Regras:',
        `- ${originalGoalLine}`,
        '- preserve o rootActionType/rootActionLabel da cadeia;',
        '- a etiqueta da opcao escolhida nunca substitui o objetivo raiz;',
        '- nao trate este pedido como um ajuste solto de tom;',
        '- use a opcao escolhida como base, mas mantenha o objetivo original;',
        '- nao explique nada;',
        '- responda apenas com opcoes prontas para copiar;',
        '- portugues brasileiro natural, estilo WhatsApp;',
        '- preserve o tamanho e o ritmo da opcao escolhida; se ela for curta, as novas versoes tambem devem ser curtas;',
        '- use vc/ce/ta/oii/kkk quando combinar com a base e com as mensagens recentes, sem forcar giria;',
        '- nao use virgula depois de Oi, Oii, E ai, Opa, Ei ou Fala; prefira "oii tudo certo?" e "e ai como ce ta?";',
        '- varie a abertura e nao comece todas as opcoes com Oi ou E ai;',
        '- nunca gere quiz, pergunta universal ou estrutura como se voce pudesse, melhor parte do dia, personagem, superpoder, comida, lugar do mundo ou pessoa famosa;',
        '- nao use emoji dentro do texto copiavel;',
        '- nada formal, nada profissional, nada com cara de IA;',
        '- pode usar kkkk/girias leves se combinar, sem exagerar;',
        '- nao transforme em declaracao romantica pesada;',
        '- cada opcao precisa ser diferente da outra.',
      ].filter(Boolean).join('\n');

      return sendToEmy(visibleMessage, null, {
        overrideMode: 'sparks',
        payloadExtras: {
          action: 'refine_sparks_option',
          adaptiveAction: 'refine_sparks_option',
          featureAction: 'refine_sparks_option',

          baseMessage: cleanBase,
          selectedMessage: selectedOptionText,
          selectedOptionText,
          selectedOptionLabel,

          style: tone.id,
          styleLabel: tone.label,
          styleInstruction: tone.instruction,
          refinementLabel: tone.label,
          refinementTone: tone.id,

          message: refinePrompt,
          prompt: refinePrompt,
          refinePrompt,
          userVisibleMessage: visibleMessage,

          originalActionLabel,
          originalActionType,
          originalMode,
          originalStyle,
          originalUserIntent,
          rootActionType,
          rootActionLabel,
          rootStyleLabel,
          rootUserIntent,
          rootProfileMeta,
          rootSourceMessage,
          actionLabel: originalActionLabel,
          actionType: originalActionType,
          sourceUserMessage,
          profileMeta: rootProfileMeta,
          conversationProfileMeta,
          recentImportantMessages,
          refinementRecentMessages: recentImportantMessages,
          previousGeneratedOptions,
          parentMessageId,
          parentGroupId,
          sourceGroupId,
          preserveRootAction: true,

          memoryMode: sparksMemory ? 'single' : 'none',
          ignoreMemories: !sparksMemory,
          useMemories: Boolean(sparksMemory),
          selectedMemory: sparksMemory || null,
          selectedMemoryText: sparksMemory || '',
          sparksMemory: sparksMemory || '',
          memory: sparksMemory || '',
        },
      });
    },
    [sendToEmy, sparksMemory]
  );
}

export default useRefineWithEmy;


