export const EXPRESSION_COLORS = [
  '#579BFF',
  '#E36C78',
  '#42B994',
  '#AD82E8',
  '#D99B38',
  '#35B8B0',
];

export function getExpressionColor(id) {
  return EXPRESSION_COLORS[
    (Math.max(1, Number(id) || 1) - 1) %
    EXPRESSION_COLORS.length
  ];
}
