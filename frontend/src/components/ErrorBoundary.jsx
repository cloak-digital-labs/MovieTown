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
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 px-6 text-center">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" aria-hidden="true" />
          <div className="relative max-w-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-ember-500/30 bg-ember-500/10 text-ember-400">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-4xl leading-none tracking-wide text-white sm:text-5xl">Something went wrong</h1>
            <p className="mt-3 text-sm leading-6 text-zinc-400">An unexpected interface error occurred. Reload the page to continue.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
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
