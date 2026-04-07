import { Github, Instagram, Linkedin, Shield, Twitter } from "lucide-react";

const social = [
  { label: "LinkedIn", href: "#", Icon: Linkedin },
  { label: "Twitter (X)", href: "#", Icon: Twitter },
  { label: "GitHub", href: "#", Icon: Github },
  { label: "Instagram", href: "#", Icon: Instagram },
] as const;

const SiteFooter = () => {
  return (
    <footer className="w-full mt-auto border-t border-white/10 bg-[#1e2a38]">
      <div className="container max-w-4xl mx-auto px-4 py-10 md:py-12">
        <div className="flex flex-col items-center gap-8 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/15">
              <Shield className="h-5 w-5 text-sky-300" aria-hidden />
            </span>
            <span className="font-hero text-lg font-semibold tracking-tight text-white">
              Job Scam Detector
            </span>
          </div>
          <nav
            className="flex flex-wrap items-center justify-center gap-3"
            aria-label="Social media"
          >
            {social.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-all duration-300 hover:scale-110 hover:border-blue-400/50 hover:bg-white/10 hover:text-white hover:shadow-lg"
                onClick={(e) => {
                  if (href === "#") e.preventDefault();
                }}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </a>
            ))}
          </nav>
        </div>
        <p className="mt-8 text-center text-sm text-slate-500">
          © 2026 Job Scam Detector. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default SiteFooter;
