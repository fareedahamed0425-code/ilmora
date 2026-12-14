import React, { useState } from 'react';

export const POLICY_VERSION = "1.0";

interface LegalConsentModalProps {
  onConsent: () => void;
}

export const LegalConsentModal: React.FC<LegalConsentModalProps> = ({ onConsent }) => {
  const [agreed, setAgreed] = useState(false);

  const handleContinue = () => {
    if (agreed) {
      localStorage.setItem('ilmoraa_policy_consent', JSON.stringify({
        accepted: true,
        version: POLICY_VERSION,
        acceptedAt: Date.now()
      }));
      onConsent();
    }
  };

  const navigateToPolicy = (path: string, e: React.MouseEvent) => {
    e.preventDefault();
    window.history.pushState({}, '', path);
    window.dispatchEvent(new Event('popstate'));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-fade-in selection:bg-indigo-500/30">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl p-6 sm:p-8 max-w-[540px] w-full relative">
        <div className="flex flex-col items-center text-center space-y-5">
          <div className="w-13 h-13 bg-indigo-600 rounded-xl flex items-center justify-center text-white text-2xl shadow-sm">
            ⚖️
          </div>
          
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Welcome to ILMORA
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
              Before exploring your AI study workspace, please review and acknowledge our policies to maintain a secure and productive environment.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5 w-full max-w-md">
            <a
              href="/terms"
              onClick={(e) => navigateToPolicy('/terms', e)}
              className="flex-1 min-w-[100px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5 group shadow-sm"
            >
              <span>📄</span>
              <span className="group-hover:text-indigo-600 dark:group-hover:text-indigo-400">Terms</span>
            </a>
            <a
              href="/privacy"
              onClick={(e) => navigateToPolicy('/privacy', e)}
              className="flex-1 min-w-[100px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5 group shadow-sm"
            >
              <span>🛡️</span>
              <span className="group-hover:text-indigo-600 dark:group-hover:text-indigo-400">Privacy</span>
            </a>
            <a
              href="/cookies"
              onClick={(e) => navigateToPolicy('/cookies', e)}
              className="flex-1 min-w-[100px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-slate-700 dark:text-slate-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5 group shadow-sm"
            >
              <span>🍪</span>
              <span className="group-hover:text-indigo-600 dark:group-hover:text-indigo-400">Cookies</span>
            </a>
          </div>

          <div className="w-full max-w-md bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700 text-left">
            <label className="flex items-start gap-2.5 cursor-pointer group">
              <div className="relative flex items-center justify-center mt-0.5 shrink-0">
                <input 
                  type="checkbox" 
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="w-4 h-4 rounded border-2 border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-900 transition-all cursor-pointer peer appearance-none checked:bg-indigo-600 checked:border-indigo-600"
                />
                <svg className="absolute w-3 h-3 text-white pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="text-xs text-slate-600 dark:text-slate-300 font-medium group-hover:text-slate-900 dark:group-hover:text-white transition-colors leading-snug">
                I have read and agree to the Terms of Service, Privacy Policy, and Cookie Policy.
              </span>
            </label>
          </div>

          <div className="w-full max-w-md pt-0.5">
            <button
              type="button"
              onClick={handleContinue}
              disabled={!agreed}
              className={`w-full py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 shadow-sm ${
                agreed 
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer' 
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              Accept & Enter ILMORA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


