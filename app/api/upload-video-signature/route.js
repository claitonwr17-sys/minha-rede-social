import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

const XANO_BASE =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(req) {
  try {
    // AUTENTICACAO DO USUARIO

    const authorization =
      req.headers.get("authorization") || "";

    if (!/^Bearer\s+\S+$/i.test(authorization)) {
      return Response.json(
        { error: "Acesso nao autorizado." },
        { status: 401 }
      );
    }

    const respostaPerfil = await fetch(
      `${XANO_BASE}/meu_perfil`,
      {
        method: "GET",
        headers: {
          Authorization: authorization,
          Accept: "application/json",
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      }
    );

    if (
      respostaPerfil.status === 401 ||
      respostaPerfil.status === 403
    ) {
      return Response.json(
        { error: "Acesso nao autorizado." },
        { status: 401 }
      );
    }

    if (!respostaPerfil.ok) {
      return Response.json(
        { error: "Nao foi possivel validar a sessao." },
        { status: 503 }
      );
    }

    const perfil = await respostaPerfil.json();
    const usuarioId = perfil?.users_id;

    if (
      !Number.isInteger(usuarioId) ||
      usuarioId <= 0
    ) {
      return Response.json(
        { error: "Usuario invalido." },
        { status: 401 }
      );
    }

    // CONTROLE DE CONSUMO: RESERVA ANTES DO UPLOAD

    const respostaReserva = await fetch(
      `${XANO_BASE}/reservar_upload`,
      {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ tipo: "upload_video" }),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      }
    );

    if (
      respostaReserva.status === 401 ||
      respostaReserva.status === 403
    ) {
      return Response.json(
        { error: "Acesso nao autorizado." },
        { status: 401 }
      );
    }

    if (!respostaReserva.ok) {
      return Response.json(
        { error: "Não foi possível verificar o limite de uploads." },
        { status: 503 }
      );
    }

    const reserva = await respostaReserva.json();

    if (
      reserva?.usuario_id !== usuarioId ||
      reserva?.tipo !== "upload_video" ||
      typeof reserva?.autorizado !== "boolean"
    ) {
      return Response.json(
        { error: "Não foi possível verificar o limite de uploads." },
        { status: 503 }
      );
    }

    if (reserva.autorizado === false) {
      return Response.json(
        {
          code: "LIMITE_UPLOAD_VIDEO",
          error: "Você atingiu o limite de 5 uploads de vídeos nas últimas 24 horas. Tente novamente mais tarde.",
        },
        { status: 429 }
      );
    }

    // GERACAO DA ASSINATURA SEGURA

    const timestamp = Math.round(Date.now() / 1000);
    const folder = "conrad";

    const public_id =
      `u${usuarioId}_${randomUUID()}`;

    const overwrite = "false";

    const context =
      `usuario_id=${usuarioId}`;

    const signature =
      cloudinary.utils.api_sign_request(
        {
          timestamp,
          folder,
          public_id,
          overwrite,
          context,
        },
        process.env.CLOUDINARY_API_SECRET
      );

    return Response.json({
      timestamp,
      signature,
      folder,
      public_id,
      overwrite,
      context,
      apiKey: process.env.CLOUDINARY_API_KEY,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    });

  } catch (erro) {
    console.error(
      "Erro ao gerar assinatura do Cloudinary:",
      erro?.name || "Erro"
    );

    return Response.json(
      {
        error: "Nao foi possivel preparar o envio do video.",
      },
      { status: 500 }
    );
  }
}