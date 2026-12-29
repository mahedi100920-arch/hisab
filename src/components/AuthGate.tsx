import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowDownRight, ArrowUpRight, BarChart3, BookOpen, Layers, Wallet } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');

  async function handleGoogleSignIn() {
    setError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('সাইন-ইন উইন্ডো বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।');
      } else if (msg.includes('popup-blocked')) {
        setError('ব্রাউজার পপ-আপ ব্লক করেছে। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।');
      } else {
        setError('সাইন ইন করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8 border-b border-[#E4E7EC]">
        <span className="text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          হিসাব খাতা
        </span>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0D6E5E] text-white hover:bg-[#095447] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'প্রবেশ করছে...' : 'সাইন ইন'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.2] tracking-tight text-[#0F172A] [text-wrap:balance] mb-5">
            প্রতিদিনের আয়-ব্যয় ও মাসিক হিসাব রাখুন এক জায়গায়
          </h1>
          <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-xl mb-8">
            প্রতিদিনের আয় ও খরচের নাম এবং টাকার পরিমাণ লিখে রাখুন। মাস শেষে স্বয়ংক্রিয় সারসংক্ষেপ,
            ১২ মাসের তুলনামূলক গ্রাফ এবং নিজের তৈরি ক্যাটাগরি অনুযায়ী পরিষ্কার হিসাব দেখুন।
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-10">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3 rounded-lg bg-[#0D6E5E] text-white text-base font-medium hover:bg-[#095447] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              {signingIn ? 'সাইন ইন হচ্ছে...' : 'Google দিয়ে শুরু করুন'}
            </button>
          </div>

          {error && (
            <p className="text-sm text-[#B91C1C] mb-6" role="alert">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-[#E4E7EC]">
            <div>
              <BookOpen className="w-5 h-5 text-[#0D6E5E] mb-2" />
              <h2 className="text-sm font-semibold text-[#0F172A] mb-1">দৈনিক হিসাব</h2>
              <p className="text-xs text-[#64748B] leading-relaxed">
                হিসাবের নাম ও টাকার পরিমাণসহ প্রতিদিনের আয়-ব্যয়
              </p>
            </div>
            <div>
              <BarChart3 className="w-5 h-5 text-[#0D6E5E] mb-2" />
              <h2 className="text-sm font-semibold text-[#0F172A] mb-1">১২ মাসের গ্রাফ</h2>
              <p className="text-xs text-[#64748B] leading-relaxed">
                সারা বছরের মাসভিত্তিক আয় ও ব্যয়ের তুলনা
              </p>
            </div>
            <div>
              <Layers className="w-5 h-5 text-[#0D6E5E] mb-2" />
              <h2 className="text-sm font-semibold text-[#0F172A] mb-1">কাস্টম ক্যাটাগরি</h2>
              <p className="text-xs text-[#64748B] leading-relaxed">
                নিজের প্রয়োজনমতো নতুন ক্যাটাগরি যুক্ত ও বিশ্লেষণ
              </p>
            </div>
          </div>
        </div>

        {/* Clean static preview illustration of a monthly ledger */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#E4E7EC]">
              <div>
                <p className="text-xs text-[#64748B] mb-0.5">মাসিক সারসংক্ষেপ</p>
                <p className="text-lg font-semibold text-[#0F172A]">নমুনা খাতা ভিউ</p>
              </div>
              <Wallet className="w-5 h-5 text-[#0D6E5E]" />
            </div>

            <div className="grid grid-cols-3 gap-4 py-5 border-b border-[#E4E7EC]">
              <div>
                <p className="text-xs text-[#64748B] mb-1">মোট আয়</p>
                <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#15803D]">
                  ৳ 55,000
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B] mb-1">মোট ব্যয়</p>
                <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#B91C1C]">
                  ৳ 32,400
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B] mb-1">উদ্বৃত্ত</p>
                <p className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#0F172A]">
                  ৳ 22,600
                </p>
              </div>
            </div>

            {/* 6-month mini comparison bars */}
            <div className="py-5 border-b border-[#E4E7EC]">
              <div className="flex items-center justify-between text-xs text-[#64748B] mb-3">
                <span>মাসিক তুলনামূলক চিত্র</span>
                <span>আয় · ব্যয়</span>
              </div>
              <div className="grid grid-cols-6 gap-3 h-28 items-end">
                {[
                  { m: 'জুলাই', inc: 78, exp: 52 },
                  { m: 'আগস্ট', inc: 82, exp: 60 },
                  { m: 'সেপ্টে', inc: 72, exp: 48 },
                  { m: 'অক্টো', inc: 90, exp: 64 },
                  { m: 'নভে', inc: 85, exp: 58 },
                  { m: 'ডিসে', inc: 95, exp: 56 },
                ].map((bar) => (
                  <div key={bar.m} className="flex flex-col items-center gap-2 h-full justify-end">
                    <div className="flex items-end gap-1 h-20 w-full justify-center">
                      <div
                        className="w-2.5 bg-[#0D6E5E] rounded-t-sm"
                        style={{ height: `${bar.inc}%` }}
                      />
                      <div
                        className="w-2.5 bg-[#CBD5E1] rounded-t-sm"
                        style={{ height: `${bar.exp}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-[#64748B]">{bar.m}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sample rows */}
            <div className="pt-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ArrowUpRight className="w-4 h-4 text-[#15803D] shrink-0" />
                  <div className="truncate">
                    <span className="font-medium text-[#0F172A]">মাসিক বেতন</span>
                    <span className="text-[#94A3B8] mx-1.5">·</span>
                    <span className="text-xs text-[#64748B]">বেতন</span>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-sm font-medium text-[#15803D] shrink-0">
                  + ৳ 45,000
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ArrowDownRight className="w-4 h-4 text-[#B91C1C] shrink-0" />
                  <div className="truncate">
                    <span className="font-medium text-[#0F172A]">সাপ্তাহিক কাঁচাবাজার</span>
                    <span className="text-[#94A3B8] mx-1.5">·</span>
                    <span className="text-xs text-[#64748B]">বাজার ও খাবার</span>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-sm font-medium text-[#B91C1C] shrink-0">
                  − ৳ 2,400
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-6 border-t border-[#E4E7EC] text-xs text-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>হিসাব খাতা — আপনার ব্যক্তিগত ডিজিটাল আয়-ব্যয়ের খাতা</span>
        <span>সব তথ্য আপনার নিজস্ব Google অ্যাকাউন্টে নিরাপদে সংরক্ষিত থাকে</span>
      </footer>
    </div>
  );
}
