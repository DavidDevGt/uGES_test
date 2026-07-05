/*
 * Error Boundary Component
 * Implements: Error Handling, Graceful Degradation
 */

import { Component, type ReactNode, type ErrorInfo } from 'react';
import { logger } from '../infrastructure/logger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: string) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const stack = errorInfo.componentStack ?? '';
    if (this.props.onError) {
      this.props.onError(error, stack);
    }
    logger.error('UI Error Boundary triggered', { error: error.message, stack });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600">Ocurrió un error. Por favor recargá la página.</p>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
