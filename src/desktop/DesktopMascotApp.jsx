import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Send, X } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { emyApi } from '@/api/emyBackendClient';
import EmyLive2DCharacter from '@/components/emy/EmyLive2DCharacter';
import {
  readDesktopMascotPreferences,
  subscribeDesktopMascotPreferences,
} from '@/desktop/desktopMascotBridge';

const MASCOT_POSITION_KEY = 'emy_desktop_mascot_position_v1';
const MASCOT_WINDOW = {
  width: 430,
  height: 620,
  margin: 24,
};

function getMessageText(rawData) {
  let data = rawData;

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return data.trim();
    }
  }

  if (data?.message && typeof data.message === 'string') {
    try {
      const inner = JSON.parse(data.message);
      if (inner && typeof inner === 'object') data = { ...data, ...inner };
    } catch {}
  }

  return String(data?.message || data?.reply || data?.content || '').trim();
}

function buildConversationHistory(messages) {
  return messages
    .filter((message) => message?.role === 'user' || message?.role === 'assistant')
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: String(message.content || '').slice(0, 420),
      mode: message.mode || 'mind',
    }));
}

function readSavedPosition() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MASCOT_POSITION_KEY) || 'null');
    if (Number.isFinite(parsed?.x) && Number.isFinite(parsed?.y)) return parsed;
  } catch {}
  return null;
}

function savePosition(position) {
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return;
  try {
    window.localStorage.setItem(
      MASCOT_POSITION_KEY,
      JSON.stringify({ x: Math.round(position.x), y: Math.round(position.y) }),
    );
  } catch {}
}

function isInsideEllipse(x, y, zone) {
  const dx = (x - zone.x) / zone.rx;
  const dy = (y - zone.y) / zone.ry;
  return dx * dx + dy * dy <= 1;
}

function isPointInsideMascotCharacter(localX, localY, rect) {
  const x = (localX - rect.left) / Math.max(rect.width, 1);
  const y = (localY - rect.top) / Math.max(rect.height, 1);

  if (x < 0.08 || x > 0.92 || y < 0.03 || y > 0.99) return false;

  return [
    { x: 0.5, y: 0.29, rx: 0.18, ry: 0.16 },
    { x: 0.5, y: 0.5, rx: 0.43, ry: 0.28 },
    { x: 0.5, y: 0.72, rx: 0.31, ry: 0.25 },
    { x: 0.5, y: 0.9, rx: 0.24, ry: 0.1 },
  ].some((zone) => isInsideEllipse(x, y, zone));
}

async function loadTauriWindowApi() {
  if (typeof window === 'undefined' || !window.__TAURI_INTERNALS__) return null;

  const [windowApi, shortcutApi] = await Promise.all([
    import('@tauri-apps/api/window'),
    import('@tauri-apps/plugin-global-shortcut'),
  ]);

  return { ...windowApi, shortcutApi };
}

function DesktopMascotInner() {
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const [api, setApi] = useState(null);
  const [state, setState] = useState('passive');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [lookTarget, setLookTarget] = useState(null);
  const [isSpeakingAnswer, setIsSpeakingAnswer] = useState(false);
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const lastIgnoreCursorRef = useRef(null);
  const answerTimerRef = useRef(0);
  const dragMovedRef = useRef(false);

  const visiblePanel = state === 'input' || state === 'processing' || state === 'answer';
  const poseState = state === 'processing' ? 'thinking' : state === 'answer' ? 'idea' : 'default';

  const interactiveSelector = useMemo(
    () => [
      '[data-mascot-interactive="true"]',
      '[data-emy-live2d-character="true"]',
    ].join(','),
    [],
  );

  const openInput = useCallback(() => {
    setError('');
    setAnswer('');
    setState('input');
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  const closeToPassive = useCallback(() => {
    setState('passive');
    setQuestion('');
    setAnswer('');
    setError('');
    setIsSpeakingAnswer(false);
    if (answerTimerRef.current) {
      window.clearTimeout(answerTimerRef.current);
      answerTimerRef.current = 0;
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('is-emy-desktop-mascot');
    document.body.classList.add('is-emy-desktop-mascot');

    let cancelled = false;
    let unlistenMoved = null;

    loadTauriWindowApi().then(async (nextApi) => {
      if (cancelled || !nextApi) return;
      setApi(nextApi);

      const currentWindow = nextApi.getCurrentWindow();
      await currentWindow.setAlwaysOnTop(readDesktopMascotPreferences().mascotAlwaysOnTop).catch(() => {});

      const savedPosition = readSavedPosition();
      if (savedPosition) {
        await currentWindow.setPosition(new nextApi.PhysicalPosition(savedPosition.x, savedPosition.y)).catch(() => {});
      } else {
        const monitor = await nextApi.currentMonitor().catch(() => null);
        const size = await currentWindow.outerSize().catch(() => ({ width: MASCOT_WINDOW.width, height: MASCOT_WINDOW.height }));
        const workArea = monitor?.workArea || monitor;
        const workPosition = workArea?.position || monitor?.position || { x: 0, y: 0 };
        const workSize = workArea?.size || monitor?.size || { width: 1366, height: 768 };
        const x = workPosition.x + workSize.width - size.width - MASCOT_WINDOW.margin;
        const y = workPosition.y + workSize.height - size.height - MASCOT_WINDOW.margin;
        await currentWindow.setPosition(new nextApi.PhysicalPosition(Math.max(workPosition.x, x), Math.max(workPosition.y, y))).catch(() => {});
      }

      unlistenMoved = await currentWindow.onMoved(({ payload }) => {
        dragMovedRef.current = true;
        savePosition(payload);
        window.setTimeout(() => {
          dragMovedRef.current = false;
        }, 120);
      }).catch(() => null);
    });

    return () => {
      cancelled = true;
      unlistenMoved?.();
      document.documentElement.classList.remove('is-emy-desktop-mascot');
      document.body.classList.remove('is-emy-desktop-mascot');
    };
  }, []);

  useEffect(() => {
    if (!api) return undefined;

    return subscribeDesktopMascotPreferences((preferences) => {
      api.getCurrentWindow().setAlwaysOnTop(Boolean(preferences.mascotAlwaysOnTop)).catch(() => {});
    });
  }, [api]);

  useEffect(() => {
    if (!api) return undefined;

    const handleShortcut = (event) => {
      if (event?.state === 'Pressed') openInput();
    };

    api.shortcutApi.register('Alt+E', handleShortcut).catch(() => {});

    return () => {
      api.shortcutApi.unregister('Alt+E').catch(() => {});
    };
  }, [api, openInput]);

  useEffect(() => {
    if (!api) return undefined;

    let cancelled = false;
    let scaleFactor = window.devicePixelRatio || 1;

    const syncScale = async () => {
      scaleFactor = await api.getCurrentWindow().scaleFactor().catch(() => window.devicePixelRatio || 1);
    };

    const syncCursor = async () => {
      if (cancelled) return;

      const currentWindow = api.getCurrentWindow();
      const [cursor, position] = await Promise.all([
        api.cursorPosition().catch(() => null),
        currentWindow.outerPosition().catch(() => null),
      ]);
      if (!cursor || !position) return;

      const x = (cursor.x - position.x) / Math.max(scaleFactor, 1);
      const y = (cursor.y - position.y) / Math.max(scaleFactor, 1);
      const interactiveElements = Array.from(rootRef.current?.querySelectorAll(interactiveSelector) || []);
      const isInteractive = interactiveElements.some((element) => {
        const rect = element.getBoundingClientRect();
        if (element.getAttribute('data-emy-live2d-character') === 'true') {
          return isPointInsideMascotCharacter(x, y, rect);
        }

        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      });

      if (lastIgnoreCursorRef.current !== !isInteractive) {
        lastIgnoreCursorRef.current = !isInteractive;
        currentWindow.setIgnoreCursorEvents(!isInteractive).catch(() => {});
      }

      setLookTarget((current) => {
        if (current && Math.abs(current.x - x) < 6 && Math.abs(current.y - y) < 6) return current;
        return { active: true, x, y, intensity: state === 'passive' ? 0.82 : 0.34 };
      });
    };

    syncScale();
    const scaleTimer = window.setInterval(syncScale, 4000);
    const cursorTimer = window.setInterval(syncCursor, 90);

    return () => {
      cancelled = true;
      window.clearInterval(scaleTimer);
      window.clearInterval(cursorTimer);
      api.getCurrentWindow().setIgnoreCursorEvents(false).catch(() => {});
    };
  }, [api, interactiveSelector, state]);

  useEffect(() => {
    if (state !== 'answer' || !answer) return undefined;

    const readingTime = Math.min(14000, Math.max(4200, answer.length * 70));
    setIsSpeakingAnswer(true);
    answerTimerRef.current = window.setTimeout(() => {
      closeToPassive();
    }, readingTime);

    const speakingTimer = window.setTimeout(() => {
      setIsSpeakingAnswer(false);
    }, Math.min(readingTime - 500, 2600));

    return () => {
      window.clearTimeout(speakingTimer);
      if (answerTimerRef.current) {
        window.clearTimeout(answerTimerRef.current);
        answerTimerRef.current = 0;
      }
    };
  }, [answer, closeToPassive, state]);

  const sendQuestion = useCallback(async () => {
    const cleanQuestion = question.trim();
    if (!cleanQuestion || state === 'processing') return;

    if (!isAuthenticated || !user?.id) {
      setError('Entre na sua conta da Emy no app principal para usar o mascote.');
      setState('input');
      return;
    }

    const userMessage = {
      id: `mascot_user_${Date.now()}`,
      role: 'user',
      content: cleanQuestion,
      mode: 'mind',
    };
    const nextMessages = [...messages, userMessage];

    setMessages(nextMessages);
    setQuestion('');
    setAnswer('');
    setError('');
    setState('processing');

    try {
      const payload = {
        userId: user.id,
        message: cleanQuestion,
        mode: 'mind',
        source: 'desktop_mascot',
        clientContext: {
          source: 'desktop_mascot',
          interface: 'floating_mascot',
        },
        targetGender: 'unknown',
        relationshipType: 'unknown',
        relationship_type: 'unknown',
        conversationHistory: buildConversationHistory(nextMessages),
        recentMessages: buildConversationHistory(nextMessages),
      };

      const response = await emyApi.functions.invoke('emyChat', payload);
      const responseText = getMessageText(response?.data) || 'Estou aqui. Me pergunta de novo de um jeitinho diferente?';
      const assistantMessage = {
        id: `mascot_assistant_${Date.now()}`,
        role: 'assistant',
        content: responseText,
        mode: response?.data?.resolvedMode || 'mind',
      };

      setMessages((current) => [...current, assistantMessage]);
      setAnswer(responseText);
      setState('answer');
    } catch {
      setError('Não consegui responder agora. Tenta de novo em instantes.');
      setState('input');
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isAuthenticated, messages, question, state, user?.id]);

  const handleInputKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeToPassive();
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendQuestion();
    }
  };

  const handleCharacterPointerDown = async (event) => {
    if (event.button !== 0 || event.target?.closest?.('[data-mascot-interactive="true"]')) return;
    await api?.getCurrentWindow?.().startDragging().catch(() => {});
  };

  const handleCharacterClick = () => {
    if (dragMovedRef.current || state === 'processing') return;
    openInput();
  };

  return (
    <div ref={rootRef} className="emy-desktop-mascot-root">
      <AnimatePresence mode="wait">
        {visiblePanel && (
          <motion.div
            key={state}
            data-mascot-interactive="true"
            className="emy-mascot-panel"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={state === 'answer' ? closeToPassive : undefined}
          >
            {state === 'input' && (
              <>
                <textarea
                  ref={inputRef}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Pergunte para a Emy..."
                  rows={1}
                  className="emy-mascot-input"
                />
                <button className="emy-mascot-send" type="button" aria-label="Enviar" onClick={sendQuestion}>
                  <Send size={17} />
                </button>
                <button className="emy-mascot-close" type="button" aria-label="Fechar" onClick={closeToPassive}>
                  <X size={15} />
                </button>
                {error && <p className="emy-mascot-error">{error}</p>}
              </>
            )}

            {state === 'processing' && (
              <div className="emy-mascot-processing" aria-label="Emy pensando">
                <Loader2 size={17} className="emy-mascot-spin" />
                <span>...</span>
              </div>
            )}

            {state === 'answer' && (
              <p className="emy-mascot-answer">{answer}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="emy-mascot-character"
        onPointerDown={handleCharacterPointerDown}
        onClick={handleCharacterClick}
      >
        <EmyLive2DCharacter
          emyMode="mind"
          poseState={poseState}
          visualState={state === 'processing' ? 'thinking' : 'idle'}
          speaking={isSpeakingAnswer}
          bodyInteractEnabled
          externalLookTarget={lookTarget}
          layoutModeOverride="desktop"
          className="emy-mascot-live2d"
          style={{
            width: 360,
            height: 520,
            left: 35,
            bottom: 0,
          }}
        />
      </div>
    </div>
  );
}

export default function DesktopMascotApp() {
  return (
    <AuthProvider>
      <DesktopMascotInner />
    </AuthProvider>
  );
}
