"use client";

import "@fontsource/inter";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const XANO_BASE =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3";

// Rotas existentes do Conrad IA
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
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  const [telaMobile, setTelaMobile] = useState(null);
  const menuMobileRef = useRef(false);

  function alterarMenuMobile(aberto) {
    menuMobileRef.current = aberto;
    setMenuMobileAberto(aberto);
  }

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function atualizarTela() {
      setTelaMobile(media.matches);
      if (!media.matches) {
        menuMobileRef.current = false;
        setMenuMobileAberto(false);
      }
    }
    atualizarTela();
    media.addEventListener("change", atualizarTela);
    return () => media.removeEventListener("change", atualizarTela);
  }, []);

  const [mensagensNaoLidas, setMensagensNaoLidas] = useState(0);
  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState(0);

  const [recarregarContador, setRecarregarContador] = useState(0);
  const limiteContadorRef = useRef(0);

  // Contador geral: uma consulta por vez, somente com a página visível.
  useEffect(() => {
    if (!autenticado) return;
    let ativo = true;
    let timer;
    let controller;
    let emConsulta = false;
    let proximaConsulta = limiteContadorRef.current;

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
        if (ativo && intervalo >= 120000) limiteContadorRef.current = proximaConsulta;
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
  }, [autenticado, recarregarContador]);

  // Contador de solicitações de amizade: uma consulta por vez, somente com a página visível.
  useEffect(() => {
    if (!autenticado) return;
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
  }, [autenticado]);



  const [busca, setBusca] = useState("");
  const [usuarios, setUsuarios] = useState([]);
  const [pesquisando, setPesquisando] = useState(false);
  const [erroPesquisa, setErroPesquisa] = useState("");
  const [mostrarResultados, setMostrarResultados] =
    useState(false);

  const areaPesquisaRef = useRef(null);

  // Histórico por contato, com atualização automática, manual e após o envio.
  const [destinatario, setDestinatario] = useState(null);
  const [conversas, setConversas] = useState([]);
  const [carregandoConversas, setCarregandoConversas] = useState(true);
  const [erroConversas, setErroConversas] = useState("");
  const [recarregarConversas, setRecarregarConversas] = useState(0);
  const [historico, setHistorico] = useState({});
  const [consulta, setConsulta] = useState({ id: null, carregando: false, erro: "" });
  const [recarregar, setRecarregar] = useState(0);
  const contatoId = destinatario?.users_id;
  const contatoAtualRef = useRef(null);
  // Evita que uma resposta anterior à confirmação de leitura restaure o contador.
  const versoesLeituraRef = useRef(new Map());
  const corpoConversaRef = useRef(null);
  const mensagens = historico[contatoId] || [];
  const [textoMensagem, setTextoMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [avisoEnvio, setAvisoEnvio] = useState("");

  // Verifica se existe uma sessão de login.
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/");
      return;
    }

    setAutenticado(true);
  }, [router]);

  // Carrega as conversas existentes sem exigir pesquisa de contatos.
  useEffect(() => {
    if (!autenticado) return;
    const controller = new AbortController();
    let timer;
    let atraso = 45000;
    let falhas = 0;
    function agendar() {
      if (!controller.signal.aborted) timer = setTimeout(() => {
        if (document.hidden) agendar();
        else carregarConversas();
      }, atraso);
    }
    setCarregandoConversas(true);
    setErroConversas("");

    async function carregarConversas() {
      try {
        const token = localStorage.getItem("token");
        if (!token) { router.replace("/"); return; }
        const versoesConsulta = new Map(versoesLeituraRef.current);
        const resposta = await fetch(`${XANO_BASE}/listar_conversas_privadas`, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          signal: controller.signal,
          cache: "no-store",
        });
        if (!resposta.ok) {
          if (resposta.status === 429) atraso = 120000;
          throw new Error(resposta.status === 429
            ? "Limite temporário do Xano. Tente novamente mais tarde."
            : `Não foi possível carregar as conversas (${resposta.status}).`);
        }
        const dados = await resposta.json();
        if (!Array.isArray(dados)) throw new Error("Resposta inesperada das conversas.");
        if (controller.signal.aborted) return;
        const ids = new Set();
        const lista = dados.map((item) => ({ ...item, users_id: Number(item.users_id) }))
          .filter((item) => {
            if (!Number.isInteger(item.users_id) || item.users_id <= 0 || ids.has(item.users_id)) return false;
            ids.add(item.users_id);
            return true;
          })
          .sort((a, b) => Number(b.created_at || 0) - Number(a.created_at || 0));
        falhas = 0;
        atraso = 45000;
        setErroConversas("");
        setConversas((atual) => {
          const listaAtualizada = lista.map((item) => {
            const versaoAnterior = versoesConsulta.get(item.users_id) || 0;
            const versaoAtual = versoesLeituraRef.current.get(item.users_id) || 0;
            if (versaoAnterior !== versaoAtual) {
              return { ...item, mensagens_nao_lidas: 0 };
            }
            return item;
          });
          const nova = [...listaAtualizada, ...atual.filter((item) => !ids.has(item.users_id))];
          return JSON.stringify(atual) === JSON.stringify(nova) ? atual : nova;
        });
        // A seleção automática no computador é feita pelo efeito abaixo.
        // No celular, a lista fica aberta até o usuário escolher um contato.
      } catch (erro) {
        if (!controller.signal.aborted) {
          falhas += 1;
          atraso = Math.max(atraso, Math.min(300000, 45000 * 2 ** Math.min(falhas, 3)));
          setErroConversas(erro.message || "Falha ao carregar conversas.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setCarregandoConversas(false);
          agendar();
        }
      }
    }
    carregarConversas();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [autenticado, recarregarConversas, router]);

  // Mantém a abertura automática da conversa mais recente no computador.
  useEffect(() => {
    if (telaMobile === false && contatoAtualRef.current === null && conversas.length > 0) {
      contatoAtualRef.current = conversas[0].users_id;
      setDestinatario(conversas[0]);
    }
  }, [telaMobile, conversas]);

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

  useEffect(() => {
    if (!autenticado || !contatoId) return;
    const controller = new AbortController();
    let timer;
    let atraso = 20000;
    let falhas = 0;
    function agendar() {
      if (!controller.signal.aborted) timer = setTimeout(() => {
        if (document.hidden) agendar();
        else carregarHistorico();
      }, atraso);
    }
    setConsulta({ id: contatoId, carregando: true, erro: "" });

    async function carregarHistorico() {
      try {
        const token = localStorage.getItem("token");
        if (!token) { router.replace("/"); return; }
        const url = new URL(`${XANO_BASE}/listar_mensagens_privadas`);
        url.searchParams.set("outro_usuario_id", String(contatoId));
        const resposta = await fetch(url.toString(), {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          signal: controller.signal,
          cache: "no-store",
        });
        if (!resposta.ok) {
          if (resposta.status === 429) atraso = 120000;
          throw new Error(resposta.status === 429
            ? "Limite temporário do Xano. Tente atualizar mais tarde."
            : `Não foi possível carregar o histórico (${resposta.status}).`);
        }
        const dados = await resposta.json();
        if (!Array.isArray(dados)) throw new Error("Resposta inesperada do histórico.");
        if (controller.signal.aborted) return;
        falhas = 0;
        atraso = 20000;
        setHistorico((atual) => JSON.stringify(atual[contatoId]) === JSON.stringify(dados)
          ? atual : { ...atual, [contatoId]: dados });
        setConsulta({ id: contatoId, carregando: false, erro: "" });

        // Só confirma leitura de mensagens recebidas na conversa visível.
        const recebidasNaoLidas = dados.filter((msg) =>
          Number(msg.remetente_id) === contatoId && msg._lida === false
        );
        if (recebidasNaoLidas.length > 0 && !document.hidden &&
            contatoAtualRef.current === contatoId && !menuMobileRef.current && !controller.signal.aborted) {
          try {
            const leitura = await fetch(`${XANO_BASE}/marcar_mensagens_como_lidas`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({ outro_usuario_id: contatoId }),
              signal: controller.signal,
              cache: "no-store",
            });
            if (leitura.status === 429) atraso = Math.max(atraso, 120000);
            if (!leitura.ok) throw new Error(`Falha ao confirmar leitura (${leitura.status}).`);
            const resultado = await leitura.json();
            if (resultado?.success !== true) throw new Error("Leitura não confirmada pelo servidor.");
            if (!controller.signal.aborted) {
              const idsLidos = new Set(recebidasNaoLidas.map((msg) => String(msg.id)));
              // Zera apenas a conversa cuja leitura foi confirmada pelo Xano.
              versoesLeituraRef.current.set(
                contatoId,
                (versoesLeituraRef.current.get(contatoId) || 0) + 1
              );
              setConversas((atual) => atual.map((item) =>
                item.users_id === contatoId
                  ? { ...item, mensagens_nao_lidas: 0 }
                  : item
              ));
              setRecarregarContador((valor) => valor + 1);
              setHistorico((atual) => ({
                ...atual,
                [contatoId]: (atual[contatoId] || []).map((msg) =>
                  idsLidos.has(String(msg.id)) ? { ...msg, _lida: true } : msg
                ),
              }));
            }
          } catch (erroLeitura) {
            if (!controller.signal.aborted) {
              atraso = Math.max(atraso, 45000);
              console.warn("Não foi possível confirmar a leitura:", erroLeitura);
            }
          }
        }
      } catch (erro) {
        if (controller.signal.aborted) return;
        falhas += 1;
        atraso = Math.max(atraso, Math.min(300000, 20000 * 2 ** Math.min(falhas, 4)));
        setConsulta({ id: contatoId, carregando: false, erro: erro.message || "Falha ao carregar mensagens." });
      } finally {
        agendar();
      }
    }
    carregarHistorico();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [autenticado, contatoId, recarregar, router]);

  useEffect(() => {
    const corpo = corpoConversaRef.current;
    if (corpo) corpo.scrollTop = corpo.scrollHeight;
  }, [historico, contatoId]);

  function selecionarDestinatario(usuario) {
    // Na API de pesquisa, users_id representa o ID da tabela users.
    const id = Number(usuario.users_id);
    if (!Number.isInteger(id) || id <= 0) {
      setErroPesquisa("Não foi possível identificar este usuário.");
      return;
    }

    const escolhido = {
      users_id: id,
      nome: usuario.nome || "Usuário",
      username: usuario.username || usuario["nome de usuário"] || "",
      foto_perfil: usuario.foto_perfil || "",
      ultima_mensagem: usuario.ultima_mensagem,
      created_at: usuario.created_at,
      remetente_id: usuario.remetente_id,
      destinatario_id: usuario.destinatario_id,
      _lida: usuario._lida,
      mensagens_nao_lidas: usuario.mensagens_nao_lidas ?? 0,
    };

    if (enviando) return;
    contatoAtualRef.current = id;
    alterarMenuMobile(false);
    setDestinatario(escolhido);
    setRecarregar((valor) => valor + 1);
    setConversas((atual) => {
      const existente = atual.find((item) => item.users_id === id);
      if (existente) return atual;
      return [...atual, escolhido];
    });
    setBusca("");
    setMostrarResultados(false);
    setErroEnvio("");
    setAvisoEnvio("");
    setTextoMensagem("");
  }

  function voltarParaConversas() {
    if (enviando) return;
    contatoAtualRef.current = null;
    setDestinatario(null);
    setMostrarResultados(false);
    setBusca("");
    setTextoMensagem("");
    setErroEnvio("");
    setAvisoEnvio("");
  }

  async function enviarMensagem(evento) {
    evento.preventDefault();
    if (enviando || !destinatario) return;

    const conteudo = textoMensagem.trim();
    if (!conteudo) {
      setErroEnvio("Digite uma mensagem antes de enviar.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/");
      return;
    }

    setEnviando(true);
    setErroEnvio("");
    setAvisoEnvio("");

    try {
      const resposta = await fetch(`${XANO_BASE}/enviar_mensagem_privada`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          destinatario_id: destinatario.users_id,
          conteudo,
        }),
      });

      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok) {
        const detalhe =
          typeof dados?.message === "string"
            ? dados.message
            : typeof dados?.error === "string"
              ? dados.error
              : "Não foi possível enviar a mensagem.";
        throw new Error(detalhe);
      }

      const id = destinatario.users_id;
      if (dados?.id != null) {
        setHistorico((atual) => ({
          ...atual,
          [id]: [...(atual[id] || []).filter((msg) => String(msg.id) !== String(dados.id)), {
            ...dados,
            destinatario_id: id,
            conteudo: dados.conteudo ?? conteudo,
          }],
        }));
      }
      if (contatoAtualRef.current === id) setRecarregar((valor) => valor + 1);
      setConversas((atual) => [
        { ...destinatario, ...atual.find((item) => item.users_id === id),
          ultima_mensagem: dados?.conteudo ?? conteudo,
          created_at: dados?.created_at ?? Date.now() },
        ...atual.filter((item) => item.users_id !== id),
      ]);
      setRecarregarConversas((valor) => valor + 1);
      setTextoMensagem("");
      setAvisoEnvio("Mensagem enviada com sucesso.");
    } catch (erro) {
      console.error("Erro ao enviar mensagem:", erro);
      setErroEnvio(erro.message || "Falha ao enviar a mensagem.");
    } finally {
      setEnviando(false);
    }
  }

  // Botão de sair.
  function logout() {
    localStorage.removeItem("token");
    setSolicitacoesPendentes(0);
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
    <div className="conrad-mensagens" style={styles.page}>
      <style>{`
        .conrad-mensagens .cm-toggle, .conrad-mensagens .cm-backdrop, .conrad-mensagens .cm-voltar { display: none; }
        @media (max-width: 767px) {
          .conrad-mensagens { width: 100%; min-width: 0; }
          .conrad-mensagens .cm-navbar { height: 114px !important; padding: 8px 12px !important; display: grid !important; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: 44px 42px; gap: 8px; }
          .conrad-mensagens .cm-logo { min-width: 0; white-space: nowrap; }
          .conrad-mensagens .cm-toggle { display: inline-flex; position: relative; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px solid #ddd; border-radius: 10px; background: white; color: #111; font-size: 24px; cursor: pointer; }
          .conrad-mensagens .cm-badge { position: absolute; top: -5px; right: -4px; border-radius: 999px; background: #1877f2; color: white; font-size: 11px; min-width: 20px; padding: 2px 4px; }
          .conrad-mensagens .cm-search-area { grid-column: 1 / -1; width: 100% !important; max-width: none !important; min-width: 0; }
          .conrad-mensagens .cm-search { height: 42px; font-size: 16px; padding: 10px 16px !important; }
          .conrad-mensagens .cm-results { width: 100% !important; box-sizing: border-box; max-height: min(360px, 50dvh) !important; }
          .conrad-mensagens .cm-sidebar { display: none; top: 114px !important; width: min(300px, 86vw) !important; padding: 12px !important; z-index: 999; overscroll-behavior: contain; }
          .conrad-mensagens .cm-sidebar.cm-open { display: block; }
          .conrad-mensagens .cm-backdrop { display: block; position: fixed; inset: 114px 0 0; border: 0; background: rgba(0,0,0,.45); z-index: 998; }
          .conrad-mensagens .cm-content { margin: 0 !important; padding: 126px 12px 24px !important; width: 100%; box-sizing: border-box; min-width: 0; }
          .conrad-mensagens .cm-card { min-height: 0 !important; overflow-wrap: anywhere; }
          .conrad-mensagens .cm-card-header { padding: 16px !important; }
          .conrad-mensagens .cm-grid { display: block !important; min-height: 0 !important; }
          .conrad-mensagens .cm-list { padding: 14px !important; border-right: 0 !important; }
          .conrad-mensagens .cm-grid.cm-chat-open .cm-list { display: none; }
          .conrad-mensagens .cm-grid:not(.cm-chat-open) .cm-chat { display: none !important; }
          .conrad-mensagens .cm-chat { min-height: 0 !important; }
          .conrad-mensagens .cm-chat-header { padding: 12px 14px !important; }
          .conrad-mensagens .cm-voltar { display: inline-flex; align-self: flex-start; align-items: center; min-height: 44px; padding: 8px 12px; background: #f0f2f5; color: #111; border: 0; border-radius: 10px; font-size: 14px; cursor: pointer; }
          .conrad-mensagens .cm-history { padding: 14px !important; min-height: 160px !important; max-height: 46vh !important; max-height: 46dvh !important; overscroll-behavior-y: auto; }
          .conrad-mensagens .cm-form { padding: 12px !important; flex-shrink: 0; }
          .conrad-mensagens .cm-input { font-size: 16px !important; min-height: 44px; box-sizing: border-box; }
          .conrad-mensagens .cm-send { min-height: 44px; flex-shrink: 0; padding: 0 12px !important; }
          .conrad-mensagens .cm-contact { min-height: 56px; }
          .conrad-mensagens .cm-refresh { min-height: 44px; }
        }
      `}</style>
      {/* BARRA SUPERIOR */}
      <header className="cm-navbar" style={styles.navbar}>
        <button
          type="button"
          onClick={() => router.push("/feed")}
          className="cm-logo" style={styles.logoArea}
        >
          <img
            src="/logo/logo-simbolo.png"
            alt="Logo do Conrad IA"
            style={styles.logoImage}
          />

          <span style={styles.logoText}>
  Conrad IA
</span>
        </button>

        <button type="button" className="cm-toggle"
          aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuMobileAberto} aria-controls="conrad-mensagens-menu"
          onClick={() => { alterarMenuMobile(!menuMobileAberto); setMostrarResultados(false); }}>
          <span aria-hidden="true">{menuMobileAberto ? "✕" : "☰"}</span>
          {mensagensNaoLidas > 0 && <span className="cm-badge" aria-label={`${mensagensNaoLidas} mensagens não lidas`}>{mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}</span>}
          {solicitacoesPendentes > 0 && (
            <span className="cm-badge" style={mensagensNaoLidas > 0 ? { right: "auto", left: -4 } : undefined}
              aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </button>
        {/* PESQUISA DE USUÁRIOS */}
        <div
          ref={areaPesquisaRef}
          className="cm-search-area" style={styles.searchArea}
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
            className="cm-search" style={styles.search}
          />

          {mostrarResultados && busca.trim() !== "" && (
            <div className="cm-results" style={styles.resultadosPesquisa}>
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
                  <div
                    key={
                      usuario.id ??
                      usuario.users_id
                    }
                    style={{ ...styles.usuarioResultado, cursor: "default", boxSizing: "border-box" }}
                  >
                    <button
                      type="button"
                      style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0, padding: 0, border: 0, background: "transparent", textAlign: "left", fontFamily: "inherit", color: "inherit", cursor: "pointer", overflowWrap: "anywhere" }}
                      onClick={() => router.push(`/perfil?users_id=${usuario.users_id}`)}
                      disabled={enviando}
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
                    <button
                      type="button"
                      style={{ border: 0, borderRadius: 8, background: "#e7f3ff", color: "#1877f2", padding: "8px", minHeight: 44, flexShrink: 0, cursor: "pointer", fontFamily: "inherit" }}
                      onClick={() => selecionarDestinatario(usuario)}
                      disabled={enviando}
                      aria-label={`Enviar mensagem para ${usuario.nome || "usuário"}`}
                    >
                      💬 Mensagem
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </header>

      {/* MENU LATERAL */}
      {menuMobileAberto && <button type="button" className="cm-backdrop" aria-label="Fechar menu" onClick={() => alterarMenuMobile(false)} />}
      <aside id="conrad-mensagens-menu" className={`cm-sidebar ${menuMobileAberto ? "cm-open" : ""}`} style={styles.sidebar}>
       <nav aria-label="Menu do Conrad IA">
          {itensMenu.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                alterarMenuMobile(false);
                router.push(item.rota);
              }}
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
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {item.texto}
                  {item.id === "perfil" && solicitacoesPendentes > 0 && (
                    <span style={contadorMensagens} aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
                      {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
                    </span>
                  )}
                  {item.id === "mensagens" && mensagensNaoLidas > 0 && (
                    <span style={contadorMensagens} aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
                      {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
                    </span>
                  )}
                </span>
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
      <main className="cm-content" style={styles.content}>
        <div className="cm-card" style={styles.mensagensCard}>
          <div className="cm-card-header" style={styles.cardHeader}>
            <h1 style={styles.titulo}>
              💬 Mensagens
            </h1>

            <p style={styles.subtitulo}>
             Converse com seus amigos no Conrad IA.
            </p>
          </div>

          {/* ESTRUTURA DO MENSAGEIRO */}
          <div className={`cm-grid ${destinatario ? "cm-chat-open" : ""}`} style={styles.areaMensagens}>
            {/* LISTA DE CONVERSAS */}
            <section className="cm-list" style={styles.listaConversas}>
              <h2 style={styles.tituloSecao}>
                Conversas
              </h2>

              <button type="button" className="cm-refresh" style={styles.atualizarHistorico}
                disabled={carregandoConversas || enviando}
                onClick={() => setRecarregarConversas((valor) => valor + 1)}>
                Atualizar conversas
              </button>
              {carregandoConversas && <p style={styles.avisoSemHistorico}>Carregando conversas...</p>}
              {erroConversas && <p role="alert" style={styles.erroEnvio}>{erroConversas}</p>}
              {conversas.length === 0 ? (
                carregandoConversas || erroConversas ? null : (
                <div style={styles.estadoVazioLista}>
                  Pesquise um amigo pelo nome na barra superior e selecione-o para começar.
                </div>
                )
              ) : (
                conversas.map((contato) => (
                  <button
                    key={contato.users_id}
                    type="button"
                    onClick={() => {
                      selecionarDestinatario(contato);
                    }}
                    className="cm-contact"
                    style={{
                      ...styles.contatoBotao,
                      ...(destinatario?.users_id === contato.users_id
                        ? styles.contatoAtivo
                        : {}),
                    }}
                  >
                    {obterUrlImagem(contato.foto_perfil) ? (
                      <img
                        src={obterUrlImagem(contato.foto_perfil)}
                        alt=""
                        style={styles.fotoUsuario}
                      />
                    ) : (
                      <div style={styles.fotoVazia}>👤</div>
                    )}
                    <span style={styles.dadosUsuario}>
                      <strong>{contato.nome}</strong>
                      <small style={styles.username}>
                        {contato.username ? `@${contato.username}` : "Contato"}
                      </small>
                      {contato.ultima_mensagem != null && (
                        <small style={styles.previaMensagem}>{contato.ultima_mensagem}</small>
                      )}
                    </span>
                    {Number.isInteger(contato.mensagens_nao_lidas) && contato.mensagens_nao_lidas > 0 && (
                      <span
                        style={contadorMensagens}
                        aria-label={`${contato.mensagens_nao_lidas} mensagens não lidas`}
                      >
                        {contato.mensagens_nao_lidas > 99 ? "99+" : contato.mensagens_nao_lidas}
                      </span>
                    )}
                  </button>
                ))
              )}
            </section>

            {/* JANELA DE CONVERSA */}
            <section className="cm-chat" style={styles.areaConversa}>
              {!destinatario ? (
                <div style={styles.conversaVazia}>
                  <div style={styles.iconeMensagem}>💬</div>
                  <h2 style={styles.tituloConversa}>Bem-vindo às mensagens!</h2>
                  <p style={styles.textoConversa}>
                    Pesquise um usuário na barra superior e selecione-o para enviar
                    sua primeira mensagem privada.
                  </p>
                </div>
              ) : (
                <>
                  <div className="cm-chat-header" style={styles.cabecalhoConversa}>
                    <button type="button" className="cm-voltar" onClick={voltarParaConversas} disabled={enviando}>← Voltar às conversas</button>
                    <strong>{destinatario.nome}</strong>
                    <span style={styles.username}>
                      {destinatario.username ? `@${destinatario.username}` : "Mensagem privada"}
                    </span>
                    <button type="button" className="cm-refresh" style={styles.atualizarHistorico}
                      disabled={consulta.carregando || enviando}
                      onClick={() => {
                        setRecarregar((valor) => valor + 1);
                        setRecarregarConversas((valor) => valor + 1);
                      }}>
                      Atualizar mensagens
                    </button>
                  </div>
                  <div ref={corpoConversaRef} className="cm-history" style={styles.corpoConversa}>
                    {consulta.id === contatoId && consulta.erro && (
                      <p role="alert" style={styles.erroEnvio}>{consulta.erro}</p>
                    )}
                    {(consulta.id !== contatoId || consulta.carregando) && (
                      <p style={styles.avisoSemHistorico}>Carregando mensagens...</p>
                    )}
                    {consulta.id === contatoId && !consulta.carregando && !consulta.erro && mensagens.length === 0 && (
                      <p style={styles.avisoSemHistorico}>Nenhuma mensagem nesta conversa. Digite abaixo para começar.</p>
                    )}
                    {mensagens.map((msg) => {
                      // A API só retorna mensagens entre o usuário autenticado e o contato.
                      const enviada = Number(msg.destinatario_id) === contatoId;
                      return (
                        <div key={msg.id} style={{ ...styles.bolhaMensagem, ...(enviada ? {} : styles.bolhaRecebida) }}>
                          {msg.conteudo}
                          {enviada && (
                            <span style={{ ...styles.statusLeitura, color: msg._lida === true ? "#1877f2" : "#6b7280" }}
                              title={msg._lida === true ? "Lida pelo destinatário" : "Enviada"}>
                              {msg._lida === true ? "✓✓ Lida" : "✓ Enviada"}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={enviarMensagem} className="cm-form" style={styles.formularioMensagem}>
                    {erroEnvio && <p role="alert" style={styles.erroEnvio}>{erroEnvio}</p>}
                    {avisoEnvio && <p role="status" style={styles.sucessoEnvio}>{avisoEnvio}</p>}
                    <div style={styles.linhaEnvio}>
                      <input
                        type="text"
                        value={textoMensagem}
                        onChange={(evento) => {
                          setTextoMensagem(evento.target.value);
                          setErroEnvio("");
                          setAvisoEnvio("");
                        }}
                        placeholder="Digite sua mensagem..."
                        aria-label="Mensagem privada"
                        className="cm-input" style={styles.campoMensagem}
                        disabled={enviando}
                      />
                      <button
                        type="submit"
                        className="cm-send" style={styles.botaoEnviar}
                        disabled={enviando || !textoMensagem.trim()}
                      >
                        {enviando ? "Enviando..." : "Enviar"}
                      </button>
                    </div>
                  </form>
                </>
              )}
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
    minWidth: 0,
    minHeight: 470,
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

  contatoBotao: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    padding: "12px 8px",
    border: "none",
    borderRadius: 10,
    backgroundColor: "transparent",
    textAlign: "left",
    cursor: "pointer",
    marginBottom: 8,
  },
  contatoAtivo: {
    backgroundColor: "#e7f3ff",
  },
  conversaVazia: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    flex: 1,
    padding: 32,
  },
  cabecalhoConversa: {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    padding: "16px 20px",
    borderBottom: "1px solid #eee",
  },
  corpoConversa: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 12,
    flex: 1,
    padding: 20,
    minHeight: 240,
    maxHeight: 420,
    overflowY: "auto",
  },
  bolhaMensagem: {
    backgroundColor: "#e7f3ff",
    borderRadius: 16,
    padding: "10px 14px",
    maxWidth: "85%",
    textAlign: "left",
    overflowWrap: "anywhere",
    fontSize: 14,
  },
  statusLeitura: {
    display: "block",
    textAlign: "right",
    fontSize: 11,
    marginTop: 5,
  },
  bolhaRecebida: {
    alignSelf: "flex-start",
    backgroundColor: "#f0f2f5",
  },
  previaMensagem: {
    color: "#666",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "100%",
  },
  atualizarHistorico: {
    alignSelf: "flex-start",
    border: "none",
    background: "transparent",
    color: "#1877f2",
    fontSize: 13,
    cursor: "pointer",
    padding: "4px 0",
  },
  avisoSemHistorico: {
    alignSelf: "center",
    textAlign: "center",
    color: "#777",
    fontSize: 12,
    lineHeight: 1.5,
  },
  formularioMensagem: {
    padding: 16,
    borderTop: "1px solid #eee",
  },
  linhaEnvio: {
    display: "flex",
    gap: 10,
  },
  campoMensagem: {
    flex: 1,
    minWidth: 0,
    border: "1px solid #ddd",
    borderRadius: 10,
    padding: 12,
    fontFamily: "inherit",
    fontSize: 14,
  },
  botaoEnviar: {
    backgroundColor: "#1877f2",
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "0 16px",
    fontWeight: 600,
    cursor: "pointer",
  },
  erroEnvio: {
    color: "#b42318",
    fontSize: 13,
    margin: "0 0 10px",
  },
  sucessoEnvio: {
    color: "#177245",
    fontSize: 13,
    margin: "0 0 10px",
  },
  avisoDesenvolvimento: {
    fontSize: 13,
    color: "#777",
    marginTop: 20,
  },
};

const contadorMensagens = { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 24, height: 24, padding: "0 5px", boxSizing: "border-box", borderRadius: 999, backgroundColor: "#1877f2", color: "#fff", fontSize: 12, fontWeight: 700, marginLeft: "auto", flexShrink: 0 };