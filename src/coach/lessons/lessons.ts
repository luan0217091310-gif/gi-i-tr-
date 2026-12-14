export interface DemoStep {
  label: string;
  cards: string[];
  highlight?: string;
}

export type Exercise =
  | {
      kind: 'choice';
      prompt: string;
      cards?: string[];
      options: string[];
      correctIndex: number;
      explanation: string;
    }
  | {
      kind: 'pick';
      prompt: string;
      hand: string[];
      /** Tập lá đúng (theo mã bài, bất kể thứ tự). */
      correctCards: string[];
      explanation: string;
    };

export interface Lesson {
  id: number;
  title: string;
  summary: string;
  points: string[];
  demoSteps: DemoStep[];
  exercises: Exercise[];
}

export const LESSONS: Lesson[] = [
  {
    id: 1,
    title: 'Lá bài và thứ tự',
    summary: 'Nhận biết độ lớn theo số (3 nhỏ nhất, 2 lớn nhất) và theo chất (♠ < ♣ < ♦ < ♥).',
    points: [
      'Thứ tự số tăng dần: 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2 (gọi là heo).',
      'Thứ tự chất tăng dần: ♠ Bích < ♣ Chuồn < ♦ Rô < ♥ Cơ.',
      'So sánh 2 lá: so số trước, bằng số mới so chất → 3♠ nhỏ nhất, 2♥ lớn nhất.',
      'Heo đen (2♠, 2♣) bị phạt 0,5B; heo đỏ (2♦, 2♥) bị phạt 1B khi bị chặt hoặc thối.',
    ],
    demoSteps: [
      { label: 'Lá nhỏ nhất bàn: 3♠', cards: ['3S'], highlight: 'Số 3, chất Bích' },
      { label: 'So chất khi cùng số: 7♠ < 7♣ < 7♦ < 7♥', cards: ['7S', '7C', '7D', '7H'], highlight: 'Chất ♥ luôn cao nhất' },
      { label: 'Heo đen và Heo đỏ: 2♥ lớn nhất bộ bài', cards: ['2S', '2C', '2D', '2H'], highlight: '2♦, 2♥ là heo đỏ' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Trong các lá sau, lá nào LỚN NHẤT?',
        cards: ['AS', 'AH', '2S', '2D'],
        options: ['A♥', '2♠', '2♦', 'A♠'],
        correctIndex: 2,
        explanation: 'So số trước rồi mới so chất: 2 lớn hơn A, và chất ♦ lớn hơn ♠ nên 2♦ lớn nhất.',
      },
      {
        kind: 'choice',
        prompt: 'Lá nào là nhỏ nhất trong bộ bài 52 lá Tiến Lên Miền Nam?',
        options: ['3♥', '3♠', 'A♠', '4♠'],
        correctIndex: 1,
        explanation: 'Số 3 nhỏ nhất và chất ♠ nhỏ nhất → 3♠ là lá nhỏ nhất.',
      },
    ],
  },
  {
    id: 2,
    title: 'Các bộ bài hợp lệ',
    summary: 'Phân biệt rác, đôi, sám cô, tứ quý, sảnh và đôi thông.',
    points: [
      'Rác (1 lá), Đôi (2 lá cùng số), Sám cô (3 lá cùng số), Tứ quý (4 lá cùng số).',
      'Sảnh: từ 3 lá liên tiếp trở lên, không cần cùng chất, KHÔNG được chứa lá 2 (tối đa 3→A dài 12 lá).',
      'Đôi thông: từ 3 đôi liên tiếp trở lên, KHÔNG được chứa lá 2.',
      'K-A-2 hay A-2-3 đều KHÔNG phải sảnh hợp lệ trong Tiến Lên Miền Nam.',
    ],
    demoSteps: [
      { label: 'Đôi & Sám cô', cards: ['8S', '8H', 'QD', 'QC', 'QS'], highlight: 'Cùng số' },
      { label: 'Sảnh hợp lệ: 9-10-J-Q-K-A', cards: ['9S', '10D', 'JC', 'QH', 'KS', 'AD'], highlight: 'Không chứa 2' },
      { label: '3 đôi thông: 5-5-6-6-7-7', cards: ['5S', '5C', '6D', '6H', '7S', '7D'], highlight: 'Gọi là “hàng”' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Bộ bài nào sau đây KHÔNG HỢP LỆ trong Tiến Lên Miền Nam?',
        options: ['Q♠ - K♦ - A♣', 'J♣ - Q♥ - K♠ - A♦', 'A♠ - 2♥ - 3♣', '4♠ - 4♣ - 5♦ - 5♥ - 6♠ - 6♣'],
        correctIndex: 2,
        explanation: 'Sảnh không bao giờ được chứa lá 2 hoặc đi vòng qua A-2-3.',
      },
      {
        kind: 'pick',
        prompt: 'Chọn một SẢNH 4 LÁ hợp lệ từ tay bài dưới đây:',
        hand: ['6S', '7D', '8C', '9H', '2S', 'KD'],
        correctCards: ['6S', '7D', '8C', '9H'],
        explanation: '6-7-8-9 là sảnh 4 lá liên tiếp hợp lệ (không cần cùng chất).',
      },
    ],
  },
  {
    id: 3,
    title: 'Đè bài, bỏ lượt, vòng chơi',
    summary: 'Nguyên tắc đè cùng loại, cùng số lá và quy tắc bỏ lượt trong một vòng.',
    points: [
      'Đè thường: phải cùng loại bộ, cùng số lá và lá cao nhất lớn hơn (so số trước, chất sau).',
      'Ví dụ: đôi 7♥7♠ đè được đôi 7♦7♣ (vì 7♥ > 7♦); sảnh 3 lá không đè được sảnh 4 lá.',
      'Đã Bỏ lượt thì KHÔNG được đánh lại trong vòng đó (trừ luật tuỳ chọn 4 đôi thông chen ngang).',
      'Khi mọi người khác bỏ lượt, người đánh cuối thắng vòng và dẫn vòng mới (nếu họ đã hết bài, người kế tiếp còn bài dẫn vòng).',
    ],
    demoSteps: [
      { label: 'Đôi 7♥7♠ đè đôi 7♦7♣', cards: ['7D', '7C', '7H', '7S'], highlight: 'Lá cao nhất: 7♥ > 7♦' },
      { label: 'Sảnh 6-7-8♠ đè sảnh 5-6-7♥', cards: ['5D', '6D', '7H', '6S', '7C', '8S'], highlight: 'Cùng 3 lá, 8♠ > 7♥' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Trên bàn đang là sảnh 5♦-6♦-7♥. Bộ nào sau đây đè được?',
        options: ['4♠-5♣-6♥-7♠ (4 lá)', '5♠-6♣-7♦', '6♠-7♣-8♠', '4♠-5♣-6♠'],
        correctIndex: 2,
        explanation: 'Phải cùng 3 lá và lá cao nhất lớn hơn 7♥ → 6♠-7♣-8♠ (lá cao nhất 8♠ > 7♥) đè được.',
      },
      {
        kind: 'choice',
        prompt: 'Nếu bạn đã bấm “Bỏ lượt” trong vòng hiện tại, khi nào bạn được đánh tiếp?',
        options: ['Ngay lượt sau nếu đổi ý', 'Chỉ khi vòng mới bắt đầu (có người thắng vòng và dọn bàn)', 'Khi nào có lá 2', 'Sau 2 lượt chờ'],
        correctIndex: 1,
        explanation: 'Theo luật chuẩn, đã bỏ lượt thì đứng ngoài cho đến khi vòng chơi đó kết thúc.',
      },
    ],
  },
  {
    id: 4,
    title: 'Hàng, chặt heo và chặt chồng',
    summary: 'Nắm vững thứ bậc chặt của 3 đôi thông, tứ quý và 4 đôi thông.',
    points: [
      '3 đôi thông: chặt được 1 heo lẻ và 3 đôi thông nhỏ hơn. KHÔNG chặt được đôi heo.',
      'Tứ quý: chặt được 1 heo, đôi heo, 3 đôi thông, và tứ quý nhỏ hơn.',
      '4 đôi thông: chặt được 1 heo, đôi heo, 3 đôi thông, tứ quý, và 4 đôi thông nhỏ hơn.',
      'Sám cô heo (ba lá 2) KHÔNG có hàng nào chặt được. Chặt chồng cộng dồn tiền phạt cho người bị chặt sau cùng.',
    ],
    demoSteps: [
      { label: '3 đôi thông 4-5-6 chặt 2♥ lẻ', cards: ['2H', '4S', '4C', '5D', '5H', '6S', '6C'], highlight: 'Phạt 1B (heo đỏ)' },
      { label: 'Tứ quý 5 chặt đôi heo 2♠2♣', cards: ['2S', '2C', '5S', '5C', '5D', '5H'], highlight: 'Phạt 1B' },
      { label: '4 đôi thông chặt tứ quý A', cards: ['AS', 'AC', 'AD', 'AH'], highlight: 'Chặt chồng cộng dồn!' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Đối thủ vừa đánh ĐÔI HEO (2♠ 2♦). Hàng nào chặt được?',
        options: ['3 đôi thông Q-K-A', 'Tứ quý 4', 'Sám cô A', 'Không gì chặt được'],
        correctIndex: 1,
        explanation: '3 đôi thông chỉ chặt được 1 heo lẻ; từ Tứ quý trở lên (và ≥4 đôi thông) mới chặt được đôi heo.',
      },
      {
        kind: 'choice',
        prompt: 'An đánh 2♥, Bình chặt bằng 3 đôi thông, rồi Chi chặt đè bằng Tứ quý 8. Ai phải trả tiền phạt cộng dồn cho Chi?',
        options: ['An trả toàn bộ', 'Bình trả toàn bộ (khoản chặt An được hoàn lại)', 'An và Bình chia đôi', 'Không ai bị phạt'],
        correctIndex: 1,
        explanation: 'Đây là luật chặt chồng: khoản phạt trước được hoàn lại, người bị chặt sau cùng (Bình) chịu toàn bộ tiền cộng dồn cho Chi.',
      },
    ],
  },
  {
    id: 5,
    title: 'Tới trắng, cóng và thối',
    summary: 'Các trường hợp thắng ngay sau khi chia và các khoản phạt nặng cuối ván.',
    points: [
      'Tới trắng mặc định: Sảnh rồng (3→A), Tứ quý heo, 5 đôi thông, 6 đôi (tứ quý tính 2 đôi).',
      'Cóng: khi đã có người về Nhất mà bạn chưa đánh được lá nào → xếp chót và chịu phạt nặng.',
      'Thối: kết thúc ván (ở người thua) mà còn heo hoặc hàng trên tay → bị phạt thêm theo bảng giá chặt.',
      'Vì vậy cuối ván đừng quá tham giữ heo/hàng mà để bị thối!',
    ],
    demoSteps: [
      { label: 'Tứ quý heo → Tới trắng ngay!', cards: ['2S', '2C', '2D', '2H'], highlight: 'Mỗi người trả 2B' },
      { label: '6 đôi (tính cả tứ quý = 2 đôi)', cards: ['3S', '3C', '5D', '5H', '7S', '7C', '9D', '9H', 'JS', 'JC', 'KS', 'KH'], highlight: 'Thắng ngay sau chia' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Tay bài có 3♠-3♣-3♦-3♥ và 4 cặp đôi khác (tổng 12 lá ghép thành 6 đôi) cộng 1 lá lẻ. Có tới trắng không?',
        options: ['Không, vì có tứ quý', 'Có, tới trắng 6 đôi (tứ quý tính là 2 đôi)', 'Chỉ khi là ván đầu', 'Chỉ tính 5 đôi'],
        correctIndex: 1,
        explanation: 'Tứ quý được tính là 2 đôi, nên tổng cộng đủ 6 đôi → tới trắng 6 đôi.',
      },
      {
        kind: 'choice',
        prompt: 'Ở chế độ Xếp hạng 4 người, bạn về Bét và trên tay còn 2♥ cùng Tứ quý 7. Bạn bị phạt thêm bao nhiêu tiền thối?',
        options: ['Không bị phạt', '1B + 2B = 3B', '0,5B + 1,5B = 2B', '2B'],
        correctIndex: 1,
        explanation: 'Thối 2♥ (heo đỏ) = 1B và thối Tứ quý = 2B → tổng cộng phạt thêm 3B.',
      },
    ],
  },
  {
    id: 6,
    title: 'Xếp bài tối ưu',
    summary: 'Cách gom bài thành ít bộ nhất, ưu tiên sảnh dài và tránh xé lẻ bộ mạnh.',
    points: [
      'Mục tiêu hàng đầu: chia 13 lá thành ÍT BỘ NHẤT (ít lượt đi nhất để hết bài).',
      'Sảnh dài giúp xả nhiều lá chỉ trong 1 lượt dẫn vòng.',
      'Tránh tự ý xé đôi hoặc sám cô nếu việc đó làm tăng tổng số lượt về.',
      'Phân biệt 2 nhóm trên tay: bài yếu (xả trước) và quân kiểm soát (giữ lại giành vòng).',
    ],
    demoSteps: [
      { label: 'Xếp đúng: Sảnh 4-5-6-7 + Đôi 7? Không, Sảnh 4-5-6 + Đôi 7! So thử số lượt', cards: ['4S', '5D', '6C', '7H', '7S'], highlight: '2 lượt vs 2 lượt: giữ đôi 7 thường dễ đè hơn' },
      { label: 'Sảnh 6 lá xả cực nhanh', cards: ['3S', '4D', '5C', '6H', '7S', '8D'], highlight: '1 lượt hết 6 lá!' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Bạn cầm 5♠-6♣-7♦-8♥-8♠. Nên xếp thế nào cho ít bộ và linh hoạt hơn?',
        options: ['Đánh cả 5 lá lẻ', 'Sảnh 5-6-7 + Đôi 8 (2 bộ)', 'Sảnh 5-6-7-8 + 8♠ lẻ (2 bộ)', 'Xé thành 2 đôi và 1 rác'],
        correctIndex: 1,
        explanation: 'Sảnh 5-6-7 + Đôi 8 giữ được Đôi 8 để đè đôi trung bình thay vì để dư một lá 8♠ lẻ dễ kẹt.',
      },
      {
        kind: 'choice',
        prompt: 'Khi mới được dẫn vòng đầu ván có 3♠, cầm 3♠-4♦-5♣-9♥-9♠-K♦, nước nào tối ưu?',
        options: ['Đánh 3♠ lẻ', 'Đánh sảnh 3♠-4♦-5♣', 'Đánh đôi 9', 'Đánh K♦'],
        correctIndex: 1,
        explanation: 'Nước đầu bắt buộc có 3♠; ghép thành sảnh 3-4-5 vừa đúng luật vừa xả được 3 lá yếu cùng lúc.',
      },
    ],
  },
  {
    id: 7,
    title: 'Dẫn vòng: đánh gì trước?',
    summary: 'Khi có quyền dẫn vòng, hãy xả bộ yếu trước và giữ quân kiểm soát lại.',
    points: [
      'Nguyên tắc vàng: Dẫn vòng là cơ hội xả rác nhỏ, đôi nhỏ hoặc sảnh thấp nhất.',
      'Đừng vội dẫn heo hoặc đôi A đầu vòng khi chưa cần thiết — đối thủ bỏ lượt, bạn mất oan quân lớn mà vẫn kẹt rác nhỏ.',
      'Nếu bạn nhiều sảnh nhỏ, dẫn sảnh nhỏ để dò hoặc ép đối thủ phá sảnh lớn.',
    ],
    demoSteps: [
      { label: 'Đang dẫn vòng với 4♠, Đôi 6, Đôi K, 2♥', cards: ['4S', '6C', '6D', 'KS', 'KH', '2H'], highlight: 'Xả 4♠ hoặc Đôi 6 trước!' },
    ],
    exercises: [
      {
        kind: 'pick',
        prompt: 'Bạn đang dẫn vòng (không ai báo). Tay còn: 4♠, Q♦, Q♥, 2♣. Chọn lá nên đánh trước để xả rác:',
        hand: ['4S', 'QD', 'QH', '2C'],
        correctCards: ['4S'],
        explanation: 'Xả rác nhỏ 4♠ trước; giữ 2♣ để giành lại vòng rồi về bằng đôi Q (hoặc đánh đôi Q sau).',
      },
      {
        kind: 'choice',
        prompt: 'Vì sao không nên đánh lá 2♥ ngay khi đang tự do dẫn vòng ở đầu ván?',
        options: [
          'Luật cấm dẫn bằng 2',
          'Phí quân kiểm soát mạnh nhất trong khi có thể dùng nó để giành lại vòng khi bị kẹt sau này',
          '2♥ không tính điểm',
          'Để đối thủ được dẫn tiếp',
        ],
        correctIndex: 1,
        explanation: '2♥ là quân cái tuyệt đối dùng để cướp lại quyền dẫn vòng từ tay đối thủ, không nên tiêu phí để xả khi mình vốn đã có quyền dẫn.',
      },
    ],
  },
  {
    id: 8,
    title: 'Quân kiểm soát và tính đường về',
    summary: 'Đếm số lượt chắc chắn giành được vòng so với số bộ yếu trên tay.',
    points: [
      'Quân kiểm soát (heo, quân cái, đôi cái, hàng) là “vé quay lại quyền dẫn vòng”.',
      'Quy tắc tính đường về: nếu số quân kiểm soát ≥ (số bộ yếu − 1), bạn có thể đi một mạch về Nhất!',
      'Thứ tự về chuẩn: đánh bộ có thể bị đè trước nếu bạn vẫn còn quân cái bảo kê, hoặc đi hết các quân cái khi đối thủ hết cách chặn rồi xả bộ cuối.',
    ],
    demoSteps: [
      { label: 'Tay bài có đường về: Đôi 5, 2♥ (quân cái), Sảnh 8-9-10', cards: ['5S', '5C', '8D', '9C', '10H', '2H'], highlight: 'Đánh 2♥ hoặc đè bằng 2♥ rồi xả hết!' },
    ],
    exercises: [
      {
        kind: 'pick',
        prompt: 'Trên bàn đang là A♠ (hết heo), tay bạn còn: 6♦, 6♥, 2♠. Hãy chọn lá để giành quyền về chắc chắn:',
        hand: ['6D', '6H', '2S'],
        correctCards: ['2S'],
        explanation: 'Đè A♠ bằng 2♠ để lấy quyền dẫn vòng, sau đó đánh đôi 6 là về Nhất ngay.',
      },
      {
        kind: 'choice',
        prompt: 'Bạn còn 2 bộ: 1 đôi K (không ai có đôi cao hơn) và 1 sảnh 4-5-6 (rất yếu). Bạn đang dẫn vòng, đánh bộ nào trước?',
        options: ['Đánh sảnh 4-5-6 trước rồi mất lượt', 'Đánh đôi K (đôi cái) trước để giữ quyền dẫn vòng rồi về luôn bằng sảnh 4-5-6', 'Xé K đánh lẻ', 'Bỏ lượt'],
        correctIndex: 1,
        explanation: 'Đánh quân cái (đôi K) trước làm mọi người bỏ lượt, bạn giữ nguyên quyền dẫn và xả nốt sảnh 4-5-6 là về!',
      },
    ],
  },
  {
    id: 9,
    title: 'Chặn người báo',
    summary: 'Kỹ năng sống còn khi đối thủ chỉ còn 1 lá (BÁO) hoặc 2 lá.',
    points: [
      'Đối thủ báo 1 lá: TUYỆT ĐỐI không đánh rác nhỏ (lẻ) nếu bạn có đôi/sảnh để chuyển hướng.',
      'Nếu bắt buộc phải đánh lẻ khi có người báo → đánh lá LỚN NHẤT trên tay (heo, A, K) để chặn.',
      'Đối thủ còn 2 lá: cẩn thận khi đánh đôi nhỏ vì họ có thể cầm đôi để về ngay!',
    ],
    demoSteps: [
      { label: 'Đối thủ báo 1 lá! Tay bạn còn 3♠, Đôi J, A♥', cards: ['3S', 'JS', 'JH', 'AH'], highlight: 'Đánh Đôi J hoặc A♥ — cấm đánh 3♠!' },
    ],
    exercises: [
      {
        kind: 'pick',
        prompt: 'Người bên phải vừa BÁO (còn 1 lá)! Bạn đang dẫn vòng với tay bài: 5♣, 9♦, 9♥, A♠. Hãy chọn nước đánh an toàn:',
        hand: ['5C', '9D', '9H', 'AS'],
        correctCards: ['9D', '9H'],
        explanation: 'Đánh đôi 9♦9♥ khiến người báo 1 lá không thể đè được, sau đó nếu phải đi lẻ bạn vẫn còn A♠ giữ chốt.',
      },
      {
        kind: 'choice',
        prompt: 'Khi đối thủ còn 2 lá và bạn đang dẫn vòng với: Đôi 4, 8♠, J♦, K♥, nên đánh gì để hạn chế rủi ro?',
        options: ['Đôi 4 nhỏ', '8♠ hoặc lá lẻ lớn', 'Đôi nào cũng được', 'Không quan trọng'],
        correctIndex: 1,
        explanation: 'Người còn 2 lá rất có thể giữ một đôi. Đánh Đôi 4 là “dâng” quyền về cho đôi của họ!',
      },
    ],
  },
  {
    id: 10,
    title: 'Đếm bài và suy luận',
    summary: 'Theo dõi heo, A, hàng đã ra và đọc bài đối thủ qua hành động bỏ lượt.',
    points: [
      'Luôn đếm 4 lá heo (2♠ 2♣ 2♦ 2♥) và 4 lá A đã ra trên bàn — khi 4 lá 2 đã ra hết, A trở thành quân cái.',
      'Nếu một đối thủ bỏ lượt trước đôi 5 hoặc 9 lẻ, khả năng cao họ không còn đôi lớn (hoặc đang giữ hàng chờ chặt!).',
      'Khi có người đột nhiên giữ nhiều lá không đánh khi ra lẻ/đôi, hãy cảnh giác tứ quý hoặc đôi thông nếu bạn định xuống heo.',
    ],
    demoSteps: [
      { label: 'Cả 4 lá 2 đã ra hết → A♥ là quân cái tuyệt đối!', cards: ['AH'], highlight: 'Đếm đủ 4 heo đã đánh' },
    ],
    exercises: [
      {
        kind: 'choice',
        prompt: 'Trên bàn đã đánh ra 2♠, 2♣, 2♦ và A♠, A♣. Bạn cầm 2♥ và K♥. Lá nào là quân cái?',
        options: ['Chỉ 2♥', 'Cả 2♥ và K♥ (vì K♥ không thể? Không, còn A♦ A♥)', '2♥ là quân cái; K♥ vẫn có thể bị A♦/A♥ đè', 'Không lá nào'],
        correctIndex: 2,
        explanation: 'Còn A♦ và A♥ chưa ra nên K♥ vẫn bị đè; chỉ 2♥ là chắc chắn không ai đè được.',
      },
      {
        kind: 'choice',
        prompt: 'Đối thủ B còn 6 lá, bỏ lượt liên tiếp trước J lẻ và đôi 7 nhưng lại không bỏ khi bạn sắp ra 2. Khả năng bạn cần đề phòng nhất là gì?',
        options: ['B toàn lá 3–4', 'B có thể đang giữ hàng (3 đôi thông / tứ quý) rình chặt heo', 'B quên bấm nút', 'B hết bài'],
        correctIndex: 1,
        explanation: 'Ôm hàng (6 lá đủ cho 3 đôi thông) thường bỏ qua các vòng nhỏ để giữ nguyên hàng chờ chặt heo kiếm thưởng lớn.',
      },
    ],
  },
];
