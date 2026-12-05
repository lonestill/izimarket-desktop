import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCheck,
  ImageOff,
  MessagesSquare,
  Package,
  RefreshCw,
  Search,
  SendHorizontal,
  ShieldCheck,
} from "lucide-react";
import { api, normalizeError } from "../api";
import { useSession, useToast } from "../store";
import { useAppRefresh, useQuery } from "../lib/hooks";
import { usePublicAvatars } from "../lib/publicAvatars";
import { fmtDate, fmtRelative } from "../lib/format";
import type { Chat, ChatMessage } from "../types";
import { Avatar } from "../components/Avatar";
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  Skeleton,
  TextInput,
} from "../components/ui";
import { PageHeader } from "../components/PageHeader";

function mergeMessages(prev: ChatMessage[], next: ChatMessage[]): ChatMessage[] {
  const map = new Map<string, ChatMessage>();
  for (const message of prev) map.set(message.id, message);
  for (const message of next) map.set(message.id, message);
  return Array.from(map.values()).sort((a, b) => a.seq - b.seq);
}

function messagePreview(chat: Chat): string {
  const message = chat.last_message;
  if (!message) return "Нет сообщений";
  if (message.deleted || message.redacted) return "Сообщение удалено";
  if (message.type === "system" || message.author === "system") {
    return (
      message.system?.label?.trim() ||
      message.text?.trim() ||
      "Системное событие"
    );
  }
  if (message.type === "image") return "Картинка";
  return message.text?.trim() || "Вложение";
}

export function Chats() {
  const { toast } = useToast();
  const { me } = useSession();
  const canWrite = Boolean(me?.key?.scopes?.includes("chats:write"));
  const chats = useQuery("chats", api.chats, { ttl: 10_000 });
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastSeq = useRef(0);
  const selectedRef = useRef<string | null>(null);

  const list = chats.data?.items ?? [];
  const chat = list.find((item) => item.id === selected) ?? null;
  const counterpartNumbers = useMemo(
    () =>
      (chats.data?.items ?? [])
        .map((item) => item.counterpart.number)
        .filter((number) => number > 0),
    [chats.data],
  );
  const publicAvatars = usePublicAvatars(counterpartNumbers);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return list;
    return list.filter(
      (item) =>
        item.counterpart.username.toLowerCase().includes(query) ||
        (item.order?.title ?? "").toLowerCase().includes(query),
    );
  }, [list, search]);

  const scrollToBottom = useCallback((smooth = false) => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
    });
  }, []);

  const markRead = useCallback((chatId: string, seq: number) => {
    api.markRead(chatId, seq).catch(() => undefined);
  }, []);

  const loadMessages = useCallback(
    async (chatId: string) => {
      setLoadingMessages(true);
      setMessagesError(null);
      try {
        const page = await api.messages(chatId);
        const items = page.items ?? [];
        setMessages(items);
        lastSeq.current = items.length ? items[items.length - 1].seq : 0;
        if (items.length) markRead(chatId, items[items.length - 1].seq);
        scrollToBottom();
      } catch (raw) {
        setMessagesError(normalizeError(raw).message);
      } finally {
        setLoadingMessages(false);
      }
    },
    [markRead, scrollToBottom],
  );

  useEffect(() => {
    selectedRef.current = selected;
    if (!selected) {
      setMessages([]);
      return;
    }
    setMessages([]);
    lastSeq.current = 0;
    void loadMessages(selected);

    const timer = window.setInterval(async () => {
      const id = selectedRef.current;
      if (!id) return;
      try {
        const page = await api.messages(id, {
          after_seq: lastSeq.current || undefined,
        });
        const items = page.items ?? [];
        if (items.length) {
          lastSeq.current = items[items.length - 1].seq;
          setMessages((prev) => mergeMessages(prev, items));
          markRead(id, items[items.length - 1].seq);
          scrollToBottom(true);
        }
      } catch {
        /* silent poll */
      }
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [selected, loadMessages, markRead, scrollToBottom]);

  useAppRefresh(() => {
    chats.refetch();
    const id = selectedRef.current;
    if (id) void loadMessages(id);
  });

  useEffect(() => {
    if (selected) scrollToBottom();
  }, [messages.length, selected, scrollToBottom]);

  async function send() {
    if (!selected || !text.trim() || sending) return;
    const body = text.trim();
    setSending(true);
    try {
      const message = await api.sendMessage(selected, body);
      setMessages((prev) => mergeMessages(prev, [message]));
      lastSeq.current = message.seq;
      setText("");
      scrollToBottom(true);
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="screen screen--chat">
      <PageHeader
        title="Чаты"
        subtitle={
          list.length
            ? `${list.length} диалогов · ${list.reduce(
                (sum, item) => sum + item.unread_count,
                0,
              )} непрочитанных`
            : "Диалоги по сделкам и личные сообщения"
        }
        actions={
          <IconButton label="Обновить чаты" onClick={chats.refetch}>
            <RefreshCw size={15} className={chats.loading ? "spin" : ""} />
          </IconButton>
        }
      />

      <div className="chat-layout">
        <aside className="chat-list">
          <div className="chat-list__head">
            <div className="search search--full">
              <Search size={15} />
              <TextInput
                placeholder="Поиск по чатам"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
          <div className="chat-list__items">
            {chats.loading && list.length === 0 ? (
              <div className="stack stack--pad">
                {[0, 1, 2].map((row) => (
                  <Skeleton key={row} height={54} />
                ))}
              </div>
            ) : chats.error ? (
              <div className="notice notice--red">{chats.error.message}</div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<MessagesSquare size={20} />}
                title="Чатов нет"
                text="Диалоги появятся после первой покупки."
              />
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  className={
                    item.id === selected
                      ? "chat-row is-active"
                      : "chat-row"
                  }
                  onClick={() => setSelected(item.id)}
                >
                  <Avatar
                    size="sm"
                    name={item.counterpart.username}
                    avatar={
                      publicAvatars[item.counterpart.number] ??
                      item.counterpart.avatar
                    }
                  />
                  <span className="chat-row__main">
                    <span className="chat-row__top">
                      <span className="chat-row__name">
                        {item.counterpart.username}
                        {item.counterpart.verified_seller && (
                          <ShieldCheck size={12} className="verified" />
                        )}
                      </span>
                      <span className="chat-row__time">
                        {item.last_message?.created_at
                          ? fmtRelative(item.last_message.created_at)
                          : fmtRelative(item.created_at)}
                      </span>
                    </span>
                    <span className="chat-row__bottom">
                      <span className="chat-row__preview">
                        {item.type === "order" && item.order ? (
                          <span
                            className="chat-row__tag"
                            title={item.order.title?.trim() || "Заказ"}
                          >
                            <Package size={11} aria-hidden />
                            <span className="chat-row__tag-text">
                              {item.order.title?.trim() || "Заказ"}
                            </span>
                          </span>
                        ) : (
                          <span className="chat-row__tag chat-row__tag--personal">
                            Личный
                          </span>
                        )}
                        <span
                          className="chat-row__snippet"
                          title={messagePreview(item)}
                        >
                          {messagePreview(item)}
                        </span>
                      </span>
                      {item.unread_count > 0 && (
                        <span className="unread">{item.unread_count}</span>
                      )}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="chat-pane">
          {!selected || !chat ? (
            <EmptyState
              icon={<MessagesSquare size={26} />}
              title="Выберите чат"
              text="Здесь появятся сообщения, быстрые ответы и история сделки."
            />
          ) : (
            <>
              <header className="chat-head">
                <Avatar
                  size="sm"
                  name={chat.counterpart.username}
                  avatar={
                    publicAvatars[chat.counterpart.number] ??
                    chat.counterpart.avatar
                  }
                />
                <div className="chat-head__text">
                  <div className="chat-head__name">
                    {chat.counterpart.username}
                    {chat.counterpart.verified_seller && (
                      <ShieldCheck size={13} className="verified" />
                    )}
                  </div>
                  <div className="chat-head__sub">
                    {chat.type === "order" && chat.order
                      ? `Заказ «${chat.order.title ?? chat.order.id}» · ${
                          chat.order.role === "seller" ? "продавец" : "покупатель"
                        }`
                      : "Личный диалог"}
                    {chat.counterpart.number
                      ? ` · #${chat.counterpart.number}`
                      : ""}
                  </div>
                </div>
                <Badge tone={chat.unread_count ? "green" : "gray"} dot={false}>
                  {chat.unread_count ? `${chat.unread_count} новых` : "прочитано"}
                </Badge>
                <IconButton
                  label="Обновить сообщения"
                  onClick={() => loadMessages(chat.id)}
                >
                  <RefreshCw size={15} className={loadingMessages ? "spin" : ""} />
                </IconButton>
              </header>

              <div className="chat-messages" ref={scrollRef}>
                {loadingMessages && messages.length === 0 ? (
                  <div className="stack stack--pad">
                    <Skeleton height={40} width="55%" />
                    <Skeleton height={40} width="40%" />
                    <Skeleton height={40} width="60%" />
                  </div>
                ) : messagesError ? (
                  <div className="notice notice--red">{messagesError}</div>
                ) : messages.length === 0 ? (
                  <EmptyState
                    icon={<MessagesSquare size={20} />}
                    title="Сообщений нет"
                    text="Напишите первым — покупатель получит уведомление."
                  />
                ) : (
                  messages.map((message, index) => {
                    const prev = messages[index - 1];
                    const showDate =
                      !prev ||
                      new Date(prev.created_at).toDateString() !==
                        new Date(message.created_at).toDateString();
                    if (
                      message.system ||
                      message.author === "system" ||
                      message.withheld
                    ) {
                      return (
                        <div key={message.id}>
                          {showDate && (
                            <div className="chat-date">
                              {fmtDate(message.created_at, "date")}
                            </div>
                          )}
                          <div className="chat-system">
                            {message.withheld
                              ? "Сообщение, доступное только арбитру"
                              : message.system?.label?.trim() ||
                                message.text?.trim() ||
                                "Системное событие"}
                          </div>
                        </div>
                      );
                    }
                    const mine = message.author === "me";
                    return (
                      <div key={message.id}>
                        {showDate && (
                          <div className="chat-date">
                            {fmtDate(message.created_at, "date")}
                          </div>
                        )}
                        <div
                          className={
                            mine ? "bubble bubble--mine" : "bubble"
                          }
                        >
                          {!mine && (
                            <div className="bubble__author">
                              {chat.counterpart.username}
                            </div>
                          )}
                          {message.images && message.images.length > 0 && (
                            <div className="bubble__images">
                              {message.images.map((image) =>
                                image.url ? (
                                  <img
                                    key={image.id}
                                    src={image.url}
                                    alt=""
                                    loading="lazy"
                                  />
                                ) : null,
                              )}
                            </div>
                          )}
                          {message.deleted || message.redacted ? (
                            <span className="bubble__deleted">
                              Сообщение удалено
                            </span>
                          ) : message.text ? (
                            <span className="bubble__text">{message.text}</span>
                          ) : message.type === "image" ? (
                            <span className="bubble__deleted">
                              <ImageOff size={13} /> Картинка
                            </span>
                          ) : (
                            <span className="bubble__deleted">
                              Вложение
                            </span>
                          )}
                          <span className="bubble__meta">
                            {fmtDate(message.created_at, "time")}
                            {mine &&
                              (message.read_by_counterpart ? (
                                <CheckCheck size={13} className="read" />
                              ) : (
                                <CheckCheck size={13} />
                              ))}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {chat.write_blocked_reason ? (
                <div className="chat-composer chat-composer--blocked">
                  <span className="muted-sm">
                    Писать в этот чат нельзя: {chat.write_blocked_reason}
                  </span>
                </div>
              ) : !canWrite ? (
                <div className="chat-composer chat-composer--blocked">
                  <span className="muted-sm">
                    Ключ без права chats:write — отправка сообщений недоступна.
                  </span>
                </div>
              ) : (
                <div className="chat-composer">
                  <textarea
                    rows={1}
                    value={text}
                    placeholder="Написать сообщение…"
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <Button
                    variant="primary"
                    onClick={send}
                    loading={sending}
                    disabled={!text.trim()}
                    icon={<SendHorizontal size={15} />}
                  >
                    Отправить
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
