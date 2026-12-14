"use client";

import "@fontsource/inter";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const XANO_BASE = "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3";

// =====================================================
// CONTROLE DE CONSULTAS AO XANO
// =====================================================

// Evita consultar repetidamente o próprio perfil.
// O cache é separado por token e permanece somente
// na memória desta página, sem usar localStorage.

let cacheMeuPerfil = null;
let cachePublicacoes = null;

function limparCacheMeuPerfil() {
  cacheMeuPerfil = null;
}

function limparCaches() {
  cacheMeuPerfil = null;
  cachePublicacoes = null;
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Consultas periódicas somente com a página visível.
function iniciarSincronizacaoPerfil(consultar) {
  let ativo = true, ocupado = false, timer, proxima = 0;
  const controller = new AbortController();
  async function ciclo() {
    clearTimeout(timer);
    if (!ativo || document.hidden || ocupado) return;
    const espera = proxima - Date.now();
    if (espera > 0) { timer = setTimeout(ciclo, espera); return; }
    ocupado = true;
    let intervalo = 15000;
    try { await consultar(controller.signal); }
    catch (erro) {
      if (erro?.status === 429) intervalo = 120000;
      if (!controller.signal.aborted) console.warn("Sincronização do perfil:", erro);
    } finally {
      ocupado = false;
      proxima = Date.now() + intervalo;
      if (ativo && !document.hidden) timer = setTimeout(ciclo, intervalo);
    }
  }
  function aoVoltar() { if (document.hidden) clearTimeout(timer); else ciclo(); }
  document.addEventListener("visibilitychange", aoVoltar);
  window.addEventListener("focus", aoVoltar);
  ciclo();
  return () => {
    ativo = false;
    controller.abort();
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", aoVoltar);
    window.removeEventListener("focus", aoVoltar);
  };
}

function obterMensagemHttp(status, nome) {
  if (status === 429) {
    return (
      "O Xano está limitando temporariamente as " +
      "requisições. Aguarde alguns instantes e tente novamente."
    );
  }

  if (status === 401) {
    return "Sua sessão expirou. Faça login novamente.";
  }

  return `Não foi possível consultar ${nome}. Código: ${status}`;
}

async function consultarJson(url, opcoes = {}, nome = "o Xano") {
  const resposta = await fetch(url, {
    cache: "no-store",
    ...opcoes,
  });

  if (!resposta.ok) {
    const erro = new Error(
      obterMensagemHttp(resposta.status, nome)
    );
    erro.status = resposta.status;
    throw erro;
  }

  return resposta.json();
}

function consultarMeuPerfil(token, forcar = false) {
  const agora = Date.now();

  if (
    !forcar &&
    cacheMeuPerfil &&
    cacheMeuPerfil.token === token &&
    cacheMeuPerfil.expiraEm > agora
  ) {
    return cacheMeuPerfil.promise;
  }

  const promise = consultarJson(
    `${XANO_BASE}/meu_perfil`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    },
    "seu perfil"
  );

  const entrada = {
    token,
    promise,
    expiraEm: agora + 30000,
  };

  cacheMeuPerfil = entrada;

  promise.catch(() => {
    if (cacheMeuPerfil === entrada) {
      cacheMeuPerfil = null;
    }
  });

  return promise;
}

function extrairLista(dados) {
  if (Array.isArray(dados)) return dados;
  if (Array.isArray(dados?.items)) return dados.items;
  if (Array.isArray(dados?.result)) return dados.result;
  return [];
}

async function consultarPublicacoes() {
  const agora = Date.now();
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Faça login novamente.");
  }

  if (
    cachePublicacoes &&
    cachePublicacoes.token === token &&
    cachePublicacoes.expiraEm > agora
  ) {
    return cachePublicacoes.promise;
  }

  const promise = (async () => {
    const endpoints = [
      ["posts", `${XANO_BASE}/posts`],
      ["imagens", `${XANO_BASE}/get_imagens`],
      ["videos", `${XANO_BASE}/listar-publicacoes-videos`],
    ];

    const resultado = {
      posts: [],
      imagens: [],
      videos: [],
      falhas: [],
    };

    for (let i = 0; i < endpoints.length; i++) {
      const [nome, url] = endpoints[i];

      if (i > 0) {
        await esperar(350);
      }

      try {
        const dados = await consultarJson(
          url,
          (nome === "videos" || nome === "posts" || nome === "imagens")
            ? {
                headers: {
                  Authorization: `Bearer ${token}`,
                  Accept: "application/json",
                },
              }
            : {},
          `publicações de ${nome}`
        );

        resultado[nome] = extrairLista(dados);
      } catch (erro) {
        console.warn(`Falha em ${nome}:`, erro);
        resultado.falhas.push(nome);
      }
    }

    return resultado;
  })();

  const entrada = {
    token,
    promise,
    expiraEm: agora + 30000,
  };

  cachePublicacoes = entrada;

  promise
    .then((resultado) => {
      if (
        cachePublicacoes === entrada &&
        resultado.falhas.length > 0
      ) {
        cachePublicacoes = null;
      }
    })
    .catch(() => {
      if (cachePublicacoes === entrada) {
        cachePublicacoes = null;
      }
    });

  return promise;
}

function obterUrlImagem(valor, fallback = "") {
  if (!valor) return fallback;

  if (typeof valor === "string") {
    return valor.trim() || fallback;
  }

  if (typeof valor === "object") {
    return (
      valor.url ||
      valor.path ||
      valor.image_url ||
      fallback
    );
  }

  return fallback;
}

// =====================================================
// PESQUISA DE USUÁRIOS
// =====================================================

function PesquisaUsuariosPerfil() {
  const [busca, setBusca] = useState("");
  const [usuarios, setUsuarios] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [mostrarResultados, setMostrarResultados] =
    useState(false);

  const areaRef = useRef(null);

  useEffect(() => {
    const termo = busca.trim();

    if (termo.length < 2) {
      setUsuarios([]);
      setCarregando(false);
      setErro("");
      return;
    }

    const controller = new AbortController();

    setCarregando(true);
    setErro("");

    // Aguarda o usuário parar de digitar.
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

        const dados = await consultarJson(
          url.toString(),
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            signal: controller.signal,
          },
          "a pesquisa de usuários"
        );

        if (controller.signal.aborted) return;

        setUsuarios(
          Array.isArray(dados?.usuarios?.items)
            ? dados.usuarios.items
            : []
        );
      } catch (error) {
        if (controller.signal.aborted) return;

        console.error("Erro na pesquisa:", error);
        setUsuarios([]);
        setErro(
          error.message ||
            "Não foi possível pesquisar usuários."
        );
      } finally {
        if (!controller.signal.aborted) {
          setCarregando(false);
        }
      }
    }, 650);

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

  return (
    <div ref={areaRef} style={styles.pesquisaArea}>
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
        style={styles.search}
      />

      {mostrarResultados && busca.trim() !== "" && (
        <div style={styles.resultadosPesquisa}>
          {busca.trim().length < 2 ? (
            <div style={styles.mensagemPesquisa}>
              Digite pelo menos 2 caracteres.
            </div>
          ) : carregando ? (
            <div style={styles.mensagemPesquisa}>
              Pesquisando...
            </div>
          ) : erro ? (
            <div
              style={{
                ...styles.mensagemPesquisa,
                color: "#b42318",
              }}
            >
              {erro}
            </div>
          ) : usuarios.length === 0 ? (
            <div style={styles.mensagemPesquisa}>
              Nenhum usuário encontrado.
            </div>
          ) : (
            usuarios.map((usuario) => (
              <a
                key={usuario.id ?? usuario.users_id}
                href={`/perfil?users_id=${encodeURIComponent(
                  usuario.users_id
                )}`}
                style={styles.usuarioPesquisa}
              >
                {obterUrlImagem(usuario.foto_perfil) ? (
                  <img
                    src={obterUrlImagem(
                      usuario.foto_perfil
                    )}
                    alt="Foto do usuário"
                    style={styles.fotoPesquisa}
                  />
                ) : (
                  <div style={styles.semFotoPesquisa}>
                    👤
                  </div>
                )}

                <div>
                  <div style={styles.nomePesquisa}>
                    {usuario.nome || "Usuário"}
                  </div>

                  <div style={styles.usernamePesquisa}>
                    @{usuario.username || "sem-username"}
                  </div>
                </div>
              </a>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// =====================================================
// BOTÃO DE AMIZADE
// =====================================================

function BotaoAmizadePerfil({ usuarioVisitadoId, aoDesfazerAmizade }) {
  const [situacao, setSituacao] = useState("carregando");
  const [solicitacaoRecebidaId, setSolicitacaoRecebidaId] =
    useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [meuUsuarioId, setMeuUsuarioId] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  const mutacaoRef = useRef(false);
  const revisaoAmizadeRef = useRef(0);

  useEffect(() => {
    if (!usuarioVisitadoId) return;

    let ativo = true;
    async function consultarAmizade(signal) {
      if (mutacaoRef.current) return;
      const revisao = revisaoAmizadeRef.current;
      const desatualizado = () => !ativo || signal.aborted || mutacaoRef.current || revisao !== revisaoAmizadeRef.current;

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error(
            "Faça login para continuar."
          );
        }

        // Reaproveita /meu_perfil quando já consultado.
        const dadosMeuPerfil =
          await consultarMeuPerfil(token);

        if (desatualizado()) return;

        const meuId = Number(
          dadosMeuPerfil?.users_id ??
            dadosMeuPerfil?.perfil?.users_id
        );

        if (!Number.isInteger(meuId) || meuId <= 0) {
          throw new Error(
            "Não foi possível identificar sua conta."
          );
        }

        const visitadoId = Number(usuarioVisitadoId);

        setMeuUsuarioId(meuId);

        if (meuId === visitadoId) {
          setSituacao("proprio");
          return;
        }

        // Consulta amizade somente depois de
        // identificar a conta autenticada.
        const dadosAmizade = await consultarJson(
          `${XANO_BASE}/consultar_status_amizade?destinatario_id=${encodeURIComponent(
            usuarioVisitadoId
          )}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            signal,
          },
          "a situação da amizade"
        );

        if (desatualizado()) return;

        setErro("");
        setSolicitacaoRecebidaId(null);
        const lista = Array.isArray(
          dadosAmizade?.solicitacoes
        )
          ? dadosAmizade.solicitacoes
          : [];

        const registros = lista.filter(
          (solicitacao) => {
            const solicitante = Number(
              solicitacao.solicitante_id
            );

            const destinatario = Number(
              solicitacao.destinatario_id
            );

            return (
              (solicitante === meuId &&
                destinatario === visitadoId) ||
              (solicitante === visitadoId &&
                destinatario === meuId)
            );
          }
        );

        // Amizade aceita tem prioridade,
        // mesmo que existam registros antigos recusados.
        const amizadeAceita = registros.find(
          (item) => item.status === "aceita"
        );

        if (amizadeAceita) {
          setSituacao("amigos");
          return;
        }

        const pendente = registros.find(
          (item) => item.status === "pendente"
        );

        if (pendente) {
          const fuiEuQueEnviei =
            Number(pendente.solicitante_id) === meuId;

          setSolicitacaoRecebidaId(
            fuiEuQueEnviei ? null : Number(pendente.id)
          );

          setSituacao(
            fuiEuQueEnviei ? "enviada" : "recebida"
          );

          return;
        }

        setSituacao("disponivel");
      } catch (error) {
        if (desatualizado()) return;

        console.error(
          "Erro ao consultar amizade:",
          error
        );

        setErro(
          error.message ||
            "Não foi possível consultar a amizade."
        );

        setSituacao((atual) => atual === "carregando" ? "erro" : atual);
        throw error;
      }
    }

    const parar = iniciarSincronizacaoPerfil(consultarAmizade);

    return () => {
      ativo = false;
      parar();
    };
  }, [usuarioVisitadoId, tentativa]);

  async function desfazerAmizade() {
    const destinatarioId = Number(usuarioVisitadoId);
    if (enviando || situacao !== "amigos" || !meuUsuarioId ||
        !Number.isInteger(destinatarioId) || destinatarioId <= 0 ||
        destinatarioId === meuUsuarioId) return;

    if (!window.confirm("Tem certeza de que deseja desfazer esta amizade?")) return;

    try {
      mutacaoRef.current = true;
      revisaoAmizadeRef.current += 1;
      setEnviando(true);
      setErro("");
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Faça login para continuar.");

      const dados = await consultarJson(
        `${XANO_BASE}/desfazer_amizade`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ destinatario_id: destinatarioId }),
        },
        "a remoção da amizade"
      );

      if (dados?.success !== true) {
        throw new Error("O Xano não confirmou a remoção da amizade.");
      }
      setSolicitacaoRecebidaId(null);
      setSituacao("disponivel");
      setTentativa((atual) => atual + 1);
      aoDesfazerAmizade?.(destinatarioId);
    } catch (error) {
      console.error("Erro ao desfazer amizade:", error);
      setErro(error.message || "Não foi possível desfazer a amizade.");
    } finally {
      mutacaoRef.current = false;
      setEnviando(false);
    }
  }

  async function adicionarAmigo() {
    if (
      enviando ||
      situacao !== "disponivel" ||
      !meuUsuarioId
    ) {
      return;
    }

    try {
      mutacaoRef.current = true;
      revisaoAmizadeRef.current += 1;
      setEnviando(true);
      setErro("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error(
          "Faça login para continuar."
        );
      }

      const dados = await consultarJson(
        `${XANO_BASE}/_enviar_solicitacao_amizade`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            destinatario_id: Number(usuarioVisitadoId),
          }),
        },
        "o envio da solicitação"
      );

      console.log("Solicitação enviada:", dados);

      setSituacao("enviada");
    } catch (error) {
      console.error(
        "Erro ao adicionar amigo:",
        error
      );

      setErro(
        error.message ||
          "Não foi possível enviar a solicitação."
      );
    } finally {
      mutacaoRef.current = false;
      setEnviando(false);
    }
  }

  async function responderSolicitacao(acao) {
    if (
      enviando ||
      situacao !== "recebida" ||
      !solicitacaoRecebidaId ||
      !["aceitar", "recusar"].includes(acao)
    ) {
      return;
    }

    try {
      mutacaoRef.current = true;
      revisaoAmizadeRef.current += 1;
      setEnviando(true);
      setErro("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error(
          "Faça login para continuar."
        );
      }

      await consultarJson(
        `${XANO_BASE}/responder_solicitacao_amizade`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            solicitacao_id: solicitacaoRecebidaId,
            acao,
          }),
        },
        "a resposta da solicitação"
      );

      setSolicitacaoRecebidaId(null);

      setSituacao(
        acao === "aceitar" ? "amigos" : "disponivel"
      );
    } catch (error) {
      console.error(
        "Erro ao responder solicitação:",
        error
      );

      setErro(
        error.message ||
          "Não foi possível responder à solicitação."
      );
    } finally {
      mutacaoRef.current = false;
      setEnviando(false);
    }
  }

  if (!usuarioVisitadoId || situacao === "proprio") {
    return null;
  }

  const carregando = situacao === "carregando";
  const disponivel = situacao === "disponivel";

  const textoBotao = enviando
    ? "Enviando..."
    : carregando
    ? "Verificando amizade..."
    : situacao === "enviada"
    ? "✓ Solicitação enviada"
    : situacao === "amigos"
    ? "✓ Amigos"
    : situacao === "erro"
    ? "Amizade indisponível"
    : "＋ Adicionar amigo";

  return (
    <div style={styles.areaAmizade}>
      {situacao === "recebida" ? (
        <div style={styles.botoesAmizade}>
          <button
            type="button"
            onClick={() =>
              responderSolicitacao("aceitar")
            }
            disabled={enviando}
            style={{
              ...styles.botao,
              fontSize: 16,
              opacity: enviando ? 0.6 : 1,
            }}
          >
            {enviando
              ? "Processando..."
              : "✓ Aceitar"}
          </button>

          <button
            type="button"
            onClick={() =>
              responderSolicitacao("recusar")
            }
            disabled={enviando}
            style={{
              ...styles.botao,
              ...styles.botaoCinza,
              opacity: enviando ? 0.6 : 1,
            }}
          >
            Recusar
          </button>
        </div>
      ) : (
        <div style={styles.botoesAmizade}>
        <button
          type="button"
          onClick={adicionarAmigo}
          disabled={!disponivel || enviando}
          style={{
            ...styles.botao,
            backgroundColor: disponivel
              ? "#000"
              : "#e5e7eb",
            color: disponivel ? "#fff" : "#374151",
            cursor: disponivel
              ? "pointer"
              : "default",
            fontSize: 16,
          }}
        >
          {textoBotao}
        </button>
        {situacao === "amigos" && (
          <button
            type="button"
            style={{
              ...styles.botao,
              backgroundColor: "#fff",
              color: "#b42318",
              border: "1px solid #b42318",
              fontSize: 16,
            }}
            onClick={desfazerAmizade}
            disabled={enviando}
          >
            {enviando ? "Processando..." : "Desfazer amizade"}
          </button>
        )}
        </div>
      )}

      {erro && (
        <div style={styles.erroAmizade}>
          <span role="alert">{erro}</span>

          {situacao === "erro" && (
            <button
              type="button"
              style={styles.botaoTentarNovamente}
              onClick={() =>
                setTentativa((atual) => atual + 1)
              }
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// =====================================================
// PÁGINA PERFIL
// =====================================================

function IdentificacaoSolicitante({ usuarioId }) {
  const [perfil, setPerfil] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem("token");
    setPerfil(null);
    if (!token || !usuarioId) return () => controller.abort();
    async function buscar() {
      try {
        const dados = await consultarJson(
          `${XANO_BASE}/perfil_publico?users_id=${encodeURIComponent(usuarioId)}`,
          { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, signal: controller.signal },
          "o perfil do solicitante"
        );
        if (!controller.signal.aborted && Number(dados?.perfil?.users_id) === Number(usuarioId)) {
          setPerfil(dados.perfil);
        }
      } catch (erro) {
        if (!controller.signal.aborted) console.warn("Erro ao identificar solicitante:", erro);
      }
    }
    buscar();
    return () => controller.abort();
  }, [usuarioId]);
  const foto = obterUrlImagem(perfil?.foto_perfil);
  const nome = perfil?.nome || `Usuário #${usuarioId}`;
  return (
    <a href={`/perfil?users_id=${encodeURIComponent(usuarioId)}`} style={{ display: "flex", alignItems: "center", gap: 12, color: "#222", textDecoration: "none", overflowWrap: "anywhere" }}>
      {foto ? <img src={foto} alt={`Foto de ${nome}`} style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} /> : <span aria-hidden="true" style={{ fontSize: 24 }}>👤</span>}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700 }}>{nome}</div>
        {perfil?.username && <div style={{ color: "#666", fontSize: 14 }}>@{perfil.username}</div>}
      </div>
    </a>
  );
}

function SolicitacoesRecebidasPerfil({ aoAceitar, aoAtualizarTotal }) {
  const [solicitacoes, setSolicitacoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  useEffect(() => {
    aoAtualizarTotal?.(solicitacoes.length);
  }, [solicitacoes, aoAtualizarTotal]);
  const [processandoId, setProcessandoId] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  const respondendoRef = useRef(false);
  const revisaoRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let emConsulta = false;
    let intervalo = 15000;
    let proximaConsulta = 0;

    async function carregarSolicitacoes() {
      if (controller.signal.aborted || document.hidden || emConsulta || respondendoRef.current) return;
      emConsulta = true;
      const revisao = revisaoRef.current;
      try {

        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Faça login novamente.");
        }

        const resposta = await fetch(
          `${XANO_BASE}/listar_solicitacoes_recebidas`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            signal: controller.signal,
            cache: "no-store",
          }
        );

        if (resposta.status === 429) {
          intervalo = 120000;
          const retry = resposta.headers.get("Retry-After");
          if (retry) {
            const segundos = Number(retry);
            const espera = Number.isFinite(segundos) ? segundos * 1000 : Date.parse(retry) - Date.now();
            if (Number.isFinite(espera)) intervalo = Math.max(intervalo, espera);
          }
        }
        else intervalo = 15000;
        if (!resposta.ok) {
          throw new Error(
            resposta.status === 429
              ? "O Xano está limitando temporariamente as consultas."
              : `Erro ao consultar solicitações: ${resposta.status}`
          );
        }

        const dados = await resposta.json();

        if (controller.signal.aborted) return;

        const lista = Array.isArray(dados)
          ? dados
          : Array.isArray(dados?.items)
          ? dados.items
          : [];

        if (revisao === revisaoRef.current && !respondendoRef.current) {
          setSolicitacoes(lista);
          setErro("");
        }
      } catch (error) {
        if (controller.signal.aborted || revisao !== revisaoRef.current) return;

        console.error("Erro nas solicitações:", error);
        setErro(error.message || "Erro ao carregar solicitações.");
      } finally {
        emConsulta = false;
        proximaConsulta = Date.now() + intervalo;
        if (!controller.signal.aborted) {
          setCarregando(false);
        }
      }
    }

    async function ciclo() {
      clearTimeout(timer);
      if (controller.signal.aborted || document.hidden || emConsulta) return;
      const espera = proximaConsulta - Date.now();
      if (espera > 0) {
        timer = setTimeout(ciclo, espera);
        return;
      }
      await carregarSolicitacoes();
      if (!controller.signal.aborted && !document.hidden) timer = setTimeout(ciclo, intervalo);
    }
    function aoVoltar() {
      if (document.hidden) clearTimeout(timer);
      else ciclo();
    }
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    ciclo();

    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [tentativa]);

  async function responderSolicitacao(solicitacao, acao) {
    if (respondendoRef.current) return;
    respondendoRef.current = true;
    revisaoRef.current += 1;

    try {
      setProcessandoId(solicitacao.id);
      setErro("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Faça login novamente.");
      }

      const resposta = await fetch(
        `${XANO_BASE}/responder_solicitacao_amizade`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            solicitacao_id: Number(solicitacao.id),
            acao,
          }),
        }
      );

      if (!resposta.ok) {
        throw new Error(
          resposta.status === 429
            ? "O Xano está limitando as requisições. Tente novamente mais tarde."
            : `Não foi possível responder à solicitação. Código: ${resposta.status}`
        );
      }

      // Remove da lista apenas depois da confirmação do Xano.
      setSolicitacoes((atual) =>
        atual.filter(
          (item) => Number(item.id) !== Number(solicitacao.id)
        )
      );
      if (acao === "aceitar") aoAceitar?.();
    } catch (error) {
      console.error("Erro ao responder amizade:", error);
      setErro(error.message || "Não foi possível responder.");
    } finally {
      respondendoRef.current = false;
      setProcessandoId(null);
    }
  }

  return (
    <section
      style={{
        padding: 24,
        borderTop: "1px solid #eee",
      }}
    >
      <h2
        style={{
          margin: "0 0 16px",
          fontSize: 24,
          color: "#222",
        }}
      >
        Solicitações de amizade
        {solicitacoes.length > 0 && (
          <span role="status" aria-label={`${solicitacoes.length} solicitações pendentes`} style={{ display: "inline-flex", alignItems: "center", gap: 6, verticalAlign: "middle", marginLeft: 10, color: "#2563eb" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M19 8v6m-3-3h6" />
            </svg>
            <span style={{ background: "#2563eb", color: "#fff", borderRadius: 999, minWidth: 24, height: 24, padding: "0 6px", boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700 }}>{solicitacoes.length}</span>
          </span>
        )}
      </h2>

      {carregando ? (
        <p>Carregando solicitações...</p>
      ) : erro && solicitacoes.length === 0 ? null : (
        <>
          {solicitacoes.length === 0 ? (
            <p style={{ color: "#666" }}>
              Nenhuma solicitação de amizade pendente.
            </p>
          ) : (
            solicitacoes.map((solicitacao) => (
              <div
                key={solicitacao.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  padding: "16px 0",
                  borderBottom: "1px solid #eee",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <IdentificacaoSolicitante usuarioId={solicitacao.solicitante_id} />

                  <p
                    style={{
                      margin: "6px 0 0",
                      color: "#666",
                      fontSize: 14,
                    }}
                  >
                    Enviou uma solicitação de amizade
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                  }}
                >
                  <button
                    type="button"
                    disabled={processandoId !== null}
                    onClick={() =>
                      responderSolicitacao(solicitacao, "aceitar")
                    }
                    style={{
                      padding: "10px 16px",
                      background: "#111",
                      color: "#fff",
                      border: "none",
                      borderRadius: 10,
                      cursor: "pointer",
                    }}
                  >
                    {processandoId === solicitacao.id
                      ? "Processando..."
                      : "✓ Aceitar"}
                  </button>

                  <button
                    type="button"
                    disabled={processandoId !== null}
                    onClick={() =>
                      responderSolicitacao(solicitacao, "recusar")
                    }
                    style={{
                      padding: "10px 16px",
                      background: "#e5e7eb",
                      color: "#333",
                      border: "none",
                      borderRadius: 10,
                      cursor: "pointer",
                    }}
                  >
                    Recusar
                  </button>
                </div>
              </div>
            ))
          )}
        </>
      )}

      {erro && (
        <div style={{ marginTop: 12, color: "#b42318" }}>
          <p>{erro}</p>
          <button
            type="button"
            onClick={() => setTentativa((valor) => valor + 1)}
            style={{
              padding: "8px 12px",
              border: "1px solid #ccc",
              background: "white",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </section>
  );
}


function ListaAmigosPerfil({ usuarioId }) {
  const [amigos, setAmigos] = useState([]);
  const [perfisAmigos, setPerfisAmigos] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const perfisConsultados = new Set();

    async function carregarAmigos(signal) {
      try {
        setErro("");

        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Faça login novamente.");
        }

        const resposta = await fetch(
          `${XANO_BASE}/listar_amigos_perfil?usuario_id=${encodeURIComponent(usuarioId)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            signal,
            cache: "no-store",
          }
        );

        if (resposta.status === 429) { const e = new Error("Limite de consultas do Xano."); e.status = 429; throw e; }
        if (!resposta.ok) {
          throw new Error(
            resposta.status === 429
              ? "O Xano está limitando temporariamente as consultas."
              : `Erro ao carregar amigos: ${resposta.status}`
          );
        }

        const dados = await resposta.json();

        if (signal.aborted) return;

        if (!Array.isArray(dados)) {
          throw new Error("O Xano não retornou uma lista válida.");
        }

        const ids = [
          ...new Set(
            dados
              .flat(Infinity)
              .map(Number)
              .filter((id) => Number.isInteger(id) && id > 0)
          ),
        ];

        setAmigos(ids);
        setCarregando(false);

        // Buscar nome, foto e username de cada amigo
        for (const amigoId of ids) {
          if (signal.aborted) return;
          if (perfisConsultados.has(amigoId)) continue;

          try {
            const respostaPerfil = await fetch(
              `${XANO_BASE}/perfil_publico?users_id=${encodeURIComponent(amigoId)}`,
              {
                method: "GET",
                headers: {
                  Authorization: `Bearer ${token}`,
                  Accept: "application/json",
                },
                signal,
                cache: "no-store",
              }
            );

            if (!respostaPerfil.ok) {
              console.warn(
                `Não foi possível carregar o amigo ${amigoId}.`
              );
              continue;
            }

            const dadosPerfil = await respostaPerfil.json();

            if (signal.aborted) return;

            const amigo = dadosPerfil?.perfil;

            if (
              amigo &&
              Number(amigo.users_id) === amigoId
            ) {
              perfisConsultados.add(amigoId);
              setPerfisAmigos((atual) => ({
                ...atual,
                [amigoId]: amigo,
              }));
            }
          } catch (erroPerfil) {
            if (signal.aborted) return;

            console.warn(
              `Erro ao consultar amigo ${amigoId}:`,
              erroPerfil
            );
          }
        }
      } catch (error) {
        if (signal.aborted) return;

        console.error("Erro ao listar amigos:", error);
        setErro(
          error.message || "Não foi possível carregar os amigos."
        );
        throw error;
      } finally {
        if (!signal.aborted) {
          setCarregando(false);
        }
      }
    }

    if (usuarioId) return iniciarSincronizacaoPerfil(carregarAmigos);
  }, [usuarioId, tentativa]);

  return (
    <div style={{ padding: "16px 0" }}>
      {carregando && <p>Carregando amigos...</p>}

      {!carregando && !erro && amigos.length === 0 && (
        <p style={{ color: "#666" }}>
          Nenhum amigo encontrado.
        </p>
      )}

      {amigos.map((amigoId) => {
        const amigo = perfisAmigos[amigoId];

        const nome =
          amigo?.nome || `Usuário #${amigoId}`;

        const username =
          amigo?.username ||
          amigo?.nome_de_usuario ||
          amigo?.["nome de usuário"];

        const foto = obterUrlImagem(amigo?.foto_perfil);

        return (
          <a
            key={amigoId}
            href={`/perfil?users_id=${amigoId}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "14px 0",
              color: "#222",
              textDecoration: "none",
              borderBottom: "1px solid #eee",
            }}
          >
            {foto ? (
              <img
                src={foto}
                alt={`Foto de ${nome}`}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: "50%",
                  background: "#eee",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                }}
              >
                👤
              </div>
            )}

            <div>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 16,
                }}
              >
                {nome}
              </div>

              {username && (
                <div
                  style={{
                    color: "#666",
                    fontSize: 14,
                    marginTop: 4,
                  }}
                >
                  @{username}
                </div>
              )}
            </div>
          </a>
        );
      })}

      {erro && (
        <div style={{ color: "#b42318" }}>
          <p>{erro}</p>

          <button
            type="button"
            onClick={() =>
              setTentativa((atual) => atual + 1)
            }
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #ccc",
              background: "#fff",
              cursor: "pointer",
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}


export default function Perfil() {
  const router = useRouter();
  const [menuMobileAberto, setMenuMobileAberto] = useState(false);
  useEffect(() => {
    if (!menuMobileAberto) return;
    function fecharComEscape(evento) {
      if (evento.key === "Escape") setMenuMobileAberto(false);
    }
    window.addEventListener("keydown", fecharComEscape);
    return () => window.removeEventListener("keydown", fecharComEscape);
  }, [menuMobileAberto]);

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

  const [hoverItem, setHoverItem] = useState("");
  const [perfil, setPerfil] = useState(null);
  const [visualizandoOutroPerfil, setVisualizandoOutroPerfil] =
    useState(false);

  // Contador de solicitações de amizade: uma consulta por vez, somente com a página visível.
  useEffect(() => {
    if (!visualizandoOutroPerfil) return;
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
  }, [visualizandoOutroPerfil]);

  const [carregandoPerfil, setCarregandoPerfil] =
    useState(true);
  const [erroPerfil, setErroPerfil] = useState("");

  const [totalPosts, setTotalPosts] = useState(0);
  const [postsPerfil, setPostsPerfil] = useState([]);
  const [totalAmigos, setTotalAmigos] = useState(null);
  const consultaAmigosRef = useRef(0);
const [erroAmigos, setErroAmigos] = useState("");
const [mostrarListaAmigos, setMostrarListaAmigos] = useState(false);
  const [versaoListaAmigos, setVersaoListaAmigos] = useState(0);
  const [carregandoPosts, setCarregandoPosts] =
    useState(true);
  const [erroPosts, setErroPosts] = useState("");

  const [fotoPerfil, setFotoPerfil] = useState("");
  const [fotoCapa, setFotoCapa] = useState("");

  const [salvandoFoto, setSalvandoFoto] = useState(false);
  const [salvandoCapa, setSalvandoCapa] = useState(false);

  const [editandoPerfil, setEditandoPerfil] =
    useState(false);
  const [nomeEditado, setNomeEditado] = useState("");
  const [usernameEditado, setUsernameEditado] = useState("");
  const [bioEditada, setBioEditada] = useState("");
  const [salvandoPerfil, setSalvandoPerfil] =
    useState(false);
  const [erroEdicao, setErroEdicao] = useState("");

  const carregamentoIdRef = useRef(0);

  const operacaoEmAndamento =
    salvandoFoto || salvandoCapa || salvandoPerfil;

  function logout() {
    limparCaches();
    localStorage.removeItem("token");
    router.push("/");
  }

  // =====================================================
  // BUSCAR PERFIL
  // =====================================================

  async function buscarPerfil() {
    const carregamentoId = ++carregamentoIdRef.current;

    try {
      setCarregandoPerfil(true);
      setErroPerfil("");

      const token = localStorage.getItem("token");

      if (!token) {
        router.replace("/");
        return;
      }

      const parametros = new URLSearchParams(
        window.location.search
      );

      const idNaUrl = parametros.get("users_id");

      const idSolicitado =
        idNaUrl && /^[1-9]\d*$/.test(idNaUrl)
          ? Number(idNaUrl)
          : null;

      const visualizandoOutro =
        idSolicitado !== null;

      let dadosPerfil;

      if (visualizandoOutro) {
        const dados = await consultarJson(
          `${XANO_BASE}/perfil_publico?users_id=${idSolicitado}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          },
          "o perfil público"
        );

        dadosPerfil = dados?.perfil;
      } else {
        dadosPerfil =
          await consultarMeuPerfil(token);
      }

      if (
        !dadosPerfil ||
        typeof dadosPerfil !== "object" ||
        !dadosPerfil.users_id
      ) {
        throw new Error(
          "O Xano não retornou um perfil válido."
        );
      }

      if (carregamentoId !== carregamentoIdRef.current) {
        return;
      }

      setVisualizandoOutroPerfil(visualizandoOutro);
      setPerfil(dadosPerfil);

      setFotoPerfil(
        obterUrlImagem(dadosPerfil.foto_perfil)
      );

      setFotoCapa(
        obterUrlImagem(dadosPerfil.foto_capa)
      );

      // Carrega publicações separadamente.
// A falha nas publicações não impede
// a exibição do perfil.
buscarTotalPosts(
  dadosPerfil.users_id,
  carregamentoId
);

// Consultar a quantidade real de amigos
// A sincronização abaixo inicia a contagem após carregar o perfil.
    } catch (erro) {
      if (carregamentoId !== carregamentoIdRef.current) {
        return;
      }

      console.error(
        "Erro ao buscar perfil:",
        erro
      );

      setErroPerfil(
        erro.message || "Erro ao carregar perfil."
      );

      setCarregandoPosts(false);
    } finally {
      if (carregamentoId === carregamentoIdRef.current) {
        setCarregandoPerfil(false);
      }
    }
  }
   
async function buscarTotalAmigos(usuarioId, signal, silencioso = false) {
  const consulta = ++consultaAmigosRef.current;
  try {
    if (!silencioso) setTotalAmigos(null);
    setErroAmigos("");

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Faça login novamente.");
    }

    const resposta = await fetch(
      `${XANO_BASE}/contar_amigos_perfil?usuario_id=${encodeURIComponent(usuarioId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal,
      }
    );

    if (resposta.status === 429) { const e = new Error("Limite de consultas do Xano."); e.status = 429; throw e; }
    if (!resposta.ok) {
      throw new Error(
        resposta.status === 429
          ? "O Xano está limitando temporariamente as consultas."
          : `Erro ao consultar amigos: ${resposta.status}`
      );
    }

    const dados = await resposta.json();

    // O endpoint retorna diretamente um número.
    const quantidade = Number(dados);

    if (!Number.isInteger(quantidade) || quantidade < 0) {
      throw new Error(
        "O Xano não retornou uma quantidade válida de amigos."
      );
    }

    if (signal?.aborted || consulta !== consultaAmigosRef.current) return;
    setTotalAmigos(quantidade);
  } catch (erro) {
    if (signal?.aborted || consulta !== consultaAmigosRef.current) return;
    console.error("Erro ao contar amigos:", erro);

    setErroAmigos(
      erro.message || "Não foi possível contar os amigos."
    );

    // Mantém null para não mostrar zero incorretamente.
    if (!silencioso) setTotalAmigos(null);
    if (silencioso) throw erro;
  }
}

  useEffect(() => {
    if (!perfil?.users_id) return;
    const id = perfil.users_id;
    return iniciarSincronizacaoPerfil((signal) => buscarTotalAmigos(id, signal, true));
  }, [perfil?.users_id]);

  // =====================================================
  // BUSCAR PUBLICAÇÕES
  // =====================================================

  async function buscarTotalPosts(
    usuarioId,
    carregamentoId = carregamentoIdRef.current
  ) {
    try {
      setCarregandoPosts(true);
      setErroPosts("");

      // Pequena espera para não disputar imediatamente
      // com as consultas de perfil e amizade.
      await esperar(900);

      if (
        carregamentoId !== carregamentoIdRef.current
      ) {
        return;
      }

      const resultado = await consultarPublicacoes();

      if (
        carregamentoId !== carregamentoIdRef.current
      ) {
        return;
      }

      const postsTexto = resultado.posts;
      const postsImagens = resultado.imagens;
      const postsVideos = resultado.videos;

      const textosDoUsuario = postsTexto.filter(
        (post) =>
          Number(post._usuario_id) === Number(usuarioId)
      );

      const imagensDoUsuario = postsImagens.filter(
        (post) =>
          Number(post.usuario_id) === Number(usuarioId)
      );

      const videosDoUsuario = postsVideos.filter(
        (post) =>
          Number(post.usuario_id) === Number(usuarioId)
      );

      const publicacoesTexto = textosDoUsuario.map(
        (post) => ({
          tipo: "texto",
          id: post.id,
          texto: post.texto,
          data: post.id,
        })
      );

      const publicacoesImagem = imagensDoUsuario.map(
        (post) => ({
          tipo: "imagem",
          id: post.id,
          imagem: post.image_url,
          data: post.id,
        })
      );

      const publicacoesVideo = videosDoUsuario.map(
        (post) => ({
          tipo: "video",
          id: post.id,
          video: post.url_do_video,
          legenda: post.legenda || "",
          data: post.id,
        })
      );

      const todasPublicacoes = [
        ...publicacoesTexto,
        ...publicacoesImagem,
        ...publicacoesVideo,
      ].sort(
        (a, b) => Number(b.data) - Number(a.data)
      );

      setPostsPerfil(todasPublicacoes);
      setTotalPosts(todasPublicacoes.length);

      if (resultado.falhas.length > 0) {
        setErroPosts(
          "Algumas publicações não puderam ser carregadas. " +
            "A contagem exibida pode estar incompleta."
        );
      }

      if (resultado.falhas.length === 3) {
        setErroPosts(
          "Não foi possível carregar as publicações. " +
            "Tente novamente em alguns instantes."
        );
      }
    } catch (erro) {
      if (
        carregamentoId !== carregamentoIdRef.current
      ) {
        return;
      }

      console.error(
        "Erro ao buscar publicações:",
        erro
      );

      // Mantém os dados já exibidos numa falha.
      setErroPosts(
        erro.message ||
          "Não foi possível carregar as publicações."
      );
    } finally {
      if (
        carregamentoId === carregamentoIdRef.current
      ) {
        setCarregandoPosts(false);
      }
    }
  }

  useEffect(() => {
    buscarPerfil();

    return () => {
      carregamentoIdRef.current += 1;
    };
  }, []);

  // =====================================================
  // EDITAR PERFIL
  // =====================================================

  function abrirEdicaoPerfil() {
    if (
      !perfil ||
      visualizandoOutroPerfil ||
      operacaoEmAndamento
    ) {
      return;
    }

    setNomeEditado(perfil.nome || "");
    setUsernameEditado(perfil.username || "");
    setBioEditada(perfil.bio || "");
    setErroEdicao("");
    setEditandoPerfil(true);
  }

  async function atualizarPerfilXano(campos) {
    if (visualizandoOutroPerfil) {
      throw new Error(
        "Você não tem permissão para editar este perfil."
      );
    }

    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error(
        "Sua sessão expirou. Entre novamente."
      );
    }

    const resposta = await fetch(`${XANO_BASE}/meu_perfil`, {
      method: "PATCH",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(campos),
    });

    if (!resposta.ok) {
      const dadosErro = await resposta.json().catch(() => null);
      const mensagem = dadosErro?.message;
      if (typeof mensagem === "string" && (
        mensagem === "Este nome de usuário já está em uso." ||
        mensagem.startsWith("O nome de usuário deve conter de 3 a 30 caracteres")
      )) {
        throw new Error(mensagem);
      }
      throw new Error(obterMensagemHttp(resposta.status, "a atualização do perfil"));
    }

    const atualizado = await resposta.json();

    if (
      !atualizado ||
      Number(atualizado.users_id) !==
        Number(perfil.users_id)
    ) {
      throw new Error(
        "O Xano não confirmou a atualização do perfil."
      );
    }

    limparCacheMeuPerfil();

    return atualizado;
  }

  function montarDadosPerfil(alteracoes = {}) {
    // O PATCH aceita alterações parciais. Não reenvia dados antigos.
    return { ...alteracoes };
  }

  function aplicarPerfilAtualizado(atualizado) {
    setPerfil(atualizado);

    setFotoPerfil(
      obterUrlImagem(atualizado.foto_perfil)
    );

    setFotoCapa(
      obterUrlImagem(atualizado.foto_capa)
    );
  }

  async function salvarEdicaoPerfil(evento) {
    evento.preventDefault();

    if (!perfil || operacaoEmAndamento) return;

    const nome = nomeEditado.trim();
    const username = usernameEditado.trim().toLowerCase();
    const bio = bioEditada.trim();

    if (!nome) {
      setErroEdicao(
        "Informe um nome para o perfil."
      );
      return;
    }

    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      setErroEdicao("O nome de usuário deve conter de 3 a 30 caracteres, utilizando apenas letras, números e underline.");
      return;
    }

    try {
      setSalvandoPerfil(true);
      setErroEdicao("");

      const atualizado = await atualizarPerfilXano(
        montarDadosPerfil({
          nome,
          username,
          bio,
        })
      );

      aplicarPerfilAtualizado(atualizado);
      setEditandoPerfil(false);
    } catch (erro) {
      console.error(
        "Erro ao salvar perfil:",
        erro
      );

      setErroEdicao(
        erro.message ||
          "Não foi possível salvar as alterações."
      );
    } finally {
      setSalvandoPerfil(false);
    }
  }

  // =====================================================
  // UPLOAD DE IMAGENS
  // =====================================================

  async function enviarImagem(arquivo) {
    if (!arquivo.type.startsWith("image/")) {
      throw new Error(
        "Selecione um arquivo de imagem."
      );
    }

    const formData = new FormData();
    formData.append("file", arquivo);

   const token = localStorage.getItem("token");

if (!token) {
  throw new Error("Voce precisa estar conectado.");
}

const respostaUpload = await fetch(
  "/api/upload",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  }
);
    if (!respostaUpload.ok) {
      throw new Error(
        `Falha no envio da imagem. Código: ${respostaUpload.status}`
      );
    }

    const dadosUpload =
      await respostaUpload.json();

    const urlImagem = dadosUpload?.url;

    if (
      typeof urlImagem !== "string" ||
      !/^https?:\/\//i.test(urlImagem)
    ) {
      throw new Error(
        "O upload não retornou um endereço válido para a imagem."
      );
    }

    return urlImagem;
  }

  async function alterarFotoPerfil(evento) {
    const arquivo = evento.target.files?.[0];

    if (
      !arquivo ||
      !perfil ||
      operacaoEmAndamento
    ) {
      return;
    }

    try {
      setSalvandoFoto(true);

      const urlFoto = await enviarImagem(arquivo);

      const atualizado = await atualizarPerfilXano(
        montarDadosPerfil({
          foto_perfil: urlFoto,
        })
      );

      if (
        obterUrlImagem(atualizado.foto_perfil) !==
        urlFoto
      ) {
        throw new Error(
          "O Xano não confirmou o salvamento da fotografia."
        );
      }

      aplicarPerfilAtualizado(atualizado);

      alert(
        "Foto de perfil salva com sucesso!"
      );
    } catch (erro) {
      console.error(
        "Erro ao salvar foto de perfil:",
        erro
      );

      alert(
        erro.message ||
          "Não foi possível salvar a foto de perfil."
      );
    } finally {
      setSalvandoFoto(false);
      evento.target.value = "";
    }
  }

  async function alterarFotoCapa(evento) {
    const arquivo = evento.target.files?.[0];

    if (
      !arquivo ||
      !perfil ||
      operacaoEmAndamento
    ) {
      return;
    }

    try {
      setSalvandoCapa(true);

      const urlCapa = await enviarImagem(arquivo);

      const atualizado = await atualizarPerfilXano(
        montarDadosPerfil({
          foto_capa: urlCapa,
        })
      );

      if (
        obterUrlImagem(atualizado.foto_capa) !==
        urlCapa
      ) {
        throw new Error(
          "O Xano não confirmou o salvamento da foto de capa."
        );
      }

      aplicarPerfilAtualizado(atualizado);

      alert(
        "Foto de capa salva com sucesso!"
      );
    } catch (erro) {
      console.error(
        "Erro ao salvar foto de capa:",
        erro
      );

      alert(
        erro.message ||
          "Não foi possível salvar a foto de capa."
      );
    } finally {
      setSalvandoCapa(false);
      evento.target.value = "";
    }
  }

  // =====================================================
  // MENU LATERAL
  // =====================================================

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
    },
    {
      id: "explorar",
      texto: "📰 Feed",
      rota: "/imagens",
    },
    {
      id: "videos",
      texto: "🎬 Feed de vídeos",
      rota: "/feed-videos",
    },

{
  id: "mensagens",
  texto: "💬 Mensagens",
  rota: "/mensagens",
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

  function renderizarPublicacao(post) {
    return (
      <div
        key={`${post.tipo}-${post.id}`}
        className="cp-post" style={styles.postCard}
      >
        {post.tipo === "texto" && (
          <div className="cp-post-text" style={styles.postTexto}>
            {post.texto}
          </div>
        )}

        {post.tipo === "imagem" && (
          <img
            src={post.imagem}
            alt="Publicação"
            style={styles.postImagem}
          />
        )}

        {post.tipo === "video" && (
          <div>
            <video
              src={post.video}
              controls
              playsInline
              preload="metadata"
              style={styles.postVideo}
            />

            {post.legenda && (
              <p className="cp-post-text" style={styles.postTexto}>
                {post.legenda}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // =====================================================
  // INTERFACE DO PERFIL
  // =====================================================

  return (
    <div className="conrad-perfil" style={styles.page}>
      <style>{`
        .conrad-perfil .cp-header, .conrad-perfil .cp-backdrop { display: none; }
        @media (max-width: 767px) {
          .conrad-perfil { display: block !important; width: 100%; min-width: 0; }
          .conrad-perfil .cp-header { display: flex; position: fixed; inset: 0 0 auto; height: 60px; box-sizing: border-box; padding: 8px 12px; align-items: center; justify-content: space-between; gap: 8px; background: white; border-bottom: 1px solid #ddd; z-index: 1000; }
          .conrad-perfil .cp-brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: bold; white-space: nowrap; }
          .conrad-perfil .cp-brand img { width: 40px; height: 40px; object-fit: contain; flex-shrink: 0; }
          .conrad-perfil .cp-toggle { display: inline-flex; position: relative; align-items: center; justify-content: center; width: 44px; height: 44px; flex-shrink: 0; border: 1px solid #ddd; border-radius: 10px; background: white; color: #111; font-size: 24px; cursor: pointer; }
          .conrad-perfil .cp-badge { position: absolute; top: -5px; right: -4px; border-radius: 999px; background: #1877f2; color: white; font-size: 11px; min-width: 20px; padding: 2px 4px; }
          .conrad-perfil .cp-sidebar { display: none !important; position: fixed; top: 60px; bottom: 0; left: 0; width: min(300px, 86vw) !important; height: auto; padding: 12px !important; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain; z-index: 999; }
          .conrad-perfil .cp-sidebar.cp-open { display: block !important; }
          .conrad-perfil .cp-logo { display: none !important; }
          .conrad-perfil .cp-menu { gap: 8px !important; }
          .conrad-perfil .cp-menu a > div, .conrad-perfil .cp-menu > div { font-size: 16px !important; min-height: 44px; padding: 12px 14px !important; box-sizing: border-box; }
          .conrad-perfil .cp-logout { margin-top: 16px; font-size: 16px !important; }
          .conrad-perfil .cp-backdrop { display: block; position: fixed; inset: 60px 0 0; border: 0; background: rgba(0,0,0,.45); z-index: 998; }
          .conrad-perfil .cp-content { width: 100%; min-width: 0; padding: 72px 12px 24px !important; box-sizing: border-box; }
          .conrad-perfil .cp-navbar { padding: 0 !important; background: transparent !important; margin-bottom: 12px !important; }
          .conrad-perfil .cp-navbar > div { width: 100% !important; }
          .conrad-perfil .cp-navbar input { font-size: 16px !important; }
          .conrad-perfil .cp-card { border-radius: 16px !important; overflow-wrap: anywhere; }
          .conrad-perfil .cp-banner { height: 160px !important; }
          .conrad-perfil .cp-cover { right: 10px !important; bottom: 10px !important; font-size: 13px; padding: 10px !important; }
          .conrad-perfil .cp-avatar-area { margin-left: 14px !important; margin-top: -32px !important; }
          .conrad-perfil .cp-avatar { width: 100px !important; height: 100px !important; font-size: 42px !important; box-sizing: border-box; }
          .conrad-perfil .cp-info { padding: 14px 16px 0 !important; flex-direction: column; align-items: stretch !important; gap: 12px !important; }
          .conrad-perfil .cp-nome { font-size: 26px !important; }
          .conrad-perfil .cp-usuario { font-size: 16px !important; }
          .conrad-perfil .cp-info button { max-width: 100%; min-height: 44px; font-size: 16px !important; }
          .conrad-perfil .cp-info > button { width: 100%; }
          .conrad-perfil .cp-bio { font-size: 16px !important; padding: 16px !important; }
          .conrad-perfil .cp-stats { padding: 16px !important; gap: 12px; }
          .conrad-perfil .cp-stat { font-size: 26px !important; }
          .conrad-perfil .cp-stat-text { font-size: 16px !important; }
          .conrad-perfil .cp-card section, .conrad-perfil .cp-publicacoes { padding: 16px !important; }
          .conrad-perfil .cp-card section h2, .conrad-perfil .cp-titulo { font-size: 20px !important; }
          .conrad-perfil .cp-card section button { min-height: 44px; }
          .conrad-perfil .cp-post { padding: 12px !important; }
          .conrad-perfil .cp-post-text { font-size: 16px !important; overflow-wrap: anywhere; }
          .conrad-perfil .cp-post img, .conrad-perfil .cp-post video { max-width: 100%; height: auto; object-fit: contain !important; }
          .conrad-perfil .cp-modal-overlay { z-index: 2000 !important; padding: 12px !important; box-sizing: border-box; }
          .conrad-perfil .cp-modal { box-sizing: border-box; padding: 16px !important; max-height: 90vh; max-height: 90dvh; overflow-y: auto; }
          .conrad-perfil .cp-modal input, .conrad-perfil .cp-modal textarea { font-size: 16px !important; }
          .conrad-perfil .cp-modal button { font-size: 16px !important; padding: 12px !important; min-height: 44px; }
          .conrad-perfil .cp-estado { padding: 20px 14px !important; overflow-wrap: anywhere; }
        }
      `}</style>
      <header className="cp-header">
        <div className="cp-brand">
          <img src="/logo/logo-simbolo.png" alt="Logo do Conrad IA" />
          <span>Conrad IA</span>
        </div>
        <button type="button" className="cp-toggle" aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"} aria-expanded={menuMobileAberto} aria-controls="conrad-perfil-menu" onClick={() => setMenuMobileAberto((aberto) => !aberto)}>
          <span aria-hidden="true">{menuMobileAberto ? "✕" : "☰"}</span>
          {mensagensNaoLidas > 0 && <span className="cp-badge" aria-label={`${mensagensNaoLidas} mensagens não lidas`}>{mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}</span>}
          {solicitacoesPendentes > 0 && (
            <span className="cp-badge" style={mensagensNaoLidas > 0 ? { right: "auto", left: -4 } : undefined} aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </button>
      </header>
      {menuMobileAberto && <button type="button" className="cp-backdrop" aria-label="Fechar menu" onClick={() => setMenuMobileAberto(false)} />}
      <aside id="conrad-perfil-menu" className={`cp-sidebar ${menuMobileAberto ? "cp-open" : ""}`} style={styles.sidebar}>
        <div>
         <div className="cp-logo" style={styles.logo}>
  Conrad IA
</div>

          <nav className="cp-menu" style={styles.menu}>
            {itensMenu.slice(0, 3).map((item) => (
              <Link
                key={item.id}
                href={item.rota}
                onClick={() => setMenuMobileAberto(false)}
                style={{ textDecoration: "none" }}
              >
                <div
                  style={{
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
                      alt=""
                      style={styles.logoIA}
                    />
                  )}
                  {item.texto}
                </div>
              </Link>
            ))}

            <div style={{ ...styles.menuAtivo, display: "flex", alignItems: "center", gap: 8 }} onClick={() => setMenuMobileAberto(false)}>
              👤 Perfil
              {solicitacoesPendentes > 0 && (
                <span style={contadorMensagens} aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
                  {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
                </span>
              )}
            </div>

            {itensMenu.slice(3).map((item) => (
              <Link
                key={item.id}
                href={item.rota}
                onClick={() => setMenuMobileAberto(false)}
                style={{ textDecoration: "none" }}
              >
                <div
                  style={{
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
                  {item.texto}
                  {item.id === "mensagens" && mensagensNaoLidas > 0 && (
                    <span style={contadorMensagens} aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
                      {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </nav>
        </div>

        <button
          type="button"
          className="cp-logout" style={styles.logout}
          onClick={logout}
        >
          Sair
        </button>
      </aside>

      <main className="cp-content" style={styles.content}>
        <div className="cp-navbar" style={styles.navbar}>
          <PesquisaUsuariosPerfil />
        </div>

        {carregandoPerfil ? (
          <div className="cp-estado" style={styles.estadoPerfil}>
            Carregando perfil...
          </div>
        ) : erroPerfil ? (
          <div className="cp-estado" style={styles.estadoPerfil}>
            <p>{erroPerfil}</p>

            <button
              type="button"
              style={styles.botao}
              onClick={buscarPerfil}
            >
              Tentar novamente
            </button>
          </div>
        ) : perfil ? (
          <div className="cp-card" style={styles.card}>
            {/* FOTO DE CAPA */}
            <div style={styles.bannerContainer}>
              {fotoCapa ? (
                <img
                  src={fotoCapa}
                  alt="Capa do perfil"
                  className="cp-banner" style={styles.banner}
                />
              ) : (
                <div className="cp-banner" style={styles.bannerVazio}>
                  <span style={styles.iconeCapa}>
                    🖼️
                  </span>
                  <span>
                    Adicione uma foto de capa
                  </span>
                </div>
              )}

              {!visualizandoOutroPerfil && (
                <label
                  className="cp-cover"
                  style={{
                    ...styles.changeCoverButton,
                    opacity: operacaoEmAndamento
                      ? 0.65
                      : 1,
                    cursor: operacaoEmAndamento
                      ? "wait"
                      : "pointer",
                  }}
                >
                  {salvandoCapa
                    ? "Salvando capa..."
                    : "Alterar capa"}

                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={operacaoEmAndamento}
                    onChange={alterarFotoCapa}
                  />
                </label>
              )}
            </div>

            {/* FOTO DO PERFIL */}
            <div className="cp-avatar-area" style={styles.avatarArea}>
              {visualizandoOutroPerfil ? (
                <div>
                  {fotoPerfil ? (
                    <img
                      src={fotoPerfil}
                      alt="Foto de perfil"
                      className="cp-avatar" style={styles.avatar}
                    />
                  ) : (
                    <div className="cp-avatar" style={styles.avatarVazio}>
                      👤
                    </div>
                  )}
                </div>
              ) : (
                <label
                  style={{
                    ...styles.avatarLabel,
                    opacity: operacaoEmAndamento
                      ? 0.65
                      : 1,
                    cursor: operacaoEmAndamento
                      ? "wait"
                      : "pointer",
                  }}
                  title="Alterar foto de perfil"
                >
                  {fotoPerfil ? (
                    <img
                      src={fotoPerfil}
                      alt="Foto de perfil"
                      className="cp-avatar" style={styles.avatar}
                    />
                  ) : (
                    <div className="cp-avatar" style={styles.avatarVazio}>
                      👤
                    </div>
                  )}

                  <span style={styles.avatarHint}>
                    {salvandoFoto
                      ? "Salvando foto..."
                      : "Alterar foto"}
                  </span>

                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={operacaoEmAndamento}
                    onChange={alterarFotoPerfil}
                  />
                </label>
              )}
            </div>

            {/* INFORMAÇÕES */}
            <div className="cp-info" style={styles.info}>
              <div>
                <div className="cp-nome" style={styles.nome}>
                  {perfil.nome?.trim() ||
                    "Novo usuário"}
                </div>

                <div className="cp-usuario" style={styles.usuario}>
                  {perfil.username?.trim()
                    ? `@${perfil.username.trim()}`
                    : "@usuario"}
                </div>
              </div>

              {!visualizandoOutroPerfil ? (
                <button
                  type="button"
                  style={styles.botao}
                  onClick={abrirEdicaoPerfil}
                  disabled={operacaoEmAndamento}
                >
                  Editar perfil
                </button>
              ) : (
                <BotaoAmizadePerfil
                  usuarioVisitadoId={perfil.users_id}
                  aoDesfazerAmizade={(usuarioId) => {
                    buscarTotalAmigos(usuarioId);
                    setVersaoListaAmigos((atual) => atual + 1);
                  }}
                />
              )}
            </div>

            <div className="cp-bio" style={styles.bio}>
              {perfil.bio?.trim() ||
                "Nenhuma biografia adicionada."}
            </div>
            {/* SOLICITAÇÕES DE AMIZADE RECEBIDAS */}
{!visualizandoOutroPerfil && (
  <SolicitacoesRecebidasPerfil aoAtualizarTotal={setSolicitacoesPendentes} aoAceitar={() => {
    buscarTotalAmigos(perfil.users_id);
    setVersaoListaAmigos((atual) => atual + 1);
  }} />
)}
      
{/* ESTATÍSTICAS */}
<div className="cp-stats" style={styles.stats}>
  <div style={styles.statBox}>
    <div className="cp-stat" style={styles.statNumero}>
      {totalPosts}
    </div>

    <div className="cp-stat-text" style={styles.statTexto}>
      Posts
    </div>
  </div>

  <div style={styles.statBox}>
    <button
      type="button"
      onClick={() =>
        setMostrarListaAmigos((atual) => !atual)
      }
      aria-expanded={mostrarListaAmigos}
      disabled={totalAmigos === null}
      style={{
        background: "transparent",
        border: "none",
        cursor:
          totalAmigos === null ? "default" : "pointer",
        font: "inherit",
        padding: 0,
        color: "inherit",
      }}
    >
      <div className="cp-stat" style={styles.statNumero}>
        {totalAmigos === null ? "—" : totalAmigos}
      </div>

      <div className="cp-stat-text" style={styles.statTexto}>
        Amigos
      </div>
    </button>

    {erroAmigos && (
      <div
        style={{
          color: "#b42318",
          fontSize: 12,
          marginTop: 6,
          maxWidth: 180,
        }}
      >
        {erroAmigos}
      </div>
    )}
  </div>
</div>

{/* LISTA DE AMIGOS */}
{mostrarListaAmigos && perfil && (
  <section
    style={{
      padding: "20px 30px",
      borderTop: "1px solid #eee",
    }}
  >
    <h2 style={{ fontSize: 24, marginBottom: 12 }}>
      🤝 Amigos
    </h2>

    <ListaAmigosPerfil key={versaoListaAmigos} usuarioId={perfil.users_id} />
  </section>
)}

{/* PUBLICAÇÕES */}


            {/* PUBLICAÇÕES */}
            <div className="cp-publicacoes" style={styles.publicacoes}>
              <div className="cp-titulo" style={styles.tituloPublicacoes}>
                Publicações
              </div>

              {erroPosts && (
                <div style={styles.avisoPosts}>
                  {erroPosts}

                  <button
                    type="button"
                    style={styles.botaoTentarNovamente}
                    onClick={() => {
                      cachePublicacoes = null;
                      buscarTotalPosts(perfil.users_id);
                    }}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              {carregandoPosts ? (
                <div style={styles.mensagemPosts}>
                  Carregando publicações...
                </div>
              ) : postsPerfil.length === 0 ? (
                <div style={styles.mensagemPosts}>
                  {erroPosts
                    ? "Publicações temporariamente indisponíveis."
                    : "Nenhuma publicação ainda."}
                </div>
              ) : (
                postsPerfil.map(renderizarPublicacao)
              )}
            </div>
          </div>
        ) : null}

        {/* JANELA DE EDIÇÃO */}
        {editandoPerfil && (
          <div
            className="cp-modal-overlay" style={styles.modalOverlay}
            onClick={() => {
              if (!salvandoPerfil) {
                setEditandoPerfil(false);
              }
            }}
          >
            <form
              className="cp-modal" style={styles.modal}
              onClick={(evento) =>
                evento.stopPropagation()
              }
              onSubmit={salvarEdicaoPerfil}
            >
              <h2 style={styles.modalTitulo}>
                Editar perfil
              </h2>

              <label
                htmlFor="nome-perfil"
                style={styles.campoLabel}
              >
                Nome
              </label>

              <input
                id="nome-perfil"
                type="text"
                maxLength={100}
                value={nomeEditado}
                onChange={(evento) =>
                  setNomeEditado(evento.target.value)
                }
                style={styles.campoInput}
                disabled={salvandoPerfil}
                required
              />

              <label
                htmlFor="username-perfil"
                style={styles.campoLabel}
              >
                Nome de usuário (@)
              </label>

              <input
                id="username-perfil"
                type="text"
                maxLength={30}
                value={usernameEditado}
                onChange={(evento) => setUsernameEditado(evento.target.value)}
                placeholder="lucas_teste"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby="username-ajuda"
                style={styles.campoInput}
                disabled={salvandoPerfil}
                required
              />
              <small id="username-ajuda" style={{ color: "#666", fontSize: 13, lineHeight: 1.4 }}>
                De 3 a 30 caracteres: letras, números e underline (_), sem espaços ou @.
              </small>

              <label
                htmlFor="bio-perfil"
                style={styles.campoLabel}
              >
                Biografia
              </label>

              <textarea
                id="bio-perfil"
                maxLength={500}
                rows={5}
                value={bioEditada}
                onChange={(evento) =>
                  setBioEditada(evento.target.value)
                }
                style={styles.campoInput}
                disabled={salvandoPerfil}
              />

              {erroEdicao && (
                <p
                  style={styles.erroEdicao}
                  role="alert"
                >
                  {erroEdicao}
                </p>
              )}

              <div style={styles.modalBotoes}>
                <button
                  type="button"
                  style={styles.botaoCancelar}
                  disabled={salvandoPerfil}
                  onClick={() =>
                    setEditandoPerfil(false)
                  }
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  style={styles.botao}
                  disabled={salvandoPerfil}
                >
                  {salvandoPerfil
                    ? "Salvando..."
                    : "Salvar alterações"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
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
    justifyContent: "space-between",
    borderRight: "1px solid #ddd",
  },

  logo: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 40,
  },

  logoIA: {
    width: 32,
    height: 32,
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
    display: "flex",
    alignItems: "center",
    gap: 12,
  },

  menuHover: {
    backgroundColor: "#edf3ff",
    color: "#1877f2",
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
    color: "#fff",
    border: "none",
    padding: "14px 18px",
    borderRadius: 12,
    fontSize: 18,
    cursor: "pointer",
    textAlign: "center",
  },

  content: {
    flex: 1,
    padding: 10,
    minWidth: 0,
  },

  navbar: {
    backgroundColor: "white",
    padding: 10,
    borderRadius: 16,
    marginBottom: 10,
  },

  pesquisaArea: {
    position: "relative",
    width: 350,
    maxWidth: "100%",
    zIndex: 100,
  },

  search: {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    borderRadius: 30,
    border: "1px solid #ddd",
    outline: "none",
    fontSize: 15,
    backgroundColor: "white",
  },

  resultadosPesquisa: {
    position: "absolute",
    top: "calc(100% + 8px)",
    left: 0,
    width: "min(350px, 90vw)",
    maxHeight: 350,
    overflowY: "auto",
    borderRadius: 14,
    border: "1px solid #e5e7eb",
    backgroundColor: "white",
    boxShadow: "0 8px 25px rgba(0,0,0,0.12)",
    zIndex: 101,
  },

  usuarioPesquisa: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderBottom: "1px solid #f0f0f0",
    color: "#222",
    textDecoration: "none",
    cursor: "pointer",
  },

  fotoPesquisa: {
    width: 44,
    height: 44,
    borderRadius: "50%",
    objectFit: "cover",
    flexShrink: 0,
  },

  semFotoPesquisa: {
    width: 44,
    height: 44,
    borderRadius: "50%",
    backgroundColor: "#f0f2f5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  nomePesquisa: {
    fontSize: 14,
    fontWeight: "bold",
    overflowWrap: "anywhere",
  },

  usernamePesquisa: {
    fontSize: 13,
    color: "#777",
    overflowWrap: "anywhere",
  },

  mensagemPesquisa: {
    padding: 15,
    fontSize: 14,
    color: "#666",
  },

  estadoPerfil: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 40,
    textAlign: "center",
    color: "#444",
    maxWidth: 900,
    margin: "0 auto",
  },

  card: {
    backgroundColor: "white",
    borderRadius: 24,
    overflow: "hidden",
    boxShadow: "0 4px 15px rgba(0,0,0,0.08)",
    maxWidth: 900,
    margin: "0 auto",
  },

  bannerContainer: {
    position: "relative",
  },

  banner: {
    width: "100%",
    height: 260,
    objectFit: "cover",
    display: "block",
  },

  bannerVazio: {
    width: "100%",
    height: 260,
    backgroundColor: "#e5e7eb",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    color: "#6b7280",
    fontSize: 18,
    textAlign: "center",
  },

  iconeCapa: {
    fontSize: 42,
  },

  changeCoverButton: {
    position: "absolute",
    right: 20,
    bottom: 20,
    backgroundColor: "#000",
    color: "white",
    padding: "10px 14px",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: "bold",
  },

  avatarArea: {
    marginTop: -40,
    marginLeft: 30,
    position: "relative",
    zIndex: 10,
  },

  avatarLabel: {
    display: "inline-block",
    position: "relative",
    cursor: "pointer",
  },

  avatar: {
    width: 140,
    height: 140,
    borderRadius: "50%",
    backgroundColor: "white",
    padding: 6,
    objectFit: "cover",
    boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
  },

  avatarVazio: {
    width: 140,
    height: 140,
    borderRadius: "50%",
    backgroundColor: "#e5e7eb",
    padding: 6,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 65,
    color: "#6b7280",
    boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
  },

  avatarHint: {
    display: "block",
    textAlign: "center",
    color: "#555",
    fontSize: 13,
  },

  info: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "20px 30px 0px 30px",
    gap: 16,
    flexWrap: "wrap",
  },

  nome: {
    fontSize: 42,
    fontWeight: "bold",
    color: "#222",
    overflowWrap: "anywhere",
  },

  usuario: {
    fontSize: 22,
    color: "#666",
    marginTop: 5,
  },

  botao: {
    backgroundColor: "#000",
    color: "#fff",
    border: "none",
    padding: "14px 24px",
    borderRadius: 14,
    fontSize: 18,
    fontWeight: "bold",
    cursor: "pointer",
  },

  botaoCinza: {
    backgroundColor: "#e5e7eb",
    color: "#374151",
    fontSize: 16,
  },

  areaAmizade: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    alignItems: "flex-start",
  },

  botoesAmizade: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  erroAmizade: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    color: "#b42318",
    fontSize: 13,
    maxWidth: 280,
  },

  botaoTentarNovamente: {
    backgroundColor: "transparent",
    border: "1px solid #bbb",
    borderRadius: 8,
    padding: "8px 12px",
    color: "#333",
    cursor: "pointer",
    alignSelf: "flex-start",
    fontSize: 13,
  },

  bio: {
    fontSize: 24,
    color: "#333",
    padding: "20px 30px",
    overflowWrap: "anywhere",
  },

  stats: {
    display: "flex",
    justifyContent: "space-around",
    borderTop: "1px solid #eee",
    marginTop: 10,
    padding: 30,
  },

  statBox: {
    textAlign: "center",
  },

  statNumero: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#222",
  },

  statTexto: {
    marginTop: 5,
    color: "#666",
    fontSize: 18,
  },

  publicacoes: {
    borderTop: "1px solid #eee",
    padding: 30,
  },

  tituloPublicacoes: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 20,
  },

  avisoPosts: {
    color: "#92400e",
    fontSize: 14,
    marginBottom: 18,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
  },

  mensagemPosts: {
    textAlign: "center",
    color: "#666",
    fontSize: 18,
    padding: 30,
  },

  postCard: {
    backgroundColor: "#f8f9fa",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    border: "1px solid #eee",
  },

  postTexto: {
    fontSize: 20,
    color: "#222",
    lineHeight: 1.5,
    whiteSpace: "pre-wrap",
  },

  postImagem: {
    width: "100%",
    maxHeight: 600,
    objectFit: "cover",
    borderRadius: 12,
    display: "block",
  },

  postVideo: {
    width: "100%",
    maxHeight: 600,
    objectFit: "contain",
    borderRadius: 12,
    display: "block",
    backgroundColor: "#000",
  },

  modalOverlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
    padding: 16,
  },

  modal: {
    width: "100%",
    maxWidth: 480,
    boxSizing: "border-box",
    maxHeight: "90vh",
    overflowY: "auto",
    backgroundColor: "white",
    borderRadius: 18,
    padding: 28,
    display: "flex",
    flexDirection: "column",
    gap: 12,
    boxShadow: "0 10px 35px rgba(0,0,0,0.2)",
  },

  modalTitulo: {
    margin: "0 0 10px",
    fontSize: 26,
  },

  campoLabel: {
    fontWeight: "bold",
    fontSize: 16,
  },

  campoInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    border: "1px solid #ccc",
    borderRadius: 10,
    font: "inherit",
  },

  erroEdicao: {
    color: "#b42318",
    margin: 0,
  },

  modalBotoes: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    flexWrap: "wrap",
    marginTop: 12,
  },

  botaoCancelar: {
    backgroundColor: "#eee",
    color: "#222",
    border: "none",
    padding: "14px 24px",
    borderRadius: 14,
    fontSize: 18,
    cursor: "pointer",
  },
};

const contadorMensagens = { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 24, height: 24, padding: "0 5px", boxSizing: "border-box", borderRadius: 999, backgroundColor: "#1877f2", color: "#fff", fontSize: 12, fontWeight: 700, marginLeft: "auto", flexShrink: 0 };