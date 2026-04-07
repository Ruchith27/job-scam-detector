import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  CheckCircle,
  AlertTriangle,
  XCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Tag,
  MessageSquare,
  Bot,
  Fingerprint,
  Languages,
  Workflow,
  UserX,
  Brain,
  MapPin,
  Link2,
  ShieldOff,
  BadgeCheck,
  ArrowLeft,
  Building2,
  User,
  MapPinned,
  Sparkles,
  Search,
} from "lucide-react";
import type { AnalysisResult, Flag } from "./Index";
import SiteFooter from "@/components/SiteFooter";

const verdictConfig = {
  Safe: {
    icon: ShieldCheck,
    title: "Looks Legitimate",
    subtitle: "This job posting appears safe with no major warnings.",
    color: "text-emerald-700",
    bg: "bg-emerald-50 border border-emerald-200",
    barColor: "bg-emerald-500",
  },
  Suspicious: {
    icon: ShieldAlert,
    title: "Potentially Suspicious",
    subtitle: "Some warning signs detected — review the details carefully.",
    color: "text-amber-700",
    bg: "bg-amber-50 border border-amber-200",
    barColor: "bg-amber-500",
  },
  Scam: {
    icon: ShieldX,
    title: "Likely a Scam",
    subtitle: "Multiple critical red flags detected. Do not apply.",
    color: "text-rose-700",
    bg: "bg-rose-50 border border-rose-200",
    barColor: "bg-rose-600",
  },
};

const flagIcons = {
  safe: CheckCircle,
  warning: AlertTriangle,
  danger: XCircle,
};

const flagColors = {
  safe: "text-emerald-600",
  warning: "text-amber-600",
  danger: "text-rose-600",
};

const flagBg = {
  safe: "bg-emerald-50/50 border-emerald-100",
  warning: "bg-amber-50/50 border-amber-100",
  danger: "bg-rose-50/50 border-rose-100",
};

const FlagItem = ({ flag, index }: { flag: Flag; index: number }) => {
  const [expanded, setExpanded] = useState(false);
  const FlagIcon = flagIcons[flag.type];

  return (
    <motion.li
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + index * 0.05 }}
      className={`rounded-xl border p-4 ${flagBg[flag.type]} cursor-pointer transition-all hover:bg-white hover:shadow-sm`}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start gap-3">
        <FlagIcon className={`w-5 h-5 mt-0.5 shrink-0 ${flagColors[flag.type]}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">
              {flag.label}
            </span>
            {expanded ? (
              <ChevronUp className="w-4 h-4 shrink-0 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
            )}
          </div>
          {expanded && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="text-xs text-slate-600 mt-2 leading-relaxed"
            >
              {flag.detail}
            </motion.p>
          )}
        </div>
      </div>
    </motion.li>
  );
};

// --- Entity GRID ---
const ENTITY_META: Record<string, any> = {
  ORG: { label: "Organisation", icon: Building2, cardBg: "bg-blue-50/50", cardBorder: "border-blue-100", badgeBg: "bg-blue-100", badgeText: "text-blue-700", pillBg: "bg-white", pillText: "text-slate-700", pillBorder: "border-blue-200", countColor: "text-blue-600" },
  PER: { label: "Person", icon: User, cardBg: "bg-violet-50/50", cardBorder: "border-violet-100", badgeBg: "bg-violet-100", badgeText: "text-violet-700", pillBg: "bg-white", pillText: "text-slate-700", pillBorder: "border-violet-200", countColor: "text-violet-600" },
  LOC: { label: "Location", icon: MapPinned, cardBg: "bg-emerald-50/50", cardBorder: "border-emerald-100", badgeBg: "bg-emerald-100", badgeText: "text-emerald-700", pillBg: "bg-white", pillText: "text-slate-700", pillBorder: "border-emerald-200", countColor: "text-emerald-600" },
  MISC: { label: "Misc", icon: Sparkles, cardBg: "bg-amber-50/50", cardBorder: "border-amber-100", badgeBg: "bg-amber-100", badgeText: "text-amber-700", pillBg: "bg-white", pillText: "text-slate-700", pillBorder: "border-amber-200", countColor: "text-amber-600" },
};

const DEFAULT_ENTITY_META = { label: "Entity", icon: Tag, cardBg: "bg-slate-50/50", cardBorder: "border-slate-200", badgeBg: "bg-slate-200", badgeText: "text-slate-700", pillBg: "bg-white", pillText: "text-slate-700", pillBorder: "border-slate-200", countColor: "text-slate-500" };

const EntityGrid = ({ entities }: { entities: any[] }) => {
  const grouped = entities.reduce<Record<string, any[]>>((acc, ent) => {
    const key = ent.entity;
    if (!acc[key]) acc[key] = [];
    acc[key].push(ent);
    return acc;
  }, {});

  const order = ["ORG", "PER", "LOC", "MISC"];
  const sortedKeys = [...order.filter((k) => grouped[k]), ...Object.keys(grouped).filter((k) => !order.includes(k))];

  if (!entities || entities.length === 0) return <p className="text-sm text-slate-500 p-4 font-medium italic">No entities extracted.</p>;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {sortedKeys.map((type, gi) => {
        const meta = ENTITY_META[type] ?? DEFAULT_ENTITY_META;
        const Icon = meta.icon;
        const items = grouped[type];

        return (
          <motion.div key={type} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * gi }} className={`rounded-xl border p-4 ${meta.cardBg} ${meta.cardBorder}`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md ${meta.badgeBg} ${meta.badgeText}`}>
                <Icon className="w-3 h-3" /> {meta.label}
              </span>
              <span className={`text-[11px] font-semibold ${meta.countColor}`}>{items.length} found</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {items.map((ent, ei) => (
                <motion.span key={ei} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 * gi + 0.05 * ei }} className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg border ${meta.pillBg} ${meta.pillText} ${meta.pillBorder} shadow-sm`}>
                  <Icon className="w-3.5 h-3.5 opacity-40" /> {ent.word}
                </motion.span>
              ))}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};

// --- EXPLANATION PARSER ---
function parseExplanation(raw: string) {
  const sections: any[] = [];
  const remaining = raw.trim();

  const classifierMatch = remaining.match(/The zero-shot AI classifier[^.]+\.[^)]+\)\.?/);
  if (classifierMatch) sections.push({ kind: "classifier", text: classifierMatch[0].trim() });

  const semanticMatch = remaining.match(/Semantic(?:\s+embedding)?\s+analysis[^.]*\.|Semantic similarity[^.]*\.|sentence embedding[^.]*\./i);
  if (semanticMatch) sections.push({ kind: "semantic", text: semanticMatch[0].trim() });

  const linguisticMatches = remaining.match(/Linguistic analysis[^.]*\.|The posting scored[^.]*\.|The stated compensation[^.]*\.|Entity mismatch[^.]*\.|Writing quality[^.]*\./gi);
  if (linguisticMatches && linguisticMatches.length > 0) sections.push({ kind: "linguistic", text: linguisticMatches.join(" ").trim() });

  const hypeMatch = remaining.match(/Hype\/manipulation language[^.]*\.[^.]*\./i);
  if (hypeMatch) sections.push({ kind: "sentiment", text: hypeMatch[0].trim() });

  const toxicMatch = remaining.match(/The toxicity model[^.]*\.[^.]*\./i);
  if (toxicMatch) sections.push({ kind: "toxicity", text: toxicMatch[0].trim() });

  const corpMatch = remaining.match(/Corporate forensics raised[^:]+:\s*([\s\S]+?)(?=⛔|⚠️|✅|$)/);
  if (corpMatch) {
    const inner = corpMatch[1].trim();
    const flags = inner.split(/\s*\|\s*/).map((f) => f.trim()).filter(Boolean);
    sections.push({ kind: "corporate", flags });
  }

  const recMatch = remaining.match(/(⛔|⚠️|✅)\s*Final Recommendation[^—]*—\s*([^.]+\.?.*?)$/);
  if (recMatch) {
    const emoji = recMatch[1];
    sections.push({ kind: "recommendation", level: emoji === "✅" ? "safe" : emoji === "⚠️" ? "warning" : "danger", text: recMatch[0].trim() });
  }

  if (sections.length === 0) sections.push({ kind: "generic", text: raw });
  return sections;
}

const SECTION_META: Record<string, any> = {
  classifier: { icon: Bot, label: "AI Classifier", accent: "text-blue-600", bg: "bg-blue-50/40 border-blue-100" },
  semantic: { icon: Fingerprint, label: "Semantic Similarity", accent: "text-violet-600", bg: "bg-violet-50/40 border-violet-100" },
  linguistic: { icon: Languages, label: "Linguistic Forensics", accent: "text-emerald-700", bg: "bg-emerald-50/40 border-emerald-100" },
  sentiment: { icon: Brain, label: "Hype / Sentiment", accent: "text-amber-600", bg: "bg-amber-50/40 border-amber-100" },
  toxicity: { icon: ShieldOff, label: "Coercive Language", accent: "text-rose-600", bg: "bg-rose-50/40 border-rose-100" },
  corporate: { icon: Workflow, label: "Corporate Forensics", accent: "text-slate-700", bg: "bg-slate-50/40 border-slate-200" },
  recommendation: { icon: BadgeCheck, label: "Final Recommendation", accent: "text-slate-800", bg: "bg-slate-100/50 border-slate-200" },
  generic: { icon: MessageSquare, label: "Note", accent: "text-slate-600", bg: "bg-slate-50/50 border-slate-200" },
};

const ExplanationRenderer = ({ text }: { text: string }) => {
  const sections = parseExplanation(text);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {sections.map((section, idx) => {
        if (section.kind === "corporate") {
          const meta = SECTION_META.corporate;
          const Icon = meta.icon;
          return (
            <motion.div key={idx} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * idx }} className={`rounded-xl border p-5 ${meta.bg} md:col-span-2`}>
              <div className="flex items-center gap-2 mb-4 border-b border-slate-200 pb-3">
                <Icon className={`w-5 h-5 shrink-0 ${meta.accent}`} />
                <span className={`text-sm font-semibold tracking-wide ${meta.accent}`}>Corporate Forensics Overview</span>
                <span className="ml-auto text-xs font-semibold bg-white border border-slate-200 text-slate-600 px-2.5 py-1 rounded-full shadow-sm">{section.flags.length} Flags Raised</span>
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {section.flags.map((flag: string, fi: number) => {
                  const FlagIcon = /grammar|language/i.test(flag) ? Languages : /communication|job|domain/i.test(flag) ? Link2 : AlertTriangle;
                  return (
                    <li key={fi} className="flex items-start gap-3 bg-white border border-slate-100 rounded-lg p-3 shadow-sm">
                      <FlagIcon className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                      <span className="text-sm font-medium text-slate-700 leading-relaxed">{flag}</span>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          );
        }

        const meta = SECTION_META[section.kind] || SECTION_META.generic;
        const Icon = meta.icon;

        if (section.kind === "recommendation") {
          return (
            <motion.div key={idx} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-5 bg-slate-800 text-white md:col-span-2 shadow-lg`}>
              <div className="flex items-start gap-3">
                <BadgeCheck className="w-6 h-6 shrink-0 mt-0.5 text-emerald-400" />
                <div>
                  <h4 className="text-sm font-semibold opacity-80 mb-1 tracking-wider uppercase">Recommendation</h4>
                  <p className="text-base font-medium leading-relaxed">{section.text.replace(/^(⛔|⚠️|✅)\s*/, "")}</p>
                </div>
              </div>
            </motion.div>
          );
        }

        return (
          <motion.div key={idx} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * idx }} className={`rounded-xl border p-5 ${meta.bg} shadow-sm bg-white`}>
            <div className="flex items-center gap-2 mb-3">
              <div className={`p-2 rounded-lg bg-white border border-slate-100 shadow-sm`}>
                <Icon className={`w-4 h-4 shrink-0 ${meta.accent}`} />
              </div>
              <span className={`text-sm font-semibold ${meta.accent}`}>{meta.label}</span>
            </div>
            <p className="text-sm font-medium text-slate-600 leading-relaxed pl-1">{section.text}</p>
          </motion.div>
        );
      })}
    </div>
  );
};

export default function ResultsDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { result?: AnalysisResult; screenshot?: string | null };

  const [activeTab, setActiveTab] = useState<"overview" | "ai" | "entities">("overview");

  if (!state || !state.result) {
    return <Navigate to="/" replace />;
  }

  const { result, screenshot } = state;
  const config = verdictConfig[result.decision];
  const VerdictIcon = config.icon;
  const trustScore = Math.max(0, 100 - result.risk_score);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="container max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#2c3e50] flex items-center justify-center shadow-sm">
              <Search className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold text-lg tracking-tight text-slate-800">Job Scam Detector</span>
          </div>
          <button
            onClick={() => navigate("/")}
            className="text-sm font-semibold flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            New Analysis
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Sidebar (Score / Summary) */}
          <div className="lg:col-span-4 space-y-6">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 overflow-hidden relative">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-slate-200 via-slate-300 to-slate-200" />
              
              <div className={`p-4 rounded-xl flex items-start gap-4 mb-8 mt-2 ${config.bg}`}>
                <div className="mt-1 bg-white p-2 rounded-lg shadow-sm border border-black/5">
                  <VerdictIcon className={`w-8 h-8 ${config.color}`} />
                </div>
                <div>
                  <h2 className={`text-xl font-bold ${config.color} mb-1 tracking-tight`}>{config.title}</h2>
                  <p className="text-sm font-medium text-slate-600 leading-snug">{config.subtitle}</p>
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-slate-600">Risk Assessment</span>
                    <span className="text-sm font-bold text-slate-900">{result.risk_score} / 100</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden outline outline-1 outline-slate-200/50">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${result.risk_score}%` }} transition={{ duration: 0.8 }} className={`h-full rounded-full ${config.barColor}`} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-slate-600">Trust Score</span>
                    <span className="text-sm font-bold text-slate-900">{trustScore} / 100</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden outline outline-1 outline-slate-200/50">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${trustScore}%` }} transition={{ duration: 0.8, delay: 0.2 }} className="h-full rounded-full bg-emerald-500" />
                  </div>
                </div>
              </div>
            </motion.div>

            {screenshot && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                <h3 className="text-sm font-semibold text-slate-700 mb-3 px-1">Analyzed Document</h3>
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                  <img src={screenshot} alt="Captured job posting" className="w-full object-contain max-h-64" />
                </div>
              </motion.div>
            )}
          </div>

          {/* Right Main Area */}
          <div className="lg:col-span-8 flex flex-col min-h-[500px]">
            {/* Tabs */}
            <div className="bg-white px-2 py-2 rounded-xl border border-slate-200 shadow-sm mb-6 flex gap-2">
              <button onClick={() => setActiveTab("overview")} className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${activeTab === "overview" ? "bg-slate-100 text-slate-900 shadow-sm border border-slate-300" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
                Detailed Analysis
              </button>
              {result.explanation && (
                <button onClick={() => setActiveTab("ai")} className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${activeTab === "ai" ? "bg-slate-100 text-slate-900 shadow-sm border border-slate-300" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
                  AI Insights
                </button>
              )}
              {result.entities && result.entities.length > 0 && (
                <button onClick={() => setActiveTab("entities")} className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all ${activeTab === "entities" ? "bg-slate-100 text-slate-900 shadow-sm border border-slate-300" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"}`}>
                  Extracted Entities
                </button>
              )}
            </div>

            {/* Tab Contents */}
            <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 lg:p-8">
              <AnimatePresence mode="wait">
                {activeTab === "overview" && (
                  <motion.div key="overview" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
                    <div className="mb-6">
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Red Flags Detected</h3>
                      <p className="text-sm font-medium text-slate-500">Review the strict rule-based indicators flagged by our engine.</p>
                    </div>
                    {result.flags.length > 0 ? (
                      <ul className="space-y-3">
                        {result.flags.map((f, i) => (
                          <FlagItem key={i} flag={f} index={i} />
                        ))}
                      </ul>
                    ) : (
                      <div className="text-center py-12 border-2 border-dashed border-slate-200 rounded-xl">
                        <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                        <p className="text-slate-600 font-medium font-sans">No immediate red flags detected.</p>
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === "ai" && result.explanation && (
                  <motion.div key="ai" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
                    <div className="mb-6">
                      <h3 className="text-xl font-bold text-slate-900 mb-2">AI Linguistic Analysis</h3>
                      <p className="text-sm font-medium text-slate-500">See how our deep learning models interpreted the semantic and linguistic patterns.</p>
                    </div>
                    <ExplanationRenderer text={result.explanation} />
                  </motion.div>
                )}

                {activeTab === "entities" && result.entities && (
                  <motion.div key="entities" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
                    <div className="mb-6">
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Named Entity Recognition</h3>
                      <p className="text-sm font-medium text-slate-500">Key information points extracted directly from the posting text.</p>
                    </div>
                    <EntityGrid entities={result.entities} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

        </div>
      </main>
      
      <SiteFooter />
    </div>
  );
}
