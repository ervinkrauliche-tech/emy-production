export function buildAdaptiveSparksUserText(suggestion = {}, choice = {}, manualContext = '') {
  const title = String(suggestion?.title || '').trim();
  const subtitle = String(suggestion?.subtitle || '').trim();
  const context = String(manualContext || '').trim();
  const tone = String(choice?.tone || '').trim();
  const memoryMode = String(choice?.memoryMode || '').trim();
  const selectedMemory = String(choice?.selectedMemory || '').trim();
  const selectedMemoryText = String(choice?.selectedMemoryText || '').trim();
  const selectedOptionText = String(choice?.selectedOptionText || choice?.baseMessage || '').trim();

  const normalizedTitle = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  let base = 'Quero ideias de mensagens prontas para enviar.';

  if (
    normalizedTitle.includes('boa') ||
    normalizedTitle.includes('começar') ||
    normalizedTitle.includes('comecar') ||
    normalizedTitle.includes('assunto')
  ) {
    base = 'Quero começar uma conversa leve com ela.';
  } else if (
    normalizedTitle.includes('manter') ||
    normalizedTitle.includes('interesse') ||
    normalizedTitle.includes('continuar')
  ) {
    base = 'Quero manter o interesse na conversa sem parecer forçado.';
  } else if (
    normalizedTitle.includes('chamar') ||
    normalizedTitle.includes('sair') ||
    normalizedTitle.includes('convidar')
  ) {
    base = 'Quero convidar ela para sair de um jeito natural.';
  } else if (normalizedTitle.includes('ousado') || normalizedTitle.includes('atitude')) {
    base = 'Quero uma mensagem com mais atitude, mas sem exagerar.';
  } else if (subtitle) {
    base = `Quero ajuda para ${subtitle.toLowerCase()}.`;
  }

  const details = [];

  if (memoryMode === 'single' && selectedMemory) {
    details.push(`Use SOMENTE a memória selecionada: "${selectedMemory}".`);
    if (selectedMemoryText && selectedMemoryText !== selectedMemory) {
      details.push(`Conteúdo da memória: ${selectedMemoryText}.`);
    }
  } else if (context) {
    details.push(
      'Não use memórias salvas. Use APENAS o contexto personalizado digitado pelo usuário como assunto principal.'
    );
  } else {
    details.push(
      'IMPORTANTE: NAO use nenhuma memória salva. NAO mencione hobbies, interesses, rock, Star Wars, chocolate, academia ou qualquer dado salvo. Gere opções completamente genéricas.'
    );
  }

  if (tone === 'natural' || tone === 'natural_memory') {
    details.push('Faça em tom natural, leve e seguro.');
  } else if (tone === 'funny') {
    details.push('Faça de um jeito mais engraçado, leve e natural.');
  } else if (tone === 'bold') {
    details.push('Faça de um jeito mais ousado e confiante, sem exagerar.');
  } else if (tone === 'charming') {
    details.push('Faça de um jeito charmoso, envolvente e elegante, sem ser explícito.');
  } else if (tone === 'direct') {
    details.push('Faça de um jeito direto, simples e confiante, sem parecer frio.');
  } else if (tone === 'random_mix') {
    details.push('Misture estilos: natural, engraçado, ousado, esperto, direto e criativo.');
  }

  if (context) {
    details.push(
      `Contexto personalizado obrigatório: "${context}". Todas as opções precisam citar, puxar ou brincar diretamente com esse tema. Não gere abertura genérica.`
    );
  }

  if (selectedOptionText) {
    details.push(
      `Use esta resposta selecionada como base de intenção e estilo: "${selectedOptionText}". Reescreva aplicando o contexto personalizado sem copiar mecanicamente.`
    );
  }

  return [base, ...details].join(' ');
}
