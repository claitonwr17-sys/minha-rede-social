"use client";

import "@fontsource/inter";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const XANO_BASE =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3";

const XANO_POST_URL = `${XANO_BASE}/publicacoes_videos`;
const XANO_GET_URL = `${XANO_BASE}/listar-publicacoes-videos`;
const XANO_INICIAR_ANALISE_URL = `${XANO_BASE}/iniciar_analise_video`;
const XANO_CONSULTAR_ANALISE_URL = `${XANO_BASE}/consultar_analise_video`;

const XANO_SALVAR_VIDEO_GCS_URL =
  `${XANO_BASE}/salvar_video_gcs`;

// =====================================================
// AUTENTICAÇÃO E PERFIS
// =====================================================

function obterToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("token") || "";
}

function headersAutenticados() {
  const token = obterToken();

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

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


function obterPerfilDoVideo(item) {
  if (!item) return null;

  const fontes = [
    item._perfis_of_users,
    item._perfis,
    item.perfis,
    item.perfil,
  ];

  for (const fonte of fontes) {
    if (Array.isArray(fonte)) {
      if (fonte.length > 0) {
        return fonte[0];
      }
    } else if (fonte && typeof fonte === "object") {
      return fonte;
    }
  }

  return null;
}


function obterIdAutor(item) {
  return (
    item?.id_do_usuário ??
    item?.usuario_id ??
    item?._usuario_id ??
    null
  );
}

function podeExcluirConClip(item, perfilAtual) {
  const autorId = Number(item?.usuario_id);
  const usuarioId = Number(perfilAtual?.users_id);
  const postId = Number(item?.id);
  return (
    Number.isSafeInteger(postId) && postId > 0 &&
    Number.isSafeInteger(usuarioId) && usuarioId > 0 &&
    Number.isSafeInteger(autorId) && autorId === usuarioId
  );
}

function obterAutorVideo(item, perfilAtual) {
  const perfil = obterPerfilDoVideo(item);

  if (perfil) {
    return {
      nome: perfil.nome || "Usuário",
      foto: obterUrlFoto(perfil.foto_perfil),
    };
  }

  const idAutor = obterIdAutor(item);

  if (
    perfilAtual &&
    idAutor != null &&
    Number(idAutor) === Number(perfilAtual.users_id)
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
// RESULTADOS DA INTELIGÊNCIA ARTIFICIAL
// =====================================================

const MENSAGEM_LIMITE_VIDEO =
  "Você atingiu o limite de 3 análises de vídeos nas últimas 24 horas. Tente novamente mais tarde.";

function mensagemErroInicioAnalise(status, dados) {
  if (
    status === 400 &&
    dados?.message === "Voce atingiu o limite de 3 analises de video em 24 horas. Tente novamente mais tarde."
  ) {
    return MENSAGEM_LIMITE_VIDEO;
  }

  if (status === 401) {
    return "Sua sessão expirou. Faça login novamente.";
  }

  return "Não foi possível iniciar a análise do vídeo. Tente novamente mais tarde.";
}

function extrairResultadoAnalise(dados) {
  return (
    dados?.api1?.response?.result ||
    dados?.api1?.result ||
    dados?.response?.result ||
    dados?.result ||
    dados
  );
}

function extrairNomeOperacao(dados) {
  return (
    dados?.operationName ||
    dados?.nome_da_operacao ||
    dados?.result?.operationName ||
    dados?.response?.result?.operationName ||
    dados?.api1?.response?.result?.operationName ||
    ""
  );
}

// A prévia não autoriza publicação nem substitui a análise definitiva.
function extrairInterpretacaoPreliminar(resultado) {
  const texto = resultado?.interpretacaoPreliminar;
  return resultado?.status === "processando" &&
    typeof texto === "string" &&
    texto.startsWith("Primeiros quadros do vídeo\n") &&
    texto.length <= 1500
    ? texto.trim() : "";
}

// Mantém as cenas recebidas internamente. A interface apresenta UMA de cada vez.
function extrairPreviaCenas(resultado, nomeOperacao) {
  const texto = resultado?.interpretacaoPreliminar;
  if (resultado?.status !== "processando" ||
      resultado.operationName !== nomeOperacao ||
      ![1, 2].includes(resultado.grupoCenas) ||
      typeof texto !== "string" || texto.length > 4950 ||
      !/^Cenas \d+–\d+ \(\d+:\d{2} a \d+:\d{2}\)\n/.test(texto)) return null;

  // Compatibilidade com operações iniciadas antes da atualização:
  // sem os tempos individuais reais, não inventamos tempos nem exibimos uma lista.
  const cenas = resultado.cenas;
  const linhas = texto.trim().split("\n").slice(1);
  if (!Array.isArray(cenas) || !cenas.length || cenas.length !== linhas.length)
    return null;
  if (cenas.some((cena, i) =>
    !Number.isSafeInteger(cena?.numero) || cena.numero < 1 ||
    !Number.isFinite(cena.inicio) || !Number.isFinite(cena.fim) ||
    cena.inicio < 0 || cena.fim < cena.inicio ||
    typeof cena.texto !== "string" || !cena.texto.trim() ||
    (i > 0 && (cena.numero !== cenas[i - 1].numero + 1 ||
      cena.inicio < cenas[i - 1].inicio)) ||
    Number(linhas[i].match(/^Cena (\d+):\s*\S/i)?.[1]) !== cena.numero
  )) return null;

  return { grupo: resultado.grupoCenas, cenas };
}

function acumularPreviaCenas(anterior, novo) {
  if (!novo) return anterior;
  const inicial = typeof anterior === "string" ? anterior : anterior?.inicial || "";
  const grupos = typeof anterior === "object" && anterior !== null ? anterior.grupos || {} : {};
  // A consulta comum pode retornar os mesmos grupos: evita renders redundantes.
  if (JSON.stringify(grupos[novo.grupo]) === JSON.stringify(novo.cenas)) return anterior;
  return { inicial, grupos: { ...grupos, [novo.grupo]: novo.cenas } };
}

function formatarTempoPrevia(tempo) {
  const segundos = Math.max(0, Math.floor(tempo));
  return Math.floor(segundos / 60) + ":" + String(segundos % 60).padStart(2, "0");
}

function selecionarPreviaVisivel(previa, tempo) {
  const inicial = typeof previa === "string" ? previa : previa?.inicial || "";
  const cenas = typeof previa === "object" && previa !== null
    ? Object.values(previa.grupos || {}).flat().sort((a, b) => a.inicio - b.inicio) : [];
  if (Number.isFinite(tempo)) {
    const atual = cenas.find(cena => tempo >= cena.inicio && tempo < cena.fim);
    // Quando a próxima cena ainda não chegou, mantém a última interpretação
    // disponível, identificando-a como anterior (nunca como a cena atual).
    const anterior = cenas.filter(cena => cena.inicio <= tempo).at(-1);
    const cena = atual || anterior;
    if (cena) {
      return {
        titulo: (atual ? "Cena " : "Última cena disponível — ") + cena.numero +
          " (" + formatarTempoPrevia(cena.inicio) + " a " + formatarTempoPrevia(cena.fim) + ")",
        texto: cena.texto,
        tipo: "cena"
      };
    }
  }
  const quebra = inicial.indexOf("\n");
  if (inicial) {
    return {
      titulo: quebra >= 0 ? inicial.slice(0, quebra) : "Primeiros quadros do vídeo",
      texto: quebra >= 0 ? inicial.slice(quebra + 1) : inicial,
      tipo: "inicial"
    };
  }
  return null;
}

function solicitarPreviasCenas(resultado, operacao, chave, solicitacoes, atualizar) {
  // Recupera também os resultados já recebidos por outra consulta autorizada.
  for (const grupo of [1, 2]) {
    const salvo = extrairPreviaCenas(resultado?.[`grupoCena${grupo}`], operacao);
    if (salvo) atualizar(salvo);
  }
  if (resultado?.status !== "processando" || resultado.cenasDisponiveis !== true ||
      resultado.operationName !== operacao) return;

  for (const grupo of [1, 2]) {
    const id = chave + ":" + grupo;
    if (solicitacoes.has(id)) continue;
    solicitacoes.add(id);
    if (resultado?.[`grupoCena${grupo}`]) continue;
    // Não aguarda essas chamadas na consulta normal, nem cria outro endpoint.
    const controlador = new AbortController();
    const prazo = setTimeout(() => controlador.abort(), 18000);
    void (async () => {
      try {
        const resposta = await fetch(
          `${XANO_CONSULTAR_ANALISE_URL}?operation_name=${encodeURIComponent(operacao)}&grupo_cenas=${grupo}`,
          { method: "GET", headers: headersAutenticados(), cache: "no-store", signal: controlador.signal }
        );
        if (!resposta.ok) return;
        const retorno = extrairResultadoAnalise(await resposta.json());
        const grupoRecebido = extrairPreviaCenas(retorno, operacao);
        if (grupoRecebido && retorno.grupoCenas === grupo) {
          atualizar(grupoRecebido);
          console.log("CONRAD IA — PREVIA GRUPO CENAS RECEBIDA:", grupo, operacao);
        }
      } catch {
        // A prévia é opcional; a consulta da análise completa continua.
      } finally {
        clearTimeout(prazo);
      }
    })();
  }
}

function PainelAnaliseEmAndamento({
  previa = "",
  publicado = false,
  iniciando = false,
  videoId,
}) {
  const [tempoVideo, setTempoVideo] = useState(null);

  useEffect(() => {
    const video = document.getElementById(videoId);
    if (!video) {
      setTempoVideo(null);
      return;
    }
    const atualizarTempo = () => setTempoVideo(
      Number.isFinite(video.currentTime) ? video.currentTime : null
    );
    atualizarTempo();
    const eventos = ["timeupdate", "seeking", "seeked", "loadedmetadata", "play", "pause"];
    eventos.forEach(evento => video.addEventListener(evento, atualizarTempo));
    return () => eventos.forEach(evento => video.removeEventListener(evento, atualizarTempo));
  }, [videoId]);

  const visivel = selecionarPreviaVisivel(previa, tempoVideo);

  return (
    <div
      className="cv-analysis"
      style={
        publicado
          ? styles.painelAnalisePublicada
          : styles.painelAnalise
      }
      role="status"
      aria-live="polite"
    >
      <h3 style={styles.tituloAnalise}>
        {visivel ? "Análise progressiva do Conrad IA" :
          publicado ? "✨ Análise com IA" : "Análise do vídeo"}
      </h3>
      {visivel ? (
        <>
          <p style={{ ...styles.textoAnalise, marginBottom: 6 }}>{visivel.titulo}</p>
          <p style={styles.textoAnalise}>{visivel.texto}</p>
          <p style={{ ...styles.mensagem, marginTop: 14 }}>
            {visivel.tipo === "cena"
              ? "A interpretação se atualiza conforme as cenas disponíveis do vídeo."
              : "Prévia dos primeiros quadros, sem análise do áudio."}
            {" "}A análise completa substituirá esta prévia automaticamente.
          </p>
        </>
      ) : (
        <p style={styles.mensagem}>
          {iniciando
            ? "Iniciando a análise do vídeo..."
            : "A inteligência artificial está analisando este vídeo. Aguarde o resultado completo..."}
        </p>
      )}
    </div>
  );
}

function ResultadoAnaliseVideo({
  resultado,
  publicado = false,
}) {
  if (!resultado) return null;

  const interpretacao =
    resultado.geminiAnaliseFinal ||
    resultado.geminiAnaliseTextual;

  return (
    <div
      className="cv-analysis" style={
        publicado
          ? styles.painelAnalisePublicada
          : styles.painelAnalise
      }
    >
      <h3 style={styles.tituloAnalise}>
        {publicado
          ? "✨ Análise do vídeo concluída"
          : "Análise do vídeo concluída"}
      </h3>

      {interpretacao ? (
        <div style={styles.blocoAnalise}>
          <h4 style={styles.subtituloAnalise}>
            Interpretação do Conrad IA
          </h4>

          <p style={styles.textoAnalise}>
            {typeof interpretacao === "string"
              ? interpretacao
              : JSON.stringify(interpretacao, null, 2)}
          </p>
        </div>
      ) : (
        <p style={styles.mensagem}>
          A análise foi concluída, mas não foi
          retornada uma interpretação para exibição.
        </p>
      )}
    </div>
  );
}
// =====================================================
// CONRAD IA - PESQUISA DE USUÁRIOS
// =====================================================

function PesquisaUsuariosVideos() {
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
      setCarregando(false);
      setErro("");
      return;
    }

    const controller = new AbortController();

    setUsuarios([]);
    setCarregando(true);
    setErro("");

    const timer = setTimeout(async () => {
      try {
        const token = obterToken();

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
          console.error("Erro na pesquisa de usuários:", error);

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

  // Fecha a lista ao clicar fora da pesquisa.
  useEffect(() => {
    function fecharPesquisa(event) {
      if (
        areaRef.current &&
        !areaRef.current.contains(event.target)
      ) {
        setMostrarResultados(false);
      }
    }

    document.addEventListener("mousedown", fecharPesquisa);

    return () => {
      document.removeEventListener(
        "mousedown",
        fecharPesquisa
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
      color: "#222",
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
    <div ref={areaRef} className="cv-search-area" style={estilos.area}>
      <input
        type="search"
        placeholder="Pesquisar usuários"
        aria-label="Pesquisar usuários"
        autoComplete="off"
        value={busca}
        onChange={(event) => {
          setBusca(event.target.value);
          setMostrarResultados(true);
        }}
        onFocus={() => setMostrarResultados(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setMostrarResultados(false);
          }
        }}
        className="cv-search" style={estilos.input}
      />

      {mostrarResultados && busca.trim() !== "" && (
        <div
          className="cv-results" style={estilos.resultados}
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
              <Link
                key={usuario.id}
                href={`/perfil?users_id=${encodeURIComponent(usuario.users_id)}`}
                style={{ ...estilos.usuario, cursor: "pointer", textDecoration: "none", color: "inherit" }}
              >
                {usuario.foto_perfil ? (
                  <img
                    src={obterUrlFoto(usuario.foto_perfil)}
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
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
// =====================================================
// PÁGINA PRINCIPAL
// =====================================================

export default function FeedVideos() {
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

  const [hoverItem, setHoverItem] = useState("");
  const [perfilAtual, setPerfilAtual] = useState(null);
  const [carregandoPerfil, setCarregandoPerfil] =
    useState(true);

  const [videoSelecionado, setVideoSelecionado] =
    useState(null);
  const [arquivoVideo, setArquivoVideo] = useState(null);

  const [publicando, setPublicando] = useState(false);
  const [verificandoPublicacao, setVerificandoPublicacao] = useState(false);
  const [enviandoVideo, setEnviandoVideo] =
    useState(false);
  const [analisandoVideo, setAnalisandoVideo] =
    useState(false);

  const [analiseConcluida, setAnaliseConcluida] =
    useState(false);
  const [resultadoAnalise, setResultadoAnalise] =
    useState(null);
  const [previaAnalise, setPreviaAnalise] = useState("");
  const [erroAnalise, setErroAnalise] = useState("");
  const [operationName, setOperationName] = useState("");

  const [videos, setVideos] = useState([]);
  const [carregandoVideos, setCarregandoVideos] =
    useState(true);
  const [erroFeed, setErroFeed] = useState("");

  const [comentariosAbertos, setComentariosAbertos] =
    useState({});
  const [novoComentario, setNovoComentario] =
    useState({});
  const [atualizandoInteracao, setAtualizandoInteracao] =
    useState({});

  const [analisesPublicadas, setAnalisesPublicadas] =
    useState({});

  const uploadEmAndamentoRef = useRef(null);
  const publicacaoEmAndamentoRef = useRef(null);

  useEffect(() => {
    return () => publicacaoEmAndamentoRef.current?.abort();
  }, []);
  const arquivoAtualRef = useRef(null);
  const dadosUploadRef = useRef(null);
  const versaoVideoRef = useRef(0);

  const consultasPublicadasRef = useRef(new Set());
  const iniciandoPublicadasRef = useRef(new Set());
  const interacoesEmAndamentoRef = useRef(new Set());
  const consultaAnaliseRef = useRef(false);
  const operacaoPreviaAtivaRef = useRef("");
  const gruposCenasSolicitadosRef = useRef(new Set());

  // =====================================================
  // CARREGAR PERFIL DO USUÁRIO CONECTADO
  // =====================================================

  useEffect(() => {
    let ativo = true;

    async function carregarPerfilAtual() {
      try {
        setCarregandoPerfil(true);

        const token = obterToken();

        if (!token) {
          router.replace("/");
          return;
        }

        const resposta = await fetch(
          `${XANO_BASE}/meu_perfil`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            cache: "no-store",
          }
        );

        if (resposta.status === 401) {
          localStorage.removeItem("token");
          router.replace("/");
          return;
        }

        if (!resposta.ok) {
          throw new Error(
            `Erro ao carregar perfil: ${resposta.status}`
          );
        }

        const dados = await resposta.json();

        if (!dados?.users_id) {
          throw new Error(
            "O Xano não retornou um perfil válido."
          );
        }

        if (ativo) {
          setPerfilAtual(dados);
        }
      } catch (erro) {
        console.error("Erro ao carregar perfil:", erro);

        if (ativo) {
          setErroFeed(
            erro.message || "Erro ao carregar perfil."
          );
        }
      } finally {
        if (ativo) {
          setCarregandoPerfil(false);
        }
      }
    }

    carregarPerfilAtual();

    return () => {
      ativo = false;
    };
  }, [router]);

  // =====================================================
  // CARREGAR VÍDEOS DO XANO
  // =====================================================

  const consultaFeedRef = useRef(null);
  const pausaFeedAteRef = useRef(0);
  const versaoInteracoesRef = useRef(0);
  const feedAtivoRef = useRef(false);
  const feedCarregadoRef = useRef(false);

  const carregarVideos = useCallback(async ({ silencioso = false, aposPublicar = false } = {}) => {
    if (consultaFeedRef.current) {
      if (!aposPublicar) return consultaFeedRef.current.promessa;
      await consultaFeedRef.current.promessa;
      if (!feedAtivoRef.current) return;
      return carregarVideos({ silencioso, aposPublicar: true });
    }

    if (!feedAtivoRef.current || Date.now() < pausaFeedAteRef.current) return;
    if (silencioso && (document.hidden || interacoesEmAndamentoRef.current.size)) return;

    const controller = new AbortController();
    const versao = versaoInteracoesRef.current;
    const inicial = !feedCarregadoRef.current;
    const consulta = { controller, promessa: null };

    consulta.promessa = (async () => {
      try {
        if (inicial && !silencioso) setCarregandoVideos(true);

       const resposta = await fetch(XANO_GET_URL, {
  method: "GET",
  headers: headersAutenticados(),
  cache: "no-store",
  signal: controller.signal,
});

        if (resposta.status === 429) {
          const retryAfter = resposta.headers.get("Retry-After");
          const segundos = Number(retryAfter);
          const espera = retryAfter
            ? (Number.isFinite(segundos) ? segundos * 1000 : Date.parse(retryAfter) - Date.now())
            : 0;
          pausaFeedAteRef.current = Date.now() + Math.max(120000, Number.isFinite(espera) ? espera : 0);
        }

        if (!resposta.ok) {
          throw new Error(`Erro ao carregar vídeos: ${resposta.status}`);
        }

        const dados = await resposta.json();
        const lista = Array.isArray(dados)
          ? dados
          : Array.isArray(dados?.api1)
            ? dados.api1
            : Array.isArray(dados?.data)
              ? dados.data
              : null;

        if (!lista) {
          throw new Error("O Xano retornou uma lista de vídeos inválida.");
        }

        if (!feedAtivoRef.current || controller.signal.aborted) return;
        // Descarta uma resposta que possa sobrescrever uma interação local.
        if (versao !== versaoInteracoesRef.current || interacoesEmAndamentoRef.current.size) return;

        // Mais recentes primeiro, como na Home.
        lista.sort((a, b) => Number(b.id) - Number(a.id));
        setVideos((anteriores) =>
          JSON.stringify(anteriores) === JSON.stringify(lista) ? anteriores : lista
        );
        feedCarregadoRef.current = true;
        setErroFeed("");
      } catch (erro) {
        if (erro.name !== "AbortError" && feedAtivoRef.current && !controller.signal.aborted) {
          console.error("Erro ao carregar vídeos:", erro);
          // Não desmonta os players por uma falha temporária de atualização.
          if (!feedCarregadoRef.current) {
            setErroFeed(erro.message || "Erro ao carregar vídeos.");
          }
        }
      } finally {
        if (consultaFeedRef.current === consulta) {
          consultaFeedRef.current = null;
          if (feedAtivoRef.current) setCarregandoVideos(false);
        }
      }
    })();

    consultaFeedRef.current = consulta;
    return consulta.promessa;
  }, []);

  useEffect(() => {
    feedAtivoRef.current = true;
    let ativo = true;
    let timer;

    async function atualizarFeed(inicial = false) {
      clearTimeout(timer);
      if (!ativo || document.hidden) return;
      const espera = pausaFeedAteRef.current - Date.now();
      if (espera > 0) {
        timer = setTimeout(atualizarFeed, espera);
        return;
      }

      await carregarVideos({ silencioso: !inicial });
      if (ativo && !document.hidden) {
        clearTimeout(timer);
        timer = setTimeout(atualizarFeed, Math.max(15000, pausaFeedAteRef.current - Date.now()));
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
      consultaFeedRef.current?.controller.abort();
      consultaFeedRef.current = null;
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, [carregarVideos]);

  // =====================================================
  // ATUALIZAR INTERAÇÕES SEM RECARREGAR O FEED
  // =====================================================

 
async function atualizarInteracao(item, tipo, comentario = "") {
  const id = String(item.id);
  const postId = Number(item.id);

  if (!Number.isSafeInteger(postId) || postId <= 0) {
    return false;
  }

  if (!["curtir", "amei", "comentar", "excluir"].includes(tipo)) {
    return false;
  }

  const token = obterToken();

  if (!token) {
    alert("Sua sessão expirou. Faça login novamente.");
    return false;
  }

  if (tipo === "comentar") {
    comentario = comentario.trim();

    if (!comentario) {
      alert("Digite um comentário primeiro.");
      return false;
    }

    if (comentario.length > 1000) {
      alert("O comentário deve ter no máximo 1000 caracteres.");
      return false;
    }
  }

  if (interacoesEmAndamentoRef.current.has(id)) {
    return false;
  }

  if (tipo === "excluir") {
    if (!podeExcluirConClip(item, perfilAtual)) return false;
    if (iniciandoPublicadasRef.current.has(id)) {
      alert("Aguarde o início da análise para excluir este ConClip.");
      return false;
    }
    if (!window.confirm("Deseja excluir este ConClip do feed?")) {
      return false;
    }
    if (obterToken() !== token) return false;
  }

  versaoInteracoesRef.current += 1;
  interacoesEmAndamentoRef.current.add(id);

  setAtualizandoInteracao((anterior) => ({
    ...anterior,
    [id]: tipo === "excluir" ? "excluindo" : true,
  }));

  try {
    const dados = {
      post_id: postId,
      tipo: tipo,
      ...(tipo === "comentar" ? { comentario } : {}),
    };

    const resposta = await fetch(XANO_POST_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(dados),
    });

    const resultado = await resposta.json();

    if (resposta.status === 401) {
      alert("Sua sessão expirou. Faça login novamente.");
      return false;
    }

    if (!resposta.ok) {
      if (
        resultado?.message ===
        "Voce ja registrou esta reacao."
      ) {
        alert("Você já registrou esta reação.");
        return false;
      }

      throw new Error(
        resultado?.message ||
        `Erro ao atualizar interação: ${resposta.status}`
      );
    }

    // O Xano confirma a propriedade antes de marcar a publicação como excluída.
    if (tipo === "excluir") {
      if (Number(resultado?.id) !== postId || resultado?.status !== "excluido") {
        throw new Error("Resposta inválida do servidor ao excluir o ConClip.");
      }
      if (obterToken() !== token) return false;

      // Descarta consultas antigas que poderiam recolocar o ConClip no feed.
      consultaFeedRef.current?.controller.abort();
      setVideos((listaAnterior) =>
        listaAnterior.filter((video) => String(video.id) !== id)
      );
      fecharAnalisePublicada(id);
      return true;
    }

    if (
      Number(resultado.id) !== postId ||
      !Number.isInteger(resultado.curtidas) ||
      resultado.curtidas < 0 ||
      !Number.isInteger(resultado.amei) ||
      resultado.amei < 0 ||
      !Array.isArray(resultado.comentarios)
    ) {
      throw new Error("Resposta inválida do servidor.");
    }

    if (obterToken() !== token) {
      return false;
    }

    consultaFeedRef.current?.controller.abort();

    setVideos((listaAnterior) =>
      listaAnterior.map((video) =>
        String(video.id) === id
          ? {
              ...video,
              curtidas: resultado.curtidas,
              amei: resultado.amei,
              comentarios: resultado.comentarios,
            }
          : video
      )
    );

    return true;
  } catch (erro) {
    console.error("Erro na interação:", erro);

    alert(tipo === "excluir"
      ? "Não foi possível confirmar a exclusão do ConClip. Tente novamente."
      : "Não foi possível atualizar a interação.");

    return false;
  } finally {
    versaoInteracoesRef.current += 1;
    interacoesEmAndamentoRef.current.delete(id);

    setAtualizandoInteracao((anterior) => ({
      ...anterior,
      [id]: false,
    }));
  }
}


  
async function enviarComentario(item) {
  const textoOriginal = novoComentario[item.id] || "";
  const texto = textoOriginal.trim();

  if (!texto) {
    alert("Digite um comentário primeiro.");
    return;
  }

  if (texto.length > 1000) {
    alert("O comentário deve ter no máximo 1000 caracteres.");
    return;
  }

  const sucesso = await atualizarInteracao(
    item,
    "comentar",
    texto
  );

  if (sucesso) {
    setNovoComentario((anterior) => ({
      ...anterior,
      [item.id]:
        anterior[item.id] === textoOriginal
          ? ""
          : anterior[item.id],
    }));
  }
}


  // =====================================================
  // SELECIONAR E CANCELAR VÍDEO
  // =====================================================

  function escolherVideo(event) {
    const arquivo = event.target.files?.[0];

    if (!arquivo) return;
    if (!/\.mp4$/i.test(arquivo.name) && arquivo.type !== "video/mp4") {
      alert("Selecione um vídeo no formato MP4.");
      event.target.value = "";
      return;
    }

    if (
      publicando ||
      enviandoVideo ||
      analisandoVideo
    ) {
      alert("Aguarde a operação atual terminar.");
      return;
    }

    if (videoSelecionado) {
      URL.revokeObjectURL(videoSelecionado);
    }

    operacaoPreviaAtivaRef.current = "";
    versaoVideoRef.current += 1;
    arquivoAtualRef.current = arquivo;
    dadosUploadRef.current = null;
    uploadEmAndamentoRef.current = null;

    setArquivoVideo(arquivo);
    setVideoSelecionado(
      URL.createObjectURL(arquivo)
    );

    setAnaliseConcluida(false);
    setResultadoAnalise(null);
    setPreviaAnalise("");
    setErroAnalise("");
    setOperationName("");
    setAnalisandoVideo(false);
    setEnviandoVideo(false);

    event.target.value = "";
  }

  function cancelarVideo() {
    if (
      publicando ||
      enviandoVideo ||
      analisandoVideo
    ) {
      return;
    }

    if (videoSelecionado) {
      URL.revokeObjectURL(videoSelecionado);
    }

    operacaoPreviaAtivaRef.current = "";
    versaoVideoRef.current += 1;
    arquivoAtualRef.current = null;
    dadosUploadRef.current = null;
    uploadEmAndamentoRef.current = null;

    setArquivoVideo(null);
    setVideoSelecionado(null);
    setAnaliseConcluida(false);
    setResultadoAnalise(null);
    setPreviaAnalise("");
    setErroAnalise("");
    setOperationName("");
    setAnalisandoVideo(false);
    setEnviandoVideo(false);
  }

  // =====================================================
  // UPLOAD CLOUDINARY
  // =====================================================

  async function garantirUploadCloudinary() {
    if (!arquivoVideo) {
      throw new Error("Selecione um vídeo primeiro.");
    }

    if (
      dadosUploadRef.current &&
      arquivoAtualRef.current === arquivoVideo
    ) {
      return dadosUploadRef.current;
    }

    if (uploadEmAndamentoRef.current) {
      return uploadEmAndamentoRef.current;
    }

    const arquivoDestaOperacao = arquivoVideo;
    const versaoDestaOperacao =
      versaoVideoRef.current;

    const promessa = (async () => {
      const respostaAssinatura = await fetch(
  "/api/upload-video-signature",
  {
    method: "POST",
    headers: headersAutenticados(),
  }
);
      const dadosAssinatura =
        await respostaAssinatura.json();

      if (!respostaAssinatura.ok) {
        throw new Error(
          dadosAssinatura.error ||
          "Não foi possível preparar o upload."
        );
      }

      const formulario = new FormData();

      formulario.append(
        "file",
        arquivoDestaOperacao
      );
      formulario.append(
        "api_key",
        dadosAssinatura.apiKey
      );
      formulario.append(
        "timestamp",
        String(dadosAssinatura.timestamp)
      );
      formulario.append(
        "signature",
        dadosAssinatura.signature
      );
     formulario.append(
  "folder",
  dadosAssinatura.folder
);

formulario.append(
  "public_id",
  dadosAssinatura.public_id
);

formulario.append(
  "overwrite",
  dadosAssinatura.overwrite
);

formulario.append(
  "context",
  dadosAssinatura.context
);

      const respostaUpload = await fetch(
        `https://api.cloudinary.com/v1_1/${dadosAssinatura.cloudName}/video/upload`,
        {
          method: "POST",
          body: formulario,
        }
      );

      const resultado = await respostaUpload.json();

      if (!respostaUpload.ok) {
        throw new Error(
          resultado.error?.message ||
          "Erro ao enviar vídeo ao Cloudinary."
        );
      }

      if (
        !resultado.secure_url ||
        !resultado.public_id
      ) {
        throw new Error(
          "O Cloudinary não retornou os dados do vídeo."
        );
      }

      if (
        versaoVideoRef.current !==
          versaoDestaOperacao ||
        arquivoAtualRef.current !==
          arquivoDestaOperacao
      ) {
        throw new Error(
          "O vídeo selecionado mudou durante o upload."
        );
      }

      const dados = {
        secure_url: resultado.secure_url,
        public_id: resultado.public_id,
      };

      dadosUploadRef.current = dados;

      return dados;
    })();

    uploadEmAndamentoRef.current = promessa;
    setEnviandoVideo(true);

    try {
      return await promessa;
    } finally {
      if (
        uploadEmAndamentoRef.current === promessa
      ) {
        uploadEmAndamentoRef.current = null;
      }

      setEnviandoVideo(false);
    }
  }

  // =====================================================
  // PUBLICAR VÍDEO
  // =====================================================

  async function publicarVideo() {
    if (!arquivoVideo) {
      alert("Selecione um vídeo primeiro.");
      return;
    }

    if (!perfilAtual?.users_id) {
      alert(
        "Não foi possível identificar seu usuário."
      );
      return;
    }

    if (publicando || enviandoVideo || publicacaoEmAndamentoRef.current) return;

    const tokenPublicacao = obterToken();
    if (!tokenPublicacao) {
      alert("Sua sessão expirou. Faça login novamente.");
      return;
    }

    const controller = new AbortController();
    publicacaoEmAndamentoRef.current = controller;
    const versaoPublicacao = versaoVideoRef.current;
    const arquivoPublicacao = arquivoVideo;
    const usuarioPublicacao = Number(perfilAtual.users_id);
    const headersPublicacao = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenPublicacao}`,
    };
    let prazoPublicacao;
    let prazoEsgotado = false;

    try {
      setPublicando(true);

      const dadosCloudinary = await garantirUploadCloudinary();

      // O mesmo endpoint inicia/consulta a moderação e só cria o post
      // quando o Xano confirma a aprovação. Nenhum endpoint adicional.
      setVerificandoPublicacao(true);
      prazoPublicacao = setTimeout(() => {
        prazoEsgotado = true;
        controller.abort();
      }, 6 * 60 * 1000);

      const bodyPublicacao = JSON.stringify({
        post_id: null,
        tipo: "publicar",
        url_do_video: dadosCloudinary.secure_url,
        id_cloudinary: dadosCloudinary.public_id,
        legenda: null,
      });

      let dadosXano = null;
      while (true) {
        if (controller.signal.aborted) {
          throw new Error("Verificação interrompida.");
        }
        if (
          versaoVideoRef.current !== versaoPublicacao ||
          arquivoAtualRef.current !== arquivoPublicacao ||
          obterToken() !== tokenPublicacao
        ) {
          throw new Error("O vídeo ou a sessão mudou. Tente novamente.");
        }

        const respostaXano = await fetch(XANO_POST_URL, {
          method: "POST",
          headers: headersPublicacao,
          body: bodyPublicacao,
          cache: "no-store",
          signal: controller.signal,
        });

        dadosXano = await respostaXano.json().catch(() => null);

        if (respostaXano.status === 401) {
          throw new Error("Sua sessão expirou. Faça login novamente.");
        }
        if (!respostaXano.ok) {
          throw new Error(
            dadosXano?.message ||
            dadosXano?.mensagem ||
            "Não foi possível confirmar a publicação. Tente novamente."
          );
        }

        if (dadosXano?.status === "moderacao_pendente") {
          await new Promise((resolve) => setTimeout(resolve, 5000));
          continue;
        }
        if (dadosXano?.status === "moderacao_revisao") {
          throw new Error("O vídeo precisa de revisão antes de ser publicado.");
        }
        if (dadosXano?.status === "moderacao_erro") {
          throw new Error("Não foi possível concluir a verificação de conteúdo. O vídeo não foi publicado.");
        }

        // Uma resposta de moderação nunca é tratada como publicação.
        const id = Number(dadosXano?.id);
        if (
          !Number.isSafeInteger(id) || id <= 0 ||
          dadosXano?.status !== "publicado" ||
          dadosXano?.url_do_video !== dadosCloudinary.secure_url ||
          dadosXano?.id_cloudinary !== dadosCloudinary.public_id ||
          Number(dadosXano?.usuario_id) !== usuarioPublicacao
        ) {
          throw new Error("Não foi possível confirmar a publicação. Tente novamente.");
        }
        break;
      }

      clearTimeout(prazoPublicacao);
      setVerificandoPublicacao(false);

      // Preserva a gravação independente no GCS.
      try {
       const respostaStorage = await fetch(
  XANO_SALVAR_VIDEO_GCS_URL,
  {
    method: "POST",
    headers: headersAutenticados(),
    body: JSON.stringify({
      post_id: dadosXano.id,
    }),
  }
);

        const dadosStorage =
          await respostaStorage.json();

        if (
          !respostaStorage.ok ||
          dadosStorage.status !== "salvo"
        ) {
          throw new Error(
            dadosStorage.detalhes ||
            dadosStorage.erro ||
            "O Google Storage não confirmou a gravação."
          );
        }

        console.log(
          "Vídeo salvo no Google Storage:",
          dadosStorage.videoUri
        );
      } catch (erroStorage) {
        console.error(
          "Falha ao salvar vídeo no Google Storage:",
          erroStorage
        );
      }

      await carregarVideos({ aposPublicar: true });

      if (!analisandoVideo) {
        cancelarVideo();
      }

      alert(
        "Seu vídeo foi publicado com sucesso no Conrad IA!"
      );
    } catch (erro) {
      console.error("Erro ao publicar vídeo:", erro);
      if (prazoEsgotado) {
        alert("O prazo de espera terminou. Clique em Publicar ConClip novamente para verificar o mesmo arquivo.");
      } else if (!controller.signal.aborted) {
        alert(erro.message || "Erro ao publicar vídeo.");
      }
    } finally {
      clearTimeout(prazoPublicacao);
      if (publicacaoEmAndamentoRef.current === controller) {
        publicacaoEmAndamentoRef.current = null;
      }
      setVerificandoPublicacao(false);
      setPublicando(false);
    }
  }

  // =====================================================
  // INICIAR ANÁLISE ANTES DA PUBLICAÇÃO
  // =====================================================

  async function enviarVideoParaAnalise() {
    if (!arquivoVideo) {
      alert("Selecione um vídeo primeiro.");
      return;
    }

    if (
      enviandoVideo ||
      publicando ||
      analisandoVideo
    ) {
      return;
    }

    const inicioAnalise = performance.now();
    operacaoPreviaAtivaRef.current = "";
    try {
      setErroAnalise("");
      setAnaliseConcluida(false);
      setResultadoAnalise(null);
      setPreviaAnalise("");
      setOperationName("");
      setAnalisandoVideo(true);

      const resultado =
        await garantirUploadCloudinary();
      console.log("CONRAD IA — TEMPO UPLOAD NAVEGADOR:",
        Math.round(performance.now() - inicioAnalise), "ms");
      const inicioXano = performance.now();
const resposta = await fetch(
  XANO_INICIAR_ANALISE_URL,
  {
    method: "POST",
    headers: headersAutenticados(),
    body: JSON.stringify({
      videoUri: resultado.secure_url,
      operationName: "",
    }),
  }
);

      const texto = await resposta.text();

      let dados = null;

      try {
        dados = texto ? JSON.parse(texto) : null;
      } catch {
        dados = texto;
      }

      if (!resposta.ok) {
        throw new Error(
          mensagemErroInicioAnalise(resposta.status, dados)
        );
      }

      const nomeOperacao =
        extrairNomeOperacao(dados);

      if (!nomeOperacao) {
        throw new Error(
          "O Xano não retornou o identificador da análise."
        );
      }

      const retornoInicial = extrairResultadoAnalise(dados);
      const previa = extrairInterpretacaoPreliminar(retornoInicial);
      console.log("CONRAD IA — TEMPO INICIO XANO:",
        Math.round(performance.now() - inicioXano), "ms");
      setOperationName(nomeOperacao);
      // A reutilização de uma resposta já concluída é preservada.
      if (retornoInicial?.status === "concluido") {
        setResultadoAnalise(retornoInicial);
        setAnaliseConcluida(true);
        setAnalisandoVideo(false);
      } else {
        operacaoPreviaAtivaRef.current = nomeOperacao;
        setPreviaAnalise(previa);
        setAnalisandoVideo(true);
        if (previa) console.log("CONRAD IA — PREVIA VISUAL RECEBIDA:",
          Math.round(performance.now() - inicioAnalise), "ms");
      }

    } catch (erro) {
      console.error("Erro ao iniciar análise:", erro);
      setAnalisandoVideo(false);
      setErroAnalise(
        erro.message || "Erro ao iniciar análise."
      );
      alert(
        erro.message || "Erro ao iniciar análise."
      );
    }
  }

  // =====================================================
  // CONSULTAR ANÁLISE ANTES DA PUBLICAÇÃO
  // =====================================================

  const consultarResultadoAnalise = useCallback(
    async () => {
      if (
        !operationName ||
        consultaAnaliseRef.current
      ) {
        return;
      }

      consultaAnaliseRef.current = true;

      try {
      const resposta = await fetch(
  `${XANO_CONSULTAR_ANALISE_URL}?operation_name=${encodeURIComponent(operationName)}`,
  {
    method: "GET",
    headers: headersAutenticados(),
    cache: "no-store",
  }
);

        const texto = await resposta.text();
        const dados = texto
          ? JSON.parse(texto)
          : null;

        const resultado =
          extrairResultadoAnalise(dados);

        if (operacaoPreviaAtivaRef.current !== operationName) return;

        if (resultado?.status === "concluido") {
          operacaoPreviaAtivaRef.current = "";
          setPreviaAnalise("");
          setResultadoAnalise(resultado);
          setAnaliseConcluida(true);
          setAnalisandoVideo(false);
          setErroAnalise("");
        } else if (
          resultado?.status === "parcial" ||
          resultado?.status === "erro"
        ) {
          operacaoPreviaAtivaRef.current = "";
          setErroAnalise(
            resultado.detalhes ||
            resultado.mensagem ||
            "A análise não foi concluída."
          );
          setAnalisandoVideo(false);
          setAnaliseConcluida(false);
        } else if (!resposta.ok) {
          throw new Error(
            "Erro ao consultar a análise."
          );
        } else if (resultado?.status === "processando") {
          solicitarPreviasCenas(
            resultado, operationName, "rascunho:" + operationName,
            gruposCenasSolicitadosRef.current,
            grupoPrevia => {
              if (operacaoPreviaAtivaRef.current !== operationName) return;
              setPreviaAnalise(anterior => acumularPreviaCenas(anterior, grupoPrevia));
            }
          );
        }
      } catch (erro) {
        if (operacaoPreviaAtivaRef.current !== operationName) return;
        operacaoPreviaAtivaRef.current = "";
        console.error(
          "Erro ao consultar análise:",
          erro
        );

        setErroAnalise(
          erro.message ||
          "Erro ao consultar análise."
        );
        setAnalisandoVideo(false);
      } finally {
        consultaAnaliseRef.current = false;
      }
    },
    [operationName]
  );

  useEffect(() => {
    if (!analisandoVideo || !operationName) return;

    const intervalo = setInterval(() => {
      consultarResultadoAnalise();
    }, 3000);

    return () => clearInterval(intervalo);
  }, [
    analisandoVideo,
    operationName,
    consultarResultadoAnalise,
  ]);

  // =====================================================
  // ANÁLISE DE VÍDEOS JÁ PUBLICADOS
  // =====================================================

  async function analisarPublicacao(item) {
    const id = String(
      item.id ?? item.id_cloudinary ?? ""
    );

    const videoUri = item.url_do_video;

    if (!id || !videoUri) {
      alert(
        "Esta publicação não possui um vídeo válido."
      );
      return;
    }

    if (iniciandoPublicadasRef.current.has(id) ||
        interacoesEmAndamentoRef.current.has(id)) {
      return;
    }

    if (
      analisesPublicadas[id]?.status ===
        "iniciando" ||
      analisesPublicadas[id]?.status ===
        "processando"
    ) {
      return;
    }

    iniciandoPublicadasRef.current.add(id);

    setAnalisesPublicadas((anterior) => ({
      ...anterior,
      [id]: {
        status: "iniciando",
        operationName: "",
        resultado: null,
        erro: "",
      },
    }));

    try {
      const resposta = await fetch(
        XANO_INICIAR_ANALISE_URL,
        {
          method: "POST",
         headers: headersAutenticados(),
          body: JSON.stringify({
            videoUri,
            operationName: "",
          }),
        }
      );

      const texto = await resposta.text();

      let dados = null;

      try {
        dados = texto ? JSON.parse(texto) : null;
      } catch {
        dados = texto;
      }

      if (!resposta.ok) {
        throw new Error(
          mensagemErroInicioAnalise(resposta.status, dados)
        );
      }

      const nomeOperacao =
        extrairNomeOperacao(dados);

      if (!nomeOperacao) {
        throw new Error(
          "O Xano não retornou o identificador da operação."
        );
      }

      const retornoInicial = extrairResultadoAnalise(dados);
      const concluido = retornoInicial?.status === "concluido";
      setAnalisesPublicadas((anterior) => ({
        ...anterior,
        [id]: {
          status: concluido ? "concluido" : "processando",
          operationName: nomeOperacao,
          resultado: concluido ? retornoInicial : null,
          previa: extrairInterpretacaoPreliminar(retornoInicial),
          erro: "",
        },
      }));
    } catch (erro) {
      console.error(
        "Erro ao analisar publicação:",
        erro
      );

      setAnalisesPublicadas((anterior) => ({
        ...anterior,
        [id]: {
          status: "erro",
          operationName: "",
          resultado: null,
          erro:
            erro.message ||
            "Não foi possível iniciar a análise.",
        },
      }));
    } finally {
      iniciandoPublicadasRef.current.delete(id);
    }
  }

  const consultarAnalisePublicada = useCallback(
    async (id, nomeOperacao) => {
      const chave = `${id}:${nomeOperacao}`;

      if (
        consultasPublicadasRef.current.has(chave)
      ) {
        return;
      }

      consultasPublicadasRef.current.add(chave);

      try {
        const resposta = await fetch(
  `${XANO_CONSULTAR_ANALISE_URL}?operation_name=${encodeURIComponent(nomeOperacao)}`,
  {
    method: "GET",
    headers: headersAutenticados(),
    cache: "no-store",
  }
);

        const texto = await resposta.text();

        let dados = null;

        try {
          dados = texto ? JSON.parse(texto) : null;
        } catch {
          throw new Error(
            "O Xano retornou uma resposta inválida."
          );
        }

        const resultado =
          extrairResultadoAnalise(dados);

        if (!resposta.ok) {
          throw new Error(
            resultado?.mensagem ||
            resultado?.detalhes ||
            "Erro ao consultar a análise."
          );
        }

        if (resultado?.status === "concluido") {
          setAnalisesPublicadas((anterior) => {
            if (
              anterior[id]?.operationName !==
              nomeOperacao
            ) {
              return anterior;
            }

            return {
              ...anterior,
              [id]: {
                status: "concluido",
                operationName: nomeOperacao,
                resultado,
                erro: "",
              },
            };
          });
        } else if (
          resultado?.status === "parcial" ||
          resultado?.status === "erro"
        ) {
          setAnalisesPublicadas((anterior) => {
            if (
              anterior[id]?.operationName !==
              nomeOperacao
            ) {
              return anterior;
            }

            return {
              ...anterior,
              [id]: {
                status: "erro",
                operationName: nomeOperacao,
                resultado: null,
                erro:
                  resultado.detalhes ||
                  resultado.mensagem ||
                  "A análise não foi concluída.",
              },
            };
          });
        } else if (resultado?.status === "processando") {
          solicitarPreviasCenas(
            resultado, nomeOperacao, "publicado:" + id + ":" + nomeOperacao,
            gruposCenasSolicitadosRef.current,
            grupoPrevia => {
              setAnalisesPublicadas(anterior => {
                const atual = anterior[id];
                if (atual?.operationName !== nomeOperacao || atual.status !== "processando")
                  return anterior;
                const previa = acumularPreviaCenas(atual.previa, grupoPrevia);
                if (previa === atual.previa) return anterior;
                return { ...anterior, [id]: { ...atual, previa } };
              });
            }
          );
        }
      } catch (erro) {
        console.error(
          "Erro ao consultar análise publicada:",
          erro
        );

        setAnalisesPublicadas((anterior) => {
          if (
            anterior[id]?.operationName !==
            nomeOperacao
          ) {
            return anterior;
          }

          return {
            ...anterior,
            [id]: {
              status: "erro",
              operationName: nomeOperacao,
              resultado: null,
              erro:
                erro.message ||
                "Não foi possível consultar a análise.",
            },
          };
        });
      } finally {
        consultasPublicadasRef.current.delete(
          chave
        );
      }
    },
    []
  );

  useEffect(() => {
    const pendentes = Object.entries(
      analisesPublicadas
    ).filter(
      ([, analise]) =>
        analise.status === "processando" &&
        analise.operationName
    );

    if (pendentes.length === 0) return;

    const intervalo = setInterval(() => {
      pendentes.forEach(([id, analise]) => {
        consultarAnalisePublicada(
          id,
          analise.operationName
        );
      });
    }, 3000);

    return () => clearInterval(intervalo);
  }, [
    analisesPublicadas,
    consultarAnalisePublicada,
  ]);

  function fecharAnalisePublicada(id) {
    setAnalisesPublicadas((anterior) => {
      const atualizadas = { ...anterior };
      delete atualizadas[String(id)];
      return atualizadas;
    });
  }

  // =====================================================
  // NAVEGAÇÃO
  // =====================================================

  function logout() {
    router.push("/feed");
  }

  const itensMenu = [
    { id: "home", texto: "🏠 Home", href: "/feed" },
    { id: "ia", texto: "IA", href: "/IA" },
    { id: "feed", texto: "📰 Feed", href: "/imagens" },
    { id: "perfil", texto: "👤 Perfil", href: "/perfil" },
    
{ id: "mensagens", texto: "💬 Mensagens", href: "/mensagens" },

    {
      id: "privacidade",
      texto: "🔒 Política de Privacidade",
      href: "/politica-de-privacidade",
    },
    {
      id: "termos",
      texto: "📜 Termos de Uso",
      href: "/termos-de-uso",
    },
  ];

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <div className="conrad-videos" style={styles.page}>
      <style>{`
        .conrad-videos .cv-mobile-bar, .conrad-videos .cv-menu-backdrop { display: none; }
        @media (min-width: 768px) {
          .conrad-videos .cv-sidebar {
            position: sticky;
            top: 0;
            align-self: flex-start;
            height: 100vh;
            box-sizing: border-box;
            overflow-y: auto;
            overscroll-behavior: contain;
          }
        }
        @media (max-width: 767px) {
          .conrad-videos { display: block !important; width: 100%; min-width: 0; }
          .conrad-videos .cv-mobile-bar { display: flex; position: fixed; top: 0; left: 0; right: 0; height: 60px; padding: 8px 12px; box-sizing: border-box; align-items: center; justify-content: space-between; background: white; z-index: 1000; }
          .conrad-videos .cv-mobile-logo { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: bold; white-space: nowrap; }
          .conrad-videos .cv-mobile-logo img { width: 40px; height: 40px; object-fit: contain; flex-shrink: 0; }
          .conrad-videos .cv-menu-toggle { display: inline-flex; position: relative; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px solid #ddd; border-radius: 10px; background: white; color: #111; font-size: 24px; cursor: pointer; }
          .conrad-videos .cv-menu-badge { position: absolute; top: -5px; right: -4px; border-radius: 999px; background: #1877f2; color: white; font-size: 11px; min-width: 20px; padding: 2px 4px; }
          .conrad-videos .cv-search-row { position: fixed; top: 60px; left: 0; right: 0; height: 54px; box-sizing: border-box; padding: 0 12px 12px !important; margin: 0 !important; background: white; border-bottom: 1px solid #ddd; z-index: 1000; }
          .conrad-videos .cv-search-area { width: 100% !important; min-width: 0; }
          .conrad-videos .cv-search { font-size: 16px !important; height: 42px; }
          .conrad-videos .cv-results { width: 100% !important; max-height: min(350px, 50dvh) !important; box-sizing: border-box; }
          .conrad-videos .cv-sidebar { display: none !important; position: fixed !important; left: 0; top: 114px !important; bottom: 0; width: min(300px, 86vw) !important; height: auto !important; padding: 12px !important; gap: 0 !important; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain; z-index: 999; }
          .conrad-videos .cv-sidebar.cv-open { display: block !important; }
          .conrad-videos .cv-desktop-logo { display: none !important; }
          .conrad-videos .cv-menu-item { padding: 12px 14px !important; margin-bottom: 8px; min-height: 44px; box-sizing: border-box; }
          .conrad-videos .cv-logout { width: auto !important; padding: 12px 16px !important; font-weight: bold; }
          .conrad-videos .cv-menu-backdrop { display: block; position: fixed; inset: 114px 0 0; border: 0; background: rgba(0,0,0,.45); z-index: 998; }
          .conrad-videos .cv-content { margin: 0 auto !important; padding: 126px 12px 24px !important; width: 100%; max-width: 650px; min-width: 0; box-sizing: border-box; }
          .conrad-videos .cv-feed { width: 100%; min-width: 0; }
          .conrad-videos .cv-menu { gap: 0 !important; }
          .conrad-videos .cv-menu-item { font-size: 16px !important; transform: none !important; }
          .conrad-videos .cv-logout { display: inline-block; border-radius: 10px; font-size: 16px !important; align-self: flex-start; }
          .conrad-videos .cv-titulo { padding: 0 !important; font-size: 23px !important; margin-bottom: 12px !important; }
          .conrad-videos .cv-card { width: 100%; box-sizing: border-box; min-width: 0; padding: 14px !important; overflow-wrap: anywhere; }
          .conrad-videos .cv-upload { display: flex !important; width: 100%; min-height: 48px; align-items: center; justify-content: center; box-sizing: border-box; font-size: 16px !important; text-align: center; }
          .conrad-videos .cv-video { max-width: 100%; height: auto; object-fit: contain; border-radius: 10px; }
          .conrad-videos .cv-user { min-width: 0; overflow-wrap: anywhere; }
          .conrad-videos .cv-user > div { min-width: 0; }
          .conrad-videos .cv-user > img { flex-shrink: 0; }
          .conrad-videos .cv-actions { gap: 8px !important; justify-content: flex-start !important; }
          .conrad-videos .cv-actions > button { min-height: 44px; max-width: 100%; padding: 10px 12px !important; white-space: normal; overflow-wrap: anywhere; }
          .conrad-videos .cv-preview-actions > button { flex: 1 1 130px; min-height: 44px; padding: 12px !important; }
          .conrad-videos .cv-analysis { padding: 14px !important; min-width: 0; overflow-wrap: anywhere; }
          .conrad-videos .cv-comment { padding: 12px !important; min-width: 0; }
          .conrad-videos .cv-comment-form { gap: 8px !important; }
          .conrad-videos .cv-comment-input { min-width: 0 !important; width: 100%; box-sizing: border-box; font-size: 16px !important; min-height: 44px; flex: 1 1 150px !important; }
          .conrad-videos .cv-comment-form > button { min-height: 44px; }
          .conrad-videos .cv-publications-title { font-size: 21px !important; }
        }
      `}</style>
      <header className="cv-mobile-bar">
        <div className="cv-mobile-logo">
          <img src="/logo/logo-simbolo.png" alt="Logo" />
          <span>Conrad IA</span>
        </div>
        <button type="button" className="cv-menu-toggle"
          aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuMobileAberto} aria-controls="conrad-videos-menu"
          onClick={() => setMenuMobileAberto((aberto) => !aberto)}>
          <span aria-hidden="true">{menuMobileAberto ? "✕" : "☰"}</span>
          {mensagensNaoLidas > 0 && (
            <span className="cv-menu-badge" aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
              {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
            </span>
          )}
          {solicitacoesPendentes > 0 && (
            <span className="cv-menu-badge" style={mensagensNaoLidas > 0 ? { right: "auto", left: -4 } : undefined}
              aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </button>
      </header>
      {menuMobileAberto && (
        <button type="button" className="cv-menu-backdrop" aria-label="Fechar menu" onClick={() => setMenuMobileAberto(false)} />
      )}
      {/* MENU LATERAL */}
      <div id="conrad-videos-menu" className={`cv-sidebar ${menuMobileAberto ? "cv-open" : ""}`} style={styles.sidebar} onClick={() => setMenuMobileAberto(false)}>
        <div className="cv-desktop-logo" style={styles.logo}>
          <img
            src="/logo/logo-simbolo.png"
            alt="Conrad IA"
            style={styles.logoImagem}
          />
          <span>Conrad IA</span>
        </div>

        <div className="cv-menu" style={styles.menu}>
          {itensMenu.slice(0, 4).map((item) => (
            <Link
              key={item.id}
              href={item.href}
              style={{ textDecoration: "none" }}
            >
              <div
                className="cv-menu-item" style={{
                  ...styles.menuItem,
                  ...(hoverItem === item.id
                    ? styles.menuHover
                    : {}),
                }}
                onMouseEnter={() =>
                  setHoverItem(item.id)
                }
                onMouseLeave={() =>
                  setHoverItem("")
                }
              >
                {item.id === "ia" && (
                  <img
                    src="/logo/logo-simbolo.png"
                    alt="IA"
                    style={{
                      width: 28,
                      height: 28,
                      objectFit: "contain",
                      verticalAlign: "middle",
                      marginRight: 8,
                    }}
                  />
                )}
                {item.id === "perfil" ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 8, width: "100%" }}>
                    <span>{item.texto}</span>
                    {solicitacoesPendentes > 0 && (
                      <span style={contadorMensagens} aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
                        {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
                      </span>
                    )}
                  </span>
                ) : item.texto}
              </div>
            </Link>
          ))}

          <div className="cv-menu-item" style={styles.menuAtivo}>
            🎬 Feed de vídeos
          </div>

          {itensMenu.slice(4).map((item) => (
            <Link
              key={item.id}
              href={item.href}
              style={{ textDecoration: "none" }}
            >
              <div
                className="cv-menu-item" style={{
                  ...styles.menuItem,
                  ...(hoverItem === item.id
                    ? styles.menuHover
                    : {}),
                }}
                onMouseEnter={() =>
                  setHoverItem(item.id)
                }
                onMouseLeave={() =>
                  setHoverItem("")
                }
              >
                {item.id === "mensagens" ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span>{item.texto}</span>
                    {mensagensNaoLidas > 0 && (
                      <span style={contadorMensagens} aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
                        {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
                      </span>
                    )}
                  </span>
                ) : item.texto}
              </div>
            </Link>
          ))}

          <div
            className="cv-logout" style={{
              ...styles.logout,
              ...(hoverItem === "logout"
                ? styles.logoutHover
                : {}),
            }}
            onMouseEnter={() =>
              setHoverItem("logout")
            }
            onMouseLeave={() =>
              setHoverItem("")
            }
            onClick={logout}
          >
            Sair
          </div>
        </div>
      </div>

      {/* CONTEÚDO */}
<div className="cv-content" style={styles.content}>

  {/* PESQUISA DE USUÁRIOS */}
  <div className="cv-search-row"
    style={{
      display: "flex",
      justifyContent: "flex-end",
      marginBottom: 20,
      width: "100%",
    }}
  >
    <PesquisaUsuariosVideos />
  </div>

  <div className="cv-feed" style={styles.feed}>
          {/* PUBLICAR VÍDEO */}
          <div className="cv-card" style={styles.postCard}>
            <h1 className="cv-titulo" style={styles.titulo}>
              🎬 Feed de vídeos
            </h1>
            <h2 style={styles.tituloConClips}>ConClip</h2>
            <p style={styles.descricaoConClips}>
  Os ConClips são vídeos de curta duração para
  compartilhar ideias, experiências, entretenimento
  e momentos do cotidiano no Conrad IA.
</p>
            <div className="cv-user" style={styles.usuario}>
              <Avatar
                foto={obterUrlFoto(
                  perfilAtual?.foto_perfil
                )}
              />

              <div>
                <div style={styles.nomeUsuario}>
                  {perfilAtual?.nome ||
                    (carregandoPerfil
                      ? "Carregando perfil..."
                      : "Usuário")}
                </div>

                <div style={styles.agora}>
                  Publicar um novo ConClip
                </div>
              </div>
            </div>

            <label className="cv-upload" style={styles.botaoVideo}>
              Escolher ConClip

              <input
                type="file"
                accept="video/mp4,.mp4"
                onChange={escolherVideo}
                style={{ display: "none" }}
                disabled={
                  publicando ||
                  enviandoVideo ||
                  analisandoVideo ||
                  carregandoPerfil
                }
              />
            </label>
          </div>

          {/* PRÉVIA */}
          {videoSelecionado && (
            <div>
              <div style={styles.videoCard}>
                <video
                  id="cv-video-rascunho"
                  src={videoSelecionado}
                  controls
                  playsInline
                  className="cv-video" style={styles.video}
                />
              </div>

              <div className="cv-preview-actions" style={styles.acoesVideo}>
                <button
                  type="button"
                  style={styles.botaoPublicar}
                  onClick={enviarVideoParaAnalise}
                  disabled={
                    enviandoVideo ||
                    publicando ||
                    analisandoVideo ||
                    analiseConcluida
                  }
                >
                  {enviandoVideo
                    ? "Enviando ConClip..."
                    : analisandoVideo
                      ? "Análise em andamento..."
                      : "Analisar ConClip"}
                </button>

                <button
                  type="button"
                  style={styles.botaoPublicar}
                  onClick={publicarVideo}
                  disabled={
                    publicando ||
                    enviandoVideo ||
                    !perfilAtual
                  }
                >
                  {publicando
                    ? verificandoPublicacao
                      ? "Verificando conteúdo..."
                      : enviandoVideo
                        ? "Enviando ConClip..."
                        : "Publicando ConClip..."
                    : "Publicar ConClip"}
                </button>

                <button
                  type="button"
                  style={styles.botaoCancelar}
                  onClick={cancelarVideo}
                  disabled={
                    publicando ||
                    enviandoVideo ||
                    analisandoVideo
                  }
                >
                  Cancelar
                </button>
              </div>

              {analisandoVideo && (
                <PainelAnaliseEmAndamento
                  videoId="cv-video-rascunho"
                  iniciando={!operationName}
                  previa={previaAnalise}
                />
              )}

              {erroAnalise && (
                <div
                  style={styles.erro}
                  role="alert"
                >
                  <strong>
                    {erroAnalise === MENSAGEM_LIMITE_VIDEO
                      ? "Limite de análises atingido"
                      : "Não foi possível concluir a análise."}
                  </strong>
                  <p>{erroAnalise}</p>
                </div>
              )}

              {analiseConcluida &&
                resultadoAnalise && (
                  <ResultadoAnaliseVideo
                    resultado={resultadoAnalise}
                  />
                )}
            </div>
          )}

          
         {/* VÍDEOS PUBLICADOS */}
<div style={styles.secaoPublicacoes}>
  <div className="cv-publications-title" style={styles.tituloPublicacoes}>
    <span>ConClips publicados</span>
  </div>

            {carregandoVideos && (
              <p style={styles.mensagem}>
                Carregando ConClips...
              </p>
            )}

            {erroFeed && (
              <div style={styles.erro}>
                <p>{erroFeed}</p>

                <button
                  type="button"
                  style={styles.botaoCancelar}
                  onClick={() => carregarVideos()}
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {!carregandoVideos &&
              !erroFeed &&
              videos.length === 0 && (
                <div className="cv-card" style={styles.postCard}>
                  <p style={styles.mensagem}>
                    Ainda não há ConClips publicados.
                  </p>
                </div>
              )}

            {videos.map((item) => {
                const id = String(
                  item.id ??
                  item.id_cloudinary ??
                  ""
                );

                const autor = obterAutorVideo(
                  item,
                  perfilAtual
                );

                const analise =
                  analisesPublicadas[id];

                const analisandoPublicacao =
                  analise?.status === "iniciando" ||
                  analise?.status === "processando";

                const resultadoPublicado =
                  analise?.status === "concluido"
                    ? analise.resultado
                    : null;

                const comentarios =
                  Array.isArray(item.comentarios)
                    ? item.comentarios
                    : [];

                return (
                  <div
                    key={id}
                    className="cv-card" style={styles.publicacaoCard}
                  >
                    {/* AUTOR REAL */}
                    <div className="cv-user" style={styles.usuario}>
                      <Avatar foto={autor.foto} />

                      <div>
                        <div
                          style={styles.nomeUsuario}
                        >
                          {autor.nome}
                        </div>

                        <div style={styles.agora}>
                          {item.criado_em
                            ? new Date(
                                Number(
                                  item.criado_em
                                )
                              ).toLocaleString(
                                "pt-BR"
                              )
                           : "Publicação do Conrad IA"}
                        </div>
                      </div>
                    </div>

                    <video
                      id={`cv-video-publicado-${id}`}
                      src={item.url_do_video}
                      controls
                      playsInline
                      preload="metadata"
                      className="cv-video" style={styles.video}
                    />

                    {item.legenda && (
                      <p style={styles.legenda}>
                        {item.legenda}
                      </p>
                    )}

                    {/* INTERAÇÕES */}
                    <div
                      className="cv-actions" style={styles.interacoesVideo}
                    >
                      <button
                        type="button"
                        style={styles.botaoCurtirAmei}
                        disabled={
                          !!atualizandoInteracao[
                            item.id
                          ]
                        }
                       onClick={() => atualizarInteracao(item, "curtir")}
                      >
                        👍🏿 Curtir{" "}
                        {item.curtidas || 0}
                      </button>

                      <button
                        type="button"
                        style={styles.botaoCurtirAmei}
                        disabled={
                          !!atualizandoInteracao[
                            item.id
                          ]
                        }
                       onClick={() => atualizarInteracao(item, "amei")}
                      >
                        🖤 Amei{" "}
                        {item.amei || 0}
                      </button>

                      <button
                        type="button"
                        style={styles.botaoCurtirAmei}
                        onClick={() =>
                          setComentariosAbertos(
                            (anterior) => ({
                              ...anterior,
                              [item.id]:
                                !anterior[
                                  item.id
                                ],
                            })
                          )
                        }
                      >
                        💬 Comentários (
                        {comentarios.length})
                      </button>

                      <button
                        type="button"
                        style={styles.botaoAnalisarIA}
                        disabled={
                          analisandoPublicacao ||
                          atualizandoInteracao[item.id] === "excluindo"
                        }
                        onClick={() =>
                          analisarPublicacao(item)
                        }
                      >
                        {analisandoPublicacao
                          ? "✨ Analisando com IA..."
                          : "✨ Analisar com IA"}
                      </button>
                      {podeExcluirConClip(item, perfilAtual) && (
                        <button
                          type="button"
                          style={styles.botaoExcluirConClip}
                          disabled={
                            !!atualizandoInteracao[item.id] ||
                            analise?.status === "iniciando"
                          }
                          onClick={() => atualizarInteracao(item, "excluir")}
                        >
                          {atualizandoInteracao[item.id] === "excluindo"
                            ? "Excluindo..."
                            : "Excluir ConClip"}
                        </button>
                      )}
                    </div>

                    {/* ANÁLISE EM ANDAMENTO */}
                    {analisandoPublicacao && (
                      <PainelAnaliseEmAndamento
                        videoId={`cv-video-publicado-${id}`}
                        publicado={true}
                        iniciando={analise?.status === "iniciando"}
                        previa={analise?.previa || ""}
                      />
                    )}

                    {/* ERRO DA ANÁLISE */}
                    {analise?.status === "erro" && (
                      <div
                        style={styles.erro}
                        role="alert"
                      >
                        <strong>
                          {analise.erro === MENSAGEM_LIMITE_VIDEO
                            ? "Limite de análises atingido"
                            : "Não foi possível concluir a análise."}
                        </strong>
                        <p>{analise.erro}</p>
                      </div>
                    )}

                    {/* RESULTADO */}
                    {resultadoPublicado && (
                      <div>
                        <ResultadoAnaliseVideo
                          resultado={
                            resultadoPublicado
                          }
                          publicado={true}
                        />

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            marginTop: 10,
                            marginBottom: 20,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              fecharAnalisePublicada(
                                id
                              )
                            }
                            style={
                              styles.botaoAnalisarIA
                            }
                          >
                            ✕ Fechar análise
                          </button>
                        </div>
                      </div>
                    )}

                    {/* COMENTÁRIOS */}
                    {comentariosAbertos[
                      item.id
                    ] && (
                      <div
                        className="cv-comment" style={styles.areaComentarios}
                      >
                        <div
                          style={
                            styles.listaComentarios
                          }
                        >
                          {comentarios.map(
                            (
                              comentario,
                              indice
                            ) => (
                              <div
                                key={indice}
                                style={
                                  styles.comentario
                                }
                              >
                                {typeof comentario ===
                                "string"
                                  ? comentario
                                  : comentario?.texto ??
                                    JSON.stringify(
                                      comentario
                                    )}
                              </div>
                            )
                          )}

                          {comentarios.length ===
                            0 && (
                            <p
                              style={
                                styles.mensagem
                              }
                            >
                              Ainda não há
                              comentários.
                            </p>
                          )}
                        </div>

                        <div
                          className="cv-comment-form" style={styles.formComentario}
                        >
                          <input
                            type="text"
                            placeholder="Escreva um comentário..."
                            value={
                              novoComentario[
                                item.id
                              ] || ""
                            }
                            onChange={(event) =>
                              setNovoComentario(
                                (anterior) => ({
                                  ...anterior,
                                  [item.id]:
                                    event.target
                                      .value,
                                })
                              )
                            }
                            className="cv-comment-input" style={styles.inputComentario}
                            disabled={
                              !!atualizandoInteracao[
                                item.id
                              ]
                            }
                          />

                          <button
                            type="button"
                            style={
                              styles.botaoEnviarComentario
                            }
                            onClick={() =>
                              enviarComentario(
                                item
                              )
                            }
                            disabled={
                              !!atualizandoInteracao[
                                item.id
                              ]
                            }
                          >
                            Enviar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>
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
    fontFamily: "Inter, sans-serif",
  },

  sidebar: {
    width: 240,
    flexShrink: 0,
    backgroundColor: "white",
    padding: 25,
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-start",
    gap: 12,
    borderRight: "1px solid #ddd",
  },

  logo: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 40,
  },

  logoImagem: {
    width: 44,
    height: 44,
    objectFit: "contain",
  },

  menu: {
    display: "flex",
    flexDirection: "column",
    gap: 15,
  },

  menuItem: {
    padding: "14px 18px",
    borderRadius: 12,
    cursor: "pointer",
    color: "#444",
    fontSize: 18,
    transition: "0.2s",
  },

  menuHover: {
    backgroundColor: "#edf3ff",
    color: "#1877f2",
    transform: "translateX(5px)",
  },

  menuAtivo: {
    padding: "14px 18px",
    borderRadius: 12,
    backgroundColor: "#e7f0ff",
    color: "#1877f2",
    fontSize: 18,
    fontWeight: "bold",
  },

  logout: {
    backgroundColor: "#000",
    color: "white",
    padding: "14px 18px",
    fontSize: 18,
    cursor: "pointer",
    transition: "0.2s",
    textAlign: "center",
    marginTop: 12,
  },

  logoutHover: {
    transform: "translateY(-2px)",
    opacity: 0.8,
  },

  content: {
    flex: 1,
    minWidth: 0,
    padding: 20,
  },

  feed: {
    maxWidth: 900,
    margin: "0 auto",
  },

  titulo: {
    marginTop: 0,
    marginBottom: 18,
    fontSize: 30,
    fontWeight: "bold",
    color: "#222",
  },

  tituloConClips: {
    margin: "0 0 12px",
    fontSize: 22,
    fontWeight: 600,
    color: "#222",
  },

  descricaoConClips: {
    margin: "0 0 20px",
    fontSize: 16,
    lineHeight: 1.6,
    color: "#666",
  },

  postCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    boxShadow:
      "0 4px 15px rgba(0,0,0,0.05)",
  },

  usuario: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },

  avatarImage: {
    width: 52,
    height: 52,
    borderRadius: "50%",
    objectFit: "cover",
  },

  avatarVazio: {
    width: 52,
    height: 52,
    borderRadius: "50%",
    backgroundColor: "#e9edf3",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 26,
  },

  nomeUsuario: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#222",
  },

  agora: {
    fontSize: 14,
    color: "#888",
    marginTop: 4,
  },

  botaoVideo: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    boxSizing: "border-box",
    width: "100%",
    backgroundColor: "#000",
    color: "white",
    padding: "14px 25px",
    borderRadius: 12,
    fontSize: 18,
    fontWeight: "bold",
    cursor: "pointer",
  },

  videoCard: {
    backgroundColor: "white",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 20,
    boxShadow:
      "0 4px 15px rgba(0,0,0,0.08)",
  },

  video: {
    width: "100%",
    maxHeight: 600,
    display: "block",
    backgroundColor: "#000",
  },

  acoesVideo: {
    display: "flex",
    gap: 12,
    marginBottom: 24,
    justifyContent: "flex-end",
    flexWrap: "wrap",
  },

  botaoPublicar: {
    backgroundColor: "#000",
    color: "white",
    border: "none",
    padding: "14px 24px",
    borderRadius: 12,
    fontSize: 16,
    fontWeight: "bold",
    cursor: "pointer",
  },

  botaoCancelar: {
    backgroundColor: "white",
    color: "#333",
    border: "1px solid #ccc",
    padding: "14px 24px",
    borderRadius: 12,
    fontSize: 16,
    fontWeight: "bold",
    cursor: "pointer",
  },

  secaoPublicacoes: {
    marginTop: 30,
  },

  tituloPublicacoes: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    fontSize: 24,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 20,
  },

  botaoAtualizar: {
    backgroundColor: "white",
    color: "#333",
    border: "1px solid #ccc",
    padding: "10px 16px",
    borderRadius: 10,
    fontSize: 14,
    cursor: "pointer",
  },

  publicacaoCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    overflow: "hidden",
    boxShadow:
      "0 4px 15px rgba(0,0,0,0.05)",
  },

  legenda: {
    color: "#333",
    fontSize: 16,
    lineHeight: 1.5,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    marginTop: 16,
  },

  interacoesVideo: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
    marginTop: 16,
    paddingTop: 14,
    borderTop: "1px solid #eee",
  },

  botaoCurtirAmei: {
    backgroundColor: "#fff",
    color: "#000",
    border: "1px solid #ddd",
    borderRadius: 10,
    padding: "11px 16px",
    fontSize: 14,
    fontWeight: "bold",
    cursor: "pointer",
  },

  botaoExcluirConClip: {
    backgroundColor: "#fff",
    color: "#b91c1c",
    border: "1px solid #e5b5b5",
    borderRadius: 10,
    padding: "11px 16px",
    fontSize: 14,
    fontWeight: "bold",
    cursor: "pointer",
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

  painelAnalisePublicada: {
    backgroundColor: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: 22,
    marginTop: 18,
    marginBottom: 18,
  },

  areaComentarios: {
    marginTop: 18,
    padding: 16,
    backgroundColor: "#f7f7f7",
    borderRadius: 12,
  },

  listaComentarios: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    marginBottom: 14,
  },

  comentario: {
    backgroundColor: "white",
    padding: 12,
    borderRadius: 10,
    color: "#333",
    fontSize: 14,
    overflowWrap: "anywhere",
  },

  formComentario: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  inputComentario: {
    flex: 1,
    minWidth: 180,
    padding: 12,
    border: "1px solid #ccc",
    borderRadius: 10,
    fontSize: 14,
    outline: "none",
  },

  botaoEnviarComentario: {
    backgroundColor: "#000",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: 10,
    fontSize: 14,
    fontWeight: "bold",
    cursor: "pointer",
  },

  mensagem: {
    color: "#666",
    fontSize: 16,
    lineHeight: 1.5,
  },

  painelAnalise: {
    backgroundColor: "white",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: 22,
    marginBottom: 24,
    boxShadow:
      "0 4px 15px rgba(0,0,0,0.05)",
  },

  tituloAnalise: {
    fontSize: 22,
    color: "#222",
    marginTop: 0,
    marginBottom: 18,
  },

  blocoAnalise: {
    marginBottom: 18,
  },

  subtituloAnalise: {
    fontSize: 17,
    color: "#222",
    marginTop: 0,
    marginBottom: 8,
  },

  textoAnalise: {
    color: "#333",
    fontSize: 15,
    lineHeight: 1.7,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    marginTop: 6,
    marginBottom: 6,
  },

  erro: {
    backgroundColor: "white",
    color: "#a12622",
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
  },
};

const contadorMensagens = { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 24, height: 24, padding: "0 5px", boxSizing: "border-box", borderRadius: 999, backgroundColor: "#1877f2", color: "#fff", fontSize: 12, fontWeight: 700, marginLeft: "auto", flexShrink: 0 };