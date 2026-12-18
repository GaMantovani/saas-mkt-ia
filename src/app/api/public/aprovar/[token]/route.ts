import { NextResponse } from "next/server";
import {
  clientRespondPublicPiece,
  getPublicApprovalBatchByToken,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const batch = getPublicApprovalBatchByToken(token);
  if (!batch) {
    return NextResponse.json(
      { ok: false, error: "Link de aprovação não encontrado ou revogado." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true, ...batch });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await request.json();
    const peca = clientRespondPublicPiece({
      token,
      pecaId: String(body.pecaId),
      decisao: body.decisao === "aprovar" ? "aprovar" : "pedir_ajuste",
      feedback: body.feedback,
    });
    return NextResponse.json({ ok: true, peca });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Falha ao registrar decisão" },
      { status: 400 }
    );
  }
}
