
"use client";

import "@fontsource/inter";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const XANO_BASE =
  "https://x8ki-letl-twmt.n7.xano.io/api:Pg6r9BN3";

// Rotas existentes do Conrad AI
const itensMenu = [
  {
    id: "home",
    texto: "🏠 Home",
    rota: "/feed",
  },
  {
    id: "ia",
    texto: "IA",
    rota: "/IA",
    logoIA: true,
  },
  {
    id: "imagens",
    texto: "📰 Feed de Imagens",
    rota: "/imagens",
  },
  {
    id: "videos",
    texto: "🎬 Feed de Vídeos",
    rota: "/feed-videos",
  },
  {
    id: "mensagens",
    texto: "💬 Mensagens",
    rota: "/mensagens",
  },
  {
    id: "perfil",
    texto: "👤 Perfil",
    rota: "/perfil",
  },
  {
    id: "privacidade",
    texto: "🔒 Política de Privacidade",
    rota: "/politica-de-privacidade",
  },
  {
    id: "termos",
    texto: "📜 Termos de Uso",
    rota: "/termos-de-uso",
  },
];

function obterUrlImagem(valor) {
  if (!valor) return "";

  if (typeof valor === "string") {
    return valor;
  }

  if (typeof valor === "object") {
    return valor.url || valor.path || "";
  }

  return "";
}

export default function PaginaMensagens() {
  const router = useRouter();

  const [autenticado, setAutenticado] = useState(false);
  const [hoverItem, setHoverItem] = useState("");

  const [busca, setBusca] = useState("");
  const [usuarios, setUsuarios] = useState([]);
  const [pesquisando, setPesquisando] = useState(false);
  const [erroPesquisa, setErroPesquisa] = useState("");
  const [mostrarResultados, setMostrarResultados] =
    useState(false);

  const areaPesquisaRef = useRef(null);

  // Verifica se existe uma sessão de login.
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/");
      return;
    }

    setAutenticado(true);
  }, [router]);

  // Pesquisa de usuários.
  useEffect(() => {
    if (!autenticado) return;

    const termo = busca.trim();

    if (termo.length < 2) {
      setUsuarios([]);
      setPesquisando(false);
      setErroPesquisa("");
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setPesquisando(true);
      setErroPesquisa("");

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Faça login novamente.");
        }

        const url = new URL(
          `${XANO_BASE}/pesquisar_usuarios`
        );

        url.searchParams.set("busca", termo);

        const resposta = await fetch(url.toString(), {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          signal: controller.signal,
          cache: "no-store",
        });

        if (!resposta.ok) {
          throw new Error(
            resposta.status === 429
              ? "O Xano está limitando temporariamente as consultas."
              : `Erro ao pesquisar usuários: ${resposta.status}`
          );
        }

        const dados = await resposta.json();

        if (controller.signal.aborted) return;

        setUsuarios(
          Array.isArray(dados?.usuarios?.items)
            ? dados.usuarios.items
            : []
        );
      } catch (erro) {
        if (controller.signal.aborted) return;

        console.error("Erro ao pesquisar:", erro);

        setUsuarios([]);
        setErroPesquisa(
          erro.message ||
            "Não foi possível pesquisar usuários."
        );
      } finally {
        if (!controller.signal.aborted) {
          setPesquisando(false);
        }
      }
    }, 650);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [busca, autenticado]);

  // Fecha os resultados quando clicar fora da pesquisa.
  useEffect(() => {
    function clicarFora(evento) {
      if (
        areaPesquisaRef.current &&
        !areaPesquisaRef.current.contains(evento.target)
      ) {
        setMostrarResultados(false);
      }
    }

    document.addEventListener("mousedown", clicarFora);

    return () => {
      document.removeEventListener(
        "mousedown",
        clicarFora
      );
    };
  }, []);

  // Botão de sair.
  function logout() {
    localStorage.removeItem("token");
    router.replace("/");
  }

  if (!autenticado) {
    return (
      <div style={styles.carregando}>
        Verificando sessão...
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* BARRA SUPERIOR */}
      <header style={styles.navbar}>
        <button
          type="button"
          onClick={() => router.push("/feed")}
          style={styles.logoArea}
        >
          <img
            src="/logo/logo-simbolo.png"
            alt="Logo do Conrad AI"
            style={styles.logoImage}
          />

          <span style={styles.logoText}>
            Conrad
          </span>
        </button>

        {/* PESQUISA DE USUÁRIOS */}
        <div
          ref={areaPesquisaRef}
          style={styles.searchArea}
        >
          <input
            type="search"
            placeholder="Pesquisar usuários"
            aria-label="Pesquisar usuários"
            autoComplete="off"
            value={busca}
            onChange={(evento) => {
              setBusca(evento.target.value);
              setMostrarResultados(true);
            }}
            onFocus={() => setMostrarResultados(true)}
            onKeyDown={(evento) => {
              if (evento.key === "Escape") {
                setMostrarResultados(false);
              }
            }}
            style={styles.search}
          />

          {mostrarResultados && busca.trim() !== "" && (
            <div style={styles.resultadosPesquisa}>
              {busca.trim().length < 2 ? (
                <div style={styles.avisoPesquisa}>
                  Digite pelo menos 2 caracteres.
                </div>
              ) : pesquisando ? (
                <div style={styles.avisoPesquisa}>
                  Pesquisando...
                </div>
              ) : erroPesquisa ? (
                <div style={styles.erroPesquisa}>
                  {erroPesquisa}
                </div>
              ) : usuarios.length === 0 ? (
                <div style={styles.avisoPesquisa}>
                  Nenhum usuário encontrado.
                </div>
              ) : (
                usuarios.map((usuario) => (
                  <button
                    key={
                      usuario.id ??
                      usuario.users_id
                    }
                    type="button"
                    style={styles.usuarioResultado}
                    onClick={() => {
                      router.push(
                        `/perfil?users_id=${encodeURIComponent(
                          usuario.users_id
                        )}`
                      );
                    }}
                  >
                    {obterUrlImagem(
                      usuario.foto_perfil
                    ) ? (
                      <img
                        src={obterUrlImagem(
                          usuario.foto_perfil
                        )}
                        alt={`Foto de ${
                          usuario.nome || "usuário"
                        }`}
                        style={styles.fotoUsuario}
                      />
                    ) : (
                      <div style={styles.fotoVazia}>
                        👤
                      </div>
                    )}

                    <span style={styles.dadosUsuario}>
                      <strong>
                        {usuario.nome || "Usuário"}
                      </strong>

                      <small style={styles.username}>
                        @
                        {usuario.username ||
                          "sem-username"}
                      </small>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </header>

      {/* MENU LATERAL */}
      <aside style={styles.sidebar}>
        <nav aria-label="Menu do Conrad AI">
          {itensMenu.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                router.push(item.rota)
              }
              onMouseEnter={() =>
                setHoverItem(item.id)
              }
              onMouseLeave={() =>
                setHoverItem("")
              }
              style={{
                ...styles.sidebarItem,
                ...(hoverItem === item.id
                  ? styles.sidebarItemHover
                  : {}),
                ...(item.id === "mensagens"
                  ? styles.sidebarItemAtivo
                  : {}),
              }}
            >
              {item.logoIA ? (
                <span style={styles.itemComLogo}>
                  <img
                    src="/logo/logo-simbolo.png"
                    alt=""
                    style={styles.logoIA}
                  />
                  IA
                </span>
              ) : (
                item.texto
              )}
            </button>
          ))}
        </nav>

        {/* BOTÃO SAIR */}
        <button
          type="button"
          onClick={logout}
          style={styles.logout}
        >
          Sair
        </button>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <main style={styles.content}>
        <div style={styles.mensagensCard}>
          <div style={styles.cardHeader}>
            <h1 style={styles.titulo}>
              💬 Mensagens
            </h1>

            <p style={styles.subtitulo}>
              Converse com seus amigos no Conrad AI.
            </p>
          </div>

          {/* ESTRUTURA DO MENSAGEIRO */}
          <div style={styles.areaMensagens}>
            {/* LISTA DE CONVERSAS */}
            <section style={styles.listaConversas}>
              <h2 style={styles.tituloSecao}>
                Conversas
              </h2>

              <div style={styles.estadoVazioLista}>
                Suas conversas aparecerão aqui.
              </div>
            </section>

            {/* JANELA DE CONVERSA */}
            <section style={styles.areaConversa}>
              <div style={styles.iconeMensagem}>
                💬
              </div>

              <h2 style={styles.tituloConversa}>
                Bem-vindo às mensagens!
              </h2>

              <p style={styles.textoConversa}>
                Aqui você poderá enviar e receber
                mensagens privadas dos seus amigos
                no Conrad AI.
              </p>

              <p style={styles.avisoDesenvolvimento}>
                O sistema de mensagens será conectado
                ao Xano nas próximas etapas.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#f0f2f5",
    fontFamily: "Inter, sans-serif",
    color: "#222",
  },

  carregando: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "Inter, sans-serif",
  },

  navbar: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 20px",
    borderBottom: "1px solid #ddd",
    zIndex: 1000,
    boxSizing: "border-box",
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: 0,
    border: "none",
    background: "transparent",
    fontFamily: "inherit",
    cursor: "pointer",
  },

  logoImage: {
    width: 40,
    height: 40,
    objectFit: "contain",
  },

  logoText: {
    fontWeight: "bold",
    fontSize: 18,
  },

  searchArea: {
    position: "relative",
    width: 250,
    maxWidth: "50vw",
  },

  search: {
    boxSizing: "border-box",
    width: "100%",
    padding: 10,
    borderRadius: 20,
    border: "1px solid #ddd",
    outline: "none",
    backgroundColor: "#fff",
    fontFamily: "inherit",
  },

  resultadosPesquisa: {
    position: "absolute",
    top: "calc(100% + 8px)",
    right: 0,
    width: "min(340px, 90vw)",
    maxHeight: 360,
    overflowY: "auto",
    backgroundColor: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
    zIndex: 1100,
  },

  avisoPesquisa: {
    padding: 15,
    color: "#6b7280",
    fontSize: 14,
  },

  erroPesquisa: {
    padding: 15,
    color: "#b42318",
    fontSize: 14,
  },

  usuarioResultado: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    padding: "11px 14px",
    border: "none",
    borderBottom: "1px solid #eee",
    backgroundColor: "#fff",
    textAlign: "left",
    fontFamily: "inherit",
    cursor: "pointer",
  },

  fotoUsuario: {
    width: 42,
    height: 42,
    borderRadius: "50%",
    objectFit: "cover",
    flexShrink: 0,
  },

  fotoVazia: {
    width: 42,
    height: 42,
    borderRadius: "50%",
    backgroundColor: "#f0f2f5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  dadosUsuario: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
  },

  username: {
    color: "#6b7280",
  },

  sidebar: {
    position: "fixed",
    top: 60,
    left: 0,
    bottom: 0,
    width: 220,
    backgroundColor: "#fff",
    padding: "20px 15px",
    borderRight: "1px solid #ddd",
    boxSizing: "border-box",
    overflowY: "auto",
  },

  sidebarItem: {
    display: "block",
    width: "100%",
    padding: "12px 14px",
    marginBottom: 8,
    border: "none",
    borderRadius: 10,
    backgroundColor: "transparent",
    color: "#333",
    textAlign: "left",
    fontSize: 15,
    fontFamily: "inherit",
    fontWeight: 500,
    cursor: "pointer",
    transition: "all 0.2s ease",
  },

  sidebarItemHover: {
    backgroundColor: "#e7f3ff",
    color: "#1877f2",
  },

  sidebarItemAtivo: {
    backgroundColor: "#e7f3ff",
    color: "#1877f2",
    fontWeight: 700,
  },

  itemComLogo: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  logoIA: {
    width: 24,
    height: 24,
    objectFit: "contain",
  },

  logout: {
    marginTop: 20,
    backgroundColor: "#000",
    color: "#fff",
    border: "none",
    padding: "12px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  content: {
    marginLeft: 240,
    padding: "80px 20px 24px 0",
  },

  mensagensCard: {
    width: "100%",
    maxWidth: 1050,
    minHeight: 570,
    backgroundColor: "#fff",
    borderRadius: 16,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
    overflow: "hidden",
  },

  cardHeader: {
    padding: 24,
    borderBottom: "1px solid #eee",
  },

  titulo: {
    fontSize: 25,
    margin: "0 0 8px",
  },

  subtitulo: {
    margin: 0,
    color: "#666",
    fontSize: 14,
  },

  areaMensagens: {
    display: "grid",
    gridTemplateColumns: "300px minmax(0, 1fr)",
    minHeight: 470,
  },

  listaConversas: {
    padding: 20,
    borderRight: "1px solid #eee",
  },

  tituloSecao: {
    fontSize: 18,
    margin: "0 0 20px",
  },

  estadoVazioLista: {
    color: "#777",
    fontSize: 14,
    lineHeight: 1.6,
  },

  areaConversa: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: 32,
  },

  iconeMensagem: {
    fontSize: 52,
    marginBottom: 16,
  },

  tituloConversa: {
    fontSize: 23,
    margin: "0 0 12px",
  },

  textoConversa: {
    color: "#666",
    fontSize: 15,
    lineHeight: 1.6,
    maxWidth: 350,
  },

  avisoDesenvolvimento: {
    fontSize: 13,
    color: "#777",
    marginTop: 20,
  },
};
