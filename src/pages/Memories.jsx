import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Brain,
  Plus,
  Search,
  Trash2,
  Pencil,
  X,
  Check,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { emyApi } from '@/api/emyBackendClient';
import { createPageUrl } from '@/utils';
import { useEmyMemories } from '@/hooks/useEmyMemories';
import MemoryKnowledgePanel, { MemoryFields } from '@/components/emy/MemoryKnowledgePanel';

function getMemoryLimitByPlan(plan = 'free') {
  const normalized = String(plan || 'free').toLowerCase();

  if (normalized === 'deluxe') return 50;
  if (normalized === 'premium') return 15;

  return 3;
}

async function callMemoryApi(payload) {
  const res = await emyApi.functions.invoke('emyChat', {
    ...payload,
    memoryAction: payload.action,
    source: 'emy_memory',
  });

  let data = res?.data ?? res;

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      throw new Error(data || 'Resposta inválida do servidor');
    }
  }

  if (!data || data.success === false || data.error) {
    throw new Error(
      data?.details?.error ||
        data?.details?.message ||
        data?.error ||
        'Não consegui atualizar essa memória agora.'
    );
  }

  return data;
}

function normalizeMemoryText(value = '') { return String(value || '').trim(); }

function PlanBadge({ plan = 'free' }) {
  const label = String(plan || 'free').toLowerCase();
  const isPaid = label === 'premium' || label === 'deluxe';

  return (
    <span
      className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.08em]"
      style={{
        color: isPaid ? '#D4AF37' : '#A78BFA',
        background: isPaid ? 'rgba(212,175,55,0.065)' : 'rgba(122,62,255,0.07)',
        border: isPaid
          ? '1px solid rgba(212,175,55,0.13)'
          : '1px solid rgba(167,139,250,0.13)',
      }}
    >
      {label}
    </span>
  );
}

function EmptyState({ query = '' }) {
  const hasQuery = Boolean(String(query || '').trim());

  return (
    <div
      className="rounded-[24px] px-5 py-8 text-center"
      style={{
        background: 'rgba(255,255,255,0.024)',
        border: '1px solid rgba(255,255,255,0.055)',
      }}
    >
      <div
        className="w-12 h-12 rounded-[18px] flex items-center justify-center mx-auto mb-3"
        style={{
          background: 'rgba(255,255,255,0.035)',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <Brain size={20} style={{ color: '#8E95A8' }} />
      </div>

      <p className="text-[14px] font-bold" style={{ color: '#D8DCE8' }}>
        {hasQuery ? 'Nenhuma memória encontrada' : 'Nenhuma memória ainda'}
      </p>

      <p
        className="text-[12px] mt-1.5 leading-relaxed max-w-[260px] mx-auto"
        style={{ color: '#687086' }}
      >
        {hasQuery
          ? 'Tente buscar por outro detalhe salvo.'
          : 'Adicione gostos, pessoas ou detalhes importantes para a Emy lembrar.'}
      </p>
    </div>
  );
}

function IconButton({ label, icon: Icon, onClick, tone = 'default' }) {
  const isRed = tone === 'red';

  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 px-3 rounded-xl inline-flex items-center gap-1.5 text-[12px] font-semibold"
      style={{
        color: isRed ? '#F87171' : '#A78BFA',
        background: isRed ? 'rgba(248,113,113,0.07)' : 'rgba(122,62,255,0.065)',
        border: isRed
          ? '1px solid rgba(248,113,113,0.13)'
          : '1px solid rgba(167,139,250,0.12)',
      }}
    >
      <Icon size={13} />
      {label}
    </button>
  );
}

export default function Memories() {
  const [user, setUser] = useState(null);
  const [query, setQuery] = useState('');
  const [newMemory, setNewMemory] = useState('');
  const [editingMemory, setEditingMemory] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState(() => {
    const requested = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('tab');
    return ['soul', 'profile', 'memories', 'skills', 'learning', 'archived'].includes(requested) ? requested : 'memories';
  });
  const [newFields, setNewFields] = useState({ kind: 'fact', modes: ['sparks', 'mind', 'insight'], scope: 'user', scope_id: '' });
  const showMemoryList = ['profile', 'memories', 'archived'].includes(tab);

  useEffect(() => {
    emyApi.auth.me().then(setUser).catch(() => {});
  }, []);

  const memoriesHook = useEmyMemories(user?.id);

  const memoryList = useMemo(() => {
    if (tab === 'archived') return memoriesHook.archivedMemories || [];
    if (Array.isArray(memoriesHook)) return memoriesHook.filter((item) => tab === 'profile' ? item.kind === 'preference' : item.kind !== 'preference');
    if (Array.isArray(memoriesHook?.memories)) return memoriesHook.memories;
    return [];
  }, [memoriesHook, tab]);

  const refreshMemories = () => {
    window.dispatchEvent(new CustomEvent('emy:memories-updated', { detail: { userId: user?.id } }));
  };

  const filteredMemories = useMemo(() => {
    const cleanQuery = String(query || '').trim().toLowerCase();

    if (!cleanQuery) return memoryList;

    return memoryList.filter((memory) => {
      return String(memory.text || memory.label || '')
        .toLowerCase()
        .includes(cleanQuery);
    });
  }, [memoryList, query]);

  const memoryLimit = Number(
    getMemoryLimitByPlan(user?.plan || 'free')
  );
  const memoryCount = Number(memoriesHook.memoryCount ?? 0);
  const memoryLimitReached = memoryLimit > 0 && memoryCount >= memoryLimit;
  const counterText = memoryLimit > 0 ? `${memoryCount}/${memoryLimit}` : String(memoryCount);
  const plan = String(user?.plan || 'free').toLowerCase();

  const canCreate =
    String(newMemory || '').trim().length >= 3 && String(newMemory || '').length <= 1600 && !saving && !memoryLimitReached && tab !== 'archived';

  const handleCreate = async () => {
    if (!canCreate) return;

    setSaving(true);

    try {
      const cleanText = normalizeMemoryText(newMemory);

      if (typeof memoriesHook?.create === 'function') {
        await memoriesHook.create(cleanText, newFields);
      } else if (typeof memoriesHook?.createMemory === 'function') {
        await memoriesHook.createMemory(cleanText, newFields);
      } else {
        await callMemoryApi({
          action: 'create',
          userId: user?.id,
          text: cleanText,
          memoryText: cleanText,
        });
      }

      setNewMemory('');
      refreshMemories();
    } catch (err) {
      alert(err?.message || 'Não consegui criar essa memória agora.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (memory) => {
    setEditingMemory(memory);
    setEditingText(memory?.text || '');
  };

  const handleSaveEdit = async () => {
    const cleanText = normalizeMemoryText(editingText);

    if (!editingMemory?.id || cleanText.length < 3) return;

    setSaving(true);

    try {
      if (typeof memoriesHook?.update === 'function') {
        await memoriesHook.update(editingMemory.id, { ...editingMemory, content: cleanText });
      } else if (typeof memoriesHook?.updateMemory === 'function') {
        await memoriesHook.updateMemory(editingMemory.id, { ...editingMemory, content: cleanText });
      } else {
        await callMemoryApi({
          action: 'update',
          userId: user?.id,
          memoryId: editingMemory.id,
          text: cleanText,
          memoryText: cleanText,
        });
      }

      setEditingMemory(null);
      setEditingText('');
      refreshMemories();
    } catch (err) {
      alert(err?.message || 'Não consegui editar essa memória agora.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (memory) => {
    try {
      if (memory.status === 'archived') {
        if (memoryLimitReached) throw new Error('O limite de memórias ativas foi atingido.');
        await memoriesHook.update(memory.id, { status: 'active' });
      } else await memoriesHook.deactivate(memory.id);
    } catch (error) { alert(error.message || 'Não foi possível mudar o estado da memória.'); }
  };

  const handleDelete = async (memory) => {
    if (!memory?.id) return;

    const ok = window.confirm('Excluir definitivamente esta memória e seus aprendizados vinculados? A conversa original não será apagada. Para apenas pausar, use Desativar.');
    if (!ok) return;

    try {
      if (typeof memoriesHook?.remove === 'function') {
        await memoriesHook.remove(memory.id);
      } else if (typeof memoriesHook?.deleteMemory === 'function') {
        await memoriesHook.deleteMemory(memory.id);
      } else {
        await callMemoryApi({
          action: 'delete',
          userId: user?.id,
          memoryId: memory.id,
        });
      }

      refreshMemories();
    } catch (err) {
      alert(err?.message || 'Não consegui apagar essa memória agora.');
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: 'var(--emy-bg, #0B0D12)',
        color: 'var(--emy-text, #F5F7FB)',
      }}
    >
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 20% 0%, rgba(122,62,255,0.026) 0%, transparent 42%), radial-gradient(ellipse at 90% 14%, rgba(212,175,55,0.016) 0%, transparent 34%)',
          zIndex: 0,
        }}
      />

      <div
        className="sticky top-0 z-20 flex items-center gap-3 px-4 pt-5 pb-4 flex-shrink-0"
        style={{
          background: 'linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.42) 55%, transparent 100%)',
        }}
      >
        <Link to={createPageUrl('Settings')}>
          <motion.div
            whileTap={{ scale: 0.88 }}
aria-label="Voltar"
            className="w-10 h-10 rounded-2xl flex items-center justify-center"
            style={{
              backgroundColor: '#11131A',
              border: '1px solid rgba(255,255,255,0.065)',
            }}
          >
            <ArrowLeft className="w-4 h-4" style={{ color: '#A0A6B0' }} />
          </motion.div>
        </Link>

        <div className="min-w-0 flex-1">
          <h1 className="text-[19px] font-bold tracking-[-0.025em] text-white">
            Memória da Emy
          </h1>
          <p className="text-[11px] mt-0.5 truncate" style={{ color: '#8E95A8' }}>
            O que ela lembra para responder melhor
          </p>
        </div>

        <PlanBadge plan={plan} />
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto hide-scrollbar px-4 pb-8">
        <MemoryKnowledgePanel userId={user?.id} tab={tab} memoryLimitReached={memoryLimitReached} onTabChange={(next) => { setTab(next); setNewFields((old) => ({ ...old, kind: next === "profile" ? "preference" : "fact" })); }} />
        {memoriesHook.error && <p role="alert" className="mb-4 text-sm text-rose-300">{memoriesHook.error.message}</p>}
        {showMemoryList && <>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[28px] overflow-hidden mb-4"
          style={{
            background:
              'linear-gradient(180deg, #151821, #11131A)',
            border: '1px solid rgba(255,255,255,0.06)',
            boxShadow: '0 14px 34px rgba(0,0,0,0.17)',
          }}
        >
          <div className="px-4 pt-4 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-[18px] flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <Brain size={19} style={{ color: '#A78BFA', opacity: 0.92 }} />
                </div>

                <div className="min-w-0">
                  <p
                    className="text-[10.5px] font-bold uppercase tracking-[0.18em]"
                    style={{ color: '#8E95A8' }}
                  >
                    Gerenciar memórias
                  </p>

                  <h2
                    className="text-[17px] font-bold mt-1 tracking-[-0.02em]"
                    style={{ color: '#F5F7FB' }}
                  >
                    Preferências, pessoas e contexto
                  </h2>

                  <p className="text-[11.5px] leading-relaxed mt-1" style={{ color: '#8E95A8' }}>
                    A Emy usa essas informações só quando fizer sentido para personalizar suas respostas.
                  </p>
                </div>
              </div>

              <div
                className="px-3 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0"
                style={{
                  color: memoryLimitReached ? '#D4AF37' : '#A78BFA',
                  background: memoryLimitReached
                    ? 'rgba(212,175,55,0.065)'
                    : 'rgba(122,62,255,0.065)',
                  border: memoryLimitReached
                    ? '1px solid rgba(212,175,55,0.13)'
                    : '1px solid rgba(167,139,250,0.12)',
                }}
              >
                {counterText}
              </div>
            </div>
          </div>

          <div className="px-3 pb-3">
            <div
              className="flex items-center gap-2 px-3 py-2.5 rounded-2xl mb-2"
              style={{
                background: 'rgba(255,255,255,0.032)',
                border: '1px solid rgba(255,255,255,0.055)',
              }}
            >
              <Search size={15} style={{ color: '#8E95A8' }} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar memória..."
                className="flex-1 bg-transparent outline-none text-[13px]"
                style={{ color: '#E8EAF0' }}
              />
            </div>

            <div
              className="rounded-[20px] p-3"
              style={{
                background: 'rgba(255,255,255,0.026)',
                border: '1px solid rgba(255,255,255,0.055)',
              }}
            >
              <textarea
                value={newMemory}
                maxLength={1600}
                onChange={(event) => setNewMemory(event.target.value)}
                placeholder={
                  memoryLimitReached
                    ? 'Limite de memórias atingido.'
                    : 'Nova memória... Ex: Ela gosta de rock.'
                }
                disabled={memoryLimitReached || tab === 'archived'}
                rows={3}
                className="w-full resize-none bg-transparent outline-none text-[13px] leading-relaxed"
                style={{
                  color: memoryLimitReached ? '#687086' : '#E8EAF0',
                }}
              />

              {tab !== "archived" && <MemoryFields value={newFields} onChange={setNewFields} />}
              <div className="flex items-center justify-between gap-3 mt-2">
                <p className="text-[10.5px] leading-snug" style={{ color: '#687086' }}>
                  A Emy vai lembrar isso nas próximas conversas.
                </p>

                <motion.button
                  whileTap={{ scale: canCreate ? 0.96 : 1 }}
                  disabled={!canCreate}
                  onClick={handleCreate}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-semibold flex-shrink-0"
                  style={{
                    opacity: canCreate ? 1 : 0.42,
                    color: '#D4AF37',
                    background: 'rgba(212,175,55,0.065)',
                    border: '1px solid rgba(212,175,55,0.13)',
                  }}
                >
                  <Plus size={14} />
                  Adicionar
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="flex items-center justify-between mb-2 px-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: '#8E95A8' }}>
            Memórias salvas
          </p>

          <p className="text-[10.5px] font-semibold" style={{ color: '#687086' }}>
            {filteredMemories.length} item{filteredMemories.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="space-y-2.5">
          {memoriesHook?.loading && filteredMemories.length === 0 ? (
            <EmptyState query="carregando" />
          ) : filteredMemories.length === 0 ? (
            <EmptyState query={query} />
          ) : (
            filteredMemories.map((memory, index) => (
              <motion.div
                key={memory.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-[22px] p-3"
                style={{
                  background: 'rgba(255,255,255,0.027)',
                  border: '1px solid rgba(255,255,255,0.055)',
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{
                      background: 'rgba(255,255,255,0.035)',
                      border: '1px solid rgba(255,255,255,0.055)',
                      color: '#8E95A8',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {index + 1}
                  </div>

                  <p className="flex-1 text-[13.5px] leading-relaxed" style={{ color: '#D8DCE8' }}>
                    {memory.text}
                  </p>
                </div>

                <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">{memory.kind === "preference" ? "Preferência" : memory.kind === "episode" ? "Acontecimento" : "Fato"} · {(memory.modes || []).join(", ")} · {memory.scope === "user" ? "Perfil" : `${memory.scope}: ${memory.scope_id}`} · {memory.source === "learning" ? "Aprendizado aprovado" : memory.source === "chat_command" ? "Pedido no chat" : "Registro manual"} · revisão {memory.revision}</p>
                <div className="flex flex-wrap justify-end gap-2 mt-3">
                  <IconButton label={memory.status === "archived" ? "Reativar" : "Desativar"} icon={Check} onClick={() => handleStatus(memory)} />
                  <IconButton label="Editar" icon={Pencil} onClick={() => handleStartEdit(memory)} />
                  <IconButton label="Apagar" icon={Trash2} tone="red" onClick={() => handleDelete(memory)} />
                </div>
              </motion.div>
            ))
          )}
        </div>
        </>}
      </div>

      <AnimatePresence>
        {editingMemory && (
          <>
            <motion.div
              className="fixed inset-0 z-40"
              style={{
                background: 'rgba(0,0,0,0.56)',
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingMemory(null)}
            />

            <motion.div
              className="fixed left-0 right-0 bottom-0 z-50 px-4 pt-3"
              style={{
                paddingBottom: 'calc(18px + env(safe-area-inset-bottom))',
              }}
              initial={{ y: 280, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 280, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            >
              <div
                className="mx-auto max-w-md rounded-[28px] overflow-hidden p-4"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(21,24,33,0.98), rgba(11,13,18,0.98))',
                  border: '1px solid rgba(255,255,255,0.075)',
                  boxShadow:
                    '0 -20px 60px rgba(0,0,0,0.58), 0 0 24px rgba(122,62,255,0.055)',
                }}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[15px] font-bold" style={{ color: '#F5F7FB' }}>
                      Editar memória
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: '#8E95A8' }}>
                      Ajuste o texto que a Emy deve lembrar.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingMemory(null)}
aria-label="Fechar edição da memória"
                    className="w-8 h-8 rounded-full flex items-center justify-center"
                    style={{
                      background: 'rgba(255,255,255,0.045)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      color: '#8E95A8',
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                <div
                  className="rounded-[20px] p-3"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <textarea
                    value={editingText}
                    maxLength={1600}
                    onChange={(event) => setEditingText(event.target.value)}
                    rows={4}
                    className="w-full resize-none bg-transparent outline-none text-[14px] leading-relaxed"
                    style={{ color: '#E8EAF0' }}
                  />
                </div>

                <MemoryFields value={editingMemory} onChange={setEditingMemory} />
                <div className="flex gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => setEditingMemory(null)}
                    className="flex-1 h-10 rounded-[15px] text-[13px] font-semibold"
                    style={{
                      color: '#8E95A8',
                      background: 'rgba(255,255,255,0.035)',
                      border: '1px solid rgba(255,255,255,0.055)',
                    }}
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={saving || String(editingText || '').trim().length < 3}
                    className="flex-1 h-10 rounded-[15px] text-[13px] font-bold flex items-center justify-center gap-1.5"
                    style={{
                      opacity: saving || String(editingText || '').trim().length < 3 ? 0.5 : 1,
                      color: '#FFFFFF',
                      background:
                        'linear-gradient(135deg, rgba(122,62,255,0.68), rgba(91,33,182,0.92))',
                    }}
                  >
                    <Check size={14} />
                    Salvar
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
