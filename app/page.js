
"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Home() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");

  async function criarConta() {
    if (!email || !senha) {
      alert("Digite email e senha");
      return;
    }

    try {
      const resposta = await fetch(
        "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/auth/signup",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: email,
            senha: senha
          })
        }
      );

      const dados = await resposta.json();

      console.log("Status:", resposta.status);
      console.log("Dados:", dados);

      if (!resposta.ok) {
        alert(dados.message || "Erro ao criar conta");
        return;
      }

      // ✅ SALVA TOKEN
      if (dados.authToken) {
        localStorage.setItem("token", dados.authToken);
      }

      alert("Conta criada com sucesso!");

      // ✅ REDIRECIONA PARA O FEED
      router.push("/feed");

    } catch (erro) {
      console.error("Erro:", erro);
      alert("Erro ao conectar com o servidor");
    }
  }

  async function fazerLogin() {
    if (!email || !senha) {
      alert("Digite email e senha");
      return;
    }

    try {
      const resposta = await fetch(
        "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            login_email: email,
            senha: senha
          })
        }
      );

      const dados = await resposta.json();

      console.log("Login status:", resposta.status);
      console.log("Login dados:", dados);

      if (!resposta.ok) {
        alert(dados.mensagem || "Email ou senha inválidos");
        return;
      }

      // ✅ SALVA TOKEN
      if (dados.authToken) {
        localStorage.setItem("token", dados.authToken);
      }

      alert("Login realizado com sucesso!");

      // ✅ REDIRECIONA PARA O FEED
      router.push("/feed");

    } catch (erro) {
      console.error("Erro:", erro);
      alert("Erro ao conectar com o servidor");
    }
  }

  return (
    <div className="min-h-screen flex flex-col">

      {/* HEADER */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3">

          <div className="flex items-center text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">

            <Image
              src="/logo/logo-simbolo.png"
              alt="Logo Conrad IA"
              width={28}
              height={28}
              className="mr-1 shrink-0"
              priority
            />

            <span>onrad IA</span>

          </div>

        </div>
      </header>

      {/* CONTEÚDO */}
      <main className="flex-1 bg-gray-100 flex items-center py-8 sm:py-12 md:py-16">

        <div className="max-w-5xl mx-auto px-4 sm:px-6 w-full">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-10 items-center">

            {/* TEXTO */}
            <div className="text-center md:text-left">

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 leading-tight">
                Conrad IA – Sua Consciência Digital
              </h1>

              <p className="text-gray-700 text-sm sm:text-base leading-relaxed mb-4">
                Conrad IA é uma rede social de inteligência artificial criada
                para ajudar você a pensar antes de postar. A IA analisa o
                sentimento e o tom emocional das suas postagens —
                identificando se são positivas, negativas ou neutras —
                e oferece uma resposta humanizada.
              </p>

            </div>

            {/* CADASTRO / LOGIN */}
            <div className="bg-white p-5 sm:p-6 rounded-lg shadow-md w-full max-w-md mx-auto md:max-w-none">

              <h2 className="text-xl font-semibold mb-4 text-center">
                Criar conta
              </h2>

              <input
                type="email"
                placeholder="Email"
                aria-label="Email"
                autoComplete="email"
                className="w-full border p-3 md:p-2 mb-3 rounded text-base"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <input
                type="password"
                placeholder="Senha"
                aria-label="Senha"
                className="w-full border p-3 md:p-2 mb-4 rounded text-base"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
              />

              <button
                onClick={criarConta}
                className="w-full bg-black text-white py-3 md:py-2 rounded hover:bg-gray-800 transition"
              >
                Criar conta
              </button>

              <p className="text-center text-sm text-gray-500 mt-4 mb-2">
                Já tem uma conta?
              </p>

              <button
                onClick={fazerLogin}
                className="w-full bg-black text-white py-3 md:py-2 rounded hover:bg-gray-800 transition"
              >
                Fazer login
              </button>

            </div>

          </div>

        </div>

      </main>

    </div>
  );
}
