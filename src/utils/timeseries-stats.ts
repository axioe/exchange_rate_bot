import type { TimeSeriesPoint } from '../api/frankfurter.js';

export interface TimeSeriesStats {
  max: TimeSeriesPoint;
  min: TimeSeriesPoint;
  average: number;
  startRate: number;
  endRate: number;
  /** 시작 대비 종료 시점 변동률 (%) */
  changePercent: number;
}

/** 02_feature_spec.md 4.3 기간 통계 요약: 최고/최저/평균, 등락률 */
export function computeTimeSeriesStats(points: TimeSeriesPoint[]): TimeSeriesStats {
  if (points.length === 0) {
    throw new Error('빈 시계열에서는 통계를 계산할 수 없습니다.');
  }

  let max = points[0];
  let min = points[0];
  let sum = 0;
  for (const point of points) {
    if (point.rate > max.rate) max = point;
    if (point.rate < min.rate) min = point;
    sum += point.rate;
  }

  const startRate = points[0].rate;
  const endRate = points[points.length - 1].rate;

  return {
    max,
    min,
    average: sum / points.length,
    startRate,
    endRate,
    changePercent: ((endRate - startRate) / startRate) * 100,
  };
}
