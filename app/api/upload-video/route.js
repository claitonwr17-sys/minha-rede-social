export const runtime = "nodejs";

export async function POST() {
  return Response.json(
    {
      error: "Este endpoint foi desativado.",
    },
    {
      status: 410,
    }
  );
}