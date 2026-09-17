import { useCallback } from 'react';
import { buildAdaptiveSparksUserText } from '@/utils/buildAdaptiveSparksUserText';

function normalizeActionType(suggestion = {}, choice = {}) {
  const source = String(
    suggestion.actionType ||
      choice.actionType ||
      suggestion.id ||
      suggestion.topicId ||
      suggestion.title ||
      ''
  )
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (source.includes('reply') || source.includes('responder')) return 'reply_message';
  if (source.includes('compliment') || source.includes('praise') || source.includes('elogio') || source.includes('elogiar')) return 'praise';
  if (source.includes('instagram_story_reply') || (source.includes('instagram') && source.includes('story'))) return 'instagram_story_reply';
  if (source.includes('instagram_highlight_reply') || source.includes('destaque')) return 'instagram_highlight_reply';
  if (source.includes('instagram_post_comment') || source.includes('comentar foto') || source.includes('foto/post') || source.includes('post')) return 'instagram_post_comment';
  if (source.includes('instagram_profile_hook') || source.includes('perfil')) return 'instagram_profile_hook';
  if (source.includes('instagram_reaction_reply') || source.includes('reacao') || source.includes('reação') || source.includes('curtida')) return 'instagram_reaction_reply';
  if (source.includes('ask_instagram') || source.includes('pedir_instagram') || source.includes('instagram') || source.includes('insta')) return 'ask_instagram';
  if (source.includes('revive') || source.includes('rekindle') || source.includes('reacender') || source.includes('esfriou')) return 'rekindle';
  if (source.includes('good_morning') || source.includes('bom_dia') || source.includes('bom dia')) return 'good_morning';
  if (source.includes('post_date') || source.includes('after_date') || source.includes('pos_encontro') || source.includes('pos encontro')) return 'post_date';
  if (source.includes('apologize') || source.includes('apology') || source.includes('pedir_desculpa') || source.includes('desculpa')) return 'apologize';
  if (source.includes('soft_flirt') || source.includes('light_flirt') || source.includes('flertar_leve') || source.includes('flerte leve')) return 'light_flirt';
  if (source.includes('date_idea') || source.includes('ideia_de_encontro') || source.includes('ideia de encontro')) return 'date_idea';
  if (source.includes('continue') || source.includes('manter') || source.includes('interesse')) return 'keep_interest';
  if (source.includes('invite') || source.includes('sair') || source.includes('convite')) return 'ask_out';
  if (source.includes('bold') || source.includes('ousad') || source.includes('atitude')) return 'more_bold';
  if (source.includes('start') || source.includes('comecar') || source.includes('come')) return 'start_subject';

  return source || 'custom_sparks_action';
}

/**
 * Hook que encapsula o clique em sugestão da Emy Sparks.
 * Separa displayText (bolha visível) do internalPrompt (enviado ao backend).
 */
export function useAdaptiveSparksSend({ sendToEmy }) {
  const handleAdaptiveSparksSuggestionClick = useCallback(
    (suggestion, choice = {}, manualContext = '') => {
      if (!suggestion) return;

      const cleanContext = String(
        manualContext || suggestion.customContext || choice.customContext || choice.contextText || ''
      ).trim();
      const title = String(suggestion.title || 'Criar mensagem personalizada').trim();
      const cleanTitle = title || 'Criar mensagem personalizada';

      // Prioriza os campos vindos do AdaptiveSparksEmptyState (já normalizados)
      const memoryMode = choice.memoryMode || 'none';
      const ignoreMemories = choice.ignoreMemories === true || memoryMode === 'none';
      const useMemories = !ignoreMemories && memoryMode === 'single';
      const selectedMemory = useMemories ? (choice.selectedMemory || null) : null;
      const selectedMemoryText = useMemories ? (choice.selectedMemoryText || selectedMemory || '') : '';

      // Se o contexto foi digitado depois, reconstrói o prompt para não reaproveitar
      // um internalPrompt antigo sem o texto do usuário.
      const baseInternalPrompt = cleanContext
        ? buildAdaptiveSparksUserText(suggestion, choice, cleanContext)
        : choice.internalPrompt || buildAdaptiveSparksUserText(suggestion, choice, '');

      const internalPrompt = cleanContext
        ? `${baseInternalPrompt}

Contexto personalizado obrigatório do usuário: "${cleanContext}".
Use esse contexto como assunto central de TODAS as opções.
As mensagens precisam citar, puxar ou brincar com esse tema diretamente.
Não gere abertura genérica.
Não ignore o contexto personalizado.`
        : baseInternalPrompt;

      const isContextOnly = Boolean(choice.contextOnly || suggestion.contextOnly);
      const isWithoutContext = Boolean(
        choice.withoutContext ||
        choice.noCustomContext ||
        choice.noUserContext ||
        choice.contextMode === 'without_context' ||
        suggestion.withoutContext ||
        suggestion.noCustomContext ||
        suggestion.noUserContext ||
        suggestion.contextMode === 'without_context'
      );
      const styleLabel = isContextOnly ? '' : String(choice.label || '').trim();
      const actionType = normalizeActionType(suggestion, choice);
      const actionPrompt = String(suggestion.prompt || choice.actionPrompt || internalPrompt || '').trim();
      const category = String(suggestion.category || choice.category || '').trim();
      const categoryLabel = String(suggestion.categoryLabel || choice.categoryLabel || '').trim();
      const hasCustomContext = Boolean(cleanContext);
      const displayTitle = categoryLabel ? `${categoryLabel} · ${cleanTitle}` : cleanTitle;
      const computedDisplayText = isContextOnly || hasCustomContext
        ? `${displayTitle} · Contexto${selectedMemory ? ' · com memória' : ''}`
        : styleLabel
        ? `${displayTitle} · ${styleLabel}${selectedMemory ? ' · com memória' : ''}`
        : displayTitle;
      let displayText = String(isContextOnly || hasCustomContext ? computedDisplayText : suggestion.displayText || choice.displayText || computedDisplayText).trim();

      if (hasCustomContext) {
        if (!displayText.includes('Contexto')) {
          displayText = `${displayText} · Contexto`;
        }

        displayText = `${displayText}\n${cleanContext}`;
      }

      const selectedInstagramSubAction = category === 'instagram'
        ? {
            id: suggestion.id || suggestion.actionType || actionType,
            label: cleanTitle,
            actionType,
          }
        : null;
      sendToEmy(displayText, null, {
        overrideMode: 'sparks',
        payloadExtras: {
          adaptiveAction: 'generate_from_adaptive_choice',
          action: 'generate_from_adaptive_choice',
          forceGenerateOptions: true,
          message: internalPrompt,
          suggestion,
          prompt: internalPrompt,
          topicId: suggestion.topicId,
          topicLabel: suggestion.topicLabel,
          needsDetail: Boolean(suggestion.needsDetail),
          detailQuestion: suggestion.detailQuestion,
          baseMemoryText: suggestion.baseMemoryText || suggestion.memoryText,
          title: cleanTitle,
          category: category || null,
          categoryLabel: categoryLabel || null,
          actionType,
          actionLabel: cleanTitle,
          sourceActionType: actionType,
          sourceActionLabel: cleanTitle,
          originalActionType: actionType,
          originalActionLabel: cleanTitle,
          originalMode: 'sparks',
          originalStyle: styleLabel || choice.tone || choice.id || null,
          originalUserIntent: actionPrompt,
          rootActionType: actionType,
          rootActionLabel: cleanTitle,
          rootStyleLabel: styleLabel || choice.tone || choice.id || null,
          selectedStyle: choice,
          styleLabel: styleLabel || choice.tone || choice.id || null,
          rootUserIntent: actionPrompt,
          rootSourceMessage: displayText,
          actionPrompt,
          sourceUserMessage: displayText,
          selectedOptionText: choice.selectedOptionText || choice.baseMessage || '',
          baseMessage: choice.baseMessage || choice.selectedOptionText || '',
          suppressVisibleUserMessage: Boolean(choice.suppressVisibleUserMessage),
          timelineEvents: Array.isArray(choice.timelineEvents) ? choice.timelineEvents : [],

          choiceId: choice.id || null,
          choiceLabel: choice.label || null,
          choiceTone: choice.tone || null,
          styleTone: choice.tone || null,
          styleInstruction: choice.instruction || choice.label || '',
          selectedInstagramSubAction,

          memoryMode,
          selectedMemory,
          selectedMemoryText,
          memoryContext: selectedMemoryText,
          customContext: cleanContext,
          hasCustomContext,
          manualContext: cleanContext,
          temporaryContext: cleanContext,
          extraContext: cleanContext,
          contextText: cleanContext,
          context: cleanContext,
          withoutContext: isWithoutContext,
          noCustomContext: isWithoutContext,
          noUserContext: isWithoutContext,
          contextMode: isWithoutContext ? 'without_context' : undefined,

          ignoreMemories,
          useMemories,
          forceSingleMemory: useMemories,
          forceNoMemoryTopics: ignoreMemories,
          randomMix: choice.id === 'random_mix',
        },
      });
    },
    [sendToEmy]
  );

  return { handleAdaptiveSparksSuggestionClick };
}
