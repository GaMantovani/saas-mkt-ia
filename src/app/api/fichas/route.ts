import { NextResponse } from "next/server";
import { updateFicha } from "@/lib/db";

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    if (!body?.id) {
      return NextResponse.json({ ok: false, error: "ID da ficha obrigatório" }, { status: 400 });
    }
    const updated = updateFicha(body.id, {
      registro_conselho: body.registro_conselho,
      tom_voz: body.tom_voz,
      termos_proibidos: body.termos_proibidos,
      avisos_obrigatorios: body.avisos_obrigatorios,
      orcamento_diario_teto_brl:
        body.orcamento_diario_teto_brl !== undefined
          ? Number(body.orcamento_diario_teto_brl)
          : undefined,
      whatsapp_cliente: body.whatsapp_cliente,
      lgpd_saude_restrito: body.lgpd_saude_restrito,
      autopilot_ativo: body.autopilot_ativo,
      cor_primaria: body.cor_primaria,
      cor_secundaria: body.cor_secundaria,
      cidade_regiao: body.cidade_regiao,
    });
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Ficha não encontrada" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, ficha: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao salvar ficha" },
      { status: 500 }
    );
  }
}
