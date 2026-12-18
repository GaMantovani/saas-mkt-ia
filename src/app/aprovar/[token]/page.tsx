"use client";

import React, { useEffect, useState, use } from "react";
import {
  CheckCircle2,
  ShieldCheck,
  MessageSquareWarning,
  CalendarClock,
  Sparkles,
  Lock,
  Hash,
  ArrowLeft,
  Send,
} from "lucide-react";
import type { PecaConteudo } from "@/lib/types";

interface PublicBatchResponse {
  ok: boolean;
  error?: string;
  ficha?: {
    id: string;
    nome: string;
    profissao: string;
    conselho: string;
    registro_conselho: string;
    instagram_handle: string;
  };
  pecas?: PecaConteudo[];
}

export default function PublicWhatsAppApprovalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [data, setData] = useState<PublicBatchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [adjustOpenId, setAdjustOpenId] = useState<string | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  async function loadBatch() {
    setLoading(true);
    try {
      const res = await fetch(`/api/public/aprovar/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as PublicBatchResponse;
      setData(json);
    } catch {
      setData({ ok: false, error: "Erro de conexão ao carregar lote." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBatch();
  }, [token]);

  async function handleRespond(pecaId: string, decisao: "aprovar" | "pedir_ajuste") {
    setBusyId(pecaId);
    setToast(null);
    try {
      const res = await fetch(`/api/public/aprovar/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pecaId,
          decisao,
          feedback: feedbackMap[pecaId] || "",
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setToast(json.error || "Não foi possível salvar.");
      } else {
        setToast(
          decisao === "aprovar"
            ? "Peça aprovada e agendada automaticamente para publicação!"
            : "Pedido de ajuste enviado para a equipe revisar."
        );
        setAdjustOpenId(null);
        await loadBatch();
      }
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070b12] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-400">Carregando lote seguro de aprovação...</p>
        </div>
      </div>
    );
  }

  if (!data?.ok || !data.ficha) {
    return (
      <div className="min-h-screen bg-[#070b12] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900/80 border border-red-500/30 rounded-2xl p-6 text-center space-y-4">
          <Lock className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-lg font-semibold text-white">Link Público Indisponível</h1>
          <p className="text-sm text-slate-400">
            {data?.error || "Este link de aprovação via WhatsApp não existe ou foi revogado."}
          </p>
          <a
            href="/"
            className="inline-flex items-center gap-2 text-xs text-emerald-400 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao painel interno
          </a>
        </div>
      </div>
    );
  }

  const { ficha, pecas = [] } = data;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#071318] via-[#090d16] to-[#090d16] pb-16">
      {/* Header Mobile-First Estilo Portal WhatsApp */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[#071318]/90 border-b border-emerald-500/20">
        <div className="max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <ShieldCheck className="w-3 h-3" /> Dupla Revisão Verificada
              </span>
              <span className="text-[11px] text-slate-400">{ficha.conselho}</span>
            </div>
            <h1 className="text-base font-bold text-white mt-1 leading-tight">{ficha.nome}</h1>
            <p className="text-xs text-slate-400">
              {ficha.instagram_handle} • {ficha.registro_conselho}
            </p>
          </div>
          <a
            href="/"
            className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700 shrink-0"
          >
            Visão Agência
          </a>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-5 space-y-5">
        {toast && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{toast}</span>
          </div>
        )}

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300 space-y-1.5">
          <p className="font-medium text-slate-100">
            Olá! Seu lote semanal já passou pela revisão ética ({ficha.conselho}) e pelas políticas de anúncios da Meta e do Google.
          </p>
          <p className="text-slate-400">
            Aprove em 1 toque pelo celular para agendar automaticamente ou peça ajuste em qualquer peça. Sem precisar de login.
          </p>
        </div>

        {pecas.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-200">
              Nenhuma peça aguardando aprovação neste momento
            </p>
            <p className="text-xs text-slate-400">
              Peças em rascunho ou com revisão alterada ficam retidas internamente até nova liberação da estrategista.
            </p>
          </div>
        ) : (
          pecas.map((peca) => {
            const isApproved = peca.status === "agendado" || peca.status === "publicado" || peca.status === "aprovado_cliente";
            const isAdjust = peca.status === "ajuste_cliente";

            return (
              <article
                key={peca.id}
                className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl"
              >
                {/* Top Card Meta */}
                <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                      {peca.canal}
                    </span>
                    <span className="text-xs text-slate-300 font-medium">
                      {peca.dia_semana} • {peca.formato}
                    </span>
                  </div>
                  {isApproved ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" />{" "}
                      {peca.status === "publicado" ? "Publicado" : "Aprovado & Agendado"}
                    </span>
                  ) : isAdjust ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Ajuste Solicitado
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30">
                      Pronto p/ Aprovar
                    </span>
                  )}
                </div>

                {/* Visual Mockup */}
                <div className="relative aspect-[16/10] bg-slate-950 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={peca.media_url}
                    alt={peca.titulo}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent flex flex-col justify-end p-4">
                    <span className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                      {ficha.conselho} • {ficha.registro_conselho}
                    </span>
                    <h2 className="text-base font-bold text-white leading-snug mt-0.5 drop-shadow">
                      {peca.headline_imagem}
                    </h2>
                  </div>
                </div>

                {/* Caption & Compliance Proof */}
                <div className="p-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-400">{peca.titulo}</div>
                  <div className="text-sm text-slate-200 whitespace-pre-line leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                    {peca.legenda}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 bg-emerald-950/20 border border-emerald-500/20 rounded-xl px-3 py-2">
                    <span className="flex items-center gap-1.5 text-emerald-300 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" /> Revisado por IA + Estrategista Humana
                    </span>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-slate-400">
                      <Hash className="w-3 h-3" /> SHA-256: {peca.content_hash.slice(0, 12)}
                    </span>
                  </div>

                  {peca.feedback_cliente && (
                    <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3">
                      <strong>Seu comentário:</strong> {peca.feedback_cliente}
                    </div>
                  )}

                  {/* Actions */}
                  {!isApproved && (
                    <div className="pt-1 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={() => handleRespond(peca.id, "aprovar")}
                          disabled={busyId === peca.id}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Aprovar Peça
                        </button>
                        <button
                          onClick={() =>
                            setAdjustOpenId(adjustOpenId === peca.id ? null : peca.id)
                          }
                          disabled={busyId === peca.id}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs border border-slate-700 transition cursor-pointer"
                        >
                          <MessageSquareWarning className="w-4 h-4 text-amber-400" />
                          Pedir Ajuste
                        </button>
                      </div>

                      {adjustOpenId === peca.id && (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={3}
                            placeholder="Escreva o que gostaria de ajustar na legenda ou imagem..."
                            value={feedbackMap[peca.id] || ""}
                            onChange={(e) =>
                              setFeedbackMap((prev) => ({
                                ...prev,
                                [peca.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                          />
                          <button
                            onClick={() => handleRespond(peca.id, "pedir_ajuste")}
                            disabled={busyId === peca.id}
                            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" /> Enviar Pedido de Ajuste
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}
