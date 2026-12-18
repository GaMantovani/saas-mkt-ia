import { NextResponse } from "next/server";
import {
  createAdRemixFromPeca,
  createCampaignMutationProposal,
  decideAdProposalHuman,
  setKillSwitch,
} from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");

    if (action === "toggle_kill_switch") {
      const active = setKillSwitch(Boolean(body.active));
      return NextResponse.json({ ok: true, killSwitchActive: active });
    }

    if (action === "ad_remix") {
      const proposta = createAdRemixFromPeca({
        pecaId: String(body.pecaId),
        plataforma: body.plataforma === "Google Ads" ? "Google Ads" : "Meta Ads",
        orcamentoDiarioBrl: Number(body.orcamentoDiarioBrl || 80),
      });
      return NextResponse.json({ ok: true, proposta });
    }

    if (action === "propor_mutacao") {
      const proposta = createCampaignMutationProposal({
        campanhaId: String(body.campanhaId),
        acao: body.acao,
        novoOrcamentoBrl:
          body.novoOrcamentoBrl !== undefined ? Number(body.novoOrcamentoBrl) : undefined,
        justificativa: body.justificativa,
      });
      return NextResponse.json({ ok: true, proposta });
    }

    if (action === "decidir_proposta") {
      const res = decideAdProposalHuman({
        propostaId: String(body.propostaId),
        decisao: body.decisao === "assinar_executar" ? "assinar_executar" : "rejeitar",
        actorEmail: body.actorEmail,
        overrideCeilingConfirm: Boolean(body.overrideCeilingConfirm),
      });
      return NextResponse.json({ ok: true, ...res });
    }

    return NextResponse.json({ ok: false, error: "Ação inválida" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro no motor de Ads" },
      { status: 400 }
    );
  }
}
