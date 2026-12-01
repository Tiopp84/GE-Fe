"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Loader2, MailCheck, Send } from "lucide-react";
import { ApiError, apiFetch } from "@/lib/api";
import { AuthBrand } from "@/components/auth-brand";
import { Badge, Button, Card } from "@/components/ui";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Vui lòng nhập email.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await apiFetch<{ ok: boolean; message: string }>("/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: trimmed }),
      });
      setSentTo(trimmed);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Không gửi được yêu cầu. Vui lòng kiểm tra kết nối và thử lại.",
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
          <MailCheck className="h-3 w-3" aria-hidden="true" />
          Khôi phục tài khoản
        </Badge>
        <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] text-navy">
          Quên mật khẩu
        </h1>

        {sentTo ? (
          <>
            <p className="mt-2 text-[12px] leading-5 text-muted">
              Nếu <span className="font-semibold text-navy">{sentTo}</span> đã được đăng ký, chúng tôi
              đã gửi email kèm liên kết đặt lại mật khẩu. Liên kết có hiệu lực trong 60 phút.
            </p>
            <div className="mt-4 rounded-xl border border-[#d6e3ff] bg-soft p-3 text-[11px] leading-5 text-[#35528a]">
              Không thấy email? Hãy kiểm tra thư mục Spam/Quảng cáo. Supabase chỉ gửi tối đa 2 email
              mỗi giờ với cấu hình mặc định.
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/login" className="flex-1">
                <Button className="w-full">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Về trang đăng nhập
                </Button>
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                setSentTo(null);
                setError(null);
              }}
              className="mt-3 w-full text-center text-[11px] font-semibold text-[#2457b8] hover:underline"
            >
              Gửi lại với email khác
            </button>
          </>
        ) : (
          <>
            <p className="mt-1 text-[12px] leading-5 text-muted">
              Nhập email đã đăng ký. Chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới.
            </p>

            <form className="mt-5 space-y-3" onSubmit={submit}>
              <div>
                <label htmlFor="forgot-email" className="text-[11px] font-semibold text-navy">
                  Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-navy focus:border-primary/40 focus:outline-none"
                  placeholder="ban@gmail.com"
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
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                {submitting ? "Đang gửi…" : "Gửi liên kết đặt lại mật khẩu"}
              </Button>
            </form>

            <p className="mt-4 text-center text-[10px] leading-4 text-muted">
              Nhớ ra mật khẩu?{" "}
              <Link href="/login" className="font-semibold text-[#2457b8] hover:underline">
                Đăng nhập
              </Link>
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
