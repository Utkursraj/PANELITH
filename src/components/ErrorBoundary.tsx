import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(displayMsg) as { error?: string; operationType?: string; path?: string };
      if (parsed.error && parsed.operationType) {
        displayMsg = `Database ${parsed.operationType} on ${parsed.path || 'record'}: ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: displayMsg };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0B0D] text-[#F2EFE9] p-6">
          <div className="max-w-md w-full bg-[#121216] border border-white/10 rounded-[2px] p-7 space-y-4">
            <div className="flex items-center gap-3 text-[#C6A358]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
            </div>
            <p className="text-sm text-[#A8A5B0] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] bg-[#7D6BA3] text-[#F2EFE9] rounded-[2px] hover:bg-[#6E5C93] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Return to PANELITH
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
