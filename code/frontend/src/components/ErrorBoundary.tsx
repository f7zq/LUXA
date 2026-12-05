import { Component, type ReactNode } from 'react';
import { translate, type Lang } from '../i18n';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    const lang: Lang = document.documentElement.lang === 'en' ? 'en' : 'ar';
    return (
      <main className="page"><section className="hero" role="alert">
        <h1>{translate(lang, 'errGeneric')}</h1>
        <button className="btn primary" type="button" onClick={() => location.reload()}>{translate(lang, 'retry')}</button>
      </section></main>
    );
  }
}
