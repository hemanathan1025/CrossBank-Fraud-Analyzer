import type { RiskLevel } from '@/types';
export function riskLevel(score:number):RiskLevel { return score<30?'low':score<60?'medium':score<80?'high':'critical'; }
export const riskColors:Record<RiskLevel,string>={low:'#12b76a',medium:'#f79009',high:'#f97316',critical:'#f04438'};
export const riskClasses:Record<RiskLevel,string>={low:'risk-low',medium:'risk-medium',high:'risk-high',critical:'risk-critical'};
