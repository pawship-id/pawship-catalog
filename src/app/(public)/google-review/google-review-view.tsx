"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { BRANCHES, reviewLinkFor, type Branch } from "./branches";

/* ---------- line icons ---------- */
const STAR_PATH = "m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z";

const ICONS: Record<string, ReactNode> = {
  scissors: (
    <svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></svg>
  ),
  shirt: (
    <svg viewBox="0 0 24 24"><path d="M9 3 4 6l2 4 2-1v12h8V9l2 1 2-4-5-3c0 1.7-1.3 3-3 3S9 4.7 9 3z" /></svg>
  ),
  home: (
    <svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></svg>
  ),
};
const PinIcon = () => (
  <svg viewBox="0 0 24 24"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></svg>
);
const ChevIcon = () => <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></svg>;
const PawIcon = () => (
  <svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="5" ry="4" /><circle cx="6" cy="10" r="2.2" /><circle cx="10" cy="6.5" r="2.2" /><circle cx="14" cy="6.5" r="2.2" /><circle cx="18" cy="10" r="2.2" /></svg>
);
const InstagramIcon = () => (
  <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /></svg>
);

const Star = ({ on, style }: { on?: boolean; style?: React.CSSProperties }) => (
  <svg viewBox="0 0 24 24" className={on ? "on" : undefined} style={style}><path d={STAR_PATH} /></svg>
);

/* ---------- helpers ---------- */
const IG_URL = "https://www.instagram.com/pawstore.bypawship/";
const WA_URL = "https://wa.me/6281231351150?text=Halo%20Pawship%2C%20aku%20mau%20kasih%20masukan%20";

const CL = "https://res.cloudinary.com/deqpnzfwb/image/upload/";
const productImg = (p: string, w: number) =>
  `${CL}f_auto,q_auto,c_fill,g_auto,w_${w},h_${Math.round(w * 1.2)}/${p.replace(/ /g, "%20")}`;

// real Pawship products flipping like stop motion
const PRODUCTS = [
  "v1795159063/pawship catalog/products/gbhuforejqusjd5lthwd.jpg",
  "v1795158951/pawship catalog/products/po09yilkgtpe3xe8tpov.jpg",
  "v1793777072/pawship catalog/products/dyn15bezqdihxpdc6y6z.jpg",
  "v1793776965/pawship catalog/products/uips4fy6homwuttd0y9h.jpg",
  "v1792770176/pawship catalog/products/prnlwcf628gm04bututg.jpg",
  "v1792769152/pawship catalog/products/q5enxxi5mnrik68opysd.jpg",
  "v1792768172/pawship catalog/products/xynon2be7u7sbxk0nq9u.jpg",
  "v1792158202/pawship catalog/products/qf6vp6q9j8nryayfj8ao.jpg",
  "v1792154437/pawship catalog/products/wmku8fqwgpu9nbtpsykf.jpg",
  "v1791613897/pawship catalog/products/rcrzmzm1ihzvjpviao4c.jpg",
];

const PAW_STEPS: [number, number][] = [[0, 70], [20, 50], [36, 30], [58, 16], [76, 0]];

const rnd = (a: number) => (Math.random() * 2 - 1) * a;

function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const on = () => setReduce(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

/* ---------- hero pieces ---------- */
function HeroStars({ reduce }: { reduce: boolean }) {
  // light up in stepped frames, then loop
  const [k, setK] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setK((v) => (v + 1) % 8), 300);
    return () => clearInterval(t);
  }, [reduce]);

  return (
    <div className="stars" aria-label="5 bintang">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          on={reduce || i < k}
          style={!reduce && i === k - 1 ? { transform: "scale(1.2) rotate(-8deg)" } : undefined}
        />
      ))}
    </div>
  );
}

function Polaroid({
  className,
  ids,
  speed,
  width,
  reduce,
  priority,
}: {
  className: string;
  ids: number[];
  speed: number;
  width: number;
  reduce: boolean;
  priority?: boolean;
}) {
  const [k, setK] = useState(0);
  const [tf, setTf] = useState<string>();

  useEffect(() => {
    if (reduce) return;
    // preload frames after first paint, then start flipping
    const pre = setTimeout(() => ids.forEach((i) => { new Image().src = productImg(PRODUCTS[i], width); }), 1200);
    let tick: ReturnType<typeof setTimeout>;
    const step = () => {
      setK((v) => (v + 1) % ids.length);
      setTf(`translate(${rnd(3)}px,${rnd(3)}px) rotate(${rnd(4)}deg)`);
      tick = setTimeout(step, speed);
    };
    tick = setTimeout(step, 1500);
    return () => { clearTimeout(pre); clearTimeout(tick); };
  }, [reduce, ids, speed, width]);

  return (
    <div className={`polaroid ${className}`} style={tf ? { transform: tf } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- frames swap every ~0.5s; next/image would re-optimise each */}
      <img alt="" src={productImg(PRODUCTS[ids[k]], width)} fetchPriority={priority ? "high" : undefined} />
    </div>
  );
}

const P1 = [0, 2, 3, 8, 9, 5];
const P2 = [5, 1, 7, 4, 6];

/* ---------- page ---------- */
export default function GoogleReviewView() {
  const reduce = useReducedMotion();

  // thank-you sheet: slides up in 4 frames, stars stamp on one by one, then go to Google
  const [sheet, setSheet] = useState<{ branch: Branch; url: string } | null>(null);
  const [stamps, setStamps] = useState<(string | null)[]>([null, null, null, null, null]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const closeSheet = () => { clearTimers(); setSheet(null); };

  useEffect(() => {
    // coming back from Google (bfcache) → close the sheet
    const onShow = () => closeSheet();
    addEventListener("pageshow", onShow);
    return () => { removeEventListener("pageshow", onShow); clearTimers(); };
  }, []);

  const thankYou = (b: Branch) => {
    const url = reviewLinkFor(b);
    clearTimers();
    setStamps([null, null, null, null, null]);
    setSheet({ branch: b, url });
    const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
    for (let i = 0; i < 5; i++) {
      later(() => {
        setStamps((s) => s.map((v, j) => (j === i ? `scale(1.25) rotate(${(i % 2 ? 1 : -1) * 10}deg)` : v)));
        later(() => setStamps((s) => s.map((v, j) => (j === i ? `rotate(${rnd(4)}deg)` : v))), 110);
      }, 320 + i * 120);
    }
    later(() => { location.href = url; }, 1500);
  };

  const onBranchClick = (e: MouseEvent<HTMLAnchorElement>, b: Branch) => {
    if (reduce || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    thankYou(b);
  };

  return (
    <div className="gr">
      <div className="frame">
        <section className="hero" aria-labelledby="ttl">
          <div className="txt">
            <div className="eyebrow">Google Review</div>
            <h1 id="ttl" className="boil">Gimana anabul kamu hari ini?</h1>
            <HeroStars reduce={reduce} />
          </div>
          <Polaroid className="p1" ids={P1} speed={520} width={500} reduce={reduce} priority />
          <Polaroid className="p2" ids={P2} speed={610} width={360} reduce={reduce} />
          <span className="stk hop">1 menit aja!</span>
          <div className="paws" aria-hidden="true">
            {PAW_STEPS.map(([x, y], i) => (
              <i key={i} style={{ left: x, top: y, animationDelay: `${i * 0.4}s`, transform: `rotate(${40 + i * 4}deg)` }}>
                <PawIcon />
              </i>
            ))}
          </div>
        </section>

        <section className="sec" aria-labelledby="pick">
          <div className="sh">
            <h2 id="pick">Pilih cabang</h2>
            <span>Surabaya</span>
          </div>
          <nav className="branches" aria-label="Cabang Pawship">
            {BRANCHES.map((b) => (
              <a
                key={b.key}
                className="branch"
                href={reviewLinkFor(b)}
                rel="noopener"
                aria-label={`Tulis review Google untuk ${b.name}, ${b.area}`}
                onClick={(e) => onBranchClick(e, b)}
              >
                <div className="tile">
                  {b.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.photo} alt="" width={240} height={240} />
                  ) : (
                    ICONS[b.icon]
                  )}
                </div>
                <div className="bi">
                  <b>{b.name}</b>
                  <div className="area"><PinIcon /><span>{b.area}</span></div>
                  <div className="svc">{b.svc}</div>
                </div>
                <span className="go" aria-hidden="true">
                  <span className="lb">Review</span>
                  <ChevIcon />
                </span>
              </a>
            ))}
          </nav>
        </section>

        <section className="sec" aria-label="Caranya">
          <div className="steps">
            {["Pilih cabang", "Kasih bintang", "Cerita singkat"].map((t, i) => (
              <div className="step" key={t}>
                <div className="n">{i + 1}</div>
                <p>{t}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="sec">
          <div className="help">
            <q>Ada yang kurang? Bilang kami dulu, ya.</q>
            <div className="row">
              <a className="btn wa" href={WA_URL} target="_blank" rel="noopener">
                <svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.3.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.2z" /></svg>
                WhatsApp
              </a>
              <a className="btn ghost" href={IG_URL} target="_blank" rel="noopener">
                <InstagramIcon />
                @pawstore.bypawship
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* thank-you sheet shown for a moment before going to Google */}
      <div className={`dim${sheet ? " on" : ""}`} onClick={closeSheet} />
      <div className={`sheet${sheet ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="tyTitle" aria-hidden={!sheet}>
        <div className="grab" />
        <div className="stars">
          {stamps.map((t, i) => (
            <Star key={i} on={t !== null} style={t ? { transform: t } : undefined} />
          ))}
        </div>
        <h3 id="tyTitle">Makasih, pawrent!</h3>
        <p>{sheet ? `Membuka Google untuk ${sheet.branch.name}…` : "Membuka Google…"}</p>
        <a className="btn" href={sheet?.url ?? "#"}>Buka Google Review</a>
      </div>
    </div>
  );
}
