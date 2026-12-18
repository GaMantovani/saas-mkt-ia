import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  isKillSwitchActive,
  listAutopilotLogs,
  listCampanhasAds,
  listConversasRecepcao,
  listFichas,
  listGoogleReviews,
  listLeadsAtribuicao,
  listOnboardingScans,
  listPautasRelampago,
  listPecas,
  listPropostasAds,
  listRecallCampanhas,
  listRegras,
  listVideosReels,
} from "@/lib/db";
import {
  getUpstreamProjects,
  loadAdGuardPolicyCorpusSnippet,
  loadAgenticAdsRemixPrompts,
  SOCIAL_PLATFORMS_REGISTRY,
} from "@/lib/upstream-bridge";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clienteId = searchParams.get("clienteId") || undefined;

    const adGuard = loadAdGuardPolicyCorpusSnippet();
    const remixPrompts = loadAgenticAdsRemixPrompts();

    return NextResponse.json({
      ok: true,
      killSwitchActive: isKillSwitchActive(),
      fichas: listFichas(),
      regras: listRegras(clienteId),
      todasRegrasCount: listRegras().length,
      pecas: listPecas(clienteId),
      campanhas: listCampanhasAds(clienteId),
      propostasAds: listPropostasAds(clienteId),
      leads: listLeadsAtribuicao(clienteId),
      scans: listOnboardingScans(clienteId),
      pautasRelampago: listPautasRelampago(),
      videosReels: listVideosReels(clienteId),
      googleReviews: listGoogleReviews(clienteId),
      recallCampanhas: listRecallCampanhas(clienteId),
      conversasRecepcao: listConversasRecepcao(clienteId),
      autopilotLogs: listAutopilotLogs(clienteId),
      upstreamProjects: getUpstreamProjects(),
      bridgesStatus: {
        adGuardPolicyLoaded: adGuard.loaded,
        adGuardPolicyChars: adGuard.totalChars,
        agenticAdsPromptsLoaded: remixPrompts.loadedFromUpstream,
        socialPlatformsCount: Object.keys(SOCIAL_PLATFORMS_REGISTRY).length,
        supabaseRlsReady:
          fs.existsSync(
            path.join(process.cwd(), "supabase/migrations/001_regulamkt_unified.sql")
          ) &&
          fs.existsSync(
            path.join(process.cwd(), "supabase/functions/revisar-peca/index.ts")
          ),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro interno" },
      { status: 500 }
    );
  }
}
