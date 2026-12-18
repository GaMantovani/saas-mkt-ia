"use client";

import React, { useState } from "react";
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Bot,
  Check,
  ArrowRight,
  Globe2,
  Video,
  Megaphone,
  MessageSquareMore,
  Star,
} from "lucide-react";

const PERSONAS = [
  {
    conselho: "CFM",
    label: "Médicos & Clínicas",
    registro: "CRM-SP 194.820 | RQE 88.412",
    bloqueioExemplo: '“Cura definitiva do melasma com resultado garantido em 1 sessão!”',
    reescritaIA:
      "“Protocolo dermatológico individualizado com fotoproteção física e antioxidantes — Dra. Helena Martins (CRM-SP 194.820 | RQE 88.412).”",
    ganhoExtra: "Firewall LGPD Art. 11 evita bloqueio da conta de anúncios na Meta + Recepção 30s sem prescrever remédio.",
  },
  {
    conselho: "CFO",
    label: "Dentistas & Odonto",
    registro: "CRO-SP 118.450 | EPAO 19.220",
    bloqueioExemplo: '“Avaliação gratuita + sorteio de clareamento dental nesta semana!”',
    reescritaIA:
      "“Planejamento digital 3D para reabilitação oral previsível e confortável — RT Dr. Lucas Mendes (CRO-SP 118.450).”",
    ganhoExtra: "Respostas automáticas 5★ no Google Maps sem quebrar sigilo odontológico + Recall semestral de pacientes.",
  },
  {
    conselho: "OAB",
    label: "Advogados & Escritórios",
    registro: "OAB/SP 342.910",
    bloqueioExemplo: '“Sua aposentadoria é causa ganha! Ligue já, consulta grátis hoje!”',
    reescritaIA:
      "“Entenda os documentos PPP e LTCAT exigidos na comprovação de atividade especial no INSS. Conteúdo informativo — OAB/SP 342.910.”",
    ganhoExtra: "100% aderente ao Provimento OAB 205/2021 + Certificado SHA-256 de Defesa Ética para cada publicação.",
  },
  {
    conselho: "SUSEP",
    label: "Corretores de Seguros",
    registro: "SUSEP nº 21.309481-2",
    bloqueioExemplo: '“Plano empresarial com carência zero garantida para todos e 50% de desconto!”',
    reescritaIA:
      "“Estudo comparativo técnico de planos e apólices com aproveitamento de carências conforme normas ANS/operadora — SUSEP nº 21.309481-2.”",
    ganhoExtra: "Motor automático de alerta 60 dias antes do vencimento/renovação de apólices da carteira.",
  },
];

export default function CommercialLandingPage() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [urlSite, setUrlSite] = useState("");
  const [nome, setNome] = useState("");
  const [busy, setBusy] = useState(false);

  const persona = PERSONAS[selectedIdx];

  async function handleQuickStart(e: React.FormEvent) {
    e.preventDefault();
    if (!urlSite.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urlSite,
          nome: nome || undefined,
          conselhoOverride: persona.conselho,
          planoAssinatura: "Agência Full Autopilot (R$ 697/mês)",
        }),
      });
      const json = await res.json();
      if (json.ok) {
        window.location.href = "/";
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100">
      {/* Navbar */}
      <header className="border-b border-slate-800/80 bg-[#060911]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center font-black">
              IA
            </div>
            <span className="font-bold text-white tracking-tight">
              Autopilot<span className="text-emerald-400">Agency</span>{" "}
              <span className="text-xs text-slate-400 font-normal">SaaS Zero-Touch</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#planos"
              className="text-xs text-slate-300 hover:text-white hidden sm:inline"
            >
              Planos & Comparativo
            </a>
            <a
              href="/"
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs transition"
            >
              Abrir Cockpit ao Vivo →
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-16 pb-12 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
          <Zap className="w-3.5 h-3.5" /> 100% Automatizado • Zero Toque Humano • Mais Rápido que Agência Tradicional
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.1]">
          7 Especialistas de IA que rodam{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-300">
            Marca, Conteúdo, Site, Anúncios e WhatsApp
          </span>{" "}
          sozinhos.
        </h1>
        <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Sem depender de agência lenta de R$ 4.000/mês e sem abrir Gerenciador de Anúncios. Tudo auditado automaticamente nas regras do seu conselho (CFM, CFO, OAB, SUSEP, CRP, CRN), você só acompanha os agendamentos entrarem.
        </p>

        {/* Formulário Self-Serve 60 Segundos */}
        <form
          onSubmit={handleQuickStart}
          className="max-w-2xl mx-auto mt-6 bg-slate-900/90 border border-slate-700/80 p-3 rounded-2xl flex flex-col sm:flex-row gap-2.5 shadow-2xl"
        >
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome da clínica/escritório"
            className="sm:w-52 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-3 text-sm text-white focus:outline-none focus:border-emerald-400"
          />
          <input
            required
            type="text"
            value={urlSite}
            onChange={(e) => setUrlSite(e.target.value)}
            placeholder="Seu site ou @instagram (ex: suaclinica.com.br)"
            className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-3 text-sm text-white focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {busy ? "Montando Agência..." : "Ligar Autopilot em 60s"}
          </button>
        </form>
      </section>

      {/* Simulador Interativo por Profissão */}
      <section className="max-w-5xl mx-auto px-4 py-10">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Teste ao vivo por profissão
              </span>
              <h2 className="text-xl font-bold text-white mt-1">
                Veja como a IA auto-corrige infrações éticas antes de publicar
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {PERSONAS.map((p, idx) => (
                <button
                  key={p.conselho}
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    selectedIdx === idx
                      ? "bg-emerald-400 text-slate-950"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {p.label} ({p.conselho})
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-rose-500/30 bg-rose-950/15 p-5 space-y-2">
              <span className="text-[11px] font-bold uppercase text-rose-300">
                ❌ O que uma IA comum ou freelancer postaria (Risco de Processo + Bloqueio Meta)
              </span>
              <p className="text-sm text-rose-100 font-medium">{persona.bloqueioExemplo}</p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/15 p-5 space-y-2">
              <span className="text-[11px] font-bold uppercase text-emerald-300">
                ✅ Auto-Corrigido & Lacrado em SHA-256 pela Nossa Agência IA (0 Toque Humano)
              </span>
              <p className="text-sm text-emerald-100 font-medium">{persona.reescritaIA}</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{persona.ganhoExtra}</span>
          </p>
        </div>
      </section>

      {/* Os 7 Especialistas Autônomos */}
      <section className="max-w-6xl mx-auto px-4 py-12 space-y-8">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Mais completo que a CRIA e 10x mais rápido que agência humana
          </h2>
          <p className="text-sm text-slate-400 mt-2">
            Unimos os 8 melhores motores globais em um único SaaS que trabalha 24/7 sem precisar cobrar reunião de briefing.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Globe2,
              title: "1. Sofia — Onboarding 60s + Site & GEO",
              desc: "Lê seu site, extrai paleta de cores, cria sua Mini-Landing Page oficial (/site/voce) e injeta Schema.org para você ser indicado pelo ChatGPT e Google AI.",
            },
            {
              icon: Sparkles,
              title: "2. Nina — Cards & Carrosséis Diagramados",
              desc: "Gera os slides 1080x1350 prontos na sua identidade visual com seu CRM/CRO/OAB/SUSEP cravado automaticamente no rodapé.",
            },
            {
              icon: Video,
              title: "3. Emerson — Reels, Clone IA & Scanner de Áudio",
              desc: "Roteiriza vídeos de 30s para Clone IA ou Teleprompter e escaneia a transcrição do áudio para cortar frases proibidas pelo conselho.",
            },
            {
              icon: ShieldCheck,
              title: "4. Dra. Clara — Auto-Cura Ética & Cofre SHA-256",
              desc: "Corrige sozinha infrações de conselho + Meta/Google Ads e emite Certificado PDF SHA-256 de Defesa Ética para cada post.",
            },
            {
              icon: Megaphone,
              title: "5. Ícaro — Gestor Autônomo de Meta & Google Ads",
              desc: "Transforma posts campeões em anúncios, otimiza verba sozinho dentro do seu teto diário e protege dados médicos com Firewall LGPD.",
            },
            {
              icon: MessageSquareMore,
              title: "6. Bia — Recepção 30s WhatsApp + Google 5★ + Recall",
              desc: "Atende leads em <30s sem dar diagnóstico proibido, responde avaliações no Google Maps protegendo sigilo e reativa clientes antigos a custo zero.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-2.5"
            >
              <item.icon className="w-6 h-6 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">{item.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Planos Acessíveis */}
      <section id="planos" className="max-w-6xl mx-auto px-4 py-14 space-y-8">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            SaaS Puro • Sem Fidelidade • Sem Humano Atrasando Entrega
          </span>
          <h2 className="text-3xl font-bold text-white mt-2">
            Preço de software, entrega de agência completa
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              name: "Starter Autônomo",
              price: "R$ 197",
              desc: "Presença completa, site e reputação local 100% no piloto automático.",
              highlight: false,
              features: [
                "Calendário mensal + 12 Cards/Carrosséis diagramados",
                "Auto-Cura Ética (CFM, CFO, OAB, SUSEP, CRP, CRN)",
                "Mini-Site Oficial + Otimização ChatGPT (GEO)",
                "Cofre de Defesa Ética com Certificado SHA-256",
                "Respostas automáticas 5★ no Google Meu Negócio",
              ],
            },
            {
              name: "Growth + Ads IA",
              price: "R$ 397",
              desc: "Conteúdo + Tráfego Pago Autônomo captando clientes todos os dias.",
              highlight: true,
              features: [
                "Tudo do Starter + Dobro de peças semanais",
                "Gestor Autônomo de Meta Ads & Google Ads (Zero Gerenciador)",
                "Teto diário de segurança + Firewall CAPI LGPD Saúde",
                "Campanhas Relâmpago Pré-Aprovadas de Tendências",
                "Funil de Medição Real (Cliques → Agendamentos → Fechamentos)",
              ],
            },
            {
              name: "Agência Full Autopilot",
              price: "R$ 697",
              desc: "Substitui agência de R$ 4.500 + ferramenta de recepção no WhatsApp.",
              highlight: false,
              features: [
                "Tudo do Growth + Estúdio Reels & Clone IA",
                "Scanner de Áudio/Transcrição contra infrações faladas",
                "Recepcionista IA 30 segundos no WhatsApp 24/7",
                "Motor de Recall Automático (reativa base inativa a custo zero)",
                "Relatório Executivo Automático toda Sexta-feira",
              ],
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl p-6 flex flex-col justify-between border ${
                plan.highlight
                  ? "border-emerald-400 bg-slate-900 shadow-2xl shadow-emerald-500/10"
                  : "border-slate-800 bg-slate-900/50"
              }`}
            >
              <div className="space-y-4">
                {plan.highlight && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-400 text-slate-950">
                    <Star className="w-3 h-3 fill-slate-950" /> Mais Escolhido
                  </span>
                )}
                <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                  <span className="text-xs text-slate-400">/mês</span>
                </div>
                <p className="text-xs text-slate-400">{plan.desc}</p>
                <ul className="space-y-2.5 pt-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-slate-200">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <a
                href="/"
                className={`mt-6 py-3 rounded-xl font-bold text-xs text-center flex items-center justify-center gap-1.5 transition ${
                  plan.highlight
                    ? "bg-emerald-400 hover:bg-emerald-300 text-slate-950"
                    : "bg-slate-800 hover:bg-slate-700 text-white"
                }`}
              >
                Testar Agora no Cockpit <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
