# TÀI LIỆU BÀN GIAO DỰ ÁN: CHƠI ĐÁNH BÀI CÙNG HỮU LUÂN

> **Mục đích tài liệu:** Hồ sơ bàn giao trực quan đầy đủ gồm **sơ đồ luồng chạy hệ thống**, **18 ảnh chụp thực tế mọi màn hình giao diện**, mô tả chi tiết từng tính năng, kết quả kiểm thử và hướng dẫn vận hành / triển khai.  
> **Nguyên tắc sản phẩm:** Giải trí thuần tuý — **100% vàng / điểm ảo**, không tiền thật, không nạp/rút, không quy đổi. Đồ hoạ lá bài, chip, xúc xắc và avatar vẽ nguyên bản bằng SVG/CSS.

---

## 1. Thông tin bàn giao tổng quan

| Hạng mục | Thông tin |
|---|---|
| **Tên ứng dụng** | **Chơi đánh bài cùng Hữu Luân** |
| **Mã nguồn GitHub** | `https://github.com/luan0217091310-gif/gi-i-tr-` (nhánh `main`) |
| **Công nghệ** | React 18 · TypeScript 5.9 Strict · Vite 7 · Tailwind CSS v4 · Framer Motion · Zustand · Howler/Web Audio · Web Worker (Comlink) · Node HTTP Backend `v2` · Vercel Serverless Adapter |
| **Kết quả Build** | ✅ `npm run build` (`tsc --noEmit && vite build`) thành công không lỗi (`3.49s`, PWA 35 mục) |
| **Kết quả Kiểm thử** | ✅ `npm test` đạt **20/20 file · 156/156 test** (Engine 3 trò chơi, 3.000 ván fuzz, 10.000 ván AI tự đấu, 1.000.000 ván Baccarat, 5 bảng cầu, HLV, 16 thế bài, Ví & Sổ giao dịch, Auth/Cách ly/Đồng thời/Khôi phục) |
| **Chạy Localhost** | `npm run dev:full` → Giao diện `http://localhost:5173/` · Backend API `http://localhost:3001` |

---

## 2. Sơ đồ luồng chạy toàn hệ thống (Trực quan)

### 2.1. Kiến trúc tổng thể (Frontend · Web Worker · Backend · Lưu trữ)

```mermaid
flowchart LR
  subgraph Client["Trình duyệt (React 18 + Vite + Tailwind)"]
    LP["Landing Page & Cổng Auth"]
    LOBBY["Sảnh 3 Game + Góc Học Tập"]
    TL["Tiến Lên (Máy AI · HLV · Online)"]
    BAC["Baccarat (4 Bàn Live · Bàn Học Tập)"]
    TX["Tài Xỉu 3D (3 Bàn Live · Mở bát 20s)"]
    PROF["Hồ sơ/Avatar · Ưu đãi 5M/ngày · BXH VIP · Ví"]
    WK["Web Worker (Comlink)\nMonte Carlo AI & Gợi ý HLV"]
  end

  subgraph Server["Backend API (/api/* — Node :3001 / Vercel Serverless)"]
    AUTH["Auth & Session\nscrypt + salt · Exp 7d · Thu hồi · Rate Limit"]
    LEDGER["Ví & Sổ Giao Dịch (Ledger)\nwithLock · Idempotency-Key · Trần 5M/ngày VN"]
    LIVE["Live Deterministic Clock\n15s Cược -> 3s Chia/Lắc -> 20s Mở (50 ván/cầu)"]
    ROOMS["Phòng Tiến Lên Online\nMã 6 ký tự · PlayerView · Version 409 · Timeout"]
    DB[("JsonStore v2\nAtomic tmp->rename + Auto Backup v1->v2")]
  end

  Client <--> WK
  Client <-->|"HTTP JSON + Bearer Token + Idempotency-Key"| Server
  AUTH --> DB
  LEDGER --> DB
  LIVE --> DB
  ROOMS --> DB
```

---

### 2.2. Luồng điều hướng người dùng trong ứng dụng

```mermaid
flowchart TD
  START(["Mở ứng dụng"]) --> LAND["Landing Page\n(Chơi đánh bài cùng Hữu Luân)"]
  LAND -->|"Đăng nhập / Đăng ký"| AUTH["Cổng Auth\n(Cấp token 7 ngày + 1.000.000 vàng ảo)"]
  LAND -->|"Chơi thử (Khách) / Vào Sảnh"| LOBBY["Sảnh Chính"]
  AUTH --> LOBBY

  LOBBY --> TLHUB["Tiến Lên Miền Nam"]
  LOBBY --> BACHUB["Baccarat"]
  LOBBY --> TXHUB["Tài Xỉu Xúc Xắc 3D"]
  LOBBY --> LEARN["Góc Học Tập"]
  LOBBY --> ACCOUNT["Tài khoản & Cộng đồng"]

  TLHUB --> TL_AI["Chơi nhanh / Luyện HLV\n(Bot 4 cấp · Undo · Gợi ý)"]
  TLHUB --> TL_ON["Phòng Online mã 6 ký tự\n(Bạn bè + Thêm Bot)"]

  BACHUB --> BAC_LIVE["4 Bàn Baccarat Live\n(15s cược -> 20s tự lật · 50 ván/cầu)"]
  BACHUB --> BAC_SOLO["Bàn Học Tập Solo\n(Shoe 8 bộ chuẩn lá cắt · Giải thích)"]

  TXHUB --> TX_LIVE["3 Bàn Tài Xỉu 3D Live\n(15s cược -> 3s lắc -> 20s kéo mở bát)"]

  LEARN --> L10["10 Bài học tương tác"]
  LEARN --> P16["16 Thế bài Minimax"]
  LEARN --> REV["Xem lại ván & Thống kê"]

  ACCOUNT --> PROF2["Hồ sơ · Chỉnh Avatar · Khung VIP"]
  ACCOUNT --> REW["Ưu đãi 5.000.000 điểm/ngày"]
  ACCOUNT --> LB["Bảng Xếp Hạng (VIP & Kỹ năng)"]
  ACCOUNT --> WAL["Ví vàng ảo · Biểu đồ · Sổ GD"]
```

---

### 2.3. Luồng Xác thực, Ví vàng ảo, Sổ giao dịch & Trần ưu đãi 5.000.000 điểm/ngày

```mermaid
sequenceDiagram
  actor U as Người chơi (Tab 1 & Tab 2)
  participant FE as Frontend (Zustand + API Client)
  participant BE as Backend API (withLock Mutex)
  participant DB as JsonStore v2 (db.json)

  U->>FE: Bấm nhận Điểm danh / Hộp quà / Đặt cược Live
  FE->>BE: POST /api/rewards/claim hoặc /api/live/bet<br/>Header: Authorization Bearer + Idempotency-Key
  BE->>BE: Xác thực Session (chưa hết hạn & chưa bị thu hồi)
  BE->>DB: Vào hàng đợi tuần tự withLock()
  alt Đã có Idempotency-Key trước đó
    DB-->>BE: Trả lại đúng kết quả cũ (KHÔNG cộng/trừ lần 2)
  else Giao dịch mới
    BE->>DB: Kiểm tra ngày Asia/Ho_Chi_Minh & trần 5.000.000/ngày
    BE->>DB: Cập nhật số dư nguyên (Integer) + Ghi LedgerEntry
    DB->>DB: Ghi nguyên tử tmp -> rename
  end
  BE-->>FE: Trả số dư chuẩn từ Server + Sổ giao dịch mới
  FE-->>U: Cập nhật giao diện & thông báo
```

---

### 2.4. Luồng chạy Chu kỳ Bàn Live đồng bộ 50 ván (Baccarat Live & Tài Xỉu 3D Live)

```mermaid
stateDiagram-v2
  [*] --> Betting: Bắt đầu phiên (roundInShoe 1..50)
  Betting: Pha 1 — Nhận cược (15 giây)\n• Bài/Xúc xắc ẨN hoàn toàn trên Server\n• Chọn chip 5K..500K / Tất tay & Chốt cược\n• Hết 15s: Server KHOÁ cược tự động
  Betting --> Action: Hết 15s

  Action: Pha 2 — Chia bài / Lắc bát (3 giây)\n• Baccarat: chia bài úp từ Shoe đồng bộ\n• Tài Xỉu: hiệu ứng lắc bát 3D + âm thanh xúc xắc
  Action --> Reveal: Hết 3s

  Reveal: Pha 3 — Tự mở & Thanh toán (20 giây)\n• Người chơi chạm lật từng lá / kéo mở nắp bát\n• Có nút Mở ngay; hết 20s TỰ ĐỘNG MỞ toàn bộ\n• Server thanh toán mỗi phiếu đúng 1 lần duy nhất\n• Cập nhật 5 bảng cầu Baccarat / Cầu 50 phiên Tài Xỉu
  Reveal --> ResetCheck: Hết 20s

  ResetCheck: Kiểm tra số ván trong cầu
  ResetCheck --> Betting: roundInShoe < 50 (sang ván tiếp)
  ResetCheck --> NewShoe: roundInShoe == 50 (mở cầu & shoe mới)
  NewShoe --> Betting
```

---

### 2.5. Luồng Phòng chơi Tiến Lên Miền Nam Online cùng bạn bè

```mermaid
sequenceDiagram
  actor H as Chủ phòng (Trình duyệt 1)
  actor F as Bạn chơi (Trình duyệt 2)
  participant S as Server TienLenRoomManager + JsonStore v2

  H->>S: POST /api/rooms/create (cược 5K, tối đa 4 người)
  S-->>H: Trả mã phòng 6 ký tự (VD: AB3K9Q) + Lưu snapshot DB
  F->>S: POST /api/rooms/join (mã AB3K9Q)
  S-->>F: Xếp vào ghế 2 (có Rate Limit chống dò mã)
  H->>S: POST /api/rooms/fill-bots (tuỳ chọn lấp ghế trống bằng Bot)
  H->>S: POST /api/rooms/start (chỉ chạy khi mọi người Sẵn sàng)
  S->>S: Chia bài bằng Engine gốc (src/engine)
  S-->>H: Chỉ gửi PlayerView(ghế 0) — KHÔNG có bài đối thủ
  S-->>F: Chỉ gửi PlayerView(ghế 1) — KHÔNG có bài đối thủ
  loop Từng lượt (Timeout 25s / Mất mạng 30s bot đi hộ)
    H->>S: POST /api/rooms/move (move + expectedVersion + moveKey)
    S->>S: Kiểm tra đúng lượt, hợp lệ, khớp version (sai -> 409)
    S-->>F: Poll /api/rooms/state nhận bài mới đánh trên bàn
  end
  S->>S: Hết ván -> Thanh toán 1 lần duy nhất vào ví & sổ giao dịch
```

---

## 3. Bộ ảnh chụp giao diện thực tế & Chi tiết từng chức năng (18 màn hình)

### 3.1. Landing Page (Desktop & Mobile) và Cổng Đăng nhập / Đăng ký

#### 1. Trang Landing Page — Máy tính (`1280×720`)
![Landing Page Desktop](./docs/screenshots/01_landing_desktop.png)
- **Chức năng:** Giới thiệu thương hiệu **Chơi đánh bài cùng Hữu Luân**, hiệu ứng cuộn giới thiệu 3 trò chơi, thang cấp VIP 7 bậc, trần ưu đãi 5.000.000 điểm/ngày và tuyên bố giải trí vàng ảo.
- **Nút hành động chính:** `Đăng nhập`, `Đăng ký miễn phí`, `Vào Sảnh Chơi Ngay`, `Học Tiến Lên từ cơ bản`.

#### 2. Trang Landing Page — Điện thoại dọc (`390×844`)
![Landing Page Mobile](./docs/screenshots/02_landing_mobile.png)
- **Chức năng:** Tự động thích ứng màn hình điện thoại dọc, không tràn ngang (`scrollWidth === clientWidth`), giữ rõ chữ và các nút chạm tối thiểu `44px`.

#### 3. Cổng Đăng nhập / Đăng ký tài khoản
![Auth Modal](./docs/screenshots/03_auth_modal.png)
- **Chức năng:** Chuyển tab `Đăng nhập` / `Đăng ký tài khoản`, kiểm lỗi trực tiếp tại ô nhập, hiện/ẩn mật khẩu, hỗ trợ nút `Tiếp tục chơi thử với tư cách Khách`. Đăng ký mới cấp ví riêng `1.000.000` vàng ảo.

---

### 3.2. Sảnh chính (3 trò chơi + Góc Học Tập + Thanh tài khoản)

#### 4. Sảnh chính sau khi đăng nhập
![Sảnh chính](./docs/screenshots/04_lobby_desktop.png)
- **Chức năng:**
  - Thanh đầu trang: trạng thái `● Backend đã kết nối`, số dư `Ví`, nút `Ưu đãi 5M/ngày`, `BXH VIP`, `Ví & Sổ GD`, `Thống kê`, `Cài đặt`, nút hồ sơ kèm Avatar + `VIP 1`.
  - **Góc học tập & Huấn luyện AI:** Theo dõi ngay số bài học (`X/10`), thế bài (`Y/16`) và số ván Baccarat đã phân tích.
  - **3 Thẻ trò chơi:** Tiến Lên Miền Nam, Baccarat Live và Tài Xỉu Xúc Xắc 3D với nút vào trực tiếp từng chế độ.

---

### 3.3. Tiến Lên Miền Nam (Phòng Online · Bàn Chơi · Huấn Luyện Viên · Bài Học · Thế Bài)

#### 5. Trung tâm phòng Tiến Lên Miền Nam (Máy AI & Online cùng bạn bè)
![Phòng Tiến Lên](./docs/screenshots/05_tienlen_rooms.png)
- **Chức năng:** Tách rõ 2 khu vực:
  - **Chơi với Máy AI & HLV:** `Chơi nhanh với Máy`, `Luyện tập cùng HLV`, `10 Bài học`, `16 Thế bài`.
  - **Chơi Online cùng bạn bè:** Ô nhập mã phòng 6 ký tự, nút `+ Tạo phòng mới` (chọn cược `1K / 5K / 20K / 50K / 100K`, 2–4 người, công khai/riêng tư) và danh sách bàn đang mở sẵn.

#### 6. Phòng chờ Tiến Lên Online (Mã 6 ký tự · Sẵn sàng · Thêm máy · Chat)
![Phòng chờ Tiến Lên Online](./docs/screenshots/06_tienlen_online_lobby.png)
- **Chức năng:** Nút sao chép nhanh mã phòng mời bạn bè, danh sách 4 ghế kèm avatar & trạng thái sẵn sàng, nút `+ Thêm máy lấp ghế trống`, `Bắt đầu ván đấu` và khung trò chuyện trong phòng.

#### 7. Bàn chơi Tiến Lên Online đồng bộ thời gian thực
![Bàn chơi Tiến Lên Online](./docs/screenshots/07_tienlen_online_play.png)
- **Chức năng:** Đồng hồ đếm ngược lượt `25s`, mỗi người chỉ thấy đúng bài trên tay mình (`PlayerView`), mặt bàn hiển thị bộ bài vừa đánh, các nút `Chọn lại`, `Bỏ lượt`, `Đánh` gửi kèm `expectedVersion` chống sai lượt.

#### 8. Bàn Tiến Lên Miền Nam chế độ Huấn luyện viên (HLV)
![Bàn Tiến Lên HLV](./docs/screenshots/08_tienlen_coach_table.png)
- **Chức năng:**
  - Nút **`Học: Bật / Tắt`** chuyển đổi chế độ HLV ngay trong bàn; ngăn kéo 4 tab **`Gợi ý` · `Phân tích` · `Theo dõi` (13×4) · `Nhật ký`**.
  - Thanh gợi ý xếp bài tối ưu, nút `Đi lại (Undo)`, `Gợi ý`, bộ lá bài SVG trắng ngà sắc nét, bóng thoại tự ẩn sạch không đè bài.

#### 9. Khoá học 10 Bài học tương tác Tiến Lên
![10 Bài học](./docs/screenshots/09_lessons_screen.png)
- **Chức năng:** Thanh tiến độ tổng quát, 10 bài từ cơ bản (Thứ tự lá, Bộ hợp lệ, Chặt heo) đến nâng cao (Quân kiểm soát, Chặn báo, Đếm bài) kèm minh hoạ động và bài tập chấm điểm ngay.

#### 10. 16 Thế bài tàn cuộc có bộ giải Minimax chính xác
![16 Thế bài](./docs/screenshots/10_puzzles_screen.png)
- **Chức năng:** Bộ lọc theo trạng thái & độ khó (`Tất cả`, `Chưa giải`, `★ / ★★ / ★★★`), mở ngửa toàn bộ bài cho người chơi tự tìm nước thắng, máy phòng thủ tối ưu bằng thuật toán Minimax và giải thích đáp án.

---

### 3.4. Baccarat Live (4 bàn chung cầu 50 ván) & Bàn Học Tập Solo

#### 11. Danh sách 4 Bàn Baccarat Live & Bàn Học Tập Solo
![Phòng Baccarat](./docs/screenshots/11_baccarat_rooms.png)
- **Chức năng:**
  - Phía trên: **Bàn Học Tập Baccarat** (tự chia, giữ nguyên shoe 8 bộ + luật lá cắt 14–20 lá cuối).
  - Phía dưới: **4 Bàn Live** (*Đại Sảnh*, *Hoàng Gia*, *Cao Thủ*, *VIP Hữu Luân*) chia rõ **Có hoa hồng / Không hoa hồng**, hiện pha đếm ngược trực tiếp, số ván `X/50`, số người xem và cầu mini gần nhất.

#### 12. Bàn Baccarat Live (`15s đặt cược → 20s tự lật bài · 5 Bảng cầu chung`)
![Bàn Baccarat Live](./docs/screenshots/12_baccarat_live.png)
- **Chức năng:**
  - Khu chia bài cho phép **chạm từng lá bài úp để tự lật** trong 20s hoặc bấm `Lật hết ngay` (hết giờ tự mở toàn bộ).
  - Đủ 12 cửa cược (hiển thị **Lợi thế nhà cái** ngay trên cửa CON/HÒA/CÁI), đủ **5 bảng cầu trắng sắc nét** (`Đại lộ`, `Bảng hạt`, `Đại nhãn tử`, `Tiểu lộ`, `Gián lộ`) + nút mô phỏng `Hỏi Cái / Hỏi Con`.
  - Khay chip đầy đủ **`5K · 10K · 20K · 50K · 100K · 200K · 500K`** kèm `Tất tay CON`, `Tất tay CÁI`, `Hoàn tác`, `Chốt cược`.

---

### 3.5. Tài Xỉu Xúc Xắc 3D Live (Lắc bát & Kéo mở bát 20 giây)

#### 13. Danh sách 3 Bàn Tài Xỉu Xúc Xắc 3D Live
![Phòng Tài Xỉu](./docs/screenshots/13_taixiu_rooms.png)
- **Chức năng:** 3 bàn nhiều mức cược (*Cổ Điển 5K–500K*, *Hoàng Kim 20K–2M*, *Cao Thủ 5M*), đồng bộ đếm ngược, cầu mini 50 phiên và ghi chú xác suất độc lập minh bạch.

#### 14. Bàn Tài Xỉu Xúc Xắc 3D trực quan
![Bàn Tài Xỉu 3D](./docs/screenshots/14_taixiu_live.png)
- **Chức năng:**
  - **Đĩa & Bát úp xúc xắc 3D:** Đếm ngược 15s cược → 3s rung lắc kèm âm thanh → 20s **kéo nắp bát bằng chuột/cảm ứng để nặn** hoặc bấm `Mở bát ngay` (hết giờ tự mở).
  - Đủ cửa cược: `TÀI (11–17)`, `XỈU (4–10)`, `CHẴN`, `LẺ`, `BÃO BẤT KỲ (30:1)`, `Tổng 4–17 (6:1→60:1)`, `Mặt 1–6 (1:1→3:1)` kèm nút `Tất tay`.
  - Cột phải hiển thị **Bảng cầu 50 phiên**, đếm Tài/Xỉu/Bão và Góc học xác suất; đáy bàn là khay chip `5K → 500K`.

---

### 3.6. Ưu đãi 5.000.000/ngày · Bảng Xếp Hạng VIP · Hồ sơ/Avatar · Ví & Sổ Giao Dịch

#### 15. Trang Ưu đãi hằng ngày (Trần 5.000.000 điểm / ngày — giờ Việt Nam)
![Ưu đãi hằng ngày](./docs/screenshots/15_daily_rewards.png)
- **Chức năng:** Thanh tiến độ hạn mức `Đã nhận / 5.000.000` (đã cập nhật ngay `300.000 / 5.000.000` sau điểm danh ngày 1), lịch **Điểm danh 7 ngày**, **Hộp quà may mắn**, **4 Nhiệm vụ hằng ngày** và nút **Nhận hỗ trợ (+1.000.000 vàng ảo)**.

#### 16. Bảng Xếp Hạng Cao Thủ & Cấp VIP
![Bảng Xếp Hạng](./docs/screenshots/16_leaderboard.png)
- **Chức năng:** Hai tab tách bạch: **Xếp hạng VIP & Học tập** và **Kỹ năng Tiến Lên (Tỉ lệ thắng — yêu cầu ≥ 5 ván)**, công khai công thức tính điểm VIP, đánh dấu nổi bật vị trí của tài khoản hiện tại.

#### 17. Hồ sơ cá nhân, Chỉnh Avatar & Thang VIP 7 bậc
![Hồ sơ và Avatar](./docs/screenshots/17_profile_avatar.png)
- **Chức năng:** Xem tiến độ lên hạng VIP, tách rõ thống kê Tiến Lên / Học tập / Baccarat & Tài Xỉu, đổi tên hiển thị, chọn 8 Avatar SVG hoặc tải ảnh đại diện (PNG/JPG/WebP), và nút `Đăng xuất` thu hồi phiên.

#### 18. Ví vàng ảo, Biểu đồ số dư & Sổ giao dịch Server (Ledger)
![Ví và Sổ giao dịch](./docs/screenshots/18_wallet_ledger.png)
- **Chức năng:** Hiển thị số dư ví, tổng ví + bàn, biểu đồ biến động số dư, bảng lịch sử phiên chơi và **Sổ giao dịch tài khoản (Xác thực Server)** ghi rõ từng giao dịch (`+1.000.000` khởi tạo, `+300.000` điểm danh ngày 1, v.v.).

---

## 4. Checklist bàn giao vận hành & triển khai

- [x] **Chạy trên máy cá nhân:** `npm install` → `npm run dev:full` → mở `http://localhost:5173/`.
- [x] **Kiểm thử trước khi phát hành:** `npm run build` (0 lỗi TypeScript/Vite) và `npm test` (**20/20 file, 156/156 test đạt**).
- [x] **Đẩy mã nguồn lên GitHub:** `https://github.com/luan0217091310-gif/gi-i-tr-` (`.gitignore` đã chặn tuyệt đối `.env.local` và `server/data/*.json`).
- [x] **Triển khai Demo trên Vercel:** Import repo GitHub vào Vercel, thêm biến môi trường theo mẫu `.env.example` (`APP_NAME`, `AUTH_SECRET`, `TABLE_SECRET`), bấm Deploy (`vercel.json` + `api/[...path].ts` đã cấu hình sẵn).
- [x] **Sao lưu & Quay lui dữ liệu cục bộ:** Khi nâng cấp schema, `server/db.ts` tự tạo bản sao lưu `server/data/db.json.v1.backup.<ts>.json`; để quay lui chỉ cần dừng server và đổi tên file backup về `db.json`.

## 5. Cập nhật giao diện và luật chơi (15/12/2026)

Ảnh chụp ở mục 3 là giao diện cũ; phần dưới đây ghi lại những gì đã đổi.

**Giao diện chung**
- Làm lại toàn bộ theo hệ "Sơn mài": nền gỗ sơn then, vàng chỉ dùng cho tiền và nút chính, son cho Cái/Tài, chàm cho Con/Xỉu, ngọc cho Hòa/Bão. Có giao diện sáng "Men ngọc" (Cài đặt, hoặc nút mặt trời); bàn chơi luôn tối.
- Token màu và chuyển động nằm trong `src/index.css`. Bộ thành phần dùng chung nằm trong `src/ui/kit/`:
  - AppShell, Toast, motion.
  - TableChrome: đầu bàn, đồng hồ, hiệu ứng thắng, hộp Cài đặt trên bàn.
  - ChipThrow: ném phỉnh và chồng phỉnh.
- Router dùng hash: nút Back của trình duyệt chạy đúng, có trang 404. Rời bàn đang chơi luôn hỏi lại trước, để không mất vàng.
- Thanh điều hướng còn: Chơi, Quà, Xếp hạng, Tôi. Đã bỏ mục Học.
- Cài đặt có: Lịch sử đã chơi, Thống kê lãi lỗ (gồm cả bàn chung trên server), âm lượng, nhạc nền, giảm chuyển động, bài 4 màu, giao diện.

**Tiến Lên**
- Mặc định đánh ngược chiều kim đồng hồ. Cài đặt cũ được chuyển tự động (`migrateSettings`, bản 3), và 16 thế bài đã được lật trái/phải cho khớp.
- Lượt nào cũng có đồng hồ, cả lượt của máy:
  - Bảng "Đang tới lượt" hiện tên và số giây còn lại; ghế đang tới lượt sáng lên.
  - Hết giờ thì tự bỏ lượt. Nếu đang đi đầu vòng (không được bỏ) thì tự đánh lá nhỏ nhất.
  - Đã bỏ lựa chọn "không giới hạn".

**Baccarat bàn chung**
- Hai chế độ mở bài: Tự động mở lần lượt từng lá, hoặc Tự nặn (phải kéo lưng bài ra khoảng 90% lá mới lật).
- Chia bài:
  - Lá bay từ hộp bài theo đường cong. Mỗi bên 2 lá trước; lá thứ ba chỉ chia khi luật bắt bốc, kèm câu giải thích.
  - Điểm cộng dồn theo từng lá mở (ví dụ 6 + 3 = 9).
- Có đồng hồ tròn đếm giây.
- Bảng cầu đã chuyển sang nền tối. Tab Gợi ý chỉ đưa thông tin thật, không đoán ván sau.

**Tài Xỉu bàn chung**
- Bát xúc xắc:
  - 3 giây cuối giờ đặt cửa, bát run nhẹ. Khi chốt, bát lắc mạnh.
  - Bát tự mở, hoặc người chơi tự kéo nắp ra gần hết (Tự nặn bát). Xúc xắc tung ra rồi dừng ở kết quả.
- Tab bên cạnh bàn:
  - Bảng cầu: cầu hạt và đại lộ.
  - Biểu đồ: tổng 3 viên và từng viên theo phiên, cộng tần suất từng mặt.
  - Gợi ý: lợi thế nhà cái tính trên 216 tổ hợp.

**Khi thắng (cả hai bàn chung)**
- Mọi cửa trúng đều sáng lên và có nhãn "Thắng"; cửa thua mờ đi.
- Chữ kết quả 3D giữa màn hình. Nếu người chơi thắng: màn hình sáng vàng, xu rơi, số dư sáng lên kèm "+X".
- Âm thanh nhẹ khi thắng và khi thua.
- Phỉnh bay từ khay vào giữa ô cược và xếp thành chồng.

**Còn để sau**
- Dựng lại trang giới thiệu đầy đủ theo danh sách kỹ thuật front-end.
- Đổi bàn Tiến Lên (offline và online) cùng các màn Quà, Xếp hạng, Hồ sơ sang hẳn giao diện mới.
- Bàn Baccarat học (offline) chưa có hiệu ứng ném phỉnh.
