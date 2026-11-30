"use client";

import "@fontsource/inter";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const XANO_CONTAR_MENSAGENS_URL =
  "https://x8ki-letl-twmt.n7.xano.io/api:Pg6r9BN3/contar_mensagens_nao_lidas";

export default function IA() {
  const router = useRouter();

  const [mensagensNaoLidas, setMensagensNaoLidas] = useState(0);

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

  return (
    <div style={{ display: "flex", backgroundColor: "#f5f5f7", minHeight: "100vh", fontFamily: "Inter, sans-serif", color: "#111" }}>
      {/* SIDEBAR */}
      <div style={{ width: 260, backgroundColor: "white", borderRight: "1px solid #e5e5e5", padding: 30, position: "fixed", height: "100vh" }}>
        {/* LOGO */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 50 }}>
          <img src="/logo/logo-simbolo.png" alt="Conrad IA"style={{ width: 34, height: 34, objectFit: "contain" }} />
          <h2 style={{ margin: 0, fontSize: 22 }}>Conrad IA</h2>
        </div>
        {/* MENU */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={menuItem} onClick={() => router.push("/feed")}>🏠 Home</div>
          <div style={menuItem}>
            <img src="/logo/logo-simbolo.png" alt="IA" style={{ width: 24, height: 24, objectFit: "contain" }} />
            <span>IA</span>
          </div>
          <div style={menuItem} onClick={() => router.push("/imagens")}>📰 Feed</div>
          <div style={menuItem} onClick={() => router.push("/perfil")}>👤 Perfil</div>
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
          <button type="button" onClick={() => { localStorage.removeItem("token"); router.push("/"); }}
            style={{ backgroundColor: "#000", color: "#fff", border: "none", padding: "12px 16px", borderRadius: 10, cursor: "pointer", fontSize: 16, fontWeight: "bold", alignSelf: "flex-start", marginTop: 2 }}>
            Sair
          </button>
        </div>
      </div>
      {/* CONTEÚDO */}
      <div style={{ marginLeft: 260, width: "100%", padding: 40, display: "flex", justifyContent: "center" }}>
        <div style={{ width: "100%", maxWidth: 1200, display: "flex", flexDirection: "column", gap: 24 }}>
          {/* HERO */}
          <div style={card}>
            <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 20 }}>
              <img src="/logo/logo-simbolo.png" alt="Conrad IA"style={{ width: 50, height: 50, objectFit: "contain" }} />
             <h1 style={{ fontSize: 32, margin: 0, color: "#111" }}>Conrad IA – Sua Consciência Digital</h1>
            </div>
            <p style={text}>Conrad IA é uma rede social de inteligência artificial que ajuda você a pensar antes de postar.</p>
            <p style={text}>Ele analisa o sentimento do texto e gera uma resposta humanizada.</p>
            <p style={text}>Com Google Cloud e Gemini AI, funciona como uma consciência digital.</p>
          </div>
          {/* POR QUE USAR */}
          <div style={card}>
            <h3 style={title}>🌍 Por que usar o Conrad IA</h3>
            <ul style={list}>
              <li>Um simples post pode gerar grandes impactos</li>
              <li>Como suas palavras soam para outras pessoas</li>
              <li>Qual emoção seu texto transmite</li>
              <li>Se vale a pena publicar</li>
            </ul>
          </div>
          {/* COMO FUNCIONA */}
          <div style={card}>
            <h3 style={title}>⚙️ Como funciona</h3>
            <ul style={list}>
              <li>Você digita sua postagem</li>
              <li>IA analisa com Google Cloud + Gemini</li>
              <li>Você recebe uma resposta emocional</li>
              <li>Mais consciência, menos arrependimento</li>
            </ul>
          </div>
          {/* BENEFÍCIOS */}
          <div style={card}>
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
