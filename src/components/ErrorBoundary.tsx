import { Component, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
  resetKey?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prevProps: Props) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="screen">
        <div className="notice notice--red">
          <AlertTriangle size={16} />
          <div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              Экран упал: {error.message}
            </div>
            <div className="muted-sm">
              Данные не потеряны. Переключитесь на другой раздел или обновите
              окно.
            </div>
            {import.meta.env.DEV && (
              <pre className="json">{error.stack ?? String(error)}</pre>
            )}
            <button
              className="btn btn--subtle btn--sm"
              onClick={() => {
                const clipboard = navigator.clipboard;
                if (!clipboard) return;
                void clipboard
                  .writeText(
                    `${error.name}: ${error.message}\n${error.stack ?? ""}`,
                  )
                  .catch(() => undefined);
              }}
            >
              Скопировать диагностику
            </button>
          </div>
        </div>
      </div>
    );
  }
}
