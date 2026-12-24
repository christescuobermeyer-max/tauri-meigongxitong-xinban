import { Component, type ReactNode } from "react";
import { recordClientError } from "../lib/client-error-log";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  componentDidCatch(error: Error) {
    console.error("[AppErrorBoundary]", error);
    recordClientError("error-boundary", error.stack || error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-error-shell">
          <div className="app-error-card">
            <strong>界面发生异常</strong>
            <span>请刷新页面后重试；错误信息已记录到本地。</span>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
