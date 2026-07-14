import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Plus, FolderOpen, Search, Check, Loader2, Trash2, Edit2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { emyApi } from '@/api/emyBackendClient';
import { createPageUrl } from '@/utils';
import ProjectConvItem from '@/components/emy/ProjectConvItem';
import ProjectIconPicker from '@/components/emy/ProjectIconPicker';

// Create/Edit Project Sheet
function CreateProjectSheet({ conversations, project, initialConversationId = '', userId = '', onClose, onCreated }) {
  const [name, setName] = useState(project?.name || '');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => {
    const base = Array.isArray(project?.conversation_ids)
      ? project.conversation_ids.map(String)
      : [];

    const initialId = String(initialConversationId || '');

    if (initialId && !base.includes(initialId)) {
      return [initialId, ...base];
    }

    return base;
  });
  const [icon, setIcon] = useState(project?.icon_emoji || 'ðŸ“');
  const [iconColor, setIconColor] = useState(project?.icon_color || '#A78BFA');
  const [showIconPicker, setShowIconPicker] = useState(false);
  const queryClient = useQueryClient();

  const filtered = (conversations || []).filter(c =>
    !search || (c.title || '').toLowerCase().includes(search.toLowerCase())
  );

  const toggleConv = (id) =>
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const createMutation = useMutation({
    mutationFn: () => {
      const data = { name: name.trim(), conversation_ids: selected, icon_emoji: icon, icon_color: iconColor, user_id: userId, userId };
      return project
        ? emyApi.entities.Project.update(project.id, data)
        : emyApi.entities.Project.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', userId] });
      onCreated();
    },
  });

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col"
      style={{ backgroundColor: '#0A0C11' }}
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 30, stiffness: 300 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-12 pb-5 flex-shrink-0">
        <button onClick={onClose} aria-label="Voltar" className="w-10 h-10 flex items-center justify-center">
          <ArrowLeft className="w-5 h-5" style={{ color: '#5A6070' }} />
        </button>
        <h2 className="text-[17px] font-bold text-white">{project ? 'Editar projeto' : 'Novo projeto'}</h2>
        <div className="w-5" />
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-5">
        {/* Icon picker */}
        <div className="mb-5">
          <label className="text-[11px] font-semibold uppercase tracking-widest mb-3 block" style={{ color: '#2E3340' }}>
            Ícone do projeto
          </label>
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => setShowIconPicker(true)}
            className="w-full rounded-2xl px-4 py-4 flex items-center gap-3"
            style={{
              backgroundColor: `${iconColor}22`,
              border: `1.5px solid ${iconColor}66`,
            }}
          >
            <span className="text-[32px]">{icon}</span>
            <div className="flex-1 text-left">
              <p className="text-[12px]" style={{ color: '#5A6070' }}>Toque para mudar</p>
              <p className="text-[13px] font-medium text-white">Ícone selecionado</p>
            </div>
          </motion.button>
        </div>

        {/* Name input */}
        <div className="mb-5">
          <label className="text-[11px] font-semibold uppercase tracking-widest mb-2 block" style={{ color: '#2E3340' }}>
            Nome do projeto
          </label>
          <input
            type="text"
            placeholder="Ex: Namoro, Paquera, Trabalho..."
            value={name}
            onChange={e => setName(e.target.value)}
            autoFocus
            className="w-full rounded-2xl px-4 py-3.5 text-[15px] text-white placeholder:text-[#2A2F3C] outline-none"
            style={{ backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
          />
        </div>

        {/* Conversation search */}
        <div className="mb-3">
          <label className="text-[11px] font-semibold uppercase tracking-widest mb-2 block" style={{ color: '#2E3340' }}>
            Adicionar conversas
          </label>
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-2xl mb-3"
            style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <Search className="w-4 h-4 flex-shrink-0" style={{ color: '#2A2F3C' }} />
            <input
              type="text"
              placeholder="Buscar conversas..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-[14px] text-white placeholder:text-[#2A2F3C] outline-none"
            />
          </div>

          {/* Conv list */}
          <div className="flex flex-col gap-1">
            {filtered.map(conv => {
              const isSelected = selected.includes(conv.id);
              return (
                <motion.button
                  key={conv.id}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => toggleConv(conv.id)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-left w-full"
                  style={{
                    backgroundColor: isSelected ? 'rgba(122,62,255,0.1)' : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${isSelected ? 'rgba(122,62,255,0.3)' : 'rgba(255,255,255,0.05)'}`,
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: isSelected ? 'rgba(122,62,255,0.4)' : 'rgba(255,255,255,0.06)',
                      border: `1px solid ${isSelected ? 'rgba(122,62,255,0.6)' : 'rgba(255,255,255,0.1)'}`,
                    }}
                  >
                    {isSelected && <Check className="w-3 h-3 text-white" />}
                  </span>
                  <span className="text-[14px] truncate flex-1" style={{ color: isSelected ? '#C4B5FD' : '#4A5265' }}>
                    {conv.title || 'Conversa sem título'}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="h-32" />
      </div>

      {/* Create button */}
      <div className="flex-shrink-0 px-5 pb-8 pt-3">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => createMutation.mutate()}
          disabled={!name.trim() || createMutation.isPending}
          className="w-full flex items-center justify-center gap-2 rounded-2xl py-4 text-[15px] font-semibold"
          style={{
            background: name.trim()
              ? 'linear-gradient(135deg, rgba(122,62,255,0.85), rgba(90,40,200,0.9))'
              : 'rgba(255,255,255,0.06)',
            color: name.trim() ? '#fff' : '#2A2F3C',
          }}
        >
          {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          {project ? 'Salvar alterações' : 'Criar projeto'}
        </motion.button>
      </div>

      {/* Icon picker modal */}
      <AnimatePresence>
        {showIconPicker && (
          <ProjectIconPicker
            selected={{ emoji: icon, color: iconColor }}
            onSelect={(selected) => {
              setIcon(selected.emoji);
              setIconColor(selected.color);
            }}
            onClose={() => setShowIconPicker(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Project View
function ProjectView({ project, userId, onBack, onEdit }) {
  const convIds = project.conversation_ids || [];
  const queryClient = useQueryClient();

  const { data: allConvs = [] } = useQuery({
    queryKey: ['conversations', userId],
    enabled: Boolean(userId),
    queryFn: () => emyApi.entities.Conversation.list({ sort: '-updated_date', limit: 50, userId }),
  });

  const convs = allConvs.filter(c => convIds.includes(c.id));

  const removeConvMutation = useMutation({
    mutationFn: (convId) => {
      const updated = convIds.filter(id => id !== convId);
      return emyApi.entities.Project.update(project.id, { conversation_ids: updated });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects', userId] }),
  });

  const handleRemoveConv = (convId) => {
    removeConvMutation.mutate(convId);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 pt-12 pb-5 flex-shrink-0">
        <button onClick={onBack} aria-label="Voltar" className="w-10 h-10 flex items-center justify-center">
          <ArrowLeft className="w-5 h-5" style={{ color: '#5A6070' }} />
        </button>
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-[20px] flex-shrink-0">{project.icon_emoji || 'ðŸ“'}</span>
          <div className="flex-1 min-w-0">
            <h2 className="text-[17px] font-bold text-white truncate">{project.name}</h2>
            <span className="text-[12px]" style={{ color: '#2E3340' }}>{convs.length} conversa{convs.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => onEdit(project)}
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
        >
          <Edit2 className="w-4 h-4" style={{ color: '#5A6070' }} />
        </motion.button>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-4 pb-4">
        {convs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <FolderOpen className="w-10 h-10 mb-3" style={{ color: '#1E2230' }} />
            <p className="text-[14px]" style={{ color: '#2E3340' }}>Nenhuma conversa neste projeto</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {convs.map(conv => (
              <ProjectConvItem
                key={conv.id}
                conv={conv}
                project={project}
                onRemove={handleRemoveConv}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Main Page
export default function Projects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const addChatId = searchParams.get('addChat') || '';
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const queryClient = useQueryClient();

  const { data: user = null } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => emyApi.auth.me(),
  });

  useEffect(() => {
    if (addChatId) {
      setCreating(true);
    }
  }, [addChatId]);

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', user?.id],
    enabled: Boolean(user?.id),
    queryFn: () => emyApi.entities.Project.list({ sort: '-created_date', limit: 50, userId: user.id }),
  });

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations', user?.id],
    enabled: Boolean(user?.id),
    queryFn: () => emyApi.entities.Conversation.list({ sort: '-updated_date', limit: 50, userId: user.id }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => emyApi.entities.Project.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['projects', user?.id] }),
  });

  if (activeProject) {
    return (
      <div className="h-screen" style={{ backgroundColor: '#0A0C11' }}>
        <ProjectView
          project={activeProject}
          userId={user?.id}
          onBack={() => setActiveProject(null)}
          onEdit={(p) => {
            setEditing(p);
            setActiveProject(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col" style={{ backgroundColor: '#0A0C11' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-12 pb-5 flex-shrink-0">
        <Link to={createPageUrl('Home')} aria-label="Voltar" className="w-10 h-10 flex items-center justify-center">
          <ArrowLeft className="w-5 h-5" style={{ color: '#5A6070' }} />
        </Link>
        <h1 className="text-[17px] font-bold text-white">Projetos</h1>
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => setCreating(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold"
          style={{ backgroundColor: 'rgba(122,62,255,0.15)', border: '1px solid rgba(122,62,255,0.25)', color: '#A78BFA' }}
        >
          <Plus className="w-3.5 h-3.5" />
          Novo
        </motion.button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto hide-scrollbar px-4">
        {isLoading ? (
          <div className="flex justify-center pt-20">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#2E3340' }} />
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <FolderOpen className="w-12 h-12" style={{ color: '#1A1E2A' }} />
            <p className="flex items-center gap-3" style={{ color: '#2A2F3C' }}>Nenhum projeto ainda</p>
            <p className="text-[13px]" style={{ color: '#1E2230' }}>Crie um para organizar suas conversas</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 pb-8">
            {projects.map((project, i) => {
              const count = (project.conversation_ids || []).length;
              return (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="flex items-center gap-3 px-4 py-4 rounded-2xl"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.03)',
                    border: `1px solid ${(project.icon_color || '#A78BFA')}22`,
                    borderLeft: `3px solid ${project.icon_color || '#A78BFA'}`,
                  }}
                >
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setActiveProject(project)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-[18px]"
                      style={{
                        backgroundColor: `${project.icon_color || '#A78BFA'}22`,
                        border: `1px solid ${(project.icon_color || '#A78BFA')}44`,
                      }}
                    >
                      {project.icon_emoji || 'ðŸ“'}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[15px] font-semibold text-white truncate">{project.name}</span>
                      <span className="text-[12px] mt-0.5" style={{ color: '#2E3340' }}>
                        {count} conversa{count !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    onClick={() => deleteMutation.mutate(project.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{ opacity: 0.4 }}
                  >
                    <Trash2 className="w-3.5 h-3.5" style={{ color: '#5A6070' }} />
                  </motion.button>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create/Edit sheet */}
      <AnimatePresence>
        {(creating || editing) && (
          <CreateProjectSheet
            conversations={conversations}
            project={editing}
            initialConversationId={addChatId}
            userId={user?.id}
            onClose={() => {
              setCreating(false);
              setEditing(null);
              if (addChatId) setSearchParams({});
            }}
            onCreated={() => {
              setCreating(false);
              setEditing(null);
              if (addChatId) setSearchParams({});
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
