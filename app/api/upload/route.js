import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

const XANO_BASE =
  "https://xf1j-vuao-5khy.n7e.xano.io/api:Pg6r9BN3";

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

const TIPOS_PERMITIDOS = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
];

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

    // VALIDACAO DO ARQUIVO

    let data;

    try {
      data = await req.formData();
    } catch {
      return Response.json(
        { error: "Formulario invalido." },
        { status: 400 }
      );
    }

    const file = data.get("file");

    if (
      !file ||
      typeof file.arrayBuffer !== "function" ||
      file.size === 0
    ) {
      return Response.json(
        { error: "Nenhum arquivo valido enviado." },
        { status: 400 }
      );
    }

    if (!TIPOS_PERMITIDOS.includes(file.type)) {
      return Response.json(
        { error: "Formato de imagem nao permitido." },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return Response.json(
        { error: "A imagem ultrapassa o limite de 4 MB." },
        { status: 413 }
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
        body: JSON.stringify({ tipo: "upload_imagem" }),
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
      reserva?.tipo !== "upload_imagem" ||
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
          code: "LIMITE_UPLOAD_IMAGEM",
          error: "Você atingiu o limite de 10 uploads de imagens nas últimas 24 horas. Tente novamente mais tarde.",
        },
        { status: 429 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // UPLOAD SEGURO PARA O CLOUDINARY

    const resultado = await new Promise(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: "conrad",
            resource_type: "image",
            public_id: `u${usuarioId}_${randomUUID()}`,
            overwrite: false,
            allowed_formats: [
              "jpg",
              "jpeg",
              "png",
              "webp",
              "gif",
              "avif",
              "heic",
              "heif",
            ],
            context: {
              usuario_id: String(usuarioId),
            },
          },
          (error, result) => {
            if (error) {
              reject(error);
            } else {
              resolve(result);
            }
          }
        );

        stream.end(buffer);
      }
    );

    return Response.json({
      url: resultado.secure_url,
    });

  } catch (erro) {
    console.error(
      "Falha no upload de imagem:",
      erro?.name || "Erro"
    );

    return Response.json(
      { error: "Nao foi possivel enviar a imagem." },
      { status: 500 }
    );
  }
}