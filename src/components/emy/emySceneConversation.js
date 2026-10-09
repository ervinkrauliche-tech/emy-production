// Call transcripts remain in the full history, but never become scene reply cards.
export function isEmyCallTranscript(message) {
  return Boolean(message?.mobileVoiceCallLive || message?.voiceCall);
}
export function buildEmySceneConversationTurns(messages = []) {
  return messages.reduce((turns, message, index) => {
    if (message?.sparkActionLog || isEmyCallTranscript(message)) return turns;
    if (message?.role === 'user') {
      turns.push({ user: message, userIndex: index, assistant: null, assistantIndex: -1 });
    } else if (message?.role === 'assistant') {
      const latest = turns[turns.length - 1];
      if (latest && !latest.assistant) {
        latest.assistant = message;
        latest.assistantIndex = index;
      } else {
        turns.push({ user: null, userIndex: -1, assistant: message, assistantIndex: index });
      }
    }
    return turns;
  }, []);
}
