# Language FE

Frontend Next.js của hệ thống học tiếng Đức.

- Framework: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- Deploy: Vercel
- Tài liệu chung: xem thư mục `docs/` ở workspace root
- Backend: repo `be/` (Express API)

## Chạy local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Mặc định chạy ở `http://localhost:3000`.

## Truy cập từ thiết bị khác (LAN/Tailscale)

Next dev mặc định chặn asset cross-origin. Khi mở bằng IP/tên máy khác, thêm vào
`.env.local`:

```bash
# Địa chỉ backend mà trình duyệt trên thiết bị kia gọi được
NEXT_PUBLIC_API_URL=http://100.x.y.z:4000

# Hostname/IP của máy chạy FE, không gồm protocol và port
ALLOWED_DEV_ORIGINS=100.x.y.z,may.tailxxxx.ts.net,192.168.1.10
```

- `ALLOWED_DEV_ORIGINS` được đọc trong `next.config.ts` và chuyển thành
  `allowedDevOrigins` của Next.
- Phải thêm origin FE vào `CORS_ORIGINS` trong `be/.env`, ví dụ
  `http://100.x.y.z:3000`.
- Khởi động lại cả FE và BE sau khi đổi biến môi trường.
- Nếu server chỉ listen localhost, chạy `npm run dev -- -H 0.0.0.0`.
- Mở đúng địa chỉ Tailscale, ví dụ `http://100.x.y.z:3000` hoặc
  `http://may.tailxxxx.ts.net:3000`; không dùng IP LAN `192.168...` khi đang ở
  ngoài mạng LAN.

## Auth

- `/login`: đăng nhập bằng tài khoản Supabase Auth.
- `/register`: tự đăng ký tài khoản user thường bằng email + mật khẩu.
- `/forgot-password`: gửi email đặt lại mật khẩu.
- `/reset-password`: nhận `access_token` từ link email (hash `type=recovery`) và đặt mật khẩu mới.
- `/account`: xem thông tin tài khoản và đổi mật khẩu khi đang đăng nhập.
- Sau khi đăng ký, nếu Supabase bật “Confirm email”, người dùng được hướng dẫn
  kiểm tra email; nếu tắt, ứng dụng đăng nhập ngay.
- Session được giữ trong `localStorage` và gửi tới backend qua
  `Authorization: Bearer <access-token>`.

Lưu ý: cần thêm `http://localhost:3000/reset-password` (và domain thật khi deploy)
vào **Redirect URLs** trong Supabase Dashboard → Authentication → URL Configuration.

Cấu hình backend tương ứng ở `be/README.md` và biến `NEXT_PUBLIC_API_URL` trong
`.env.local`.

## Kiểm tra

```bash
npm run lint
npm run typecheck
npm run build
```

## Ghi chú

- FE không truy cập database trực tiếp.
- Mọi nghiệp vụ đi qua API backend.
- File upload lớn sẽ đi thẳng lên Supabase Storage bằng signed URL.
