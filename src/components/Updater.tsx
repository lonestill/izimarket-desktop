import { useEffect, useState } from "react";
import { Download, RefreshCw, RotateCcw } from "lucide-react";
import { getVersion } from "@tauri-apps/api/app";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { Button, Card } from "./ui";

type Phase = "idle" | "checking" | "current" | "available" | "downloading";

export function UpdatesCard() {
  const [version, setVersion] = useState("—");
  const [phase, setPhase] = useState<Phase>("idle");
  const [update, setUpdate] = useState<Update | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => undefined);
  }, []);

  async function checkForUpdates() {
    setPhase("checking");
    setError(null);
    setUpdate(null);
    setProgress(null);
    try {
      const found = await check();
      if (found) {
        setUpdate(found);
        setPhase("available");
      } else {
        setPhase("current");
      }
    } catch (raw) {
      setPhase("idle");
      setError(
        raw instanceof Error
          ? raw.message
          : "Не удалось проверить обновления. Проверьте сеть и повторите.",
      );
    }
  }

  async function install() {
    if (!update) return;
    setPhase("downloading");
    setError(null);
    try {
      let totalLength = 0;
      let downloaded = 0;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalLength = event.data.contentLength ?? 0;
          downloaded = 0;
          setProgress(0);
        }
        if (event.event === "Progress") {
          downloaded += event.data.chunkLength;
          setProgress(
            totalLength
              ? Math.min(100, (downloaded / totalLength) * 100)
              : null,
          );
        }
        if (event.event === "Finished") setProgress(100);
      });
      await relaunch();
    } catch (raw) {
      setPhase("available");
      setError(
        raw instanceof Error ? raw.message : "Не удалось установить обновление.",
      );
    }
  }

  return (
    <Card
      className="span-2"
      title="Обновления"
      subtitle="Сборки публикуются в GitHub Releases"
      right={
        <Button
          size="sm"
          variant="subtle"
          icon={<RefreshCw size={14} />}
          loading={phase === "checking"}
          onClick={() => void checkForUpdates()}
        >
          Проверить
        </Button>
      }
    >
      <div className="about-grid">
        <div>
          <span className="muted-sm">Установленная версия</span>
          <div className="mono">{version}</div>
        </div>
        <div>
          <span className="muted-sm">Статус</span>
          <div>
            {phase === "checking"
              ? "Проверяем…"
              : phase === "current"
                ? "Последняя версия"
                : phase === "available" && update
                  ? `Доступна ${update.version}`
                  : phase === "downloading"
                    ? `Загрузка${progress == null ? "…" : ` ${Math.round(progress)}%`}`
                    : "Проверка не выполнялась"}
          </div>
        </div>
        <div>
          <span className="muted-sm">Канал</span>
          <div>Stable · macOS</div>
        </div>
        <div>
          <span className="muted-sm">Действие</span>
          {phase === "available" && update ? (
            <Button
              size="sm"
              variant="primary"
              icon={<Download size={14} />}
              onClick={() => void install()}
            >
              Установить
            </Button>
          ) : phase === "downloading" ? (
            <span className="muted-sm">
              <RotateCcw size={13} /> Не закрывайте приложение
            </span>
          ) : (
            <span className="muted-sm">—</span>
          )}
        </div>
      </div>
      {update?.body && phase === "available" && (
        <div className="notice">
          <div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              Что нового в {update.version}
            </div>
            <div className="muted-sm" style={{ whiteSpace: "pre-wrap" }}>
              {update.body}
            </div>
          </div>
        </div>
      )}
      {error && <div className="notice notice--red">{error}</div>}
    </Card>
  );
}
