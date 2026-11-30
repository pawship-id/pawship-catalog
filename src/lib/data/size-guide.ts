/**
 * Size guide as data, not an image (UI-008).
 *
 * ⚠ OPEN QUESTION O-2 (owner): neck cm values were read from the current
 * size-chart image and still need to be confirmed, as does whether chest /
 * back length should be added. Edit only this table when they are confirmed.
 */
export const SIZE_GUIDE_NECK_CM: { size: string; neck: number }[] = [
  { size: "XS", neck: 22 },
  { size: "S", neck: 25 },
  { size: "M", neck: 28 },
  { size: "L", neck: 32 },
  { size: "XL", neck: 37 },
  { size: "XXL", neck: 41 },
  { size: "3L", neck: 45 },
  { size: "4L", neck: 49 },
  { size: "5L", neck: 53 },
  { size: "6L", neck: 57 },
];

export const SIZE_HOW_TO =
  "Measure around the neck with a soft ribbon. Add 2 cm. Between sizes? Take the bigger one.";
