// Shared building blocks for the FUSE example templates: themes, base CSS, navigation, footer, CSS illustrations.
// Every page is static HTML with no external images or fonts; illustrations are CSS gradients and shapes.

/** Windows family first, then the Linux (fontconfig) look-alike Playwright's Chromium finds, then the generic family. */
export const FONTS = {
  grotesk: 'Arial,"Liberation Sans","Helvetica Neue",Helvetica,sans-serif',
  humanist: '"Trebuchet MS","DejaVu Sans",sans-serif',
  verdana: 'Verdana,"DejaVu Sans",sans-serif',
  tahoma: 'Tahoma,"DejaVu Sans Condensed","DejaVu Sans",sans-serif',
  corbel: 'Corbel,Carlito,"DejaVu Sans",sans-serif',
  candara: 'Candara,Carlito,"DejaVu Sans",sans-serif',
  narrow: '"Arial Narrow","Liberation Sans Narrow","DejaVu Sans Condensed",sans-serif',
  franklin: '"Franklin Gothic Medium","Liberation Sans",Arial,sans-serif',
  georgia: 'Georgia,"DejaVu Serif",serif',
  palatino: '"Palatino Linotype",Palatino,P052,"URW Palladio L",serif',
  cambria: 'Cambria,Caladea,"Liberation Serif",serif',
  bookman: '"Bookman Old Style","URW Bookman","TeX Gyre Bonum",serif',
  garamond: 'Garamond,"EB Garamond","Liberation Serif",serif',
  constantia: 'Constantia,"DejaVu Serif",serif',
  mono: 'Consolas,"Liberation Mono","DejaVu Sans Mono",monospace',
};

const LIGHT = { surface: "#FFFFFF", accentInk: "#FFFFFF", up: "#2F7D5B", down: "#B0413E", code: "#14181F", nav: "line", body: "grotesk", weight: 700, track: "-.01em", upper: false };
const DARK = { ...LIGHT, up: "#7FD3A0", down: "#FF9A8F" };
const light = (t) => ({ ...LIGHT, navBg: t.surface ?? LIGHT.surface, navInk: t.ink, heroBtn: t.accent, heroBtnInk: t.accentInk ?? LIGHT.accentInk, ...t });
const dark = (t) => ({ ...DARK, navBg: t.surface, navInk: t.ink, heroBtn: t.accent, heroBtnInk: t.accentInk, ...t });

/** Rating stars: one amber that reads (3:1) on every theme's light and dark surfaces. */
export const STARS = "#B07A00";

/**
 * One theme per template (slug). The first template of a category keeps the hero mood of the FUSE landing page.
 * nav: line (bar with a hairline), solid (filled bar), rule (accent top rule, small capitals), center (stacked, centred).
 * hero.stops are checked for contrast against heroInk (src/lib/template-themes.test.ts).
 */
export const THEMES = {
  "pasar-padang": light({ bg: "#F1F7EC", ink: "#16301C", muted: "#4F6B55", accent: "#2E7D3A", line: "#CFE3C6", soft: "#E1F0D6",
    hero: { angle: 165, stops: ["#3F7F35", "#2E6B33", "#1F4B25"] }, heroInk: "#FFFFFF", heroBtn: "#FFFFFF", heroBtnInk: "#2E7D3A", art: ["#2E7D3A", "#8BC46A", "#E9D77A", "#5E9E4A"],
    radius: "16px", btn: "999px", head: "humanist" }),
  "lapak-terang": light({ bg: "#FFFBEA", ink: "#2B2205", muted: "#6B5A1E", accent: "#8A5A00", line: "#F0E2A8", soft: "#FFF1BF",
    hero: { angle: 180, stops: ["#FFF6CC", "#FFE68A"] }, heroInk: "#2B2205", art: ["#E0A526", "#F6CF5E", "#FFF1BF", "#8A5A00"],
    radius: "10px", btn: "8px", head: "grotesk", nav: "rule" }),
  "bursa-malam": dark({ bg: "#1E1016", surface: "#2A1820", ink: "#FBEFE6", muted: "#D9BFB0", accent: "#FFB454", accentInk: "#2A1405",
    line: "#4A2B36", soft: "#3A2029", hero: { angle: 160, stops: ["#3A1A26", "#1E1016"] }, heroInk: "#FBEFE6",
    art: ["#FFB454", "#E2674A", "#7A2E3E", "#F6D7A8"], radius: "4px", btn: "4px", head: "palatino", nav: "solid", navBg: "#140A0E" }),

  "toko-bahari": light({ bg: "#EEF5FA", ink: "#0B2A40", muted: "#4A6478", accent: "#0E5E8E", line: "#C6DCEA", soft: "#DCEBF5",
    hero: { angle: 170, stops: ["#1F6E9E", "#145985", "#0B3D63"] }, heroInk: "#FFFFFF", heroBtn: "#FFFFFF", heroBtnInk: "#0E5E8E", art: ["#0E5E8E", "#5FB0DA", "#F2D9A4", "#0B3D63"],
    radius: "16px", btn: "999px", head: "grotesk" }),
  "butik-putih": light({ bg: "#FBF8F5", ink: "#1F1A17", muted: "#6A5F57", accent: "#8C3B4A", line: "#E8DFD8", soft: "#F4ECE6",
    hero: { angle: 180, stops: ["#FBF8F5", "#F1E6DE"] }, heroInk: "#1F1A17", art: ["#D9B8A8", "#EFD9CC", "#F7EEE8", "#8C3B4A"],
    radius: "0px", btn: "0px", head: "garamond", body: "corbel", weight: 600, track: "0", nav: "center" }),
  "galeri-arang": dark({ bg: "#161616", surface: "#202020", ink: "#F4F1EA", muted: "#BDB6A8", accent: "#D4B26A", accentInk: "#1A1408",
    line: "#3A3A3A", soft: "#2C2C2C", hero: { angle: 150, stops: ["#2A2A2A", "#161616"] }, heroInk: "#F4F1EA",
    art: ["#D4B26A", "#8C8C8C", "#4A4A4A", "#EFE3C2"], radius: "2px", btn: "2px", head: "narrow", upper: true, track: ".03em", nav: "rule" }),

  "akademi-curug": light({ bg: "#FAFDFE", ink: "#12313A", muted: "#557079", accent: "#2B7488", line: "#D5E8EC", soft: "#EAF5F7",
    hero: { angle: 180, stops: ["#FFFFFF", "#E3F2F5", "#AFD6DF"],
      pattern: "repeating-linear-gradient(90deg,rgba(255,255,255,.55) 0 14px,rgba(255,255,255,0) 14px 40px)" },
    heroInk: "#12313A", art: ["#2B7488", "#8CC7D3", "#DDEFF2", "#5C9AA8"], radius: "16px", btn: "999px", head: "humanist", body: "humanist" }),
  "kelas-terang": light({ bg: "#F6F7FF", ink: "#161A3D", muted: "#545A85", accent: "#3B45C4", line: "#D9DCF5", soft: "#E8EAFC",
    hero: { angle: 135, stops: ["#E8EAFC", "#C9CEF7"] }, heroInk: "#161A3D", art: ["#3B45C4", "#8C93EA", "#FFD37A", "#C9CEF7"],
    radius: "12px", btn: "10px", head: "verdana", track: "-.02em", nav: "solid", navBg: "#3B45C4", navInk: "#FFFFFF" }),
  "pustaka-malam": dark({ bg: "#0F1A14", surface: "#16241C", ink: "#F1EDE0", muted: "#B9C4B4", accent: "#E3C77B", accentInk: "#1A1607",
    line: "#2C4033", soft: "#1E3127", hero: { angle: 170, stops: ["#1E3127", "#0F1A14"] }, heroInk: "#F1EDE0",
    art: ["#E3C77B", "#5E8C6A", "#2C4033", "#C9D8B6"], radius: "6px", btn: "4px", head: "bookman", weight: 600, track: "0", nav: "rule" }),

  "dasbor-senja": light({ bg: "#FFF6EF", ink: "#2A1A12", muted: "#7A5A48", accent: "#B4471A", line: "#F1D6C4", soft: "#FCE6D6",
    hero: { angle: 160, stops: ["#FFE2B8", "#FFC88A", "#F7A866"] }, heroInk: "#2A1A12", heroBtn: "#2A1A12", heroBtnInk: "#FFF6EF", art: ["#D9622B", "#F6A65A", "#FFD9A0", "#9C3A1E"],
    radius: "16px", btn: "999px", head: "grotesk" }),
  "panel-jernih": light({ bg: "#F5F7F9", ink: "#1A2129", muted: "#56606B", accent: "#B0306A", line: "#DDE2E8", soft: "#ECEFF3",
    hero: { angle: 135, stops: ["#FFFFFF", "#F6E1EB"] }, heroInk: "#1A2129", art: ["#B0306A", "#E895B9", "#ECEFF3", "#56606B"],
    radius: "8px", btn: "6px", head: "tahoma", body: "tahoma", nav: "rule" }),
  "konsol-malam": dark({ bg: "#0B1416", surface: "#112023", ink: "#E6F4F1", muted: "#9FBDB8", accent: "#5EE0C8", accentInk: "#06221D",
    line: "#22393D", soft: "#183034", hero: { angle: 150, stops: ["#163A3F", "#0B1416"] }, heroInk: "#E6F4F1",
    art: ["#5EE0C8", "#2E8C82", "#1D4A4E", "#C8F2EA"], radius: "4px", btn: "4px", head: "mono", track: "0", nav: "solid", navBg: "#071012" }),

  "klinik-samudra": light({ bg: "#EAF3F6", ink: "#062636", muted: "#44606C", accent: "#0F6E84", line: "#C3DDE4", soft: "#D6EAF0",
    hero: { angle: 170, stops: ["#1C7C93", "#0B4A63", "#04202F"] }, heroInk: "#FFFFFF", heroBtn: "#FFFFFF", heroBtnInk: "#0F6E84", art: ["#0F6E84", "#57B3C6", "#BFE4EC", "#063A4E"],
    radius: "16px", btn: "999px", head: "grotesk" }),
  "klinik-sehati": light({ bg: "#FFF7F8", ink: "#2E0F17", muted: "#73505A", accent: "#C02650", line: "#F3D5DC", soft: "#FDE7EC",
    hero: { angle: 180, stops: ["#FFF1F4", "#FBD3DD"] }, heroInk: "#2E0F17", art: ["#C02650", "#F48FA8", "#FDE7EC", "#7A1A33"],
    radius: "24px", btn: "999px", head: "candara", body: "candara", nav: "center" }),
  "klinik-nirmala": light({ bg: "#F9F8FC", ink: "#1E1A2E", muted: "#5A5570", accent: "#5B3E8C", line: "#E2DDEF", soft: "#EFEBF7",
    hero: { angle: 180, stops: ["#FFFFFF", "#EFEBF7"] }, heroInk: "#1E1A2E", art: ["#5B3E8C", "#A99BD1", "#EFEBF7", "#2F2350"],
    radius: "6px", btn: "6px", head: "cambria", track: "0", nav: "rule" }),

  "studio-savana": light({ bg: "#FBF2EC", ink: "#2E140D", muted: "#7A4B3C", accent: "#B23A22", line: "#EED3C6", soft: "#F7E0D3",
    hero: { angle: 165, stops: ["#B5512A", "#A33A1E", "#7E2414"] }, heroInk: "#FFFFFF", heroBtn: "#FFFFFF", heroBtnInk: "#B23A22", art: ["#B23A22", "#E58A4E", "#F3CF94", "#6E2A1A"],
    radius: "16px", btn: "999px", head: "grotesk" }),
  "karya-lapang": light({ bg: "#F4F3EE", ink: "#22221C", muted: "#5E5D52", accent: "#5A6B1F", line: "#DEDCD0", soft: "#EAE8DE",
    hero: { angle: 180, stops: ["#F4F3EE", "#E3E0D2"] }, heroInk: "#22221C", art: ["#5A6B1F", "#A9B57A", "#E3E0D2", "#3A3A30"],
    radius: "0px", btn: "0px", head: "narrow", upper: true, track: ".02em", nav: "rule" }),
  "biro-arang": dark({ bg: "#14161A", surface: "#1C1F24", ink: "#F2F2EE", muted: "#B3B6BC", accent: "#E8FF5A", accentInk: "#14161A",
    line: "#33373E", soft: "#262A30", hero: { angle: 160, stops: ["#262A30", "#14161A"] }, heroInk: "#F2F2EE",
    art: ["#E8FF5A", "#7B8190", "#3A3F48", "#F2F2EE"], radius: "2px", btn: "999px", head: "franklin", track: "-.02em", nav: "solid", navBg: "#0C0D10" }),

  "kabar-fajar": light({ bg: "#F7F2FA", ink: "#23133A", muted: "#64507A", accent: "#6A3FA0", line: "#E1D3EC", soft: "#ECE0F4",
    hero: { angle: 160, stops: ["#FBE3EA", "#E9D3F0", "#D8C2EC"] }, heroInk: "#23133A", art: ["#6A3FA0", "#D98FB0", "#F3C9D6", "#3E2470"],
    radius: "12px", btn: "999px", head: "georgia", weight: 600, track: "0" }),
  "warta-terang": light({ bg: "#FCFCFA", ink: "#1A1A1A", muted: "#595959", accent: "#B3122E", line: "#E2E2DC", soft: "#F1F1EC",
    hero: { angle: 180, stops: ["#FCFCFA", "#F1F1EC"] }, heroInk: "#1A1A1A", art: ["#B3122E", "#E07A5F", "#F1F1EC", "#3D3D3D"],
    radius: "0px", btn: "2px", head: "franklin", nav: "rule" }),
  "harian-senyap": dark({ bg: "#1B1712", surface: "#24201A", ink: "#EFE8DC", muted: "#BFB4A2", accent: "#E39B6B", accentInk: "#24140A",
    line: "#3D362C", soft: "#2E2921", hero: { angle: 170, stops: ["#2E2921", "#1B1712"] }, heroInk: "#EFE8DC",
    art: ["#E39B6B", "#8C7A62", "#4A4136", "#EFE8DC"], radius: "4px", btn: "4px", head: "constantia", body: "georgia", weight: 600, track: "0", nav: "solid", navBg: "#120F0B" }),

  "dok-salju": light({ bg: "#FBFDFF", ink: "#10233A", muted: "#50657D", accent: "#3769A3", line: "#DCE7F2", soft: "#EEF4FA",
    hero: { angle: 180, stops: ["#FFFFFF", "#E8F1FA", "#C9DCEF"] }, heroInk: "#10233A", art: ["#3769A3", "#9DBEE0", "#E3EDF7", "#1D3F66"],
    radius: "12px", btn: "8px", head: "grotesk", code: "#13243A" }),
  "referensi-jernih": light({ bg: "#F7FBFB", ink: "#0F2326", muted: "#4C6366", accent: "#00727F", line: "#D3E5E7", soft: "#E6F2F3",
    hero: { angle: 180, stops: ["#FFFFFF", "#E6F2F3"] }, heroInk: "#0F2326", art: ["#00727F", "#7FC4CB", "#E6F2F3", "#0F2326"],
    radius: "4px", btn: "4px", head: "verdana", body: "verdana", track: "-.02em", nav: "rule", code: "#0F2326" }),
  "terminal-malam": dark({ bg: "#120E1A", surface: "#1A1526", ink: "#EDE8F6", muted: "#B6AECB", accent: "#FFB86B", accentInk: "#2A1606",
    line: "#332A47", soft: "#241D35", hero: { angle: 160, stops: ["#2A2140", "#120E1A"] }, heroInk: "#EDE8F6",
    art: ["#FFB86B", "#7E6BB0", "#3A2F55", "#EDE8F6"], radius: "0px", btn: "2px", head: "mono", track: "0", nav: "solid", navBg: "#0B0812", code: "#0B0812" }),
};

/** Colours that do not change per theme, as [label, text, background]: status tags and HTTP method badges. */
export const FIXED_PAIRS = [
  ["ok", "#1E5E3F", "#DDF1E6"], ["warn", "#7A4C12", "#FBEBD3"], ["bad", "#7A2321", "#F6DADA"],
  ["get", "#FFFFFF", "#2F7D5B"], ["post", "#FFFFFF", "#2E64A8"], ["del", "#FFFFFF", "#B0413E"], ["put", "#FFFFFF", "#8F5E1E"],
];

export const rp = (n) => `Rp ${n.toLocaleString("id-ID")}`;

const NAV_CSS = {
  line: "",
  solid: `.nav{background:var(--nav-bg);color:var(--nav-ink);border-bottom-color:var(--nav-bg)}.nav .links,.nav .muted,.nav .links a.on{color:var(--nav-ink)}
.nav .links a.on{box-shadow:inset 0 -2px 0 var(--nav-ink)}.nav .btn{background:var(--nav-ink);color:var(--nav-bg);border-color:var(--nav-ink)}
.nav .btn.ghost{background:transparent;color:var(--nav-ink);border-color:var(--nav-ink)}.nav .logo:after{background:var(--nav-bg)}
.topbar{background:var(--nav-bg);color:var(--nav-ink)}.topbar .btn{background:var(--nav-ink);color:var(--nav-bg);border-color:var(--nav-ink)}`,
  rule: `.nav,.masthead{border-top:4px solid var(--accent)}.nav{border-bottom:2px solid var(--ink)}.nav .links,.rubrik{font-size:12px!important;letter-spacing:.1em;text-transform:uppercase}
.rubrik{border-top:2px solid var(--ink);border-bottom:2px solid var(--ink)}.sidebar a.on{background:transparent;box-shadow:inset 3px 0 0 var(--accent);border-radius:0}`,
  center: `.nav .wrap{flex-wrap:wrap;justify-content:center;height:auto;row-gap:10px;padding-top:16px;padding-bottom:12px}
.nav .brand{flex-basis:100%;justify-content:center;font-size:22px;letter-spacing:.04em}.nav .links{flex:none}`,
};

function css(t) {
  const r = t.radius;
  const hero = `${t.hero.pattern ? `${t.hero.pattern},` : ""}linear-gradient(${t.hero.angle}deg,${t.hero.stops.join(",")})`;
  return `
:root{--bg:${t.bg};--surface:${t.surface};--ink:${t.ink};--muted:${t.muted};--accent:${t.accent};--accent-ink:${t.accentInk};
--line:${t.line};--soft:${t.soft};--hero:${hero};--hero-ink:${t.heroInk};--a0:${t.art[0]};--a1:${t.art[1]};--a2:${t.art[2]};--a3:${t.art[3]};--r:${r};
--nav-bg:${t.navBg};--nav-ink:${t.navInk};--up:${t.up};--down:${t.down};--code:${t.code};--hero-btn:${t.heroBtn};--hero-btn-ink:${t.heroBtnInk};--fh:${FONTS[t.head]};--fm:${FONTS.mono}}
*{box-sizing:border-box;margin:0;padding:0}
html{scrollbar-width:none}::-webkit-scrollbar{display:none}
body{background:var(--bg);color:var(--ink);font:15px/1.55 ${FONTS[t.body]};-webkit-font-smoothing:antialiased}
h1,h2,h3,h4{font-family:var(--fh);font-weight:${t.weight};line-height:1.15;letter-spacing:${t.track}${t.upper ? ";text-transform:uppercase" : ""}}
h1{font-size:46px}h2{font-size:28px}h3{font-size:18px}h4{font-size:15px}
a{color:inherit;text-decoration:none}
.wrap{max-width:1240px;margin:0 auto;padding:0 40px}
.muted{color:var(--muted)}.small{font-size:13px}.tiny{font-size:12px}
.label{font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.row{display:flex;align-items:center;gap:12px}.between{justify-content:space-between}.wrapr{flex-wrap:wrap}
.stack>*+*{margin-top:12px}
.grid{display:grid;gap:22px}.g2{grid-template-columns:repeat(2,minmax(0,1fr))}.g3{grid-template-columns:repeat(3,minmax(0,1fr))}.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.side{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:32px;align-items:start}
.lside{display:grid;grid-template-columns:240px minmax(0,1fr);gap:32px;align-items:start}
.nav{background:var(--surface);border-bottom:1px solid var(--line)}.topbar{color:var(--muted)}
.nav .wrap{display:flex;align-items:center;gap:28px;height:68px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;white-space:nowrap}
.logo{width:30px;height:30px;border-radius:${t.btn === "999px" ? "50%" : t.btn};background:linear-gradient(135deg,var(--a0),var(--a1));position:relative}
.logo:after{content:"";position:absolute;inset:8px;border-radius:50%;background:var(--surface);opacity:.85}
.links{display:flex;gap:22px;font-size:14px;color:var(--muted);flex:1}
.links a.on{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--accent);padding-bottom:4px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:42px;padding:0 20px;border-radius:${t.btn};background:var(--accent);color:var(--accent-ink);font-weight:600;font-size:14px;white-space:nowrap;border:1px solid var(--accent)}
.btn.ghost{background:transparent;color:var(--ink);border-color:var(--line)}
.btn.block{width:100%}.btn.sm{height:34px;padding:0 14px;font-size:13px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:20px}
.chip{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:999px;background:var(--soft);color:var(--ink);font-size:12px;font-weight:600;white-space:nowrap}
.chip.on{background:var(--accent);color:var(--accent-ink)}
.hero{background:var(--hero);color:var(--hero-ink)}
.hero .muted{color:var(--hero-ink)}
.hero .btn:not(.ghost){background:var(--hero-btn);color:var(--hero-btn-ink);border-color:var(--hero-btn)}
.hero .card .btn:not(.ghost){background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.sec{padding-top:44px;padding-bottom:44px}.sec.tight{padding-top:28px;padding-bottom:28px}
.hgrid{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center}
.art{position:relative;overflow:hidden;border-radius:var(--r);background:linear-gradient(135deg,var(--a2),var(--a1));min-height:120px}
.art.v1{background:linear-gradient(160deg,var(--a1),var(--a0))}.art.v2{background:linear-gradient(120deg,var(--a2),var(--a3))}
.art.v3{background:radial-gradient(circle at 30% 30%,var(--a2),var(--a1) 60%,var(--a0))}
.art i{position:absolute;border-radius:50%;background:var(--surface);opacity:.35}
.art b{position:absolute;border-radius:var(--r);background:var(--a3);opacity:.55}
.price{font-weight:700;font-size:17px}.strike{text-decoration:line-through;color:var(--muted);font-size:13px;margin-left:6px}
.stars{color:${STARS};letter-spacing:2px;font-size:13px}
.field{display:block;margin-top:14px}.field span{display:block;font-size:13px;font-weight:600;margin-bottom:6px}
.input{height:44px;border:1px solid var(--line);border-radius:${t.btn === "999px" ? "10px" : t.btn};background:var(--surface);padding:0 14px;display:flex;align-items:center;color:var(--muted);font-size:14px}
.input.area{height:96px;align-items:flex-start;padding-top:12px}
table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:600}
th,td{padding:12px 10px;border-bottom:1px solid var(--line)}
.bar{height:8px;border-radius:99px;background:var(--soft);overflow:hidden}.bar>i{display:block;height:100%;background:var(--accent)}
.avatar{width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,var(--a1),var(--a0));flex:none}
.avatar.lg{width:120px;height:120px}.avatar.xl{width:180px;height:180px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--accent);display:inline-block}
.foot{border-top:1px solid var(--line);background:var(--surface);margin-top:40px}
.foot .wrap{padding-top:36px;padding-bottom:30px}
.foot .cols{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:28px}
.foot h4{margin-bottom:10px}.foot p,.foot li{font-size:13px;color:var(--muted);list-style:none;line-height:1.9}
.rule{border:0;border-top:1px solid var(--line);margin:18px 0}
.code{background:var(--code);color:#DCE9F4;border-radius:var(--r);padding:18px 20px;font:13px/1.7 var(--fm);white-space:pre;overflow:hidden}
.code .k{color:#9CC7EA}.code .s{color:#F2C98B}.code .c{color:#7E95AE}
.mth{display:inline-block;min-width:54px;text-align:center;font:700 11px/22px var(--fm);border-radius:4px;color:#fff;background:#2F7D5B}
.mth.post{background:#2E64A8}.mth.del{background:#B0413E}.mth.put{background:#8F5E1E}
.sidebar{background:var(--surface);border-right:1px solid var(--line);min-height:100vh;padding:22px 18px}
.sidebar a{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:8px;font-size:14px;color:var(--muted)}
.sidebar a.on{background:var(--soft);color:var(--ink);font-weight:600}
.sidebar a:not(.brand):before{content:"";width:14px;height:14px;border-radius:4px;border:2px solid currentColor;opacity:.6}.sidebar a.brand{color:var(--ink)}
.kpi{font-size:30px;font-weight:700;margin-top:6px}
.up{color:var(--up);font-weight:600;font-size:13px}.down{color:var(--down);font-weight:600;font-size:13px}
.tag{display:inline-block;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:600;background:var(--soft)}
.ok{background:#DDF1E6;color:#1E5E3F}.warn{background:#FBEBD3;color:#7A4C12}.bad{background:#F6DADA;color:#7A2321}
${NAV_CSS[t.nav]}
@media (max-width:760px){
  .wrap{padding:0 18px}h1{font-size:32px!important}h2{font-size:22px}.nav .brand .chip{display:none}
  .links,.hide-m{display:none!important}
  .g2,.g3,.g4,.side,.lside,.hgrid,.foot .cols{grid-template-columns:minmax(0,1fr)}
  .g4.keep-m,.g3.keep-m{grid-template-columns:repeat(2,minmax(0,1fr))}
  .sec{padding-top:28px;padding-bottom:28px}.nav .wrap{gap:12px}
}`;
}

/** Full HTML document. */
export function doc({ title, slug, body }) {
  const t = THEMES[slug];
  if (!t) throw new Error(`no theme for ${slug}`);
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>${css(t)}</style></head><body>${body}</body></html>`;
}

/** Top navigation bar. `links` are labels, `on` the active one; `right` extra HTML on the right. */
export function topnav(brand, links, on, right = "") {
  return `<header class="nav"><div class="wrap"><a class="brand"><span class="logo"></span>${brand}</a>
<nav class="links">${links.map((l) => `<a class="${l === on ? "on" : ""}">${l}</a>`).join("")}</nav>${right}</div></header>`;
}

export function footer(ctx, cols) {
  return `<footer class="foot"><div class="wrap"><div class="cols">
<div><a class="brand"><span class="logo"></span>${ctx.brand}</a><p style="margin-top:10px;max-width:300px">${ctx.tagline}</p>
<p style="margin-top:10px">Jl. Jenderal Sudirman Kav. 21, Jakarta Selatan 12920<br>halo@${ctx.slug}.id · (021) 5790 1234</p></div>
${cols.map(([h, items]) => `<div><h4>${h}</h4><ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul></div>`).join("")}
</div><hr class="rule"><p class="tiny muted">© 2026 ${ctx.brand}. Contoh template buatan FUSE · Jakarta, Indonesia</p></div></footer>`;
}

/** CSS-only illustration: a gradient block with a few soft shapes; `seed` varies the composition. */
export function art(seed, h = 180, extra = "") {
  const v = ["", "v1", "v2", "v3"][seed % 4];
  const s = (seed * 37) % 100;
  return `<div class="art ${v}" style="height:${h}px;${extra}"><i style="width:${40 + (s % 30)}%;aspect-ratio:1;left:${(s * 3) % 60}%;top:${(s * 7) % 50}%"></i>
<b style="width:${22 + (s % 18)}%;height:${18 + (s % 20)}%;right:${8 + (s % 20)}%;bottom:${10 + (s % 15)}%"></b><i style="width:14%;aspect-ratio:1;right:10%;top:12%;opacity:.5"></i></div>`;
}

export const stars = (n = 5) => `<span class="stars">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>`;

export const field = (label, value, area = false) =>
  `<label class="field"><span>${label}</span><div class="input${area ? " area" : ""}">${value}</div></label>`;

/** Centered sign-in card used by every category's login page. */
export function loginPage(ctx, { lead, side }) {
  return `<main class="sec"><div class="wrap"><div class="grid g2" style="align-items:center;min-height:640px">
<div class="hide-m">${side}</div>
<div class="card" style="max-width:440px;width:100%;margin:0 auto;padding:34px">
<a class="brand"><span class="logo"></span>${ctx.brand}</a>
<h2 style="margin-top:22px">Masuk ke akun Anda</h2><p class="muted" style="margin-top:6px">${lead}</p>
${field("Email", `nama@contoh.id`)}${field("Kata sandi", "••••••••••")}
<div class="row between small" style="margin-top:14px"><span class="row"><span class="input" style="width:18px;height:18px;padding:0"></span>Ingat saya</span><a style="color:var(--accent);font-weight:600">Lupa kata sandi?</a></div>
<a class="btn block" style="margin-top:20px">Masuk</a>
<p class="small muted" style="margin-top:16px;text-align:center">Belum punya akun? <a style="color:var(--accent);font-weight:600">Daftar gratis</a></p>
</div></div></div></main>`;
}
