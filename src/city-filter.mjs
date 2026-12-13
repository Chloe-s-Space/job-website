/**
 * Non-municipality/non-SAR provincial short names.
 * When upstream records list only a province (e.g. "安徽省"), `locations.mjs` places the province
 * name in `cities` so `provinces` can still be reconstructed on daily sync; exclude these from
 * city dropdown options and city rankings while keeping 北京、天津、上海、重庆、香港、澳门.
 */
export const PROVINCE_ONLY_NAMES = new Set([
  '河北', '山西', '辽宁', '吉林', '黑龙江',
  '江苏', '浙江', '安徽', '福建', '江西', '山东',
  '河南', '湖北', '湖南', '广东', '海南',
  '四川', '贵州', '云南', '陕西', '甘肃', '青海', '台湾',
  '内蒙古', '广西', '西藏', '宁夏', '新疆',
]);

/** Returns true when a location name represents a selectable city/region rather than a province-only fallback. */
export function isCityOption(name) {
  return Boolean(name) && !PROVINCE_ONLY_NAMES.has(name);
}
