"use client";

import React, { use, useEffect, useState } from "react";
import {
  ShieldCheck,
  MapPin,
  Star,
  Send,
  Sparkles,
  CheckCircle2,
  Bot,
  Clock,
  ExternalLink,
} from "lucide-react";
import type {
  ConversaRecepcaoIA,
  GoogleReviewItem,
  MarcaFicha,
  PecaConteudo,
} from "@/lib/types";

export default function ClientAutoMiniSitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [ficha, setFicha] = useState<MarcaFicha | null>(null);
  const [pecas, setPecas] = useState<PecaConteudo[]>([]);
  const [reviews, setReviews] = useState<GoogleReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Chat Recepcionista IA 30s
  const [nome, setNome] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [sending, setSending] = useState(false);
  const [respostaChat, setRespostaChat] = useState<ConversaRecepcaoIA | null>(null);

  useEffect(() => {
    fetch(`/api/public/site/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setFicha(d.ficha);
          setPecas(d.pecasPublicadas || []);
          setReviews(d.reviews || []);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleSendTriage(e: React.FormEvent) {
    e.preventDefault();
    if (!ficha || !nome.trim() || !mensagem.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/autopilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "recepcionista_30s",
          clienteId: ficha.id,
          nomeContato: nome.trim(),
          mensagemLead: mensagem.trim(),
          canalOrigem: `Mini-Site Oficial (/site/${ficha.slug})`,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setRespostaChat(json.conversa);
      }
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Carregando página oficial...
      </div>
    );
  }

  if (!ficha) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300">
        Site não encontrado.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      {/* Schema.org JSON-LD para GEO / ChatGPT / Google AI Overviews */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ficha.geo_schema_jsonld }}
      />

      {/* Barra Superior Regulatória */}
      <div
        className="border-b border-white/10 px-4 py-2.5 text-xs"
        style={{ backgroundColor: `${ficha.cor_primaria}33` }}
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
            <ShieldCheck className="w-4 h-4" /> {ficha.conselho} Verificado •{" "}
            {ficha.registro_conselho}
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <MapPin className="w-3.5 h-3.5" /> {ficha.cidade_regiao}
          </span>
        </div>
      </div>

      {/* Hero + Recepção IA 30 Segundos */}
      <section className="max-w-5xl mx-auto px-4 py-12 grid gap-8 lg:grid-cols-[1.2fr_1fr] items-start">
        <div className="space-y-5">
          <span
            className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-white"
            style={{ backgroundColor: ficha.cor_primaria }}
          >
            {ficha.profissao}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
            {ficha.nome}
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">{ficha.publico_alvo}</p>
          <p className="text-sm text-slate-400 leading-relaxed">{ficha.valores_centrais}</p>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {ficha.servicos_principais.map((srv) => (
              <div
                key={srv}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 flex items-start gap-2.5"
              >
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{ color: ficha.cor_secundaria }}
                />
                <span className="text-xs font-medium text-slate-200">{srv}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
              <Star className="w-4 h-4 fill-amber-400" /> 4.9/5 Google Maps
            </span>
            <span>•</span>
            <span>GEO/AEO Schema.org Ativo</span>
            {ficha.lgpd_saude_restrito && (
              <>
                <span>•</span>
                <span className="text-emerald-300">Proteção LGPD Art. 11 (Sem Pixel Clínico)</span>
              </>
            )}
          </div>
        </div>

        {/* Widget Recepcionista IA 30s */}
        <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/90 p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: ficha.cor_primaria }}
              >
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Bia — Recepção Inteligente 24h</h2>
                <p className="text-[11px] text-emerald-300 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Resposta ética imediata (&lt; 30 segundos)
                </p>
              </div>
            </div>
          </div>

          {!respostaChat ? (
            <form onSubmit={handleSendTriage} className="space-y-3">
              <p className="text-xs text-slate-400">
                Tire uma dúvida inicial ou solicite disponibilidade de agenda sem fila de espera:
              </p>
              <input
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome"
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <textarea
                required
                rows={3}
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Ex: Gostaria de saber disponibilidade para consulta esta semana..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={sending}
                className="w-full py-3 rounded-xl font-bold text-xs text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sending ? "Qualificando em tempo real..." : "Iniciar Atendimento Instantâneo"}
              </button>
            </form>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-slate-950 p-3 border border-slate-800 text-slate-300">
                <strong>Você:</strong> {respostaChat.pergunta_inicial_lead}
              </div>
              <div className="rounded-xl bg-emerald-500/10 p-3.5 border border-emerald-500/30 text-emerald-100 leading-relaxed space-y-2">
                <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                  <span>Bia IA • Respondido em {respostaChat.tempo_resposta_seg}s</span>
                  <span>Pré-Agendado ✓</span>
                </div>
                <p>{respostaChat.resposta_ia_30s}</p>
              </div>
              <div className="text-[11px] text-slate-400 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                <strong>Guardrail Ético:</strong> {respostaChat.guardrail_etico_aplicado}
              </div>
              <button
                onClick={() => {
                  setRespostaChat(null);
                  setMensagem("");
                }}
                className="text-xs text-emerald-400 hover:underline cursor-pointer"
              >
                Enviar nova mensagem
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Conteúdos Educativos Auditados (Cards Diagramados) */}
      {pecas.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 py-8 border-t border-slate-800/80">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" /> Conteúdos Informativos Verificados (
            {ficha.conselho})
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {pecas.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden flex flex-col"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/card-render/${p.id}`}
                  alt={p.titulo}
                  className="w-full aspect-[4/5] object-cover bg-slate-950"
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <p className="text-xs text-slate-300 line-clamp-3">{p.legenda}</p>
                  <a
                    href={`/certificado/${p.id}`}
                    className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline font-semibold"
                  >
                    Ver Certificado Ético SHA-256 <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Avaliações 5 Estrelas com Sigilo Protegido */}
      {reviews.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 py-8 border-t border-slate-800/80">
          <h2 className="text-lg font-bold text-white mb-4">
            Avaliações Verificadas no Google Maps
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {reviews.map((rv) => (
              <div
                key={rv.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{rv.autor_nome}</span>
                  <span className="text-amber-400 text-xs">
                    {"★".repeat(rv.nota_estrelas)}
                  </span>
                </div>
                <p className="text-xs text-slate-300 italic">&ldquo;{rv.comentario_cliente}&rdquo;</p>
                <div className="rounded-xl bg-slate-950/80 p-3 border border-slate-800 text-[11px] text-slate-400">
                  <strong className="text-emerald-300">Resposta Oficial (Sigilo Protegido):</strong>{" "}
                  {rv.resposta_ia_blindada}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="border-t border-slate-800 py-8 mt-8 text-center text-xs text-slate-500 px-4">
        <p className="font-semibold text-slate-300">
          {ficha.nome} • {ficha.registro_conselho}
        </p>
        <p className="mt-1">{ficha.avisos_obrigatorios.join(" • ")}</p>
        <p className="mt-3">
          <a href="/" className="text-emerald-400 hover:underline">
            Gerenciado automaticamente por Autopilot Agency SaaS
          </a>
        </p>
      </footer>
    </div>
  );
}
