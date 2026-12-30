import React, { lazy, Suspense } from 'react';

const ErrorPage = lazy(() => import('../pages/ErrorPage.jsx'));

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error('MovieTown UI error:', error, info); }
  render() {
    if (this.state.failed) return <Suspense fallback={<div className="min-h-screen bg-ink" />}><ErrorPage code={500} /></Suspense>;
    return this.props.children;
  }
}
