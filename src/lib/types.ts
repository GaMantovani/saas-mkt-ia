export type ConselhoRegulador =
  | "CFM"
  | "CFO"
  | "OAB"
  | "SUSEP"
  | "CRP"
  | "CRN"
  | "CRC"
  | "GERAL";

export type SeveridadeRegra = "bloqueio" | "alerta";

export type EscopoRegra = "geral" | "conselho" | "plataforma" | "cliente";

export type StatusPeca =
  | "rascunho"
  | "revisado_ia"
  | "aprovado_interno"
  | "devolvido_interno"
  | "aprovado_cliente"
  | "ajuste_cliente"
  | "agendado"
  | "publicado";

export type PlanoSaaS =
  | "Starter Autônomo (R$ 197/mês)"
  | "Growth + Ads IA (R$ 397/mês)"
  | "Agência Full Autopilot (R$ 697/mês)";

export interface MarcaFicha {
  id: string;
  nome: string;
  slug: string;
  url_site: string;
  instagram_handle: string;
  profissao: string;
  conselho: ConselhoRegulador;
  registro_conselho: string;
  plano_assinatura: PlanoSaaS;
  tom_voz: string;
  publico_alvo: string;
  valores_centrais: string;
  termos_proibidos: string[];
  avisos_obrigatorios: string[];
  token_aprovacao_publico: string;
  whatsapp_cliente: string;
  lgpd_saude_restrito: boolean;
  meta_ad_account_id: string;
  google_ads_customer_id: string;
  orcamento_diario_teto_brl: number;
  // Novos campos Zero-Touch Autopilot + Brand Kit Visual (CRIA + Blaze.ai)
  autopilot_ativo: boolean;
  auto_aprovar_horas: number; // Janela Opt-Out: publica sozinho se cliente não vetar
  cor_primaria: string;
  cor_secundaria: string;
  fonte_marca: string;
  cidade_regiao: string;
  servicos_principais: string[];
  geo_schema_jsonld: string;
  criado_em: string;
}

export interface RegraPublicidade {
  id: string;
  codigo: string;
  escopo: EscopoRegra;
  orgao_ou_plataforma: string;
  cliente_id: string | null;
  severidade: SeveridadeRegra;
  titulo: string;
  descricao_regra: string;
  padroes_gatilho: string[];
  exige_registro: boolean;
  sugestao_correcao: string;
  fonte_normativa: string;
  ativo: boolean;
}

export interface ComplianceFinding {
  regra_codigo: string;
  pattern: string;
  sector: string;
  escopo: EscopoRegra;
  orgao_ou_plataforma: string;
  severity: SeveridadeRegra;
  confidence: "alta" | "media";
  matchedText: string;
  issue: string;
  suggestion: string;
  fonte_normativa: string;
  source: "rule" | "rag_policy" | "ai" | "audio_lexicon";
}

export interface RevisaoPeca {
  id: string;
  peca_id: string;
  content_hash_avaliado: string;
  veredito_ia: "aprovado" | "alerta" | "bloqueado";
  risk_score: number;
  resumo_ia: string;
  achados: ComplianceFinding[];
  legenda_sugerida_ia: string;
  revisor_humano: string | null;
  decisao_humana: "pendente" | "liberado" | "devolvido";
  nota_humana: string | null;
  modelo_fonte: string;
  auto_corrigido_ia?: boolean;
  criado_em: string;
}

export interface PecaConteudo {
  id: string;
  cliente_id: string;
  semana_ref: string;
  dia_semana: string;
  canal: "instagram" | "facebook" | "linkedin" | "gmb" | "tiktok" | "youtube";
  formato: "Carrossel" | "Reels" | "Post Único" | "Stories" | "Artigo GMB";
  titulo: string;
  legenda: string;
  headline_imagem: string;
  prompt_imagem_ia: string;
  media_url: string;
  made_with_ai: boolean;
  content_hash: string;
  status: StatusPeca;
  feedback_interno: string | null;
  feedback_cliente: string | null;
  agendado_para: string | null;
  publicado_url: string | null;
  virou_anuncio_id: string | null;
  roteiro_reels?: string | null;
  slides_carrossel?: string[];
  criado_em: string;
  atualizado_em: string;
  ultima_revisao?: RevisaoPeca | null;
  hash_revisao_integro?: boolean;
}

export interface CampanhaAds {
  id: string;
  cliente_id: string;
  peca_origem_id: string | null;
  plataforma: "Meta Ads" | "Google Ads" | "TikTok Ads" | "LinkedIn Ads";
  nome_campanha: string;
  objetivo: string;
  status: "ativa" | "pausada" | "em_revisao";
  orcamento_diario_brl: number;
  gasto_acumulado_brl: number;
  impressoes: number;
  cliques: number;
  leads_gerados: number;
  agendamentos_reais: number;
  fechamentos_reais: number;
  blueprint_estilo: string;
  copy_anuncio: string;
  landing_page_url?: string;
  lgpd_modo_contextual: boolean;
  criado_em: string;
}

export type MutationActionType =
  | "campaign.create"
  | "campaign.pause"
  | "campaign.enable"
  | "budget.update";

export interface PropostaAcaoAds {
  id: string;
  cliente_id: string;
  campanha_id: string | null;
  plataforma: "Meta Ads" | "Google Ads" | "TikTok Ads" | "LinkedIn Ads";
  acao: MutationActionType;
  titulo_acao: string;
  justificativa_ia: string;
  payload: Record<string, unknown>;
  payload_hash: string;
  modo_avaliado: "manual" | "auto";
  motivo_guardrail: string;
  status: "pendente_humano" | "assinado_executado" | "auto_executado_ia" | "rejeitado";
  proposal_token: string | null;
  assinado_por: string | null;
  criado_em: string;
  executado_em: string | null;
}

export interface LeadAtribuicao {
  id: string;
  cliente_id: string;
  campanha_id: string | null;
  nome_lead: string;
  empresa_ou_perfil: string;
  canal_origem: string;
  utm_campaign: string;
  etapa: "lead" | "qualificado" | "agendou" | "fechou";
  valor_estimado_brl: number;
  dado_sensivel_lgpd: boolean;
  evento_enviado_ads: string;
  atendido_por_ia_30s?: boolean;
  resumo_triagem_ia?: string;
  criado_em: string;
}

export interface OnboardingScan {
  id: string;
  cliente_id: string;
  url_escaneada: string;
  titulo_detectado: string;
  descricao_detectada: string;
  nicho_detectado: string;
  conselho_detectado: ConselhoRegulador;
  oportunidades: Array<{ prioridade: "ALTA" | "MEDIA"; titulo: string; resumo: string }>;
  plano_mes: Array<{ semana: string; tema: string; formato: string; objetivo: string }>;
  brand_overlay_markdown: string;
  duracao_ms: number;
  criado_em: string;
}

// ============================================================================
// NOVOS MÓDULOS DO BENCHMARK GLOBAL (100% AUTOPILOT AGENCY-IN-A-SAAS)
// ============================================================================

/**
 * 1. Radar de Tendências & Campanhas Relâmpago Pré-Aprovadas (FMG Suite / Snappy Kraken / CRIA Tendências)
 */
export interface PautaRelampago {
  id: string;
  conselho_alvo: ConselhoRegulador;
  crescimento_busca: string;
  titulo_tendencia: string;
  por_que_agora: string;
  headline_pronta: string;
  legenda_pre_aprovada: string;
  formato_ideal: PecaConteudo["formato"];
  canal_ideal: PecaConteudo["canal"];
  norma_validada: string;
}

/**
 * 2. Estúdio de Vídeo Reels, Roteiro & Scanner de Áudio/Clone IA (CRIA Emerson + Hearsay Video Lexicon)
 */
export interface VideoReelsProjeto {
  id: string;
  cliente_id: string;
  titulo: string;
  gancho_3s: string;
  roteiro_falado: string;
  transcricao_audio: string;
  modo_apresentacao: "Clone Digital IA (Avatar + Voz)" | "Narração IA + B-Roll Clínico" | "Teleprompter Celular";
  duracao_seg: number;
  veredito_compliance_audio: "aprovado" | "auto_corrigido" | "bloqueado";
  trechos_corrigidos: Array<{ original: string; corrigido: string; motivo: string }>;
  status: "pronto_publicar" | "publicado";
  criado_em: string;
}

/**
 * 3. Máquina Google Meu Negócio 5 Estrelas s/ Quebra de Sigilo (Tebra / PatientPop / SocialClimb)
 */
export interface GoogleReviewItem {
  id: string;
  cliente_id: string;
  autor_nome: string;
  nota_estrelas: number;
  comentario_cliente: string;
  resposta_ia_blindada: string;
  sigilo_protegido: boolean;
  status: "respondido_auto_ia" | "aguardando";
  criado_em: string;
}

/**
 * 4. Motor de Recall de Base Inativa & Renovação de Custo Zero (SocialClimb / Weave)
 */
export interface CampanhaRecall {
  id: string;
  cliente_id: string;
  titulo: string;
  segmento_alvo: string;
  contatos_elegiveis: number;
  mensagens_enviadas: number;
  respostas_recebidas: number;
  reagendamentos_gerados: number;
  receita_recuperada_brl: number;
  mensagem_template_etica: string;
  status: "rodando_auto" | "concluida";
  criado_em: string;
}

/**
 * 5. Recepcionista IA 30 Segundos no WhatsApp (Scorpion + GoHighLevel)
 */
export interface ConversaRecepcaoIA {
  id: string;
  cliente_id: string;
  lead_id: string | null;
  nome_contato: string;
  pergunta_inicial_lead: string;
  resposta_ia_30s: string;
  tempo_resposta_seg: number;
  qualificacao_extraida: string;
  agendamento_confirmado: boolean;
  guardrail_etico_aplicado: string;
  criado_em: string;
}

/**
 * 6. Feed em Tempo Real dos 7 Especialistas de IA (Zero-Touch Observability Log)
 */
export interface AutopilotLogEntry {
  id: string;
  cliente_id: string;
  agente_nome:
    | "Sofia (Onboarding & Marca)"
    | "Lucas (Estrategista & Tendências)"
    | "Nina (Designer de Cards)"
    | "Emerson (Diretor Reels & Clone IA)"
    | "Dra. Clara (Auditora Conselhos & LGPD)"
    | "Ícaro (Gestor Autônomo Meta/Google Ads)"
    | "Bia (Recepcionista 30s & Google Reviews)";
  pilar: "A" | "B" | "C" | "D" | "GROWTH";
  acao_executada: string;
  detalhe: string;
  economia_tempo_min: number;
  criado_em: string;
}
