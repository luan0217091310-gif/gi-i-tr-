# TỔNG QUAN DỰ ÁN: CHƠI ĐÁNH BÀI CÙNG HỮU LUÂN

> **Nguyên tắc dự án:** Ứng dụng giải trí thuần tuý — **100% vàng / điểm ảo**, không tiền thật, không nạp/rút, không quy đổi. Đồ hoạ lá bài, xúc xắc, chip và avatar vẽ nguyên bản bằng SVG/CSS.

---

## 1. Trạng thái hiện tại (Đã kiểm chứng)

| Hạng mục | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|
| **Landing Page & Giao diện** | ✅ Hoàn thành | Cuộn mượt (Framer Motion), chống đảo màu trình duyệt (`color-scheme: dark`, `darkreader-lock`), responsive điện thoại dọc/ngang & desktop |
| **Tài khoản, Hồ sơ & Phân quyền** | ✅ Hoàn thành | Đăng ký/Đăng nhập (`scrypt + salt`), phiên 7 ngày có thể thu hồi (`logout` / `logout-all`), giới hạn thử đăng nhập (`429`), cách ly dữ liệu từng tài khoản, đổi tên & Avatar (8 SVG + tải ảnh tự nén) |
| **Ví vàng ảo & Sổ giao dịch (Ledger)** | ✅ Hoàn thành | Server quyết định số dư tài khoản, sổ giao dịch bất biến (`GET /api/wallet/ledger`), khoá chống cộng/trừ trùng (`Idempotency-Key`), khóa tuần tự (`withLock`), chặn client ghi đè số dư (`403`) |
| **Ưu đãi 5.000.000 điểm / ngày** | ✅ Hoàn thành | Múi giờ `Asia/Ho_Chi_Minh`, áp dụng trần chung 5.000.000/ngày cho Điểm danh 7 ngày, Hộp quà may mắn, 4 Nhiệm vụ & Hỗ trợ hết vàng |
| **Tiến Lên Miền Nam (Máy + HLV + Online)** | ✅ Hoàn thành | Bot AI 4 cấp + Web Worker, HLV gợi ý (ước lượng tỉ lệ thắng), 10 Bài học, 16 Thế bài Minimax, Xem lại ván, **và Phòng Online mã 6 ký tự** bền vững sau restart, chống trạng thái cũ (`409`), chỉ gửi `PlayerView` |
| **Baccarat Live & Học tập** | ✅ Hoàn thành | 4 bàn Live chung cầu 50 ván (15s đặt cược → 3s chia → 20s tự lật/tự mở), đặt cược & thanh toán 1 lần trên server, tách rõ với Bàn Học Tập 8 bộ lá cắt, đủ 5 bảng cầu & mô phỏng Hỏi Cái/Hỏi Con |
| **Tài Xỉu Xúc Xắc 3D** | ✅ Hoàn thành | 3 bàn Live chung cầu 50 phiên (15s cược → 3s lắc bát → 20s kéo mở bát 3D / hết giờ tự mở), xúc xắc SVG 3D, bảng cầu 50 phiên & thống kê xác suất |
| **Cấp VIP & Bảng Xếp Hạng** | ✅ Hoàn thành | 7 bậc VIP (`Đồng → Huyền Thoại`), công thức công khai, tách rõ **Xếp hạng VIP & Học tập** với **Kỹ năng Tiến Lên (yêu cầu ≥ 5 ván)** |
| **Kiểm thử & Đóng gói** | ✅ Đạt xanh | `npm run build` đạt (`3.49s`), `npm test` đạt **20/20 file (156/156 test)** |

---

## 2. Kiến trúc dữ liệu, Đồng bộ & Bảo mật

### 2.1. Lưu trữ `JsonStore v2` (`server/db.ts`)
- **Migration & Sao lưu tự động:** Khi đọc file `db.json` phiên bản `v1`, server tự sao lưu sang `db.json.v1.backup.<timestamp>.json` trước khi chuyển sang `v2`. Dữ liệu khách cũ được giữ nguyên ở khu vực khách, **không bao giờ tự gán sang tài khoản mới đăng ký**.
- **Quay lui (Rollback):** Dừng server, đổi tên file backup `.v1.backup.*.json` về `db.json`.
- **Xử lý đồng thời:** Mọi thao tác tài chính chạy qua hàng đợi tuần tự `store.withLock(...)` và ghi nguyên tử (`tmp -> rename`, có dự phòng Windows `EPERM/EBUSY`).

### 2.2. Bàn Live đồng bộ & Phòng Online
- **Bàn Live (`server/liveTables.ts`):** Đồng bộ bằng đồng hồ xác định (deterministic HMAC clock) với chu kỳ `15s đặt cược → 3s chia/lắc → 20s mở`. Hết 15s server khoá cược; trong 15s bài/xúc xắc không gửi xuống client; mỗi 50 ván mở cầu mới. Phiếu cược (`LiveBetTicket`) được thanh toán tối đa **1 lần duy nhất** trên server.
- **Đối chiếu quy tắc Shoe Baccarat:**
  - *Bàn Live (4 bàn):* Reset bảng cầu & mở shoe đồng bộ sau đúng **50 ván** để mọi người chơi cùng bàn luôn chung 1 cầu.
  - *Bàn Học Tập (Solo):* Giữ nguyên luật **lá cắt 14–20 lá cuối** của engine 8 bộ gốc (`src/baccarat/engine/shoe.ts`).
- **Phòng Tiến Lên Online (`server/tienLenRooms.ts`):** Lưu snapshot vào `db.roomsSnapshot`, khôi phục nguyên ghế & ván sau khi restart server; kiểm soát `expectedVersion` (`409 Conflict`), khóa chống trùng `moveKey`, tự động đánh/bỏ lượt khi hết 25s hoặc mất kết nối quá 30s.

### 2.3. Bảo mật & Môi trường
- Biến môi trường mẫu nằm tại `.env.example` (không chứa bí mật). File `.env.local` và `server/data/*.json` được chặn trong `.gitignore`.
- Xác thực tài khoản hoạt động đầy đủ ở chế độ **Demo cục bộ** (hoặc báo nhận diện biến `SMTP_USER`/`SMTP_PASS` khi được cấu hình trong môi trường triển khai).

---

## 3. Hướng dẫn chạy Local & Triển khai Vercel

### Chạy trên máy (Localhost)
```powershell
npm install
npm run dev:full
```
- Giao diện Web + Proxy API: **http://localhost:5173/**
- Backend API: **http://localhost:3001**

### Triển khai lên Vercel
- Repo đã có sẵn `vercel.json` và `api/[...path].ts`.
- Thiết lập biến môi trường trên Vercel: `APP_NAME`, `AUTH_SECRET`, `TABLE_SECRET` (và các biến `SMTP_*` nếu dùng gửi email).

---

## 4. Các giới hạn & Hướng nâng cấp cho môi trường Production quy mô lớn
1. **Lưu trữ Serverless trên Vercel:** `/tmp` trên Vercel Serverless có thể bị xóa khi cold-start. Cho mục đích demo/chạy local, `JsonStore v2` hoạt động trọn vẹn; khi lên production nhiều người dùng lâu dài, nên nối `server/db.ts` sang PostgreSQL hoặc Redis và chạy `server/index.ts` trên máy chủ duy trì trạng thái (VPS/Railway/Render).
2. **Gửi email OTP thật qua SMTP:** Ứng dụng hiện tách bạch rõ chế độ Demo (kích hoạt ngay) và nhận diện biến cấu hình SMTP; chưa cài thêm gói `nodemailer` để giữ bộ phụ thuộc gọn nhẹ. Có thể bổ sung adapter gửi mail thực bằng `nodemailer` khi bật xác thực OTP 2 bước.
3. **Cơ chế realtime:** Hiện dùng HTTP polling 1–1.2 giây giúp tương thích tốt với cả Node local lẫn Vercel Serverless; nếu tách backend riêng lâu dài có thể nâng cấp sang WebSocket/SSE để giảm độ trễ xuống < 100ms.
