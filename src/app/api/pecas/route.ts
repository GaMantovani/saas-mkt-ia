import { NextResponse } from "next/server";
import {
  adminDecidePeca,
  createAndReviewPeca,
  getFichaById,
  getPecaById,
  publishScheduledPecaNow,
  runComplianceReviewOnPeca,
  updatePecaContent,
} from "@/lib/db";
import { sanitizeHeadlineForCompliance } from "@/lib/engines/compliance-engine";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body?.cliente_id || !body?.titulo || !body?.legenda) {
      return NextResponse.json(
        { ok: false, error: "Cliente, título e legenda são obrigatórios." },
        { status: 400 }
      );
    }
    const peca = createAndReviewPeca({
      cliente_id: body.cliente_id,
      semana_ref: body.semana_ref,
      dia_semana: body.dia_semana,
      canal: body.canal || "instagram",
      formato: body.formato || "Carrossel",
      titulo: body.titulo,
      legenda: body.legenda,
      headline_imagem: body.headline_imagem || body.titulo,
      prompt_imagem_ia: body.prompt_imagem_ia,
      media_url: body.media_url,
      made_with_ai: Boolean(body.made_with_ai),
    });
    return NextResponse.json({ ok: true, peca });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao criar peça" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ ok: false, error: "ID da peça obrigatório" }, { status: 400 });
    }

    const action = body.action as string | undefined;

    if (action === "revisar_ia") {
      const revisao = runComplianceReviewOnPeca(id);
      return NextResponse.json({ ok: true, revisao, peca: getPecaById(id) });
    }

    if (action === "aplicar_sugestao_ia") {
      const current = getPecaById(id);
      if (!current?.ultima_revisao?.legenda_sugerida_ia) {
        return NextResponse.json(
          { ok: false, error: "Nenhuma sugestão de reescrita disponível" },
          { status: 400 }
        );
      }
      const ficha = getFichaById(current.cliente_id);
      const nextHeadline = ficha
        ? sanitizeHeadlineForCompliance(current.headline_imagem, ficha)
        : current.headline_imagem;
      const { peca } = updatePecaContent(id, {
        legenda: current.ultima_revisao.legenda_sugerida_ia,
        headline_imagem: nextHeadline,
        autoReReview: true,
      });
      return NextResponse.json({ ok: true, peca });
    }

    if (action === "decisao_admin") {
      const peca = adminDecidePeca({
        pecaId: id,
        decisao: body.decisao === "liberado" ? "liberado" : "devolvido",
        nota: body.nota || "",
        revisor: body.revisor,
      });
      return NextResponse.json({ ok: true, peca });
    }

    if (action === "publicar_agora") {
      const peca = publishScheduledPecaNow(id);
      return NextResponse.json({ ok: true, peca });
    }

    // Edição direta de conteúdo (testa invalidação automática do SHA-256!)
    const result = updatePecaContent(id, {
      titulo: body.titulo,
      legenda: body.legenda,
      headline_imagem: body.headline_imagem,
      media_url: body.media_url,
      autoReReview: Boolean(body.autoReReview),
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar peça" },
      { status: 400 }
    );
  }
}
