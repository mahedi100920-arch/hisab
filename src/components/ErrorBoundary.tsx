import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let message = 'অ্যাপটিতে একটি অনাকাঙ্ক্ষিত সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          message = 'ডাটাবেসের দৈনিক ব্যবহারের সীমা শেষ হয়ে গেছে। আগামীকাল আবার চেষ্টা করুন।';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          message = 'এই তথ্যটি দেখার বা পরিবর্তনের অনুমতি পাওয়া যায়নি। আবার সাইন ইন করে চেষ্টা করুন।';
        } else {
          message = parsed.error;
        }
      }
    } catch {
      if (error.message && error.message.length < 220) {
        message = error.message;
      }
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] p-6">
          <div className="max-w-md w-full bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-red-50 text-[#B91C1C] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-semibold text-[#0F172A] mb-2">একটি সমস্যা হয়েছে</h1>
            <p className="text-sm text-[#475569] leading-relaxed mb-6">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0D6E5E] text-white text-sm font-medium hover:bg-[#095447] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              পেজ রিলোড করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
