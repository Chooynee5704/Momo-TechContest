"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, LoaderCircle, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import type { ProviderId } from "../providers";

export function ChannelSetup({
  providerId,
  connected,
  webhookUrl,
  hasTelegramCreds,
}: {
  providerId: ProviderId;
  connected: boolean;
  webhookUrl?: string;
  hasTelegramCreds?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Telegram 3-step state
  const [tgStep, setTgStep] = useState<"phone" | "code" | "password">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");

  // Zalo Bot state
  const [zaloToken, setZaloToken] = useState("");
  const [zaloInfo, setZaloInfo] = useState<{ webhookInfo?: Record<string, unknown> | null; bot?: Record<string, unknown> | null; hasSecret?: boolean; error?: string | null } | null>(null);

  // Messenger Page state
  const [pageId, setPageId] = useState("");
  const [pageName, setPageName] = useState("");
  const [pageToken, setPageToken] = useState("");

  // Slack Token state
  const [slackToken, setSlackToken] = useState("");

  useEffect(() => {
    if (providerId === "zalo") {
      fetch("/api/connect/zalo", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => setZaloInfo(data))
        .catch(() => {});
    }
  }, [providerId]);

  async function disconnect() {
    setBusy(true);
    setError("");
    try {
      const endpoint = providerId === "telegram" ? "/api/connect/telegram/disconnect" : "/api/connect/disconnect";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId }),
      });
      if (!res.ok) throw new Error("Không thể ngắt kết nối.");
      setStatusMsg("Đã ngắt kết nối và xóa phiên lưu trữ.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi ngắt kết nối.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTelegramStart(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/connect/telegram/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không gửi được mã.");
      setTgStep("code");
      setStatusMsg("Đã gửi mã xác thực tới ứng dụng Telegram của bạn.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi gửi mã.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTelegramVerify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/connect/telegram/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xác minh mã thất bại.");
      if (data.status === "needs_password") {
        setTgStep("password");
        setStatusMsg("Tài khoản bật xác minh hai bước. Nhập mật khẩu cloud password.");
      } else {
        setStatusMsg("Đã kết nối Telegram thành công!");
        router.push("/connect?outcome=connected");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi xác minh.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTelegramPassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/connect/telegram/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Mật khẩu hai bước chưa đúng.");
      router.push("/connect?outcome=connected");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi mật khẩu.");
    } finally {
      setBusy(false);
    }
  }

  async function submitZalo(registerWebhook: boolean) {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/connect/zalo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ botToken: zaloToken, registerWebhook }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu Zalo Bot thất bại.");
      setZaloInfo({ bot: data.bot, webhookInfo: data.webhookInfo, hasSecret: true });
      setStatusMsg(registerWebhook ? "Đã lưu Bot và đăng ký webhook thành công." : "Đã xác thực và lưu Zalo Bot.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi cấu hình Zalo Bot.");
    } finally {
      setBusy(false);
    }
  }

  async function submitMessenger(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/connect/messenger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId, pageName, pageAccessToken: pageToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không lưu được Page.");
      setStatusMsg("Đã lưu thông tin Facebook Page. Bạn có thể bấm Đồng bộ lịch sử ngay bên dưới.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu Page.");
    } finally {
      setBusy(false);
    }
  }

  async function submitSlack(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/connect/slack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: slackToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không xác thực được Slack token.");
      setStatusMsg(`Đã kết nối Slack workspace "${data.team}" (${data.user}).`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối Slack.");
    } finally {
      setBusy(false);
    }
  }

  async function syncMessengerHistoryClick() {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/api/connect/messenger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Đồng bộ lịch sử thất bại.");
      setStatusMsg(`Đã đồng bộ ${data.count} tin nhắn từ Conversations API và lưu tên khách theo PSID.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi đồng bộ lịch sử.");
    } finally {
      setBusy(false);
    }
  }

  if (providerId === "telegram") {
    return (
      <div className="channel-setup-box">
        <div className="provider-warning" role="note">
          <ShieldAlert size={17} />
          <p>
            <strong>Lưu ý bảo mật:</strong> Phiên Telegram MTProto (StringSession) có toàn quyền tài khoản dù Life inbox chỉ dùng để đọc tin nhắn. Chuỗi phiên được mã hóa AES-256-GCM và bạn nên dùng tài khoản thử nghiệm khi demo.
          </p>
        </div>

        {!hasTelegramCreds && (
          <p className="entry-error">
            Server chưa cấu hình <code>LIFE_INBOX_TELEGRAM_API_ID</code> và <code>LIFE_INBOX_TELEGRAM_API_HASH</code>.
          </p>
        )}
        {error && <p className="entry-error" role="alert">{error}</p>}
        {statusMsg && <p className="connect-status" role="status"><Check size={15} /> {statusMsg}</p>}

        {connected ? (
          <div className="channel-connected-actions">
            <p className="connect-status"><Check size={15} /> Tài khoản Telegram đang được kết nối.</p>
            <button type="button" className="danger-outline-button" disabled={busy} onClick={disconnect}>
              <Trash2 size={15} /> Ngắt kết nối &amp; đăng xuất phiên Telegram
            </button>
          </div>
        ) : tgStep === "phone" ? (
          <form className="account-form" onSubmit={submitTelegramStart}>
            <label htmlFor="tg-phone">
              Bước 1/3 · Số điện thoại Telegram
              <input
                id="tg-phone"
                type="tel"
                required
                placeholder="+84901234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <button type="submit" className="primary-button entry-submit" disabled={busy || !hasTelegramCreds}>
              {busy ? <LoaderCircle size={16} className="is-spinning" /> : null} Gửi mã xác thực
            </button>
          </form>
        ) : tgStep === "code" ? (
          <form className="account-form" onSubmit={submitTelegramVerify}>
            <label htmlFor="tg-code">
              Bước 2/3 · Mã xác thực gửi qua Telegram
              <input
                id="tg-code"
                type="text"
                required
                placeholder="12345"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <button type="submit" className="primary-button entry-submit" disabled={busy}>
              {busy ? <LoaderCircle size={16} className="is-spinning" /> : null} Xác minh mã
            </button>
          </form>
        ) : (
          <form className="account-form" onSubmit={submitTelegramPassword}>
            <label htmlFor="tg-pass">
              Bước 3/3 · Mật khẩu xác minh hai bước (2FA)
              <input
                id="tg-pass"
                type="password"
                required
                placeholder="Nhập mật khẩu cloud password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button type="submit" className="primary-button entry-submit" disabled={busy}>
              {busy ? <LoaderCircle size={16} className="is-spinning" /> : null} Hoàn tất kết nối
            </button>
          </form>
        )}
      </div>
    );
  }

  if (providerId === "zalo") {
    return (
      <div className="channel-setup-box">
        <div className="provider-note">
          <h2>Kênh doanh nghiệp · Zalo Bot Webhook</h2>
          <p>
            Zalo không mở API đọc chat cá nhân. Life inbox nhận tin gửi tới Zalo Bot hoặc nhóm có bot qua webhook:
            <br />
            <code>POST {webhookUrl}</code> (xác minh header <code>X-Bot-Api-Secret-Token</code>).
          </p>
        </div>

        {zaloInfo?.webhookInfo && (
          <div className="webhook-status-card">
            <strong>Trạng thái getWebhookInfo</strong>
            <pre>{JSON.stringify(zaloInfo.webhookInfo, null, 2)}</pre>
          </div>
        )}
        {error && <p className="entry-error" role="alert">{error}</p>}
        {statusMsg && <p className="connect-status" role="status"><Check size={15} /> {statusMsg}</p>}

        <div className="account-form">
          <label htmlFor="zalo-token">
            Zalo Bot Token
            <input
              id="zalo-token"
              type="password"
              placeholder="Nhập Bot Token từ Zalo Bot Platform"
              value={zaloToken}
              onChange={(e) => setZaloToken(e.target.value)}
            />
          </label>
          <div className="setup-button-row">
            <button type="button" className="primary-button" disabled={busy} onClick={() => submitZalo(false)}>
              Lưu &amp; kiểm tra Bot
            </button>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => submitZalo(true)}>
              Đăng ký Webhook HTTPS
            </button>
          </div>
        </div>

        {connected && (
          <button type="button" className="danger-outline-button" disabled={busy} onClick={disconnect}>
            <Trash2 size={15} /> Ngắt kết nối Zalo Bot
          </button>
        )}
      </div>
    );
  }

  if (providerId === "messenger") {
    return (
      <div className="channel-setup-box">
        <div className="provider-note">
          <h2>Kênh doanh nghiệp · Facebook Page Webhook</h2>
          <p>
            Dành cho người bán hàng online / quản trị Fanpage (Messenger cá nhân không có API chính thức).
            <br />
            Callback URL: <code>{webhookUrl}</code> (xác minh <code>GET hub.challenge</code> &amp; chữ ký <code>X-Hub-Signature-256</code>).
          </p>
        </div>

        {error && <p className="entry-error" role="alert">{error}</p>}
        {statusMsg && <p className="connect-status" role="status"><Check size={15} /> {statusMsg}</p>}

        <form className="account-form" onSubmit={submitMessenger}>
          <label htmlFor="meta-page-id">
            Facebook Page ID
            <input id="meta-page-id" required placeholder="Ví dụ: 109876543210987" value={pageId} onChange={(e) => setPageId(e.target.value)} />
          </label>
          <label htmlFor="meta-page-name">
            Tên Fanpage (hiển thị)
            <input id="meta-page-name" placeholder="Ví dụ: Shop Demo Life Inbox" value={pageName} onChange={(e) => setPageName(e.target.value)} />
          </label>
          <label htmlFor="meta-page-token">
            Page Access Token
            <input id="meta-page-token" type="password" required placeholder="EAA..." value={pageToken} onChange={(e) => setPageToken(e.target.value)} />
          </label>
          <button type="submit" className="primary-button entry-submit" disabled={busy}>
            Lưu cấu hình Facebook Page
          </button>
        </form>

        {connected && (
          <div className="setup-button-row">
            <button type="button" className="secondary-button" disabled={busy} onClick={syncMessengerHistoryClick}>
              <RefreshCw size={15} className={busy ? "is-spinning" : ""} /> Đồng bộ lịch sử (Conversations API)
            </button>
            <button type="button" className="danger-outline-button" disabled={busy} onClick={disconnect}>
              <Trash2 size={15} /> Ngắt kết nối
            </button>
          </div>
        )}
      </div>
    );
  }

  if (providerId === "slack") {
    return (
      <div className="channel-setup-box">
        <div className="provider-note">
          <h2>Kết nối Slack Workspace (Chỉ đọc)</h2>
          <p>
            Bạn có thể dùng <strong>OAuth 2.0</strong> (cần đặt <code>LIFE_INBOX_SLACK_CLIENT_ID</code>, <code>LIFE_INBOX_SLACK_CLIENT_SECRET</code> và URL HTTPS), hoặc dán nhanh <strong>User Token (<code>xoxp-...</code>) / Bot Token (<code>xoxb-...</code>)</strong> ngay bên dưới (để trống nếu đã điền <code>LIFE_INBOX_SLACK_TOKEN</code> trong <code>.env.local</code>).
            <br />
            Events API Webhook (tùy chọn): <code>POST {webhookUrl}</code>.
          </p>
        </div>

        {error && <p className="entry-error" role="alert">{error}</p>}
        {statusMsg && <p className="connect-status" role="status"><Check size={15} /> {statusMsg}</p>}

        <form className="account-form" onSubmit={submitSlack}>
          <label htmlFor="slack-token">
            Slack User Token (xoxp-…) hoặc Bot Token (xoxb-…)
            <input
              id="slack-token"
              type="password"
              placeholder="xoxp-... (hoặc để trống để dùng LIFE_INBOX_SLACK_TOKEN)"
              value={slackToken}
              onChange={(e) => setSlackToken(e.target.value)}
            />
          </label>
          <button type="submit" className="primary-button entry-submit" disabled={busy}>
            {busy ? <LoaderCircle size={16} className="is-spinning" /> : null} Lưu &amp; kiểm tra kết nối Slack
          </button>
        </form>

        {connected && (
          <button type="button" className="danger-outline-button" disabled={busy} onClick={disconnect}>
            <Trash2 size={15} /> Ngắt kết nối Slack
          </button>
        )}
      </div>
    );
  }

  // OAuth providers when already connected: offer disconnect button
  if (connected) {
    return (
      <div className="channel-setup-box">
        {error && <p className="entry-error" role="alert">{error}</p>}
        {statusMsg && <p className="connect-status" role="status"><AlertTriangle size={15} /> {statusMsg}</p>}
        <button type="button" className="danger-outline-button" disabled={busy} onClick={disconnect}>
          <Trash2 size={15} /> Ngắt kết nối kênh này
        </button>
      </div>
    );
  }

  return null;
}
