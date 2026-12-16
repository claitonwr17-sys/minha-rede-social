import { v2 as cloudinary } from "cloudinary";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function chaveValida(recebida, esperada) {
  if (!recebida || !esperada) {
    return false;
  }

  const a = Buffer.from(recebida, "utf8");
  const b = Buffer.from(esperada, "utf8");

  if (a.length !== b.length) {
    return false;
  }

  return timingSafeEqual(a, b);
}

export async function POST(req) {
  try {
    // ==============================================
    // AUTENTICACAO INTERNA ENTRE XANO E VERCEL
    // ==============================================

    const chaveEsperada =
      process.env.XANO_CLOUDINARY_INTERNAL_SECRET;

    const chaveRecebida =
      req.headers.get("X-Conrad-Internal") || "";

    if (!chaveEsperada) {
      return Response.json(
        {
          autorizado: false,
          error: "Servico indisponivel.",
        },
        { status: 503 }
      );
    }

    if (!chaveValida(chaveRecebida, chaveEsperada)) {
      return Response.json(
        {
          autorizado: false,
          error: "Acesso nao autorizado.",
        },
        { status: 401 }
      );
    }

    // ==============================================
    // VALIDACAO DOS DADOS RECEBIDOS
    // ==============================================

    let dados;

    try {
      dados = await req.json();
    } catch {
      return Response.json(
        {
          autorizado: false,
          error: "JSON invalido.",
        },
        { status: 400 }
      );
    }

    const usuarioId = dados?.usuario_id;
    const url = dados?.url;
    const tipo = dados?.tipo;

    if (
      !Number.isSafeInteger(usuarioId) ||
      usuarioId <= 0 ||
      typeof url !== "string" ||
      url.length > 500 ||
      !["image", "video"].includes(tipo)
    ) {
      return Response.json(
        {
          autorizado: false,
          error: "Dados invalidos.",
        },
        { status: 400 }
      );
    }

    // ==============================================
    // VALIDACAO DO ENDERECO DO ARQUIVO
    // ==============================================

    const padrao =
      /^https:\/\/res\.cloudinary\.com\/dstcmk7a2\/(image|video)\/upload\/v[0-9]+\/(conrad\/u([0-9]+)_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.([a-z0-9]{1,10})$/;

    const correspondencia = url.match(padrao);

    if (
      !correspondencia ||
      correspondencia[0] !== url ||
      correspondencia[1] !== tipo ||
      correspondencia[3] !== String(usuarioId)
    ) {
      return Response.json(
        {
          autorizado: false,
          error: "Arquivo nao autorizado.",
        },
        { status: 403 }
      );
    }

    const publicId = correspondencia[2];

    // ==============================================
    // CONSULTA DIRETA AO CLOUDINARY
    // ==============================================

    let arquivo;

    try {
      arquivo = await cloudinary.api.resource(
        publicId,
        {
          resource_type: tipo,
          type: "upload",
          context: true,
          timeout: 8000,
        }
      );
    } catch (erro) {
      if (
        erro?.http_code === 404 ||
        erro?.error?.http_code === 404
      ) {
        return Response.json(
          {
            autorizado: false,
            error: "Arquivo nao encontrado.",
          },
          { status: 404 }
        );
      }

      return Response.json(
        {
          autorizado: false,
          error: "Nao foi possivel verificar o arquivo.",
        },
        { status: 503 }
      );
    }

    // ==============================================
    // VERIFICACAO REAL DO PROPRIETARIO
    // ==============================================

    const proprietario =
      arquivo?.context?.custom?.usuario_id;

    if (
      proprietario == null ||
      String(proprietario) !== String(usuarioId) ||
      arquivo.public_id !== publicId ||
      arquivo.resource_type !== tipo ||
      arquivo.type !== "upload" ||
      arquivo.secure_url !== url
    ) {
      return Response.json(
        {
          autorizado: false,
          error: "Propriedade do arquivo invalida.",
        },
        { status: 403 }
      );
    }

    // ==============================================
    // ARQUIVO VALIDADO COM SUCESSO
    // ==============================================

    return Response.json({
      autorizado: true,
      usuario_id: usuarioId,
      public_id: publicId,
      tipo: tipo,
    });

  } catch (erro) {
    console.error(
      "Falha na verificacao do arquivo:",
      erro?.name || "Erro"
    );

    return Response.json(
      {
        autorizado: false,
        error: "Erro interno de verificacao.",
      },
      { status: 500 }
    );
  }
}