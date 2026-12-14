import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface LegalPolicyPageProps {
  policyType: 'terms' | 'privacy' | 'cookies';
  onBack?: () => void;
}

export const LegalPolicyPage: React.FC<LegalPolicyPageProps> = ({ policyType: initialPolicyType, onBack }) => {
  const [activePolicy, setActivePolicy] = useState<'terms' | 'privacy' | 'cookies'>(initialPolicyType);
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActivePolicy(initialPolicyType);
  }, [initialPolicyType]);

  useEffect(() => {
    const fetchPolicy = async () => {
      setLoading(true);
      setError(null);
      try {
        let filename = '';
        if (activePolicy === 'terms') filename = 'terms-of-service.md';
        else if (activePolicy === 'privacy') filename = 'privacy-policy.md';
        else if (activePolicy === 'cookies') filename = 'cookie-policy.md';

        const response = await fetch(`/policies/${filename}`);
        if (!response.ok) {
          throw new Error('Failed to load policy');
        }
        const text = await response.text();
        setContent(text);
      } catch (err: any) {
        setError(err.message || 'An error occurred while loading the policy.');
      } finally {
        setLoading(false);
      }
    };

    fetchPolicy();
  }, [activePolicy]);

  const switchTab = (type: 'terms' | 'privacy' | 'cookies') => {
    setActivePolicy(type);
    const path = `/${type === 'terms' ? 'terms' : type === 'privacy' ? 'privacy' : 'cookies'}`;
    window.history.pushState({}, '', path);
  };

  const getTitle = () => {
    if (activePolicy === 'terms') return 'Terms of Service';
    if (activePolicy === 'privacy') return 'Privacy Policy';
    if (activePolicy === 'cookies') return 'Cookie Policy';
    return 'Legal Policy';
  };

  const calculateReadTime = (text: string) => {
    const words = text.trim().split(/\s+/).length;
    const minutes = Math.ceil(words / 200);
    return `${minutes} min read`;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 selection:bg-indigo-500/30 relative">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-sm transition-all duration-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack ? onBack : () => { window.history.pushState({}, '', '/'); window.dispatchEvent(new Event('popstate')); }}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-all shadow-sm"
              title="Return to App"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex items-center gap-2.5">
              <span className="text-xl">
                {activePolicy === 'terms' ? '📄' : activePolicy === 'privacy' ? '🛡️' : '🍪'}
              </span>
              <div>
                <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                  {getTitle()}
                </h1>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:block">
                  ILMORA Compliance & Legal
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hidden sm:inline-flex items-center gap-1.5">
              <span>⏱️</span> {!loading && content ? calculateReadTime(content) : 'Calculating...'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 relative z-10 animate-fade-in">
        {/* Policy Tab Switcher */}
        <div className="flex items-center justify-center gap-2 p-1.5 bg-slate-200/80 dark:bg-slate-900 rounded-2xl max-w-lg mx-auto mb-8 border border-slate-300/60 dark:border-slate-800 shadow-sm">
          <button
            type="button"
            onClick={() => switchTab('terms')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-all duration-200 flex items-center justify-center gap-1.5 ${
              activePolicy === 'terms'
                ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <span>📄</span> Terms
          </button>

          <button
            type="button"
            onClick={() => switchTab('privacy')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-all duration-200 flex items-center justify-center gap-1.5 ${
              activePolicy === 'privacy'
                ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <span>🛡️</span> Privacy
          </button>

          <button
            type="button"
            onClick={() => switchTab('cookies')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-all duration-200 flex items-center justify-center gap-1.5 ${
              activePolicy === 'cookies'
                ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <span>🍪</span> Cookies
          </button>
        </div>

        {/* Content Box */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Header Banner inside reader */}
          <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-black uppercase tracking-wider mb-2">
              <span>●</span> Official Policy
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {getTitle()}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Please review how ILMORA safeguards your privacy and delivers psychology-driven academic guidance.
            </p>
          </div>


          <div className="p-6 sm:p-10 md:p-12 prose prose-slate dark:prose-invert prose-headings:font-black prose-headings:tracking-tight prose-a:text-indigo-600 dark:prose-a:text-indigo-400 hover:prose-a:underline max-w-none">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 space-y-4">
                <div className="w-10 h-10 border-4 border-indigo-600 dark:border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Loading {getTitle()}...</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
                <span className="text-4xl">⚠️</span>
                <p className="text-sm font-bold text-red-500">{error}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl hover:opacity-90 transition-opacity text-xs font-black uppercase tracking-wider"
                >
                  Retry Loading
                </button>
              </div>
            ) : (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
              </ReactMarkdown>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center pb-8">
          <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
            © {new Date().getFullYear()} ILMORA. All rights reserved. • Built for student excellence.
          </p>
        </div>
      </main>
    </div>
  );
};

