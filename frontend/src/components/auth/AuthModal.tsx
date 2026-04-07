import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import Login from "./Login";
import Signup from "./Signup";
import ForgotPassword from "./ForgotPassword";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "login" | "signup";
}

export default function AuthModal({ isOpen, onClose, defaultTab = "login" }: AuthModalProps) {
  type Step = "login" | "signup" | "forgot";
  const [step, setStep] = useState<Step>(defaultTab);

  useEffect(() => {
    if (isOpen) {
      setStep(defaultTab);
    }
  }, [isOpen, defaultTab]);

  if (!isOpen) return null;

  const handleSuccess = () => {
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100]"
            onClick={onClose}
          />

          <div className="fixed inset-0 flex items-center justify-center p-4 z-[101] pointer-events-none">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.3 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-sm pointer-events-auto relative overflow-hidden"
            >
              {/* Close Button */}
              <button
                onClick={onClose}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors z-10"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Content */}
              <div className="p-6 pt-8 min-h-[400px] flex items-center">
                <AnimatePresence mode="wait">
                  
                  {step === "login" && (
                    <Login 
                      key="login" 
                      onSwitch={() => setStep("signup")} 
                      onSwitchToForgot={() => setStep("forgot")}
                      onSuccess={handleSuccess}
                    />
                  )}

                  {step === "signup" && (
                    <Signup 
                      key="signup" 
                      onSwitch={() => setStep("login")} 
                      onSuccess={() => setStep("login")} 
                    />
                  )}

                  {step === "forgot" && (
                    <ForgotPassword
                      key="forgot"
                      onBack={() => setStep("login")}
                      onSuccess={() => setStep("login")}
                    />
                  )}

                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
} 