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

  componentDidCatch(error, info) {
    // Safe error serialization: extract message and stack without throwing
    const errorName = typeof error?.name === 'string' ? error.name : 'Error';
    const errorMessage = typeof error?.message === 'string' ? error.message : 'Unknown error';
    const errorStack = typeof error?.stack === 'string' ? error.stack : '';
    // Log safely - avoid String() conversion on non-primitive error values
    const logArgs = ['MovieTown UI error:', errorName];
    // Only append message/stack if they are valid strings
    if (errorMessage && errorMessage !== 'Unknown error') logArgs.push(errorMessage);
    if (errorStack) logArgs.push(errorStack);
    console.error(...logArgs);
    // Also log the full error info via React's debug hook if available
    if (info?.didCatch !== undefined) {
      // Preserve the original error and stack for debugging
      const serialized = { name: errorName, message: errorMessage };
      if (errorStack) serialized.stack = errorStack;
      // Store for debugging without re-throwing
      try { window.__last_caught_error = serialized; } catch {}
    }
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
