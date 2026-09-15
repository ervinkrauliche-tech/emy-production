import { useCallback } from 'react';
import { emyApi } from '@/api/emyBackendClient';
import { normalizeEmyBehavior } from '@/components/emy/emyBehavior';

const PROMPT_MAP = {
  puxar_assunto: 'Me dê ideias para puxar assunto com ela.',
  cantadas: 'Me dê cantadas criativas.',
  responder_mensagem: 'Me ajuda a responder a conversa.',
  convidar_sair: 'Me dê formas de convidar ela para sair.',
  pedir_instagram: 'Como peço o Instagram dela?',
  pos_encontro: 'O que escrevo depois do encontro?',
  interest_check: 'Quero saber se ela está interessada em mim.',
  strategy: 'Quero criar uma estratégia. Vou te contar minha situação.',
  conversation_plan: 'Emy, cria um plano da conversa com próxima ação, expectativa e caminhos possíveis.',
  plano_conversa: 'Emy, cria um plano da conversa com próxima ação, expectativa e caminhos possíveis.',
  roteiro: 'Emy, monta um roteiro natural do que fazer agora nessa conversa.',
  ideas: 'Emy, me dê algumas ideias de mensagens para enviar.',
  analyze: 'Emy, quero analisar uma conversa.',
};

async function waitForMinimumVisualDelay(startedAt, minimumMs = 900) {
  const elapsed = Date.now() - startedAt;
  const remaining = Math.max(0, minimumMs - elapsed);

  if (remaining <= 0) return;

  await new Promise((resolve) => setTimeout(resolve, remaining));
}

export function useModeSelect({
  messages, setMessages, setIsTyping, setActiveMode, startAutoScroll,
  buildConversationPayload, ensureCurrentUser, currentConvIdState, saveMutation,
  queryClient, setCurrentConvId, loadedConvIdRef, isMindConversationPlanRequest,
  buildMindConversationPlanPayload, sendToEmy, targetGender, currentTitle,
  showConversationTitleToast, setCurrentTitle,
}) {
  return useCallback(async (mode) => {
    if (!mode) { setActiveMode(null); return; }
    setActiveMode(mode.id || null);
    const currentUser = await ensureCurrentUser();

    if (mode.id === 'screenshot' && mode.file) {
      if (!currentUser?.id) { alert('Você precisa estar autenticado.'); return; }
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMessage = { role: 'user', content: 'Enviei um screenshot da conversa para análise.', timestamp: now, ownerUserId: currentUser.id };
      const newMessages = [...messages, userMessage];
      setMessages(newMessages);
      setIsTyping(true);
      const responseVisualStartedAt = Date.now();

      try {
        const { file_url } = await emyApi.integrations.Core.UploadFile({ file: mode.file });
        const res = await emyApi.functions.invoke('emyChat', { userId: currentUser.id, message: `Analise este screenshot de conversa: ${file_url}`, mode: 'insight', targetGender, plan: currentUser?.plan || 'free', usingCredits: false });
        const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
        await waitForMinimumVisualDelay(responseVisualStartedAt, 900);
        const emyMessage = { role: 'assistant', content: data?.message || data?.reply || '', behavior: normalizeEmyBehavior(data?.behavior), conversationTitle: data?.conversationTitle || data?.title || 'Análise do print', options: [], timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: 'insight', memoryCommand: Boolean(data?.memoryCommand), memorySaved: Boolean(data?.memorySaved), memoryUsed: Boolean(data?.memoryUsed), memoryLabel: data?.memoryLabel || null, memoryPlan: data?.memoryPlan || null, memory: data?.memory || null, ownerUserId: currentUser.id };
        const finalMessages = [...newMessages, emyMessage];
        setMessages(finalMessages);
        startAutoScroll();
        const saveData = buildConversationPayload({ finalMessages, emyMessage, userText: 'Análise de screenshot', customTitle: data?.conversationTitle || data?.title || 'Análise do print', currentUser });
        if (!String(currentTitle || '').trim() && saveData.title) { setCurrentTitle(saveData.title); showConversationTitleToast('Conversa nomeada', saveData.title); }
        if (currentConvIdState) { saveMutation.mutate({ id: currentConvIdState, data: saveData }); }
        else {
          const created = await emyApi.entities.Conversation.create(saveData);
          setCurrentConvId(created?.id);
          loadedConvIdRef.current = created?.id;
          queryClient.setQueryData(['conversations', currentUser?.id], (old = []) => [{ ...created, ...saveData, id: created?.id }, ...(Array.isArray(old) ? old : [])]);
          await queryClient.invalidateQueries({ queryKey: ['conversations', currentUser?.id] });
        }
      } catch {
        await waitForMinimumVisualDelay(responseVisualStartedAt, 900);
        setMessages((prev) => [...prev, { role: 'assistant', content: 'Não consegui analisar o screenshot agora.', options: [], timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), mode: 'insight' }]);
      } finally { setIsTyping(false); }
      return;
    }

    const userText = PROMPT_MAP[mode.id] || PROMPT_MAP[mode.category];
    if (userText) {
      const wantsConversationPlan = ['conversation_plan','plano_conversa','roteiro'].includes(mode.id) || ['conversation_plan','plano_conversa','roteiro'].includes(mode.category) || isMindConversationPlanRequest(userText, false);
      sendToEmy(userText, null, { overrideMode: wantsConversationPlan ? 'mind' : undefined, payloadExtras: wantsConversationPlan ? buildMindConversationPlanPayload(userText, false) : {} });
    }
  }, [messages, setMessages, setIsTyping, setActiveMode, startAutoScroll, buildConversationPayload, ensureCurrentUser, currentConvIdState, saveMutation, queryClient, setCurrentConvId, loadedConvIdRef, isMindConversationPlanRequest, buildMindConversationPlanPayload, sendToEmy, targetGender, currentTitle, showConversationTitleToast, setCurrentTitle]);
}
