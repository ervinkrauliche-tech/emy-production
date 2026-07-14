import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ShieldCheck, FileText } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

const TERMS_SECTIONS = [
  {
    title: 'Introdução',
    content:
      'A Emy é uma assistente baseada em inteligência artificial voltada para apoio em comunicação e relacionamentos interpessoais. Ao utilizar este aplicativo, você concorda com os termos e condições descritos neste documento.',
  },
  {
    title: 'Uso do Aplicativo',
    content:
      'O uso da Emy deve ser feito de forma ética, respeitosa e em conformidade com a legislação vigente. Sua conta é pessoal e intransferível.',
  },
  {
    title: 'Limitações da IA',
    content:
      'As respostas fornecidas pela Emy são sugestões geradas por inteligência artificial e não substituem aconselhamento profissional psicológico, médico, jurídico ou financeiro.',
  },
  {
    title: 'Responsabilidade',
    content:
      'O usuário é responsável pelas decisões tomadas com base nas sugestões da Emy. Não garantimos resultados específicos em relacionamentos ou situações interpessoais.',
  },
  {
    title: 'Assinaturas e Pagamentos',
    content:
      'A Emy pode oferecer planos gratuitos e pagos. Assinaturas são cobradas conforme o plano escolhido e podem ser canceladas conforme as regras da plataforma de pagamento utilizada.',
  },
];

const PRIVACY_SECTIONS = [
  {
    title: 'Introdução',
    content:
      'A sua privacidade é importante para nós. Esta Política de Privacidade explica como a Emy coleta, usa, armazena e protege suas informações.',
  },
  {
    title: 'Informações que coletamos',
    content:
      'Podemos coletar informações fornecidas por você, como nome, e-mail e mensagens enviadas no chat. Também podemos coletar dados básicos de uso do aplicativo para melhorar a experiência.',
  },
  {
    title: 'Como usamos suas informações',
    content:
      'Usamos seus dados para fornecer respostas personalizadas, manter sua conta, melhorar o aplicativo, prevenir abusos e oferecer suporte ao usuário.',
  },
  {
    title: 'Uso de Inteligência Artificial',
    content:
      'A Emy utiliza tecnologia de inteligência artificial para gerar respostas com base nas mensagens enviadas. As mensagens podem ser processadas por serviços de IA para funcionamento do aplicativo.',
  },
  {
    title: 'Compartilhamento de dados',
    content:
      'Não vendemos seus dados pessoais. Podemos compartilhar informações apenas com provedores necessários para operar o aplicativo, cumprir obrigações legais ou proteger a segurança da plataforma.',
  },
  {
    title: 'Armazenamento e segurança',
    content:
      'Adotamos medidas para proteger suas informações contra acesso não autorizado, perda, uso indevido ou alteração indevida.',
  },
  {
    title: 'Seus direitos',
    content:
      'Você pode solicitar atualização, correção ou exclusão dos seus dados entrando em contato pelo e-mail de suporte ou usando as opções disponíveis dentro do aplicativo.',
  },
  {
    title: 'Exclusão de Conta',
    content:
      'A Emy permite que usuários solicitem a exclusão da conta e dos dados associados ao app.\n\nA solicitação pode ser feita diretamente pelo aplicativo em: Configurações > Conta > Solicitar exclusão da conta.\n\nAo confirmar a solicitação, as conversas salvas no app serão removidas e a solicitação de exclusão será registrada.\n\nApós a solicitação, poderemos remover ou anonimizar dados associados à conta, incluindo conversas salvas, dados de perfil, histórico de uso, preferências e informações relacionadas a plano, créditos e limites de uso.\n\nAlguns dados podem ser mantidos temporariamente quando necessário para cumprir obrigações legais, fiscais, antifraude, segurança, suporte ou resolução de disputas.\n\nA solicitação será analisada e processada em até 30 dias.\n\nCaso o usuário não consiga acessar a conta pelo app, também poderá solicitar a exclusão pelo e-mail: suporte@useemy.com, informando o e-mail usado na conta Emy.\n\nA exclusão da conta pode remover permanentemente conversas, histórico e preferências dentro da Emy. Essa ação pode não ser reversível.',
  },
  {
    title: 'Contato',
    content:
      'Em caso de dúvidas sobre esta Política de Privacidade, exclusão de conta ou uso de dados, entre em contato pelo e-mail: suporte@useemy.com',
  },
];

export default function TermosDeUso() {
  const navigate = useNavigate();
  const location = useLocation();

  const isPrivacy = location.pathname.toLowerCase().includes('privacy');
  const pageTitle = isPrivacy ? 'Política de Privacidade' : 'Termos de Uso';
  const subtitle = isPrivacy
    ? 'Como seus dados são usados e protegidos pela Emy.'
    : 'Regras essenciais para usar a Emy com segurança.';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;
  const Icon = isPrivacy ? ShieldCheck : FileText;

  return (
    <div
      className="fixed inset-0 flex flex-col overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse at 50% -10%, rgba(122,62,255,0.16), transparent 45%), #0B0B0F',
      }}
    >
      <div
  className="flex items-center gap-3 px-5 pb-4 flex-shrink-0"
        style={{
          paddingTop: 'calc(20px + env(safe-area-inset-top))',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          background: 'rgba(11,11,15,0.82)',
          backdropFilter: 'blur(14px)',
        }}
      >
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => navigate('/')}
aria-label="Voltar"
          className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
          style={{
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <ArrowLeft className="w-4 h-4" style={{ color: '#A0A6B0' }} />
        </motion.button>

        <div>
          <h1 className="text-[17px] font-semibold text-white">{pageTitle}</h1>
          <p className="text-[12px] mt-0.5" style={{ color: 'rgba(255,255,255,0.38)' }}>
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        <div className="px-5 pt-7 pb-7 mx-auto w-full max-w-[820px]">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-[28px] p-5 mb-5"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.055), rgba(255,255,255,0.025))',
              border: '1px solid rgba(212,175,55,0.18)',
              boxShadow: '0 18px 60px rgba(0,0,0,0.32)',
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center"
                style={{
                  background: 'rgba(212,175,55,0.12)',
                  border: '1px solid rgba(212,175,55,0.24)',
                }}
              >
                <Icon className="w-5 h-5" style={{ color: '#D4AF37' }} />
              </div>

              <div>
                <h2 className="text-[20px] font-bold text-white">{pageTitle}</h2>
                <p className="text-[13px] mt-1" style={{ color: 'rgba(200,205,216,0.62)' }}>
                  Última atualização: abril de 2026
                </p>
              </div>
            </div>
          </motion.div>

          <div
            className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl mb-5"
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(255,255,255,0.07)',
              boxShadow: '0 8px 26px rgba(0,0,0,0.14)',
            }}
          >
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/terms')}
              className="py-3 rounded-xl text-[13px] font-semibold"
              style={{
                background: !isPrivacy
                  ? 'linear-gradient(135deg, rgba(122,62,255,0.35), rgba(90,40,200,0.22))'
                  : 'transparent',
                color: !isPrivacy ? '#F5F5F7' : 'rgba(255,255,255,0.45)',
                boxShadow: !isPrivacy ? '0 8px 22px rgba(122,62,255,0.16)' : 'none',
              }}
            >
              Termos de Uso
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/privacy')}
              className="py-3 rounded-xl text-[13px] font-semibold"
              style={{
                background: isPrivacy
                  ? 'linear-gradient(135deg, rgba(122,62,255,0.35), rgba(90,40,200,0.22))'
                  : 'transparent',
                color: isPrivacy ? '#F5F5F7' : 'rgba(255,255,255,0.45)',
                boxShadow: isPrivacy ? '0 8px 22px rgba(122,62,255,0.16)' : 'none',
              }}
            >
              Privacidade
            </motion.button>
          </div>

          <div className="flex flex-col gap-4">
            {sections.map((section, i) => (
              <motion.div
                key={section.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.045, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-[22px] p-5"
                style={{
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  boxShadow: '0 8px 26px rgba(0,0,0,0.18)',
                }}
              >
                <h3 className="text-[15px] font-semibold mb-2.5" style={{ color: '#F5F5F7' }}>
                  {section.title}
                </h3>

                <p
                  className="text-[14px] whitespace-pre-line"
                  style={{
                    color: 'rgba(200,205,216,0.70)',
                    lineHeight: 1.75,
                  }}
                >
                  {section.content}
                </p>
              </motion.div>
            ))}
          </div>

          <div className="pt-6 pb-10">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/')}
aria-label="Voltar"
              className="w-full py-4 rounded-2xl text-[15px] font-semibold"
              style={{
                background: 'linear-gradient(135deg, #7A3EFF 0%, #5B21B6 100%)',
                color: '#ffffff',
                boxShadow: '0 8px 34px rgba(122,62,255,0.38)',
                border: '1px solid rgba(167,139,250,0.24)',
              }}
            >
              Voltar para Emy
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}