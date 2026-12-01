"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Badge, Button, Card, buttonClass } from "@/components/ui";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

export default function AccountPage() {
  const router = useRouter();
  const { status, user, isAdmin, authFetch, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (status === "anonymous") {
      router.replace("/login?next=/account");
    }
  }, [status, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    if (!currentPassword) {
      setError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Mật khẩu mới cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
      return;
    }
    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      setError(`Mật khẩu mới tối đa ${MAX_PASSWORD_LENGTH} ký tự.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      await authFetch<{ ok: boolean }>("/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setSuccess("Đổi mật khẩu thành công. Hãy dùng mật khẩu mới cho lần đăng nhập sau.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Không đổi được mật khẩu. Vui lòng thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = async () => {
    await logout();
    router.replace("/");
  };

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Đang kiểm tra tài khoản…
      </div>
    );
  }

  if (status === "anonymous") {
    return (
      <div className="py-20 text-center text-sm text-muted">Đang chuyển đến trang đăng nhập…</div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-2">
      <div>
        <Badge tone="soft">
          <UserRound className="h-3 w-3" aria-hidden="true" />
          Tài khoản
        </Badge>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-ink">
          Tài khoản của bạn
        </h1>
        <p className="mt-1 text-sm text-muted">
          Quản lý thông tin đăng nhập và mật khẩu.
        </p>
      </div>

      <Card className="p-5">
        <h2 className="text-[14px] font-bold text-navy">Thông tin đăng nhập</h2>
        <dl className="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-[#fbfcff] p-3">
            <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Email</dt>
            <dd className="mt-1 break-all font-semibold text-navy">{user?.email}</dd>
          </div>
          <div className="rounded-lg border border-line bg-[#fbfcff] p-3">
            <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Vai trò</dt>
            <dd className="mt-1 font-semibold text-navy">
              {isAdmin ? "Admin" : "Học viên"}
            </dd>
          </div>
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/" className={buttonClass({ variant: "secondary", size: "sm" })}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Về trang học
          </Link>
          {isAdmin ? (
            <Link href="/admin" className={buttonClass({ variant: "soft", size: "sm" })}>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Quản trị học liệu
            </Link>
          ) : null}
          <Button variant="soft" size="sm" onClick={() => void signOut()}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Đăng xuất
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-[14px] font-bold text-navy">Đổi mật khẩu</h2>
        </div>
        <p className="mt-1 text-[11px] leading-5 text-muted">
          Nhập mật khẩu hiện tại để xác nhận, sau đó đặt mật khẩu mới (ít nhất{" "}
          {MIN_PASSWORD_LENGTH} ký tự).
        </p>

        <form className="mt-4 space-y-3" onSubmit={submit}>
          <div>
            <label htmlFor="current-password" className="text-[11px] font-semibold text-navy">
              Mật khẩu hiện tại
            </label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-navy focus:border-primary/40 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-password" className="text-[11px] font-semibold text-navy">
                Mật khẩu mới
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                maxLength={MAX_PASSWORD_LENGTH}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-navy focus:border-primary/40 focus:outline-none"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="text-[11px] font-semibold text-navy">
                Xác nhận mật khẩu mới
              </label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-navy focus:border-primary/40 focus:outline-none"
                placeholder="••••••••"
              />
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[#f6c9c3] bg-danger-soft p-3 text-[11px] leading-5 text-danger"
            >
              {error}
            </div>
          ) : null}

          {success ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#b9e4ce] bg-success-soft p-3 text-[11px] leading-5 text-success"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{success}</span>
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? "Đang cập nhật…" : "Đổi mật khẩu"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
