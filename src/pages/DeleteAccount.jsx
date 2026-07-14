import React from 'react';
import { motion } from 'framer-motion';
import { Mail, Trash2, Clock, Shield } from 'lucide-react';

const SECTIONS = [
  {
    icon: Mail,
    title: 'Como solicitar a exclusão',
    color: '#D4AF37',
    borderColor: 'rgba(212,175,55,0.25)',
    bgColor: 'rgba(212,175,55,0.06)',
    content: (
      <>
        <p style={{ color: '#A0A6B0' }} className="text-[14px] leading-relaxed mb-3">
          Envie um e-mail para:
        </p>
        <a
          href="mailto:ervinkrauliche@gmail.com?subject=Excluir%20minha%20conta%20Emy"
          className="inline-block text-[14px] font-semibold px-4 py-2.5 rounded-2xl mb-3"
          style={{
            background: 'rgba(212,175,55,0.12)',
            border: '1px solid rgba(212,175,55,0.35)',
            color: '#D4AF37',
            textDecoration: 'none',
          }}
        >
          ervinkrauliche@gmail.com
        </a>
        <p style={{ color: '#A0A6B0' }} className="text-[14px] leading-relaxed">
          Use o assunto: <span style={{ color: '#F5F5F5' }} className="font-semibold">"Excluir minha conta Emy"</span> e informe o endereço de e-mail usado para criar sua conta no app.
        </p>
      </>
    ),
  },
  {
    icon: Trash2,
    title: 'Dados que podem ser excluídos',
    color: '#F87171',
    borderColor: 'rgba(248,113,113,0.22)',
    bgColor: 'rgba(248,113,113,0.05)',
    content: (
      <ul className="space-y-2">
        {[
          'Conta e e-mail cadastrado',
          'Histórico de conversas',
          'Informações associadas ao uso do app',
        ].map((item) => (
          <li key={item} className="flex items-center gap-2.5 text-[14px]" style={{ color: '#A0A6B0' }}>
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: '#F87171' }} />
            {item}
          </li>
        ))}
      </ul>
    ),
  },
  {
    icon: Clock,
    title: 'Prazo de processamento',
    color: '#A78BFA',
    borderColor: 'rgba(167,139,250,0.22)',
    bgColor: 'rgba(167,139,250,0.05)',
    content: (
      <p style={{ color: '#A0A6B0' }} className="text-[14px] leading-relaxed">
        A exclusão será processada em <span style={{ color: '#F5F5F5' }} className="font-semibold">até 7 dias</span> após a confirmação da sua solicitação.
      </p>
    ),
  },
  {
    icon: Shield,
    title: 'Dados mantidos temporariamente',
    color: '#6EE7B7',
    borderColor: 'rgba(110,231,183,0.20)',
    bgColor: 'rgba(110,231,183,0.04)',
    content: (
      <p style={{ color: '#A0A6B0' }} className="text-[14px] leading-relaxed">
        Alguns dados podem ser mantidos por período limitado quando necessário para <span style={{ color: '#F5F5F5' }}>segurança</span>, <span style={{ color: '#F5F5F5' }}>prevenção de fraude</span>, <span style={{ color: '#F5F5F5' }}>obrigações legais</span> ou <span style={{ color: '#F5F5F5' }}>registros administrativos</span>.
      </p>
    ),
  },
];

export default function DeleteAccount() {
  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: '#0F1115' }}
    >
      {/* Background glow */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 30% 0%, rgba(122,62,255,0.07) 0%, transparent 50%), radial-gradient(ellipse at 70% 100%, rgba(212,175,55,0.05) 0%, transparent 50%)',
          zIndex: 0,
        }}
      />

      <div className="relative z-10 flex-1 px-5 py-12 max-w-lg mx-auto w-full">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-10"
        >
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{
              background: 'linear-gradient(135deg, rgba(212,175,55,0.18), rgba(212,175,55,0.06))',
              border: '1px solid rgba(212,175,55,0.30)',
              boxShadow: '0 8px 28px rgba(212,175,55,0.14)',
            }}
          >
            <Trash2 className="w-7 h-7" style={{ color: '#D4AF37' }} />
          </div>

          <h1 className="text-[22px] font-bold text-white mb-2 leading-snug">
            Exclusão de Conta e Dados
          </h1>

          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold mb-4"
            style={{
              background: 'rgba(212,175,55,0.10)',
              border: '1px solid rgba(212,175,55,0.22)',
              color: '#D4AF37',
            }}
          >
            ✦ Emy
          </div>

          <p className="text-[14px] leading-relaxed" style={{ color: '#7A8090' }}>
            Você pode solicitar a exclusão da sua conta Emy e dos dados associados a qualquer momento.
          </p>
        </motion.div>

        {/* Sections */}
        <div className="flex flex-col gap-4">
          {SECTIONS.map((section, i) => (
            <motion.div
              key={section.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 + i * 0.08, duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[20px] p-5"
              style={{
                background: section.bgColor,
                border: `1px solid ${section.borderColor}`,
              }}
            >
              <div className="flex items-center gap-3 mb-3">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{
                    background: `${section.bgColor}`,
                    border: `1px solid ${section.borderColor}`,
                  }}
                >
                  <section.icon className="w-4 h-4" style={{ color: section.color }} />
                </div>
                <h2 className="text-[15px] font-bold text-white">{section.title}</h2>
              </div>
              {section.content}
            </motion.div>
          ))}
        </div>

        {/* Footer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-10 text-center"
        >
          <p className="text-[12px]" style={{ color: '#2E3340' }}>
            Emy — Assistente de relacionamentos com IA
          </p>
          <p className="text-[11px] mt-1" style={{ color: '#1E2230' }}>
            ervinkrauliche@gmail.com
          </p>
        </motion.div>
      </div>
    </div>
  );
}