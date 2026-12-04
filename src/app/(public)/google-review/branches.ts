/* ================= BRANCH CONFIG =================
   Fill ONE of these per branch so the button opens the "Write a review" form directly:
   - reviewUrl: short link from Google Business Profile → "Ask for reviews" / "Minta ulasan"
                (looks like https://g.page/r/XXXXXXXX/review)
   - placeId:   the Google Place ID
   If both are empty, the button falls back to a Google Maps search.
   photo: square branch thumbnail in /public (≤60KB WebP). Empty = line icon.
   key: what ?cabang= matches (pawship.id/google-review?cabang=west)
   ================================================== */

export type Branch = {
  key: string;
  name: string;
  area: string;
  svc: string;
  reviewUrl: string;
  placeId: string;
  mapsQuery: string;
  icon: "scissors" | "shirt" | "home";
  photo: string;
};

export const BRANCHES: Branch[] = [
  {
    key: "west",
    name: "Pawship West",
    area: "Citraland",
    svc: "Grooming · Hotel · Daycare",
    reviewUrl: "https://g.page/r/CUyi_YE_VrSyEBM/review",
    placeId: "",
    mapsQuery: "Pawship West Citraland Surabaya",
    icon: "scissors",
    photo: "/images/google-review/west.webp",
  },
  {
    key: "east",
    name: "Pawship East",
    area: "Klampis",
    svc: "Grooming · Clothing",
    reviewUrl: "https://g.page/r/CV0pmim0t4FHEBM/review",
    placeId: "",
    mapsQuery: "Pawship Klampis Surabaya",
    icon: "shirt",
    photo: "/images/google-review/east.webp",
  },
];

export const reviewLinkFor = (b: Branch) =>
  b.reviewUrl
    ? b.reviewUrl
    : b.placeId
      ? "https://search.google.com/local/writereview?placeid=" + encodeURIComponent(b.placeId)
      : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(b.mapsQuery);

export const findBranch = (q: string) => {
  const v = q.toLowerCase();
  return BRANCHES.find((b) => b.key === v || b.area.toLowerCase() === v);
};
