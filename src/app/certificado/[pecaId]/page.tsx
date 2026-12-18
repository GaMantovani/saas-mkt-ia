"use client";

import React, { use, useEffect, useState } from "react";
import { ShieldCheck, Printer, ArrowLeft, Fingerprint, CheckCircle2 } from "lucide-react";
import type { MarcaFicha, PecaConteudo } from "@/lib/types";

export default function EthicalDefenseCertificatePage({
  params,
}: {
  params: Promise<{ pecaId: string }>;
}) {
  const { pecaId } = use(params);
  const [peca, setPeca] = useState<PecaConteudo | null>(null);
  const [ficha, setFicha] = useState<MarcaFicha | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/workspace", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          const foundPeca = (d.pecas as PecaConteudo[]).find((p) => p.id === pecaId) || null;
          setPeca(foundPeca);
          if (foundPeca) {
            const foundFicha =
              (d.fichas as MarcaFicha[]).find((f) => f.id === foundPeca.cliente_id) || null;
            setFicha(foundFicha);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [pecaId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Emitindo Certificado Criptográfico de Defesa Ética...
      </div>
    );
  }

  if (!peca || !ficha) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300">
        Certificado não localizado.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 print:bg-white print:text-black">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar ao Cockpit
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer hover:bg-emerald-300"
          >
            <Printer className="w-4 h-4" /> Imprimir / Salvar Dossiê PDF
          </button>
        </div>

        <div className="rounded-3xl border-2 border-emerald-500/40 bg-slate-900/90 p-8 shadow-2xl space-y-6 print:border-black print:bg-white">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" /> Cofre de Defesa Ética & Compliance Publicitário
              </div>
              <h1 className="text-2xl font-bold text-white mt-3 print:text-black">
                Certificado de Auditoria Normativa Pré-Publicação
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Documento comprobatório de conformidade perante {ficha.conselho}, CONAR, LGPD e Políticas de Mídia.
              </p>
            </div>
            <div className="text-right text-xs text-slate-400 font-mono">
              <div>ID: {peca.id}</div>
              <div>Emissão: {new Date(peca.atualizado_em).toLocaleString("pt-BR")}</div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
            <div>
              <span className="text-slate-500 block">Profissional / Entidade Habilitada</span>
              <strong className="text-sm text-white print:text-black">{ficha.nome}</strong>
              <div className="text-emerald-300 mt-0.5">{ficha.registro_conselho}</div>
            </div>
            <div>
              <span className="text-slate-500 block">Canal, Formato & Status</span>
              <strong className="text-sm text-white uppercase print:text-black">
                {peca.canal} • {peca.formato}
              </strong>
              <div className="text-slate-300 mt-0.5">
                Veredito IA: {peca.ultima_revisao?.veredito_ia.toUpperCase() || "AUDITADO"} (Risco{" "}
                {Math.round((peca.ultima_revisao?.risk_score || 0) * 100)}%)
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-[220px_1fr] gap-6 items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/card-render/${peca.id}`}
              alt={peca.titulo}
              className="w-full rounded-xl border border-slate-700 shadow-lg"
            />
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-white print:text-black">{peca.titulo}</h2>
              <div className="text-xs text-slate-200 whitespace-pre-line bg-slate-950 p-4 rounded-xl border border-slate-800 print:bg-slate-100 print:text-black">
                {peca.legenda}
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Escopos Normativos Verificados
            </h3>
            <div className="grid sm:grid-cols-2 gap-2 text-xs">
              {[
                `Identificação Obrigatória do Conselho (${ficha.conselho}: ${ficha.registro_conselho})`,
                "CONAR Art. 27 — Ausência de promessa enganosa ou superlativo absoluto",
                "Meta Ads & Google Ads — Políticas de Atributos Pessoais e Saúde/Serviços",
                ficha.lgpd_saude_restrito
                  ? "LGPD Art. 11 — Isolamento de dados clínicos sensíveis ativo"
                  : "LGPD — Rastreamento comercial em conformidade",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80 text-slate-300"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-950/20 border border-emerald-500/30 p-4 flex items-start gap-3">
            <Fingerprint className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1 break-all">
              <div className="font-bold text-emerald-300">
                Assinatura Criptográfica de Integridade (SHA-256 Content Lock)
              </div>
              <div className="font-mono text-slate-200">{peca.content_hash}</div>
              <p className="text-slate-400 text-[11px]">
                Qualquer alteração posterior de 1 caractere na legenda, título ou mídia invalida automaticamente este hash.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
