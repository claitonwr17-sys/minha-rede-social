"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const XANO_BASE =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3";
// =====================================================
// CONRAD IA - PESQUISA DE USUÁRIOS
// =====================================================

function PesquisaUsuarios() {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [usuarios, setUsuarios] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [mostrarResultados, setMostrarResultados] = useState(false);

  const areaRef = useRef(null);

  useEffect(() => {
    const termo = busca.trim();

    if (!termo) {
      setUsuarios([]);
      setErro("");
      setCarregando(false);
      return;
    }

    const controller = new AbortController();

    setCarregando(true);
    setUsuarios([]);
    setErro("");

    const timer = setTimeout(async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error(
            "Faça login para pesquisar usuários."
          );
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
        });

        if (!resposta.ok) {
          if (resposta.status === 401) {
            throw new Error(
              "Sua sessão expirou. Faça login novamente."
            );
          }

          throw new Error(
            `Erro ao pesquisar usuários: ${resposta.status}`
          );
        }

        const dados = await resposta.json();

        if (!controller.signal.aborted) {
          setUsuarios(
            Array.isArray(dados?.usuarios?.items)
              ? dados.usuarios.items
              : []
          );
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Erro na pesquisa:", error);
          setUsuarios([]);
          setErro(
            error.message ||
            "Não foi possível pesquisar usuários."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setCarregando(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [busca]);

  useEffect(() => {
    function clicarFora(event) {
      if (
        areaRef.current &&
        !areaRef.current.contains(event.target)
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

  const estilos = {
    area: {
      position: "relative",
      width: 300,
      maxWidth: "100%",
      zIndex: 100,
    },

    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "12px 16px",
      border: "1px solid #ddd",
      borderRadius: 22,
      backgroundColor: "#fff",
      fontSize: 15,
      outline: "none",
    },

    resultados: {
      position: "absolute",
      top: "calc(100% + 8px)",
      right: 0,
      width: "min(350px, 90vw)",
      maxHeight: 350,
      overflowY: "auto",
      backgroundColor: "#fff",
      border: "1px solid #e5e7eb",
      borderRadius: 14,
      boxShadow: "0 8px 25px rgba(0,0,0,0.12)",
      zIndex: 101,
    },

    usuario: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderBottom: "1px solid #f0f0f0",
    },

    foto: {
      width: 44,
      height: 44,
      borderRadius: "50%",
      objectFit: "cover",
      flexShrink: 0,
    },

    semFoto: {
      width: 44,
      height: 44,
      borderRadius: "50%",
      backgroundColor: "#f0f2f5",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },

    dados: {
      display: "flex",
      flexDirection: "column",
      minWidth: 0,
    },

    nome: {
      fontSize: 14,
      fontWeight: "bold",
      overflowWrap: "anywhere",
    },

    username: {
      color: "#777",
      fontSize: 13,
      overflowWrap: "anywhere",
    },

    mensagem: {
      padding: 15,
      fontSize: 14,
      color: "#666",
    },
  };

  return (
    <div ref={areaRef} className="ci-search-area" style={estilos.area}>
      <input
        type="search"
        placeholder="Pesquisar usuários"
        aria-label="Pesquisar usuários"
        autoComplete="off"
        value={busca}
        onChange={(e) => {
          setBusca(e.target.value);
          setMostrarResultados(true);
        }}
        onFocus={() => setMostrarResultados(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setMostrarResultados(false);
          }
        }}
        className="ci-search" style={estilos.input}
      />

      {mostrarResultados && busca.trim() !== "" && (
        <div
          className="ci-results" style={estilos.resultados}
          role="status"
          aria-live="polite"
        >
          {carregando ? (
            <div style={estilos.mensagem}>
              Pesquisando...
            </div>
          ) : erro ? (
            <div
              style={{
                ...estilos.mensagem,
                color: "#b91c1c",
              }}
            >
              {erro}
            </div>
          ) : usuarios.length === 0 ? (
            <div style={estilos.mensagem}>
              Nenhum usuário encontrado.
            </div>
          ) : (
            usuarios.map((usuario) => (
              <div
                key={usuario.id}
                style={{ ...estilos.usuario, cursor: "pointer" }}
                role="link"
                tabIndex={0}
                onClick={() => {
                  router.push(`/perfil?users_id=${usuario.users_id}`);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/perfil?users_id=${usuario.users_id}`);
                  }
                }}
              >
                {usuario.foto_perfil ? (
                  <img
                    src={usuario.foto_perfil}
                    alt={`Foto de ${usuario.nome || "usuário"}`}
                    style={estilos.foto}
                  />
                ) : (
                  <div style={estilos.semFoto}>
                    👤
                  </div>
                )}

                <div style={estilos.dados}>
                  <span style={estilos.nome}>
                    {usuario.nome || "Usuário"}
                  </span>

                  <span style={estilos.username}>
                    @{usuario.username || "sem-username"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
export default function Imagens() {
  const router = useRouter();
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);

  const [mensagensNaoLidas, setMensagensNaoLidas] = useState(0);
  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState(0);

  // Contador geral: uma consulta por vez, somente com a página visível.
  useEffect(() => {
    let ativo = true;
    let timer;
    let controller;
    let emConsulta = false;
    let proximaConsulta = 0;

    async function atualizarContador() {
      if (!ativo || document.hidden || emConsulta) return;
      clearTimeout(timer);
      const espera = proximaConsulta - Date.now();
      if (espera > 0) {
        timer = setTimeout(atualizarContador, espera);
        return;
      }
      const token = localStorage.getItem("token");
      if (!token) {
        setMensagensNaoLidas(0);
        return;
      }
      emConsulta = true;
      controller = new AbortController();
      let intervalo = 45000;
      try {
        const resposta = await fetch(`${XANO_BASE}/contar_mensagens_nao_lidas`, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!ativo || localStorage.getItem("token") !== token) return;
        if (resposta.status === 429) {
          intervalo = 120000;
          const retryAfter = resposta.headers.get("Retry-After");
          if (retryAfter) {
            const segundos = Number(retryAfter);
            const esperaServidor = Number.isFinite(segundos)
              ? segundos * 1000 : Date.parse(retryAfter) - Date.now();
            if (Number.isFinite(esperaServidor)) intervalo = Math.max(intervalo, esperaServidor);
          }
          return;
        }
        if (resposta.status === 401 || resposta.status === 403) {
          setMensagensNaoLidas(0);
          intervalo = 120000;
          return;
        }
        if (!resposta.ok) return;
        const total = await resposta.json();
        if (ativo && localStorage.getItem("token") === token && Number.isInteger(total) && total >= 0) {
          setMensagensNaoLidas(total);
        }
      } catch (erro) {
        if (erro.name !== "AbortError") console.error("Erro no contador de mensagens:", erro);
      } finally {
        emConsulta = false;
        proximaConsulta = Date.now() + intervalo;
        if (ativo && !document.hidden) timer = setTimeout(atualizarContador, intervalo);
      }
    }

    function aoMudarVisibilidade() {
      clearTimeout(timer);
      if (!document.hidden) atualizarContador();
    }
    function aoMudarSessao(evento) {
      if (evento.key === "token" || evento.key === null) {
        setMensagensNaoLidas(0);
        if (!document.hidden) atualizarContador();
      }
    }
    atualizarContador();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("storage", aoMudarSessao);
    return () => {
      ativo = false;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("storage", aoMudarSessao);
    };
  }, []);


  // Contador de solicitações de amizade: uma consulta por vez, somente com a página visível.
  useEffect(() => {
    let ativo = true;
    let timer;
    let controller;
    let emConsulta = false;
    let proximaConsulta = 0;

    async function atualizarSolicitacoes() {
      if (!ativo || document.hidden || emConsulta) return;
      clearTimeout(timer);
      const espera = proximaConsulta - Date.now();
      if (espera > 0) {
        timer = setTimeout(atualizarSolicitacoes, espera);
        return;
      }
      const token = localStorage.getItem("token");
      if (!token) {
        setSolicitacoesPendentes(0);
        return;
      }
      emConsulta = true;
      controller = new AbortController();
      let intervalo = 15000;
      try {
        const resposta = await fetch(`${XANO_BASE}/listar_solicitacoes_recebidas`, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!ativo || localStorage.getItem("token") !== token) return;
        if (resposta.status === 429) {
          intervalo = 120000;
          const retryAfter = resposta.headers.get("Retry-After");
          if (retryAfter) {
            const segundos = Number(retryAfter);
            const esperaServidor = Number.isFinite(segundos)
              ? segundos * 1000 : Date.parse(retryAfter) - Date.now();
            if (Number.isFinite(esperaServidor)) intervalo = Math.max(intervalo, esperaServidor);
          }
          return;
        }
        if (resposta.status === 401 || resposta.status === 403) {
          setSolicitacoesPendentes(0);
          intervalo = 120000;
          return;
        }
        if (!resposta.ok) return;
        const dados = await resposta.json();
        const lista = Array.isArray(dados) ? dados : Array.isArray(dados?.items) ? dados.items : null;
        if (!lista) return;
        const total = lista.length;
        if (ativo && localStorage.getItem("token") === token && Number.isInteger(total) && total >= 0) {
          setSolicitacoesPendentes(total);
        }
      } catch (erro) {
        if (erro.name !== "AbortError") console.error("Erro no contador de solicitações:", erro);
      } finally {
        emConsulta = false;
        proximaConsulta = Date.now() + intervalo;
        if (ativo && !document.hidden) timer = setTimeout(atualizarSolicitacoes, intervalo);
      }
    }

    function aoMudarVisibilidade() {
      clearTimeout(timer);
      if (!document.hidden) atualizarSolicitacoes();
    }
    function aoMudarSessao(evento) {
      if (evento.key === "token" || evento.key === null) {
        setSolicitacoesPendentes(0);
        if (!document.hidden) atualizarSolicitacoes();
      }
    }
    atualizarSolicitacoes();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("storage", aoMudarSessao);
    return () => {
      ativo = false;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("storage", aoMudarSessao);
    };
  }, []);

  const [imagens, setImagens] = useState([]);
  const [imagemComAnaliseAberta, setImagemComAnaliseAberta] = useState(null);
  const [excluindoImagens, setExcluindoImagens] = useState({});
  const exclusoesEmAndamentoRef = useRef(new Set());
  const [novoComentario, setNovoComentario] = useState("");
  const [postSelecionado, setPostSelecionado] = useState(null);
  const [comentariosAberto, setComentariosAberto] = useState(false);
  const [imagemSelecionada, setImagemSelecionada] = useState(null);
  const [enviandoImagem, setEnviandoImagem] = useState(false);
  const [publicandoImagem, setPublicandoImagem] = useState(false);
  const [respostaConradAI, setRespostaConradAI] = useState("");
  const [analiseId, setAnaliseId] = useState(null);
  const [analisandoImagem, setAnalisandoImagem] = useState(false);
  const [perfilAtual, setPerfilAtual] = useState(null);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [erroFeed, setErroFeed] = useState("");

  // =====================================================
  // IDENTIFICAR USUÁRIO AUTENTICADO
  // =====================================================

  function obterToken() {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("token") || "";
  }

  async function carregarPerfilAtual() {
    try {
      setCarregandoPerfil(true);

      const token = obterToken();

      if (!token) {
        setPerfilAtual(null);
        router.replace("/");
        return;
      }

      const res = await fetch(`${XANO_BASE}/meu_perfil`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      if (res.status === 401) {
        localStorage.removeItem("token");
        router.replace("/");
        return;
      }

      if (!res.ok) {
        throw new Error(
          `Não foi possível carregar seu perfil. Código: ${res.status}`
        );
      }

      const dados = await res.json();

      if (!dados || !dados.users_id) {
        throw new Error("O Xano não retornou um perfil válido.");
      }

      setPerfilAtual(dados);
    } catch (erro) {
      console.error("Erro ao carregar perfil:", erro);
      setErroFeed(erro.message || "Erro ao carregar perfil.");
    } finally {
      setCarregandoPerfil(false);
    }
  }

  // =====================================================
  // OBTER FOTO DE PERFIL
  // =====================================================

  function obterUrlFoto(valor) {
    if (!valor) return "";

    if (typeof valor === "string") {
      return valor.trim();
    }

    if (typeof valor === "object") {
      return (
        valor.url ||
        valor.path ||
        valor.image_url ||
        ""
      );
    }

    return "";
  }

  // =====================================================
  // EXTRAIR PERFIL ASSOCIADO À PUBLICAÇÃO
  // =====================================================

  function obterPerfilDaImagem(img) {
    if (!img) return null;

    if (Array.isArray(img._perfis) && img._perfis.length > 0) {
      return img._perfis[0];
    }

    if (img._perfis && !Array.isArray(img._perfis)) {
      return img._perfis;
    }

    if (Array.isArray(img.perfis) && img.perfis.length > 0) {
      return img.perfis[0];
    }

    if (img.perfil && typeof img.perfil === "object") {
      return img.perfil;
    }

    return null;
  }

  function obterIdAutor(img) {
    return (
      img?.id_do_usuário ??
      img?.usuario_id ??
      img?._usuario_id ??
      null
    );
  }

  function podeExcluirImagem(img) {
    const usuarioId = Number(perfilAtual?.users_id);
    const autorId = Number(img?.usuario_id);
    const postId = Number(img?.id);
    return (
      Number.isSafeInteger(postId) && postId > 0 &&
      Number.isSafeInteger(usuarioId) && usuarioId > 0 &&
      Number.isSafeInteger(autorId) && autorId === usuarioId
    );
  }

  function obterAutorImagem(img) {
    const perfilPost = obterPerfilDaImagem(img);

    if (perfilPost) {
      return {
        nome: perfilPost.nome || "Usuário",
        foto: obterUrlFoto(perfilPost.foto_perfil),
      };
    }

    if (
      perfilAtual &&
      obterIdAutor(img) != null &&
      Number(obterIdAutor(img)) === Number(perfilAtual.users_id)
    ) {
      return {
        nome: perfilAtual.nome || "Usuário",
        foto: obterUrlFoto(perfilAtual.foto_perfil),
      };
    }

    return {
      nome: "Usuário",
      foto: "",
    };
  }

  // =====================================================
  // COMPONENTE DE AVATAR
  // =====================================================

  function Avatar({ foto }) {
    if (foto) {
      return (
        <img
          src={foto}
          alt="Foto de perfil"
          style={styles.avatarImage}
        />
      );
    }

    return (
      <div style={styles.avatarVazio}>
        👤
      </div>
    );
  }

  // =====================================================
  // CURTIR - CORRIGIDO
  // ATUALIZA SOMENTE A PUBLICAÇÃO CURTIDA
  // =====================================================

 async function curtir(post) {
  const token = obterToken();

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return;
  }

  try {
    const res = await fetch(
      `${XANO_BASE}/Reagir_a_iamgens`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          post_id: post.id,
          tipo: "curtir",
        }),
      }
    );

    const data = await res.json();

    if (res.status === 401) {
      throw new Error(
        "Sua sessão expirou. Faça login novamente."
      );
    }

    if (!res.ok) {
      if (data?.message === "Voce ja registrou esta reacao.") {
        throw new Error("Você já curtiu esta imagem.");
      }

      throw new Error("Não foi possível curtir a imagem.");
    }

    if (!Number.isSafeInteger(data?.curtir) || data.curtir < 0) {
      throw new Error("Resposta inválida do servidor.");
    }

    consultaImagensRef.current?.abort();

    setImagens((listaAnterior) =>
      listaAnterior.map((imagem) =>
        imagem.id === post.id
          ? {
              ...imagem,
              curtir: data.curtir,
            }
          : imagem
      )
    );
  } catch (erro) {
    console.error("Erro ao curtir imagem:", erro);
    alert(erro.message || "Não foi possível curtir a imagem.");
  }
}

  
  // =====================================================
  // AMEI - CORRIGIDO
  // =====================================================

 async function darAmei(post) {
  const token = obterToken();

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return;
  }

  try {
    const res = await fetch(
      `${XANO_BASE}/Reagir_a_iamgens`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          post_id: post.id,
          tipo: "amei",
        }),
      }
    );

    const data = await res.json();

    if (res.status === 401) {
      throw new Error(
        "Sua sessão expirou. Faça login novamente."
      );
    }

    if (!res.ok) {
      if (data?.message === "Voce ja registrou esta reacao.") {
        throw new Error("Você já deu Amei nesta imagem.");
      }

      throw new Error("Não foi possível reagir à imagem.");
    }

    if (!Number.isSafeInteger(data?.amei) || data.amei < 0) {
      throw new Error("Resposta inválida do servidor.");
    }

    consultaImagensRef.current?.abort();

    setImagens((listaAnterior) =>
      listaAnterior.map((imagem) =>
        imagem.id === post.id
          ? {
              ...imagem,
              amei: data.amei,
            }
          : imagem
      )
    );
  } catch (erro) {
    console.error("Erro ao reagir à imagem:", erro);
    alert(erro.message || "Não foi possível reagir à imagem.");
  }
}


  // =====================================================
  // COMENTAR - MANTIDO
  // =====================================================

  
async function comentar(post) {
  const comentario = novoComentario.trim();

  if (!comentario) return;

  if (comentario.length > 1000) {
    alert("O comentário deve ter no máximo 1000 caracteres.");
    return;
  }

  const token = obterToken();

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return;
  }

  try {
    const res = await fetch(
      `${XANO_BASE}/Reagir_a_iamgens`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          post_id: post.id,
          tipo: "comentar",
          comentario: comentario,
        }),
      }
    );

    if (res.status === 401) {
      throw new Error(
        "Sua sessão expirou. Faça login novamente."
      );
    }

    if (!res.ok) {
      throw new Error("Erro ao enviar comentário.");
    }

    const data = await res.json();

    if (!Array.isArray(data?.comentarios)) {
      throw new Error("Resposta inválida do servidor.");
    }

    consultaImagensRef.current?.abort();

    setNovoComentario((anterior) =>
      anterior.trim() === comentario ? "" : anterior
    );

    setImagens((listaAnterior) =>
      listaAnterior.map((imagem) =>
        imagem.id === post.id
          ? {
              ...imagem,
              comentarios: data.comentarios,
            }
          : imagem
      )
    );

    setPostSelecionado((anterior) =>
      anterior?.id === post.id
        ? {
            ...anterior,
            comentarios: data.comentarios,
          }
        : anterior
    );
  } catch (erro) {
    console.error("Erro ao comentar:", erro);
    alert(
      erro.message || "Não foi possível enviar o comentário."
    );
  }
}


  // =====================================================
  // EXCLUIR A PRÓPRIA IMAGEM
  // =====================================================
  async function excluirImagem(post) {
    if (!podeExcluirImagem(post)) return;

    const postId = Number(post.id);
    const chave = String(postId);
    const token = obterToken();

    if (!token) {
      alert("Sua sessão expirou. Faça login novamente.");
      return;
    }

    if (exclusoesEmAndamentoRef.current.has(chave)) return;
    if (!window.confirm("Deseja excluir esta imagem do feed?")) return;
    if (obterToken() !== token) return;

    exclusoesEmAndamentoRef.current.add(chave);
    setExcluindoImagens((anterior) => ({ ...anterior, [chave]: true }));

    try {
      const res = await fetch(`${XANO_BASE}/Reagir_a_iamgens`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          post_id: postId,
          tipo: "excluir",
        }),
      });

      if (res.status === 401) {
        throw new Error("Sua sessão expirou. Faça login novamente.");
      }

      const dados = await res.json();

      if (!res.ok) {
        throw new Error(dados?.message || "Não foi possível excluir a imagem.");
      }

      if (Number(dados?.id) !== postId || dados?.status !== "excluido") {
        throw new Error("Não foi possível confirmar a exclusão da imagem.");
      }

      if (obterToken() !== token) return;

      // Impede que uma consulta anterior recoloque a imagem excluída no feed.
      consultaImagensRef.current?.abort();
      setImagens((anteriores) =>
        anteriores.filter((img) => Number(img.id) !== postId)
      );
      setPostSelecionado((anterior) =>
        Number(anterior?.id) === postId ? null : anterior
      );
      setImagemComAnaliseAberta((anterior) =>
        anterior === chave ? null : anterior
      );
    } catch (erro) {
      console.error("Erro ao excluir imagem:", erro);
      if (obterToken() === token) {
        alert(erro.message || "Não foi possível excluir a imagem. Tente novamente.");
      }
    } finally {
      exclusoesEmAndamentoRef.current.delete(chave);
      setExcluindoImagens((anterior) => {
        const atualizadas = { ...anterior };
        delete atualizadas[chave];
        return atualizadas;
      });
    }
  }

  // =====================================================
  // VOLTAR PARA HOME
  // =====================================================

  function voltarHome() {
    router.push("/feed");
  }

  // =====================================================
  // CARREGAMENTO INICIAL
  // =====================================================

  const consultaImagensRef = useRef(null);
  const pausaImagensRef = useRef(0);
  const feedAtivoRef = useRef(false);

  useEffect(() => {
    carregarPerfilAtual();
    feedAtivoRef.current = true;
    let ativo = true;
    let timer;

    async function atualizarFeed(inicial = false) {
      clearTimeout(timer);
      if (!ativo || document.hidden) return;
      await carregarFeed(!inicial);
      if (ativo && !document.hidden) {
        clearTimeout(timer);
        timer = setTimeout(atualizarFeed, Math.max(15000, pausaImagensRef.current - Date.now()));
      }
    }

    function aoMudarVisibilidade() {
      clearTimeout(timer);
      if (!document.hidden) atualizarFeed();
    }

    atualizarFeed(true);
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      ativo = false;
      feedAtivoRef.current = false;
      clearTimeout(timer);
      consultaImagensRef.current?.abort();
      consultaImagensRef.current = null;
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, []);

  // =====================================================
  // CARREGAR FEED DE IMAGENS
  // =====================================================

  async function carregarFeed(automatico = false) {
    if (!feedAtivoRef.current || !obterToken()) return;
    if (Date.now() < pausaImagensRef.current) return;
    if (automatico && consultaImagensRef.current) return;

    // Publicações e comentários do usuário têm prioridade sobre a consulta periódica.
    consultaImagensRef.current?.abort();
    const controller = new AbortController();
    consultaImagensRef.current = controller;
    const token = obterToken();

    try {
      if (!automatico) setErroFeed("");

     const res = await fetch(`${XANO_BASE}/get_imagens`, {
  method: "GET",
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  },
  cache: "no-store",
  signal: controller.signal,
});

      if (controller.signal.aborted || !feedAtivoRef.current || obterToken() !== token) return;
      if (res.status === 429) {
        const retryAfter = res.headers.get("Retry-After");
        const segundos = Number(retryAfter);
        const esperaServidor = retryAfter
          ? (Number.isFinite(segundos) ? segundos * 1000 : Date.parse(retryAfter) - Date.now())
          : 0;
        pausaImagensRef.current = Date.now() + Math.max(120000, Number.isFinite(esperaServidor) ? esperaServidor : 0);
        return;
      }
      if (!res.ok) {
        throw new Error(`Erro ao carregar imagens. Código: ${res.status}`);
      }

      const data = await res.json();
      const lista = Array.isArray(data) ? data
        : Array.isArray(data?.items) ? data.items
        : Array.isArray(data?.result) ? data.result : null;
      if (!lista) throw new Error("O Xano retornou uma lista de imagens inválida.");
      if (controller.signal.aborted || !feedAtivoRef.current || obterToken() !== token) return;

      // Mais recentes primeiro, como na Home.
      lista.sort((a, b) => Number(b.id) - Number(a.id));
      setImagens((anterior) => JSON.stringify(anterior) === JSON.stringify(lista) ? anterior : lista);
      setPostSelecionado((anterior) => anterior ? lista.find((img) => img.id === anterior.id) || anterior : anterior);
    } catch (erro) {
      if (erro.name === "AbortError" || controller.signal.aborted || !feedAtivoRef.current) return;
      console.error("Erro ao carregar Feed:", erro);
      if (!automatico) setErroFeed(erro.message || "Não foi possível carregar as imagens.");
    } finally {
      if (consultaImagensRef.current === controller) consultaImagensRef.current = null;
    }
  }

  // =====================================================
  // ESCOLHER IMAGEM
  // =====================================================

  async function escolherImagem(e) {
  const file = e.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Selecione um arquivo de imagem.");
    e.target.value = "";
    return;
  }

  try {
    setEnviandoImagem(true);
    setRespostaConradAI("");
    setImagemSelecionada(null);
    setAnaliseId(null);

    const formData = new FormData();
    formData.append("file", file);

   const token = localStorage.getItem("token");

if (!token) {
  throw new Error("Voce precisa estar conectado.");
}

const res = await fetch("/api/upload", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
  },
  body: formData,
});
    if (!res.ok) {
      const erroUpload = await res.json().catch(() => null);

      if (
        res.status === 429 &&
        erroUpload?.code === "LIMITE_UPLOAD_IMAGEM"
      ) {
        throw new Error(
          "Você atingiu o limite de 10 uploads de imagens nas últimas 24 horas. Tente novamente mais tarde."
        );
      }

      throw new Error(
        `Erro no upload. Código: ${res.status}`
      );
    }

    const data = await res.json();

    if (data.url) {
      setImagemSelecionada(data.url);
      setAnalisandoImagem(true);

      try {
        const resultadoIA = await analisarComVision(data.url);

        setAnaliseId(resultadoIA.analise_id);
        setRespostaConradAI(resultadoIA.interpretacao);
      } finally {
        setAnalisandoImagem(false);
      }
    } else {
      throw new Error("Não foi possível enviar a imagem.");
    }
  } catch (error) {
    setAnaliseId(null);
    setImagemSelecionada(null);
    setRespostaConradAI("");

    console.error(error);

    alert(
      error.message || "Erro ao enviar a imagem."
    );
  } finally {
    setEnviandoImagem(false);
    e.target.value = "";
  }
}
  // =====================================================
  // GOOGLE VISION / CONRAD IA
  // =====================================================

  async function analisarComVision(imageUrl) {
  const token = obterToken();

  if (!token) {
    throw new Error("Sua sessão expirou. Faça login novamente.");
  }

  const res = await fetch(`${XANO_BASE}/analisar_imagem`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      URL_da_imagem: imageUrl,
    }),
  });

  if (res.status === 401) {
    throw new Error("Sua sessão expirou. Faça login novamente.");
  }

  if (!res.ok) {
    const erro = await res.json().catch(() => null);

    if (
      res.status === 400 &&
      erro?.message === "Voce atingiu o limite de 5 analises de imagens em 24 horas. Tente novamente mais tarde."
    ) {
      throw new Error("Você atingiu o limite de 5 análises de imagens nas últimas 24 horas. Tente novamente mais tarde.");
    }

    throw new Error("Não foi possível analisar a imagem.");
  }

  const data = await res.json();

  if (
    !Number.isSafeInteger(data?.analise_id) ||
    data.analise_id <= 0 ||
    typeof data.interpretacao !== "string" ||
    !data.interpretacao.trim()
  ) {
    throw new Error("O Conrad IA retornou uma análise inválida.");
  }

  return data;
}

  // =====================================================
  // PUBLICAR IMAGEM COM USUÁRIO AUTENTICADO
  // =====================================================
async function publicarImagem() {
  if (!imagemSelecionada) {
    alert("Escolha uma imagem primeiro.");
    return;
  }

  if (!Number.isSafeInteger(analiseId) || analiseId <= 0) {
    alert("Análise inválida. Escolha a imagem novamente.");
    return;
  }

  const token = obterToken();

  if (!token) {
    alert("Sua sessão expirou. Entre novamente.");
    router.push("/");
    return;
  }

  try {
    setPublicandoImagem(true);

    const res = await fetch(
      `${XANO_BASE}/salvar_imagem`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          analise_id: analiseId,
        }),
      }
    );

    const respostaTexto = await res.text();

    if (res.status === 401) {
      throw new Error(
        "Sua sessão expirou. Faça login novamente."
      );
    }

    if (!res.ok) {
      throw new Error(
        `Xano respondeu ${res.status}: ${respostaTexto}`
      );
    }

    setImagemSelecionada(null);
    setRespostaConradAI("");
    setAnaliseId(null);

    await carregarFeed();

    alert("Sua imagem foi publicada com sucesso no Conrad IA!");
  } catch (error) {
    console.error(
      "ERRO COMPLETO AO PUBLICAR:",
      error
    );

    alert(
      "Erro ao publicar a imagem.\n\n" +
      error.message
    );
  } finally {
    setPublicandoImagem(false);
  }
}

  // =====================================================
  // CANCELAR IMAGEM
  // =====================================================
function cancelarImagem() {
  setImagemSelecionada(null);
  setRespostaConradAI("");
  setAnaliseId(null);
}

  // =====================================================
  // INTERFACE
  // =====================================================

  const autorAtual = {
    nome: perfilAtual?.nome || "Usuário",
    foto: obterUrlFoto(perfilAtual?.foto_perfil),
  };

  return (
    <div className="conrad-imagens" style={styles.page}>
      <style>{`
        .conrad-imagens .ci-mobile-bar, .conrad-imagens .ci-menu-backdrop { display: none; }
        @media (max-width: 767px) {
          .conrad-imagens { display: block !important; width: 100%; min-width: 0; }
          .conrad-imagens .ci-mobile-bar { display: flex; position: fixed; top: 0; left: 0; right: 0; height: 60px; padding: 8px 12px; box-sizing: border-box; align-items: center; justify-content: space-between; background: white; z-index: 1000; }
          .conrad-imagens .ci-mobile-logo { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: bold; white-space: nowrap; }
          .conrad-imagens .ci-mobile-logo img { width: 40px; height: 40px; object-fit: contain; flex-shrink: 0; }
          .conrad-imagens .ci-menu-toggle { display: inline-flex; position: relative; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px solid #ddd; border-radius: 10px; background: white; color: #111; font-size: 24px; cursor: pointer; }
          .conrad-imagens .ci-menu-badge { position: absolute; top: -5px; right: -4px; border-radius: 999px; background: #1877f2; color: white; font-size: 11px; min-width: 20px; padding: 2px 4px; }
          .conrad-imagens .ci-search-row { position: fixed; top: 60px; left: 0; right: 0; height: 54px; padding: 0 12px 12px !important; margin: 0 !important; background: white; border-bottom: 1px solid #ddd; z-index: 1000; }
          .conrad-imagens .ci-search-area { width: 100% !important; min-width: 0; }
          .conrad-imagens .ci-search { font-size: 16px !important; height: 42px; }
          .conrad-imagens .ci-results { width: 100% !important; max-height: min(350px, 50dvh) !important; box-sizing: border-box; }
          .conrad-imagens .ci-sidebar { display: none !important; top: 114px !important; bottom: 0; width: min(300px, 86vw) !important; height: auto !important; padding: 12px !important; gap: 0 !important; overflow-y: auto; overscroll-behavior: contain; z-index: 999; }
          .conrad-imagens .ci-sidebar.ci-open { display: block !important; }
          .conrad-imagens .ci-desktop-logo { display: none !important; }
          .conrad-imagens .ci-menu-item { padding: 12px 14px !important; margin-bottom: 8px; min-height: 44px; box-sizing: border-box; }
          .conrad-imagens .ci-logout { width: auto !important; padding: 12px 16px !important; font-weight: bold; }
          .conrad-imagens .ci-menu-backdrop { display: block; position: fixed; inset: 114px 0 0; border: 0; background: rgba(0,0,0,.45); z-index: 998; }
          .conrad-imagens .ci-feed { margin: 0 auto !important; padding: 126px 12px 24px !important; width: 100% !important; max-width: 650px; min-width: 0; box-sizing: border-box; }
          .conrad-imagens .ci-card, .conrad-imagens .ci-composer { width: 100% !important; max-width: 100% !important; min-width: 0; padding: 14px !important; overflow-wrap: anywhere; }
          .conrad-imagens .ci-upload { width: 100%; min-height: 44px; box-sizing: border-box; }
          .conrad-imagens .ci-image { display: block; max-width: 100%; height: auto; }
          .conrad-imagens .ci-actions { flex-wrap: wrap; justify-content: flex-start !important; gap: 6px; }
          .conrad-imagens .ci-action { min-height: 44px; max-width: 100%; font-size: 13px; }
          .conrad-imagens .ci-ai { flex-wrap: wrap; min-width: 0; overflow-wrap: anywhere; }
          .conrad-imagens .ci-ai > div { min-width: 0; max-width: 100%; }
          .conrad-imagens .ci-publish { flex-wrap: wrap; }
          .conrad-imagens .ci-publish > button { flex: 1 1 100px; min-height: 44px; }
          .conrad-imagens .ci-overlay { padding: 12px; box-sizing: border-box; z-index: 2000 !important; }
          .conrad-imagens .ci-modal { width: 100% !important; max-width: 500px !important; max-height: 85vh; max-height: 85dvh; overflow-y: auto; padding: 16px !important; overflow-wrap: anywhere; }
          .conrad-imagens .ci-comments { max-height: 45dvh !important; }
          .conrad-imagens .ci-comment-area { min-width: 0; gap: 6px !important; }
          .conrad-imagens .ci-comment-input { font-size: 16px; min-height: 44px; box-sizing: border-box; }
        }
      `}</style>
      <header className="ci-mobile-bar">
        <div className="ci-mobile-logo">
          <img src="/logo/logo-simbolo.png" alt="Logo" />
          <span>Conrad IA</span>
        </div>
        <button type="button" className="ci-menu-toggle"
          aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuMobileAberto} aria-controls="conrad-imagens-menu"
          onClick={() => setMenuMobileAberto((aberto) => !aberto)}>
          <span aria-hidden="true">{menuMobileAberto ? "✕" : "☰"}</span>
          {mensagensNaoLidas > 0 && (
            <span className="ci-menu-badge" aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
              {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
            </span>
          )}
          {solicitacoesPendentes > 0 && (
            <span className="ci-menu-badge" style={mensagensNaoLidas > 0 ? { right: "auto", left: -4 } : undefined}
              aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </button>
      </header>
      {menuMobileAberto && (
        <button type="button" className="ci-menu-backdrop" aria-label="Fechar menu" onClick={() => setMenuMobileAberto(false)} />
      )}
      {/* SIDEBAR */}
      <div id="conrad-imagens-menu" className={`ci-sidebar ${menuMobileAberto ? "ci-open" : ""}`} style={styles.sidebar} onClick={() => setMenuMobileAberto(false)}>
        <div className="ci-desktop-logo"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontWeight: "bold",
            fontSize: 28,
          }}
        >
          <img
            src="/logo/logo-simbolo.png"
            alt="Logo"
            style={{
              width: 35,
              height: 35,
              objectFit: "contain",
            }}
          />

         <span>Conrad IA</span>
        </div>

        <div
          className="ci-menu-item" style={styles.menu}
          onClick={() => router.push("/feed")}
        >
          🏠 Home
        </div>

        <div
          className="ci-menu-item" style={{
            ...styles.menu,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
          onClick={() => router.push("/IA")}
        >
          <img
            src="/logo/logo-simbolo.png"
            alt="IA"
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              objectFit: "cover",
            }}
          />

          <span>IA</span>
        </div>

        <div
          className="ci-menu-item" style={styles.menu}
          onClick={() => router.push("/feed")}
        >
          📰 Feed
        </div>

        <div
          className="ci-menu-item" style={{ ...styles.menu, display: "flex", alignItems: "center", gap: 6 }}
          onClick={() => router.push("/perfil")}
        >
          <span>👤 Perfil</span>
          {solicitacoesPendentes > 0 && (
            <span style={contadorMensagens} aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </div>
        
{/* MENSAGENS PRIVADAS */}
<div
  className="ci-menu-item" style={{ ...styles.menu, display: "flex", alignItems: "center", gap: 6 }}
  onClick={() => router.push("/mensagens")}
  role="link"
  tabIndex={0}
  onKeyDown={(evento) => {
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault();
      router.push("/mensagens");
    }
  }}
>
  <span>💬 Mensagens</span>
  {mensagensNaoLidas > 0 && (
    <span style={contadorMensagens} aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
      {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
    </span>
  )}
</div>

        <div
          className="ci-menu-item" style={styles.menu}
          onClick={() => router.push("/feed-videos")}
        >
          🎬 Feed de vídeos
        </div>

        <div
          className="ci-menu-item" style={styles.menu}
          onClick={() =>
            router.push("/politica-de-privacidade")
          }
        >
          🔒 Política de Privacidade
        </div>

        <div
          className="ci-menu-item" style={styles.menu}
          onClick={() =>
            router.push("/termos-de-uso")
          }
        >
          📜 Termos de Uso
        </div>

        <button
          className="ci-logout" style={styles.logout}
          onClick={voltarHome}
        >
          Sair
        </button>
      </div>

      {/* ÁREA PRINCIPAL */}
<div className="ci-feed" style={styles.feedArea}>

  {/* PESQUISA DE USUÁRIOS */}
  <div className="ci-search-row"
    style={{
      width: "100%",
      boxSizing: "border-box",
      display: "flex",
      justifyContent: "flex-end",
      padding: "0 24px",
      marginBottom: 20,
    }}
  >
    <PesquisaUsuarios />
  </div>

  {/* ÁREA DE PUBLICAÇÃO */}
        <div className="ci-composer" style={styles.composer}>
          <div style={styles.userInfo}>
            <Avatar foto={autorAtual.foto} />

            <div>
              <div style={styles.username}>
                {carregandoPerfil
                  ? "Carregando perfil..."
                  : autorAtual.nome}
              </div>

              <div style={styles.time}>
                Agora mesmo
              </div>
            </div>
          </div>

          {/* BOTÃO ESCOLHER IMAGEM */}
          <div style={styles.composerButtons}>
            <label className="ci-upload" style={styles.uploadButton}>
              📸 Escolher imagem

              <input
                type="file"
                accept="image/*"
                hidden
                disabled={
                  enviandoImagem ||
                  publicandoImagem ||
                  carregandoPerfil
                }
                onChange={escolherImagem}
              />
            </label>
          </div>

          {/* CARREGANDO IMAGEM */}
          {enviandoImagem && (
            <div style={styles.loadingText}>
              ⏳ Enviando imagem...
            </div>
          )}

          {/* ERRO DO FEED */}
          {erroFeed && (
            <div style={styles.erroFeed}>
              {erroFeed}
            </div>
          )}

          {/* PREVIEW */}
          {imagemSelecionada && (
            <div style={styles.previewArea}>
              <img
                src={imagemSelecionada}
                alt="Imagem selecionada"
                className="ci-image" style={styles.previewImage}
              />

             {/* CONRAD IA */}
              {analisandoImagem ? (
                <div className="ci-ai" style={styles.aiBox}>
                  <img
                    src="/logo/conrad-ai.png"
                   alt="Conrad IA"
                    style={{
                      width: 42,
                      height: 42,
                      objectFit: "contain",
                    }}
                  />

                  <div>
                    <div
                      style={{
                        fontWeight: "bold",
                        fontSize: 16,
                      }}
                    >
                      Conrad IA
                    </div>

                    <div
                      style={{
                        marginTop: 4,
                        color: "#666",
                        fontSize: 14,
                      }}
                    >
                      Analisando sua imagem...
                    </div>
                  </div>
                </div>
              ) : respostaConradAI ? (
                <div className="ci-ai" style={styles.aiBox}>
                  <strong style={{ fontSize: 17 }}>
                   Conrad IA
                  </strong>

                  <div
                    style={{
                      whiteSpace: "pre-wrap",
                      lineHeight: 1.5,
                      fontSize: 15,
                      color: "#222",
                      marginTop: 12,
                    }}
                  >
                    {respostaConradAI}
                  </div>
                </div>
              ) : null}

              {/* BOTÕES */}
              <div className="ci-publish" style={styles.publishArea}>
                <button
  style={styles.cancelButton}
  onClick={cancelarImagem}
  disabled={
    publicandoImagem ||
    enviandoImagem ||
    analisandoImagem
  }
>
  Cancelar
</button>

                <button
                  style={styles.postButton}
                  onClick={publicarImagem}
                  disabled={
                    publicandoImagem ||
                    enviandoImagem ||
                    analisandoImagem ||
                    carregandoPerfil ||
                    !perfilAtual
                  }
                >
                  {publicandoImagem
                    ? "Publicando..."
                    : "Publicar"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* FEED DE IMAGENS PUBLICADAS */}
        {imagens.map((img, index) => {
          const autor = obterAutorImagem(img);
          const chaveAnalise = String(img.id);
          const analiseAberta = imagemComAnaliseAberta === chaveAnalise;
          const textoSalvo = img.resposta_completa?.texto ??
            img["resposta_completa.texto"];
          const analiseSalva = typeof textoSalvo === "string"
            ? textoSalvo.trim()
            : "";

          return (
            <div
              key={img.id || index}
              className="ci-card" style={styles.card}
            >
              {/* AUTOR DA IMAGEM */}
              <div style={styles.userInfo}>
                <Avatar foto={autor.foto} />

                <div>
                  <div style={styles.username}>
                    {autor.nome}
                  </div>

                  <div style={styles.time}>
                    Publicação
                  </div>
                </div>
              </div>

              {/* IMAGEM */}
              <div style={styles.imageBox}>
                {img.image_url ||
                img["URL da imagem"] ||
                img.url ||
                img.imagem ||
                img.url_da_imagem ? (
                  <img
                    src={
                      img.image_url ||
                      img["URL da imagem"] ||
                      img.url ||
                      img.imagem ||
                      img.url_da_imagem
                    }
                    alt="Imagem publicada"
                    className="ci-image" style={styles.postImage}
                  />
                ) : (
                  "🖼️ Sem imagem"
                )}
              </div>

              {/* AÇÕES */}
              <div className="ci-actions" style={styles.actions}>
                <button
                  className="ci-action" style={styles.button}
                  disabled={!!excluindoImagens[String(Number(img.id))]}
                  onClick={() => curtir(img)}
                >
                  👍🏿 Curtir {img.curtir || 0}
                </button>

                <button
                  className="ci-action" style={styles.button}
                  disabled={!!excluindoImagens[String(Number(img.id))]}
                  onClick={() => darAmei(img)}
                >
                  🖤 Amei {img.amei || 0}
                </button>

                <button
                  className="ci-action" style={styles.button}
                  disabled={!!excluindoImagens[String(Number(img.id))]}
                  onClick={() => {
                    setPostSelecionado(img);
                    setComentariosAberto(true);
                  }}
                >
                  💬 {img.comentarios?.length || 0}
                </button>

                <button
                  type="button"
                  className="ci-action"
                  style={styles.botaoAnalisarIA}
                  aria-expanded={analiseAberta}
                  disabled={!!excluindoImagens[String(Number(img.id))]}
                  onClick={() => setImagemComAnaliseAberta((anterior) =>
                    anterior === chaveAnalise ? null : chaveAnalise
                  )}
                >
                  {analiseAberta ? "Ocultar análise" : "Analisar imagem"}
                </button>

                {podeExcluirImagem(img) && (
                  <button
                    type="button"
                    className="ci-action"
                    style={styles.botaoExcluirImagem}
                    disabled={!!excluindoImagens[String(Number(img.id))]}
                    onClick={() => excluirImagem(img)}
                  >
                    {excluindoImagens[String(Number(img.id))]
                      ? "Excluindo..."
                      : "Excluir imagem"}
                  </button>
                )}
              </div>

              {/* ANÁLISE JÁ SALVA DA IMAGEM PUBLICADA */}
              {analiseAberta && (
                <div className="ci-ai" style={styles.analisePublicada}>
                  <strong>Interpretação do Conrad IA</strong>
                  <div style={styles.textoAnalisePublicada}>
                    {analiseSalva || "Esta publicação não possui uma análise salva."}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* MODAL DE COMENTÁRIOS */}
      {comentariosAberto && postSelecionado && (
        <div className="ci-overlay" style={styles.modalOverlay}>
          <div className="ci-modal" style={styles.modal}>
            <div style={styles.modalTop}>
              <h3>Comentários</h3>

              <button
                style={styles.closeButton}
                onClick={() =>
                  setComentariosAberto(false)
                }
              >
                ✖
              </button>
            </div>

            <div className="ci-comments" style={styles.commentsList}>
              {postSelecionado.comentarios?.length > 0 ? (
                postSelecionado.comentarios.map(
                  (c, i) => (
                    <div
                      key={i}
                      style={styles.comment}
                    >
                      💬 {c}
                    </div>
                  )
                )
              ) : (
                <p>Sem comentários ainda.</p>
              )}
            </div>

            <div className="ci-comment-area" style={styles.commentArea}>
              <input
                value={novoComentario}
                onChange={(e) =>
                  setNovoComentario(e.target.value)
                }
                placeholder="Digite um comentário..."
                className="ci-comment-input" style={styles.input}
              />

              <button
                className="ci-action" style={styles.button}
                onClick={() =>
                  comentar(postSelecionado)
                }
              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =====================================================
// ESTILOS
// =====================================================

const styles = {
  page: {
    display: "flex",
    backgroundColor: "#f0f2f5",
    minHeight: "100vh",
  },

  sidebar: {
    width: 220,
    background: "#fff",
    padding: 30,
    position: "fixed",
    top: 0,
    left: 0,
    height: "100vh",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-start",
    gap: 18,
    overflowY: "auto",
  },

  logo: {
    fontWeight: "bold",
    marginBottom: 30,
  },

  menu: {
    padding: 10,
    cursor: "pointer",
  },

  logout: {
    marginTop: 20,
    background: "black",
    color: "white",
    width: "100%",
    padding: 10,
    borderRadius: 10,
    border: "none",
    cursor: "pointer",
  },

  feedArea: {
    marginLeft: 240,
    paddingTop: 40,
    paddingBottom: 40,
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
  },

  composer: {
    background: "#fff",
    width: 520,
    maxWidth: "calc(100% - 30px)",
    boxSizing: "border-box",
    padding: 15,
    borderRadius: 16,
    marginBottom: 20,
  },

  composerButtons: {
    display: "flex",
    alignItems: "center",
    marginTop: 15,
  },

  uploadButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#000",
    color: "#fff",
    padding: "12px 18px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  loadingText: {
    marginTop: 15,
    color: "#666",
    fontSize: 14,
  },

  erroFeed: {
    marginTop: 15,
    padding: 12,
    background: "#fff1f0",
    color: "#b42318",
    borderRadius: 10,
    fontSize: 14,
  },

  previewArea: {
    marginTop: 15,
  },

  previewImage: {
    width: "100%",
    maxHeight: 700,
    objectFit: "contain",
    display: "block",
    borderRadius: 12,
    background: "#eee",
  },

  aiBox: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    background: "#f7f7f8",
    border: "1px solid #e5e5e5",
    display: "flex",
    alignItems: "center",
    gap: 12,
  },

  publishArea: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 12,
  },

  cancelButton: {
    background: "#f0f2f5",
    color: "#000",
    border: "none",
    padding: "12px 18px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  postButton: {
    backgroundColor: "#000",
    color: "white",
    border: "none",
    padding: "12px 18px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  card: {
    background: "#fff",
    width: 520,
    maxWidth: "calc(100% - 30px)",
    boxSizing: "border-box",
    padding: 15,
    borderRadius: 16,
    marginBottom: 20,
  },

  userInfo: {
    display: "flex",
    gap: 10,
    alignItems: "center",
  },

  avatarImage: {
    width: 45,
    height: 45,
    borderRadius: "50%",
    objectFit: "cover",
  },

  avatarVazio: {
    width: 45,
    height: 45,
    borderRadius: "50%",
    backgroundColor: "#e5e7eb",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontSize: 25,
    flexShrink: 0,
  },

  username: {
    fontWeight: "bold",
  },

  time: {
    fontSize: 12,
    color: "gray",
  },

  imageBox: {
    marginTop: 15,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background: "#eee",
    borderRadius: 12,
    overflow: "hidden",
  },

  postImage: {
    width: "100%",
    maxHeight: 700,
    objectFit: "contain",
  },

  actions: {
    display: "flex",
    justifyContent: "space-around",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },

  botaoAnalisarIA: {
    backgroundColor: "#111827",
    color: "#fff",
    border: "1px solid #111827",
    borderRadius: 10,
    padding: "11px 16px",
    fontSize: 14,
    fontWeight: "bold",
    cursor: "pointer",
  },

  analisePublicada: {
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    background: "#f7f7f8",
    border: "1px solid #e5e5e5",
    overflowWrap: "anywhere",
  },

  textoAnalisePublicada: {
    whiteSpace: "pre-wrap",
    lineHeight: 1.6,
    fontSize: 15,
    color: "#222",
    marginTop: 10,
  },

  botaoExcluirImagem: {
    background: "#fff",
    color: "#b91c1c",
    border: "1px solid #e5b5b5",
    borderRadius: 10,
    padding: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  button: {
    background: "#f0f2f5",
    padding: 10,
    borderRadius: 10,
    border: "none",
    cursor: "pointer",
    color: "black",
  },

  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },

  modal: {
    width: 400,
    maxWidth: "calc(100% - 30px)",
    boxSizing: "border-box",
    background: "white",
    borderRadius: 16,
    padding: 20,
  },

  modalTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  closeButton: {
    border: "none",
    background: "transparent",
    fontSize: 18,
    cursor: "pointer",
  },

  commentsList: {
    maxHeight: 300,
    overflowY: "auto",
    marginBottom: 15,
  },

  commentArea: {
    display: "flex",
    gap: 10,
  },

  input: {
    flex: 1,
    minWidth: 0,
    padding: 10,
    borderRadius: 10,
    border: "1px solid #ccc",
  },

  comment: {
    background: "#f0f2f5",
    padding: 8,
    marginTop: 5,
    borderRadius: 8,
  },
};

const contadorMensagens = { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 24, height: 24, padding: "0 5px", boxSizing: "border-box", borderRadius: 999, backgroundColor: "#1877f2", color: "#fff", fontSize: 12, fontWeight: 700, marginLeft: "auto", flexShrink: 0 };