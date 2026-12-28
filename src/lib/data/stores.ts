/**
 * Pawship branches for the "Stores & opening hours" menu view
 * (Pawship menu baru, 28 Dec 2026).
 *
 * Barat: address and hours from the menu mockup.
 * Timur: 09.00–21.00, confirmed by the owner on 28 Dec 2026 (same as /stores).
 */
export type StoreBranch = {
  key: "barat" | "timur";
  name: string;
  address: string;
  /** opening hours, every day */
  hours: string;
  mapsUrl: string;
};

export const STORE_BRANCHES: StoreBranch[] = [
  {
    key: "barat",
    name: "Pawship Barat",
    address: "Jl. Niaga Gapura 9, Surabaya",
    hours: "08.30–18.00",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Pawship West Citraland Surabaya"),
  },
  {
    key: "timur",
    name: "Pawship Timur",
    address: "Jl. Klampis Jaya A6, Surabaya",
    hours: "09.00–21.00",
    mapsUrl: "https://share.google/Wa56QxA2hVQbZNQft",
  },
];
