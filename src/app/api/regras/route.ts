import { NextResponse } from "next/server";
import { createRegra, toggleRegraAtiva } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body?.codigo || !body?.titulo) {
      return NextResponse.json(
        { ok: false, error: "Código e título da regra são obrigatórios" },
        { status: 400 }
      );
    }
    const regra = createRegra({
      codigo: body.codigo,
      escopo: body.escopo || "cliente",
      orgao_ou_plataforma: body.orgao_ou_plataforma || "Regra Interna",
      cliente_id: body.cliente_id || null,
      severidade: body.severidade || "bloqueio",
      titulo: body.titulo,
      descricao_regra: body.descricao_regra || body.titulo,
      padroes_gatilho: Array.isArray(body.padroes_gatilho) ? body.padroes_gatilho : [],
      exige_registro: Boolean(body.exige_registro),
      sugestao_correcao: body.sugestao_correcao || "Ajustar texto conforme norma aplicável.",
      fonte_normativa: body.fonte_normativa || "Manual de Compliance Interno",
    });
    return NextResponse.json({ ok: true, regra });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao criar regra" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const updated = toggleRegraAtiva(String(body.id), Boolean(body.ativo));
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Regra não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, regra: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao atualizar regra" },
      { status: 500 }
    );
  }
}
