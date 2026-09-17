export function isExplicitResearchRequest(transcript = '') {
  const text = String(transcript)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  if (!text) return false;
  if (/\b(nao|nunca|jamais|sem|pare|para de|deixe de|evite|cancele)\b/.test(text)) return false;
  if (/\b(escreva|diga|repita|frase|exemplo|hipoteticamente|eu pesquisei|eu procurei|eu busquei)\b/.test(text)) return false;

  const explicit = /\b(pesquis(?:a|e|ar)|procura(?:r)?|busc(?:a|e|ar)|consulta(?:r)?|verifica(?:r)?|confere)\b[^.!?]{0,110}\b(internet|web|google|noticias?|preco|cotacao|resultado|placar|hoje|agora|atual|atualizado|recente|ultim[oa]s?)\b/;
  const reverse = /\b(internet|web|google|noticias?|preco|cotacao|resultado|placar|hoje|agora|atual|atualizado|recente|ultim[oa]s?)\b[^.!?]{0,110}\b(pesquis(?:a|e|ar)|procura(?:r)?|busc(?:a|e|ar)|consulta(?:r)?|verifica(?:r)?|confere)\b/;
  const currentInfo = /\b(qual|quanto|quem|quando|onde|como)\b[^.!?]{0,100}\b(hoje|agora|atual|atualmente|mais recente|ultimo|ultima|ultimos|ultimas)\b/;
  const news = /\b(ultimas? noticias|noticias? de hoje|o que aconteceu hoje|o que esta acontecendo)\b/;

  return explicit.test(text) || reverse.test(text) || currentInfo.test(text) || news.test(text);
}
