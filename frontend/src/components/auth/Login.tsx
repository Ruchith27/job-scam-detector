import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "../../pages/Index";
import { useAuth } from "../../context/AuthContext";

interface LoginProps {
  onSwitch: () => void;
  onSwitchToForgot: () => void;
  onSuccess: () => void; // ✅ to close modal
}

export default function Login({
  onSwitch,
  onSwitchToForgot,
  onSuccess
}: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: "",
    password: ""
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE || "http://localhost:8000"}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "Login failed");
      }

      // ✅ Save user + token
      login(data.user, data.access_token);

      toast.success("Login successful 🚀");

      // ✅ CLOSE MODAL
      onSuccess();

    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      onSubmit={handleSubmit}
      className="space-y-4 w-full"
    >
      {/* Header */}
      <div className="space-y-1 mt-2 mb-4">
        <h2 className="text-2xl font-bold text-slate-800">Welcome Back</h2>
        <p className="text-sm text-slate-500">
          Login using your email and password
        </p>
      </div>

      {/* Email */}
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          name="email"
          type="email"
          required
          placeholder="Email Address"
          value={formData.email}
          onChange={handleChange}
          className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none"
        />
      </div>

      {/* Password */}
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          name="password"
          type={showPassword ? "text" : "password"}
          required
          placeholder="Password"
          value={formData.password}
          onChange={handleChange}
          className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
        >
          {showPassword ? (
            <EyeOff className="w-4 h-4" />
          ) : (
            <Eye className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Forgot Password */}
      <div className="flex items-center justify-between mt-1">
        <span></span>
        <button
          type="button"
          onClick={onSwitchToForgot}
          className="text-sm font-semibold text-slate-800 hover:underline"
        >
          Forgot password?
        </button>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 flex items-center justify-center gap-2 rounded-lg bg-slate-800 text-white font-medium shadow-md hover:bg-slate-700 transition-all hover:scale-[1.02] active:scale-[0.98] mt-2 disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {loading ? "Logging in..." : "Login"}
      </button>

      {/* Switch to Signup */}
      <p className="text-center text-sm text-slate-500 mt-4">
        New here?{" "}
        <button
          type="button"
          onClick={onSwitch}
          className="font-semibold text-slate-800 underline underline-offset-4"
        >
          Sign up
        </button>
      </p>
    </motion.form>
  );
}