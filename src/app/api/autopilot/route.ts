import { NextResponse } from "next/server";
import {
  createAutoRepliedGoogleReview,
  createVideoReelsAutopilot,
  handleIncomingLeadViaReceptionist30s,
  launchFlashTrendCampaign,
  runFull360AutopilotCycle,
  triggerRecallWaveAutopilot,
} from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");

    if (action === "ciclo_360") {
      if (!body.clienteId) {
        return NextResponse.json({ ok: false, error: "Selecione um cliente." }, { status: 400 });
      }
      const res = runFull360AutopilotCycle(String(body.clienteId));
      return NextResponse.json({ ok: true, ...res });
    }

    if (action === "pauta_relampago") {
      const res = launchFlashTrendCampaign({
        clienteId: String(body.clienteId),
        trendId: body.trendId ? String(body.trendId) : undefined,
        autoBoostAd: body.autoBoostAd !== false,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    if (action === "gerar_reels") {
      const video = createVideoReelsAutopilot({
        cliente_id: String(body.clienteId),
        tema: String(body.tema || "Orientação Técnica"),
        roteiroOuTranscricao: body.roteiroOuTranscricao
          ? String(body.roteiroOuTranscricao)
          : undefined,
        modo: body.modo,
      });
      return NextResponse.json({ ok: true, video });
    }

    if (action === "recepcionista_30s") {
      const res = handleIncomingLeadViaReceptionist30s({
        cliente_id: String(body.clienteId),
        nome_contato: String(body.nomeContato || "Visitante Site"),
        pergunta_inicial_lead: String(
          body.mensagemLead || "Olá, gostaria de agendar um atendimento."
        ),
        canal_origem: body.canalOrigem ? String(body.canalOrigem) : undefined,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    if (action === "google_review") {
      const review = createAutoRepliedGoogleReview({
        cliente_id: String(body.clienteId),
        autor_nome: String(body.autorNome || "Cliente Verificado"),
        nota_estrelas: Number(body.notaEstrelas || 5),
        comentario_cliente: String(
          body.comentario || "Excelente atendimento, muito atenciosos e pontuais!"
        ),
      });
      return NextResponse.json({ ok: true, review });
    }

    if (action === "disparar_recall") {
      const recall = triggerRecallWaveAutopilot(String(body.clienteId));
      return NextResponse.json({ ok: true, recall });
    }

    return NextResponse.json({ ok: false, error: "Ação Autopilot desconhecida" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro no Autopilot" },
      { status: 400 }
    );
  }
}
