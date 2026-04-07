import { useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  Briefcase,
  Building2,
  IndianRupee,
  Mail,
  FileText,
  ArrowRight,
  ImagePlus,
  X,
  Camera,
  PenLine,
} from "lucide-react";
import type { JobData } from "@/pages/Index";

interface JobFormProps {
  onSubmit: (data: JobData & { inputMode: string }) => void;
}

type InputMode = "screenshot" | "manual";

const JobForm = ({ onSubmit }: JobFormProps) => {
  const [mode, setMode] = useState<InputMode>("screenshot");
  const [form, setForm] = useState<JobData>({
    title: "",
    company: "",
    salary: "",
    description: "",
    contactEmail: "",
    screenshot: null,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ ...form, inputMode: mode });
  };

  const update = (field: keyof JobData, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () =>
        setForm((prev) => ({ ...prev, screenshot: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  const removeScreenshot = () => {
    setForm((prev) => ({ ...prev, screenshot: null }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const fields: {
    key: keyof Omit<JobData, "screenshot">;
    label: string;
    icon: typeof Briefcase;
    placeholder: string;
    textarea?: boolean;
  }[] = [
    {
      key: "title",
      label: "Job Title / Role",
      icon: Briefcase,
      placeholder: "e.g. Senior Software Engineer",
    },
    {
      key: "company",
      label: "Company Name",
      icon: Building2,
      placeholder: "e.g. Acme Corp",
    },
    {
      key: "salary",
      label: "Salary Offered",
      icon: IndianRupee,
      placeholder: "e.g. ₹6,00,000 / $80,000",
    },
    {
      key: "contactEmail",
      label: "Contact Email",
      icon: Mail,
      placeholder: "e.g. hr@company.com",
    },
    {
      key: "description",
      label: "Job Description",
      icon: FileText,
      placeholder: "Paste the full job description here…",
      textarea: true,
    },
  ];

  const isScreenshotValid = mode === "screenshot" && !!form.screenshot;
  const isManualValid =
    mode === "manual" &&
    !!form.title &&
    !!form.description &&
    !!form.contactEmail;
  const canSubmit = isScreenshotValid || isManualValid;

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-card rounded-2xl p-6 md:p-8 space-y-6"
    >
      {/* Mode toggle */}
      <div className="flex gap-2 p-1 rounded-xl bg-secondary/60">
        {(["screenshot", "manual"] as InputMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 hover:scale-105 hover:shadow-md ${
              mode === m
                ? "bg-[#2c3e50] border border-white/10 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground bg-transparent"
            }`}
          >
            {m === "screenshot" ? (
              <Camera className="w-4 h-4" />
            ) : (
              <PenLine className="w-4 h-4" />
            )}
            {m === "screenshot" ? "Upload Screenshot" : "Enter Details"}
          </button>
        ))}
      </div>

      {/* Screenshot mode */}
      {mode === "screenshot" && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          <p className="text-sm text-muted-foreground">
            Upload a screenshot of the job posting and we'll use OCR to extract
            the text and analyze it for scam indicators.
          </p>

          {!form.screenshot ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-border hover:border-blue-500/40 bg-background/40 py-12 flex flex-col items-center gap-3 transition-all duration-300 hover:scale-[1.02] hover:shadow-sm group"
            >
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <ImagePlus className="w-6 h-6 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
              <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                Click to upload a job posting screenshot
              </span>
              <span className="text-xs text-muted-foreground">
                PNG, JPG up to 10 MB
              </span>
            </button>
          ) : (
            <div className="relative rounded-xl overflow-hidden border border-border">
              <img
                src={form.screenshot}
                alt="Job posting screenshot"
                className="w-full max-h-64 object-cover"
              />
              <button
                type="button"
                onClick={removeScreenshot}
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-foreground/70 text-background flex items-center justify-center hover:bg-foreground/90 transition-all duration-300 hover:scale-110"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </motion.div>
      )}

      {/* Manual mode */}
      {mode === "manual" && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5"
        >
          {fields.map(({ key, label, icon: Icon, placeholder, textarea }, i) => (
            <motion.div
              key={key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
            >
              <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                <Icon className="w-4 h-4 text-primary" />
                {label}
              </label>
              {textarea ? (
                <textarea
                  value={form[key] as string}
                  onChange={(e) => update(key, e.target.value)}
                  placeholder={placeholder}
                  rows={4}
                  className="w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition resize-none"
                />
              ) : (
                <input
                  type={key === "contactEmail" ? "email" : "text"}
                  value={form[key] as string}
                  onChange={(e) => update(key, e.target.value)}
                  placeholder={placeholder}
                  className="w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
                />
              )}
            </motion.div>
          ))}
        </motion.div>
      )}

      <motion.button
        type="submit"
        disabled={!canSubmit}
        whileHover={canSubmit ? { scale: 1.03 } : {}}
        whileTap={canSubmit ? { scale: 0.98 } : {}}
        className={`w-full font-display font-semibold py-3.5 rounded-2xl flex items-center justify-center gap-2 transition-all duration-300 ${
          canSubmit
            ? "bg-white text-[#2c3e50] shadow-xl hover:shadow-2xl hover:bg-gray-50 hover:-translate-y-0.5"
            : "bg-white/50 text-[#2c3e50]/50 cursor-not-allowed"
        }`}
      >
        Analyze Job Posting
        <ArrowRight className="w-4 h-4" />
      </motion.button>
    </form>
  );
};

export default JobForm;
