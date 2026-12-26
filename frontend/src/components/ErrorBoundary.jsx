import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected UI error' };
  }

  componentDidCatch(error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ maxWidth: 400, width: '100%', background: '#fff', borderRadius: 24, padding: 28, textAlign: 'center', boxShadow: '0 12px 32px rgba(15,16,20,0.08)' }}>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>Something hit a snag</h2>
            <p style={{ fontSize: 13.5, color: '#5c5f70', marginBottom: 18 }}>{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              style={{ background: '#0f1014', color: '#fff', border: 'none', borderRadius: 999, padding: '10px 20px', fontWeight: 700, cursor: 'pointer' }}
            >
              Reload vibe.
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
