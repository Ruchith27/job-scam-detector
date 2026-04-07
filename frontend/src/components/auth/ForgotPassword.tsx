import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, ArrowLeft, Loader2, KeyRound, Lock, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "../../pages/Index";

interface ForgotPasswordProps {
  onBack: () => void;
  onSuccess: () => void;
}

export default function ForgotPassword({ onBack, onSuccess }: ForgotPasswordProps) {
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRequestOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to send reset email");
      
      toast.success(data.message);
      setStep("reset");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("OTP must be 6 digits");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, new_password: newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Reset failed");
      
      toast.success(data.message);
      onSuccess();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <button onClick={onBack} className="text-slate-400 hover:text-slate-600 mb-4 transition-colors flex items-center gap-1.5 text-sm font-medium">
        <ArrowLeft className="w-4 h-4" /> Back to Login
      </button>

      <AnimatePresence mode="wait">
        {step === "request" && (
          <motion.form 
            key="request"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onSubmit={handleRequestOTP} 
            className="space-y-4"
          >
            <div className="space-y-1 mb-6">
              <h2 className="text-2xl font-bold text-slate-800">Reset Password</h2>
              <p className="text-sm text-slate-500">Enter your email to receive a reset code.</p>
            </div>

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="email" 
                required 
                placeholder="Email Address" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" 
              />
            </div>

            <button type="submit" disabled={loading || !email} className="w-full py-2.5 flex items-center justify-center gap-2 rounded-lg bg-slate-800 text-white font-medium shadow-md hover:bg-slate-700 transition-all hover:scale-[1.02] active:scale-[0.98] mt-2 disabled:opacity-70 disabled:cursor-not-allowed">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Sending..." : "Send Reset Code"}
            </button>
          </motion.form>
        )}

        {step === "reset" && (
          <motion.form 
            key="reset"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onSubmit={handleResetPassword} 
            className="space-y-4"
          >
            <div className="space-y-1 mb-6">
              <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-slate-400" /> Enter Code
              </h2>
              <p className="text-sm text-slate-500">We sent a 6-digit code to your email/phone.</p>
            </div>

            <input 
              type="text" 
              required 
              maxLength={6}
              placeholder="••••••" 
              value={otp} 
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              className="w-full text-center tracking-[1em] font-mono text-xl py-3 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors bg-slate-50 outline-none" 
            />

            <div className="relative mt-4">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type={showPassword ? "text" : "password"} 
                required 
                placeholder="New Password" 
                value={newPassword} 
                onChange={(e) => setNewPassword(e.target.value)} 
                className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" 
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button type="submit" disabled={loading || otp.length < 6 || !newPassword} className="w-full py-2.5 flex items-center justify-center gap-2 rounded-lg bg-slate-800 text-white font-medium shadow-md hover:bg-slate-700 transition-all hover:scale-[1.02] active:scale-[0.98] mt-4 disabled:opacity-70 disabled:cursor-not-allowed">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
