
"use client";

import "@fontsource/inter";
import { useRouter } from "next/navigation";

export default function IA() {
  const router = useRouter();

  return (
    <div
      style={{
        display: "flex",
        backgroundColor: "#f5f5f7",
        minHeight: "100vh",
        fontFamily: "Inter, sans-serif",
        color: "#111",
      }}
    >
      {/* SIDEBAR */}
      <div
        style={{
          width: 260,
          backgroundColor: "white",
          borderRight: "1px solid #e5e5e5",
          padding: 30,
          position: "fixed",
          height: "100vh",
        }}
      >
        {/* LOGO */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 50,
          }}
        >
          <img
            src="/logo/logo-simbolo.png"
            alt="Conrad"
            style={{
              width: 34,
              height: 34,
              objectFit: "contain",
            }}
          />

          <h2
            style={{
              margin: 0,
              fontSize: 22,
            }}
          >
            Conrad IA
          </h2>
        </div>

        {/* MENU */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          <div
            style={menuItem}
            onClick={() => router.push("/feed")}
          >
            🏠 Home
          </div>

          <div style={menuItem}>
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

          <div
            style={menuItem}
            onClick={() => router.push("/imagens")}
          >
            📰 Feed
          </div>

          <div
            style={menuItem}
            onClick={() => router.push("/perfil")}
          >
            👤 Perfil
          </div>
          
{/* MENSAGENS PRIVADAS */}
<div
  style={menuItem}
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
  💬 Mensagens
</div>

          <div
            style={menuItem}
            onClick={() => router.push("/feed-videos")}
          >
            Feed de vídeos
          </div>

{/* POLÍTICA DE PRIVACIDADE */}
<div
  style={menuItem}
  onClick={() =>
    router.push("/politica-de-privacidade")
  }
>
  🔒 Política de Privacidade
</div>

{/* TERMOS DE USO */}
<div
  style={menuItem}
  onClick={() =>
    router.push("/termos-de-uso")
  }
>
  📜 Termos de Uso
</div>

{/* BOTÃO SAIR */}
<button
  type="button"
  onClick={() => router.push("/")}
  style={{
    backgroundColor: "#000",
    color: "#fff",
    border: "none",
    padding: "12px 16px",
    borderRadius: 10,
    cursor: "pointer",
    fontSize: 16,
    fontWeight: "bold",
    alignSelf: "flex-start",
    marginTop: 2,
  }}
>
  Sair
</button>
</div>
</div>

      {/* CONTEÚDO */}
      <div
        style={{
          marginLeft: 260,
          width: "100%",
          padding: 40,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 1200,
            display: "flex",
            flexDirection: "column",
            gap: 24,
          }}
        >
          {/* HERO */}
          <div style={card}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 20,
                marginBottom: 20,
              }}
            >
              <img
                src="/logo/logo-simbolo.png"
                alt="Conrad"
                style={{
                  width: 50,
                  height: 50,
                  objectFit: "contain",
                }}
              />

              <h1
                style={{
                  fontSize: 32,
                  margin: 0,
                  color: "#111",
                }}
              >
                Conrad – Sua Consciência Digital
              </h1>
            </div>

            <p style={text}>
              Conrad é uma rede social de IA que ajuda você a pensar antes de
              postar.
            </p>

            <p style={text}>
              Ele analisa o sentimento do texto e gera uma resposta
              humanizada.
            </p>

            <p style={text}>
              Com Google Cloud e Gemini AI, funciona como uma consciência
              digital.
            </p>
          </div>

          {/* POR QUE USAR */}
          <div style={card}>
            <h3 style={title}>🌍 Por que usar o Conrad</h3>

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

/* ESTILOS */

const card = {
  backgroundColor: "white",
  padding: 25,
  borderRadius: 20,
  border: "1px solid #e5e5e5",
  boxShadow: "0 2px 10px rgba(0,0,0,0.03)",
};

const title = {
  fontSize: 26,
  fontWeight: "bold",
  marginBottom: 16,
  color: "#111",
};

const text = {
  fontSize: 18,
  color: "#444",
  lineHeight: 1.6,
};

const list = {
  fontSize: 18,
  color: "#444",
  lineHeight: 1.8,
  paddingLeft: 22,
};

const menuItem = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  fontSize: 18,
  padding: "10px 14px",
  borderRadius: 12,
  cursor: "pointer",
};
