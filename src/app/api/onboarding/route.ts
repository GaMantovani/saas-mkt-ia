import { NextResponse } from "next/server";
import { executeFullTwoMinuteOnboarding } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body?.urlSite || typeof body.urlSite !== "string") {
      return NextResponse.json(
        { ok: false, error: "Informe a URL do site ou perfil do cliente." },
        { status: 400 }
      );
    }

    const result = await executeFullTwoMinuteOnboarding({
      nome: body.nome,
      urlSite: body.urlSite,
      instagramHandle: body.instagramHandle,
      conselhoOverride: body.conselhoOverride || undefined,
      registroConselho: body.registroConselho,
      planoAssinatura: body.planoAssinatura,
      whatsappCliente: body.whatsappCliente,
      cidadeRegiao: body.cidadeRegiao,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Falha no onboarding" },
      { status: 500 }
    );
  }
}
