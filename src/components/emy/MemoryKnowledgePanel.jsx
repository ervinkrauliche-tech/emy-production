import React, { useEffect, useState } from 'react';
import { EMY_SOUL_SUMMARY, EMY_SKILLS } from '../../../supabase/functions/_shared/emySkills.ts';
import { listLearning, approveLearning, rejectLearning, deleteLearning } from '@/api/supabaseAdapters/memoryAdapter';
import { useEmyMemoryPolicy } from '@/hooks/useEmyMemoryPolicy';
const tabs = [['soul', 'Alma'], ['profile', 'Sobre você'], ['memories', 'Lembranças'], ['skills', 'Habilidades'], ['learning', 'Aprendizados'], ['archived', 'Desativadas']];
const buttonClass = 'rounded-xl border border-white/10 px-3 py-2 text-xs text-violet-200 disabled:opacity-40';
export function MemoryPolicyControls({ userId }) {
  const preferences = useEmyMemoryPolicy(userId);
  const [error, setError] = useState('');
  const update = (patch) => { try { preferences.update(patch); setError(''); } catch (err) { setError(err.message); } };
  const Toggle = ({ checked, disabled, onChange, label, accent = 'gold' }) => (
    <label
      className="flex min-h-[52px] items-center justify-between gap-3"
      style={{ opacity: disabled ? 0.48 : 1 }}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
          style={{
            background: accent === 'gold' ? '#D4AF37' : '#A78BFA',
            boxShadow: accent === 'gold'
              ? '0 0 10px rgba(212,175,55,0.42)'
              : '0 0 10px rgba(167,139,250,0.30)',
          }}
        />
        <span className="text-[12.5px] font-semibold leading-snug" style={{ color: '#F1F2F6' }}>
          {label}
        </span>
      </span>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      <span
        aria-hidden="true"
        className="relative h-[28px] w-[48px] flex-shrink-0 rounded-full"
        style={{
          background: checked
            ? 'linear-gradient(90deg, rgba(104,65,230,0.96), rgba(139,92,246,0.96))'
            : 'rgba(255,255,255,0.08)',
          border: checked
            ? '1px solid rgba(196,181,253,0.42)'
            : '1px solid rgba(255,255,255,0.10)',
          boxShadow: checked
            ? '0 0 12px rgba(122,62,255,0.18), inset 0 1px 0 rgba(255,255,255,0.12)'
            : 'inset 0 1px 0 rgba(255,255,255,0.04)',
          transition: 'background 160ms ease, border-color 160ms ease, box-shadow 160ms ease',
        }}
      >
        <span
          className="absolute top-[3px] h-[20px] w-[20px] rounded-full"
          style={{
            left: checked ? 24 : 3,
            background: '#F7F8FB',
            boxShadow: '0 2px 8px rgba(0,0,0,0.34)',
            transition: 'left 160ms cubic-bezier(0.22,1,0.36,1)',
          }}
        />
      </span>
    </label>
  );
  return (
    <div
      className="rounded-[22px] px-4 py-1"
      style={{
        background: 'rgba(255,255,255,0.022)',
        border: '1px solid rgba(212,175,55,0.12)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035), 0 0 22px rgba(212,175,55,0.025)',
      }}
    >
      <Toggle
        checked={preferences.enabled}
        disabled={!userId}
        onChange={(event) => update({ enabled: event.target.checked })}
        label="Usar memória automaticamente"
        accent="gold"
      />
      <div style={{ height: 1, background: 'rgba(255,255,255,0.055)' }} />
      <Toggle
        checked={preferences.learningEnabled}
        disabled={!userId || !preferences.enabled}
        onChange={(event) => update({ learningEnabled: event.target.checked })}
        label="Sugerir memórias para aprovação"
        accent="gold"
      />
      {error && <p role="alert" className="pb-3 text-[11px] text-rose-300">{error}</p>}
    </div>
  );
}
export default function MemoryKnowledgePanel({ userId, tab, onTabChange, memoryLimitReached = false }) {
  const [state, setState] = useState({ owner: null, items: [], loading: false, error: '' });
  const [busy, setBusy] = useState('');
  const [reload, setReload] = useState(0);
  const items = state.owner === userId ? state.items : [];
  useEffect(() => {
    let cancelled = false;
    if (!userId || tab !== 'learning') return;
    setState({ owner: userId, items: [], loading: true, error: '' });
    listLearning(userId).then((result) => {
      if (!cancelled) setState({ owner: userId, items: result, loading: false, error: '' });
    }).catch((error) => { if (!cancelled) setState({ owner: userId, items: [], loading: false, error: error.message || 'Não foi possível carregar os aprendizados.' }); });
    return () => { cancelled = true; };
  }, [userId, tab, reload]);
  const act = async (event, action) => {
    if (busy || !userId) return;
    if (action === 'delete' && !window.confirm('Excluir esta proposta? Isso não apaga a conversa original nem uma preferência já aprovada.')) return;
    setBusy(event.id);
    try {
      if (action === 'approve') await approveLearning(userId, event.id, event.revision);
      else if (action === 'reject') await rejectLearning(userId, event.id, event.revision);
      else await deleteLearning(userId, event.id);
      window.dispatchEvent(new CustomEvent('emy:memories-updated', { detail: { userId } }));
      setReload((value) => value + 1);
    } catch (error) { setState((old) => ({ ...old, error: error.message || 'Não foi possível atualizar o aprendizado.' })); }
    finally { setBusy(''); }
  };
  return <div className="mb-4 space-y-4">
    <MemoryPolicyControls userId={userId} />
    <div role="tablist" aria-label="Áreas da memória" className="grid grid-cols-3 gap-2 pb-2">
      {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => onTabChange(id)} className={`${buttonClass} shrink-0 ${tab === id ? 'bg-violet-500/15 border-violet-300/30' : ''}`}>{label}</button>)}
    </div>
    {tab === 'soul' && <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5">
      <p className="text-xs text-violet-300">Identidade estável · versão {EMY_SOUL_SUMMARY.version}</p>
      <h2 className="mt-2 text-lg font-semibold">{EMY_SOUL_SUMMARY.title}</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">{EMY_SOUL_SUMMARY.description}</p>
      <p className="mt-3 text-xs leading-relaxed text-slate-400">{EMY_SOUL_SUMMARY.boundaries}</p>
    </section>}
    {tab === 'skills' && <div className="space-y-3">{EMY_SKILLS.map((skill) => <section key={skill.id} className="rounded-3xl border border-white/10 bg-white/[0.025] p-4">
      <p className="text-[11px] uppercase tracking-wide text-violet-300">{skill.mode} · versão {skill.version}</p>
      <h2 className="mt-1 text-sm font-semibold">{skill.title}</h2>
      <p className="mt-2 text-xs leading-relaxed text-slate-400">{skill.description}</p>
      <p className="mt-2 text-xs text-slate-300">Quando usar: {skill.when}</p>
      <details className="mt-3 text-xs text-slate-400"><summary className="cursor-pointer text-violet-200">Procedimento e verificações</summary>
        <div className="mt-2 space-y-2">{skill.rules.map((rule) => <p key={rule}>{rule}</p>)}<p>Verificações: {skill.checks.join(' · ')}</p></div>
      </details>
    </section>)}</div>}
    {tab === 'learning' && <section className="space-y-3">
      <p className="text-xs leading-relaxed text-slate-400">Propostas são hipóteses de preferência, não aprendizado confirmado. Aprovar cria uma memória limitada aos modos indicados; não modifica o modelo ou a personalidade.</p>
      {state.owner === userId && state.error && <p role="alert" className="text-sm text-rose-300">{state.error}</p>}
      {state.loading ? <p className="text-sm text-slate-400">Carregando propostas…</p> : !items.length && !state.error ? <p className="text-sm text-slate-400">Nenhuma proposta de aprendizado.</p> : null}
      {items.map((event) => {
        const expired = event.expires_at && Date.parse(event.expires_at) <= Date.now();
        const pending = event.status === 'pending' && !expired;
        return <article key={event.id} className="rounded-3xl border border-white/10 bg-white/[0.025] p-4">
          <p className="text-[11px] text-violet-300">{expired && event.status === 'pending' ? 'Expirada' : event.status === 'pending' ? 'Aguardando aprovação' : event.status === 'accepted' ? 'Aprovada' : 'Rejeitada'} · {(event.modes || []).join(', ')}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-200">{event.content}</p>
          <details className="mt-3 text-xs text-slate-400"><summary className="cursor-pointer">Origem e aplicação</summary><p className="mt-2">Sua fala: “{event.source_excerpt}”</p><p>Habilidade: {event.skill_id} · revisão {event.revision}</p></details>
          <div className="mt-3 flex flex-wrap gap-2">
            {pending && <><button className={buttonClass} disabled={Boolean(busy) || memoryLimitReached} onClick={() => act(event, 'approve')}>Aprovar preferência</button><button className={buttonClass} disabled={Boolean(busy)} onClick={() => act(event, 'reject')}>Rejeitar</button></>}
            <button className={buttonClass} disabled={Boolean(busy)} onClick={() => act(event, 'delete')}>Excluir proposta</button>
          </div>
        </article>;
      })}
    </section>}
  </div>;
}
export function MemoryFields({ value, onChange }) {
  const fieldClass = 'mt-1 w-full rounded-xl border border-white/10 bg-[#151821] p-2 text-xs text-slate-200';
  const patch = (values) => onChange({ ...value, ...values });
  return <div className="my-3 space-y-3 text-[11px] text-slate-400">
    <div className="grid grid-cols-2 gap-2">
      <label>Tipo<select className={fieldClass} value={value.kind || 'fact'} onChange={(event) => patch({ kind: event.target.value })}>
        <option value="preference">Preferência</option><option value="fact">Fato</option><option value="episode">Acontecimento</option>
      </select></label>
      <label>Aplicar em<select className={fieldClass} value={value.modes?.length === 1 ? value.modes[0] : 'all'} onChange={(event) => patch({ modes: event.target.value === 'all' ? ['sparks', 'mind', 'insight'] : [event.target.value] })}>
        <option value="all">Todos os modos</option><option value="sparks">Sparks</option><option value="mind">Mind</option><option value="insight">Insight</option>
      </select></label>
    </div>
    <details><summary className="cursor-pointer">Limitar a um contexto</summary>
      <label className="mt-2 block">Contexto<select className={fieldClass} value={value.scope || 'user'} onChange={(event) => patch({ scope: event.target.value, scope_id: '' })}>
        <option value="user">Meu perfil</option><option value="conversation">Uma conversa</option><option value="person">Uma pessoa</option><option value="project">Um projeto</option>
      </select></label>
      {value.scope && value.scope !== 'user' && <label className="mt-2 block">Identificador do contexto<input maxLength={160} className={fieldClass} value={value.scope_id || ''} onChange={(event) => patch({ scope_id: event.target.value })} placeholder="Identificador exato enviado pelo aplicativo" /></label>}
      <p className="mt-2 leading-relaxed">Na busca automática, o identificador precisa coincidir. Fixar uma memória pode selecionar sua pessoa ou projeto, sem substituir outro contexto já ativo. Não misture pessoas no perfil geral.</p>
    </details>
  </div>;
}
