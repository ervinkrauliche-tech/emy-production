import React from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
export default function MemoryContextBadge({ message, className = '', style = {} }) {
  const context = message?.memoryContextV2;
  const references = Array.isArray(context?.references) ? context.references : [];
  const pending = message?.learningProposal?.status === 'pending';
  const saved = message?.memorySaved === true && Boolean(message?.memory?.id);
  const unavailable = context?.status === 'unavailable' || context?.status === 'not_found';
  if (!saved && !references.length && !pending && !unavailable) return null;
  const label = saved ? 'Memória salva' : unavailable ? 'Memória indisponível nesta resposta' : references.length ? 'Contexto de memória consultado' : 'Proposta de aprendizado';
  return <details className={`rounded-xl border border-violet-300/10 bg-violet-500/[0.04] px-3 py-2 text-[10.5px] text-violet-200 ${className}`} style={style}>
    <summary className="cursor-pointer">{label}{pending && references.length ? ' · proposta pendente' : ''}</summary>
    <div className="mt-2 space-y-2 text-slate-400">
      {saved && <p>Gravação confirmada pelo servidor.</p>}
      {unavailable && <p>A resposta foi gerada sem essa lembrança. A memória pode estar desativada, excluída ou temporariamente indisponível.</p>}
      {references.length > 0 && <><p>Referências fornecidas ao modelo; não significa que todas foram mencionadas:</p>{references.map((reference) => <p key={reference.id}>{reference.label} · revisão {reference.revision}</p>)}</>}
      {pending && <p>“{message.learningProposal.content}” está aguardando sua aprovação. Ainda não virou memória.</p>}
      <Link className="inline-block text-violet-200 underline" to={`${createPageUrl('Memories')}${pending ? '?tab=learning' : ''}`}>Gerenciar memória</Link>
    </div>
  </details>;
}
