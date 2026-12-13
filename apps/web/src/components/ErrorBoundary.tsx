import { Component, type ErrorInfo, type ReactNode } from "react";

/** Last line of defence: show what went wrong instead of a blank white page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("FollowUpFlow crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-lg p-8 text-center text-sm">
        <p className="font-semibold text-red-700">Something went wrong.</p>
        <p className="mt-2 break-words text-slate-600">{this.state.error.message}</p>
        <button className="btn-secondary mt-4" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
