import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Flag, Loader2, X } from 'lucide-react';
import {
  AI_REPORT_REASONS,
  submitAiContentReport,
} from '@/services/aiContentReports';

export default function AiContentReportButton({
  messageText,
  messageId = null,
  conversationId = null,
  mode = null,
  source = 'main_chat',
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (submitting) return;
    setOpen(false);
    setReason('');
    setDetails('');
    setSubmitted(false);
    setError('');
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!reason || submitting) return;

    setSubmitting(true);
    setError('');

    try {
      await submitAiContentReport({
        messageText,
        messageId,
        conversationId,
        mode,
        source,
        reason,
        details,
      });
      setSubmitted(true);
    } catch (submitError) {
      console.error('[Emy AI report]', submitError);
      setError('Não foi possível enviar agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const button = (
    <button
      type="button"
      data-mascot-interactive="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setOpen(true);
      }}
      className="inline-flex items-center gap-1 rounded-full"
      style={{
        height: compact ? 24 : 26,
        padding: compact ? '0 7px' : '0 8px',
        marginTop: compact ? 5 : 3,
        border: '1px solid rgba(255,255,255,0.055)',
        background: 'rgba(255,255,255,0.018)',
        color: 'rgba(232,234,240,0.42)',
        fontSize: compact ? 9 : 10,
        fontWeight: 600,
        cursor: 'pointer',
      }}
      aria-label="Denunciar resposta gerada por IA"
      title="Denunciar resposta"
    >
      <Flag size={compact ? 10 : 11} strokeWidth={1.9} />
      <span>Denunciar</span>
    </button>
  );

  if (typeof document === 'undefined') return button;

  return (
    <>
      {button}
      {open && createPortal(
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2147483000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            background: 'rgba(4,6,10,0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="emy-report-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: 'min(430px, 94vw)',
              maxHeight: '88vh',
              overflowY: 'auto',
              borderRadius: 22,
              border: '1px solid rgba(255,255,255,0.09)',
              background: 'linear-gradient(180deg, rgba(20,23,31,0.99), rgba(12,14,20,0.99))',
              boxShadow: '0 24px 70px rgba(0,0,0,0.55)',
              padding: 18,
              color: '#F4F6FB',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="emy-report-title" className="text-[15px] font-bold">
                  Denunciar resposta da Emy
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed" style={{ color: '#9299AA' }}>
                  Envia esta resposta e o motivo para análise. A Emy usa IA para gerar respostas.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Fechar"
                className="h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(255,255,255,0.04)', color: '#A5ABBA' }}
              >
                <X size={15} />
              </button>
            </div>

            {submitted ? (
              <div className="py-7 text-center">
                <CheckCircle2 size={30} className="mx-auto mb-3" style={{ color: '#6EE7B7' }} />
                <p className="text-[14px] font-semibold">Denúncia enviada</p>
                <p className="mt-1 text-[11px]" style={{ color: '#9299AA' }}>
                  Obrigado. Vamos analisar esta resposta.
                </p>
                <button
                  type="button"
                  onClick={close}
                  className="mt-5 h-10 rounded-[14px] px-5 text-[12px] font-bold"
                  style={{ background: '#F1F3F8', color: '#11131A' }}
                >
                  Fechar
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AI_REPORT_REASONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setReason(item.id)}
                      className="min-h-10 rounded-[14px] px-3 py-2 text-left text-[11px] font-semibold"
                      style={{
                        color: reason === item.id ? '#F5F7FB' : '#B4B9C6',
                        border: reason === item.id
                          ? '1px solid rgba(167,139,250,0.48)'
                          : '1px solid rgba(255,255,255,0.065)',
                        background: reason === item.id
                          ? 'rgba(122,62,255,0.13)'
                          : 'rgba(255,255,255,0.025)',
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <label className="mt-4 block text-[10px] font-bold" style={{ color: '#A7ADBA' }}>
                  Detalhes adicionais (opcional)
                </label>
                <textarea
                  value={details}
                  onChange={(event) => setDetails(event.target.value.slice(0, 1000))}
                  rows={3}
                  placeholder="Explique brevemente o problema..."
                  className="mt-1.5 w-full resize-none rounded-[14px] px-3 py-2.5 text-[12px] outline-none"
                  style={{
                    background: 'rgba(255,255,255,0.035)',
                    border: '1px solid rgba(255,255,255,0.07)',
                    color: '#F3F4F7',
                  }}
                />

                {error && (
                  <p className="mt-2 text-[10.5px]" style={{ color: '#FCA5A5' }}>
                    {error}
                  </p>
                )}

                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className="h-10 rounded-[14px] px-4 text-[11px] font-semibold"
                    style={{ color: '#B6BBC8', background: 'rgba(255,255,255,0.035)' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={!reason || submitting}
                    className="h-10 rounded-[14px] px-4 text-[11px] font-bold inline-flex items-center gap-2"
                    style={{
                      color: '#11131A',
                      background: !reason ? 'rgba(241,243,248,0.42)' : '#F1F3F8',
                      cursor: !reason || submitting ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    Enviar denúncia
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
