<div align="center">

<img src="./public/icon.svg" alt="Chơi đánh bài cùng Hữu Luân" width="96" height="96" />

# Chơi Đánh Bài Cùng Hữu Luân

**Đấu trường giải trí bài & xúc xắc 3D kết hợp Huấn luyện viên AI — 100% vàng ảo, không tiền thật**

[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9_Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 7](https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Vitest-156%2F156_Passed-16A34A?logo=vitest&logoColor=white)](#kiem-thu-tu-dong)
[![Vercel Ready](https://img.shields.io/badge/Deploy-Vercel_Ready-000000?logo=vercel&logoColor=white)](#trien-khai-len-vercel)

*Tiến Lên Miền Nam (Online & Bot AI 4 cấp + HLV) · Baccarat Live (4 bàn chung cầu 50 ván + 5 bảng cầu) · Tài Xỉu Xúc Xắc 3D (Nặn bát 15s → 20s)*

> **Tuyên bố giải trí:** Trò chơi hoàn toàn sử dụng **vàng/điểm ảo** — không tiền thật, không nạp/rút, không quy đổi. Đồ hoạ lá bài, chip, xúc xắc và avatar được vẽ nguyên bản bằng SVG/CSS.

</div>

---

## Mục lục

- [Tính năng nổi bật](#tinh-nang-noi-bat)
- [Kiến trúc hệ thống](#kien-truc-he-thong)
- [Cài đặt & Chạy trên máy (Localhost)](#cai-dat--chay-tren-may-localhost)
- [Triển khai lên Vercel](#trien-khai-len-vercel)
- [Cấu trúc thư mục & Tùy chỉnh luật](#cau-truc-thu-muc--tuy-chinh-luat)
- [Kiểm thử tự động](#kiem-thu-tu-dong)
- [Sao lưu, Migration & Lưu ý giới hạn](#sao-luu-migration--luu-y-gioi-han)

---

## Tính năng nổi bật

| Hạng mục | Chi tiết triển khai |
|---|---|
| **Landing Page & Giao diện** | Trang giới thiệu cuộn mượt (Framer Motion), tông nền tối `#071510` + mặt nỉ xanh + vàng kim, chống lỗi đảo màu trình duyệt (Force Dark / Dark Reader), hỗ trợ điện thoại dọc/ngang, tablet & desktop. |
| **Tài khoản, Hồ sơ & VIP 7 bậc** | Đăng ký, đăng nhập, đăng xuất thu hồi phiên, mật khẩu băm `scrypt + salt`, giới hạn tốc độ chống dò mật khẩu. Tùy chỉnh tên, 8 Avatar SVG hoặc tải ảnh đại diện (tự nén). Thang **VIP 1 Đồng → VIP 7 Huyền Thoại** với công thức công khai. |
| **Ví vàng ảo & Sổ giao dịch** | Server là nguồn chuẩn cho số dư tài khoản, ghi **Sổ giao dịch (Ledger)** bất biến, khoá chống xử lý trùng (`Idempotency-Key`), dùng chung 1 ví cho cả 3 trò chơi kèm biểu đồ số dư. |
| **Ưu đãi 5.000.000 điểm / ngày** | Điểm danh 7 ngày, Hộp quà may mắn, 4 Nhiệm vụ hằng ngày & Hỗ trợ khi hết vàng — áp dụng trần chung **tối đa 5.000.000 điểm ảo/ngày** theo múi giờ **`Asia/Ho_Chi_Minh`**. |
| **Tiến Lên Miền Nam** | • **Chơi với Máy & HLV:** 4 cấp bot (Tập sự → Cao thủ Monte Carlo chạy trong Web Worker), gợi ý Top 3 kèm ước lượng tỉ lệ thắng, chấm nước đi, **10 Bài học**, **16 Thế bài Minimax**, **Xem lại ván**.<br>• **Chơi Online với bạn bè:** Nhiều bàn theo mức cược (`1K–100K`), tạo phòng mã 6 ký tự, thêm máy lấp ghế trống, chỉ gửi `PlayerView` (không lộ bài đối thủ), chống trạng thái cũ (`409 Conflict`), khôi phục phòng sau khi khởi động lại server. |
| **Baccarat Live & Học tập** | • **4 Bàn Live đồng bộ:** Mọi người chơi chung 1 cầu 50 ván theo chu kỳ **15s đặt cược → 3s chia bài → 20s tự lật từng lá (hết giờ tự mở)**.<br>• **Bàn Học Tập (Solo):** Giữ nguyên shoe 8 bộ xào `crypto.getRandomValues` + luật lá cắt 14–20 lá cuối, giải thích từng ván, ma trận rút lá thứ ba & lợi thế nhà cái.<br>• **Đủ 5 bảng cầu:** Bảng hạt, Đại lộ (đuôi rồng), Đại nhãn tử, Tiểu lộ, Gián lộ + mô phỏng Hỏi Cái / Hỏi Con. |
| **Tài Xỉu Xúc Xắc 3D** | 3 bàn Live đồng bộ cầu 50 phiên theo chu kỳ **15s cược → 3s lắc bát → 20s kéo mở bát 3D** (hỗ trợ chuột & cảm ứng, nút Mở ngay, hết giờ tự mở), đủ cửa Tài/Xỉu, Chẵn/Lẻ, Bão `30:1`, Tổng `4–17`, Mặt `1–6`. |
| **Chip & Bảng Xếp Hạng** | Mệnh giá thống nhất **`5K · 10K · 20K · 50K · 100K · 200K · 500K · Tất tay`** (tuân thủ số dư & giới hạn bàn). Bảng Xếp Hạng tách bạch rõ **Điểm VIP & Học tập** với **Kỹ năng Tiến Lên (yêu cầu ≥ 5 ván)**. |

---

## Kiến trúc hệ thống

```mermaid
flowchart LR
  UI["Frontend React 18 + Vite + Tailwind\n(Landing · Sảnh · Tiến Lên · Baccarat · Tài Xỉu)"]
  W["Web Worker (Comlink)\nBot AI Monte Carlo & HLV"]
  API["Backend REST API (/api/*)\nLocal Node HTTP (:3001) / Vercel Serverless"]
  DB["JsonStore v2 (Atomic Write + Mutex)\nTài khoản · Sổ GD · Phòng Online · Phiếu Live"]
  CLOCK["Live Deterministic Clock\n15s Cược -> 3s Chia/Lắc -> 20s Mở (50 ván/cầu)"]

  UI <--> W
  UI <-->|Proxy /api| API
  API <--> DB
  API <--> CLOCK
```

- **Localhost:** Chạy song song Vite (`:5173`, tự proxy `/api/*`) và Node Backend (`:3001`, lưu tại `server/data/db.json`).
- **Vercel:** File [vercel.json](./vercel.json) định tuyến `/api/*` sang Serverless Function [api/[...path].ts](./api/%5B...path%5D.ts) dùng chung lõi [server/app.ts](./server/app.ts).

---

## Cài đặt & Chạy trên máy (Localhost)

Yêu cầu **Node.js ≥ 18** (khuyến nghị Node 20+).

```bash
# 1. Cài đặt thư viện
npm install

# 2. (Tuỳ chọn) Tạo file biến môi trường cục bộ từ mẫu
cp .env.example .env.local

# 3. Chạy cả Backend (cổng 3001) và Frontend (cổng 5173) cùng lúc
npm run dev:full
```

Sau đó mở trình duyệt tại: **http://localhost:5173/**

### Các lệnh hữu ích khác

| Lệnh | Công dụng |
|---|---|
| `npm run dev` | Chạy riêng giao diện Vite tại `http://localhost:5173` |
| `npm run server` | Chạy riêng Backend API tại `http://localhost:3001` |
| `npm run build` | Kiểm tra TypeScript (`tsc --noEmit`) và đóng gói production (`dist/`) |
| `npm test` | Chạy toàn bộ bộ kiểm thử tự động Vitest |
| `npm run puzzles:check` | Kiểm chứng lời giải Minimax cho toàn bộ 16 thế bài tàn cuộc |
| `npm run tournament -- --games 1000 --samples 20` | Chạy đấu giải 1.000 ván kiểm chứng sức mạnh 4 cấp Bot AI |

---

## Triển khai lên Vercel

1. Đưa mã nguồn lên GitHub (file `.env.local` và `server/data/*.json` đã được chặn tự động trong `.gitignore`).
2. Vào [Vercel](https://vercel.com/) → **Add New Project** → chọn repository `gi-i-tr-`.
3. Thiết lập **Environment Variables** theo mẫu trong [`.env.example`](./.env.example):
   - `APP_NAME`: `Chơi đánh bài cùng Hữu Luân`
   - `AUTH_SECRET`: chuỗi bí mật ngẫu nhiên dài (≥ 32 ký tự)
   - `TABLE_SECRET`: chuỗi bí mật ngẫu nhiên cho bàn Live đồng bộ
   - *(Tuỳ chọn)* `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
4. Bấm **Deploy** — `vercel.json` sẽ tự chạy `npm run build` và nối `/api/*` tới `api/[...path].ts`.

> **Lưu ý hạ tầng Serverless:** Trên Vercel Serverless, hệ thống file `/tmp` là tạm thời giữa các lần cold-start. Các bàn Live Baccarat/Tài Xỉu đồng bộ 50 ván hoạt động ổn định nhờ đồng hồ xác định (deterministic clock); để lưu bền vững tài khoản & phòng Online ở quy mô sản xuất nhiều người dùng, nên tách Backend Node (`server/index.ts`) lên VPS/Render/Railway hoặc gắn cơ sở dữ liệu ngoài (PostgreSQL / Redis).

---

## Cấu trúc thư mục & Tùy chỉnh luật

```text
├── api/[...path].ts             # Adapter Vercel Serverless
├── server/
│   ├── db.ts                    # JsonStore v2 (migration + backup + mutex)
│   ├── auth.ts                  # Scrypt, phiên hết hạn/thu hồi, sổ GD, trần 5M/ngày, BXH
│   ├── liveTables.ts            # Đồng bộ 4 bàn Baccarat & 3 bàn Tài Xỉu (15s->3s->20s, 50 ván)
│   ├── tienLenRooms.ts          # Phòng Tiến Lên Online (mã 6 ký tự, version, timeout, reconnect)
│   └── app.ts / index.ts        # Router REST API & máy chủ HTTP
├── src/
│   ├── engine/                  # Engine Tiến Lên thuần TypeScript (rules.config.ts)
│   ├── ai/                      # Phân tích tay bài DP bitmask, 4 cấp Bot, Monte Carlo, Worker
│   ├── coach/                   # HLV, 10 bài học, 16 thế bài Minimax, Xem lại ván
│   ├── baccarat/                # Engine 8 bộ, 5 bảng cầu, Giải thích, Bàn Solo & Bàn Live
│   ├── taixiu/                  # Engine Tài Xỉu 3 xúc xắc, Dice3D, DiceBowl mở bát 20s
│   ├── landing/ · auth/ · lobby/# Landing Page, Cổng Auth, Sảnh 3 game
│   ├── wallet/ · shared/        # Ví vàng ảo, Sổ GD, Cấp VIP 7 bậc (vip.ts)
│   └── ui/                      # Màn hình Hồ sơ/Avatar, Ưu đãi, BXH, Thống kê, Cài đặt
└── tests/                       # 20 bộ test tự động (156 test cases)
```

### Tệp cấu hình nhanh
- **Luật Tiến Lên:** [`src/engine/rules.config.ts`](./src/engine/rules.config.ts)
- **Tỉ lệ trả thưởng Baccarat:** [`src/baccarat/engine/baccarat.config.ts`](./src/baccarat/engine/baccarat.config.ts)
- **Tỉ lệ trả thưởng Tài Xỉu:** [`src/taixiu/engine/taixiu.config.ts`](./src/taixiu/engine/taixiu.config.ts)
- **Ví vàng ảo & mức cược:** [`src/wallet/wallet.config.ts`](./src/wallet/wallet.config.ts)
- **Thang VIP 7 bậc & trần 5.000.000/ngày:** [`src/shared/vip.ts`](./src/shared/vip.ts)

---

## Kiểm thử tự động

Kết quả kiểm chứng thực tế trên phiên bản hiện tại:

| Bộ kiểm thử | Kết quả | Phạm vi xác minh |
|---|---|---|
| `npm run build` | ✅ Đạt (`3.49s`) | TypeScript strict (`tsc --noEmit`) + Vite production + PWA manifest |
| `npm test` | ✅ **20/20 file · 156/156 test** | Toàn bộ engine Tiến Lên, Baccarat, Tài Xỉu, 3.000 ván fuzz, 10.000 ván bot tự đấu, 1.000.000 ván Baccarat, 5 bảng cầu, HLV, 16 thế bài, ví vàng, Backend Auth/Ledger/Idempotency/Migration/Live/Online Rooms |
| `npm run puzzles:check` | ✅ **16/16 thế bài** | Mỗi thế bài đều có nước thắng chính xác bằng Minimax & có bẫy thua rõ ràng |
| `npm run tournament` | ✅ Đúng thứ bậc | Cao thủ `42.8%` > Khó `32.8%` > Trung bình `17.1%` > Tập sự `7.3%` (1.000 ván) |

---

## Sao lưu, Migration & Lưu ý giới hạn

- **Migration tự động (`v1 → v2`):** Khi khởi động `server/db.ts`, nếu phát hiện file `db.json` phiên bản cũ (`v1`), server tự sao lưu sang `db.json.v1.backup.<timestamp>.json` trước khi nâng cấp. Để quay lui, chỉ cần tắt server và đổi tên file backup về lại `db.json`.
- **An toàn dữ liệu khách:** Dữ liệu khách cục bộ không bao giờ bị gán nhầm vào tài khoản mới đăng ký.
- **Hồ sơ bàn giao trực quan (18 ảnh chụp giao diện + 5 sơ đồ luồng chạy):** Xem tại [`BAN_GIAO_DU_AN.md`](./BAN_GIAO_DU_AN.md).
- **Tài liệu kỹ thuật chi tiết:** Xem thêm tại [`TONG_QUAN_DU_AN.md`](./TONG_QUAN_DU_AN.md).

---

<div align="center">
  <sub>Trò chơi giải trí – vàng ảo không có giá trị quy đổi · Phát triển cho <b>Chơi đánh bài cùng Hữu Luân</b></sub>
</div>
