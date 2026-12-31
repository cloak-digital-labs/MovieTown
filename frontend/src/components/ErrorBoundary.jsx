import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('MovieTown UI error:', error?.name || 'Error');
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-ink-950 px-6 text-center">
          <div className="max-w-md">
            <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-brand-500" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-white">Something went wrong</h1>
            <p className="mt-2 text-sm text-zinc-400">An unexpected interface error occurred. Reload the page to continue.</p>
            <div className="mt-6 flex justify-center gap-3">
              <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reload
              </button>
              <a href="/" className="btn-secondary">Go home</a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
