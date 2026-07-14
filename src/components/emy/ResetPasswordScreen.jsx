import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { getSupabaseClient } from '@/api/supabaseClient';
import { useAuth } from '@/lib/AuthContext';
import EmySymbol from './EmySymbol';

const MIN_PASSWORD_LENGTH = 8;

function getRecoveryParams() {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return {
    code: query.get('code'),
    accessToken: hash.get('access_token'),
    refreshToken: hash.get('refresh_token'),
    error: query.get('error_description') || query.get('error') || hash.get('error_description') || hash.get('error'),
  };
}

function getUpdateErrorMessage(error) {
  const source = [error?.message || '', error?.code || ''].join(' ').toLowerCase();
  if (source.includes('same password') || source.includes('different from the old')) return 'A nova senha precisa ser diferente da senha anterior.';
  if (source.includes('weak') || source.includes('password')) return 'Use uma senha mais forte, com pelo menos 8 caracteres.';
  return 'Não foi possível atualizar sua senha. Tente novamente.';
}

function PasswordField({ label, value, onChange, visible, onToggle, autoFocus = false }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-semibold" style={{ color: 'rgba(245,247,251,0.72)' }}>{label}</span>
      <div className="flex min-h-[52px] items-center gap-2 rounded-[18px] px-3.5" style={{ background: 'rgba(255,255,255,0.038)', border: '1px solid rgba(255,255,255,0.08)' }}>
        <Lock size={17} style={{ color: '#A78BFA', flexShrink: 0 }} />
        <input type={visible ? 'text' : 'password'} value={value} onChange={(event) => onChange(event.target.value)} placeholder={label} autoComplete="new-password" autoFocus={autoFocus} className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-[#626A7B]" />
        <button type="button" onClick={onToggle} className="flex h-8 w-8 items-center justify-center rounded-full" aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
    </label>
  );
}

export default function ResetPasswordScreen() {
  const navigate = useNavigate();
  const { beginPasswordRecovery, clearPasswordRecovery } = useAuth();
  const [ready, setReady] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    let active = true;
    const prepareRecoverySession = async () => {
      const recoveryEventSeen = window.sessionStorage.getItem('emy_password_recovery') === 'true';
      beginPasswordRecovery();
      try {
        const supabase = getSupabaseClient();
        const params = getRecoveryParams();
        if (params.error) throw new Error(params.error.replace(/\+/g, ' '));

        const hasRecoveryCredentials = Boolean(
          params.code || (params.accessToken && params.refreshToken),
        );
        if (!hasRecoveryCredentials && !recoveryEventSeen) {
          throw new Error('Link de redefinicao ausente ou invalido.');
        }

        if (params.accessToken && params.refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({ access_token: params.accessToken, refresh_token: params.refreshToken });
          if (sessionError) throw sessionError;
        } else if (params.code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
          if (exchangeError) {
            const { data: existingSession } = await supabase.auth.getSession();
            if (!existingSession?.session || !recoveryEventSeen) throw exchangeError;
          }
        }

        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data?.session?.user) throw new Error('Sessão de recuperação não encontrada.');
        window.history.replaceState({}, '', '/reset-password');
        if (active) setReady(true);
      } catch (sessionError) {
        console.error('ERRO PASSWORD RECOVERY', { message: sessionError?.message, status: sessionError?.status, code: sessionError?.code });
        if (active) setLinkError('Este link de redefinição é inválido ou expirou. Solicite um novo link.');
      }
    };
    prepareRecoverySession();
    return () => {
      active = false;
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
    };
  }, [beginPasswordRecovery]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD_LENGTH) return setError('A senha deve ter pelo menos 8 caracteres.');
    if (password !== confirmPassword) return setError('As senhas não são iguais.');

    setSaving(true);
    try {
      const { error: updateError } = await getSupabaseClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setSuccess(true);
      clearPasswordRecovery();
      redirectTimerRef.current = window.setTimeout(async () => {
        try { await getSupabaseClient().auth.signOut(); } catch {}
        navigate('/login', { replace: true });
      }, 1400);
    } catch (updateError) {
      console.error('ERRO UPDATE PASSWORD', { message: updateError?.message, status: updateError?.status, code: updateError?.code });
      setError(getUpdateErrorMessage(updateError));
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToLogin = async () => {
    clearPasswordRecovery();
    try { await getSupabaseClient().auth.signOut(); } catch {}
    navigate('/login', { replace: true });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto px-5" style={{ minHeight: '100dvh', paddingTop: 'calc(var(--emy-safe-top) + 20px)', paddingBottom: 'calc(var(--emy-safe-bottom) + 20px)', background: 'radial-gradient(circle at 50% 16%, rgba(122,62,255,0.10), transparent 32%), #0B0D12' }}>
      <div className="w-full max-w-[390px]">
        <div className="mb-5 flex justify-center"><EmySymbol size={72} variant="hero" /></div>
        <div className="rounded-[28px] p-5 sm:p-6" style={{ background: 'rgba(17,19,26,0.94)', border: '1px solid rgba(255,255,255,0.075)', boxShadow: '0 22px 64px rgba(0,0,0,0.46)' }}>
          <div className="mb-5 text-center"><h1 className="text-[22px] font-bold text-white">Criar nova senha</h1><p className="mt-1 text-[13px]" style={{ color: 'rgba(245,247,251,0.48)' }}>Digite sua nova senha para continuar.</p></div>
          {!ready && !linkError && <div className="flex items-center justify-center gap-2 py-8 text-[13px]" style={{ color: '#A78BFA' }}><span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />Validando link...</div>}
          {linkError && <div className="space-y-4 text-center"><div className="flex justify-center"><AlertCircle size={28} style={{ color: '#F87171' }} /></div><p className="text-[13px] leading-relaxed" style={{ color: '#FCA5A5' }}>{linkError}</p><button type="button" onClick={handleReturnToLogin} className="w-full rounded-[16px] py-3 text-[13px] font-bold" style={{ background: '#7A3EFF', color: '#FFFFFF' }}>Voltar para login</button></div>}
          {ready && !success && <form onSubmit={handleSubmit} className="space-y-4"><PasswordField label="Nova senha" value={password} onChange={setPassword} visible={showPassword} onToggle={() => setShowPassword((value) => !value)} autoFocus /><PasswordField label="Confirmar nova senha" value={confirmPassword} onChange={setConfirmPassword} visible={showConfirmPassword} onToggle={() => setShowConfirmPassword((value) => !value)} />{error && <p className="text-center text-[12px]" style={{ color: '#F87171' }}>{error}</p>}<button type="submit" disabled={saving} className="w-full rounded-[17px] py-3.5 text-[14px] font-bold text-white disabled:opacity-60" style={{ background: 'linear-gradient(135deg, #7A3EFF, #5B21B6)' }}>{saving ? 'Atualizando...' : 'Redefinir senha'}</button></form>}
          {success && <div className="space-y-3 py-4 text-center"><div className="flex justify-center"><CheckCircle2 size={34} style={{ color: '#34D399' }} /></div><p className="text-[15px] font-bold" style={{ color: '#34D399' }}>Senha atualizada com sucesso</p><p className="text-[12px]" style={{ color: 'rgba(245,247,251,0.48)' }}>Voltando para o login...</p></div>}
        </div>
      </div>
    </div>
  );
}
