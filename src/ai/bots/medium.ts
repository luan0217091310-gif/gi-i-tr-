import type { PlayerView } from '../../engine/view';
import { ctxFromView } from '../context';
import { MEDIUM_FEATURES, type PolicyResult, policyDecide } from '../policy';
import type { Personality } from '../types';

/**
 * Trung bình: theo cách xếp tối ưu — dẫn vòng thì xả bộ yếu nhất; đè bằng bộ nhỏ nhất đủ đè
 * mà ít phá cách xếp; giữ heo và hàng. Không đếm bài.
 */
export function decideMedium(v: PlayerView, pers: Personality): PolicyResult {
  return policyDecide(ctxFromView(v, false), MEDIUM_FEATURES, pers);
}
