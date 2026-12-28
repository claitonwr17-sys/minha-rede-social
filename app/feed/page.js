"use client";

import "@fontsource/inter";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
const XANO_PESQUISAR_USUARIOS_URL =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/pesquisar_usuarios";
const XANO_CONTAR_MENSAGENS_URL =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/contar_mensagens_nao_lidas";

const XANO_SOLICITACOES_RECEBIDAS_URL =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/listar_solicitacoes_recebidas";

export default function Pag2() {
  const router = useRouter();

  const [texto, setTexto] = useState("");
  const [posts, setPosts] = useState([]);
  const [postComAnaliseAberta, setPostComAnaliseAberta] = useState(null);
  const [sessaoAutor, setSessaoAutor] = useState(null);
  const [excluindoPosts, setExcluindoPosts] = useState({});
  const exclusoesEmAndamentoRef = useRef(new Set());
  const [respostaIA, setRespostaIA] = useState("");
  const [analiseId, setAnaliseId] = useState(null);
  const [loading, setLoading] = useState(false);

  const [mostrarModal, setMostrarModal] = useState(false);
  const [textoPendente, setTextoPendente] = useState("");

  const [hoverItem, setHoverItem] = useState("");
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [mensagensNaoLidas, setMensagensNaoLidas] = useState(0);
  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState(0);

  // Identifica o usuário conectado pelo endpoint de perfil já existente.
  useEffect(() => {
    let ativo = true;
    let controller;

    async function carregarAutorConectado() {
      controller?.abort();
      setSessaoAutor(null);
      const token = localStorage.getItem("token");
      if (!token) return;

      const consulta = new AbortController();
      controller = consulta;

      try {
        const resposta = await fetch(
          "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/meu_perfil",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            cache: "no-store",
            signal: consulta.signal,
          }
        );

        if (!resposta.ok) {
          throw new Error(`Erro ao consultar perfil: ${resposta.status}`);
        }
        const perfil = await resposta.json();
        const id = Number(perfil?.users_id);

        if (ativo && !consulta.signal.aborted &&
            localStorage.getItem("token") === token &&
            Number.isSafeInteger(id) && id > 0) {
          setSessaoAutor({ id, token });
        }
      } catch (erro) {
        if (ativo && !consulta.signal.aborted) {
          console.error("Não foi possível identificar o autor conectado:", erro);
        }
      }
    }

    function aoMudarSessaoAutor(evento) {
      if (evento.key === "token" || evento.key === null) {
        carregarAutorConectado();
      }
    }

    carregarAutorConectado();
    window.addEventListener("storage", aoMudarSessaoAutor);
    return () => {
      ativo = false;
      controller?.abort();
      window.removeEventListener("storage", aoMudarSessaoAutor);
    };
  }, []);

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
        const resposta = await fetch(XANO_CONTAR_MENSAGENS_URL, {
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
        const resposta = await fetch(XANO_SOLICITACOES_RECEBIDAS_URL, {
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

  const [postSelecionado, setPostSelecionado] = useState(null);
  const [comentariosAberto, setComentariosAberto] = useState(false);
// PESQUISA DE USUÁRIOS DO CONRAD IA

const [buscaUsuarios, setBuscaUsuarios] = useState("");
const [usuariosEncontrados, setUsuariosEncontrados] = useState([]);
const [pesquisandoUsuarios, setPesquisandoUsuarios] = useState(false);
const [erroPesquisa, setErroPesquisa] = useState("");
const [mostrarResultados, setMostrarResultados] = useState(false);

const areaPesquisaRef = useRef(null);

// Consulta o endpoint de pesquisa do Xano.
useEffect(() => {
  const termo = buscaUsuarios.trim();

  if (!termo) {
    setUsuariosEncontrados([]);
    setPesquisandoUsuarios(false);
    setErroPesquisa("");
    return;
  }

  const controller = new AbortController();

  // Aguarda uma pequena pausa na digitação.
  const timer = setTimeout(async () => {
    setPesquisandoUsuarios(true);
    setErroPesquisa("");

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        setUsuariosEncontrados([]);
        setErroPesquisa("Faça login para pesquisar usuários.");
        return;
      }

      const url = new URL(XANO_PESQUISAR_USUARIOS_URL);
      url.searchParams.set("busca", termo);

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            "Sessão inválida ou expirada. Faça login novamente."
          );
        }

        throw new Error(
          `Erro ao pesquisar usuários: HTTP ${response.status}`
        );
      }

      const dados = await response.json();

      // Estrutura confirmada no teste do Xano:
      // usuarios.items
      setUsuariosEncontrados(
        Array.isArray(dados?.usuarios?.items)
          ? dados.usuarios.items
          : []
      );

    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Erro na pesquisa de usuários:", error);
        setUsuariosEncontrados([]);
        setErroPesquisa(
          error.message || "Não foi possível pesquisar usuários."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setPesquisandoUsuarios(false);
      }
    }
  }, 350);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}, [buscaUsuarios]);

// Fecha os resultados ao clicar fora da pesquisa.
useEffect(() => {
  function fecharAoClicarFora(event) {
    if (
      areaPesquisaRef.current &&
      !areaPesquisaRef.current.contains(event.target)
    ) {
      setMostrarResultados(false);
    }
  }

  document.addEventListener("mousedown", fecharAoClicarFora);

  return () => {
    document.removeEventListener("mousedown", fecharAoClicarFora);
  };
}, []);
  // Atualização automática do feed, sem recarregar a página.
  const consultaPostsRef = useRef(null);
  const pausaPostsRef = useRef(0);
  const feedAtivoRef = useRef(false);

  useEffect(() => {
    feedAtivoRef.current = true;
    let ativo = true;
    let timer;

    async function atualizarFeed() {
      clearTimeout(timer);
      if (!ativo || document.hidden) return;
      await buscarPosts(true);
      if (ativo && !document.hidden) {
        const espera = Math.max(15000, pausaPostsRef.current - Date.now());
        clearTimeout(timer);
        timer = setTimeout(atualizarFeed, espera);
      }
    }

    function aoMudarVisibilidade() {
      clearTimeout(timer);
      if (!document.hidden) atualizarFeed();
    }

    atualizarFeed();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    return () => {
      ativo = false;
      feedAtivoRef.current = false;
      clearTimeout(timer);
      consultaPostsRef.current?.abort();
      consultaPostsRef.current = null;
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, []);

  async function buscarPosts(automatico = false) {
    if (!feedAtivoRef.current || !localStorage.getItem("token")) return;
    if (Date.now() < pausaPostsRef.current) return;
    if (automatico && consultaPostsRef.current) return;

    // A atualização após uma ação do usuário tem prioridade.
    consultaPostsRef.current?.abort();
    const controller = new AbortController();
    consultaPostsRef.current = controller;
    const token = localStorage.getItem("token");

    try {
     const response = await fetch(
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/posts",
  {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: controller.signal,
  }
);
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const segundos = Number(retryAfter);
        const esperaServidor = retryAfter
          ? (Number.isFinite(segundos) ? segundos * 1000 : Date.parse(retryAfter) - Date.now())
          : 0;
        pausaPostsRef.current = Date.now() + Math.max(120000, Number.isFinite(esperaServidor) ? esperaServidor : 0);
        return;
      }
      if (!response.ok) throw new Error(`Erro ao buscar posts: ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Lista de posts inválida");
      if (controller.signal.aborted || !feedAtivoRef.current || localStorage.getItem("token") !== token) return;
      const ordenado = data.sort((a, b) => b.id - a.id);
      setPosts(ordenado);
    } catch (error) {
      if (error.name !== "AbortError") console.error("Erro ao buscar posts", error);
    } finally {
      if (consultaPostsRef.current === controller) consultaPostsRef.current = null;
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setSessaoAutor(null);
    setMensagensNaoLidas(0);
    setSolicitacoesPendentes(0);
    router.push("/");
  }

 
async function publicarPost() {
  if (!texto.trim()) {
    alert("Digite alguma coisa");
    return;
  }

  const token = localStorage.getItem("token");

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return;
  }

  setLoading(true);
  setAnaliseId(null);

  try {
    const response = await fetch(
      "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/sentimento-gemini",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ texto }),
      }
    );

    if (!response.ok) {
      const erro = await response.json().catch(() => null);

      if (
        response.status === 400 &&
        erro?.message === "Voce atingiu o limite de 10 analises de textos em 24 horas. Tente novamente mais tarde."
      ) {
        alert("Você atingiu o limite de 10 análises de textos nas últimas 24 horas. Tente novamente mais tarde.");
        return;
      }

      throw new Error(`Erro na análise: ${response.status}`);
    }

    const data = await response.json();

    const resposta =
      data?.response?.result?.interpretacao;

    if (typeof resposta !== "string" || !resposta.trim()) {
      throw new Error("Resposta da IA inválida");
    }

    if (!Number.isSafeInteger(data.analise_id) || data.analise_id <= 0) {
      throw new Error("Identificador da análise inválido");
    }

    setAnaliseId(data.analise_id);
    setRespostaIA(resposta);
    setTextoPendente(texto);
    setMostrarModal(true);
  } catch (error) {
    console.error(error);
    alert("Erro na requisição");
  } finally {
    setLoading(false);
  }
}


  
async function confirmarPostagem() {
  try {
    const token = localStorage.getItem("token");

    if (!token) {
      alert("Sua sessão expirou. Faça login novamente.");
      return;
    }

    if (!Number.isSafeInteger(analiseId) || analiseId <= 0) {
      alert("Análise inválida. Solicite uma nova análise.");
      return;
    }

    const resposta = await fetch(
      "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/POST_/salvar-post-texto",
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

    if (!resposta.ok) {
      throw new Error(
        `Erro ao salvar publicação: ${resposta.status}`
      );
    }

    await buscarPosts();

    setTexto("");
    setTextoPendente("");
    setMostrarModal(false);
    setRespostaIA("");
    setAnaliseId(null);
  } catch (error) {
    console.error("Erro ao salvar post:", error);
    alert("Erro ao salvar post");
  }
}


async function reagirPost(id, tipo) {
  const postAtual = posts.find((p) => p.id === id);

  if (!postAtual) return;

  if (tipo !== "curtir" && tipo !== "amei") return;

  const token = localStorage.getItem("token");

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return;
  }

  try {
    const resposta = await fetch(
      "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/PATCH",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          post_id: postAtual.id,
          tipo: tipo,
        }),
      }
    );

    const dados = await resposta.json();

    if (resposta.status === 401) {
      alert("Sua sessão expirou. Faça login novamente.");
      return;
    }

    if (!resposta.ok) {
      if (dados?.message === "Voce ja registrou esta reacao.") {
        alert("Você já registrou esta reação.");
        return;
      }

      throw new Error(
        dados?.message || "Erro ao salvar reação."
      );
    }

    if (
      dados.id !== postAtual.id ||
      !Number.isInteger(dados[tipo]) ||
      dados[tipo] < 0
    ) {
      throw new Error("Resposta inválida do servidor.");
    }

    if (localStorage.getItem("token") !== token) return;

    consultaPostsRef.current?.abort();

    setPosts((anteriores) =>
      anteriores.map((post) =>
        post.id === postAtual.id
          ? {
              ...post,
              [tipo]: dados[tipo],
            }
          : post
      )
    );
  } catch (error) {
    console.error("Erro ao salvar reação:", error);
    alert("Erro ao salvar reação.");
  }
}


  // Excluir somente a própria publicação; o Xano valida a propriedade novamente.
  function podeExcluirPublicacao(post) {
    const id = Number(post?.id);
    const autor = Number(post?._usuario_id);
    return (
      !!sessaoAutor &&
      typeof window !== "undefined" &&
      localStorage.getItem("token") === sessaoAutor.token &&
      Number.isSafeInteger(id) && id > 0 &&
      Number.isSafeInteger(autor) && autor > 0 &&
      autor === sessaoAutor.id
    );
  }

  async function excluirPublicacao(post) {
    if (!podeExcluirPublicacao(post)) return;

    const postId = Number(post.id);
    const chave = String(postId);
    const token = localStorage.getItem("token");

    if (!token || exclusoesEmAndamentoRef.current.has(chave)) return;
    if (!window.confirm("Deseja excluir esta publicação do feed?")) return;
    if (localStorage.getItem("token") !== token) return;

    exclusoesEmAndamentoRef.current.add(chave);
    setExcluindoPosts((anterior) => ({ ...anterior, [chave]: true }));

    try {
      const resposta = await fetch(
        "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/PATCH",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            post_id: postId,
            tipo: "excluir",
          }),
        }
      );

      if (resposta.status === 401) {
        throw new Error("Sua sessão expirou. Faça login novamente.");
      }

      const dados = await resposta.json();
      if (!resposta.ok) {
        throw new Error(dados?.message || "Não foi possível excluir a publicação.");
      }

      if (Number(dados?.id) !== postId || dados?.status !== "excluido") {
        throw new Error("Não foi possível confirmar a exclusão da publicação.");
      }

      if (localStorage.getItem("token") !== token) return;

      // Descarta a consulta antiga antes de retirar o post da lista.
      consultaPostsRef.current?.abort();
      setPosts((anteriores) =>
        anteriores.filter((item) => Number(item.id) !== postId)
      );
      setPostSelecionado((anterior) =>
        Number(anterior?.id) === postId ? null : anterior
      );
      setPostComAnaliseAberta((anterior) =>
        anterior === chave ? null : anterior
      );
    } catch (erro) {
      console.error("Erro ao excluir publicação:", erro);
      if (localStorage.getItem("token") === token) {
        alert(erro.message || "Não foi possível excluir a publicação. Tente novamente.");
      }
    } finally {
      exclusoesEmAndamentoRef.current.delete(chave);
      setExcluindoPosts((anterior) => {
        const atualizados = { ...anterior };
        delete atualizados[chave];
        return atualizados;
      });
    }
  }

  return (
    <div className="conrad-home" style={styles.page}>
      <style>{`
        .conrad-home .ch-menu-toggle, .conrad-home .ch-menu-backdrop { display: none; }
        @media (max-width: 767px) {
          .conrad-home { display: block !important; width: 100%; min-width: 0; }
          .conrad-home .ch-navbar { height: 114px !important; padding: 8px 12px !important; box-sizing: border-box; display: grid !important; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: 44px 42px; gap: 8px; }
          .conrad-home .ch-logo { min-width: 0; white-space: nowrap; }
          .conrad-home .ch-menu-toggle { display: inline-flex; position: relative; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px solid #ddd; border-radius: 10px; background: white; color: #111; font-size: 24px; cursor: pointer; }
          .conrad-home .ch-menu-badge { position: absolute; top: -5px; right: -4px; border-radius: 999px; background: #1877f2; color: white; font-size: 11px; min-width: 20px; padding: 2px 4px; }
          .conrad-home .ch-search-area { grid-column: 1 / -1; width: 100% !important; max-width: none !important; min-width: 0; }
          .conrad-home .ch-search { font-size: 16px; height: 42px; }
          .conrad-home .ch-results { width: 100% !important; max-height: min(360px, 50dvh) !important; box-sizing: border-box; }
          .conrad-home .ch-sidebar { display: none; top: 114px; bottom: 0; width: min(300px, 86vw) !important; height: auto !important; padding: 12px !important; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain; z-index: 999; }
          .conrad-home .ch-sidebar.ch-open { display: block; }
          .conrad-home .ch-menu-backdrop { display: block; position: fixed; inset: 114px 0 0; border: 0; background: rgba(0,0,0,.45); z-index: 998; }
          .conrad-home .ch-feed { margin: 0 !important; padding: 126px 12px 24px !important; width: 100% !important; max-width: 650px !important; min-width: 0; box-sizing: border-box; margin-inline: auto !important; }
          .conrad-home .ch-card, .conrad-home .ch-post { padding: 14px !important; min-width: 0; overflow-wrap: anywhere; }
          .conrad-home .ch-textarea { box-sizing: border-box; display: block; }
          .conrad-home .ch-publish { width: 100%; min-height: 44px; }
          .conrad-home .ch-author { display: flex; align-items: center; min-width: 0; overflow-wrap: anywhere; }
          .conrad-home .ch-author img { flex-shrink: 0; }
          .conrad-home .ch-actions { gap: 6px !important; }
          .conrad-home .ch-action { padding: 10px 9px !important; font-size: 13px !important; min-height: 44px; max-width: 100%; }
          .conrad-home .ch-overlay { padding: 12px; box-sizing: border-box; }
          .conrad-home .ch-modal, .conrad-home .ch-comments { width: 100% !important; max-width: 500px; max-height: 85vh; max-height: 85dvh; padding: 16px !important; box-sizing: border-box; overflow-y: auto; overflow-wrap: anywhere; }
          .conrad-home .ch-comments-list { min-height: 0; }
          .conrad-home .ch-comment-area { min-width: 0; gap: 6px !important; }
          .conrad-home .ch-comment-input { min-width: 0; font-size: 16px; }
          .conrad-home .ch-modal-buttons { gap: 8px; flex-wrap: wrap; }
          .conrad-home .ch-send { flex-shrink: 0; min-height: 44px; }
        }
      `}</style>

      {/* NAVBAR */}
      <div className="ch-navbar" style={styles.navbar}>
        <div className="ch-logo" style={styles.logoArea}>
          <img
            src="/logo/logo-simbolo.png"
            style={styles.logoImage}
            alt="Logo"
          />

        <span style={styles.logoText}>Conrad IA</span>
        </div>

        <button
          type="button"
          className="ch-menu-toggle"
          aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuMobileAberto}
          aria-controls="conrad-home-menu"
          onClick={() => { setMenuMobileAberto(!menuMobileAberto); setMostrarResultados(false); }}
        >
          <span aria-hidden="true">{menuMobileAberto ? "✕" : "☰"}</span>
          {mensagensNaoLidas > 0 && (
            <span className="ch-menu-badge" aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
              {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
            </span>
          )}
          {solicitacoesPendentes > 0 && (
            <span className="ch-menu-badge"
              style={mensagensNaoLidas > 0 ? { right: "auto", left: -4 } : undefined}
              aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </button>

        {/* PESQUISA DE USUÁRIOS */}
<div ref={areaPesquisaRef} className="ch-search-area" style={styles.searchArea}>

  <input
    type="search"
    placeholder="Pesquisar usuários"
    aria-label="Pesquisar usuários"
    autoComplete="off"
    className="ch-search" style={styles.search}
    value={buscaUsuarios}
    onChange={(e) => {
      setBuscaUsuarios(e.target.value);
      setMostrarResultados(true);
    }}
    onFocus={() => setMostrarResultados(true)}
    onKeyDown={(e) => {
      if (e.key === "Escape") {
        setMostrarResultados(false);
      }
    }}
  />

  {mostrarResultados && buscaUsuarios.trim() !== "" && (

    <div
      className="ch-results" style={styles.resultadosPesquisa}
      role="status"
      aria-live="polite"
    >

      {pesquisandoUsuarios ? (

        <div style={styles.mensagemPesquisa}>
          Pesquisando...
        </div>

      ) : erroPesquisa ? (

        <div style={styles.erroPesquisa}>
          {erroPesquisa}
        </div>

      ) : usuariosEncontrados.length === 0 ? (

        <div style={styles.mensagemPesquisa}>
          Nenhum usuário encontrado.
        </div>

      ) : (

        usuariosEncontrados.map((usuario) => (

  <div
    key={usuario.id}
    style={{
      ...styles.usuarioResultado,
      cursor: "pointer"
    }}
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
                style={styles.fotoUsuarioPesquisa}
              />

            ) : (

              <div style={styles.fotoUsuarioVazia}>
                👤
              </div>

            )}

            <div style={styles.dadosUsuarioPesquisa}>

              <strong style={styles.nomeUsuarioPesquisa}>
                {usuario.nome || "Usuário"}
              </strong>

              <span style={styles.usernamePesquisa}>
                @{usuario.username || "sem-username"}
              </span>

            </div>

          </div>

        ))

      )}

    </div>

  )}

</div>
      </div>

      {menuMobileAberto && (
        <button type="button" className="ch-menu-backdrop" aria-label="Fechar menu" onClick={() => setMenuMobileAberto(false)} />
      )}
      {/* SIDEBAR */}
      <div
        id="conrad-home-menu"
        className={`ch-sidebar ${menuMobileAberto ? "ch-open" : ""}`}
        style={styles.sidebar}
        onClick={() => setMenuMobileAberto(false)}
      >
        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "home" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("home")}
          onMouseLeave={() => setHoverItem("")}
        >
          🏠 Home
        </div>

        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "ia" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("ia")}
          onMouseLeave={() => setHoverItem("")}
          onClick={() => router.push("/IA")}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <img
              src="/logo/logo-simbolo.png"
              alt="IA"
              style={{
                width: 24,
                height: 24,
                objectFit: "contain",
              }}
            />

            <span>IA</span>
          </div>
        </div>

        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "explorar" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("explorar")}
          onMouseLeave={() => setHoverItem("")}
          onClick={() => router.push("/imagens")}
        >
          Feed
        </div>

        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "perfil" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("perfil")}
          onMouseLeave={() => setHoverItem("")}
          onClick={() => router.push("/perfil")}
        >
          <span style={styles.menuMensagens}>
            <span>👤 Perfil</span>
            {solicitacoesPendentes > 0 && (
              <span style={styles.contadorMensagens}
                aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
                {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
              </span>
            )}
          </span>
        </div>
        
{/* MENSAGENS PRIVADAS */}
<div
  style={{
    ...styles.sidebarItem,
    ...(hoverItem === "mensagens" &&
      styles.sidebarItemHover),
  }}
  onMouseEnter={() => setHoverItem("mensagens")}
  onMouseLeave={() => setHoverItem("")}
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
  <span style={styles.menuMensagens}>
    <span>💬 Mensagens</span>
    {mensagensNaoLidas > 0 && (
      <span style={styles.contadorMensagens}
        aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
        {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
      </span>
    )}
  </span>
</div>

        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "config" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("config")}
          onMouseLeave={() => setHoverItem("")}
          onClick={() => router.push("/feed-videos")}
        >
          Feed de vídeos
        </div>

        {/* POLÍTICA DE PRIVACIDADE */}
        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "privacidade" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("privacidade")}
          onMouseLeave={() => setHoverItem("")}
          onClick={() => router.push("/politica-de-privacidade")}
        >
          🔒 Política de Privacidade
        </div>

        {/* TERMOS DE USO */}
        <div
          style={{
            ...styles.sidebarItem,
            ...(hoverItem === "termos" && styles.sidebarItemHover),
          }}
          onMouseEnter={() => setHoverItem("termos")}
          onMouseLeave={() => setHoverItem("")}
          onClick={() => router.push("/termos-de-uso")}
        >
          📜 Termos de Uso
        </div>

        <button onClick={logout} style={styles.logout}>
          Sair
        </button>
      </div>

      {/* FEED */}
      <div className="ch-feed" style={styles.feed}>
        {/* CARD PUBLICAÇÃO */}
        <div className="ch-card" style={styles.card}>
         <textarea
  value={texto}
  onChange={(e) => setTexto(e.target.value)}
  maxLength={5000}
  placeholder="No que você está pensando?"
  className="ch-textarea" style={styles.textarea}
/>

          <button onClick={publicarPost} disabled={loading} className="ch-publish" style={styles.postButton}>
            {loading ? "Analisando..." : "Publicar"}
          </button>
        </div>

        {posts
          .filter((post) => post.texto && post.texto.trim() !== "")
          .map((post) => (
            <div key={post.id} className="ch-post" style={styles.postCard}>
              <div className="ch-author" style={styles.aiHeader}>
  {post._perfis?.[0]?.foto_perfil ? (
    <img
      src={post._perfis[0].foto_perfil}
      alt="Foto do autor"
      style={{
        width: 36,
        height: 36,
        borderRadius: "50%",
        objectFit: "cover",
        marginRight: 10,
        verticalAlign: "middle",
      }}
    />
  ) : (
    <span style={{ marginRight: 10 }}>👤</span>
  )}

  {post._perfis?.[0]?.nome || "Usuário"}
</div>

              <div style={styles.postText}>
                {typeof post.texto === "string"
                  ? post.texto
                  : JSON.stringify(post.texto)}
              </div>

              <div className="ch-actions" style={styles.actions}>
                <button
                  type="button"
                  className="ch-action" style={styles.actionButton}
                  disabled={!!excluindoPosts[String(Number(post.id))]}
                  onClick={() => reagirPost(post.id, "curtir")}
                >
                  👍🏿 Curtir {post.curtir || 0}
                </button>

                <button
                  type="button"
                  className="ch-action" style={styles.actionButton}
                  disabled={!!excluindoPosts[String(Number(post.id))]}
                  onClick={() => reagirPost(post.id, "amei")}
                >
                  🖤 Amei {post.amei || 0}
                </button>

                <button
                  type="button"
                  className="ch-action" style={styles.actionButton}
                  disabled={!!excluindoPosts[String(Number(post.id))]}
                  onClick={() => {
                    setPostSelecionado(post);
                    setComentariosAberto(true);
                  }}
                >
                  💬 Comentarios ({post.comentarios?.length || 0})
                </button>

                <button
                  type="button"
                  className="ch-action" style={styles.botaoAnalisarIA}
                  aria-expanded={postComAnaliseAberta === String(post.id)}
                  disabled={!!excluindoPosts[String(Number(post.id))]}
                  onClick={() => setPostComAnaliseAberta((anterior) =>
                    anterior === String(post.id) ? null : String(post.id)
                  )}
                >
                  {postComAnaliseAberta === String(post.id)
                    ? "Ocultar análise"
                    : "Analisar texto"}
                </button>

                {podeExcluirPublicacao(post) && (
                  <button
                    type="button"
                    className="ch-action"
                    style={styles.botaoExcluirPublicacao}
                    disabled={!!excluindoPosts[String(Number(post.id))]}
                    onClick={() => excluirPublicacao(post)}
                  >
                    {excluindoPosts[String(Number(post.id))]
                      ? "Excluindo..."
                      : "Excluir publicação"}
                  </button>
                )}
              </div>

              {/* ANÁLISE JÁ SALVA DO TEXTO PUBLICADO */}
              {postComAnaliseAberta === String(post.id) && (
                <div style={styles.analisePublicada}>
                  <strong>Interpretação do Conrad IA</strong>
                  <div style={styles.textoAnalisePublicada}>
                    {(typeof post.resposta_da_api === "string" &&
                      post.resposta_da_api.trim()) ||
                      "Esta publicação não possui uma análise salva."}
                  </div>
                </div>
              )}
            </div>
          ))}
      </div>

      {/* MODAL COMENTÁRIOS */}
      {comentariosAberto && postSelecionado && (
        <div className="ch-overlay" style={styles.modalOverlay}>
          <div className="ch-comments" style={styles.commentsModal}>
            <div style={styles.commentsHeader}>
              <span>Comentários</span>

              <button
                onClick={() => setComentariosAberto(false)}
                style={styles.closeButton}
              >
                ✕
              </button>
            </div>

            <div className="ch-comments-list" style={styles.commentsList}>
              {postSelecionado.comentarios?.map((comentario, index) => (
                <div key={index} style={styles.comment}>
                  💬 {comentario}
                </div>
              ))}
            </div>

            <div className="ch-comment-area" style={styles.commentInputArea}>
              <input
                type="text"
                placeholder="Digite um comentário..."
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                className="ch-comment-input" style={styles.commentInput}
              />

              <button
                className="ch-send" style={styles.sendButton}

onClick={async () => {
  const comentarioOriginal = texto;
  const comentario = comentarioOriginal.trim();

  if (!comentario || !postSelecionado) return;

  if (comentario.length > 1000) {
    alert("O comentário deve ter no máximo 1000 caracteres.");
    return;
  }

  const token = localStorage.getItem("token");

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return;
  }

  const postId = postSelecionado.id;

  try {
    const resposta = await fetch(
      "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/PATCH",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          post_id: postId,
          tipo: "comentar",
          comentario: comentario,
        }),
      }
    );

    const dados = await resposta.json();

    if (resposta.status === 401) {
      alert("Sua sessão expirou. Faça login novamente.");
      return;
    }

    if (!resposta.ok) {
      throw new Error(
        dados?.message || "Erro ao enviar comentário."
      );
    }

    if (
      dados.id !== postId ||
      !Array.isArray(dados.comentarios)
    ) {
      throw new Error("Resposta inválida do servidor.");
    }

    if (localStorage.getItem("token") !== token) return;

    consultaPostsRef.current?.abort();

    setTexto((atual) =>
      atual === comentarioOriginal ? "" : atual
    );

    setPosts((anteriores) =>
      anteriores.map((post) =>
        post.id === postId
          ? {
              ...post,
              comentarios: dados.comentarios,
            }
          : post
      )
    );

    setPostSelecionado((anterior) =>
      anterior && anterior.id === postId
        ? {
            ...anterior,
            comentarios: dados.comentarios,
          }
        : anterior
    );
  } catch (error) {
    console.error("Erro ao enviar comentário:", error);
    alert("Erro ao enviar comentário.");
  }
}}

              >
                Enviar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL IA */}
      {mostrarModal && (
        <div className="ch-overlay" style={styles.modalOverlay}>
          <div className="ch-modal" style={styles.modal}>
           <div style={styles.modalTitle}>Conrad IA</div>

            <div className="ch-modal-text" style={styles.modalText}>{respostaIA}</div>

            <div className="ch-modal-buttons" style={styles.modalButtons}>
             <button
  onClick={() => {
    setMostrarModal(false);
    setAnaliseId(null);
    setRespostaIA("");
    setTextoPendente("");
  }}
  style={styles.cancelButton}
>
  Cancelar
</button>

              <button
                onClick={confirmarPostagem}
                style={styles.confirmButton}
              >
                Postar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    display: "flex",
    backgroundColor: "#f0f2f5",
    minHeight: "100vh",
    fontFamily: "Inter, sans-serif",
  },

  navbar: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 20px",
    borderBottom: "1px solid #ddd",
    zIndex: 1000,
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 10,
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
  padding: 10,
  borderRadius: 20,
  border: "1px solid #ddd",
  width: "100%",
  outline: "none",
},

resultadosPesquisa: {
  position: "absolute",
  top: "calc(100% + 8px)",
  right: 0,
  width: "min(340px, 90vw)",
  maxHeight: 360,
  overflowY: "auto",
  backgroundColor: "white",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
  zIndex: 1100,
},

usuarioResultado: {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "11px 14px",
  borderBottom: "1px solid #f0f0f0",
},

fotoUsuarioPesquisa: {
  width: 42,
  height: 42,
  borderRadius: "50%",
  objectFit: "cover",
  flexShrink: 0,
},

fotoUsuarioVazia: {
  width: 42,
  height: 42,
  borderRadius: "50%",
  backgroundColor: "#f0f2f5",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
},

dadosUsuarioPesquisa: {
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
},

nomeUsuarioPesquisa: {
  fontSize: 14,
  color: "#111827",
  overflowWrap: "anywhere",
},

usernamePesquisa: {
  fontSize: 13,
  color: "#6b7280",
  overflowWrap: "anywhere",
},

mensagemPesquisa: {
  padding: 15,
  color: "#6b7280",
  fontSize: 14,
},

erroPesquisa: {
  padding: 15,
  color: "#b91c1c",
  fontSize: 14,
},

  sidebar: {
    width: 220,
    backgroundColor: "white",
    height: "100vh",
    paddingTop: 80,
    paddingLeft: 15,
    position: "fixed",
    left: 0,
    borderRight: "1px solid #ddd",
  },

  sidebarItem: {
    padding: "12px 14px",
    cursor: "pointer",
    borderRadius: 10,
    marginBottom: 8,
    transition: "all 0.2s ease",
    fontWeight: 500,
    color: "#333",
  },

  menuMensagens: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  contadorMensagens: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 24,
    height: 24,
    padding: "0 5px",
    boxSizing: "border-box",
    borderRadius: 999,
    backgroundColor: "#1877f2",
    color: "#fff",
    fontSize: 12,
    fontWeight: 700,
    flexShrink: 0,
  },
  sidebarItemHover: {
    backgroundColor: "#e7f3ff",
    color: "#1877f2",
    transform: "translateX(5px)",
  },

  logout: {
    marginTop: 20,
    backgroundColor: "#000",
    color: "white",
    border: "none",
    padding: "12px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  feed: {
    marginLeft: 240,
    marginTop: 80,
    padding: 20,
    width: "100%",
    maxWidth: 650,
  },

  card: {
    backgroundColor: "white",
    padding: 18,
    borderRadius: 16,
    marginBottom: 20,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
  },

  textarea: {
    width: "100%",
    minHeight: 90,
    borderRadius: 12,
    border: "1px solid #ddd",
    padding: 12,
    resize: "none",
    outline: "none",
    fontSize: 16,
  },

  postButton: {
    marginTop: 12,
    backgroundColor: "#000",
    color: "white",
    border: "none",
    padding: "12px 18px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  postCard: {
    backgroundColor: "white",
    padding: 18,
    borderRadius: 16,
    marginBottom: 14,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
  },

  aiHeader: {
    fontWeight: "bold",
    marginBottom: 10,
    fontSize: 18,
  },

  postText: {
    color: "#333",
    fontSize: 16,
    lineHeight: 1.5,
    marginBottom: 15,
    wordBreak: "break-word",
  },

  actions: {
    display: "flex",
    gap: 12,
    marginTop: 10,
    paddingTop: 10,
    borderTop: "1px solid #eee",
    flexWrap: "wrap",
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

  botaoExcluirPublicacao: {
    backgroundColor: "#fff",
    color: "#b91c1c",
    border: "1px solid #e5b5b5",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 15,
    fontWeight: "bold",
    cursor: "pointer",
  },

  actionButton: {
    border: "none",
    backgroundColor: "#f0f2f5",
    padding: "10px 14px",
    borderRadius: 10,
    cursor: "pointer",
    fontSize: 15,
    color: "black",
  },

  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2000,
  },

  modal: {
    backgroundColor: "white",
    padding: 25,
    borderRadius: 16,
    width: 400,
  },

  modalTitle: {
    fontWeight: "bold",
    marginBottom: 15,
    fontSize: 20,
  },

  modalText: {
    marginBottom: 20,
    lineHeight: 1.5,
  },

  modalButtons: {
    display: "flex",
    justifyContent: "space-between",
  },

  cancelButton: {
    backgroundColor: "#999",
    color: "white",
    border: "none",
    padding: "10px 16px",
    borderRadius: 10,
    cursor: "pointer",
  },

  confirmButton: {
    backgroundColor: "#22c55e",
    color: "white",
    border: "none",
    padding: "10px 16px",
    borderRadius: 10,
    cursor: "pointer",
  },

  commentsModal: {
    backgroundColor: "white",
    width: 500,
    maxHeight: "80vh",
    borderRadius: 16,
    padding: 20,
    display: "flex",
    flexDirection: "column",
  },

  commentsHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    fontWeight: "bold",
    fontSize: 18,
  },

  closeButton: {
    border: "none",
    background: "transparent",
    fontSize: 20,
    cursor: "pointer",
  },

  commentsList: {
    flex: 1,
    overflowY: "auto",
    marginBottom: 15,
  },

  comment: {
    backgroundColor: "#f0f2f5",
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },

  commentInputArea: {
    display: "flex",
    gap: 10,
  },

  commentInput: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    border: "1px solid #ccc",
    outline: "none",
  },

  sendButton: {
    backgroundColor: "black",
    color: "white",
    border: "none",
    padding: "10px 16px",
    borderRadius: 10,
    cursor: "pointer",
  },
};