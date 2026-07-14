import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, ShieldCheck } from 'lucide-react';
import { emyApi } from '@/api/emyBackendClient';

const SIGNUP_VERIFY_EMAIL_KEY = 'emy_signup_verify_email';
const AUTH_LINK_ERROR_KEY = 'emy_auth_link_error';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.58, ease: [0.22, 1, 0.36, 1], delay },
});

function getAuthErrorDetails(error) {
  return {
    message: error?.message || String(error || ''),
    status: error?.status || error?.statusCode || undefined,
    code: error?.code || error?.error_code || error?.name || undefined,
  };
}

function logAuthError(label, error) {
  console.error(label, getAuthErrorDetails(error));
}

function getAuthErrorKind(error) {
  const details = getAuthErrorDetails(error);
  const source = `${details.message} ${details.status || ''} ${details.code || ''}`.toLowerCase();

  if (
    details.status === 429 ||
    source.includes('rate') ||
    source.includes('too many') ||
    source.includes('seconds') ||
    source.includes('over_email_send_rate_limit')
  ) {
    return 'rate_limit';
  }

  if (
    source.includes('already') ||
    source.includes('exists') ||
    source.includes('registered') ||
    source.includes('user_already_exists') ||
    source.includes('email_exists') ||
    source.includes('email already registered')
  ) {
    return 'email_exists';
  }

  if (source.includes('signup_disabled') || source.includes('signups not allowed')) {
    return 'signup_disabled';
  }

  if (
    source.includes('smtp') ||
    source.includes('email provider') ||
    source.includes('email not sent') ||
    source.includes('error sending') ||
    source.includes('send email') ||
    source.includes('sending confirmation') ||
    source.includes('failed to send') ||
    source.includes('email_address_not_authorized')
  ) {
    return 'email_send_failed';
  }

  return 'unknown';
}

function getRegisterErrorText(error) {
  const kind = getAuthErrorKind(error);

  if (kind === 'email_exists') {
    return 'Esse email já foi usado. Tente entrar ou recuperar a senha.';
  }

  if (kind === 'rate_limit') {
    return 'Você solicitou muitos links. Aguarde um pouco e tente novamente.';
  }

  if (kind === 'email_send_failed') {
    return 'Não conseguimos enviar o email agora. Tente novamente em alguns minutos.';
  }

  if (kind === 'signup_disabled') {
    return 'Não conseguimos criar sua conta agora. Tente novamente mais tarde.';
  }

  return 'Se esse email já tiver conta, tente entrar ou recuperar a senha.';
}

function getResendSignupErrorText(error) {
  const kind = getAuthErrorKind(error);

  if (kind === 'rate_limit') {
    return 'Você solicitou muitos links. Aguarde um pouco e tente novamente.';
  }

  if (kind === 'email_exists') {
    return 'Esse email já pode estar cadastrado. Tente entrar.';
  }

  if (kind === 'email_send_failed') {
    return 'Não foi possível conectar. Verifique sua internet e tente novamente.';
  }

  return 'Não conseguimos enviar o link. Tente novamente.';
}

// Styled input
function StyledInput({
  type,
  placeholder,
  value,
  onChange,
  rightSlot,
  autoFocus,
  icon: Icon,
  ...inputProps
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div
      className="relative overflow-hidden rounded-full"
      style={{
        background: focused
          ? 'rgba(26,21,36,0.72)'
          : 'rgba(26,21,36,0.60)',
        border: 'none',
        boxShadow: focused
          ? 'inset 0 0 0 1px rgba(123,61,255,0.20), 0 0 12px rgba(123,61,255,0.15)'
          : 'none',
        transition: 'box-shadow 0.2s ease-out, background 0.2s ease-out',
      }}
    >
      {Icon && (
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
          <Icon
            size={17}
            strokeWidth={2}
            style={{
              color: focused ? 'rgba(214,180,255,0.86)' : 'rgba(139,138,255,0.70)',
            }}
            />
        </div>
      )}

      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        {...inputProps}
        className="w-full pr-10 text-[15px] text-white placeholder:text-[rgba(107,109,137,0.50)] outline-none bg-transparent"
        style={{
          height: 46,
          paddingLeft: Icon ? 38 : 15,
          fontFamily: 'Inter, sans-serif',
          letterSpacing: '0.01em',
        }}
      />

      {rightSlot && (
        <div
          className="absolute right-2 top-1/2 z-10 -translate-y-1/2"
          style={{ pointerEvents: 'auto' }}
        >
          {rightSlot}
        </div>
      )}
    </div>
  );
}

// Premium button
function PremiumButton({ onClick, disabled, loading, label, loadingLabel, labelDirection = 1 }) {
  const visibleLabel = loading && loadingLabel ? loadingLabel : label;

  return (
    <motion.button
      whileTap={{ scale: disabled ? 1 : 0.98 }}
      onClick={onClick}
      disabled={disabled}
      className="w-full rounded-full text-[16px] font-semibold relative overflow-hidden"
      style={{
        height: 52,
        background: disabled
          ? 'rgba(255,255,255,0.055)'
          : 'linear-gradient(135deg, #7B3DFF 0%, #B26BFF 58%, #FFC66B 100%)',
        color: disabled ? 'rgba(245,247,251,0.42)' : '#FFFFFF',
        boxShadow: disabled
          ? 'none'
          : '0 12px 28px rgba(0,0,0,0.28), 0 0 20px rgba(123,61,255,0.20), inset 0 1px 0 rgba(255,255,255,0.14)',
        border: disabled
          ? '1px solid rgba(255,255,255,0.055)'
          : 'none',
        letterSpacing: '0.01em',
      }}
    >
      {!disabled && (
        <motion.div
          className="absolute inset-0 pointer-events-none"
          animate={{ opacity: [0, 0.22, 0], x: ['-100%', '130%'] }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: 'easeInOut',
            repeatDelay: 2,
          }}
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(255,255,255,0.30), transparent)',
            width: '50%',
          }}
        />
      )}

      <span className="relative z-10 flex h-full items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.span
            key={visibleLabel}
            initial={{ opacity: 0, x: -18 * labelDirection }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 18 * labelDirection }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="block whitespace-nowrap"
          >
            {visibleLabel}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  );
}

function AuthFooter({ prompt, actionLabel, onAction, termsPrefix = null }) {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center"
      style={{ marginTop: 14, marginBottom: 32, minHeight: 20 }}
    >
      <span
        className="text-[13px]"
        style={{ color: '#8B8496', fontWeight: 500 }}
      >
        {prompt}{' '}
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={onAction}
          type="button"
          style={{
            color: '#A78BFA',
            fontWeight: 600,
          }}
        >
          {actionLabel}
        </motion.button>
      </span>

      <span
        aria-hidden="true"
        className="text-[12px]"
        style={{ color: 'rgba(139,132,150,0.45)' }}
      >
        |
      </span>

      <span
        className="text-[12px] leading-relaxed inline-flex items-center justify-center gap-1.5"
        style={{ color: '#B7C58C', fontWeight: 400 }}
      >
        {termsPrefix && (
          <span className="hidden sm:inline" style={{ color: '#8B8496' }}>
            {termsPrefix}
          </span>
        )}
        <ShieldCheck size={14} strokeWidth={1.8} style={{ color: 'rgba(123,61,255,0.70)', flexShrink: 0 }} />
        <Link
          to="/terms"
          style={{
            color: '#FFC66B',
            textDecoration: 'underline',
            textDecorationColor: 'rgba(212,175,55,0.25)',
            textUnderlineOffset: 2,
          }}
        >
          Termos de Uso
        </Link>
      </span>
    </div>
  );
}

// Error / success message
function FeedbackMsg({ error, success }) {
  return (
    <AnimatePresence>
      {(error || success) && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="text-[12px] text-center"
          style={{ color: error ? '#F87171' : '#34D399' }}
        >
          {error || success}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

// Forgot password view
function ForgotPasswordView({ onBack }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    if (!email) return;

    setLoading(true);

    try {
      await emyApi.auth.resetPasswordRequest(email.trim().toLowerCase());
    } catch {
      // Mantém a mesma experiência sem expor detalhes sensíveis no console.
    } finally {
      setLoading(false);
      setSent(true);
    }
  };


  return (
    <motion.div
      key="forgot"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.28 }}
      className="w-full flex flex-col items-center gap-3"
    >
      <motion.div {...fadeUp(0.05)} className="text-center mb-2">
        <p className="text-[20px] font-bold text-white mb-1 tracking-[-0.02em]">
          Recuperar senha
        </p>
        <p className="text-[13px]" style={{ color: 'rgba(245,245,247,0.44)' }}>
          {sent ? 'Verifique sua caixa de entrada' : 'Digite seu email para receber o link'}
        </p>
      </motion.div>

      <AnimatePresence mode="wait">
        {!sent ? (
          <motion.div
            key="form"
            className="flex flex-col gap-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <StyledInput
              type="email"
              placeholder="Seu email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              icon={Mail}
            />

            <PremiumButton
              onClick={handleSend}
              disabled={loading || !email}
              loading={loading}
              label="Enviar link de recuperação"
              loadingLabel="Enviando…"
            />
          </motion.div>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="rounded-[24px] px-5 py-5 text-center flex flex-col gap-3"
            style={{
              background: 'rgba(52,211,153,0.065)',
              border: '1px solid rgba(52,211,153,0.22)',
              boxShadow: '0 0 24px rgba(52,211,153,0.08)',
            }}
          >
            <div
              className="w-12 h-12 rounded-[18px] mx-auto flex items-center justify-center"
              style={{
                background: 'rgba(52,211,153,0.085)',
                border: '1px solid rgba(52,211,153,0.18)',
              }}
            >
              <Mail size={22} style={{ color: '#34D399' }} />
            </div>

            <p className="text-[14px] font-semibold" style={{ color: '#34D399' }}>
              Link enviado
            </p>

            <p
              className="text-[12px] leading-relaxed"
              style={{ color: 'rgba(245,245,247,0.45)' }}
            >
              Abra o link recebido para criar uma nova senha com segurança.
            </p>

          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-center text-[13px] mt-1">
        <button onClick={onBack} style={{ color: 'rgba(167,139,250,0.72)', fontWeight: 600 }}>
          Voltar para login
        </button>
      </p>
    </motion.div>
  );
}

// Login view
function LoginView({ onSwitch, onSuccess, onForgot }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    try {
      const linkError = sessionStorage.getItem(AUTH_LINK_ERROR_KEY);

      if (linkError) {
        sessionStorage.removeItem(AUTH_LINK_ERROR_KEY);
        return 'Este link expirou ou já foi usado. Solicite um novo.';
      }
    } catch {}

    return '';
  });

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Preencha todos os campos.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await emyApi.auth.loginViaEmailPassword(email, password);
      await onSuccess();
    } catch (e) {
      const msg = e?.message?.toLowerCase() || '';

      if (msg.includes('not found') || msg.includes('no user') || msg.includes('does not exist')) {
        setError('Nenhuma conta encontrada com este email.');
      } else if (msg.includes('confirm') || msg.includes('confirme') || msg.includes('verified')) {
        setError('Confirme seu email antes de entrar.');
      } else if (msg.includes('password') || msg.includes('invalid') || msg.includes('credentials')) {
        setError('Senha incorreta. Tente novamente.');
      } else {
        setError('Erro ao entrar. Verifique suas credenciais.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      key="login"
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 18 }}
      transition={{ duration: 0.28 }}
      className="w-full flex flex-col"
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
        className="w-full flex flex-col items-center"
      >
        <div
          className="w-full flex flex-col items-center"
          style={{ minHeight: 174, justifyContent: 'flex-end' }}
        >
        <div style={{ width: '78%' }}>
          <StyledInput
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            icon={Mail}
          />
        </div>

        <div style={{ width: '78%', marginTop: 14 }}>
          <StyledInput
            type={showPwd ? 'text' : 'password'}
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={Lock}
            rightSlot={
              <button
                aria-label={showPwd ? 'Ocultar senha' : 'Mostrar senha'}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setShowPwd((v) => !v);
                }}
          className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{ color: 'rgba(139,138,255,0.70)', lineHeight: 0, touchAction: 'manipulation' }}
                type="button"
              >
                {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            }
          />
        </div>

        <div className="flex justify-end" style={{ width: '78%', marginTop: 10 }}>
          <button
            onClick={onForgot}
            className="text-[13px]"
            type="button"
            style={{ color: 'rgba(184,138,255,0.70)', fontWeight: 500 }}
          >
            Esqueci minha senha
          </button>
        </div>
        </div>

        <div style={{ minHeight: 18 }}>
          <FeedbackMsg error={error} />
        </div>

        <div className="w-full flex justify-center" style={{ marginTop: 18 }}>
          <div style={{ width: '86.67%' }}>
          <PremiumButton
            onClick={handleLogin}
            disabled={loading}
            loading={loading}
            label="Entrar na Emy"
            labelDirection={1}
          loadingLabel="Entrando…"
          />
          </div>
        </div>
      </motion.div>

      <AuthFooter prompt="Não tem conta?" actionLabel="Criar conta" onAction={onSwitch} />
    </motion.div>
  );
}

// Register view
function RegisterView({ onSwitch, onVerify }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    if (!email || !password || !confirm) {
      setError('Preencha todos os campos.');
      return;
    }

    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }

    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      await emyApi.auth.register({
        email: normalizedEmail,
        password,
      });

      onVerify(normalizedEmail, password);
    } catch (e) {
      logAuthError('ERRO REGISTER', e);

      const msg = String(e?.message || '').toLowerCase();
      const userFacingError = getRegisterErrorText(e);
      const authErrorKind = getAuthErrorKind(e);

      if (authErrorKind !== 'unknown') {
        setError(userFacingError);
      } else if (
        msg.includes('verif') ||
        msg.includes('confirm') ||
        msg.includes('verified')
      ) {
        onVerify(email.trim().toLowerCase(), password);
      } else {
        setError(userFacingError);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      key="register"
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -18 }}
      transition={{ duration: 0.28 }}
      className="w-full flex flex-col items-center"
    >
      <div
        className="w-full flex flex-col items-center"
        style={{ minHeight: 174 }}
      >
      <div style={{ width: '78%', marginLeft: 'auto', marginRight: 'auto' }}>
        <StyledInput
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          icon={Mail}
        />
      </div>

      <div style={{ width: '78%', marginTop: 12, marginLeft: 'auto', marginRight: 'auto' }}>
        <StyledInput
          type={showPwd ? 'text' : 'password'}
          placeholder="Senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          icon={Lock}
          rightSlot={
            <button
              aria-label={showPwd ? 'Ocultar senha' : 'Mostrar senha'}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setShowPwd((v) => !v);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full"
              style={{ color: '#5F6678', lineHeight: 0, touchAction: 'manipulation' }}
              type="button"
            >
              {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          }
        />
      </div>

      <div style={{ width: '78%', marginTop: 12, marginLeft: 'auto', marginRight: 'auto' }}>
        <StyledInput
          type={showPwd ? 'text' : 'password'}
          placeholder="Confirmar senha"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          icon={Lock}
        />
      </div>
      </div>

      <div style={{ minHeight: 18 }}>
        <FeedbackMsg error={error} />
      </div>

      <div style={{ width: '86.67%', marginTop: 18, marginLeft: 'auto', marginRight: 'auto' }}>
      <PremiumButton
        onClick={handleRegister}
        disabled={loading}
        loading={loading}
        label="Criar conta"
        labelDirection={-1}
        loadingLabel="Criando conta…"
      />

      </div>

      <AuthFooter prompt="Já tem conta?" actionLabel="Entrar" onAction={onSwitch} />
    </motion.div>
  );
}

function CredentialsView({ mode, onModeChange, onSuccess, onForgot, onVerify }) {
  const isRegister = mode === 'register';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    try {
      const linkError = sessionStorage.getItem(AUTH_LINK_ERROR_KEY);

      if (linkError) {
        sessionStorage.removeItem(AUTH_LINK_ERROR_KEY);
        return 'Este link expirou ou já foi usado. Solicite um novo.';
      }
    } catch {}

    return '';
  });

  const switchMode = () => {
    setError('');
    onModeChange(isRegister ? 'login' : 'register');
  };

  const handleSubmit = async () => {
    if (!email || !password || (isRegister && !confirm)) {
      setError('Preencha todos os campos.');
      return;
    }

    if (isRegister && password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }

    if (isRegister && password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (isRegister) {
        await emyApi.auth.register({
          email: normalizedEmail,
          password,
        });

        onVerify(normalizedEmail, password);
        return;
      }

      await emyApi.auth.loginViaEmailPassword(email, password);
      await onSuccess();
    } catch (e) {
      if (isRegister) {
        logAuthError('ERRO REGISTER', e);

        const msg = String(e?.message || '').toLowerCase();
        const userFacingError = getRegisterErrorText(e);
        const authErrorKind = getAuthErrorKind(e);

        if (authErrorKind !== 'unknown') {
          setError(userFacingError);
        } else if (
          msg.includes('verif') ||
          msg.includes('confirm') ||
          msg.includes('verified')
        ) {
          onVerify(email.trim().toLowerCase(), password);
        } else {
          setError(userFacingError);
        }
      } else {
        const msg = e?.message?.toLowerCase() || '';

        if (msg.includes('not found') || msg.includes('no user') || msg.includes('does not exist')) {
          setError('Nenhuma conta encontrada com este email.');
        } else if (msg.includes('confirm') || msg.includes('confirme') || msg.includes('verified')) {
          setError('Confirme seu email antes de entrar.');
        } else if (msg.includes('password') || msg.includes('invalid') || msg.includes('credentials')) {
          setError('Senha incorreta. Tente novamente.');
        } else {
          setError('Erro ao entrar. Verifique suas credenciais.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const passwordToggle = (
    <button
      aria-label={showPwd ? 'Ocultar senha' : 'Mostrar senha'}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setShowPwd((v) => !v);
      }}
      className="flex h-8 w-8 items-center justify-center rounded-full"
      style={{ color: 'rgba(139,138,255,0.70)', lineHeight: 0, touchAction: 'manipulation' }}
      type="button"
    >
      {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
    </button>
  );

  return (
    <motion.div
      key="credentials"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="w-full flex flex-col"
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
        className="w-full flex flex-col items-center"
      >
        <div
          className="w-full"
          style={{ height: 198, position: 'relative' }}
        >
          <div
            style={{
              width: '78%',
              position: 'absolute',
              left: '11%',
              top: isRegister ? 4 : 64,
            }}
          >
            <StyledInput
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={Mail}
            />
          </div>

          <div
            style={{
              width: '78%',
              position: 'absolute',
              left: '11%',
              top: isRegister ? 64 : 124,
            }}
          >
            <StyledInput
              type={showPwd ? 'text' : 'password'}
              placeholder="Senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              icon={Lock}
              rightSlot={passwordToggle}
            />
          </div>

          <AnimatePresence initial={false}>
            {isRegister ? (
              <motion.div
                key="confirm-password"
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  width: '78%',
                  position: 'absolute',
                  left: '11%',
                  top: 124,
                }}
              >
                <StyledInput
                  type={showPwd ? 'text' : 'password'}
                  placeholder="Confirmar senha"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  icon={Lock}
                />
              </motion.div>
            ) : (
              <motion.div
                key="forgot-password-link"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex justify-end"
                style={{
                  width: '78%',
                  position: 'absolute',
                  left: '11%',
                  top: 174,
                }}
              >
                <button
                  onClick={onForgot}
                  className="text-[13px]"
                  type="button"
                  style={{ color: 'rgba(184,138,255,0.70)', fontWeight: 500 }}
                >
                  Esqueci minha senha
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div style={{ minHeight: 18 }}>
          <FeedbackMsg error={error} />
        </div>

        <div className="w-full flex justify-center" style={{ marginTop: 18 }}>
          <div style={{ width: '86.67%' }}>
            <PremiumButton
              onClick={handleSubmit}
              disabled={loading}
              loading={loading}
              label={isRegister ? 'Criar conta' : 'Entrar na Emy'}
              loadingLabel={isRegister ? 'Criando conta…' : 'Entrando…'}
              labelDirection={isRegister ? -1 : 1}
            />
          </div>
        </div>
      </motion.div>

      <AuthFooter
        prompt={isRegister ? 'Já tem conta?' : 'Não tem conta?'}
        actionLabel={isRegister ? 'Entrar' : 'Criar conta'}
        onAction={switchMode}
      />
    </motion.div>
  );
}

// Verify view
function VerifyView({ email, onBack }) {
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);

  const startResendCooldown = () => {
    setResendCooldown(60);

    for (let remaining = 59; remaining >= 0; remaining -= 1) {
      window.setTimeout(() => {
        setResendCooldown(remaining);
      }, (60 - remaining) * 1000);
    }
  };

  const handleResend = async () => {
    if (resending || resendCooldown > 0) return;

    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      setError('Digite um e-mail válido.');
      return;
    }

    setResending(true);
    startResendCooldown();
    setError('');

    try {
      await emyApi.auth.resendSignupEmail(normalizedEmail);
      setResent(true);
      setTimeout(() => setResent(false), 4000);
    } catch (e) {
      logAuthError('ERRO RESEND SIGNUP', e);
      setError(getResendSignupErrorText(e));
    } finally {
      setResending(false);
    }
  };

  return (
    <motion.div
      key="verify"
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -18 }}
      transition={{ duration: 0.28 }}
      className="w-full flex flex-col gap-3"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.05 }}
        className="flex justify-center mb-2"
      >
        <div
          className="w-16 h-16 rounded-[22px] flex items-center justify-center"
          style={{
            background: 'rgba(122,62,255,0.074)',
            border: '1px solid rgba(167,139,250,0.16)',
            boxShadow: '0 0 28px rgba(122,62,255,0.10)',
          }}
        >
          <Mail size={25} style={{ color: '#C4B5FD' }} />
        </div>
      </motion.div>

      <motion.div {...fadeUp(0.1)} className="text-center mb-1">
        <p className="text-[20px] font-bold text-white mb-1 tracking-[-0.02em]">
          Confira seu e-mail
        </p>
        <p
          className="mx-auto max-w-[290px] text-[12.5px] leading-relaxed"
          style={{ color: 'rgba(245,245,247,0.40)' }}
        >
          Enviamos um link de acesso para{' '}
          <span className="font-semibold" style={{ color: 'rgba(196,181,253,0.86)' }}>
            {email}
          </span>
          . Toque no botão do e-mail para entrar na Emy.
        </p>
      </motion.div>

      <FeedbackMsg error={error} success={resent ? 'Link enviado. Confira seu e-mail.' : ''} />

      <p
        className="mx-auto max-w-[300px] text-center text-[11px] leading-relaxed"
        style={{ color: 'rgba(245,245,247,0.32)' }}
      >
        Confira spam/lixo eletrônico. Este link é pessoal, temporário e só deve ser usado por você.
      </p>

      <PremiumButton
        onClick={handleResend}
        disabled={resending || resendCooldown > 0}
        loading={resending}
        label={resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : 'Reenviar link'}
        loadingLabel="Enviando link..."
      />

      <p className="text-center text-[13px]" style={{ color: 'rgba(245,245,247,0.35)' }}>
        <button
          onClick={onBack}
          type="button"
          style={{
            color: 'rgba(196,181,253,0.92)',
            fontWeight: 700,
          }}
        >
          Usar outro e-mail
        </button>
      </p>
    </motion.div>
  );
}

// Brand mark
function AvatarBlock() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.03 }}
      className="relative flex items-center justify-center"
      style={{
        width: 160,
        height: 160,
      }}
    >
      <motion.div
        className="emy-login-glow emy-login-glow-primary absolute rounded-full"
        animate={{
          opacity: [0.08, 0.12, 0.08],
          scale: [0.96, 1.02, 0.96],
        }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          width: 300,
          height: 300,
          background:
            'radial-gradient(circle, rgba(123,61,255,1) 0%, rgba(123,61,255,0.58) 34%, rgba(212,175,55,0.14) 52%, transparent 74%)',
          filter: 'blur(78px)',
        }}
      />

      <motion.div
        className="emy-login-glow emy-login-glow-gold absolute rounded-full"
        animate={{
          opacity: [0.035, 0.06, 0.035],
          scale: [0.96, 1.04, 0.96],
        }}
        transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        style={{
          width: 235,
          height: 235,
          background:
            'radial-gradient(circle, rgba(255,198,107,1) 0%, rgba(255,198,107,0.46) 38%, rgba(123,61,255,0.16) 58%, transparent 74%)',
          filter: 'blur(42px)',
        }}
      />

      <motion.div
        className="emy-login-glow emy-login-ground-light absolute rounded-full"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0.18, 0.25, 0.18] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
        style={{
          width: 150,
          height: 10,
          bottom: 10,
          background:
            'radial-gradient(ellipse, rgba(130,61,255,0.30) 0%, rgba(212,175,55,0.09) 45%, transparent 76%)',
          filter: 'blur(8px)',
        }}
      />

      <motion.div
        className="emy-login-logo-mark relative z-10 flex items-center justify-center"
        animate={{ y: [0, -2, 0] }}
        transition={{ duration: 3, repeat: Infinity, repeatDelay: 2, ease: 'easeInOut' }}
        style={{
          width: 160,
          height: 160,
          filter:
            'drop-shadow(0 18px 36px rgba(0,0,0,0.34)) drop-shadow(0 0 24px rgba(212,175,55,0.18)) drop-shadow(0 0 34px rgba(122,62,255,0.16))',
          transformOrigin: 'center',
        }}
      >
        <img
          src="/emy-logo-transparent.png?v=20260709"
          alt=""
          aria-hidden="true"
          draggable="false"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />
      </motion.div>
    </motion.div>
  );
}

// Main
export default function LoginScreen({ onAuthSuccess }) {
  const navigate = useNavigate();
  const [pendingEmail, setPendingEmail] = useState(() => {
    try {
      return sessionStorage.getItem(SIGNUP_VERIFY_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [view, setView] = useState(() => {
    try {
      return sessionStorage.getItem(SIGNUP_VERIFY_EMAIL_KEY) ? 'verify' : 'login';
    } catch {
      return 'login';
    }
  }); // 'login' | 'register' | 'verify' | 'forgot'

  const handleSuccess = async () => {
    try {
      sessionStorage.removeItem(SIGNUP_VERIFY_EMAIL_KEY);
    } catch {}

    if (onAuthSuccess) {
      await onAuthSuccess();
    } else {
      navigate('/', { replace: true });
      window.location.reload();
    }
  };

  const handleVerify = (email) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();

    try {
      sessionStorage.setItem(SIGNUP_VERIFY_EMAIL_KEY, normalizedEmail);
    } catch {}

    setPendingEmail(normalizedEmail);
    setView('verify');
  };

  const isVerify = view === 'verify';
  const hideBrand = isVerify || view === 'forgot';

  return (
    <div
      className="emy-login-screen fixed inset-0 z-50 flex flex-col items-center overflow-y-auto overflow-x-hidden"
      style={{
        background:
          'radial-gradient(ellipse at 50% 0%, rgba(122,62,255,0.038) 0%, transparent 48%), radial-gradient(ellipse at 82% 92%, rgba(212,175,55,0.026) 0%, transparent 42%), linear-gradient(180deg, #101218 0%, #0B0D12 100%)',
        WebkitOverflowScrolling: 'touch',
        scrollPaddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 48px)',
      }}
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.42 }}
          transition={{ duration: 0.45, delay: 0.03 }}
          className="emy-login-page-light emy-login-top-light"
          style={{
            position: 'absolute',
            width: 'min(72vw, 360px)',
            height: '46dvh',
            top: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            background:
              'linear-gradient(180deg, rgba(123,61,255,0.18) 0%, rgba(123,61,255,0.095) 38%, rgba(123,61,255,0.035) 68%, transparent 100%)',
            filter: 'blur(54px)',
            borderRadius: '0 0 50% 50%',
          }}
        />

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.62 }}
          transition={{ duration: 0.35, delay: 0.06 }}
          className="emy-login-page-light emy-login-icon-light"
          style={{
            position: 'absolute',
            width: 500,
            height: 360,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(122,62,255,0.086) 0%, rgba(212,175,55,0.030) 46%, transparent 72%)',
            filter: 'blur(70px)',
            top: '26dvh',
            left: '50%',
            transform: 'translate(-50%, -50%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.48 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="emy-login-page-light emy-login-card-light"
          style={{
            position: 'absolute',
            width: 440,
            height: 300,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(122,62,255,0.052) 0%, rgba(212,175,55,0.018) 46%, transparent 74%)',
            filter: 'blur(66px)',
            top: '58dvh',
            left: '50%',
            transform: 'translate(-50%, -50%)',
          }}
        />
      </div>

      <div
        className="relative z-10 w-full flex flex-col items-center"
        style={{
          paddingTop: isVerify ? 56 : 0,
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 40px)',
          minHeight: '100dvh',
          justifyContent: hideBrand ? 'center' : 'flex-start',
        }}
      >
        <AnimatePresence>
          {!hideBrand && (
            <motion.div
              key="brand"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="w-full flex flex-col items-center"
              style={{
                marginTop:
                  'max(calc(env(safe-area-inset-top, 0px) + 24px), calc(26dvh - 80px))',
              }}
            >
              <AvatarBlock />
            </motion.div>
          )}
        </AnimatePresence>

        <div
          className="w-full"
          style={{
            width: 'min(90vw, 440px)',
            marginTop: !hideBrand ? 'clamp(132px, 14dvh, 158px)' : 0,
          }}
        >
          <AnimatePresence mode="wait">
            {(view === 'login' || view === 'register') && (
              <CredentialsView
                key="credentials"
                mode={view}
                onModeChange={setView}
                onSuccess={handleSuccess}
                onForgot={() => setView('forgot')}
                onVerify={handleVerify}
              />
            )}

            {view === 'forgot' && (
              <ForgotPasswordView key="forgot" onBack={() => setView('login')} />
            )}

            {view === 'verify' && (
              <VerifyView
                key="verify"
                email={pendingEmail}
                onBack={() => {
                  try {
                    sessionStorage.removeItem(SIGNUP_VERIFY_EMAIL_KEY);
                  } catch {}
                  setPendingEmail('');
                  setView('register');
                }}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
