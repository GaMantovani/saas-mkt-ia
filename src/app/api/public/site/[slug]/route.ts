import { NextResponse } from "next/server";
import {
  getFichaBySlug,
  getPecaById,
  listGoogleReviews,
  listPecas,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const pecaId = searchParams.get("pecaId");

  if (pecaId) {
    const peca = getPecaById(pecaId);
    if (!peca) {
      return NextResponse.json({ ok: false, error: "Certificado não encontrado" }, { status: 404 });
    }
    const ficha = getFichaBySlug(slug);
    return NextResponse.json({ ok: true, peca, ficha });
  }

  const ficha = getFichaBySlug(slug);
  if (!ficha) {
    return NextResponse.json({ ok: false, error: "Site não encontrado" }, { status: 404 });
  }

  const pecasPublicadas = listPecas(ficha.id).filter(
    (p) => p.hash_revisao_integro && p.ultima_revisao?.veredito_ia !== "bloqueado"
  );
  const reviews = listGoogleReviews(ficha.id);

  return NextResponse.json({
    ok: true,
    ficha,
    pecasPublicadas: pecasPublicadas.slice(0, 3),
    reviews: reviews.slice(0, 4),
  });
}
