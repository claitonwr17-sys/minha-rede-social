"use client";

import { useRouter } from "next/navigation";

export default function TermosDeUso() {
  const router = useRouter();

  const secoes = [
    {
      titulo: "1. Apresentação",
      texto: `Bem-vindo ao Conrad IA, rede social disponível em conradbr.com. Estes Termos descrevem as condições de utilização das contas, publicações, interações, amizades, mensagens privadas e recursos de inteligência artificial. Esta versão está em revisão para o lançamento oficial. O uso da plataforma deve respeitar a legislação aplicável.`,
    },
    {
      titulo: "2. Cadastro e responsabilidade pela conta",
      texto: `Para criar uma conta, o usuário informa e-mail e senha. Os dados do perfil podem incluir nome, nome de usuário, biografia e fotografias. Forneça informações corretas, mantenha suas credenciais em segurança e não utilize contas de terceiros sem autorização. Comunique suspeitas de acesso indevido a contato@conradbr.com. A política de idade mínima e os mecanismos de verificação ainda serão definidos antes do lançamento.`,
    },
    {
      titulo: "3. Publicações e conteúdos",
      texto: `O usuário pode publicar textos, imagens e vídeos, comentar e reagir a publicações. É responsável pelo conteúdo que compartilha, observada a legislação, e deve possuir os direitos ou autorizações necessários. Conteúdos publicados em áreas públicas podem ser visualizados por outros usuários. Evite divulgar informações pessoais ou sensíveis desnecessárias.`,
    },
    {
      titulo: "4. Amizades e mensagens privadas",
      texto: `A plataforma permite enviar, aceitar e recusar solicitações de amizade e trocar mensagens privadas entre amigos, conforme as regras do serviço. Respeite a decisão de outros usuários de não interagir. Não utilize mensagens para assediar, ameaçar, aplicar golpes ou enviar comunicações abusivas. Não divulgue conversas privadas de terceiros sem autorização ou fundamento legal adequado. O funcionamento e o tratamento de dados dessas funcionalidades são descritos na Política de Privacidade; não se promete criptografia de ponta a ponta.`,
    },
    {
      titulo: "5. Regras de convivência",
      texto: `Respeite os demais participantes. Não são permitidos assédio, perseguição, ameaças, discriminação, incentivo à violência, fraudes, golpes ou divulgação indevida de dados pessoais. Essas regras se aplicam às publicações, comentários, perfis e mensagens privadas.`,
    },
    {
      titulo: "6. Conteúdos proibidos",
      texto: `É proibido publicar ou compartilhar materiais de exploração sexual infantil, conteúdos ilícitos, ameaças criminosas, fraudes, imagens íntimas divulgadas sem autorização e materiais que violem direitos de terceiros. Também são vedados conteúdos que contrariem as regras de convivência. A plataforma deverá observar as obrigações legais de proteção e remoção aplicáveis.`,
    },
    {
      titulo: "7. Inteligência artificial",
      texto: `O Conrad IA oferece análises automatizadas de textos, imagens e vídeos. Conforme a funcionalidade, conteúdos podem ser processados por serviços externos, incluindo Google Cloud e Gemini. Resultados podem conter erros, vieses e limitações; não constituem diagnósticos, avaliações definitivas ou aconselhamento profissional. O usuário deve avaliar criticamente os resultados e decidir de forma responsável sobre suas publicações. Não utilize a IA para prejudicar terceiros ou contornar as regras da plataforma.`,
    },
    {
      titulo: "8. Direitos autorais e de imagem",
      texto: `O usuário deve respeitar direitos autorais, de imagem e outros direitos de terceiros. O envio de conteúdo não transfere sua propriedade ao Conrad IA. O usuário permite o processamento técnico necessário para armazenar, disponibilizar e executar as funcionalidades solicitadas, limitado a essas finalidades e à legislação aplicável. Solicitações relacionadas a violações de direitos podem ser encaminhadas ao canal oficial.`,
    },
    {
      titulo: "9. Uso indevido da plataforma",
      texto: `Não tente acessar contas ou dados sem autorização, explorar falhas de segurança, distribuir códigos maliciosos, falsificar identidades, manipular interações fraudulentamente ou utilizar mecanismos automatizados para prejudicar o serviço. Comunique vulnerabilidades de forma responsável ao canal oficial, sem explorar ou divulgar dados de terceiros.`,
    },
    {
      titulo: "10. Moderação e denúncias",
      texto: `Suspeitas de violação destes Termos podem ser comunicadas a contato@conradbr.com, indicando o conteúdo ou a conta envolvida e uma descrição do problema, sem encaminhar materiais ilícitos. A plataforma deverá avaliar as comunicações e cumprir as obrigações legais aplicáveis, podendo restringir conteúdos ou contas conforme o caso, com medidas proporcionais e possibilidade de contestação quando cabível. Os fluxos de denúncia, moderação, recurso e proteção ainda devem ser validados antes do lançamento. Não se afirma que exista monitoramento integral das publicações ou conversas.`,
    },
    {
      titulo: "11. Proteção de crianças e adolescentes",
      texto: `O Conrad IA deverá observar as normas de proteção de crianças e adolescentes no ambiente digital, incluindo a Lei nº 15.211/2025 e a regulamentação aplicável. A idade mínima, os mecanismos de aferição de idade e as medidas de proteção, supervisão e segurança exigíveis ainda estão em definição. Esta versão preliminar não autoriza irrestritamente o cadastro de menores. Essas definições e as medidas técnicas necessárias deverão ser concluídas antes do lançamento.`,
    },
    {
      titulo: "12. Disponibilidade e encerramento de conta",
      texto: `A plataforma está em desenvolvimento e pode apresentar interrupções, limitações técnicas e alterações de funcionalidades. Não há garantia de disponibilidade ininterrupta. Solicitações de encerramento de conta podem ser encaminhadas ao canal oficial, observada a Política de Privacidade e a legislação. Os procedimentos de encerramento e exclusão ainda precisam de validação. Nenhuma disposição limita direitos obrigatórios dos usuários.`,
    },
    {
      titulo: "13. Privacidade e proteção de dados",
      texto: `O tratamento de dados pessoais é descrito na Política de Privacidade do Conrad IA, incluindo dados de cadastro, perfil, publicações, amizades, mensagens e análises automatizadas. Consulte esse documento para conhecer as finalidades, os serviços externos e os direitos dos titulares. Dúvidas e solicitações podem ser encaminhadas a contato@conradbr.com.`,
    },
    {
      titulo: "14. Responsabilidades e legislação aplicável",
      texto: `Cada usuário é responsável por sua conduta e pelos conteúdos que publica, nos limites da legislação. O Conrad IA não garante a exatidão de conteúdos de terceiros ou de análises automatizadas. Nenhuma disposição exclui responsabilidades ou direitos que não possam ser afastados por lei. Aplicam-se as normas brasileiras pertinentes, inclusive as de proteção de dados, direitos dos consumidores quando aplicáveis e proteção no ambiente digital.`,
    },
    {
      titulo: "15. Alterações nos Termos de Uso",
      texto: `Os Termos poderão ser atualizados para acompanhar mudanças nas funcionalidades, nas regras e na legislação. A versão atualizada será disponibilizada nesta página com a respectiva data. Alterações relevantes deverão ser comunicadas de forma adequada, observadas as exigências legais. A forma de apresentação e aceite dos Termos no cadastro ainda deve ser validada antes do lançamento.`,
    },
    {
      titulo: "16. Contato oficial",
      texto: `Para dúvidas, suporte, denúncias, solicitações e comunicações relacionadas ao Conrad IA, utilize contato@conradbr.com. A identificação completa do responsável pela plataforma e os procedimentos de atendimento serão confirmados na revisão anterior ao lançamento.`,
    },
  ];

  return (
    <main className="termos-pagina" style={styles.pagina}>
      <header className="termos-cabecalho" style={styles.cabecalho}>
        <div className="termos-marca" style={styles.marca}>
          <img
            src="/logo/logo-simbolo.png"
            alt="Logo Conrad IA"
            style={{
              width: 38,
              height: 38,
              objectFit: "contain",
            }}
          />
          <span>Conrad IA</span>
        </div>

        <button
          type="button"
          className="termos-voltar" style={styles.botaoVoltar}
          onClick={() => router.back()}
        >
          ← Voltar ao site
        </button>
      </header>

      <div className="termos-conteudo" style={styles.conteudo}>
        <div className="termos-introducao" style={styles.introducao}>
          <div style={styles.etiqueta}>
            REGRAS E CONDIÇÕES DE UTILIZAÇÃO
          </div>

          <h1 className="termos-titulo" style={styles.titulo}>
            Termos de Uso
          </h1>

          <p className="termos-subtitulo" style={styles.subtitulo}>
            Conheça as regras para utilizar o Conrad IA,
            publicar conteúdos, interagir com outros
            usuários e utilizar os recursos de
            inteligência artificial.
          </p>

          <p style={styles.data}>
            Versão preliminar revisada — 2 de dezembro de 2026
          </p>
        </div>

        <div className="termos-aviso" style={styles.aviso}>
          <strong>Documento em preparação.</strong>{" "}
          Estes Termos ainda precisam de revisão antes do lançamento oficial, especialmente quanto à identificação do responsável, idade mínima, proteção de menores, moderação, aceite e encerramento de contas.
        </div>

        <div className="termos-secoes" style={styles.secoes}>
          {secoes.map((secao, indice) => (
            <section key={indice} className="termos-secao" style={styles.secao}>
              <h2 className="termos-titulo-secao" style={styles.tituloSecao}>
                {secao.titulo}
              </h2>

              <p className="termos-texto-secao" style={styles.textoSecao}>
                {secao.texto}
              </p>
            </section>
          ))}

          <section className="termos-secao" style={styles.secaoFinal}>
            <h2 className="termos-titulo-secao" style={styles.tituloSecao}>
              Política de Privacidade
            </h2>

            <p className="termos-texto-secao" style={styles.textoSecao}>
              Para saber como seus dados pessoais são
              tratados, consulte nossa Política de
              Privacidade.
            </p>

            <button
              type="button"
              className="termos-botao-politica" style={styles.botaoPolitica}
              onClick={() =>
                router.push("/politica-de-privacidade")
              }
            >
              🔒 Consultar Política de Privacidade
            </button>
          </section>
        </div>

        <footer className="termos-rodape" style={styles.rodape}>
          <strong>Conrad IA</strong>

          <p>
            Uma rede social com inteligência artificial
            e compromisso com o uso responsável
            da tecnologia.
          </p>

          <button
            type="button"
            className="termos-voltar-rodape" style={styles.botaoRodape}
            onClick={() => router.back()}
          >
            Voltar ao site
          </button>
        </footer>
      </div>
    <style>{`
        @media (max-width: 767px) {
          .termos-pagina { overflow-wrap: anywhere; }
          .termos-cabecalho {
            padding: 12px !important;
            gap: 10px !important;
            background: #fff;
            border-bottom: 1px solid #ddd;
          }
          .termos-marca { gap: 8px !important; font-size: 18px !important; }
          .termos-marca img { width: 40px !important; height: 40px !important; flex-shrink: 0; }
          .termos-voltar { min-height: 44px; padding: 10px 12px !important; }
          .termos-conteudo { padding: 24px 12px 32px !important; box-sizing: border-box; }
          .termos-introducao { margin-bottom: 24px !important; }
          .termos-titulo { font-size: 30px !important; font-weight: 700; }
          .termos-subtitulo { font-size: 16px !important; line-height: 1.6 !important; }
          .termos-aviso { padding: 14px !important; }
          .termos-secoes { padding: 0 16px !important; }
          .termos-secao { padding: 20px 0 !important; }
          .termos-titulo-secao { font-size: 19px !important; line-height: 1.4; }
          .termos-texto-secao { font-size: 16px !important; line-height: 1.7 !important; white-space: pre-line !important; }
          .termos-botao-politica { width: 100%; min-height: 44px; overflow-wrap: anywhere; }
          .termos-rodape { padding: 28px 0 !important; }
          .termos-voltar-rodape { width: 100%; min-height: 44px; }
        }
      `}</style>
    </main>
  );
}

const styles = {
  pagina: {
    minHeight: "100vh",
    backgroundColor: "#f8fafc",
    color: "#172033",
    fontFamily: "Arial, Helvetica, sans-serif",
  },
  cabecalho: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "22px 24px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 16,
  },
  marca: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    fontSize: 21,
    fontWeight: 800,
  },
  botaoVoltar: {
    backgroundColor: "#ffffff",
    color: "#172033",
    border: "1px solid #dce2eb",
    padding: "11px 17px",
    borderRadius: 9,
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
  },
  conteudo: {
    maxWidth: 860,
    margin: "0 auto",
    padding: "30px 24px 70px",
  },
  introducao: {
    marginBottom: 30,
  },
  etiqueta: {
    color: "#155eef",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 1.2,
    marginBottom: 16,
  },
  titulo: {
    fontSize: "clamp(30px, 5vw, 46px)",
    lineHeight: 1.2,
    letterSpacing: -1,
    margin: "0 0 18px",
  },
  subtitulo: {
    fontSize: 17,
    color: "#536174",
    lineHeight: 1.8,
    marginBottom: 18,
  },
  data: {
    fontSize: 13,
    color: "#758195",
  },
  aviso: {
    padding: 20,
    backgroundColor: "#fff8e8",
    border: "1px solid #f0dca7",
    borderRadius: 12,
    color: "#665122",
    fontSize: 14,
    lineHeight: 1.8,
    marginBottom: 24,
  },
  secoes: {
    backgroundColor: "#ffffff",
    border: "1px solid #e6eaf0",
    borderRadius: 16,
    padding: "10px 28px",
  },
  secao: {
    padding: "25px 0",
    borderBottom: "1px solid #edf0f4",
  },
  secaoFinal: {
    padding: "25px 0",
  },
  tituloSecao: {
    fontSize: 20,
    fontWeight: 750,
    margin: "0 0 13px",
  },
  textoSecao: {
    fontSize: 15,
    lineHeight: 1.9,
    color: "#4c596b",
    margin: 0,
    whiteSpace: "pre-line",
  },
  botaoPolitica: {
    marginTop: 18,
    padding: "12px 18px",
    backgroundColor: "#155eef",
    color: "#ffffff",
    border: "none",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 14,
  },
  rodape: {
    textAlign: "center",
    padding: "40px 15px",
    color: "#536174",
    fontSize: 14,
  },
  botaoRodape: {
    marginTop: 12,
    padding: "12px 22px",
    backgroundColor: "#172033",
    color: "#ffffff",
    border: "none",
    borderRadius: 9,
    cursor: "pointer",
    fontWeight: 700,
  },
};
