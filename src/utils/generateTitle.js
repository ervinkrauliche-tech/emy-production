export function generateTitle(userMsg = '', emyMsg = '') {
  const userText = String(userMsg || '').trim().toLowerCase();
  const emyText = String(emyMsg || '').trim().toLowerCase();
  const fullText = `${userText} ${emyText}`;

  if (!fullText.trim()) return 'Nova conversa';

  if (fullText.includes('puxar assunto') || fullText.includes('começar conversa') || fullText.includes('iniciar conversa')) {
    return 'Ideias para puxar assunto';
  }
  if (fullText.includes('responder') || fullText.includes('resposta') || fullText.includes('o que mando') || fullText.includes('o que eu mando') || fullText.includes('o que falo') || fullText.includes('o que eu falo')) {
    return 'Ajuda para responder';
  }
  if (fullText.includes('analis') || fullText.includes('screenshot') || fullText.includes('print') || fullText.includes('conversa')) {
    return 'Análise de conversa';
  }
  if (fullText.includes('cantada') || fullText.includes('flert') || fullText.includes('elogio')) {
    return 'Ideias de flerte';
  }
  if (fullText.includes('instagram') || fullText.includes('insta')) {
    return 'Pedido de Instagram';
  }
  if (fullText.includes('sair') || fullText.includes('encontro') || fullText.includes('chamar')) {
    return 'Convite para sair';
  }
  if (fullText.includes('interessada') || fullText.includes('interessado') || fullText.includes('sinal') || fullText.includes('gosta de mim')) {
    return 'Leitura de interesse';
  }

  const cleanOriginal = String(userMsg || '').trim();
  if (!cleanOriginal) return 'Nova conversa';

  const words = cleanOriginal
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);

  if (words.length === 0) return 'Nova conversa';
  return words.join(' ');
}