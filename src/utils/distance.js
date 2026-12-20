export const cities = {
  Guntur: [16.3067, 80.4365],
  Vijayawada: [16.5062, 80.648],
  Tenali: [16.24, 80.65],
  Mangalagiri: [16.43, 80.55],
  Hyderabad: [17.385, 78.487],
  Chennai: [13.08, 80.27],
  Bengaluru: [12.97, 77.59],
};
export function km([a, b], [c, d]) {
  let r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a - c) * r) / 2) ** 2 +
            Math.cos(a * r) *
              Math.cos(c * r) *
              Math.sin(((b - d) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
