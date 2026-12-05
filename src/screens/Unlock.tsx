import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useSession } from "../store";
import { Button, Field } from "../components/ui";
import { Logo } from "../components/Logo";
import { normalizeError } from "../api";

export function Unlock() {
  const { login, bootError } = useSession();
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(bootError);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (bootError) setError(bootError);
  }, [bootError]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await login(key);
    } catch (raw) {
      setError(normalizeError(raw).message);
      setBusy(false);
    }
  }

  return (
    <div className="unlock">
      <div className="unlock__shell">
        <div className="unlock__brand">
          <Logo size={36} />
          <span className="unlock__name">IziMarket</span>
          <span className="unlock__tag">кабинет продавца</span>
        </div>

        <form className="unlock__card" onSubmit={submit}>
          <span className="unlock__tile" aria-hidden="true">
            <KeyRound size={24} />
          </span>

          <h1>Подключите API-ключ</h1>
          <p className="unlock__lead">
            Введите ключ продавца. Он сохранится в macOS Keychain и останется на
            этом устройстве — запросы идут напрямую в api.izi.market.
          </p>

          <Field label="API-ключ" error={error}>
            <div className="unlock__input">
              <KeyRound size={16} className="unlock__icon" />
              <input
                ref={inputRef}
                type={show ? "text" : "password"}
                value={key}
                spellCheck={false}
                autoComplete="off"
                placeholder="izp_…"
                onChange={(event) => setKey(event.target.value)}
              />
              <button
                type="button"
                className="unlock__eye"
                onClick={() => setShow((value) => !value)}
                aria-label={show ? "Скрыть ключ" : "Показать ключ"}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>

          <Button
            type="submit"
            variant="primary"
            className="unlock__submit"
            loading={busy}
            disabled={!key.trim()}
          >
            Продолжить
          </Button>

          <div className="unlock__hint">
            <span>Ключ выпускается в кабинете: izi.market → Настройки → API</span>
            <button
              type="button"
              onClick={() =>
                openUrl("https://izi.market").catch(() => undefined)
              }
            >
              Открыть izi.market
            </button>
          </div>

          <div className="unlock__secure">
            <ShieldCheck size={14} />
            Соединение только с api.izi.market
          </div>
        </form>
      </div>
    </div>
  );
}
