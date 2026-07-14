import { useEffect } from 'react';

/**
 * Onboarding removido.
 *
 * Antes este componente mostrava a tela:
 * "quem você quer conquistar?"
 *
 * Agora ele apenas marca o onboarding antigo como concluído
 * e libera o usuário direto para o chat.
 */
export default function OnboardingFlow({ onFinish }) {
  useEffect(() => {
    try {
      // Mantém compatibilidade com qualquer lógica antiga que só verifica
      // se o onboarding já foi concluído.
      localStorage.setItem('emy_target_gender', 'any');
      localStorage.setItem('emy_onboarding_skipped', 'true');
    } catch (_) {}

    onFinish?.({
      gender: 'any',
      skipped: true,
    });
  }, [onFinish]);

  return null;
}
