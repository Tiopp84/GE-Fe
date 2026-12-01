"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { AuthBrand } from "@/components/auth-brand";
import { Badge, Button, Card } from "@/components/ui";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

type Phase = "reading" | "ready" | "invalid" | "done";

export function ResetPasswordForm() {
  const [phase, setPhase] = useState<Phase>("reading");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const rawHash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : "";
    const hashParams = new URLSearchParams(rawHash);
    const queryParams = new URLSearchParams(window.location.search);

    const token = hashParams.get("access_token");
    const errorDescription =
      hashParams.get("error_description") ?? queryParams.get("error_description");
    const errorCode = hashParams.get("error_code") ?? queryParams.get("error_code");
    const type = hashParams.get("type") ?? queryParams.get("type");

    if (errorDescription || errorCode) {
      setError(
        errorCode === "otp_expired"
          ? "Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được dùng. Hãy gửi lại yêu cầu mới."
          : "Liên kết đặt lại mật khẩu không hợp lệ. Hãy gửi lại yêu cầu mới.",
      );
      setPhase("invalid");
      return;
    }

    if (!token || (type && type !== "recovery")) {
      setError(
        "Không tìm thấy thông tin xác thực trong liên kết. Hãy mở liên kết mới nhất trong email hoặc gửi lại yêu cầu.",
      );
      setPhase("invalid");
      return;
    }

    setAccessToken(token);
    setPhase("ready");

    // Xóa token khỏi thanh địa chỉ để tránh lộ qua lịch sử/lịch sử chia sẻ
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !accessToken) return;

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
      return;
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      setError(`Mật khẩu tối đa ${MAX_PASSWORD_LENGTH} ký tự.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await apiFetch<{ ok: boolean }>("/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ accessToken, newPassword: password }),
      });
      setPhase("done");
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Không đặt lại được mật khẩu. Vui lòng thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-10">
      <AuthBrand />

      <Card className="p-6">
        <Badge tone="soft">
          <KeyRound className="h-3 w-3" aria-hidden="true" />
          Đặt lại mật khẩu
        </Badge>

        {phase === "reading" ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Đang kiểm tra liên kết…
          </div>
        ) : null}

        {phase === "invalid" ? (
          <>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] text-navy">
              Liên kết không dùng được
            </h1>
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-[#f6c9c3] bg-danger-soft p-3 text-[11px] leading-5 text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <div className="mt-5 space-y-2">
              <Link href="/forgot-password">
                <Button className="w-full">
                  Gửi lại yêu cầu đặt lại mật khẩu
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="secondary" className="w-full">
                  Về trang đăng nhập
                </Button>
              </Link>
            </div>
          </>
        ) : null}

        {phase === "done" ? (
          <>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] text-navy">
              Đã đặt lại mật khẩu
            </h1>
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-xl border border-[#b9e4ce] bg-success-soft p-3 text-[11px] leading-5 text-success"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Mật khẩu mới đã được cập nhật. Hãy đăng nhập lại bằng mật khẩu vừa đặt.</span>
            </div>
            <Link href="/login" className="mt-5 block">
              <Button className="w-full">
                Đăng nhập ngay
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </>
        ) : null}

        {phase === "ready" ? (
          <>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] text-navy">
              Tạo mật khẩu mới
            </h1>
            <p className="mt-1 text-[12px] leading-5 text-muted">
              Mật khẩu cần từ {MIN_PASSWORD_LENGTH} đến {MAX_PASSWORD_LENGTH} ký tự.
            </p>

            <form className="mt-5 space-y-3" onSubmit={submit}>
              <div>
                <label htmlFor="reset-password" className="text-[11px] font-semibold text-navy">
                  Mật khẩu mới
                </label>
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  maxLength={MAX_PASSWORD_LENGTH}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-navy focus:border-primary/40 focus:outline-none"
                  placeholder="••••••••"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-password-confirm"
                  className="text-[11px] font-semibold text-navy"
                >
                  Xác nhận mật khẩu mới
                </label>
                <input
                  id="reset-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-navy focus:border-primary/40 focus:outline-none"
                  placeholder="••••••••"
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#f6c9c3] bg-danger-soft p-3 text-[11px] leading-5 text-danger"
                >
                  {error}
                </div>
              ) : null}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                )}
                {submitting ? "Đang cập nhật…" : "Đặt lại mật khẩu"}
              </Button>
            </form>
          </>
        ) : null}
      </Card>
    </div>
  );
}
