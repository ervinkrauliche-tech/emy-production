import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Trash2, MoreVertical } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import ConversationMenu from './ConversationMenu';

export default function ProjectConvItem({ conv, project, onRemove }) {
  const [drag, setDrag] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const pressTimer = useRef(null);
  const startX = useRef(0);

  const handlePointerDown = (e) => {
    startX.current = e.clientX;
  };

  const handlePointerUp = () => {
    clearTimeout(pressTimer.current);
  };

  const handleDrag = (e, info) => {
    const dragDelta = info.offset.x;
    setDrag(dragDelta);

    // Snap to delete when dragged left enough
    if (dragDelta < -80) {
      setDrag(-100);
      setTimeout(() => {
        onRemove?.(conv.id);
        setDrag(0);
      }, 200);
    }
  };

  return (
    <motion.div
      drag="x"
      dragElastic={0.2}
      dragConstraints={{ left: 0, right: 0 }}
      onDrag={handleDrag}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative overflow-hidden rounded-xl"
      style={{
        x: Math.min(drag, 0),
        transition: drag === 0 ? 'x 0.3s ease-out' : 'none',
      }}
    >
      {/* Delete action background */}
      <motion.div
        className="absolute inset-0 flex items-center justify-end px-4 rounded-xl"
        style={{
          background: '#DC2626',
          opacity: Math.min(Math.abs(drag) / 100, 1),
        }}
      >
        <Trash2 className="w-4 h-4 text-white" />
      </motion.div>

      {/* Main content */}
      <Link
        to={createPageUrl('Home') + `?chat=${conv.id}`}
        className="block no-underline"
      >
        <motion.div
          className="relative flex items-center gap-3 px-4 py-3.5 rounded-xl"
          style={{
            backgroundColor: 'rgba(255,255,255,0.03)',
            borderLeft: `3px solid ${project?.icon_color || '#A78BFA'}`,
          }}
        >
          {/* Project icon */}
          {project?.icon_emoji && (
            <span className="text-[14px] flex-shrink-0">{project.icon_emoji}</span>
          )}

          {/* Conversation info */}
          <div className="flex flex-col flex-1 min-w-0">
            <span className="text-[14px] truncate flex-1 text-white font-medium">
              {conv.title || 'Conversa sem título'}
            </span>
            <span className="text-[11px]" style={{ color: '#2E3340' }}>
              {conv.last_message_preview || 'Sem mensagens'}
            </span>
          </div>

          {/* Menu button */}
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setMenuOpen(true);
            }}
            className="w-6 h-6 flex items-center justify-center flex-shrink-0 opacity-30 hover:opacity-60"
          >
            <MoreVertical className="w-4 h-4" style={{ color: '#5A6070' }} />
          </motion.button>
        </motion.div>
      </Link>

      <ConversationMenu
        conv={conv}
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        inProject={true}
      />
    </motion.div>
  );
}