// S-004R viewer error boundary (WP-CS004R-14). §17: viewer failures degrade to an inline
// error with Retry, never a blank page; the review shell keeps working (queue nav intact).
import { Component, type ReactNode } from 'react';

export class ViewerErrorBoundary extends Component<
  { children: ReactNode; documentName?: string; onRetry?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Logged by the runtime error path; never swallow silently in dev (no PII here).
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="review-workspace__viewer-error" role="alert">
          <p>The document viewer could not be displayed{this.props.documentName ? ` for ${this.props.documentName}` : ''}.</p>
          <button
            type="button"
            className="review-workspace__retry"
            onClick={() => {
              this.setState({ failed: false });
              this.props.onRetry?.();
            }}
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}