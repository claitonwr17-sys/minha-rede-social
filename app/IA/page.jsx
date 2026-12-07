"use client";

import "@fontsource/inter";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const XANO_CONTAR_MENSAGENS_URL =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/contar_mensagens_nao_lidas";

const XANO_SOLICITACOES_RECEBIDAS_URL =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/listar_solicitacoes_recebidas";

export default function IA() {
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

  return (
    <div className="conrad-ia" style={{ display: "flex", backgroundColor: "#f5f5f7", minHeight: "100vh", fontFamily: "Inter, sans-serif", color: "#111" }}>
      <style>{`
        .conrad-ia .ci-header, .conrad-ia .ci-backdrop { display: none; }
        @media (max-width: 767px) {
          .conrad-ia { display: block !important; width: 100%; min-width: 0; }
          .conrad-ia .ci-header { display: flex; position: fixed; inset: 0 0 auto; height: 60px; box-sizing: border-box; padding: 8px 12px; align-items: center; justify-content: space-between; gap: 8px; background: white; border-bottom: 1px solid #ddd; z-index: 1000; }
          .conrad-ia .ci-brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: bold; white-space: nowrap; min-width: 0; }
          .conrad-ia .ci-brand img { width: 40px; height: 40px; object-fit: contain; flex-shrink: 0; }
          .conrad-ia .ci-toggle { display: inline-flex; position: relative; align-items: center; justify-content: center; width: 44px; height: 44px; flex-shrink: 0; border: 1px solid #ddd; border-radius: 10px; background: white; color: #111; font-size: 24px; cursor: pointer; }
          .conrad-ia .ci-badge { position: absolute; top: -5px; right: -4px; border-radius: 999px; background: #1877f2; color: white; font-size: 11px; min-width: 20px; padding: 2px 4px; }
          .conrad-ia .ci-sidebar { display: none; top: 60px; bottom: 0; left: 0; width: min(300px, 86vw) !important; height: auto !important; padding: 12px !important; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain; z-index: 999; }
          .conrad-ia .ci-sidebar.ci-open { display: block; }
          .conrad-ia .ci-sidebar-logo { display: none !important; }
          .conrad-ia .ci-menu { gap: 8px !important; }
          .conrad-ia .ci-menu > div { min-height: 44px; box-sizing: border-box; font-size: 16px !important; overflow-wrap: anywhere; }
          .conrad-ia .ci-backdrop { display: block; position: fixed; inset: 60px 0 0; border: 0; background: rgba(0,0,0,.45); z-index: 998; }
          .conrad-ia .ci-content { margin: 0 !important; padding: 72px 12px 24px !important; width: 100% !important; min-width: 0; box-sizing: border-box; }
          .conrad-ia .ci-cards { gap: 14px !important; min-width: 0; max-width: 650px !important; }
          .conrad-ia .ci-card { padding: 16px !important; min-width: 0; overflow-wrap: anywhere; box-sizing: border-box; }
          .conrad-ia .ci-hero { gap: 12px !important; align-items: flex-start !important; }
          .conrad-ia .ci-hero img { width: 44px !important; height: 44px !important; flex-shrink: 0; }
          .conrad-ia .ci-hero h1 { font-size: 24px !important; line-height: 1.25; min-width: 0; }
          .conrad-ia .ci-card h3 { font-size: 20px !important; }
          .conrad-ia .ci-card p, .conrad-ia .ci-card ul { font-size: 16px !important; }
        }
      `}</style>
      <header className="ci-header">
        <div className="ci-brand">
          <img src="/logo/logo-simbolo.png" alt="Logo do Conrad IA" />
          <span>Conrad IA</span>
        </div>
        <button type="button" className="ci-toggle" aria-label={menuMobileAberto ? "Fechar menu" : "Abrir menu"} aria-expanded={menuMobileAberto} aria-controls="conrad-ia-menu" onClick={() => setMenuMobileAberto((aberto) => !aberto)}>
          <span aria-hidden="true">{menuMobileAberto ? "✕" : "☰"}</span>
          {mensagensNaoLidas > 0 && <span className="ci-badge" aria-label={`${mensagensNaoLidas} mensagens não lidas`}>{mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}</span>}
          {solicitacoesPendentes > 0 && (
            <span className="ci-badge" style={mensagensNaoLidas > 0 ? { right: "auto", left: -4 } : undefined}
              aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
              {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
            </span>
          )}
        </button>
      </header>
      {menuMobileAberto && <button type="button" className="ci-backdrop" aria-label="Fechar menu" onClick={() => setMenuMobileAberto(false)} />}
      {/* SIDEBAR */}
      <div id="conrad-ia-menu" className={`ci-sidebar ${menuMobileAberto ? "ci-open" : ""}`} style={{ width: 260, backgroundColor: "white", borderRight: "1px solid #e5e5e5", padding: 30, position: "fixed", height: "100vh" }}>
        {/* LOGO */}
        <div className="ci-sidebar-logo" style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 50 }}>
          <img src="/logo/logo-simbolo.png" alt="Conrad IA" style={{ width: 34, height: 34, objectFit: "contain" }} />
          <h2 style={{ margin: 0, fontSize: 22 }}>Conrad IA</h2>
        </div>
        {/* MENU */}
        <div className="ci-menu" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={menuItem} onClick={() => router.push("/feed")}>🏠 Home</div>
          <div style={menuItem} onClick={() => setMenuMobileAberto(false)}>
            <img src="/logo/logo-simbolo.png" alt="IA" style={{ width: 24, height: 24, objectFit: "contain" }} />
            <span>IA</span>
          </div>
          <div style={menuItem} onClick={() => router.push("/imagens")}>📰 Feed</div>
          <div style={menuItem} onClick={() => router.push("/perfil")}>
            <span>👤 Perfil</span>
            {solicitacoesPendentes > 0 && (
              <span style={contadorMensagens} aria-label={`${solicitacoesPendentes} solicitações de amizade pendentes`}>
                {solicitacoesPendentes > 99 ? "99+" : solicitacoesPendentes}
              </span>
            )}
          </div>
          {/* MENSAGENS PRIVADAS */}
          <div style={menuItem} onClick={() => router.push("/mensagens")} role="link" tabIndex={0}
            onKeyDown={(evento) => {
              if (evento.key === "Enter" || evento.key === " ") {
                evento.preventDefault();
                router.push("/mensagens");
              }
            }}>
            <span>💬 Mensagens</span>
            {mensagensNaoLidas > 0 && (
              <span style={contadorMensagens} aria-label={`${mensagensNaoLidas} mensagens não lidas`}>
                {mensagensNaoLidas > 99 ? "99+" : mensagensNaoLidas}
              </span>
            )}
          </div>
          <div style={menuItem} onClick={() => router.push("/feed-videos")}>Feed de vídeos</div>
          <div style={menuItem} onClick={() => router.push("/politica-de-privacidade")}>🔒 Política de Privacidade</div>
          <div style={menuItem} onClick={() => router.push("/termos-de-uso")}>📜 Termos de Uso</div>
          {/* BOTÃO SAIR */}
          <button type="button" onClick={() => { localStorage.removeItem("token"); setSolicitacoesPendentes(0); router.push("/"); }}
            style={{ backgroundColor: "#000", color: "#fff", border: "none", padding: "12px 16px", borderRadius: 10, cursor: "pointer", fontSize: 16, fontWeight: "bold", alignSelf: "flex-start", marginTop: 2 }}>
            Sair
          </button>
        </div>
      </div>
      {/* CONTEÚDO */}
      <div className="ci-content" style={{ marginLeft: 260, width: "100%", padding: 40, display: "flex", justifyContent: "center" }}>
        <div className="ci-cards" style={{ width: "100%", maxWidth: 1200, display: "flex", flexDirection: "column", gap: 24 }}>
          {/* HERO */}
          <div className="ci-card" style={card}>
            <div className="ci-hero" style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 20 }}>
              <img src="/logo/logo-simbolo.png" alt="Conrad IA" style={{ width: 50, height: 50, objectFit: "contain" }} />
              <h1 style={{ fontSize: 32, margin: 0, color: "#111" }}>Conrad IA – Sua Consciência Digital</h1>
            </div>
            <p style={text}>Conrad IA é uma rede social de inteligência artificial que ajuda você a pensar antes de postar.</p>
            <p style={text}>Ele analisa o sentimento do texto e gera uma resposta humanizada.</p>
            <p style={text}>Com Google Cloud e Gemini AI, funciona como uma consciência digital.</p>
          </div>
          {/* POR QUE USAR */}
          <div className="ci-card" style={card}>
            <h3 style={title}>🌍 Por que usar o Conrad IA</h3>
            <ul style={list}>
              <li>Um simples post pode gerar grandes impactos</li>
              <li>Como suas palavras soam para outras pessoas</li>
              <li>Qual emoção seu texto transmite</li>
              <li>Se vale a pena publicar</li>
            </ul>
          </div>
          {/* COMO FUNCIONA */}
          <div className="ci-card" style={card}>
            <h3 style={title}>⚙️ Como funciona</h3>
            <ul style={list}>
              <li>Você digita sua postagem</li>
              <li>IA analisa com Google Cloud + Gemini</li>
              <li>Você recebe uma resposta emocional</li>
              <li>Mais consciência, menos arrependimento</li>
            </ul>
          </div>
          {/* BENEFÍCIOS */}
          <div className="ci-card" style={card}>
            <h3 style={title}>🌟 Benefícios</h3>
            <ul style={list}>
              <li>Evita posts impulsivos</li>
              <li>Aumenta consciência emocional</li>
              <li>Melhora sua comunicação</li>
              <li>Ajuda a entender o impacto das palavras</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

const card = { backgroundColor: "white", padding: 25, borderRadius: 20, border: "1px solid #e5e5e5", boxShadow: "0 2px 10px rgba(0,0,0,0.03)" };
const title = { fontSize: 26, fontWeight: "bold", marginBottom: 16, color: "#111" };
const text = { fontSize: 18, color: "#444", lineHeight: 1.6 };
const list = { fontSize: 18, color: "#444", lineHeight: 1.8, paddingLeft: 22 };
const menuItem = { display: "flex", alignItems: "center", gap: 10, fontSize: 18, padding: "10px 14px", borderRadius: 12, cursor: "pointer" };
const contadorMensagens = { display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 24, height: 24, padding: "0 5px", boxSizing: "border-box", borderRadius: 999, backgroundColor: "#1877f2", color: "#fff", fontSize: 12, fontWeight: 700, marginLeft: "auto", flexShrink: 0 };