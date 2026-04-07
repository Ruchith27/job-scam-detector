import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Shield, Star } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import JobForm from "@/components/JobForm";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "../context/AuthContext";
import AuthModal from "@/components/auth/AuthModal";

export const API_BASE = "http://localhost:8000";




export interface JobData {
  title: string;
  company: string;
  salary: string;
  description: string;
  contactEmail: string;
  screenshot: string | null;
}

export interface Flag {
  label: string;
  detail: string;
  type: "danger" | "warning" | "safe";
}

export interface Entity {
  word: string;
  entity: string;
}

export interface AnalysisResult {
  decision: "Safe" | "Suspicious" | "Scam";
  risk_score: number;
  flags: Flag[];
  entities: Entity[];
  explanation: string;
}

const Index = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    if (!user && !sessionStorage.getItem("authPrompted")) {
      const timer = setTimeout(() => {
        setShowAuthModal(true);
        sessionStorage.setItem("authPrompted", "true");
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [user]);

  const handleAnalyze = async (data: JobData & { inputMode?: string }) => {
    setIsAnalyzing(true);
    setScreenshot(data.screenshot);

    try {
      let response: Response;

      if (data.inputMode === "screenshot" && data.screenshot) {
        const base64 = data.screenshot.split(",")[1] ?? data.screenshot;
        response = await fetch(`${API_BASE}/analyze-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image_base64: base64 }),
        });
      } else {
        response = await fetch(`${API_BASE}/analyze-text`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: data.title,
            company: data.company,
            salary: data.salary,
            description: data.description,
            contact_email: data.contactEmail,
          }),
        });
      }

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        toast.error(err?.detail ?? "Analysis failed. Please try again.");
        return;
      }

      const analysisData: AnalysisResult = await response.json();
      navigate("/results", { state: { result: analysisData, screenshot: data.screenshot } });
    } catch (err) {
      console.error("Analysis error:", err);
      toast.error(
        "Could not reach the backend. Make sure it is running on port 8000."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setScreenshot(null);
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br  from-[#bdc3c7] via-[#2c3e50] to-[#2c3e50]">
      {/* Top Header Area */}
      <div className="absolute top-0 left-0 w-full p-6 flex items-center justify-between z-20">
        <div className="flex items-center gap-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 shadow-lg shadow-black/20">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl md:text-2xl font-bold font-hero text-white/95 tracking-tight hero-headline-shadow">
            Job Scam Detector
          </span>
        </div>

        <div>
          {user ? (
            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-sm border border-white/20 px-4 py-2 rounded-full shadow-sm text-white text-sm font-medium">
              <span>{user.name}</span>
              <div className="w-px h-4 bg-white/30" />
              <button onClick={logout} className="hover:text-amber-300 transition-colors">
                Logout
              </button>
            </div>
          ) : (
            <button 
              onClick={() => setShowAuthModal(true)}
              className="bg-white/10 backdrop-blur-sm border border-white/20 px-4 py-2 rounded-full shadow-sm text-white text-sm font-medium hover:bg-white/20 transition-all hover:scale-105 active:scale-95"
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 container max-w-2xl mx-auto flex-1 px-4 py-16 md:py-24">
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12 mt-8"
        >
          <h1 className="text-3xl md:text-5xl font-semibold font-sans text-white/95 tracking-tight leading-tight mb-4 drop-shadow-md">
            Verify Today, <br className="hidden md:block" /> Avoid Scams Tomorrow
          </h1>
          <p className="text-sky-50/90 text-base max-w-md mx-auto drop-shadow-sm">
            Upload a screenshot or enter job details — our AI will flag scam
            indicators instantly.
          </p>
        </motion.header>

        <AnimatePresence mode="wait">
          {!isAnalyzing && (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
            >
              <JobForm onSubmit={handleAnalyze} />
            </motion.div>
          )}

          {isAnalyzing && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl p-12 text-center"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="inline-flex items-center justify-center w-14 h-14 rounded-full gradient-bg mb-4"
              >
                <Search className="w-6 h-6 text-primary-foreground" />
              </motion.div>
              <p className="text-foreground font-display font-medium text-lg">
                Analyzing job posting...
              </p>
              <p className="text-muted-foreground text-sm mt-1">
              Running AI Analysis...
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      

      <SiteFooter />
      <AuthModal 
        isOpen={showAuthModal} 
        onClose={() => setShowAuthModal(false)} 
        defaultTab="login" 
      />
    </div>
  );
};

export default Index;
