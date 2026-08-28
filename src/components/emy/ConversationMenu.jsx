import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Edit2, FolderPlus, Trash2 } from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';
import { useQueryClient } from '@tanstack/react-query';

export default function ConversationMenu({ conv, isOpen, onClose, inProject, onRenamed, variant = 'sheet' }) {
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(conv?.title || '');
  const queryClient = useQueryClient();
  const isPopover = variant === 'popover';

  const handleRename = async () => {
    if (!newName.trim()) return;
    try {
      await emyApi.entities.Conversation.update(conv.id, { title: newName.trim() });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      onRenamed?.();
      setRenaming(false);
      onClose?.();
    } catch (error) {
      console.error('Erro ao renomear:', error);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Tem certeza que deseja deletar esta conversa?')) return;
    try {
      await emyApi.entities.Conversation.delete(conv.id);
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      onClose?.();
    } catch (error) {
      console.error('Erro ao deletar:', error);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className={isPopover ? 'fixed inset-0 z-[90]' : 'fixed inset-0 z-[50]'}
            style={{ backgroundColor: isPopover ? 'transparent' : 'rgba(0,0,0,0.5)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            className={
              isPopover
                ? 'absolute right-2 top-[calc(100%-6px)] z-[91] w-[238px] overflow-hidden rounded-[20px] p-1.5'
                : 'fixed bottom-0 left-0 right-0 z-[51] rounded-t-[24px] px-5 pb-8 pt-5'
            }
            style={{
              background: isPopover
                ? 'linear-gradient(180deg, rgba(20,23,31,0.985), rgba(9,11,16,0.985))'
                : '#0A0C11',
              border: isPopover
                ? '1px solid rgba(255,255,255,0.075)'
                : '1.5px solid rgba(122,62,255,0.2)',
              boxShadow: isPopover
                ? '0 18px 44px rgba(0,0,0,0.50), 0 0 22px rgba(122,62,255,0.055)'
                : '0 -8px 48px rgba(0,0,0,0.7)',
              backdropFilter: isPopover ? 'blur(18px)' : undefined,
              WebkitBackdropFilter: isPopover ? 'blur(18px)' : undefined,
            }}
            initial={isPopover ? { opacity: 0, y: -6, scale: 0.96 } : { y: '100%' }}
            animate={isPopover ? { opacity: 1, y: 0, scale: 1 } : { y: 0 }}
            exit={isPopover ? { opacity: 0, y: -5, scale: 0.96 } : { y: '100%' }}
            transition={isPopover ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] } : { type: 'spring', damping: 30, stiffness: 300 }}
          >
            {!isPopover && (
              <div className="w-10 h-1 rounded-full mx-auto mb-5" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} />
            )}

            <AnimatePresence mode="wait">
              {renaming ? (
                // Rename view
                <motion.div
                  key="rename"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.2 }}
                  className={isPopover ? 'flex flex-col gap-2 p-1' : 'flex flex-col gap-3'}
                >
                  <p className={isPopover ? 'px-1 text-[12.5px] font-bold text-white' : 'text-[14px] font-medium text-white mb-2'}>Renomear conversa</p>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    autoFocus
                    className={isPopover ? 'w-full rounded-[14px] px-3 py-2.5 text-[12.5px] text-white placeholder:text-[#596173] outline-none' : 'w-full rounded-2xl px-4 py-3 text-[15px] text-white placeholder:text-[#2A2F3C] outline-none'}
                    style={{ backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
                    placeholder="Novo nome..."
                  />
                  <div className="flex gap-2">
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setRenaming(false)}
                      className={isPopover ? 'flex-1 rounded-[13px] py-2.5 text-[12px] font-semibold' : 'flex-1 py-3 rounded-xl text-[14px] font-semibold'}
                      style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#A0A6B0' }}
                    >
                      Cancelar
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleRename}
                      disabled={!newName.trim()}
                      className={isPopover ? 'flex-1 rounded-[13px] py-2.5 text-[12px] font-semibold text-white' : 'flex-1 py-3 rounded-xl text-[14px] font-semibold text-white'}
                      style={{
                        background: newName.trim()
                          ? 'linear-gradient(135deg, rgba(122,62,255,0.85), rgba(90,40,200,0.9))'
                          : 'rgba(255,255,255,0.06)',
                      }}
                    >
                      Salvar
                    </motion.button>
                  </div>
                </motion.div>
              ) : (
                // Menu options
                <motion.div
                  key="menu"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className={isPopover ? 'flex flex-col gap-1' : 'flex flex-col gap-2'}
                >
                  {/* Editar nome */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setRenaming(true)}
                    className={isPopover ? 'flex w-full items-center gap-2.5 rounded-[15px] px-3 py-2.5 text-left' : 'flex items-center gap-3 px-4 py-3.5 rounded-xl text-left w-full'}
                    style={{ backgroundColor: 'rgba(255,255,255,0.035)' }}
                  >
                    <Edit2 className="h-4 w-4 flex-shrink-0" style={{ color: '#C4B5FD' }} />
                    <span className={isPopover ? 'text-[12px] font-bold text-white' : 'text-[14px] font-medium text-white'}>Editar nome</span>
                  </motion.button>

                  {/* Mover para projeto */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={onClose}
                    className={isPopover ? 'flex w-full items-center gap-2.5 rounded-[15px] px-3 py-2.5 text-left' : 'flex items-center gap-3 px-4 py-3.5 rounded-xl text-left w-full'}
                    style={{ backgroundColor: 'rgba(255,255,255,0.035)' }}
                  >
                    <FolderPlus className="h-4 w-4 flex-shrink-0" style={{ color: '#A0A6B0' }} />
                    <span className={isPopover ? 'text-[12px] font-bold text-white' : 'text-[14px] font-medium text-white'}>Mover para projeto</span>
                  </motion.button>

                  {/* Excluir conversa */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleDelete}
                    className={isPopover ? 'flex w-full items-center gap-2.5 rounded-[15px] px-3 py-2.5 text-left' : 'flex items-center gap-3 px-4 py-3.5 rounded-xl text-left w-full'}
                    style={{ backgroundColor: 'rgba(239,68,68,0.08)' }}
                  >
                    <Trash2 className="h-4 w-4 flex-shrink-0" style={{ color: '#F87171' }} />
                    <span className={isPopover ? 'text-[12px] font-bold' : 'text-[14px] font-medium'} style={{ color: '#F87171' }}>
                      Excluir conversa
                    </span>
                  </motion.button>

                  {/* Close button */}
                  {!isPopover && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={onClose}
                      className="flex items-center justify-center gap-2 py-3.5 rounded-xl text-[14px] font-medium mt-2"
                      style={{ color: '#5A6070' }}
                    >
                      Fechar
                    </motion.button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
