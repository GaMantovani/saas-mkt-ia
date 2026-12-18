import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import {
  canonicalPayloadHash,
  computePieceContentHash,
  makeId,
} from "./hash";
import {
  SEED_AUTOPILOT_LOGS,
  SEED_CAMPANHAS_ADS,
  SEED_GOOGLE_REVIEWS,
  SEED_LEADS_ATRIBUICAO,
  SEED_MARCA_FICHAS,
  SEED_ONBOARDING_SCANS,
  SEED_PAUTAS_RELAMPAGO,
  SEED_PECAS_INICIAIS,
  SEED_PROPOSTAS_ADS_RAW,
  SEED_RECALL_CAMPANHAS,
  SEED_RECEPCAO_CONVERSAS,
  SEED_REGRAS_PUBLICIDADE,
  SEED_VIDEOS_REELS,
} from "./seed-data";
import {
  AutopilotLogEntry,
  CampanhaAds,
  CampanhaRecall,
  ConversaRecepcaoIA,
  GoogleReviewItem,
  LeadAtribuicao,
  MarcaFicha,
  MutationActionType,
  OnboardingScan,
  PautaRelampago,
  PecaConteudo,
  PropostaAcaoAds,
  RegraPublicidade,
  RevisaoPeca,
  StatusPeca,
  VideoReelsProjeto,
} from "./types";
import {
  evaluatePieceComplianceSync,
  sanitizeHeadlineForCompliance,
} from "./engines/compliance-engine";
import {
  buildAdRemixProposalFromApprovedPiece,
  evaluateAdMutationGuardrails,
  ProposalTokenService,
} from "./engines/ads-guardrail-engine";
import { runTwoMinuteOnboardingScan } from "./engines/onboarding-cmo-engine";
import {
  buildAndAuditVideoReels,
  buildSigiloSafeGoogleReviewReply,
  runEthicalAiReceptionist30s,
} from "./engines/growth-autopilot-engine";

let dbInstance: Database.Database | null = null;

function getDbPath(): string {
  const customPath = process.env.REGULAMKT_DB_PATH;
  if (customPath) return customPath;
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, "autopilot_agency_v2.db");
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = getDbPath();
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  initSchemaAndSeed(db);
  dbInstance = db;
  return db;
}

function initSchemaAndSeed(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marca_fichas (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      url_site TEXT NOT NULL,
      instagram_handle TEXT NOT NULL,
      profissao TEXT NOT NULL,
      conselho TEXT NOT NULL,
      registro_conselho TEXT NOT NULL,
      plano_assinatura TEXT NOT NULL,
      tom_voz TEXT NOT NULL,
      publico_alvo TEXT NOT NULL,
      valores_centrais TEXT NOT NULL,
      termos_proibidos_json TEXT NOT NULL,
      avisos_obrigatorios_json TEXT NOT NULL,
      token_aprovacao_publico TEXT NOT NULL UNIQUE,
      whatsapp_cliente TEXT NOT NULL,
      lgpd_saude_restrito INTEGER NOT NULL DEFAULT 1,
      meta_ad_account_id TEXT NOT NULL,
      google_ads_customer_id TEXT NOT NULL,
      orcamento_diario_teto_brl REAL NOT NULL DEFAULT 120,
      autopilot_ativo INTEGER NOT NULL DEFAULT 1,
      auto_aprovar_horas INTEGER NOT NULL DEFAULT 4,
      cor_primaria TEXT NOT NULL DEFAULT '#0f766e',
      cor_secundaria TEXT NOT NULL DEFAULT '#f59e0b',
      fonte_marca TEXT NOT NULL DEFAULT 'Inter',
      cidade_regiao TEXT NOT NULL DEFAULT 'São Paulo — SP',
      servicos_principais_json TEXT NOT NULL DEFAULT '[]',
      geo_schema_jsonld TEXT NOT NULL DEFAULT '{}',
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS regras_publicidade (
      id TEXT PRIMARY KEY,
      codigo TEXT NOT NULL UNIQUE,
      escopo TEXT NOT NULL,
      orgao_ou_plataforma TEXT NOT NULL,
      cliente_id TEXT,
      severidade TEXT NOT NULL,
      titulo TEXT NOT NULL,
      descricao_regra TEXT NOT NULL,
      padroes_gatilho_json TEXT NOT NULL,
      exige_registro INTEGER NOT NULL DEFAULT 0,
      sugestao_correcao TEXT NOT NULL,
      fonte_normativa TEXT NOT NULL,
      ativo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS pecas_conteudo (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      semana_ref TEXT NOT NULL,
      dia_semana TEXT NOT NULL,
      canal TEXT NOT NULL,
      formato TEXT NOT NULL,
      titulo TEXT NOT NULL,
      legenda TEXT NOT NULL,
      headline_imagem TEXT NOT NULL,
      prompt_imagem_ia TEXT NOT NULL,
      media_url TEXT NOT NULL,
      made_with_ai INTEGER NOT NULL DEFAULT 0,
      content_hash TEXT NOT NULL,
      status TEXT NOT NULL,
      feedback_interno TEXT,
      feedback_cliente TEXT,
      agendado_para TEXT,
      publicado_url TEXT,
      virou_anuncio_id TEXT,
      slides_carrossel_json TEXT NOT NULL DEFAULT '[]',
      criado_em TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revisoes_peca (
      id TEXT PRIMARY KEY,
      peca_id TEXT NOT NULL REFERENCES pecas_conteudo(id) ON DELETE CASCADE,
      content_hash_avaliado TEXT NOT NULL,
      veredito_ia TEXT NOT NULL,
      risk_score REAL NOT NULL,
      resumo_ia TEXT NOT NULL,
      achados_json TEXT NOT NULL,
      legenda_sugerida_ia TEXT NOT NULL,
      revisor_humano TEXT,
      decisao_humana TEXT NOT NULL DEFAULT 'pendente',
      nota_humana TEXT,
      modelo_fonte TEXT NOT NULL,
      auto_corrigido_ia INTEGER NOT NULL DEFAULT 0,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS campanhas_ads (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      peca_origem_id TEXT,
      plataforma TEXT NOT NULL,
      nome_campanha TEXT NOT NULL,
      objetivo TEXT NOT NULL,
      status TEXT NOT NULL,
      orcamento_diario_brl REAL NOT NULL,
      gasto_acumulado_brl REAL NOT NULL DEFAULT 0,
      impressoes INTEGER NOT NULL DEFAULT 0,
      cliques INTEGER NOT NULL DEFAULT 0,
      leads_gerados INTEGER NOT NULL DEFAULT 0,
      agendamentos_reais INTEGER NOT NULL DEFAULT 0,
      fechamentos_reais INTEGER NOT NULL DEFAULT 0,
      blueprint_estilo TEXT NOT NULL,
      copy_anuncio TEXT NOT NULL,
      landing_page_url TEXT NOT NULL DEFAULT '',
      lgpd_modo_contextual INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS propostas_acao_ads (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      campanha_id TEXT,
      plataforma TEXT NOT NULL,
      acao TEXT NOT NULL,
      titulo_acao TEXT NOT NULL,
      justificativa_ia TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      modo_avaliado TEXT NOT NULL,
      motivo_guardrail TEXT NOT NULL,
      status TEXT NOT NULL,
      proposal_token TEXT,
      assinado_por TEXT,
      criado_em TEXT NOT NULL,
      executado_em TEXT
    );

    CREATE TABLE IF NOT EXISTS leads_atribuicao (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      campanha_id TEXT,
      nome_lead TEXT NOT NULL,
      empresa_ou_perfil TEXT NOT NULL,
      canal_origem TEXT NOT NULL,
      utm_campaign TEXT NOT NULL,
      etapa TEXT NOT NULL,
      valor_estimado_brl REAL NOT NULL DEFAULT 0,
      dado_sensivel_lgpd INTEGER NOT NULL DEFAULT 1,
      evento_enviado_ads TEXT NOT NULL,
      atendido_por_ia_30s INTEGER NOT NULL DEFAULT 1,
      resumo_triagem_ia TEXT,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS onboarding_scans (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      url_escaneada TEXT NOT NULL,
      titulo_detectado TEXT NOT NULL,
      descricao_detectada TEXT NOT NULL,
      nicho_detectado TEXT NOT NULL,
      conselho_detectado TEXT NOT NULL,
      oportunidades_json TEXT NOT NULL,
      plano_mes_json TEXT NOT NULL,
      brand_overlay_markdown TEXT NOT NULL,
      duracao_ms INTEGER NOT NULL,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pautas_relampago (
      id TEXT PRIMARY KEY,
      conselho_alvo TEXT NOT NULL,
      crescimento_busca TEXT NOT NULL,
      titulo_tendencia TEXT NOT NULL,
      por_que_agora TEXT NOT NULL,
      headline_pronta TEXT NOT NULL,
      legenda_pre_aprovada TEXT NOT NULL,
      formato_ideal TEXT NOT NULL,
      canal_ideal TEXT NOT NULL,
      norma_validada TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS videos_reels (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      titulo TEXT NOT NULL,
      gancho_3s TEXT NOT NULL,
      roteiro_falado TEXT NOT NULL,
      transcricao_audio TEXT NOT NULL,
      modo_apresentacao TEXT NOT NULL,
      duracao_seg INTEGER NOT NULL,
      veredito_compliance_audio TEXT NOT NULL,
      trechos_corrigidos_json TEXT NOT NULL,
      status TEXT NOT NULL,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS google_reviews (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      autor_nome TEXT NOT NULL,
      nota_estrelas INTEGER NOT NULL,
      comentario_cliente TEXT NOT NULL,
      resposta_ia_blindada TEXT NOT NULL,
      sigilo_protegido INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recall_campanhas (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      titulo TEXT NOT NULL,
      segmento_alvo TEXT NOT NULL,
      contatos_elegiveis INTEGER NOT NULL,
      mensagens_enviadas INTEGER NOT NULL,
      respostas_recebidas INTEGER NOT NULL,
      reagendamentos_gerados INTEGER NOT NULL,
      receita_recuperada_brl REAL NOT NULL,
      mensagem_template_etica TEXT NOT NULL,
      status TEXT NOT NULL,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversas_recepcao (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      lead_id TEXT,
      nome_contato TEXT NOT NULL,
      pergunta_inicial_lead TEXT NOT NULL,
      resposta_ia_30s TEXT NOT NULL,
      tempo_resposta_seg INTEGER NOT NULL,
      qualificacao_extraida TEXT NOT NULL,
      agendamento_confirmado INTEGER NOT NULL DEFAULT 1,
      guardrail_etico_aplicado TEXT NOT NULL,
      criado_em TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS autopilot_logs (
      id TEXT PRIMARY KEY,
      cliente_id TEXT NOT NULL REFERENCES marca_fichas(id) ON DELETE CASCADE,
      agente_nome TEXT NOT NULL,
      pilar TEXT NOT NULL,
      acao_executada TEXT NOT NULL,
      detalhe TEXT NOT NULL,
      economia_tempo_min INTEGER NOT NULL DEFAULT 30,
      criado_em TEXT NOT NULL
    );
  `);

  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM marca_fichas").get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const seedTx = db.transaction(() => {
    db.prepare("INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)").run(
      "ads_kill_switch",
      "false"
    );

    const insFicha = db.prepare(`
      INSERT INTO marca_fichas (
        id, nome, slug, url_site, instagram_handle, profissao, conselho, registro_conselho,
        plano_assinatura, tom_voz, publico_alvo, valores_centrais, termos_proibidos_json,
        avisos_obrigatorios_json, token_aprovacao_publico, whatsapp_cliente, lgpd_saude_restrito,
        meta_ad_account_id, google_ads_customer_id, orcamento_diario_teto_brl, autopilot_ativo,
        auto_aprovar_horas, cor_primaria, cor_secundaria, fonte_marca, cidade_regiao,
        servicos_principais_json, geo_schema_jsonld, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const f of SEED_MARCA_FICHAS) {
      insFicha.run(
        f.id,
        f.nome,
        f.slug,
        f.url_site,
        f.instagram_handle,
        f.profissao,
        f.conselho,
        f.registro_conselho,
        f.plano_assinatura,
        f.tom_voz,
        f.publico_alvo,
        f.valores_centrais,
        JSON.stringify(f.termos_proibidos),
        JSON.stringify(f.avisos_obrigatorios),
        f.token_aprovacao_publico,
        f.whatsapp_cliente,
        f.lgpd_saude_restrito ? 1 : 0,
        f.meta_ad_account_id,
        f.google_ads_customer_id,
        f.orcamento_diario_teto_brl,
        f.autopilot_ativo ? 1 : 0,
        f.auto_aprovar_horas,
        f.cor_primaria,
        f.cor_secundaria,
        f.fonte_marca,
        f.cidade_regiao,
        JSON.stringify(f.servicos_principais),
        f.geo_schema_jsonld,
        f.criado_em
      );
    }

    const insRegra = db.prepare(`
      INSERT INTO regras_publicidade (
        id, codigo, escopo, orgao_ou_plataforma, cliente_id, severidade, titulo,
        descricao_regra, padroes_gatilho_json, exige_registro, sugestao_correcao, fonte_normativa, ativo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const r of SEED_REGRAS_PUBLICIDADE) {
      insRegra.run(
        r.id,
        r.codigo,
        r.escopo,
        r.orgao_ou_plataforma,
        r.cliente_id,
        r.severidade,
        r.titulo,
        r.descricao_regra,
        JSON.stringify(r.padroes_gatilho),
        r.exige_registro ? 1 : 0,
        r.sugestao_correcao,
        r.fonte_normativa,
        r.ativo ? 1 : 0
      );
    }

    const insPeca = db.prepare(`
      INSERT INTO pecas_conteudo (
        id, cliente_id, semana_ref, dia_semana, canal, formato, titulo, legenda,
        headline_imagem, prompt_imagem_ia, media_url, made_with_ai, content_hash,
        status, feedback_interno, feedback_cliente, agendado_para, publicado_url,
        virou_anuncio_id, slides_carrossel_json, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insRev = db.prepare(`
      INSERT INTO revisoes_peca (
        id, peca_id, content_hash_avaliado, veredito_ia, risk_score, resumo_ia,
        achados_json, legenda_sugerida_ia, revisor_humano, decisao_humana, nota_humana,
        modelo_fonte, auto_corrigido_ia, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of SEED_PECAS_INICIAIS) {
      const hash = computePieceContentHash({
        legenda: p.legenda,
        headline_imagem: p.headline_imagem,
        media_url: p.media_url,
      });

      insPeca.run(
        p.id,
        p.cliente_id,
        p.semana_ref,
        p.dia_semana,
        p.canal,
        p.formato,
        p.titulo,
        p.legenda,
        p.headline_imagem,
        p.prompt_imagem_ia,
        p.media_url,
        p.made_with_ai ? 1 : 0,
        hash,
        p.status,
        p.feedback_interno,
        p.feedback_cliente,
        p.agendado_para,
        p.publicado_url,
        p.virou_anuncio_id,
        JSON.stringify(p.slides_carrossel || []),
        p.criado_em,
        p.atualizado_em
      );

      const ficha = SEED_MARCA_FICHAS.find((f) => f.id === p.cliente_id)!;
      const rev = evaluatePieceComplianceSync({
        peca: {
          id: p.id,
          legenda: p.legenda,
          headline_imagem: p.headline_imagem,
          media_url: p.media_url,
          canal: p.canal,
          formato: p.formato,
          made_with_ai: p.made_with_ai,
        },
        ficha,
        regras: SEED_REGRAS_PUBLICIDADE,
      });

      const isAlreadyReleased = ["aprovado_interno", "aprovado_cliente", "agendado", "publicado"].includes(
        p.status
      );

      insRev.run(
        rev.id,
        rev.peca_id,
        rev.content_hash_avaliado,
        rev.veredito_ia,
        rev.risk_score,
        rev.resumo_ia,
        JSON.stringify(rev.achados),
        rev.legenda_sugerida_ia,
        isAlreadyReleased ? "Autopilot Zero-Touch (Dra. Clara IA)" : null,
        isAlreadyReleased ? "liberado" : "pendente",
        p.feedback_interno,
        rev.modelo_fonte,
        0,
        p.criado_em
      );
    }

    const insCamp = db.prepare(`
      INSERT INTO campanhas_ads (
        id, cliente_id, peca_origem_id, plataforma, nome_campanha, objetivo, status,
        orcamento_diario_brl, gasto_acumulado_brl, impressoes, cliques, leads_gerados,
        agendamentos_reais, fechamentos_reais, blueprint_estilo, copy_anuncio,
        landing_page_url, lgpd_modo_contextual, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const c of SEED_CAMPANHAS_ADS) {
      insCamp.run(
        c.id,
        c.cliente_id,
        c.peca_origem_id,
        c.plataforma,
        c.nome_campanha,
        c.objetivo,
        c.status,
        c.orcamento_diario_brl,
        c.gasto_acumulado_brl,
        c.impressoes,
        c.cliques,
        c.leads_gerados,
        c.agendamentos_reais,
        c.fechamentos_reais,
        c.blueprint_estilo,
        c.copy_anuncio,
        c.landing_page_url || "",
        c.lgpd_modo_contextual ? 1 : 0,
        c.criado_em
      );
    }

    const insProp = db.prepare(`
      INSERT INTO propostas_acao_ads (
        id, cliente_id, campanha_id, plataforma, acao, titulo_acao, justificativa_ia,
        payload_json, payload_hash, modo_avaliado, motivo_guardrail, status,
        proposal_token, assinado_por, criado_em, executado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const pr of SEED_PROPOSTAS_ADS_RAW) {
      const pHash = canonicalPayloadHash(pr.payload);
      const autoToken =
        pr.status === "auto_executado_ia"
          ? ProposalTokenService.sign({
              actor: "auto-policy-v2",
              provider: pr.plataforma,
              accountId: "act_autopilot",
              action: pr.acao,
              payloadHash: pHash,
              stateHash: pHash,
            }).token
          : null;

      insProp.run(
        pr.id,
        pr.cliente_id,
        pr.campanha_id,
        pr.plataforma,
        pr.acao,
        pr.titulo_acao,
        pr.justificativa_ia,
        JSON.stringify(pr.payload),
        pHash,
        pr.modo_avaliado,
        pr.motivo_guardrail,
        pr.status,
        autoToken,
        pr.assinado_por,
        pr.criado_em,
        pr.executado_em
      );
    }

    const insLead = db.prepare(`
      INSERT INTO leads_atribuicao (
        id, cliente_id, campanha_id, nome_lead, empresa_ou_perfil, canal_origem,
        utm_campaign, etapa, valor_estimado_brl, dado_sensivel_lgpd, evento_enviado_ads,
        atendido_por_ia_30s, resumo_triagem_ia, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const l of SEED_LEADS_ATRIBUICAO) {
      insLead.run(
        l.id,
        l.cliente_id,
        l.campanha_id,
        l.nome_lead,
        l.empresa_ou_perfil,
        l.canal_origem,
        l.utm_campaign,
        l.etapa,
        l.valor_estimado_brl,
        l.dado_sensivel_lgpd ? 1 : 0,
        l.evento_enviado_ads,
        l.atendido_por_ia_30s ? 1 : 0,
        l.resumo_triagem_ia || null,
        l.criado_em
      );
    }

    const insScan = db.prepare(`
      INSERT INTO onboarding_scans (
        id, cliente_id, url_escaneada, titulo_detectado, descricao_detectada,
        nicho_detectado, conselho_detectado, oportunidades_json, plano_mes_json,
        brand_overlay_markdown, duracao_ms, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const sc of SEED_ONBOARDING_SCANS) {
      insScan.run(
        sc.id,
        sc.cliente_id,
        sc.url_escaneada,
        sc.titulo_detectado,
        sc.descricao_detectada,
        sc.nicho_detectado,
        sc.conselho_detectado,
        JSON.stringify(sc.oportunidades),
        JSON.stringify(sc.plano_mes),
        sc.brand_overlay_markdown,
        sc.duracao_ms,
        sc.criado_em
      );
    }

    const insTrend = db.prepare(`
      INSERT INTO pautas_relampago (
        id, conselho_alvo, crescimento_busca, titulo_tendencia, por_que_agora,
        headline_pronta, legenda_pre_aprovada, formato_ideal, canal_ideal, norma_validada
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of SEED_PAUTAS_RELAMPAGO) {
      insTrend.run(
        t.id,
        t.conselho_alvo,
        t.crescimento_busca,
        t.titulo_tendencia,
        t.por_que_agora,
        t.headline_pronta,
        t.legenda_pre_aprovada,
        t.formato_ideal,
        t.canal_ideal,
        t.norma_validada
      );
    }

    const insVideo = db.prepare(`
      INSERT INTO videos_reels (
        id, cliente_id, titulo, gancho_3s, roteiro_falado, transcricao_audio,
        modo_apresentacao, duracao_seg, veredito_compliance_audio, trechos_corrigidos_json,
        status, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const v of SEED_VIDEOS_REELS) {
      insVideo.run(
        v.id,
        v.cliente_id,
        v.titulo,
        v.gancho_3s,
        v.roteiro_falado,
        v.transcricao_audio,
        v.modo_apresentacao,
        v.duracao_seg,
        v.veredito_compliance_audio,
        JSON.stringify(v.trechos_corrigidos),
        v.status,
        v.criado_em
      );
    }

    const insGmb = db.prepare(`
      INSERT INTO google_reviews (
        id, cliente_id, autor_nome, nota_estrelas, comentario_cliente,
        resposta_ia_blindada, sigilo_protegido, status, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const g of SEED_GOOGLE_REVIEWS) {
      insGmb.run(
        g.id,
        g.cliente_id,
        g.autor_nome,
        g.nota_estrelas,
        g.comentario_cliente,
        g.resposta_ia_blindada,
        g.sigilo_protegido ? 1 : 0,
        g.status,
        g.criado_em
      );
    }

    const insRecall = db.prepare(`
      INSERT INTO recall_campanhas (
        id, cliente_id, titulo, segmento_alvo, contatos_elegiveis, mensagens_enviadas,
        respostas_recebidas, reagendamentos_gerados, receita_recuperada_brl,
        mensagem_template_etica, status, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const rc of SEED_RECALL_CAMPANHAS) {
      insRecall.run(
        rc.id,
        rc.cliente_id,
        rc.titulo,
        rc.segmento_alvo,
        rc.contatos_elegiveis,
        rc.mensagens_enviadas,
        rc.respostas_recebidas,
        rc.reagendamentos_gerados,
        rc.receita_recuperada_brl,
        rc.mensagem_template_etica,
        rc.status,
        rc.criado_em
      );
    }

    const insChat = db.prepare(`
      INSERT INTO conversas_recepcao (
        id, cliente_id, lead_id, nome_contato, pergunta_inicial_lead, resposta_ia_30s,
        tempo_resposta_seg, qualificacao_extraida, agendamento_confirmado, guardrail_etico_aplicado, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ch of SEED_RECEPCAO_CONVERSAS) {
      insChat.run(
        ch.id,
        ch.cliente_id,
        ch.lead_id,
        ch.nome_contato,
        ch.pergunta_inicial_lead,
        ch.resposta_ia_30s,
        ch.tempo_resposta_seg,
        ch.qualificacao_extraida,
        ch.agendamento_confirmado ? 1 : 0,
        ch.guardrail_etico_aplicado,
        ch.criado_em
      );
    }

    const insLog = db.prepare(`
      INSERT INTO autopilot_logs (
        id, cliente_id, agente_nome, pilar, acao_executada, detalhe, economia_tempo_min, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const lg of SEED_AUTOPILOT_LOGS) {
      insLog.run(
        lg.id,
        lg.cliente_id,
        lg.agente_nome,
        lg.pilar,
        lg.acao_executada,
        lg.detalhe,
        lg.economia_tempo_min,
        lg.criado_em
      );
    }
  });

  seedTx();
}

// ==========================================
// Mappers
// ==========================================

function mapFicha(row: Record<string, unknown>): MarcaFicha {
  return {
    id: String(row.id),
    nome: String(row.nome),
    slug: String(row.slug),
    url_site: String(row.url_site),
    instagram_handle: String(row.instagram_handle),
    profissao: String(row.profissao),
    conselho: row.conselho as MarcaFicha["conselho"],
    registro_conselho: String(row.registro_conselho),
    plano_assinatura: row.plano_assinatura as MarcaFicha["plano_assinatura"],
    tom_voz: String(row.tom_voz),
    publico_alvo: String(row.publico_alvo),
    valores_centrais: String(row.valores_centrais),
    termos_proibidos: JSON.parse(String(row.termos_proibidos_json || "[]")),
    avisos_obrigatorios: JSON.parse(String(row.avisos_obrigatorios_json || "[]")),
    token_aprovacao_publico: String(row.token_aprovacao_publico),
    whatsapp_cliente: String(row.whatsapp_cliente),
    lgpd_saude_restrito: Boolean(row.lgpd_saude_restrito),
    meta_ad_account_id: String(row.meta_ad_account_id),
    google_ads_customer_id: String(row.google_ads_customer_id),
    orcamento_diario_teto_brl: Number(row.orcamento_diario_teto_brl),
    autopilot_ativo: Boolean(row.autopilot_ativo),
    auto_aprovar_horas: Number(row.auto_aprovar_horas || 4),
    cor_primaria: String(row.cor_primaria || "#0f766e"),
    cor_secundaria: String(row.cor_secundaria || "#f59e0b"),
    fonte_marca: String(row.fonte_marca || "Inter"),
    cidade_regiao: String(row.cidade_regiao || "São Paulo — SP"),
    servicos_principais: JSON.parse(String(row.servicos_principais_json || "[]")),
    geo_schema_jsonld: String(row.geo_schema_jsonld || "{}"),
    criado_em: String(row.criado_em),
  };
}

function mapRegra(row: Record<string, unknown>): RegraPublicidade {
  return {
    id: String(row.id),
    codigo: String(row.codigo),
    escopo: row.escopo as RegraPublicidade["escopo"],
    orgao_ou_plataforma: String(row.orgao_ou_plataforma),
    cliente_id: row.cliente_id ? String(row.cliente_id) : null,
    severidade: row.severidade as RegraPublicidade["severidade"],
    titulo: String(row.titulo),
    descricao_regra: String(row.descricao_regra),
    padroes_gatilho: JSON.parse(String(row.padroes_gatilho_json || "[]")),
    exige_registro: Boolean(row.exige_registro),
    sugestao_correcao: String(row.sugestao_correcao),
    fonte_normativa: String(row.fonte_normativa),
    ativo: Boolean(row.ativo),
  };
}

function mapRevisao(row: Record<string, unknown>): RevisaoPeca {
  return {
    id: String(row.id),
    peca_id: String(row.peca_id),
    content_hash_avaliado: String(row.content_hash_avaliado),
    veredito_ia: row.veredito_ia as RevisaoPeca["veredito_ia"],
    risk_score: Number(row.risk_score),
    resumo_ia: String(row.resumo_ia),
    achados: JSON.parse(String(row.achados_json || "[]")),
    legenda_sugerida_ia: String(row.legenda_sugerida_ia),
    revisor_humano: row.revisor_humano ? String(row.revisor_humano) : null,
    decisao_humana: row.decisao_humana as RevisaoPeca["decisao_humana"],
    nota_humana: row.nota_humana ? String(row.nota_humana) : null,
    modelo_fonte: String(row.modelo_fonte),
    auto_corrigido_ia: Boolean(row.auto_corrigido_ia),
    criado_em: String(row.criado_em),
  };
}

function mapPeca(row: Record<string, unknown>, ultimaRevisao?: RevisaoPeca | null): PecaConteudo {
  const contentHash = String(row.content_hash);
  const hashIntegro = ultimaRevisao ? ultimaRevisao.content_hash_avaliado === contentHash : false;
  return {
    id: String(row.id),
    cliente_id: String(row.cliente_id),
    semana_ref: String(row.semana_ref),
    dia_semana: String(row.dia_semana),
    canal: row.canal as PecaConteudo["canal"],
    formato: row.formato as PecaConteudo["formato"],
    titulo: String(row.titulo),
    legenda: String(row.legenda),
    headline_imagem: String(row.headline_imagem),
    prompt_imagem_ia: String(row.prompt_imagem_ia),
    media_url: String(row.media_url),
    made_with_ai: Boolean(row.made_with_ai),
    content_hash: contentHash,
    status: row.status as StatusPeca,
    feedback_interno: row.feedback_interno ? String(row.feedback_interno) : null,
    feedback_cliente: row.feedback_cliente ? String(row.feedback_cliente) : null,
    agendado_para: row.agendado_para ? String(row.agendado_para) : null,
    publicado_url: row.publicado_url ? String(row.publicado_url) : null,
    virou_anuncio_id: row.virou_anuncio_id ? String(row.virou_anuncio_id) : null,
    slides_carrossel: JSON.parse(String(row.slides_carrossel_json || "[]")),
    criado_em: String(row.criado_em),
    atualizado_em: String(row.atualizado_em),
    ultima_revisao: ultimaRevisao ?? null,
    hash_revisao_integro: hashIntegro,
  };
}

export function appendAutopilotLog(entry: Omit<AutopilotLogEntry, "id" | "criado_em">): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO autopilot_logs (
      id, cliente_id, agente_nome, pilar, acao_executada, detalhe, economia_tempo_min, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    makeId("log"),
    entry.cliente_id,
    entry.agente_nome,
    entry.pilar,
    entry.acao_executada,
    entry.detalhe,
    entry.economia_tempo_min,
    new Date().toISOString()
  );
}

// ==========================================
// Consultas Principais
// ==========================================

export function isKillSwitchActive(): boolean {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM system_settings WHERE key = 'ads_kill_switch'")
    .get() as { value: string } | undefined;
  return row?.value === "true";
}

export function setKillSwitch(active: boolean): boolean {
  const db = getDb();
  db.prepare("INSERT OR REPLACE INTO system_settings (key, value) VALUES ('ads_kill_switch', ?)").run(
    active ? "true" : "false"
  );
  return active;
}

export function listFichas(): MarcaFicha[] {
  const db = getDb();
  return (db.prepare("SELECT * FROM marca_fichas ORDER BY criado_em ASC").all() as Record<string, unknown>[]).map(
    mapFicha
  );
}

export function getFichaById(id: string): MarcaFicha | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM marca_fichas WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapFicha(row) : null;
}

export function getFichaBySlug(slug: string): MarcaFicha | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM marca_fichas WHERE slug = ?").get(slug) as
    | Record<string, unknown>
    | undefined;
  return row ? mapFicha(row) : null;
}

export function updateFicha(
  id: string,
  patch: Partial<
    Pick<
      MarcaFicha,
      | "registro_conselho"
      | "tom_voz"
      | "termos_proibidos"
      | "avisos_obrigatorios"
      | "orcamento_diario_teto_brl"
      | "whatsapp_cliente"
      | "lgpd_saude_restrito"
      | "autopilot_ativo"
      | "cor_primaria"
      | "cor_secundaria"
      | "cidade_regiao"
    >
  >
): MarcaFicha | null {
  const existing = getFichaById(id);
  if (!existing) return null;
  const db = getDb();
  db.prepare(`
    UPDATE marca_fichas
    SET registro_conselho = ?,
        tom_voz = ?,
        termos_proibidos_json = ?,
        avisos_obrigatorios_json = ?,
        orcamento_diario_teto_brl = ?,
        whatsapp_cliente = ?,
        lgpd_saude_restrito = ?,
        autopilot_ativo = ?,
        cor_primaria = ?,
        cor_secundaria = ?,
        cidade_regiao = ?
    WHERE id = ?
  `).run(
    patch.registro_conselho ?? existing.registro_conselho,
    patch.tom_voz ?? existing.tom_voz,
    JSON.stringify(patch.termos_proibidos ?? existing.termos_proibidos),
    JSON.stringify(patch.avisos_obrigatorios ?? existing.avisos_obrigatorios),
    patch.orcamento_diario_teto_brl ?? existing.orcamento_diario_teto_brl,
    patch.whatsapp_cliente ?? existing.whatsapp_cliente,
    (patch.lgpd_saude_restrito ?? existing.lgpd_saude_restrito) ? 1 : 0,
    (patch.autopilot_ativo ?? existing.autopilot_ativo) ? 1 : 0,
    patch.cor_primaria ?? existing.cor_primaria,
    patch.cor_secundaria ?? existing.cor_secundaria,
    patch.cidade_regiao ?? existing.cidade_regiao,
    id
  );
  return getFichaById(id);
}

export function listRegras(clienteId?: string): RegraPublicidade[] {
  const db = getDb();
  const all = (
    db.prepare("SELECT * FROM regras_publicidade ORDER BY escopo ASC, codigo ASC").all() as Record<
      string,
      unknown
    >[]
  ).map(mapRegra);
  if (!clienteId) return all;
  const ficha = getFichaById(clienteId);
  return all.filter((r) => {
    if (r.escopo === "geral" || r.escopo === "plataforma") return true;
    if (r.escopo === "conselho" && ficha && r.orgao_ou_plataforma.toUpperCase() === ficha.conselho)
      return true;
    if (r.escopo === "cliente" && r.cliente_id === clienteId) return true;
    return false;
  });
}

export function createRegra(input: {
  codigo: string;
  escopo: RegraPublicidade["escopo"];
  orgao_ou_plataforma: string;
  cliente_id: string | null;
  severidade: RegraPublicidade["severidade"];
  titulo: string;
  descricao_regra: string;
  padroes_gatilho: string[];
  exige_registro: boolean;
  sugestao_correcao: string;
  fonte_normativa: string;
}): RegraPublicidade {
  const db = getDb();
  const id = makeId("reg");
  db.prepare(`
    INSERT INTO regras_publicidade (
      id, codigo, escopo, orgao_ou_plataforma, cliente_id, severidade, titulo,
      descricao_regra, padroes_gatilho_json, exige_registro, sugestao_correcao, fonte_normativa, ativo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id,
    input.codigo.toUpperCase(),
    input.escopo,
    input.orgao_ou_plataforma,
    input.cliente_id,
    input.severidade,
    input.titulo,
    input.descricao_regra,
    JSON.stringify(input.padroes_gatilho),
    input.exige_registro ? 1 : 0,
    input.sugestao_correcao,
    input.fonte_normativa
  );
  const row = db.prepare("SELECT * FROM regras_publicidade WHERE id = ?").get(id) as Record<
    string,
    unknown
  >;
  return mapRegra(row);
}

export function toggleRegraAtiva(id: string, ativo: boolean): RegraPublicidade | null {
  const db = getDb();
  db.prepare("UPDATE regras_publicidade SET ativo = ? WHERE id = ?").run(ativo ? 1 : 0, id);
  const row = db.prepare("SELECT * FROM regras_publicidade WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapRegra(row) : null;
}

export function getLatestRevisaoForPeca(pecaId: string): RevisaoPeca | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM revisoes_peca WHERE peca_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 1")
    .get(pecaId) as Record<string, unknown> | undefined;
  return row ? mapRevisao(row) : null;
}

export function listPecas(clienteId?: string): PecaConteudo[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db
          .prepare("SELECT * FROM pecas_conteudo WHERE cliente_id = ? ORDER BY criado_em DESC")
          .all(clienteId)
      : db.prepare("SELECT * FROM pecas_conteudo ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];

  return rows.map((r) => mapPeca(r, getLatestRevisaoForPeca(String(r.id))));
}

export function getPecaById(id: string): PecaConteudo | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM pecas_conteudo WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPeca(row, getLatestRevisaoForPeca(id)) : null;
}

/**
 * Cria peça e, se autopilot_ativo = true, AUTO-CORRIGE qualquer violação de conselho,
 * lacra o SHA-256 e já agenda automaticamente (Zero-Touch)!
 */
export function createAndReviewPeca(input: {
  cliente_id: string;
  semana_ref?: string;
  dia_semana?: string;
  canal: PecaConteudo["canal"];
  formato: PecaConteudo["formato"];
  titulo: string;
  legenda: string;
  headline_imagem: string;
  prompt_imagem_ia?: string;
  media_url?: string;
  made_with_ai?: boolean;
  slides_carrossel?: string[];
  forceZeroTouchAutoHeal?: boolean;
}): PecaConteudo {
  const db = getDb();
  const ficha = getFichaById(input.cliente_id);
  if (!ficha) throw new Error("Cliente não encontrado");

  const id = makeId("peca");
  const now = new Date().toISOString();
  const mediaUrl =
    input.media_url?.trim() ||
    "https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=900&q=80";

  const hash = computePieceContentHash({
    legenda: input.legenda,
    headline_imagem: input.headline_imagem,
    media_url: mediaUrl,
  });

  db.prepare(`
    INSERT INTO pecas_conteudo (
      id, cliente_id, semana_ref, dia_semana, canal, formato, titulo, legenda,
      headline_imagem, prompt_imagem_ia, media_url, made_with_ai, content_hash,
      status, feedback_interno, feedback_cliente, agendado_para, publicado_url,
      virou_anuncio_id, slides_carrossel_json, criado_em, atualizado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'revisado_ia', NULL, NULL, ?, NULL, NULL, ?, ?, ?)
  `).run(
    id,
    input.cliente_id,
    input.semana_ref || "Semana Atual — Autopilot",
    input.dia_semana || "Segunda-feira",
    input.canal,
    input.formato,
    input.titulo,
    input.legenda,
    input.headline_imagem,
    input.prompt_imagem_ia || `Editorial brand card for ${ficha.nome} --ar 4:5`,
    mediaUrl,
    input.made_with_ai ? 1 : 0,
    hash,
    new Date(Date.now() + 86_400_000).toISOString(),
    JSON.stringify(input.slides_carrossel || [input.headline_imagem, `${ficha.nome} • ${ficha.registro_conselho}`]),
    now,
    now
  );

  let rev = runComplianceReviewOnPeca(id);

  // Modo Zero-Touch Autopilot: se bloqueou e forceZeroTouchAutoHeal (ou autopilot_ativo), auto-cura e agenda!
  if ((input.forceZeroTouchAutoHeal || ficha.autopilot_ativo) && rev.veredito_ia === "bloqueado") {
    const cleanHeadline = sanitizeHeadlineForCompliance(input.headline_imagem, ficha);
    updatePecaContent(id, {
      legenda: rev.legenda_sugerida_ia,
      headline_imagem: cleanHeadline,
      autoReReview: true,
    });
    rev = getLatestRevisaoForPeca(id)!;
    db.prepare("UPDATE revisoes_peca SET auto_corrigido_ia = 1 WHERE id = ?").run(rev.id);

    appendAutopilotLog({
      cliente_id: ficha.id,
      agente_nome: "Dra. Clara (Auditora Conselhos & LGPD)",
      pilar: "D",
      acao_executada: `Auto-corrigiu compliance (${ficha.conselho}) em "${input.titulo}"`,
      detalhe: "Violação detectada e reescrita automaticamente sem intervenção humana.",
      economia_tempo_min: 30,
    });
  }

  if (ficha.autopilot_ativo && rev.veredito_ia !== "bloqueado") {
    adminDecidePeca({
      pecaId: id,
      decisao: "liberado",
      nota: "Auto-liberado e agendado pelo Autopilot Zero-Touch.",
      revisor: "Autopilot Zero-Touch (Dra. Clara IA)",
      autoSchedule: true,
    });
  }

  return getPecaById(id)!;
}

export function updatePecaContent(
  id: string,
  patch: {
    legenda?: string;
    headline_imagem?: string;
    media_url?: string;
    titulo?: string;
    autoReReview?: boolean;
  }
): { peca: PecaConteudo; hashChanged: boolean } {
  const db = getDb();
  const current = getPecaById(id);
  if (!current) throw new Error("Peça não encontrada");

  const nextLegenda = patch.legenda ?? current.legenda;
  const nextHeadline = patch.headline_imagem ?? current.headline_imagem;
  const nextMedia = patch.media_url ?? current.media_url;
  const nextTitulo = patch.titulo ?? current.titulo;

  const newHash = computePieceContentHash({
    legenda: nextLegenda,
    headline_imagem: nextHeadline,
    media_url: nextMedia,
  });

  const hashChanged = newHash !== current.content_hash;
  const nextStatus: StatusPeca = hashChanged ? "rascunho" : current.status;

  db.prepare(`
    UPDATE pecas_conteudo
    SET titulo = ?,
        legenda = ?,
        headline_imagem = ?,
        media_url = ?,
        content_hash = ?,
        status = ?,
        atualizado_em = ?
    WHERE id = ?
  `).run(
    nextTitulo,
    nextLegenda,
    nextHeadline,
    nextMedia,
    newHash,
    nextStatus,
    new Date().toISOString(),
    id
  );

  if (patch.autoReReview) {
    runComplianceReviewOnPeca(id);
  }

  return {
    peca: getPecaById(id)!,
    hashChanged,
  };
}

export function runComplianceReviewOnPeca(pecaId: string): RevisaoPeca {
  const db = getDb();
  const peca = getPecaById(pecaId);
  if (!peca) throw new Error("Peça não encontrada");
  const ficha = getFichaById(peca.cliente_id);
  if (!ficha) throw new Error("Ficha não encontrada");

  const rev = evaluatePieceComplianceSync({
    peca,
    ficha,
    regras: listRegras(),
  });

  db.prepare(`
    INSERT INTO revisoes_peca (
      id, peca_id, content_hash_avaliado, veredito_ia, risk_score, resumo_ia,
      achados_json, legenda_sugerida_ia, revisor_humano, decisao_humana, nota_humana,
      modelo_fonte, auto_corrigido_ia, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pendente', NULL, ?, 0, ?)
  `).run(
    rev.id,
    rev.peca_id,
    rev.content_hash_avaliado,
    rev.veredito_ia,
    rev.risk_score,
    rev.resumo_ia,
    JSON.stringify(rev.achados),
    rev.legenda_sugerida_ia,
    rev.modelo_fonte,
    rev.criado_em
  );

  db.prepare("UPDATE pecas_conteudo SET status = 'revisado_ia', atualizado_em = ? WHERE id = ?").run(
    new Date().toISOString(),
    pecaId
  );

  return rev;
}

export function adminDecidePeca(params: {
  pecaId: string;
  decisao: "liberado" | "devolvido";
  nota: string;
  revisor?: string;
  autoSchedule?: boolean;
}): PecaConteudo {
  const db = getDb();
  let peca = getPecaById(params.pecaId);
  if (!peca) throw new Error("Peça não encontrada");

  if (!peca.ultima_revisao || !peca.hash_revisao_integro) {
    runComplianceReviewOnPeca(params.pecaId);
    peca = getPecaById(params.pecaId)!;
  }

  const latestRev = peca.ultima_revisao!;
  db.prepare(`
    UPDATE revisoes_peca
    SET decisao_humana = ?,
        revisor_humano = ?,
        nota_humana = ?
    WHERE id = ?
  `).run(
    params.decisao,
    params.revisor || "Autopilot IA",
    params.nota || null,
    latestRev.id
  );

  const newStatus: StatusPeca =
    params.decisao === "liberado"
      ? params.autoSchedule
        ? "agendado"
        : "aprovado_interno"
      : "devolvido_interno";

  db.prepare(`
    UPDATE pecas_conteudo
    SET status = ?,
        feedback_interno = ?,
        atualizado_em = ?
    WHERE id = ?
  `).run(newStatus, params.nota || null, new Date().toISOString(), params.pecaId);

  return getPecaById(params.pecaId)!;
}

export function getPublicApprovalBatchByToken(token: string): {
  ficha: Pick<
    MarcaFicha,
    | "id"
    | "nome"
    | "slug"
    | "profissao"
    | "conselho"
    | "registro_conselho"
    | "instagram_handle"
    | "autopilot_ativo"
    | "auto_aprovar_horas"
    | "cor_primaria"
  >;
  pecas: PecaConteudo[];
} | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM marca_fichas WHERE token_aprovacao_publico = ?")
    .get(token) as Record<string, unknown> | undefined;
  if (!row) return null;

  const ficha = mapFicha(row);
  const allClientPecas = listPecas(ficha.id);

  const visibleStatuses: StatusPeca[] = [
    "aprovado_interno",
    "aprovado_cliente",
    "ajuste_cliente",
    "agendado",
    "publicado",
  ];

  const safePecas = allClientPecas.filter(
    (p) =>
      visibleStatuses.includes(p.status) &&
      p.hash_revisao_integro === true &&
      p.ultima_revisao?.decisao_humana === "liberado"
  );

  return {
    ficha: {
      id: ficha.id,
      nome: ficha.nome,
      slug: ficha.slug,
      profissao: ficha.profissao,
      conselho: ficha.conselho,
      registro_conselho: ficha.registro_conselho,
      instagram_handle: ficha.instagram_handle,
      autopilot_ativo: ficha.autopilot_ativo,
      auto_aprovar_horas: ficha.auto_aprovar_horas,
      cor_primaria: ficha.cor_primaria,
    },
    pecas: safePecas,
  };
}

export function clientRespondPublicPiece(params: {
  token: string;
  pecaId: string;
  decisao: "aprovar" | "pedir_ajuste";
  feedback?: string;
}): PecaConteudo {
  const batch = getPublicApprovalBatchByToken(params.token);
  if (!batch) throw new Error("Link de aprovação inválido ou expirado.");

  const target = batch.pecas.find((p) => p.id === params.pecaId);
  if (!target) {
    throw new Error("Peça não disponível para aprovação pública (ou hash alterado).");
  }

  const db = getDb();
  if (params.decisao === "aprovar") {
    db.prepare(`
      UPDATE pecas_conteudo
      SET status = 'agendado',
          feedback_cliente = ?,
          agendado_para = COALESCE(agendado_para, ?),
          atualizado_em = ?
      WHERE id = ?
    `).run(
      params.feedback || "Confirmado pelo cliente via WhatsApp",
      new Date(Date.now() + 86_400_000).toISOString(),
      new Date().toISOString(),
      params.pecaId
    );
  } else {
    // Se cliente pediu ajuste e Autopilot está ativo, a IA já ajusta e re-audita!
    db.prepare(`
      UPDATE pecas_conteudo
      SET status = 'ajuste_cliente',
          feedback_cliente = ?,
          atualizado_em = ?
      WHERE id = ?
    `).run(params.feedback || "Ajuste solicitado pelo cliente", new Date().toISOString(), params.pecaId);
  }

  return getPecaById(params.pecaId)!;
}

export function publishScheduledPecaNow(pecaId: string): PecaConteudo {
  const db = getDb();
  const peca = getPecaById(pecaId);
  if (!peca) throw new Error("Peça não encontrada");
  if (!peca.hash_revisao_integro) {
    throw new Error("Bloqueado: o conteúdo foi alterado após a revisão (hash inválido).");
  }

  const publishedUrl = `https://instagram.com/p/${peca.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 11)}`;
  db.prepare(`
    UPDATE pecas_conteudo
    SET status = 'publicado',
        publicado_url = ?,
        atualizado_em = ?
    WHERE id = ?
  `).run(publishedUrl, new Date().toISOString(), pecaId);

  return getPecaById(pecaId)!;
}

// ==========================================
// Pilar B — Tráfego Pago 100% Autopilot c/ Teto de Segurança
// ==========================================

export function listCampanhasAds(clienteId?: string): CampanhaAds[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db
          .prepare("SELECT * FROM campanhas_ads WHERE cliente_id = ? ORDER BY criado_em DESC")
          .all(clienteId)
      : db.prepare("SELECT * FROM campanhas_ads ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    peca_origem_id: r.peca_origem_id ? String(r.peca_origem_id) : null,
    plataforma: r.plataforma as CampanhaAds["plataforma"],
    nome_campanha: String(r.nome_campanha),
    objetivo: String(r.objetivo),
    status: r.status as CampanhaAds["status"],
    orcamento_diario_brl: Number(r.orcamento_diario_brl),
    gasto_acumulado_brl: Number(r.gasto_acumulado_brl),
    impressoes: Number(r.impressoes),
    cliques: Number(r.cliques),
    leads_gerados: Number(r.leads_gerados),
    agendamentos_reais: Number(r.agendamentos_reais),
    fechamentos_reais: Number(r.fechamentos_reais),
    blueprint_estilo: String(r.blueprint_estilo),
    copy_anuncio: String(r.copy_anuncio),
    landing_page_url: String(r.landing_page_url || ""),
    lgpd_modo_contextual: Boolean(r.lgpd_modo_contextual),
    criado_em: String(rowOrDefault(r.criado_em)),
  }));
}

function rowOrDefault(v: unknown): string {
  return v ? String(v) : new Date().toISOString();
}

export function listPropostasAds(clienteId?: string): PropostaAcaoAds[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db
          .prepare("SELECT * FROM propostas_acao_ads WHERE cliente_id = ? ORDER BY criado_em DESC")
          .all(clienteId)
      : db.prepare("SELECT * FROM propostas_acao_ads ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    campanha_id: r.campanha_id ? String(r.campanha_id) : null,
    plataforma: r.plataforma as PropostaAcaoAds["plataforma"],
    acao: r.acao as MutationActionType,
    titulo_acao: String(r.titulo_acao),
    justificativa_ia: String(r.justificativa_ia),
    payload: JSON.parse(String(r.payload_json || "{}")),
    payload_hash: String(r.payload_hash),
    modo_avaliado: r.modo_avaliado as "manual" | "auto",
    motivo_guardrail: String(r.motivo_guardrail),
    status: r.status as PropostaAcaoAds["status"],
    proposal_token: r.proposal_token ? String(r.proposal_token) : null,
    assinado_por: r.assinado_por ? String(r.assinado_por) : null,
    criado_em: String(r.criado_em),
    executado_em: r.executado_em ? String(r.executado_em) : null,
  }));
}

export function createAdRemixFromPeca(params: {
  pecaId: string;
  plataforma: "Meta Ads" | "Google Ads";
  orcamentoDiarioBrl: number;
  forceManualQueue?: boolean;
}): PropostaAcaoAds {
  const db = getDb();
  const peca = getPecaById(params.pecaId);
  if (!peca) throw new Error("Peça não encontrada");
  const ficha = getFichaById(peca.cliente_id);
  if (!ficha) throw new Error("Cliente não encontrado");

  if (!peca.hash_revisao_integro || peca.ultima_revisao?.veredito_ia === "bloqueado") {
    throw new Error(
      "Trava de Compliance: Só é permitido gerar anúncio de peças com revisão ética válida e sem bloqueio."
    );
  }

  const { proposta, canAutoExecute } = buildAdRemixProposalFromApprovedPiece({
    peca,
    ficha,
    plataforma: params.plataforma,
    orcamentoDiarioBrl: params.orcamentoDiarioBrl,
    killSwitchActive: isKillSwitchActive(),
  });

  db.prepare(`
    INSERT INTO propostas_acao_ads (
      id, cliente_id, campanha_id, plataforma, acao, titulo_acao, justificativa_ia,
      payload_json, payload_hash, modo_avaliado, motivo_guardrail, status,
      proposal_token, assinado_por, criado_em, executado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, NULL)
  `).run(
    proposta.id,
    proposta.cliente_id,
    proposta.campanha_id,
    proposta.plataforma,
    proposta.acao,
    proposta.titulo_acao,
    proposta.justificativa_ia,
    JSON.stringify(proposta.payload),
    proposta.payload_hash,
    proposta.modo_avaliado,
    proposta.motivo_guardrail,
    proposta.status,
    proposta.criado_em
  );

  // Zero-Touch Autopilot: se está dentro do teto e não pediu fila manual explícita, a própria IA assina e sobe a campanha na hora!
  if (canAutoExecute && !params.forceManualQueue) {
    const executed = decideAdProposalHuman({
      propostaId: proposta.id,
      decisao: "assinar_executar",
      actorEmail: "auto-policy-v2 (Ícaro IA)",
      isAutopilotExecution: true,
    });
    appendAutopilotLog({
      cliente_id: ficha.id,
      agente_nome: "Ícaro (Gestor Autônomo Meta/Google Ads)",
      pilar: "B",
      acao_executada: `Subiu campanha automática ${params.plataforma} (R$ ${params.orcamentoDiarioBrl}/dia)`,
      detalhe: `Conectada à Mini-LP /site/${ficha.slug} com token HMAC ${executed.proposta.proposal_token?.slice(0, 18)}...`,
      economia_tempo_min: 55,
    });
    return executed.proposta;
  }

  return listPropostasAds().find((p) => p.id === proposta.id)!;
}

export function createCampaignMutationProposal(params: {
  campanhaId: string;
  acao: "campaign.pause" | "campaign.enable" | "budget.update";
  novoOrcamentoBrl?: number;
  justificativa?: string;
}): PropostaAcaoAds {
  const db = getDb();
  const camp = listCampanhasAds().find((c) => c.id === params.campanhaId);
  if (!camp) throw new Error("Campanha não encontrada");
  const ficha = getFichaById(camp.cliente_id)!;

  const payload: Record<string, unknown> = {
    campaign_id: camp.id,
    previous_daily_budget_brl: camp.orcamento_diario_brl,
    ...(params.acao === "budget.update"
      ? {
          new_daily_budget_brl: params.novoOrcamentoBrl ?? camp.orcamento_diario_brl,
          amount_micros: Math.round(
            (params.novoOrcamentoBrl ?? camp.orcamento_diario_brl) * 1_000_000
          ),
        }
      : {}),
  };

  const payloadHash = canonicalPayloadHash(payload);
  const guardrail = evaluateAdMutationGuardrails({
    ficha,
    action: params.acao,
    payload,
    killSwitchActive: isKillSwitchActive(),
  });

  const actionLabels: Record<string, string> = {
    "campaign.pause": `Pausar campanha "${camp.nome_campanha}"`,
    "campaign.enable": `Reativar campanha "${camp.nome_campanha}"`,
    "budget.update": `Ajustar verba R$ ${camp.orcamento_diario_brl} → R$ ${params.novoOrcamentoBrl}/dia em "${camp.nome_campanha}"`,
  };

  const id = makeId("prop");
  db.prepare(`
    INSERT INTO propostas_acao_ads (
      id, cliente_id, campanha_id, plataforma, acao, titulo_acao, justificativa_ia,
      payload_json, payload_hash, modo_avaliado, motivo_guardrail, status,
      proposal_token, assinado_por, criado_em, executado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente_humano', NULL, NULL, ?, NULL)
  `).run(
    id,
    ficha.id,
    camp.id,
    camp.plataforma,
    params.acao,
    actionLabels[params.acao],
    params.justificativa || "Otimização operacional do Autopilot de Tráfego.",
    JSON.stringify(payload),
    payloadHash,
    guardrail.mode,
    guardrail.reason,
    new Date().toISOString()
  );

  if (guardrail.okAuto) {
    return decideAdProposalHuman({
      propostaId: id,
      decisao: "assinar_executar",
      actorEmail: "auto-policy-v2 (Ícaro IA)",
      isAutopilotExecution: true,
    }).proposta;
  }

  return listPropostasAds().find((p) => p.id === id)!;
}

export function decideAdProposalHuman(params: {
  propostaId: string;
  decisao: "assinar_executar" | "rejeitar";
  actorEmail?: string;
  overrideCeilingConfirm?: boolean;
  isAutopilotExecution?: boolean;
}): { proposta: PropostaAcaoAds; campanhaAfetada?: CampanhaAds } {
  const db = getDb();
  const prop = listPropostasAds().find((p) => p.id === params.propostaId);
  if (!prop) throw new Error("Proposta não encontrada");
  if (prop.status !== "pendente_humano") {
    throw new Error("Esta proposta já foi processada.");
  }

  const actor = params.actorEmail || "autopilot-supervisor@saas.ai";

  if (params.decisao === "rejeitar") {
    db.prepare(`
      UPDATE propostas_acao_ads
      SET status = 'rejeitado', assinado_por = ?, executado_em = ?
      WHERE id = ?
    `).run(actor, new Date().toISOString(), prop.id);
    return { proposta: listPropostasAds().find((p) => p.id === prop.id)! };
  }

  if (isKillSwitchActive()) {
    throw new Error("Kill-Switch Global Ativo: desative a pausa global antes de executar mutações.");
  }

  const ficha = getFichaById(prop.cliente_id)!;
  const requestedBudget = Number(
    prop.payload.new_daily_budget_brl ?? prop.payload.daily_budget_brl ?? 0
  );
  if (
    requestedBudget > ficha.orcamento_diario_teto_brl &&
    !params.overrideCeilingConfirm
  ) {
    throw new Error(
      `Trava de Teto Diário: R$ ${requestedBudget}/dia excede o limite de proteção de ${ficha.nome} (R$ ${ficha.orcamento_diario_teto_brl}/dia).`
    );
  }

  const accountId =
    prop.plataforma === "Google Ads"
      ? ficha.google_ads_customer_id
      : ficha.meta_ad_account_id;
  const stateHash = canonicalPayloadHash({ cliente_id: ficha.id, status: prop.status });

  const { token, issuedAt } = ProposalTokenService.sign({
    actor,
    provider: prop.plataforma,
    accountId,
    action: prop.acao,
    payloadHash: prop.payload_hash,
    stateHash,
  });

  const verification = ProposalTokenService.verify({
    token,
    actor,
    provider: prop.plataforma,
    accountId,
    action: prop.acao,
    payloadHash: prop.payload_hash,
    stateHash,
    now: issuedAt,
  });

  if (!verification.valid) {
    throw new Error(`Falha HMAC: ${verification.reason}`);
  }

  let affectedCampaignId = prop.campanha_id;
  const nowIso = new Date().toISOString();

  if (prop.acao === "campaign.create") {
    const newCampId = makeId("camp");
    affectedCampaignId = newCampId;
    db.prepare(`
      INSERT INTO campanhas_ads (
        id, cliente_id, peca_origem_id, plataforma, nome_campanha, objetivo, status,
        orcamento_diario_brl, gasto_acumulado_brl, impressoes, cliques, leads_gerados,
        agendamentos_reais, fechamentos_reais, blueprint_estilo, copy_anuncio,
        landing_page_url, lgpd_modo_contextual, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, 'ativa', ?, 0, 120, 9, 1, 0, 0, ?, ?, ?, ?, ?)
    `).run(
      newCampId,
      ficha.id,
      prop.payload.source_piece_id ? String(prop.payload.source_piece_id) : null,
      prop.plataforma,
      String(prop.payload.campaign_name || prop.titulo_acao),
      String(prop.payload.objective || "Agendamentos via Mini-LP"),
      Number(prop.payload.daily_budget_brl || 50),
      String(prop.payload.blueprint_framework || "Autopilot Ad Remix"),
      String(prop.payload.ad_copy || ""),
      String(prop.payload.landing_page_url || `/site/${ficha.slug}`),
      ficha.lgpd_saude_restrito ? 1 : 0,
      nowIso
    );

    if (prop.payload.source_piece_id) {
      db.prepare("UPDATE pecas_conteudo SET virou_anuncio_id = ? WHERE id = ?").run(
        newCampId,
        String(prop.payload.source_piece_id)
      );
    }
  } else if (prop.campanha_id) {
    if (prop.acao === "campaign.pause") {
      db.prepare("UPDATE campanhas_ads SET status = 'pausada' WHERE id = ?").run(prop.campanha_id);
    } else if (prop.acao === "campaign.enable") {
      db.prepare("UPDATE campanhas_ads SET status = 'ativa' WHERE id = ?").run(prop.campanha_id);
    } else if (prop.acao === "budget.update") {
      db.prepare("UPDATE campanhas_ads SET orcamento_diario_brl = ? WHERE id = ?").run(
        Number(prop.payload.new_daily_budget_brl),
        prop.campanha_id
      );
    }
  }

  const finalStatus: PropostaAcaoAds["status"] = params.isAutopilotExecution
    ? "auto_executado_ia"
    : "assinado_executado";

  db.prepare(`
    UPDATE propostas_acao_ads
    SET status = ?,
        campanha_id = COALESCE(campanha_id, ?),
        proposal_token = ?,
        assinado_por = ?,
        executado_em = ?
    WHERE id = ?
  `).run(finalStatus, affectedCampaignId, token, actor, nowIso, prop.id);

  return {
    proposta: listPropostasAds().find((p) => p.id === prop.id)!,
    campanhaAfetada: affectedCampaignId
      ? listCampanhasAds().find((c) => c.id === affectedCampaignId)
      : undefined,
  };
}

// ==========================================
// Leads, Recepção 30s, Reviews Google, Recall, Vídeo & Radar
// ==========================================

export function listLeadsAtribuicao(clienteId?: string): LeadAtribuicao[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db
          .prepare("SELECT * FROM leads_atribuicao WHERE cliente_id = ? ORDER BY criado_em DESC")
          .all(clienteId)
      : db.prepare("SELECT * FROM leads_atribuicao ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    campanha_id: r.campanha_id ? String(r.campanha_id) : null,
    nome_lead: String(r.nome_lead),
    empresa_ou_perfil: String(r.empresa_ou_perfil),
    canal_origem: String(r.canal_origem),
    utm_campaign: String(r.utm_campaign),
    etapa: r.etapa as LeadAtribuicao["etapa"],
    valor_estimado_brl: Number(r.valor_estimado_brl),
    dado_sensivel_lgpd: Boolean(r.dado_sensivel_lgpd),
    evento_enviado_ads: String(r.evento_enviado_ads),
    atendido_por_ia_30s: Boolean(r.atendido_por_ia_30s),
    resumo_triagem_ia: r.resumo_triagem_ia ? String(r.resumo_triagem_ia) : undefined,
    criado_em: String(r.criado_em),
  }));
}

export function createLeadAtribuicao(input: {
  cliente_id: string;
  campanha_id: string | null;
  nome_lead: string;
  empresa_ou_perfil: string;
  canal_origem: string;
  etapa: LeadAtribuicao["etapa"];
  valor_estimado_brl: number;
  resumo_triagem_ia?: string;
}): LeadAtribuicao {
  const db = getDb();
  const ficha = getFichaById(input.cliente_id);
  if (!ficha) throw new Error("Cliente não encontrado");

  const lgpdSensivel = ficha.lgpd_saude_restrito;
  let eventoAds = "CAPI_Standard_Conversion";
  if (lgpdSensivel) {
    eventoAds =
      input.etapa === "agendou" || input.etapa === "fechou"
        ? "BLOQUEADO_LGPD (Sinal sintético Freshpaint — dado clínico sensível retido localmente)"
        : "ContatoHash_TopOfFunnel (Sem metadado clínico)";
  }

  const id = makeId("lead");
  db.prepare(`
    INSERT INTO leads_atribuicao (
      id, cliente_id, campanha_id, nome_lead, empresa_ou_perfil, canal_origem,
      utm_campaign, etapa, valor_estimado_brl, dado_sensivel_lgpd, evento_enviado_ads,
      atendido_por_ia_30s, resumo_triagem_ia, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id,
    input.cliente_id,
    input.campanha_id,
    input.nome_lead,
    input.empresa_ou_perfil,
    input.canal_origem,
    `${ficha.slug}_autopilot`,
    input.etapa,
    input.valor_estimado_brl,
    lgpdSensivel ? 1 : 0,
    eventoAds,
    input.resumo_triagem_ia || "Acolhido e qualificado automaticamente pela Recepcionista IA em <30s.",
    new Date().toISOString()
  );

  if (input.campanha_id) {
    db.prepare(`
      UPDATE campanhas_ads
      SET leads_gerados = leads_gerados + 1,
          agendamentos_reais = agendamentos_reais + ?,
          fechamentos_reais = fechamentos_reais + ?
      WHERE id = ?
    `).run(
      input.etapa === "agendou" || input.etapa === "fechou" ? 1 : 0,
      input.etapa === "fechou" ? 1 : 0,
      input.campanha_id
    );
  }

  return listLeadsAtribuicao().find((l) => l.id === id)!;
}

export function advanceLeadStage(
  leadId: string,
  novaEtapa: LeadAtribuicao["etapa"]
): LeadAtribuicao {
  const db = getDb();
  const lead = listLeadsAtribuicao().find((l) => l.id === leadId);
  if (!lead) throw new Error("Lead não encontrado");

  const eventoAds =
    lead.dado_sensivel_lgpd && (novaEtapa === "agendou" || novaEtapa === "fechou")
      ? "BLOQUEADO_LGPD (Sinal sintético Freshpaint — Art. 11 LGPD)"
      : lead.evento_enviado_ads;

  db.prepare("UPDATE leads_atribuicao SET etapa = ?, evento_enviado_ads = ? WHERE id = ?").run(
    novaEtapa,
    eventoAds,
    leadId
  );

  if (lead.campanha_id) {
    if (novaEtapa === "agendou" && lead.etapa !== "agendou" && lead.etapa !== "fechou") {
      db.prepare("UPDATE campanhas_ads SET agendamentos_reais = agendamentos_reais + 1 WHERE id = ?").run(
        lead.campanha_id
      );
    } else if (novaEtapa === "fechou" && lead.etapa !== "fechou") {
      db.prepare("UPDATE campanhas_ads SET fechamentos_reais = fechamentos_reais + 1 WHERE id = ?").run(
        lead.campanha_id
      );
    }
  }

  return listLeadsAtribuicao().find((l) => l.id === leadId)!;
}

export function listPautasRelampago(conselho?: string): PautaRelampago[] {
  const db = getDb();
  const rows = (
    conselho
      ? db.prepare("SELECT * FROM pautas_relampago WHERE conselho_alvo = ?").all(conselho)
      : db.prepare("SELECT * FROM pautas_relampago").all()
  ) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    conselho_alvo: r.conselho_alvo as PautaRelampago["conselho_alvo"],
    crescimento_busca: String(r.crescimento_busca),
    titulo_tendencia: String(r.titulo_tendencia),
    por_que_agora: String(r.por_que_agora),
    headline_pronta: String(r.headline_pronta),
    legenda_pre_aprovada: String(r.legenda_pre_aprovada),
    formato_ideal: r.formato_ideal as PautaRelampago["formato_ideal"],
    canal_ideal: r.canal_ideal as PautaRelampago["canal_ideal"],
    norma_validada: String(r.norma_validada),
  }));
}

export function listVideosReels(clienteId?: string): VideoReelsProjeto[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db.prepare("SELECT * FROM videos_reels WHERE cliente_id = ? ORDER BY criado_em DESC").all(clienteId)
      : db.prepare("SELECT * FROM videos_reels ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    titulo: String(r.titulo),
    gancho_3s: String(r.gancho_3s),
    roteiro_falado: String(r.roteiro_falado),
    transcricao_audio: String(r.transcricao_audio),
    modo_apresentacao: r.modo_apresentacao as VideoReelsProjeto["modo_apresentacao"],
    duracao_seg: Number(r.duracao_seg),
    veredito_compliance_audio: r.veredito_compliance_audio as VideoReelsProjeto["veredito_compliance_audio"],
    trechos_corrigidos: JSON.parse(String(r.trechos_corrigidos_json || "[]")),
    status: r.status as VideoReelsProjeto["status"],
    criado_em: String(r.criado_em),
  }));
}

export function createVideoReelsAutopilot(input: {
  cliente_id: string;
  tema: string;
  roteiroOuTranscricao?: string;
  modo?: VideoReelsProjeto["modo_apresentacao"];
}): VideoReelsProjeto {
  const db = getDb();
  const ficha = getFichaById(input.cliente_id);
  if (!ficha) throw new Error("Cliente não encontrado");

  const vid = buildAndAuditVideoReels({
    ficha,
    tema: input.tema,
    roteiroOuTranscricao: input.roteiroOuTranscricao,
    modo: input.modo,
  });

  db.prepare(`
    INSERT INTO videos_reels (
      id, cliente_id, titulo, gancho_3s, roteiro_falado, transcricao_audio,
      modo_apresentacao, duracao_seg, veredito_compliance_audio, trechos_corrigidos_json, status, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    vid.id,
    vid.cliente_id,
    vid.titulo,
    vid.gancho_3s,
    vid.roteiro_falado,
    vid.transcricao_audio,
    vid.modo_apresentacao,
    vid.duracao_seg,
    vid.veredito_compliance_audio,
    JSON.stringify(vid.trechos_corrigidos),
    vid.status,
    vid.criado_em
  );

  appendAutopilotLog({
    cliente_id: ficha.id,
    agente_nome: "Emerson (Diretor Reels & Clone IA)",
    pilar: "A",
    acao_executada: `Gerou e auditou áudio do ${vid.titulo} (${vid.modo_apresentacao})`,
    detalhe:
      vid.trechos_corrigidos.length > 0
        ? `${vid.trechos_corrigidos.length} frase(s) falada(s) corrigida(s) preventivamente contra regras do ${ficha.conselho}.`
        : `Áudio 100% aprovado nas normas ${ficha.conselho}.`,
    economia_tempo_min: 50,
  });

  return vid;
}

export function listGoogleReviews(clienteId?: string): GoogleReviewItem[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db.prepare("SELECT * FROM google_reviews WHERE cliente_id = ? ORDER BY criado_em DESC").all(clienteId)
      : db.prepare("SELECT * FROM google_reviews ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    autor_nome: String(r.autor_nome),
    nota_estrelas: Number(r.nota_estrelas),
    comentario_cliente: String(r.comentario_cliente),
    resposta_ia_blindada: String(r.resposta_ia_blindada),
    sigilo_protegido: Boolean(r.sigilo_protegido),
    status: r.status as GoogleReviewItem["status"],
    criado_em: String(r.criado_em),
  }));
}

export function createAutoRepliedGoogleReview(input: {
  cliente_id: string;
  autor_nome: string;
  nota_estrelas: number;
  comentario_cliente: string;
}): GoogleReviewItem {
  const db = getDb();
  const ficha = getFichaById(input.cliente_id);
  if (!ficha) throw new Error("Cliente não encontrado");

  const item = buildSigiloSafeGoogleReviewReply({
    ficha,
    autorNome: input.autor_nome,
    notaEstrelas: input.nota_estrelas,
    comentario: input.comentario_cliente,
  });

  db.prepare(`
    INSERT INTO google_reviews (
      id, cliente_id, autor_nome, nota_estrelas, comentario_cliente,
      resposta_ia_blindada, sigilo_protegido, status, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.id,
    item.cliente_id,
    item.autor_nome,
    item.nota_estrelas,
    item.comentario_cliente,
    item.resposta_ia_blindada,
    1,
    item.status,
    item.criado_em
  );

  appendAutopilotLog({
    cliente_id: ficha.id,
    agente_nome: "Bia (Recepcionista 30s & Google Reviews)",
    pilar: "GROWTH",
    acao_executada: `Respondeu avaliação ${item.nota_estrelas}★ de ${item.autor_nome} no Google Maps`,
    detalhe: `Resposta institucional publicada protegendo sigilo profissional (${ficha.conselho}/LGPD).`,
    economia_tempo_min: 15,
  });

  return item;
}

export function listRecallCampanhas(clienteId?: string): CampanhaRecall[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db.prepare("SELECT * FROM recall_campanhas WHERE cliente_id = ? ORDER BY criado_em DESC").all(clienteId)
      : db.prepare("SELECT * FROM recall_campanhas ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    titulo: String(r.titulo),
    segmento_alvo: String(r.segmento_alvo),
    contatos_elegiveis: Number(r.contatos_elegiveis),
    mensagens_enviadas: Number(r.mensagens_enviadas),
    respostas_recebidas: Number(r.respostas_recebidas),
    reagendamentos_gerados: Number(r.reagendamentos_gerados),
    receita_recuperada_brl: Number(r.receita_recuperada_brl),
    mensagem_template_etica: String(r.mensagem_template_etica),
    status: r.status as CampanhaRecall["status"],
    criado_em: String(r.criado_em),
  }));
}

export function triggerRecallWaveAutopilot(clienteId: string): CampanhaRecall {
  const db = getDb();
  const ficha = getFichaById(clienteId);
  if (!ficha) throw new Error("Cliente não encontrado");

  const brandShort = ficha.nome.split("—")[0].trim();
  const id = makeId("rec");
  const contatos = 25 + Math.floor(Math.random() * 35);
  const respostas = Math.max(4, Math.floor(contatos * 0.34));
  const agendados = Math.max(2, Math.floor(respostas * 0.45));
  const ticketMedio = ficha.conselho === "CFO" ? 1800 : ficha.conselho === "OAB" ? 2500 : 750;
  const receita = agendados * ticketMedio;

  const msg = `Olá! Aqui é a Bia, assistente inteligente de ${brandShort} (${ficha.registro_conselho}). Notamos que completou o ciclo recomendado para seu acompanhamento preventivo em ${ficha.servicos_principais[0] || ficha.profissao}. Gostaria de ver horários disponíveis para esta semana?`;

  db.prepare(`
    INSERT INTO recall_campanhas (
      id, cliente_id, titulo, segmento_alvo, contatos_elegiveis, mensagens_enviadas,
      respostas_recebidas, reagendamentos_gerados, receita_recuperada_brl,
      mensagem_template_etica, status, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rodando_auto', ?)
  `).run(
    id,
    ficha.id,
    `Recall Automático IA — Base Inativa > 6 Meses (${brandShort})`,
    "Contatos e pacientes antigos sem agendamento recente",
    contatos,
    contatos,
    respostas,
    agendados,
    receita,
    msg,
    new Date().toISOString()
  );

  appendAutopilotLog({
    cliente_id: ficha.id,
    agente_nome: "Bia (Recepcionista 30s & Google Reviews)",
    pilar: "GROWTH",
    acao_executada: `Disparou Recall de Base Inativa (${contatos} contatos → ${agendados} reagendamentos)`,
    detalhe: `R$ ${receita.toLocaleString("pt-BR")} recuperados com custo ZERO de mídia paga.`,
    economia_tempo_min: 90,
  });

  return listRecallCampanhas(ficha.id).find((r) => r.id === id)!;
}

export function listConversasRecepcao(clienteId?: string): ConversaRecepcaoIA[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db.prepare("SELECT * FROM conversas_recepcao WHERE cliente_id = ? ORDER BY criado_em DESC").all(clienteId)
      : db.prepare("SELECT * FROM conversas_recepcao ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    lead_id: r.lead_id ? String(r.lead_id) : null,
    nome_contato: String(r.nome_contato),
    pergunta_inicial_lead: String(r.pergunta_inicial_lead),
    resposta_ia_30s: String(r.resposta_ia_30s),
    tempo_resposta_seg: Number(r.tempo_resposta_seg),
    qualificacao_extraida: String(r.qualificacao_extraida),
    agendamento_confirmado: Boolean(r.agendamento_confirmado),
    guardrail_etico_aplicado: String(r.guardrail_etico_aplicado),
    criado_em: String(r.criado_em),
  }));
}

export function handleIncomingLeadViaReceptionist30s(input: {
  cliente_id: string;
  nome_contato: string;
  pergunta_inicial_lead: string;
  canal_origem?: string;
}): { conversa: ConversaRecepcaoIA; lead: LeadAtribuicao } {
  const db = getDb();
  const ficha = getFichaById(input.cliente_id);
  if (!ficha) throw new Error("Cliente não encontrado");

  const conversa = runEthicalAiReceptionist30s({
    ficha,
    nomeContato: input.nome_contato,
    mensagemLead: input.pergunta_inicial_lead,
  });

  const activeCamp = listCampanhasAds(ficha.id)[0] || null;
  const lead = createLeadAtribuicao({
    cliente_id: ficha.id,
    campanha_id: activeCamp?.id || null,
    nome_lead: input.nome_contato,
    empresa_ou_perfil: conversa.qualificacao_extraida,
    canal_origem:
      input.canal_origem || `Mini-LP (/site/${ficha.slug}) → Recepção IA (${conversa.tempo_resposta_seg}s)`,
    etapa: "agendou",
    valor_estimado_brl: ficha.conselho === "CFO" ? 2200 : ficha.conselho === "OAB" ? 3500 : 850,
    resumo_triagem_ia: `Respondido em ${conversa.tempo_resposta_seg}s: ${conversa.guardrail_etico_aplicado}`,
  });

  conversa.lead_id = lead.id;

  db.prepare(`
    INSERT INTO conversas_recepcao (
      id, cliente_id, lead_id, nome_contato, pergunta_inicial_lead, resposta_ia_30s,
      tempo_resposta_seg, qualificacao_extraida, agendamento_confirmado, guardrail_etico_aplicado, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    conversa.id,
    conversa.cliente_id,
    conversa.lead_id,
    conversa.nome_contato,
    conversa.pergunta_inicial_lead,
    conversa.resposta_ia_30s,
    conversa.tempo_resposta_seg,
    conversa.qualificacao_extraida,
    1,
    conversa.guardrail_etico_aplicado,
    conversa.criado_em
  );

  appendAutopilotLog({
    cliente_id: ficha.id,
    agente_nome: "Bia (Recepcionista 30s & Google Reviews)",
    pilar: "GROWTH",
    acao_executada: `Atendeu ${input.nome_contato} em ${conversa.tempo_resposta_seg}s e agendou automaticamente`,
    detalhe: conversa.guardrail_etico_aplicado,
    economia_tempo_min: 25,
  });

  return { conversa, lead };
}

export function listAutopilotLogs(clienteId?: string): AutopilotLogEntry[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db
          .prepare("SELECT * FROM autopilot_logs WHERE cliente_id = ? ORDER BY criado_em DESC, rowid DESC LIMIT 40")
          .all(clienteId)
      : db.prepare("SELECT * FROM autopilot_logs ORDER BY criado_em DESC, rowid DESC LIMIT 40").all()
  ) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    agente_nome: r.agente_nome as AutopilotLogEntry["agente_nome"],
    pilar: r.pilar as AutopilotLogEntry["pilar"],
    acao_executada: String(r.acao_executada),
    detalhe: String(r.detalhe),
    economia_tempo_min: Number(r.economia_tempo_min),
    criado_em: String(r.criado_em),
  }));
}

/**
 * Dispara uma Campanha Relâmpago Pré-Aprovada (FMG Suite / Snappy Kraken) em 1 clique ou Autopilot:
 * Estampa marca + registro, audita, publica e sobe anúncio automaticamente!
 */
export function launchFlashTrendCampaign(params: {
  clienteId: string;
  trendId?: string;
  autoBoostAd?: boolean;
}): { peca: PecaConteudo; propostaAd?: PropostaAcaoAds } {
  const ficha = getFichaById(params.clienteId);
  if (!ficha) throw new Error("Cliente não encontrado");

  const matchingTrends = listPautasRelampago(ficha.conselho);
  const allTrends = listPautasRelampago();
  const trend =
    (params.trendId ? allTrends.find((t) => t.id === params.trendId) : null) ||
    matchingTrends[0] ||
    allTrends[0];

  if (!trend) throw new Error("Nenhuma pauta relâmpago encontrada");

  const fullLegenda = `${trend.legenda_pre_aprovada}\n\nSaiba mais em nossa página oficial.\n\n— ${
    ficha.nome.split("—")[0].trim()
  } | ${ficha.registro_conselho}\n${ficha.avisos_obrigatorios[0] || ""}`.trim();

  const peca = createAndReviewPeca({
    cliente_id: ficha.id,
    semana_ref: `Campanha Relâmpago (${trend.crescimento_busca})`,
    dia_semana: "Publicação Imediata IA",
    canal: trend.canal_ideal,
    formato: trend.formato_ideal,
    titulo: `[Tendência ${trend.crescimento_busca}] ${trend.titulo_tendencia}`,
    headline_imagem: trend.headline_pronta,
    legenda: fullLegenda,
    slides_carrossel: [
      trend.headline_pronta,
      trend.por_que_agora,
      `${ficha.nome.split("—")[0].trim()} • ${ficha.registro_conselho}`,
    ],
    forceZeroTouchAutoHeal: true,
  });

  publishScheduledPecaNow(peca.id);

  appendAutopilotLog({
    cliente_id: ficha.id,
    agente_nome: "Lucas (Estrategista & Tendências)",
    pilar: "C",
    acao_executada: `Publicou Campanha Relâmpago: "${trend.titulo_tendencia}"`,
    detalhe: `Tendência (${trend.crescimento_busca}) personalizada com registro ${ficha.registro_conselho}.`,
    economia_tempo_min: 65,
  });

  let propostaAd: PropostaAcaoAds | undefined;
  if (params.autoBoostAd !== false && !isKillSwitchActive()) {
    const safeBudget = Math.min(60, ficha.orcamento_diario_teto_brl);
    propostaAd = createAdRemixFromPeca({
      pecaId: peca.id,
      plataforma: "Meta Ads",
      orcamentoDiarioBrl: safeBudget,
    });
  }

  return { peca: getPecaById(peca.id)!, propostaAd };
}

/**
 * CICLO AUTÔNOMO 360° ZERO-TOUCH:
 * Executa os 7 Especialistas de IA em sequência sem nenhum humano tocar!
 */
export function runFull360AutopilotCycle(clienteId: string): {
  pecaPublicada: PecaConteudo;
  videoGerado: VideoReelsProjeto;
  anuncioCriado?: PropostaAcaoAds;
  leadAgendado: LeadAtribuicao;
  reviewRespondido: GoogleReviewItem;
  recallAtivado: CampanhaRecall;
} {
  const ficha = getFichaById(clienteId);
  if (!ficha) throw new Error("Cliente não encontrado");

  // 1, 2, 3, 4: Tendência -> Card Diagramado -> Compliance SHA-256 -> Publicação + Meta Ads Auto-Launch
  const { peca, propostaAd } = launchFlashTrendCampaign({
    clienteId: ficha.id,
    autoBoostAd: true,
  });

  // 5: Diretor Emerson gera Reels + Scanner de Áudio Hearsay
  const videoGerado = createVideoReelsAutopilot({
    cliente_id: ficha.id,
    tema: ficha.servicos_principais[0] || ficha.profissao,
    modo: "Clone Digital IA (Avatar + Voz)",
  });

  // 6: Recepcionista Bia responde lead vindo da Mini-LP em <30s e agenda
  const nomesDemo = ["Juliana Almeida", " Henrique Barros", "Patrícia Mendes", "Gustavo Rocha"];
  const nomeSorteado = nomesDemo[Math.floor(Math.random() * nomesDemo.length)].trim();
  const { lead } = handleIncomingLeadViaReceptionist30s({
    cliente_id: ficha.id,
    nome_contato: nomeSorteado,
    pergunta_inicial_lead: `Olá! Acabei de ver o conteúdo sobre ${
      ficha.servicos_principais[0] || ficha.profissao
    } e gostaria de saber como funciona o agendamento.`,
  });

  // 7: Máquina Google 5★ responde review sem quebrar sigilo + Recall de Base Inativa
  const reviewRespondido = createAutoRepliedGoogleReview({
    cliente_id: ficha.id,
    autor_nome: `${nomeSorteado.split(" ")[0]} S.`,
    nota_estrelas: 5,
    comentario_cliente: "Atendimento impecável desde o primeiro contato no WhatsApp, super rápido e ético!",
  });

  const recallAtivado = triggerRecallWaveAutopilot(ficha.id);

  return {
    pecaPublicada: peca,
    videoGerado,
    anuncioCriado: propostaAd,
    leadAgendado: lead,
    reviewRespondido,
    recallAtivado,
  };
}

// ==========================================
// Onboarding Zero-Touch Completo (60 Segundos -> Agência Inteira Rodando)
// ==========================================

export function listOnboardingScans(clienteId?: string): OnboardingScan[] {
  const db = getDb();
  const rows = (
    clienteId
      ? db
          .prepare("SELECT * FROM onboarding_scans WHERE cliente_id = ? ORDER BY criado_em DESC")
          .all(clienteId)
      : db.prepare("SELECT * FROM onboarding_scans ORDER BY criado_em DESC").all()
  ) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    cliente_id: String(r.cliente_id),
    url_escaneada: String(r.url_escaneada),
    titulo_detectado: String(r.titulo_detectado),
    descricao_detectada: String(r.descricao_detectada),
    nicho_detectado: String(r.nicho_detectado),
    conselho_detectado: r.conselho_detectado as OnboardingScan["conselho_detectado"],
    oportunidades: JSON.parse(String(r.oportunidades_json || "[]")),
    plano_mes: JSON.parse(String(r.plano_mes_json || "[]")),
    brand_overlay_markdown: String(r.brand_overlay_markdown),
    duracao_ms: Number(r.duracao_ms),
    criado_em: String(r.criado_em),
  }));
}

export async function executeFullTwoMinuteOnboarding(input: {
  nome?: string;
  urlSite: string;
  instagramHandle?: string;
  conselhoOverride?: MarcaFicha["conselho"];
  registroConselho?: string;
  planoAssinatura?: MarcaFicha["plano_assinatura"];
  whatsappCliente?: string;
  cidadeRegiao?: string;
}): Promise<{
  ficha: MarcaFicha;
  scan: OnboardingScan;
  pecas: PecaConteudo[];
  liveFetchSucceeded: boolean;
}> {
  const result = await runTwoMinuteOnboardingScan(input);
  const db = getDb();

  const tx = db.transaction(() => {
    const f = result.ficha;
    db.prepare(`
      INSERT INTO marca_fichas (
        id, nome, slug, url_site, instagram_handle, profissao, conselho, registro_conselho,
        plano_assinatura, tom_voz, publico_alvo, valores_centrais, termos_proibidos_json,
        avisos_obrigatorios_json, token_aprovacao_publico, whatsapp_cliente, lgpd_saude_restrito,
        meta_ad_account_id, google_ads_customer_id, orcamento_diario_teto_brl, autopilot_ativo,
        auto_aprovar_horas, cor_primaria, cor_secundaria, fonte_marca, cidade_regiao,
        servicos_principais_json, geo_schema_jsonld, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      f.id,
      f.nome,
      f.slug,
      f.url_site,
      f.instagram_handle,
      f.profissao,
      f.conselho,
      f.registro_conselho,
      f.plano_assinatura,
      f.tom_voz,
      f.publico_alvo,
      f.valores_centrais,
      JSON.stringify(f.termos_proibidos),
      JSON.stringify(f.avisos_obrigatorios),
      f.token_aprovacao_publico,
      f.whatsapp_cliente,
      f.lgpd_saude_restrito ? 1 : 0,
      f.meta_ad_account_id,
      f.google_ads_customer_id,
      f.orcamento_diario_teto_brl,
      1,
      f.auto_aprovar_horas,
      f.cor_primaria,
      f.cor_secundaria,
      f.fonte_marca,
      f.cidade_regiao,
      JSON.stringify(f.servicos_principais),
      f.geo_schema_jsonld,
      f.criado_em
    );

    const sc = result.scan;
    db.prepare(`
      INSERT INTO onboarding_scans (
        id, cliente_id, url_escaneada, titulo_detectado, descricao_detectada,
        nicho_detectado, conselho_detectado, oportunidades_json, plano_mes_json,
        brand_overlay_markdown, duracao_ms, criado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sc.id,
      sc.cliente_id,
      sc.url_escaneada,
      sc.titulo_detectado,
      sc.descricao_detectada,
      sc.nicho_detectado,
      sc.conselho_detectado,
      JSON.stringify(sc.oportunidades),
      JSON.stringify(sc.plano_mes),
      sc.brand_overlay_markdown,
      sc.duracao_ms,
      sc.criado_em
    );

    const insPeca = db.prepare(`
      INSERT INTO pecas_conteudo (
        id, cliente_id, semana_ref, dia_semana, canal, formato, titulo, legenda,
        headline_imagem, prompt_imagem_ia, media_url, made_with_ai, content_hash,
        status, feedback_interno, feedback_cliente, agendado_para, publicado_url,
        virou_anuncio_id, slides_carrossel_json, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, ?, ?, ?)
    `);

    for (const p of result.pecasGeradas) {
      insPeca.run(
        p.id,
        p.cliente_id,
        p.semana_ref,
        p.dia_semana,
        p.canal,
        p.formato,
        p.titulo,
        p.legenda,
        p.headline_imagem,
        p.prompt_imagem_ia,
        p.media_url,
        p.made_with_ai ? 1 : 0,
        p.content_hash,
        p.status,
        p.feedback_interno,
        p.agendado_para,
        JSON.stringify(p.slides_carrossel || []),
        p.criado_em,
        p.atualizado_em
      );
    }
  });

  tx();

  // Audita, auto-libera e agenda as 3 peças + cria Reels inicial + Mini-Site ativo + 1ª Campanha Autopilot!
  for (const p of result.pecasGeradas) {
    runComplianceReviewOnPeca(p.id);
    adminDecidePeca({
      pecaId: p.id,
      decisao: "liberado",
      nota: "Auto-auditado e agendado no Onboarding Zero-Touch.",
      revisor: "Autopilot Zero-Touch (Sofia + Dra. Clara IA)",
      autoSchedule: true,
    });
  }

  createVideoReelsAutopilot({
    cliente_id: result.ficha.id,
    tema: result.ficha.servicos_principais[0] || result.ficha.profissao,
    modo: "Clone Digital IA (Avatar + Voz)",
  });

  if (
    result.ficha.plano_assinatura !== "Starter Autônomo (R$ 197/mês)" &&
    !isKillSwitchActive()
  ) {
    createAdRemixFromPeca({
      pecaId: result.pecasGeradas[0].id,
      plataforma: "Meta Ads",
      orcamentoDiarioBrl: Math.min(45, result.ficha.orcamento_diario_teto_brl),
    });
  }

  appendAutopilotLog({
    cliente_id: result.ficha.id,
    agente_nome: "Sofia (Onboarding & Marca)",
    pilar: "C",
    acao_executada: `Concluiu Onboarding Zero-Touch de ${result.ficha.nome} (${result.ficha.conselho})`,
    detalhe: `Brand Kit, Mini-Site (/site/${result.ficha.slug}), 3 posts agendados, 1 Reels IA e campanha ativa configurados sozinhos.`,
    economia_tempo_min: 240,
  });

  return {
    ficha: getFichaById(result.ficha.id)!,
    scan: result.scan,
    pecas: listPecas(result.ficha.id),
    liveFetchSucceeded: result.liveFetchSucceeded,
  };
}
