import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Edit2, FolderPlus, Trash2 } from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';
import { useQueryClient } from '@tanstack/react-query';

export default function ConversationMenu({ conv, isOpen, onClose, inProject, onRenamed }) {
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(conv?.title || '');
  const queryClient = useQueryClient();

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
            className="fixed inset-0 z-[50]"
            style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            className="fixed bottom-0 left-0 right-0 z-[51] rounded-t-[24px] px-5 pb-8 pt-5"
            style={{
              background: '#0A0C11',
              border: '1.5px solid rgba(122,62,255,0.2)',
              boxShadow: '0 -8px 48px rgba(0,0,0,0.7)',
            }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            {/* Handle */}
            <div className="w-10 h-1 rounded-full mx-auto mb-5" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} />

            <AnimatePresence mode="wait">
              {renaming ? (
                // Rename view
                <motion.div
                  key="rename"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-3"
                >
                  <p className="text-[14px] font-medium text-white mb-2">Renomear conversa</p>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    autoFocus
                    className="w-full rounded-2xl px-4 py-3 text-[15px] text-white placeholder:text-[#2A2F3C] outline-none"
                    style={{ backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
                    placeholder="Novo nome..."
                  />
                  <div className="flex gap-2">
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setRenaming(false)}
                      className="flex-1 py-3 rounded-xl text-[14px] font-semibold"
                      style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#A0A6B0' }}
                    >
                      Cancelar
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleRename}
                      disabled={!newName.trim()}
                      className="flex-1 py-3 rounded-xl text-[14px] font-semibold text-white"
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
                  className="flex flex-col gap-2"
                >
                  {/* Editar nome */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setRenaming(true)}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl text-left w-full"
                    style={{ backgroundColor: 'rgba(255,255,255,0.03)' }}
                  >
                    <Edit2 className="w-4 h-4 flex-shrink-0" style={{ color: '#5A6070' }} />
                    <span className="text-[14px] font-medium text-white">Editar nome</span>
                  </motion.button>

                  {/* Mover para projeto */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={onClose}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl text-left w-full"
                    style={{ backgroundColor: 'rgba(255,255,255,0.03)' }}
                  >
                    <FolderPlus className="w-4 h-4 flex-shrink-0" style={{ color: '#5A6070' }} />
                    <span className="text-[14px] font-medium text-white">Mover para projeto</span>
                  </motion.button>

                  {/* Excluir conversa */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleDelete}
                    className="flex items-center gap-3 px-4 py-3.5 rounded-xl text-left w-full"
                    style={{ backgroundColor: 'rgba(239,68,68,0.08)' }}
                  >
                    <Trash2 className="w-4 h-4 flex-shrink-0" style={{ color: '#F87171' }} />
                    <span className="text-[14px] font-medium" style={{ color: '#F87171' }}>
                      Excluir conversa
                    </span>
                  </motion.button>

                  {/* Close button */}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={onClose}
                    className="flex items-center justify-center gap-2 py-3.5 rounded-xl text-[14px] font-medium mt-2"
                    style={{ color: '#5A6070' }}
                  >
                    Fechar
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}