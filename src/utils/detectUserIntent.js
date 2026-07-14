function normalizeUserText(value = '') {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function detectUserIntent(text, hasImage) {
  const t = normalizeUserText(text);

  if (hasImage) return 'insight';

  const greetings = ['oi', 'ola', 'oi emy', 'ola emy', 'bom dia', 'boa tarde', 'boa noite', 'eai', 'e ai', 'tudo bem', 'td bem'];
  if (greetings.includes(t)) return 'mind';

  const mindPatterns = [
    /queria falar/, /quero falar/, /preciso falar/, /preciso conversar/, /quero conversar/,
    /me ajuda$/, /vc me ajuda/, /voce me ajuda/, /pode me ajudar/,
    /sobre uma menina/, /sobre um menino/, /to triste/, /estou triste/,
    /to mal/, /estou mal/, /nao sei o que fazer/, /me sinto/, /desabaf/,
  ];
  if (mindPatterns.some((p) => p.test(t))) return 'mind';

  const sparksPatterns = [
    /me da uma frase/, /me de uma frase/, /me diga uma frase/, /me fala uma frase/,
    /me da uma mensagem/, /me de uma mensagem/, /me diga uma mensagem/, /me fala uma mensagem/,
    /o que eu mando/, /o que eu envio/, /o que eu respondo/, /o que eu falo/,
    /como eu respondo/, /como responder/,
    /me ajuda a responder/, /cria uma resposta/, /crie uma resposta/,
    /faz uma resposta/, /faca uma resposta/, /faça uma resposta/,
    /puxar assunto/, /continuar conversa/, /continuar a conversa/, /manter conversa/, /iniciar conversa/,
    /flertar/, /flerte/, /flerta/,
    /cantada/, /cantadas/, /canta\b/, /cantas\b/,
    /me diga cantas/, /me de cantas/, /me da cantas/,
    /me diga cantadas/, /me de cantadas/, /me da cantadas/,
    /mensagem pronta/, /frase pronta/, /ideias para mandar/, /ideias de mensagem/,
    /me de ideias/, /me da ideias/, /me diga ideias/, /me fala ideias/,
    /com o tema/, /sobre o tema/, /envolvendo o tema/, /que envolvem o tema/,
    /envolve o tema/, /tema star wars/, /tema de/, /tema sobre/,
  ];
  if (sparksPatterns.some((p) => p.test(t))) return 'sparks';

  const insightPatterns = [
    /analisa/, /analisar/, /interpreta/, /interpretar/,
    /o que isso significa/, /o que ela quis dizer/, /o que ele quis dizer/,
    /ela gosta de mim/, /ele gosta de mim/, /tem interesse/, /sinal/,
    /comportamento dela/, /comportamento dele/, /print/, /screenshot/,
  ];
  if (insightPatterns.some((p) => p.test(t))) return 'insight';

  return null;
}