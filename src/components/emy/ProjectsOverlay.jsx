import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Plus,
  FolderOpen,
  Search,
  Check,
  Loader2,
  Trash2,
  Edit2,
  ChevronRight,
} from 'lucide-react';

import { emyApi } from '@/api/emyBackendClient';
import ProjectIconPicker from '@/components/emy/ProjectIconPicker';

const MAX_PROJECTS = 40;
const MAX_CONVERSATIONS = 18;


function getLocalArchivedConversationIds() {
  try {
    const raw = localStorage.getItem('emy_archived_conversation_ids');
    const ids = raw ? JSON.parse(raw) : [];

    return new Set(Array.isArray(ids) ? ids.map(String) : []);
  } catch {
    return new Set();
  }
}

function isArchivedConversation(conv = {}) {
  if (conv.archived === true || conv.is_archived === true) return true;

  const localArchivedIds = getLocalArchivedConversationIds();
  return localArchivedIds.has(String(conv.id));
}

function conversationBelongsToUser(conv = {}, user = null) {
  if (!user?.id) return false;

  const userId = String(user?.id || '');

  const messages = Array.isArray(conv.messages) ? conv.messages : [];

  return (
    String(conv.user_id || '') === userId ||
    String(conv.userId || '') === userId ||
    messages.some((msg) => {
      return (
        String(msg.ownerUserId || '') === userId ||
        String(msg.user_id || '') === userId ||
        String(msg.userId || '') === userId
      );
    })
  );
}

function getValidConversationIdSet(conversations = []) {
  return new Set(
    (Array.isArray(conversations) ? conversations : [])
      .map((conversation) => String(conversation?.id || ''))
      .filter(Boolean)
  );
}

function cleanConversationIds(ids = [], validConversationIdSet = new Set()) {
  return toIdList(ids).filter((id) => validConversationIdSet.has(String(id)));
}

function cleanProjectConversationIds(project = {}, conversations = []) {
  const validConversationIdSet = getValidConversationIdSet(conversations);
  return cleanConversationIds(project?.conversation_ids, validConversationIdSet);
}

function cleanProject(project = {}, conversations = []) {
  return {
    ...project,
    conversation_ids: cleanProjectConversationIds(project, conversations),
  };
}


function toIdList(value = []) {
  return Array.isArray(value) ? value.map(String) : [];
}

function stopEvent(event) {
  event?.stopPropagation?.();
}

function getConversationTitle(conv) {
  return conv?.title || conv?.name || 'Conversa sem título';
}

function formatShortDate(value) {
  if (!value) return '';

  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '';
  }
}

function getProjectDate(project) {
  return formatShortDate(
    project?.updated_date ||
      project?.created_date ||
      project?.updated_at ||
      project?.created_at ||
      ''
  );
}

function BackButton({ onClick, label = 'Voltar' }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      className="w-9 h-9 flex items-center justify-center flex-shrink-0"
      style={{
        background: 'transparent',
        border: 'none',
        color: '#8E95A8',
      }}
      aria-label={label}
    >
      <ArrowLeft size={18} strokeWidth={2} />
    </motion.button>
  );
}

function ModalHeader({
  title,
  subtitle,
  onBack,
  right,
  compact = false,
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 flex-shrink-0"
      style={{
        padding: compact ? '18px 20px 12px' : '20px 22px 14px',
      }}
    >
      <BackButton onClick={onBack} />

      <div className="min-w-0 flex-1 text-center">
        <h1
          className="text-[18px] font-black leading-tight tracking-[-0.035em] truncate"
          style={{ color: '#FFFFFF' }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-[11.5px] mt-0.5 truncate" style={{ color: '#737B8D' }}>
            {subtitle}
          </p>
        )}
      </div>

      <div className="w-9 flex justify-end">
        {right || null}
      </div>
    </div>
  );
}

function EmptyState({ onCreate }) {
  return (
    <div className="px-5 pb-6">
      <div
        className="rounded-[28px] px-5 py-8 text-center"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.030), rgba(255,255,255,0.014))',
          border: '1px solid rgba(255,255,255,0.055)',
        }}
      >
        <div
          className="w-16 h-16 rounded-[24px] flex items-center justify-center mx-auto mb-4"
          style={{
            background: 'rgba(255,255,255,0.028)',
            border: '1px solid rgba(255,255,255,0.060)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.035)',
          }}
        >
          <FolderOpen size={30} strokeWidth={1.75} style={{ color: '#343B4C' }} />
        </div>

        <p className="text-[16px] font-black tracking-[-0.02em]" style={{ color: '#DDE1EA' }}>
          Nenhum projeto ainda
        </p>

        <p
          className="text-[12.5px] mt-1.5 leading-relaxed max-w-[260px] mx-auto"
          style={{ color: '#596173' }}
        >
          Crie uma pasta para separar conversas por pessoa, fase ou objetivo.
        </p>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onCreate}
          className="mt-5 h-11 rounded-full px-5 inline-flex items-center gap-2 text-[13px] font-bold"
          style={{
            background: 'rgba(122,62,255,0.095)',
            border: '1px solid rgba(167,139,250,0.16)',
            color: '#C4B5FD',
          }}
        >
          <Plus size={15} strokeWidth={2.1} />
          Criar projeto
        </motion.button>
      </div>
    </div>
  );
}

function ProjectRow({ project, conversations = [], onOpen, onEdit, onDelete }) {
  const ids = cleanProjectConversationIds(project, conversations);
  const color = project?.icon_color || '#A78BFA';
  const date = getProjectDate(project);

  return (
    <div
      className="relative overflow-hidden rounded-[22px]"
      style={{
        background:
          'linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.018))',
        border: '1px solid rgba(255,255,255,0.058)',
      }}
    >
      <button
        type="button"
        onClick={() => onOpen(project)}
        className="w-full min-h-[72px] flex items-center gap-3 px-3.5 py-3 pr-[86px] text-left"
        style={{ color: '#F5F7FB', background: 'transparent', border: 'none' }}
      >
        <span
          className="w-11 h-11 rounded-[17px] flex items-center justify-center flex-shrink-0 text-[22px]"
          style={{
            background: `${color}18`,
            border: `1px solid ${color}33`,
          }}
        >
          {project?.icon_emoji || '📁'}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-bold leading-tight">
            {project?.name || 'Projeto sem nome'}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-[11.5px]" style={{ color: '#737B8D' }}>
            <span>
              {ids.length} conversa{ids.length !== 1 ? 's' : ''}
            </span>
            {date && (
              <>
                <span style={{ color: '#343B4C' }}>•</span>
                <span>{date}</span>
              </>
            )}
          </span>
        </span>
      </button>

      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
        <button
          type="button"
          onClick={(event) => {
            stopEvent(event);
            onEdit(project);
          }}
          className="w-8 h-8 rounded-full flex items-center justify-center"
          style={{
            background: 'rgba(255,255,255,0.038)',
            border: '1px solid rgba(255,255,255,0.050)',
          }}
          aria-label="Editar projeto"
        >
          <Edit2 size={13.5} strokeWidth={2} style={{ color: '#8E95A8' }} />
        </button>

        <button
          type="button"
          onClick={(event) => {
            stopEvent(event);
            onDelete(project?.id);
          }}
          className="w-8 h-8 rounded-full flex items-center justify-center"
          style={{
            background: 'rgba(248,113,113,0.040)',
            border: '1px solid rgba(248,113,113,0.075)',
          }}
          aria-label="Excluir projeto"
        >
          <Trash2 size={13.5} strokeWidth={2} style={{ color: '#F87171' }} />
        </button>
      </div>
    </div>
  );
}

function ProjectsList({
  projects,
  conversations = [],
  isLoading,
  onClose,
  onCreate,
  onOpenProject,
  onEditProject,
  onDeleteProject,
}) {
  const visibleProjects = Array.isArray(projects) ? projects.slice(0, MAX_PROJECTS) : [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ModalHeader
        title="Projetos"
        subtitle="Organize suas conversas"
        onBack={onClose}
        compact
        right={
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={onCreate}
            className="h-10 rounded-[16px] px-3 flex items-center gap-1.5 text-[13px] font-bold"
            style={{
              background: 'rgba(122,62,255,0.105)',
              border: '1px solid rgba(167,139,250,0.16)',
              color: '#C4B5FD',
            }}
          >
            <Plus size={14} strokeWidth={2.2} />
            Novo
          </motion.button>
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-4 pb-5">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 size={22} className="animate-spin" style={{ color: '#596173' }} />
          </div>
        ) : visibleProjects.length === 0 ? (
          <EmptyState onCreate={onCreate} />
        ) : (
          <div className="flex flex-col gap-2.5 pb-3">
            {visibleProjects.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                conversations={conversations}
                onOpen={onOpenProject}
                onEdit={onEditProject}
                onDelete={onDeleteProject}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FieldLabel({ children }) {
  return (
    <label
      className="text-[10px] font-bold uppercase tracking-[0.20em] mb-2.5 block"
      style={{ color: '#596173' }}
    >
      {children}
    </label>
  );
}

function ProjectForm({
  conversations,
  project,
  initialConversationId = '',
  userId = '',
  onBack,
  onSaved,
}) {
  const queryClient = useQueryClient();

  const [name, setName] = useState(project?.name || '');
  const [search, setSearch] = useState('');
  const validConversationIdSet = useMemo(
    () => getValidConversationIdSet(conversations),
    [conversations]
  );

  const buildSelectedIds = useCallback(
    (sourceProject = project) => {
      const base = cleanConversationIds(sourceProject?.conversation_ids, validConversationIdSet);
      const initial = String(initialConversationId || '');

      if (initial && (validConversationIdSet.has(initial) || !base.length) && !base.includes(initial)) {
        return [initial, ...base];
      }

      return base;
    },
    [project, initialConversationId, validConversationIdSet]
  );

  const [selected, setSelected] = useState(() => buildSelectedIds(project));
  const [icon, setIcon] = useState(project?.icon_emoji || '📁');
  const [iconColor, setIconColor] = useState(project?.icon_color || '#C9B56B');
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

  useEffect(() => {
    setName(project?.name || '');
    setSelected(buildSelectedIds(project));
    setIcon(project?.icon_emoji || '📁');
    setIconColor(project?.icon_color || '#C9B56B');
  }, [project?.id, initialConversationId, buildSelectedIds]);

  const visibleConversations = useMemo(() => {
    const clean = search.trim().toLowerCase();
    const source = Array.isArray(conversations) ? conversations : [];

    return source
      .filter((conversation) => {
        if (!clean) return true;
        return getConversationTitle(conversation).toLowerCase().includes(clean);
      })
      .slice(0, MAX_CONVERSATIONS);
  }, [conversations, search]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        conversation_ids: cleanConversationIds(selected, validConversationIdSet),
        icon_emoji: icon,
        icon_color: iconColor,
        user_id: userId,
        userId,
      };

      if (project?.id) {
        return emyApi.entities.Project.update(project.id, payload);
      }

      return emyApi.entities.Project.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', userId] });
      onSaved?.();
    },
  });

  const toggleConversation = (id) => {
    const safeId = String(id);

    setSelected((prev) => {
      if (prev.includes(safeId)) return prev.filter((item) => item !== safeId);
      return [...prev, safeId];
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ModalHeader
        title={project?.id ? 'Editar projeto' : 'Novo projeto'}
        subtitle={project?.id ? 'Ajuste nome, ícone e conversas' : 'Crie uma pasta de conversas'}
        onBack={onBack}
        compact
      />

      <div className="flex-1 min-h-0 overflow-y-auto hide-scrollbar px-5 pb-3">
        <div className="mb-4">
          <FieldLabel>Ícone</FieldLabel>

          <button
            type="button"
            onClick={() => setIconPickerOpen(true)}
            className="w-full rounded-[22px] px-4 py-3.5 flex items-center gap-3"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.018))',
              border: `1px solid ${iconColor}50`,
            }}
          >
            <span
              className="w-12 h-12 rounded-[18px] flex items-center justify-center text-[28px] flex-shrink-0"
              style={{
                background: `${iconColor}18`,
                border: `1px solid ${iconColor}2E`,
              }}
            >
              {icon}
            </span>

            <span className="flex-1 text-left min-w-0">
              <span className="block text-[12px]" style={{ color: '#8E95A8' }}>
                Toque para mudar
              </span>
              <span className="block text-[13px] font-bold text-white">
                Ícone selecionado
              </span>
            </span>

            <ChevronRight size={16} strokeWidth={2} style={{ color: '#596173' }} />
          </button>
        </div>

        <div className="mb-4">
          <FieldLabel>Nome</FieldLabel>

          <input
            type="text"
            placeholder="Ex: Namoro, Paquera, Trabalho..."
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            className="w-full rounded-[20px] px-4 py-3.5 text-[15px] outline-none"
            style={{
              background: 'rgba(255,255,255,0.040)',
              border: '1px solid rgba(255,255,255,0.070)',
              color: '#F5F7FB',
            }}
          />
        </div>

        <div className="mb-3">
          <FieldLabel>Conversas</FieldLabel>

          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-[20px] mb-2.5"
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(255,255,255,0.060)',
            }}
          >
            <Search size={15} strokeWidth={2} style={{ color: '#596173' }} />
            <input
              type="text"
              placeholder="Buscar conversas..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="flex-1 bg-transparent text-[14px] outline-none"
              style={{ color: '#F5F7FB' }}
            />
          </div>

          <div
            className="rounded-[24px] p-2"
            style={{
              background: 'rgba(255,255,255,0.018)',
              border: '1px solid rgba(255,255,255,0.040)',
            }}
          >
            <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto hide-scrollbar">
              {visibleConversations.map((conv) => {
                const id = String(conv.id);
                const isSelected = selected.includes(id);

                return (
                  <button
                    type="button"
                    key={id}
                    onClick={() => toggleConversation(id)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-[17px] text-left w-full"
                    style={{
                      background: isSelected
                        ? 'rgba(122,62,255,0.090)'
                        : 'rgba(255,255,255,0.020)',
                      border: `1px solid ${
                        isSelected ? 'rgba(167,139,250,0.18)' : 'rgba(255,255,255,0.038)'
                      }`,
                    }}
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{
                        background: isSelected ? 'rgba(122,62,255,0.22)' : 'rgba(255,255,255,0.035)',
                        border: `1px solid ${
                          isSelected ? 'rgba(167,139,250,0.22)' : 'rgba(255,255,255,0.060)'
                        }`,
                      }}
                    >
                      {isSelected && <Check size={12} strokeWidth={2.2} style={{ color: '#F5F7FB' }} />}
                    </span>

                    <span
                      className="text-[13.5px] truncate flex-1"
                      style={{ color: isSelected ? '#C4B5FD' : '#8E95A8' }}
                    >
                      {getConversationTitle(conv)}
                    </span>
                  </button>
                );
              })}

              {visibleConversations.length === 0 && (
                <div className="rounded-[18px] px-4 py-6 text-center">
                  <p className="text-[12.5px]" style={{ color: '#596173' }}>
                    Nenhuma conversa encontrada.
                  </p>
                </div>
              )}
            </div>
          </div>

          {Array.isArray(conversations) && conversations.length > MAX_CONVERSATIONS && !search.trim() && (
            <p className="mt-2 text-[10.5px]" style={{ color: '#596173' }}>
              Mostrando as {MAX_CONVERSATIONS} conversas mais recentes.
            </p>
          )}
        </div>
      </div>

      <div
        className="flex-shrink-0 px-5 pt-3 pb-5"
        style={{
          background:
            'linear-gradient(180deg, rgba(12,14,20,0), rgba(12,14,20,0.92) 28%, rgba(12,14,20,0.98) 100%)',
        }}
      >
        <button
          type="button"
          onClick={() => saveMutation.mutate()}
          disabled={!name.trim() || saveMutation.isPending}
          className="w-full flex items-center justify-center gap-2 rounded-[20px] py-4 text-[14px] font-bold"
          style={{
            background: name.trim()
              ? 'linear-gradient(135deg, rgba(122,62,255,0.72), rgba(91,33,182,0.86))'
              : 'rgba(255,255,255,0.045)',
            color: name.trim() ? '#FFFFFF' : '#4A5265',
            border: name.trim()
              ? '1px solid rgba(167,139,250,0.14)'
              : '1px solid rgba(255,255,255,0.055)',
          }}
        >
          {saveMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          {project?.id ? 'Salvar alterações' : 'Criar projeto'}
        </button>
      </div>

      <AnimatePresence>
        {iconPickerOpen && (
          <ProjectIconPicker
            selected={{ emoji: icon, color: iconColor }}
            onSelect={(selectedIcon) => {
              setIcon(selectedIcon.emoji);
              setIconColor(selectedIcon.color);
            }}
            onClose={() => setIconPickerOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function ProjectDetails({ project, conversations, onBack, onEdit, onRemoveConversation }) {
  const projectIds = useMemo(
    () => toIdList(project?.conversation_ids),
    [project?.id, JSON.stringify(project?.conversation_ids || [])]
  );

  const projectConversations = useMemo(() => {
    return (Array.isArray(conversations) ? conversations : [])
      .filter((conversation) => projectIds.includes(String(conversation.id)))
      .slice(0, MAX_CONVERSATIONS);
  }, [conversations, projectIds.join('|')]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ModalHeader
        title={project?.name || 'Projeto'}
        subtitle={`${projectConversations.length} conversa${projectConversations.length !== 1 ? 's' : ''}`}
        onBack={onBack}
        compact
        right={
          <button
            type="button"
            onClick={() => onEdit(project)}
            className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0"
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(255,255,255,0.055)',
            }}
          >
            <Edit2 size={15} strokeWidth={2} style={{ color: '#8E95A8' }} />
          </button>
        }
      />

      <div className="px-5 pb-4">
        <div
          className="rounded-[26px] px-4 py-4 flex items-center gap-3"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.016))',
            border: `1px solid ${(project?.icon_color || '#C9B56B')}44`,
          }}
        >
          <span
            className="w-14 h-14 rounded-[20px] flex items-center justify-center text-[30px] flex-shrink-0"
            style={{
              background: `${project?.icon_color || '#C9B56B'}18`,
              border: `1px solid ${project?.icon_color || '#C9B56B'}33`,
            }}
          >
            {project?.icon_emoji || '📁'}
          </span>

          <div className="min-w-0">
            <p className="text-[15px] font-bold truncate text-white">
              {project?.name || 'Projeto'}
            </p>
            <p className="text-[11.5px] mt-1" style={{ color: '#737B8D' }}>
              {projectConversations.length === 0
                ? 'Nenhuma conversa adicionada'
                : 'Conversas salvas neste projeto'}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-4 pb-5">
        {projectConversations.length === 0 ? (
          <div
            className="rounded-[26px] px-5 py-8 text-center"
            style={{
              background: 'rgba(255,255,255,0.020)',
              border: '1px solid rgba(255,255,255,0.045)',
            }}
          >
            <FolderOpen size={34} strokeWidth={1.7} style={{ color: '#2A2F3C' }} className="mx-auto" />
            <p className="text-[14px] mt-3 font-semibold" style={{ color: '#596173' }}>
              Nenhuma conversa neste projeto
            </p>
            <p className="text-[12px] mt-1" style={{ color: '#343B4C' }}>
              Toque no lápis para adicionar conversas.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {projectConversations.map((conv) => (
              <div
                key={conv.id}
                className="rounded-[20px] px-3.5 py-3 flex items-center gap-3"
                style={{
                  background: 'rgba(255,255,255,0.026)',
                  border: '1px solid rgba(255,255,255,0.050)',
                }}
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'rgba(255,255,255,0.035)',
                    color: '#8E95A8',
                  }}
                >
                  <FolderOpen size={15} strokeWidth={1.8} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold" style={{ color: '#DDE1EA' }}>
                    {getConversationTitle(conv)}
                  </span>
                  <span className="block text-[10.5px] mt-0.5" style={{ color: '#596173' }}>
                    {formatShortDate(conv?.updated_date || conv?.created_date)}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => onRemoveConversation(conv.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center"
                  style={{
                    background: 'rgba(248,113,113,0.045)',
                    border: '1px solid rgba(248,113,113,0.08)',
                  }}
                  aria-label="Remover conversa"
                >
                  <Trash2 size={13.5} strokeWidth={2} style={{ color: '#F87171' }} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProjectsOverlay({
  isOpen,
  onClose,
  initialConversationId = '',
}) {
  const queryClient = useQueryClient();
  const cleanupSignatureRef = useRef('');

  const [mode, setMode] = useState('list');
  const [editingProject, setEditingProject] = useState(null);
  const [activeProject, setActiveProject] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setMode('list');
      setEditingProject(null);
      setActiveProject(null);
      return;
    }

    if (initialConversationId) {
      setMode('form');
      setEditingProject(null);
    }
  }, [isOpen, initialConversationId]);

  const { data: user = null } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => emyApi.auth.me(),
    enabled: Boolean(isOpen),
    staleTime: 60_000,
  });

  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ['projects', user?.id],
    queryFn: () => emyApi.entities.Project.list({ sort: '-created_date', limit: MAX_PROJECTS, userId: user.id }),
    enabled: Boolean(isOpen) && Boolean(user?.id),
    staleTime: 30_000,
  });

  const { data: conversations = [], isLoading: conversationsLoading } = useQuery({
    queryKey: ['conversations', 'projects-overlay', user?.id],
    enabled: Boolean(isOpen) && Boolean(user?.id),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await emyApi.entities.Conversation.list({
        sort: '-updated_date',
        limit: 100,
        userId: user.id,
      });
      const all = Array.isArray(res) ? res : [];

      return all
        .filter((conversation) => {
          return (
            conversation?.id &&
            conversationBelongsToUser(conversation, user) &&
            !isArchivedConversation(conversation)
          );
        })
        .sort((a, b) => {
          const aTime = new Date(a.updated_at || a.updated_date || a.created_at || a.created_date || 0).getTime();
          const bTime = new Date(b.updated_at || b.updated_date || b.created_at || b.created_date || 0).getTime();

          return bTime - aTime;
        });
    },
  });


  const validConversationIdSet = useMemo(
    () => getValidConversationIdSet(conversations),
    [conversations]
  );

  const cleanProjects = useMemo(() => {
    return (Array.isArray(projects) ? projects : []).map((project) =>
      cleanProject(project, conversations)
    );
  }, [projects, conversations]);

  useEffect(() => {
    if (!isOpen || projectsLoading || conversationsLoading) return;
    if (!Array.isArray(projects) || projects.length === 0) return;

    const dirtyProjects = projects
      .map((project) => {
        const originalIds = toIdList(project?.conversation_ids);
        const cleanedIds = cleanConversationIds(originalIds, validConversationIdSet);

        return {
          project,
          originalIds,
          cleanedIds,
          changed: originalIds.join('|') !== cleanedIds.join('|'),
        };
      })
      .filter((item) => item.changed && item.project?.id);

    if (dirtyProjects.length === 0) return;

    const signature = dirtyProjects
      .map((item) => `${item.project.id}:${item.cleanedIds.join(',')}`)
      .join(';');

    if (cleanupSignatureRef.current === signature) return;
    cleanupSignatureRef.current = signature;

    Promise.allSettled(
      dirtyProjects.map((item) =>
        emyApi.entities.Project.update(item.project.id, {
          conversation_ids: item.cleanedIds,
        })
      )
    ).then(() => {
      queryClient.invalidateQueries({ queryKey: ['projects', user?.id] });
    });
  }, [
    isOpen,
    projects,
    projectsLoading,
    conversationsLoading,
    validConversationIdSet,
    queryClient,
  ]);

  const deleteProjectMutation = useMutation({
    mutationFn: (id) => emyApi.entities.Project.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', user?.id] });
      setActiveProject(null);
      setEditingProject(null);
      setMode('list');
    },
  });

  const updateProjectMutation = useMutation({
    mutationFn: ({ project, conversationId }) => {
      const ids = toIdList(project?.conversation_ids).filter(
        (id) => id !== String(conversationId)
      );

      return emyApi.entities.Project.update(project.id, {
        conversation_ids: ids,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['conversations', 'projects-overlay', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['conversations', user?.id] });
    },
  });

  const handleClose = (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();

    if (mode !== 'list') {
      setMode('list');
      setEditingProject(null);
      setActiveProject(null);
      return;
    }

    onClose?.();
  };

  const handleDeleteProject = (id) => {
    if (!id || deleteProjectMutation.isPending) return;

    const shouldDelete =
      typeof window === 'undefined'
        ? true
        : window.confirm('Tem certeza que quer excluir este projeto?');

    if (!shouldDelete) return;

    deleteProjectMutation.mutate(id);
  };

  const handleRemoveConversation = (conversationId) => {
    if (!activeProject?.id || updateProjectMutation.isPending) return;

    updateProjectMutation.mutate({
      project: activeProject,
      conversationId,
    });

    setActiveProject((current) => {
      if (!current) return current;

      return {
        ...current,
        conversation_ids: toIdList(current.conversation_ids).filter(
          (id) => id !== String(conversationId)
        ),
      };
    });
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const cleanedActiveProject = activeProject
    ? cleanProject(activeProject, conversations)
    : null;

  const isCompactMode = mode === 'list' && !projectsLoading && (!Array.isArray(cleanProjects) || cleanProjects.length === 0);

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="projects-overlay-backdrop"
        className="fixed inset-0 z-[90] flex items-center justify-center overflow-hidden p-2 sm:p-4 md:p-6"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,6,10,0.48), rgba(3,5,9,0.62)), radial-gradient(circle at 50% 38%, rgba(167,139,250,0.052), transparent 28%)',
          backdropFilter: 'blur(14px) saturate(1.04)',
          WebkitBackdropFilter: 'blur(14px) saturate(1.04)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
      >
        <motion.div
          key="projects-overlay-card"
          className="relative pointer-events-auto w-full max-w-[470px] rounded-[34px] overflow-hidden flex flex-col"
          style={{
            height: isCompactMode
              ? 'min(520px, calc(100dvh - 18px))'
              : 'min(720px, calc(100dvh - 18px))',
            background:
              'linear-gradient(180deg, rgba(24,27,36,0.82), rgba(11,13,18,0.80))',
            border: '1px solid rgba(255,255,255,0.085)',
            boxShadow:
              '0 30px 90px rgba(0,0,0,0.62), 0 0 34px rgba(122,62,255,0.055), inset 0 1px 0 rgba(255,255,255,0.040)',
            backdropFilter: 'blur(24px) saturate(1.05)',
            WebkitBackdropFilter: 'blur(24px) saturate(1.05)',
          }}
          initial={{ opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.99 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={stopEvent}
          onPointerDown={stopEvent}
        >
          <div
            className="absolute inset-x-0 top-0 h-24 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 50% -20%, rgba(167,139,250,0.080), transparent 70%)',
            }}
          />

          <div className="relative z-10 h-full min-h-0">
            {mode === 'form' ? (
              <ProjectForm
                conversations={conversations}
                project={editingProject}
                initialConversationId={initialConversationId}
                userId={user?.id}
                onBack={() => {
                  setMode('list');
                  setEditingProject(null);
                }}
                onSaved={() => {
                  setMode('list');
                  setEditingProject(null);
                }}
              />
            ) : mode === 'details' && cleanedActiveProject ? (
              <ProjectDetails
                project={cleanedActiveProject}
                conversations={conversations}
                onBack={() => {
                  setMode('list');
                  setActiveProject(null);
                }}
                onEdit={(project) => {
                  setEditingProject(project);
                  setActiveProject(null);
                  setMode('form');
                }}
                onRemoveConversation={handleRemoveConversation}
              />
            ) : (
              <ProjectsList
                projects={cleanProjects}
                conversations={conversations}
                isLoading={projectsLoading}
                onClose={handleClose}
                onCreate={() => {
                  setEditingProject(null);
                  setMode('form');
                }}
                onOpenProject={(project) => {
                  setActiveProject(cleanProject(project, conversations));
                  setMode('details');
                }}
                onEditProject={(project) => {
                  setEditingProject(cleanProject(project, conversations));
                  setMode('form');
                }}
                onDeleteProject={handleDeleteProject}
              />
            )}
          </div>

          {(deleteProjectMutation.isPending || updateProjectMutation.isPending) && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center"
              style={{
                background: 'rgba(7,9,13,0.38)',
                backdropFilter: 'blur(8px)',
              }}
            >
              <Loader2 size={22} className="animate-spin" style={{ color: '#C4B5FD' }} />
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}
