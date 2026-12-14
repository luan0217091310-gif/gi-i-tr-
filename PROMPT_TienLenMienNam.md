# PROMPT — Web game Tiến Lên Miền Nam: máy đánh có tư duy + Huấn luyện viên xử lý thế bài

## 0. Vai trò và mục tiêu

Bạn là **senior game developer (React/TypeScript)**, đồng thời là **cao thủ Tiến Lên Miền Nam** và **kỹ sư AI cho game bài**.

Hãy xây dựng hoàn chỉnh web app **"Tiến Lên Trainer"** (tên tạm): chơi Tiến Lên Miền Nam **1 người + 1–3 máy**, để **giải trí và luyện kỹ năng**. Ba điểm cốt lõi:

1. **Máy đánh có tư duy**: đánh như người thật theo nhiều cấp độ, và giải thích được *vì sao* đánh nước đó.
2. **Huấn luyện viên (HLV)**: gợi ý nước đi, chấm từng nước của người chơi, chỉ cách xử lý thế bài; có bài học và thế bài (puzzle) để luyện.
3. **Giao diện chuẩn game bài hiện nay**: bàn nỉ, 4 ghế, bài xoè dưới đáy, đồng hồ quanh avatar, nút Đánh / Bỏ lượt / Xếp bài, hiệu ứng chặt heo… chạy mượt trên điện thoại (màn ngang) và máy tính.

**Ràng buộc bắt buộc**

- Chỉ dùng **xu ảo**: không nạp/rút/đổi thưởng, không quảng cáo, không liên kết tới bất kỳ trang cá cược nào. Hiển thị dòng: *"Trò chơi giải trí – xu ảo không có giá trị quy đổi."*
- Toàn bộ đồ hoạ, âm thanh, tên gọi là **nguyên bản** (vẽ bằng SVG/CSS; âm thanh tự tạo bằng Web Audio hoặc nguồn miễn phí bản quyền). Không dùng logo hay asset của game khác.
- Toàn bộ giao diện bằng **tiếng Việt**.
- Bot và HLV **không bao giờ được đọc bài ẩn** của người khác (xem mục 5.1).

---

## 1. Cách làm việc

1. Đọc hết tài liệu này. **Trước khi code**, trả lời ngắn: kế hoạch, cây thư mục, danh sách giả định. Chỗ nào mơ hồ thì làm theo mục 3 và ghi rõ giả định — **không tự thêm luật**.
2. Làm **tuần tự theo các giai đoạn ở mục 10**. Hết mỗi giai đoạn: chạy test + build, báo cáo ngắn (đã xong gì, còn gì), rồi mới sang giai đoạn sau.
3. **Luật là nguồn sự thật**: engine viết bằng TypeScript thuần (không phụ thuộc React), có unit test cho mọi luật *trước khi* làm giao diện.
4. TypeScript strict, không dùng `any`; tách bạch engine / AI / HLV / UI.
5. Nếu môi trường của bạn không chạy được dự án nhiều file, hãy nói rõ ngay và làm bản rút gọn trước: engine + bàn chơi + bot Trung bình + nút Gợi ý trong một file.

---

## 2. Công nghệ

- Vite + React 18 + TypeScript + Tailwind CSS
- Framer Motion cho animation (dùng DOM/CSS, không cần Phaser/Pixi)
- Zustand cho state giao diện; engine là reducer thuần `(state, move) => newState`
- Web Worker (+ Comlink) chạy AI để giao diện không bị giật
- Howler.js (âm thanh), Vitest (test)
- localStorage: cài đặt, xu, thống kê, ván đang chơi dở, 20 ván gần nhất để xem lại
- RNG có seed (vd. mulberry32): chơi lại đúng ván, tạo thế bài, test tái lập được
- Không cần backend. Thêm PWA (cài lên màn hình chính) ở giai đoạn cuối.

---

## 3. Luật Tiến Lên Miền Nam (engine phải đúng 100%)

### 3.0 Thuật ngữ

**về** = đánh hết bài · **báo** = còn 1 lá · **dẫn vòng** = được đánh tự do đầu vòng · **đè** = đánh bộ lớn hơn cùng loại · **hàng** = tứ quý / đôi thông, dùng để chặt · **chặt** = dùng hàng đè lên heo hoặc hàng · **quân cái** = lá/bộ mà không ai còn đè được · **rác** = lá lẻ yếu cần xả.

### 3.1 Bộ bài và thứ tự

- 52 lá, không Joker; 2–4 người (mặc định 4); mỗi người 13 lá. Chơi 2–3 người thì phần bài thừa để úp, không ai thấy.
- Thứ tự số (thấp → cao): `3 4 5 6 7 8 9 10 J Q K A 2`. Lá 2 gọi là **heo**.
- Thứ tự chất (thấp → cao): **♠ Bích < ♣ Chuồn (Tép) < ♦ Rô < ♥ Cơ**.
- So 2 lá: so số trước, bằng số mới so chất → **3♠ nhỏ nhất, 2♥ lớn nhất**. Heo đen: 2♠, 2♣; heo đỏ: 2♦, 2♥.
- Gợi ý mã hoá: `id = rankIndex * 4 + suitIndex` (0 = 3♠ … 51 = 2♥), so id là so độ lớn. Ký hiệu trong dữ liệu: `"3S" "10H" "QD" "2C"` (S = ♠, C = ♣, D = ♦, H = ♥).

### 3.2 Các bộ hợp lệ

| Bộ | Định nghĩa | Ghi chú |
|---|---|---|
| Rác (lẻ) | 1 lá | |
| Đôi | 2 lá cùng số | |
| Sám cô (bộ ba) | 3 lá cùng số | |
| Tứ quý | 4 lá cùng số | là **hàng** |
| Sảnh (dây) | ≥ 3 lá liên tiếp về số, không cần cùng chất | **Không chứa heo**; không vòng (K-A-2, A-2-3 sai); dài nhất 3→A (12 lá) |
| Đôi thông | ≥ 3 đôi liên tiếp về số | **Không chứa heo**; 3 đôi thông và 4 đôi thông là **hàng** |

### 3.3 Đè bài và chặt

- **Đè thường**: cùng loại, cùng số lá, **lá cao nhất lớn hơn** (so số rồi so chất).
  Ví dụ: đôi 7♥7♠ đè được đôi 7♦7♣ (vì 7♥ > 7♦); sảnh 5-6-7♥ đè được 5-6-7♦; sảnh 6-7-8♠ đè được 5-6-7♥; sảnh 3 lá không đè được sảnh 4 lá. Heo đè heo (vd. 2♥ đè 2♠) là đè thường.
- **Chặt** (hàng đè khác loại):
  - **3 đôi thông**: chặt được 1 heo lẻ và 3 đôi thông nhỏ hơn. *Không* chặt được đôi heo.
  - **Tứ quý**: chặt được 1 heo, đôi heo, 3 đôi thông, tứ quý nhỏ hơn.
  - **4 đôi thông**: chặt được 1 heo, đôi heo, 3 đôi thông, tứ quý, 4 đôi thông nhỏ hơn.
  - Sám cô heo (ba lá 2) không có gì chặt được.
  - **Chặt chồng**: hàng vừa chặt có thể bị chặt tiếp bằng hàng lớn hơn; tiền phạt cộng dồn, người bị chặt sau cùng chịu toàn bộ.
  - Đôi thông ≥ 5 đôi (chỉ xuất hiện khi không tính là tới trắng): chỉ bị đè bởi đôi thông cùng độ dài lớn hơn; quyền chặt như 4 đôi thông.
- Chỉ được đè/chặt khi **đến lượt** và **chưa bỏ lượt** trong vòng đó (trừ tuỳ chọn ở 3.4).

### 3.4 Diễn biến ván

1. Xào, chia mỗi người 13 lá (có animation). Kiểm tra **tới trắng** (3.5).
2. **Người đi đầu**
   - Ván đầu của bàn: người có **3♠** đi trước. Luật "Bắt buộc đánh 3♠" (mặc định BẬT): nước đầu phải chứa 3♠, được đánh kèm bộ (đôi 3, sảnh 3-4-5…). Chơi 2–3 người mà 3♠ nằm trong phần bài thừa → người có lá nhỏ nhất đi trước, nước đầu phải chứa lá đó.
   - Các ván sau: người **về Nhất ván trước** đi trước, đánh tự do.
3. **Chiều đánh**: mặc định theo chiều kim đồng hồ, trên màn hình là **Bạn (dưới) → Trái → Trên → Phải**; có tuỳ chọn đổi sang ngược chiều.
4. **Vòng đánh**: người dẫn vòng đánh bộ bất kỳ. Lần lượt từng người **đè/chặt** hoặc **Bỏ lượt**. **Đã bỏ lượt thì không được đánh lại trong vòng đó.** Khi tất cả người còn lại đều bỏ lượt, người đánh sau cùng thắng vòng, bàn được dọn, người đó dẫn vòng mới.
   - Người thắng vòng đã hết bài → quyền dẫn vòng chuyển cho người **kế tiếp còn bài** theo chiều đánh.
   - Tuỳ chọn (mặc định TẮT): "4 đôi thông được chặt cả khi đã bỏ lượt" — khi bật, mỗi lần có heo/hàng được đánh, mở cửa sổ 3 giây cho phép chen ngang.
5. **Kết thúc ván** (chọn ở sảnh):
   - **Xếp hạng (Nhất – Nhì – Ba – Bét)**: ai hết bài trước là Nhất; chơi tiếp đến khi chỉ còn 1 người cầm bài (Bét).
   - **Đếm lá (Nhất ăn tất)**: kết thúc ngay khi có người hết bài; người còn lại bị trừ theo số lá còn trên tay.
6. **Cóng**: khi có người về Nhất mà ai đó **chưa đánh được lá nào** → người đó bị Cóng: phạt nặng, xếp hạng chót, dừng chơi ván đó.
7. **Thối heo / thối hàng**: lúc kết ván, người thua (Bét; hoặc mọi người còn bài ở chế độ Đếm lá) mà trên tay còn heo hoặc hàng → bị phạt thêm.
8. **Hết giờ lượt**: đang đè → tự Bỏ lượt; đang dẫn vòng → tự đánh lá nhỏ nhất (vẫn tuân theo luật 3♠).

### 3.5 Tới trắng (thắng ngay sau khi chia; bật/tắt trong Cài đặt)

- Mặc định BẬT: **Sảnh rồng** (12 lá 3→A), **Tứ quý heo**, **5 đôi thông**, **6 đôi** (12 lá chia được thành 6 đôi; tứ quý tính là 2 đôi).
- Tuỳ chọn (mặc định TẮT): 4 sám cô; 12 lá đồng màu (cùng đỏ hoặc cùng đen); tứ quý 3 ở ván đầu.
- Nhiều người cùng tới trắng: so theo thứ tự ưu tiên cấu hình được (mặc định: Sảnh rồng > 4 sám cô > 12 lá đồng màu > 5 đôi thông > Tứ quý heo > 6 đôi > Tứ quý 3); cùng loại thì so lá cao nhất.

### 3.6 Tính xu ảo (giá trị mặc định — đặt hết trong `rules.config.ts` để dễ chỉnh)

- Người mới có 10.000 xu; hết xu được tặng lại (không có mua bán). Mức cược ảo **B** chọn ở sảnh: 100 / 500 / 1.000.
- Xếp hạng: 4 người **+2B / +1B / −1B / −2B**; 3 người +1B / 0 / −1B; 2 người +1B / −1B.
- Đếm lá: mỗi lá còn lại trả người Nhất **0,1B**; bị Cóng tính gấp đôi (13 lá × 0,2B).
- Chặt (mỗi lần hàng đè lên heo hoặc hàng; trả **ngay**, hiện xu bay giữa 2 avatar): heo đen 0,5B · heo đỏ 1B · đôi heo = tổng 2 lá · 3 đôi thông 1,5B · tứ quý 2B · 4 đôi thông 3B.
- Thối: cùng bảng giá với chặt, trả cho người Nhất. Cóng (chế độ Xếp hạng): trả thêm 2B cho người Nhất. Tới trắng: mỗi người còn lại trả 2B.

---

## 4. Chế độ chơi

1. **Chơi nhanh** — đủ luật, đồng hồ lượt (mặc định 20 giây), HLV tắt; xem phân tích sau ván.
2. **Luyện tập cùng HLV** — đồng hồ tuỳ chọn (có "không giới hạn"), bật gợi ý, chấm nước đi, xem tư duy máy, **Đi lại** (undo), **Mở bài máy** (tuỳ chọn), **Chơi lại ván này** (cùng seed) để thử cách đánh khác.
3. **Bài học** (mục 7.4)
4. **Thế bài** (mục 7.5)
5. **Thống kê**
6. **Cài đặt**

---

## 5. Bot AI — "máy đánh có tư duy"

### 5.1 Nguyên tắc

- Bot và HLV chỉ nhận đối tượng **`PlayerView`**: bài của mình, các lá đã ra, số lá từng người, ai đã bỏ lượt, lịch sử ván. **Không bao giờ** nhận `GameState` đầy đủ.
- Mỗi quyết định trả về:

```ts
interface BotDecision {
  move: Move;                 // bộ bài hoặc bỏ lượt
  reasons: string[];          // 1–3 câu tiếng Việt: vì sao đánh nước này
  plan: string;               // cách xếp bài hiện tại, vd "Sảnh 6-7-8 | Đôi 5 | Đôi Q | 2♥ | Tứ quý 9 (5 bộ)"
  winRate?: number;           // tỉ lệ thắng ước tính 0..1 (cấp Khó trở lên)
  alternatives?: { move: Move; winRate: number }[];
}
```

- Bot "suy nghĩ" 0,6–1,5 giây tuỳ tốc độ cài đặt; avatar hiện "đang nghĩ…".

### 5.2 Phân tích tay bài (`handAnalyzer`) — dùng chung cho bot, HLV, bài học

- Liệt kê mọi bộ có thể tạo từ bài trên tay.
- Tìm **cách xếp tối ưu**: chia toàn bộ bài thành các bộ sao cho ít bộ nhất, ít rác nhỏ nhất, giữ được nhiều **quân kiểm soát** (heo, A, đôi lớn, hàng). Vì tay ≤ 13 lá, duyệt đầy đủ bằng **quy hoạch động trên bitmask 13 bit** (≤ 8.192 trạng thái; mỗi bước chỉ xét các bộ chứa lá nhỏ nhất còn lại) → chính xác và nhanh.
- Xuất chỉ số: số bộ, số bộ yếu, số quân kiểm soát, danh sách rác cần xả, ước lượng số lượt để về.

### 5.3 Cấp độ

| Cấp | Cách đánh |
|---|---|
| Tập sự | Chọn nước hợp lệ ngẫu nhiên, thiên về bài nhỏ; đôi khi quên chặt; không đếm bài |
| Trung bình | Theo cách xếp tối ưu: dẫn vòng thì xả bộ yếu nhất; đè bằng bộ nhỏ nhất đủ đè mà ít phá cách xếp; giữ heo và hàng |
| Khó | Thêm: đếm bài, nhận biết **quân cái**, chặn người báo, **tính đường về** |
| Cao thủ | Thêm: **Monte Carlo trên các cách chia giả định** (PIMC/determinization): lấy mẫu bài ẩn khớp thông tin đã biết (có suy luận mềm từ việc bỏ lượt; khi chơi < 4 người, phần bài thừa cũng là lá chưa thấy), mô phỏng tiếp bằng chính sách nhanh (Trung bình/Khó, cache kết quả phân tích theo bitmask), chọn nước có kỳ vọng cao nhất. Ngân sách 400–800 ms trong Web Worker |

- Mỗi bot có **tính cách** (Thận trọng / Cân bằng / Máu lửa) ảnh hưởng ngưỡng chặt và cách giữ heo; tên và avatar riêng (vd. Anh Ba, Cô Tư, Chú Sáu); thỉnh thoảng nói câu ngắn vui ("Chặt nè!", "Qua!").

### 5.4 Kiến thức chiến thuật cần mã hoá

(bot dùng để quyết định, HLV dùng để giải thích, Bài học dùng để dạy)

1. **Xếp bài**: ít bộ nhất; sảnh dài xả được nhiều lá; không xé đôi/sám nếu làm tăng số lượt.
2. **Dẫn vòng**: xả bộ yếu trước (rác nhỏ, đôi nhỏ, sảnh thấp), giữ bộ mạnh để giành lại quyền.
3. **Quân kiểm soát** (heo, A, đôi lớn, hàng): dùng để giành vòng rồi xả bộ yếu.
4. **Tính đường về**: so số lần chắc chắn giành được vòng với số bộ yếu; khi đủ thì đi một mạch, đúng thứ tự.
5. **Chặn người báo**: đối thủ còn 1 lá → không đánh rác nhỏ (trừ quân cái), ưu tiên đôi/sảnh; buộc phải đánh rác thì đánh lá lớn nhất. Đối thủ còn 2 lá → cẩn thận khi đánh đôi.
6. **Đếm bài**: theo dõi heo, A, hàng còn ngoài; xác định quân cái.
7. **Không phí heo sớm**: chỉ dùng heo khi giành vòng có lợi hoặc để chặn người sắp về.
8. **Chặt đúng lúc**: giữ hàng để chặt heo hoặc giành quyền cuối ván; tránh bị thối hàng.
9. **Bỏ lượt có chủ đích**: nhường vòng khi đè sẽ phá bài; tận dụng quyền dẫn vòng khi người vừa thắng vòng đã về.
10. **Suy luận**: ai bỏ lượt trước một đôi nhỏ thì có thể không còn đôi lớn hơn (suy luận mềm, không chắc chắn).
11. **Nước đầu có 3♠**: ưu tiên đánh 3♠ kèm bộ (sảnh/đôi) để xả nhiều lá.

---

## 6. Hiển thị "tư duy" của máy

- **Nhật ký ván** (panel bên): mỗi lượt ghi *ai – đánh gì – vì sao*.
- Chế độ Luyện tập: hiện lý do ngay sau mỗi nước của bot (bật/tắt). Chế độ Chơi nhanh: chỉ hiện khi xem lại sau ván (để không lộ thông tin).
- Lời giải thích sinh từ **mẫu câu theo đặc trưng nước đi** (xả rác, giữ heo, chặn báo, giành quyền, tránh phá sảnh, đánh quân cái, đi đường về…), tiếng Việt tự nhiên, chạy offline.
- Ví dụ: *"Cô Tư đánh đôi 5 — đang dẫn vòng nên xả đôi yếu nhất; giữ 2♥ và tứ quý 9 để giành quyền cuối ván."*

---

## 7. Huấn luyện viên (HLV) — trọng tâm của app

HLV dùng engine mạnh nhất **từ góc nhìn của người chơi** (chỉ `PlayerView`).

### 7.1 Gợi ý

- Nút **Gợi ý**: nâng sẵn các lá đề xuất trên tay, giải thích 1–2 câu, kèm **Top 3 phương án** và tỉ lệ thắng ước tính.
- Ví dụ: *"Nên đánh sảnh 3-4-5-6: xả 4 lá yếu cùng lúc, vẫn giữ đôi K để đè đôi. Phương án 2: 3♠ lẻ (thấp hơn khoảng 6%)."*

### 7.2 Chấm nước đi (bật/tắt)

Sau mỗi nước của người chơi, so với nước tốt nhất theo độ chênh tỉ lệ thắng (ngưỡng đặt trong config):
≤ 2%: **Tốt nhất / Tốt** · 2–5%: **Tạm được** · 5–12%: **Thiếu chính xác** · > 12%: **Sai lầm** — kèm giải thích và "lẽ ra nên đánh gì".

### 7.3 Cảnh báo, theo dõi bài, phân tích tay

- Cảnh báo tình huống: *"Người bên phải báo 1 lá — đừng đánh rác nhỏ!"*, *"2♥ của bạn đang là quân cái"*, *"Còn 2 heo đỏ chưa ra"*.
- **Bảng theo dõi bài** (bật/tắt): lưới 13 số × 4 chất; lá đã ra mờ đi, lá trên tay mình viền sáng.
- **Phân tích tay bài**: hiện cách xếp tối ưu (tô màu theo bộ), số bộ, rác cần xả, đánh giá mạnh/yếu.

### 7.4 Bài học

10 bài; mỗi bài gồm giải thích ngắn + minh hoạ động + 2–3 bài tập chấm ngay:

1. Lá bài và thứ tự
2. Các bộ bài
3. Đè bài, bỏ lượt, vòng chơi
4. Hàng, chặt heo, chặt chồng
5. Tới trắng, cóng, thối
6. Xếp bài tối ưu
7. Dẫn vòng: đánh gì trước
8. Quân kiểm soát và tính đường về
9. Chặn người báo
10. Đếm bài và suy luận

### 7.5 Thế bài (puzzle tàn cuộc)

- Tình huống **ngửa toàn bộ bài**; người chơi phải tìm đường về Nhất dù đối thủ đánh thế nào. Mỗi tay ≤ 6 lá để giải nhanh.
- Định dạng:

```json
{
  "id": "P01",
  "title": "Giành quyền bằng heo rồi xả",
  "theme": "tinh-duong-ve",
  "difficulty": 2,
  "hands": { "me": ["4S", "4C", "9D", "2H"], "right": ["..."], "top": ["..."], "left": ["..."] },
  "turn": "me",
  "currentTrick": { "by": "right", "cards": ["KS"] },
  "passed": ["top"],
  "goal": "Về Nhất",
  "explanation": "..."
}
```

- Viết **solver** (tìm kiếm minimax, giả định mọi đối thủ hợp sức chặn bạn) để: xác nhận thế bài có lời giải, chấm từng nước của người chơi, và hiện đáp án khi bấm "Xem đáp án".
- Tạo sẵn **≥ 15 thế bài** theo chủ đề (tính đường về, giữ heo chặn báo, chặt đúng lúc, phá sảnh hay giữ, nhường vòng…) với độ khó tăng dần; có **test tự động** xác nhận mọi thế bài đều có lời giải.

### 7.6 Xem lại ván

Sau ván: dòng thời gian từng nước, bài của mọi người (lúc này mới ngửa), đánh giá từng nước của bạn, 3 khoảnh khắc quyết định, **độ chính xác (%)**, lời khuyên tổng kết.

---

## 8. Giao diện (chuẩn game bài hiện nay, đồ hoạ nguyên bản)

### 8.1 Các màn hình

1. **Sảnh**: logo, số xu, các nút lớn: Chơi nhanh · Luyện tập cùng HLV · Bài học · Thế bài · Thống kê · Cài đặt. Chọn số người (2–4), cấp máy, chế độ Xếp hạng / Đếm lá, mức cược ảo.
2. **Bàn chơi** (ưu tiên màn ngang):
   - Bàn nỉ xanh gradient, viền gỗ ánh vàng; giữa bàn hiện bộ vừa đánh + tên người đánh, các bộ trước mờ dần bên dưới.
   - 4 ghế: Bạn (dưới), Trái, Trên, Phải. Mỗi ghế: avatar tròn, tên, xu, chồng lưng bài + **số lá**, **vòng đếm giờ quanh avatar** (xanh → vàng → đỏ), bong bóng "Bỏ lượt", huy hiệu **BÁO** nhấp nháy khi còn 1 lá.
   - Bài của bạn xoè chồng dưới đáy, số và chất to dễ đọc: **chạm** để chọn (lá nhô lên), **vuốt ngang** để chọn nhiều lá, **chạm đúp** một lá → tự chọn bộ hợp lý chứa lá đó (khi đang đè: bộ nhỏ nhất đè được).
   - Nút: **Đánh** (nổi bật; mờ khi bộ đang chọn không hợp lệ hoặc không đè được) · **Bỏ lượt** · **Xếp bài** (theo số / theo bộ) · **Gợi ý** · **Chọn lại**. Không có bài đè → làm nổi nút Bỏ lượt; tuỳ chọn "Tự bỏ lượt khi không có bài đè".
   - Thanh trên: menu, luật nhanh (?), âm thanh, mở bảng HLV.
   - **Bảng HLV**: ngăn kéo bên phải (desktop) / bottom sheet (mobile), các tab: Gợi ý · Phân tích · Theo dõi bài · Nhật ký.
   - Bấm avatar máy để **ném biểu cảm** (hoa, tim, cà chua…); máy có thể đáp lại.
3. **Kết quả ván**: bảng Nhất / Nhì / Ba / Bét, xu +/− chạy số, các sự kiện chặt / thối / cóng; nút Ván mới · Xem lại · Chơi lại ván này.
4. **Bài học**, **Thế bài**, **Thống kê** (số ván, tỉ lệ về Nhất, chuỗi thắng, độ chính xác trung bình, lỗi hay gặp), **Cài đặt** (mọi tuỳ chọn luật ở mục 3, tốc độ máy, thời gian lượt 10/15/20/30 giây hoặc không giới hạn, âm thanh, rung, bộ bài 4 màu, giảm hiệu ứng, hiện tư duy máy, chấm nước đi).

### 8.2 Hiệu ứng và âm thanh

- Chia bài bay từ giữa bàn; bài bay từ tay ra giữa bàn (layout animation); **CHẶT!** chữ lớn + rung màn hình nhẹ + tia sáng; banner **TỚI TRẮNG**; pháo giấy khi về Nhất; xu chạy số.
- Âm thanh: chia bài, đánh bài, bỏ lượt, chặt, thắng/thua, sắp hết giờ; nút tắt riêng nhạc nền và hiệu ứng.
- Tôn trọng `prefers-reduced-motion`.

### 8.3 Phong cách

- Màu: nỉ xanh `#0E5A3A → #137A4F`, viền gỗ `#5B3416`, điểm nhấn vàng `#F5C542`; nút chính gradient cam-vàng bóng; chữ trắng đổ bóng nhẹ.
- Lá bài vẽ bằng SVG: nền trắng, bo góc, đổ bóng; ♥♦ đỏ, ♠♣ đen; tuỳ chọn **bộ bài 4 màu** (♠ đen, ♣ xanh lá, ♦ xanh dương, ♥ đỏ).
- Font hỗ trợ tiếng Việt tốt: Be Vietnam Pro hoặc Nunito.
- Responsive: điện thoại ngang (từ 640×360) là ưu tiên; màn dọc hiện nhắc "Xoay ngang để chơi tốt hơn" nhưng vẫn chơi được; desktop căn giữa khung 16:9. Vùng chạm ≥ 44 px; 60 fps.

---

## 9. Cấu trúc thư mục đề xuất

```
src/
  engine/   cards.ts  combos.ts  compare.ts  rules.config.ts  game.ts  instantWin.ts  scoring.ts  rng.ts
  ai/       handAnalyzer.ts  heuristics.ts  bots/{novice,medium,hard,expert}.ts  montecarlo.ts  explain.ts  ai.worker.ts
  coach/    hint.ts  moveRating.ts  alerts.ts  review.ts  lessons/  puzzles/{puzzles.json,solver.ts}
  ui/       screens/  components/{Table,Seat,Hand,Card,PlayArea,ActionBar,CoachPanel,ResultModal,...}
  store/    gameStore.ts  settingsStore.ts  statsStore.ts
tests/
```

API engine gợi ý: `parseCombo(cards)`, `beats(a, b)` (gồm chặt), `legalMoves(view)`, `applyMove(state, move)` (thuần, trả state mới), `detectInstantWin(hand, ctx)`, `scoreGame(state)`, `toPlayerView(state, playerId)`.

---

## 10. Lộ trình triển khai

1. **Engine + test** (chưa có UI): toàn bộ mục 3 và các test ở mục 11.
2. **Bàn chơi cơ bản**: chơi trọn ván với bot Tập sự / Trung bình.
3. **Giao diện hoàn chỉnh**: animation, âm thanh, responsive, Sảnh, Kết quả, Cài đặt, lưu xu / thống kê / ván dở.
4. **AI nâng cao**: handAnalyzer tối ưu, bot Khó + Cao thủ trong Web Worker, nhật ký tư duy.
5. **HLV**: gợi ý, chấm nước, cảnh báo, theo dõi bài, phân tích tay, đi lại, chơi lại ván.
6. **Bài học + Thế bài + Xem lại ván + Thống kê**.
7. **Hoàn thiện**: hiệu năng, kiểm thử trên điện thoại, PWA, README.

---

## 11. Test bắt buộc (tối thiểu)

- Sảnh Q-K-A hợp lệ; K-A-2, A-2-3, 2-3-4 không hợp lệ; sảnh 3 lá không đè được sảnh 4 lá.
- Đôi 7♥7♠ đè được đôi 7♦7♣; ngược lại thì không.
- Sảnh 5-6-7♥ đè được 5-6-7♦; sảnh 6-7-8♠ đè được 5-6-7♥.
- 3 đôi thông 4-4-5-5-6-6 chặt được 2♥ lẻ; **không** chặt được đôi heo, không chặt được tứ quý.
- Tứ quý 5 chặt được đôi heo và 3 đôi thông Q-Q-K-K-A-A; tứ quý không chặt được 4 đôi thông; 4 đôi thông chặt được tứ quý A.
- Không có hàng nào chặt được sám cô heo.
- Đã bỏ lượt thì không được đánh lại trong vòng; tất cả bỏ lượt → người đánh cuối dẫn vòng mới; người đó đã hết bài → người kế tiếp còn bài dẫn vòng.
- Ván đầu: người có 3♠ đi trước; nước đầu không chứa 3♠ bị từ chối (khi bật luật).
- Nhận đúng tới trắng: sảnh rồng, tứ quý heo, 5 đôi thông, 6 đôi; sảnh 11 lá không bị nhận nhầm.
- Tính xu đúng cho: chặt, chặt chồng, thối heo, cóng, cả 2 chế độ kết thúc.
- 10.000 ván bot tự đấu (seed ngẫu nhiên): không có nước sai luật, không treo, không lỗi.
- 1.000 ván tự đấu: tỉ lệ về Nhất Cao thủ > Khó > Trung bình > Tập sự (báo cáo số liệu thực tế).
- Mọi thế bài đều có lời giải (chạy solver).
- Bot và HLV chỉ nhận `PlayerView` (kiểm tra bằng kiểu dữ liệu và test).

---

## 12. Tiêu chí hoàn thành

- `npm install && npm run dev` chạy được; `npm test` xanh; `npm run build` không lỗi TypeScript.
- Chơi trọn ván trên điện thoại màn ngang không vỡ giao diện; bot phản hồi dưới 1,5 giây; animation mượt.
- Gợi ý, chấm nước, bài học, thế bài, xem lại ván đều hoạt động.
- README tiếng Việt: cách chạy, cấu trúc, cách chỉnh luật trong `rules.config.ts`, cách thêm thế bài.

**Bắt đầu**: gửi kế hoạch + cây thư mục + danh sách giả định, sau đó triển khai Giai đoạn 1.
