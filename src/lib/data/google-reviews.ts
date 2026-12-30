/**
 * Google rating tiles on the Indonesia landing (phone).
 * Numbers and short excerpts read from Google on 29 Dec 2026; quotes are the
 * customers' own words, so they are not translated. Update them by hand.
 */
export type GoogleReviewTile = {
  key: "timur" | "barat";
  name: string;
  rating: string;
  count: number;
  mapsUrl: string;
  quotes: { text: string; who: string }[];
};

export const GOOGLE_REVIEWS: GoogleReviewTile[] = [
  {
    key: "timur",
    name: "Timur",
    rating: "5,0",
    count: 111,
    mapsUrl:
      "https://www.google.com/maps/place/Pawship+Pet+Shop+%26+Grooming+Surabaya+Timur/data=!4m7!3m6!1s0x2dd7fb18f9b4ab93:0x4781b7b4299a295d!8m2!3d-7.2863548!4d112.7760645!9m1!1b1?hl=id",
    quotes: [
      { text: "Pelayanan ramah banget", who: "Marcho" },
      { text: "Hasil yang rapi, bersih, dan wangi", who: "Febri" },
      { text: "Membuat anabul sy nyaman", who: "Theresia" },
    ],
  },
  {
    key: "barat",
    name: "Barat",
    rating: "4,9",
    count: 73,
    mapsUrl:
      "https://www.google.com/maps/place/Pawship+Pet+Shop,+Grooming+%26+Hotel+Surabaya+Barat/data=!4m7!3m6!1s0x2dd7fd2b720ff4d1:0xb2b4563f81fda24c!8m2!3d-7.2858498!4d112.6549809!9m1!1b1?hl=id",
    quotes: [
      { text: "Kucing saya wangi dan rapi bgt", who: "Agatha" },
      { text: "Sangat puas sama hasil groomingnya", who: "Eduardus" },
      { text: "Yg handle telaten banget", who: "Siskawati" },
    ],
  },
];
