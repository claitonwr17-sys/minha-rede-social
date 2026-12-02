"use client";

import { useRouter } from "next/navigation";

export default function PoliticaDePrivacidade() {
  const router = useRouter();

  const secoes = [
    {
      titulo: "1. Introdução",
      texto: `Esta Política de Privacidade descreve o tratamento de dados pessoais no Conrad IA, rede social disponível em conradbr.com. O responsável pela plataforma pode ser contatado pelo e-mail contato@conradbr.com. Esta versão está em revisão para o lançamento oficial.`,
    },
    {
      titulo: "2. Cadastro e perfil",
      texto: `Para criar uma conta, o usuário informa e-mail e senha. A plataforma registra identificadores de conta e a data de criação. O perfil pode conter nome, nome de usuário, biografia, foto de perfil e foto de capa. Esses dados permitem identificar a conta, autenticar o usuário e disponibilizar o perfil. Informações de perfil exibidas na plataforma podem ser vistas por outros usuários.`,
    },
    {
      titulo: "3. Publicações e interações",
      texto: `São tratados textos, imagens, vídeos, comentários, reações e informações associadas a essas atividades. Conteúdos publicados em áreas públicas podem ser visualizados por outros usuários. Evite publicar dados pessoais de terceiros sem autorização ou outra justificativa legal, bem como informações sensíveis desnecessárias.`,
    },
    {
      titulo: "4. Amizades e mensagens privadas",
      texto: `A plataforma registra solicitações de amizade, seus estados e vínculos entre contas. Para disponibilizar conversas privadas, são tratados o conteúdo das mensagens, identificadores de remetente e destinatário, datas de envio e estados de leitura. A funcionalidade destina-se à comunicação entre os participantes da conversa, e não à publicação no feed. Não se afirma que exista criptografia de ponta a ponta. O tratamento técnico e eventual acesso autorizado devem respeitar a finalidade do serviço, a segurança e a legislação aplicável.`,
    },
    {
      titulo: "5. Inteligência artificial",
      texto: `O Conrad IA utiliza recursos automatizados para analisar conteúdos enviados para análise, incluindo textos, imagens e vídeos. Conforme o recurso, o conteúdo pode ser encaminhado ao Google Cloud e ao Gemini e os resultados podem ser armazenados ou apresentados na plataforma. As interpretações podem conter erros e não constituem diagnósticos nem avaliações definitivas de pessoas. Evite enviar informações sensíveis ou de terceiros sem necessidade. O usuário pode solicitar esclarecimentos sobre o tratamento e, quando cabível, revisão de decisões exclusivamente automatizadas que afetem seus interesses.`,
    },
    {
      titulo: "6. Finalidades e bases legais",
      texto: `Os dados são utilizados para disponibilizar contas, perfis, publicações, amizades, mensagens, análises solicitadas e atendimento. A execução do serviço solicitado pode fundamentar tratamentos necessários à relação com o usuário; obrigações legais e o exercício regular de direitos podem fundamentar outros tratamentos. O legítimo interesse, quando aplicável, exige avaliação da necessidade e dos direitos dos titulares. Quando o consentimento for a base adequada, deverá ser obtido e poderá ser revogado. A base aplicável deve ser determinada para cada tratamento, observadas as regras específicas sobre dados sensíveis e menores de idade.`,
    },
    {
      titulo: "7. Serviços externos e transferências internacionais",
      texto: `A infraestrutura utiliza Xano para dados e APIs, Cloudinary para mídias, Vercel para hospedagem do site, Cloudflare para serviços de domínio e integração, Google Cloud e Gemini para análises e Zoho Mail para atendimento por e-mail. Conforme a finalidade, esses serviços podem processar dados pessoais. Também pode haver compartilhamento exigido por lei ou ordem válida de autoridade competente. O processamento pode ocorrer fora do Brasil. As transferências internacionais devem observar os mecanismos previstos na LGPD e na regulamentação aplicável; as condições efetivas dos fornecedores ainda estão em revisão.`,
    },
    {
      titulo: "8. Segurança das informações",
      texto: `A plataforma utiliza autenticação de contas e busca adotar controles de acesso e medidas de segurança proporcionais aos riscos. Nenhum serviço conectado à internet oferece segurança absoluta. Em caso de incidente envolvendo dados pessoais, serão observadas as obrigações legais de avaliação e comunicação aplicáveis. Proteja sua senha e comunique suspeitas de acesso indevido ao canal oficial.`,
    },
    {
      titulo: "9. Conservação e exclusão de dados",
      texto: `A conservação deve limitar-se ao período necessário às finalidades do tratamento, ressalvadas obrigações legais, exercício de direitos e outras hipóteses legais de conservação. Solicitações de exclusão podem ser enviadas ao canal oficial. Os prazos específicos e os procedimentos de exclusão de dados, mídias, mensagens, registros técnicos e cópias de segurança ainda precisam ser validados antes do lançamento.`,
    },
    {
      titulo: "10. Cookies e armazenamento no navegador",
      texto: `A plataforma utiliza recursos de armazenamento local do navegador para manter informações de autenticação e sessão. Serviços de infraestrutura podem utilizar outros mecanismos técnicos. A identificação de cookies e tecnologias adicionais, suas finalidades e eventuais escolhas do usuário deverá ser confirmada na revisão final.`,
    },
    {
      titulo: "11. Direitos dos titulares",
      texto: `Nos termos da LGPD, o titular pode solicitar confirmação de tratamento, acesso, correção, portabilidade quando regulamentada, informações sobre compartilhamento, anonimização, bloqueio ou eliminação de dados inadequados ou excessivos, eliminação de dados tratados com consentimento quando cabível, informação sobre a possibilidade de negar consentimento e suas consequências, revogação do consentimento e oposição a tratamento irregular. Também pode apresentar petição à autoridade competente e solicitar revisão de decisões automatizadas nas hipóteses legais. Solicitações podem ser enviadas a contato@conradbr.com; poderá ser necessária verificação proporcional da identidade.`,
    },
    {
      titulo: "12. Crianças e adolescentes",
      texto: `O tratamento de dados de crianças e adolescentes deve observar seu melhor interesse e as normas específicas de proteção aplicáveis. A política de idade mínima e os mecanismos de proteção e verificação de idade ainda estão em definição para o lançamento. Esta versão não estabelece autorização irrestrita de cadastro de menores.`,
    },
    {
      titulo: "13. Alterações desta política",
      texto: `Esta política poderá ser atualizada para refletir alterações das funcionalidades, dos fornecedores, das práticas de tratamento e da legislação. A versão atualizada será disponibilizada nesta página, com a respectiva data.`,
    },
    {
      titulo: "14. Contato sobre dados pessoais",
      texto: `Para dúvidas sobre privacidade, solicitações de direitos ou comunicações de segurança, utilize o e-mail oficial contato@conradbr.com. A identificação completa do controlador e a definição do encarregado, quando exigível, serão confirmadas na revisão anterior ao lançamento.`,
    },
  ];

  return (
    <main className="privacidade-pagina" style={styles.pagina}>
      <header className="privacidade-cabecalho" style={styles.cabecalho}>
        <div className="privacidade-marca" style={styles.marca}>
          <img src="/logo/logo-simbolo.png" alt="Logo Conrad IA"
            style={{ width: 38, height: 38, objectFit: "contain" }} />
          <span>Conrad IA</span>
        </div>
        <button type="button" className="privacidade-voltar" style={styles.botaoVoltar}
          onClick={() => router.back()}>
          ← Voltar ao site
        </button>
      </header>

      <div className="privacidade-conteudo" style={styles.conteudo}>
        <div className="privacidade-introducao" style={styles.introducao}>
          <div style={styles.etiqueta}>PRIVACIDADE E PROTEÇÃO DE DADOS</div>
          <h1 className="privacidade-titulo" style={styles.titulo}>Política de Privacidade</h1>
          <p className="privacidade-subtitulo" style={styles.subtitulo}>
            Saiba como o Conrad IA trata informações
            relacionadas à sua conta, às publicações e
            às funcionalidades de inteligência artificial.
          </p>
          <p style={styles.data}>Versão revisada preliminar — 2 de dezembro de 2026</p>
        </div>

        <div className="privacidade-aviso" style={styles.aviso}>
          <strong>Documento em preparação.</strong>{" "}
          O canal de contato já está disponível. Antes do lançamento,
          esta política será revisada quanto à identificação do controlador,
          às regras de idade, à retenção, à segurança e às práticas efetivas
          de tratamento e transferência de dados.
        </div>

        <div className="privacidade-secoes" style={styles.secoes}>
          {secoes.map((secao, indice) => (
            <section key={indice} className="privacidade-secao" style={styles.secao}>
              <h2 className="privacidade-titulo-secao" style={styles.tituloSecao}>{secao.titulo}</h2>
              <p className="privacidade-texto-secao" style={styles.textoSecao}>{secao.texto}</p>
            </section>
          ))}
        </div>

        <footer className="privacidade-rodape" style={styles.rodape}>
          <strong>Conrad IA</strong>
          <p>Privacidade, transparência e responsabilidade
            no uso da inteligência artificial.</p>
          <button type="button" className="privacidade-voltar-rodape" style={styles.botaoRodape}
            onClick={() => router.back()}>
            Voltar ao site
          </button>
        </footer>
      </div>
      <style>{`
        @media (max-width: 767px) {
          .privacidade-pagina { overflow-wrap: anywhere; }
          .privacidade-cabecalho {
            padding: 12px !important;
            gap: 10px !important;
            background: #fff;
            border-bottom: 1px solid #ddd;
          }
          .privacidade-marca { gap: 8px !important; font-size: 18px !important; }
          .privacidade-marca img { width: 40px !important; height: 40px !important; flex-shrink: 0; }
          .privacidade-voltar { min-height: 44px; padding: 10px 12px !important; }
          .privacidade-conteudo { padding: 24px 12px 32px !important; box-sizing: border-box; }
          .privacidade-introducao { margin-bottom: 24px !important; }
          .privacidade-titulo { font-size: 30px !important; font-weight: 700; }
          .privacidade-subtitulo { font-size: 16px !important; line-height: 1.6 !important; }
          .privacidade-aviso { padding: 14px !important; }
          .privacidade-secoes { padding: 0 16px !important; }
          .privacidade-secao { padding: 20px 0 !important; }
          .privacidade-titulo-secao { font-size: 19px !important; line-height: 1.4; }
          .privacidade-texto-secao { font-size: 16px !important; line-height: 1.7 !important; white-space: normal !important; }
          .privacidade-rodape { padding: 28px 0 !important; }
          .privacidade-voltar-rodape { width: 100%; min-height: 44px; }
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
  simbolo: {
    width: 38,
    height: 38,
    backgroundColor: "#155eef",
    color: "#ffffff",
    borderRadius: 10,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontWeight: 900,
    fontSize: 23,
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
  introducao: { marginBottom: 30 },
  etiqueta: {
    color: "#155eef", fontSize: 12, fontWeight: 800,
    letterSpacing: 1.2, marginBottom: 16,
  },
  titulo: {
    fontSize: "clamp(30px, 5vw, 46px)", lineHeight: 1.2,
    letterSpacing: -1, margin: "0 0 18px",
  },
  subtitulo: {
    fontSize: 17, color: "#536174", lineHeight: 1.8, marginBottom: 18,
  },
  data: { fontSize: 13, color: "#758195" },
  aviso: {
    padding: 20, backgroundColor: "#fff8e8", border: "1px solid #f0dca7",
    borderRadius: 12, color: "#665122", fontSize: 14, lineHeight: 1.8,
    marginBottom: 24,
  },
  secoes: {
    backgroundColor: "#ffffff", border: "1px solid #e6eaf0",
    borderRadius: 16, padding: "10px 28px",
  },
  secao: { padding: "25px 0", borderBottom: "1px solid #edf0f4" },
  tituloSecao: { fontSize: 20, fontWeight: 750, margin: "0 0 13px" },
  textoSecao: {
    fontSize: 15, lineHeight: 1.9, color: "#4c596b", margin: 0,
    whiteSpace: "pre-line",
  },
  rodape: {
    textAlign: "center", padding: "40px 15px", color: "#536174", fontSize: 14,
  },
  botaoRodape: {
    marginTop: 12, padding: "12px 22px", backgroundColor: "#172033",
    color: "#ffffff", border: "none", borderRadius: 9,
    cursor: "pointer", fontWeight: 700,
  },
};
