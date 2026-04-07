import { useState } from "react";
import { motion } from "framer-motion";
import { User, Mail, Lock, Phone, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { API_BASE } from "../../pages/Index";

interface SignupProps {
  onSuccess: () => void;
  onSwitch: () => void;
}

export default function Signup({ onSuccess, onSwitch }: SignupProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: ""
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (formData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE || "http://localhost:8000"}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone_number: formData.phone,
          password: formData.password
        })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Signup failed");
      
      toast.success("Account created successfully! Please login.");
      onSwitch(); // switch to login form
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      onSubmit={handleSubmit} 
      className="space-y-4 w-full"
    >
      <div className="space-y-1 mt-2 mb-4">
        <h2 className="text-2xl font-bold text-slate-800">Create Account</h2>
        <p className="text-sm text-slate-500">Sign up to access advanced features</p>
      </div>

      <div className="relative">
        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input name="name" type="text" required placeholder="Full Name" value={formData.name} onChange={handleChange} className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" />
      </div>

      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input name="email" type="email" required placeholder="Email Address" value={formData.email} onChange={handleChange} className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" />
      </div>

      <div className="relative">
        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input name="phone" type="tel" required placeholder="Phone Number (for OTP)" value={formData.phone} onChange={handleChange} className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input name="password" type={showPassword ? "text" : "password"} required placeholder="Password" value={formData.password} onChange={handleChange} className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} required placeholder="Confirm" value={formData.confirmPassword} onChange={handleChange} className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-slate-200 focus:border-slate-400 focus:ring-1 focus:ring-slate-400 transition-colors text-sm bg-slate-50 outline-none" />
          <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <button type="submit" disabled={loading} className="w-full py-2.5 flex items-center justify-center gap-2 rounded-lg bg-slate-800 text-white font-medium shadow-md hover:bg-slate-700 transition-all hover:scale-[1.02] active:scale-[0.98] mt-2 disabled:opacity-70 disabled:cursor-not-allowed">
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {loading ? "Creating..." : "Create Account"}
      </button>

      <p className="text-center text-sm text-slate-500 mt-4">
        Already have an account?{" "}
        <button type="button" onClick={onSwitch} className="font-semibold text-slate-800 underline underline-offset-4">Log in</button>
      </p>
    </motion.form>
  );
}
