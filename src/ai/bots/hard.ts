import type { PlayerView } from '../../engine/view';
import { ctxFromView } from '../context';
import { HARD_FEATURES, type PolicyResult, policyDecide } from '../policy';
import type { Personality } from '../types';

/**
 * Khó: như Trung bình, thêm đếm bài (độ mạnh theo lá chưa thấy), nhận biết quân cái,
 * chặn người báo, tính đường về, tận dụng quyền dẫn vòng khi người thắng vòng đã về.
 */
export function decideHard(v: PlayerView, pers: Personality): PolicyResult {
  return policyDecide(ctxFromView(v, true), HARD_FEATURES, pers);
}
