import { getFichaById, getPecaById } from "@/lib/db";
import { renderBrandedCardSvg } from "@/lib/engines/growth-autopilot-engine";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ pecaId: string }> }
) {
  const { pecaId } = await context.params;
  const { searchParams } = new URL(request.url);
  const slideIndex = Number(searchParams.get("slide") || 0);
  const download = searchParams.get("download") === "1";

  const peca = getPecaById(pecaId);
  if (!peca) {
    return new Response("Peça não encontrada", { status: 404 });
  }
  const ficha = getFichaById(peca.cliente_id);
  if (!ficha) {
    return new Response("Ficha não encontrada", { status: 404 });
  }

  const svg = renderBrandedCardSvg({ peca, ficha, slideIndex });

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-store",
      ...(download
        ? {
            "Content-Disposition": `attachment; filename="card-${ficha.slug}-slide${
              slideIndex + 1
            }.svg"`,
          }
        : {}),
    },
  });
}
