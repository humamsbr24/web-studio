import React from 'react';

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
    return {
      hasError: true,
      message: error?.message || 'Unexpected error'
    };
  }

  componentDidCatch(error: Error) {
    console.error('Web Studio runtime error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#0B0F14',
            color: '#F1F5F9',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            textAlign: 'center',
            gap: 12
          }}
        >
          <strong style={{ fontSize: 18 }}>حدث خطأ أثناء تشغيل Web Studio</strong>
          <div style={{ fontSize: 13, color: '#94A3B8', maxWidth: 420, wordBreak: 'break-word' }}>
            {this.state.message}
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              marginTop: 8,
              padding: '10px 18px',
              borderRadius: 10,
              border: 0,
              background: '#14B8A6',
              color: '#042f2e',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            إعادة التحميل
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
