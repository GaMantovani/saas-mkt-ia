import { NextResponse } from "next/server";
import { advanceLeadStage, createLeadAtribuicao } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body?.cliente_id || !body?.nome_lead) {
      return NextResponse.json(
        { ok: false, error: "Cliente e nome/identificador do lead são obrigatórios" },
        { status: 400 }
      );
    }
    const lead = createLeadAtribuicao({
      cliente_id: body.cliente_id,
      campanha_id: body.campanha_id || null,
      nome_lead: body.nome_lead,
      empresa_ou_perfil: body.empresa_ou_perfil || "Contato Direto WhatsApp",
      canal_origem: body.canal_origem || "Meta Ads",
      etapa: body.etapa || "lead",
      valor_estimado_brl: Number(body.valor_estimado_brl || 0),
    });
    return NextResponse.json({ ok: true, lead });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao registrar lead" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const lead = advanceLeadStage(String(body.id), body.etapa);
    return NextResponse.json({ ok: true, lead });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao avançar lead" },
      { status: 400 }
    );
  }
}
