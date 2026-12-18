import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const TEST_PORT = 3097;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const TEST_DB_PATH = path.join(ROOT, "data", `test_autopilot_${Date.now()}.db`);

test("1. Todos os 8 repositórios upstream (A, B, C, D) e arquivos Supabase estão presentes", () => {
  const expectedDirs = [
    "A1-postiz-app",
    "A2-postiz-cheap",
    "A3-trypost",
    "A4-mixpost",
    "B1-agentic-ads-studio",
    "C1-opencmo",
    "D1-auditsocials-compliance",
    "D2-adguard-ai",
  ];
  for (const dir of expectedDirs) {
    assert.equal(fs.existsSync(path.join(ROOT, "upstream", dir)), true);
  }
  assert.equal(
    fs.existsSync(path.join(ROOT, "supabase/migrations/001_regulamkt_unified.sql")),
    true
  );
  assert.equal(
    fs.existsSync(path.join(ROOT, "supabase/functions/revisar-peca/index.ts")),
    true
  );
});

test("2. Fluxo 100% Autopilot Zero-Touch (Onboarding 60s -> Auto-Cura -> Card SVG -> Mini-Site GEO -> Reels Audio Scanner -> Ads Autopilot -> Recepção 30s -> Google 5★ -> Recall -> Ciclo 360°)", async (t) => {
  const server = spawn(
    "./node_modules/.bin/next",
    ["start", "-H", "127.0.0.1", "-p", String(TEST_PORT)],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        REGULAMKT_DB_PATH: TEST_DB_PATH,
      },
      stdio: "pipe",
    }
  );

  t.after(() => {
    server.kill("SIGTERM");
    for (const suffix of ["", "-wal", "-shm"]) {
      const f = `${TEST_DB_PATH}${suffix}`;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${BASE_URL}/api/workspace`);
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {
      // aguardando
    }
    await new Promise((res) => setTimeout(res, 250));
  }
  assert.equal(ready, true, "Servidor Next.js deveria responder /api/workspace");

  // 2.1 Workspace multi-nicho completo
  const ws = await (await fetch(`${BASE_URL}/api/workspace`)).json();
  assert.equal(ws.ok, true);
  assert.ok(ws.fichas.length >= 4);
  assert.ok(ws.pautasRelampago.length >= 4);
  assert.ok(ws.videosReels.length >= 2);
  assert.ok(ws.googleReviews.length >= 2);
  assert.ok(ws.recallCampanhas.length >= 2);
  assert.ok(ws.autopilotLogs.length >= 5);

  // 2.2 Renderizador vetorial real de Cards Diagramados (/api/card-render/[pecaId])
  const cardRes = await fetch(`${BASE_URL}/api/card-render/peca_helena_01`);
  assert.equal(cardRes.status, 200);
  assert.match(cardRes.headers.get("content-type") || "", /image\/svg\+xml/);
  const svgBody = await cardRes.text();
  assert.match(svgBody, /CRM-SP 194\.820/);
  assert.match(svgBody, /SHA256:/);

  // 2.3 Páginas públicas vivas (/landing, /site/dra-helena-dermato, /certificado/peca_helena_01)
  for (const route of [
    "/landing",
    "/site/dra-helena-dermato",
    "/certificado/peca_helena_01",
    "/aprovar/dra-helena-whatsapp-auto",
  ]) {
    const r = await fetch(`${BASE_URL}${route}`);
    assert.equal(r.status, 200, `Rota pública ${route} deve responder HTTP 200`);
  }

  // 2.4 Auto-Cura Zero-Touch ao criar post com infração médica
  const postCreate = await (
    await fetch(`${BASE_URL}/api/pecas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cliente_id: "cli_dra_helena",
        canal: "instagram",
        formato: "Carrossel",
        titulo: "Post com violação auto-curada pela IA",
        headline_imagem: "Cura definitiva com resultado garantido!",
        legenda: "Você sofre de manchas? Resultado garantido e cura definitiva!",
      }),
    })
  ).json();
  assert.equal(postCreate.ok, true);
  assert.notEqual(
    postCreate.peca.ultima_revisao.veredito_ia,
    "bloqueado",
    "Autopilot deve ter auto-corrigido a peça bloqueada sem intervenção humana"
  );
  assert.equal(postCreate.peca.status, "agendado");

  // 2.5 Adulterar 1 letra invalida o SHA-256 e remove do portal público
  const tamper = await (
    await fetch(`${BASE_URL}/api/pecas`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: postCreate.peca.id,
        legenda: postCreate.peca.legenda + " adulterado!",
      }),
    })
  ).json();
  assert.equal(tamper.hashChanged, true);
  assert.equal(tamper.peca.hash_revisao_integro, false);

  // 2.6 Ads Autopilot Zero-Touch: abaixo do teto executa SOZINHO ('auto_executado_ia'); acima do teto TRAVA!
  const autoAd = await (
    await fetch(`${BASE_URL}/api/ads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ad_remix",
        pecaId: "peca_helena_01",
        plataforma: "Meta Ads",
        orcamentoDiarioBrl: 65, // Abaixo do teto de R$ 120 da Dra. Helena
      }),
    })
  ).json();
  assert.equal(autoAd.ok, true);
  assert.equal(autoAd.proposta.status, "auto_executado_ia");
  assert.match(autoAd.proposta.proposal_token, /^prop1_\d+_[a-f0-9]{64}$/);

  const overCeilingAd = await (
    await fetch(`${BASE_URL}/api/ads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ad_remix",
        pecaId: "peca_helena_01",
        plataforma: "Meta Ads",
        orcamentoDiarioBrl: 350, // Acima do teto de R$ 120!
      }),
    })
  ).json();
  assert.equal(overCeilingAd.ok, true);
  assert.equal(
    overCeilingAd.proposta.status,
    "pendente_humano",
    "Acima do teto diário do cliente, o Autopilot deve reter a campanha por segurança"
  );

  // 2.7 Scanner de Áudio de Reels (Hearsay Video Lexicon) auto-corrige fala proibida
  const reelsRes = await (
    await fetch(`${BASE_URL}/api/autopilot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "gerar_reels",
        clienteId: "cli_dr_rafael",
        tema: "Aposentadoria Especial",
        roteiroOuTranscricao:
          "Fale conosco hoje, sua aposentadoria é causa ganha e fazemos consulta grátis!",
      }),
    })
  ).json();
  assert.equal(reelsRes.ok, true);
  assert.equal(reelsRes.video.veredito_compliance_audio, "auto_corrigido");
  assert.ok(reelsRes.video.trechos_corrigidos.length >= 2);

  // 2.8 Ciclo Autônomo 360° (7 Agentes trabalhando juntos sem toque humano)
  const cycleRes = await (
    await fetch(`${BASE_URL}/api/autopilot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ciclo_360",
        clienteId: "cli_sorriso_prime",
      }),
    })
  ).json();
  assert.equal(cycleRes.ok, true);
  assert.equal(cycleRes.pecaPublicada.status, "publicado");
  assert.equal(cycleRes.leadAgendado.etapa, "agendou");
  assert.equal(cycleRes.reviewRespondido.sigilo_protegido, true);
  assert.ok(cycleRes.recallAtivado.receita_recuperada_brl > 0);

  // 2.9 Onboarding Zero-Touch 60 Segundos cria marca + Mini-Site + posts agendados + Reels + Campanha
  const onb = await (
    await fetch(`${BASE_URL}/api/onboarding`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome: "Dra. Marina Psicologia",
        urlSite: "https://marinapsico.psc.br",
        conselhoOverride: "CRP",
        registroConselho: "CRP 06/145200",
        planoAssinatura: "Agência Full Autopilot (R$ 697/mês)",
      }),
    })
  ).json();
  assert.equal(onb.ok, true);
  assert.equal(onb.ficha.autopilot_ativo, true);
  assert.equal(onb.pecas.length, 3);
  assert.ok(onb.pecas.every((p) => p.status === "agendado"));

  const newSiteRes = await fetch(`${BASE_URL}/api/public/site/${onb.ficha.slug}`);
  assert.equal(newSiteRes.status, 200);
});
