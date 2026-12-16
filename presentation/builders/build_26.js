// 최종 발표 심사용 · 26장 (16:9). build_models.js(모델선정, 25장)를 복사해 결론 앞에 '왜 단일 에이전트가 아니라 멀티에이전트인가'(24장)를 넣었다.
// 원본 build_models.js는 그대로 둔다. 새 장 뒤의 장 번호(결론 25장, 감사합니다 26장)와 장 번호 참조는 하나씩 밀었다.
// 새 24장: 같은 90건에서 단일 에이전트(Haiku · Opus 단독)와 역할 분리 구성의 동시 정답률 · 장애당 API 비용,
//          단일 에이전트의 한계 세 가지와 역할 분리로 한 일(근거는 373건), 최종보고서 7장의 답(에이전트 수가 아니라 배치).
// 용어: 화면에서는 '분류기'로 통일한다(최종보고서의 '판별 모델'과 같은 랜덤 포레스트).
// 노트: presentation/대본/최종발표_심사용_26장_대본.md의 장별 대본을 맨 앞에, 화면에서 뺀 수치 · 출처를 그 아래에 둔다(마지막 장에는 예상 질문).
// 실행: node presentation/builders/build_26.js → presentation/final/build/final_26_raw.pptx
//       이어서 presentation/builders/finish_26.ps1 (글꼴 포함 저장 + PDF → presentation/final/최종발표_심사용_26장.*)
// 공개용: DECK_PUBLIC=1 node presentation/builders/build_26.js → final_public_raw.pptx (표지 사진 없음)
//       이어서 presentation/builders/finish_public.ps1 → presentation/final/최종발표.pdf (GitHub에 올리는 판)
// 자산: designfix_assets.py (그라데이션 · 선형 아이콘), message_assets.py (경희대 · Claude · OpenAI 공식 로고)
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..", "..");
const ASSETS = path.join(ROOT, "presentation", "final", "assets");
const LOGO = (name) => path.join(ASSETS, "logos", `${name}.png`);
const ICON = (name, color = "blue") => path.join(ASSETS, "icons", `${name}_${color}.png`);
const PUBLIC = process.env.DECK_PUBLIC === "1";   // 공개 저장소용: 발표자 사진을 넣지 않는다
const OUT = path.join(ROOT, "presentation", "final", "build", PUBLIC ? "final_public_raw.pptx" : "final_26_raw.pptx");
const { applyTheme } = require("./apply_theme.js");

// Anthropic 상표 지침(anthropic.com/legal/trademark-guidelines)은 사전 승인된 자료에만 쓰도록 한다.
// 승인 없이 내보내려면 false로 바꿔 다시 빌드하면 Claude 로고 자리에 "Claude" 글자가 들어간다.
const USE_CLAUDE_LOGO = true;

const NOTES = [...fs.readFileSync(path.join(__dirname, "build_final.js"), "utf8").matchAll(/addNotes\("((?:[^"\\]|\\.)*)"\)/g)]
  .map((m) => JSON.parse(`"${m[1]}"`));
if (NOTES.length !== 15) throw new Error(`expected 15 notes, got ${NOTES.length}`);

const F = { regular: "Pretendard", medium: "Pretendard Medium", semibold: "Pretendard SemiBold" };   // 굵게 = regular + bold
const C = {
  blue: "2459DF", navy: "10213D", light: "EEF4FF", bg: "FFFFFF", canvas: "F6F8FC",
  band: "1D4ED8", navOff: "D6E2FF", navSep: "5C80E6",   // 상단 파란 띠 · 꺼진 목차 글자 · 구분선
  frame: "C3CEDF", rule: "D7DFEA",
  teal: "00796B", tealBg: "E7F4F1",          // 주요 개선
  amber: "9A5800", amberBg: "FBF2E4",        // 손실 · 주의
  muted: "5B6B85", base: "9AA9C2",
  onDark: "FFFFFF", onDarkSoft: "C7D6F5",
};
const R_CARD = 0.14, R_BADGE = 0.07;
const PROJECT = "역할 분리형 멀티에이전트 기반 장애 근본 원인 분석";
const THEME = {
  name: "RCA 24", headFontFace: F.regular, bodyFontFace: F.regular,
  colors: { dk1: C.navy, lt1: C.bg, dk2: "1B2F55", lt2: C.canvas, accent1: C.blue, accent2: C.teal, accent3: C.amber,
            accent4: C.base, accent5: C.frame, accent6: C.band, hlink: C.blue, folHlink: "5B4BA8" },
};
const W = 13.333, H = 7.5, X0 = 0.6, CW = W - 2 * X0, XR = W - X0;
const BAND = 0.62, BB = 0.31, RULE_Y = 1.56, CT = 1.85;   // 위 띠(8.3%) · 아래 띠(위의 절반) · 제목 구분선 · 근거 영역 시작
const CB = H - BB - 0.2;                                     // 근거 영역 끝 (아래 띠 위 여백)
const PARTS = ["연구 배경", "시스템 설계", "실험 결과", "사례 및 구현", "논의 및 결론"];
const AR = { khu: 1749 / 424, claude: 3433 / 750, openai: 848 / 228 };   // 로고 가로세로비 (원본 그대로)

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = PROJECT;
pres.author = "손수민";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.defineSlideMaster({ title: "DARK", background: { path: path.join(ASSETS, "grad_cover.png") }, objects: [] });
const BOTTOM = { rect: { x: 0, y: H - BB, w: W, h: BB, fill: { color: C.band }, line: { type: "none" } } };
pres.defineSlideMaster({ title: "PLAIN", background: { color: C.bg }, objects: [BOTTOM] });
pres.defineSlideMaster({
  title: "CONTENT", background: { color: C.bg },
  objects: [
    { rect: { x: 0, y: 0, w: W, h: BAND, fill: { color: C.band }, line: { type: "none" } } },
    BOTTOM,
    { placeholder: { options: { name: "title", type: "title", x: X0, y: 0.86, w: CW, h: 0.56, fontFace: F.regular, bold: true,
                                fontSize: 36, color: C.navy, align: "left", valign: "middle", margin: 0 }, text: "" } },
  ],
});

// ---------- 공통 요소 ----------
function text(slide, str, o) {
  slide.addText(str, Object.assign({ isTextBox: true, margin: 0, fontFace: F.regular, color: C.navy, valign: "top" }, o));
}
function line(slide, x, y, w, h, color = C.rule, width = 1, o = {}) {
  slide.addShape(pres.shapes.LINE, Object.assign({ x, y, w, h, line: { color, width } }, o));
}
function arrow(slide, x, y, w, h, color = C.blue, width = 1.75, o = {}) {
  const { line: lineOpt, ...rest } = o;
  slide.addShape(pres.shapes.LINE, Object.assign({ x, y, w, h }, rest,
    { line: Object.assign({ color, width, endArrowType: "triangle" }, lineOpt || {}) }));
}
function rect(slide, x, y, w, h, o = {}) {
  slide.addShape(pres.shapes.RECTANGLE, Object.assign({ x, y, w, h, fill: { color: C.bg }, line: { color: C.frame, width: 1 } }, o));
}
function round(slide, x, y, w, h, o = {}, r = R_CARD) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, Object.assign({ x, y, w, h, rectRadius: r, fill: { color: C.bg },
                                                                line: { color: C.frame, width: 1 } }, o));
}
function card(slide, x, y, w, h, { strong = null, fill = null } = {}) {
  round(slide, x, y, w, h, { fill: { color: fill || C.bg }, line: strong ? { color: strong, width: 1.75 } : { color: C.frame, width: 1 } });
}
function badge(slide, str, x, y, w, h, { tone = "neutral", solid = false, size = 16 } = {}) {
  const col = { teal: C.teal, amber: C.amber, blue: C.blue, neutral: C.muted }[tone];
  const bg = { teal: C.tealBg, amber: C.amberBg, blue: C.light, neutral: C.bg }[tone];
  round(slide, x, y, w, h, { fill: { color: solid ? col : bg }, line: { color: tone === "neutral" ? C.frame : col, width: 1 } }, R_BADGE);
  text(slide, str, { x, y, w, h, fontFace: F.semibold, fontSize: size, color: solid ? C.bg : (tone === "neutral" ? C.navy : col),
                     align: "center", valign: "middle", wrap: false });
}
const ICON_ALT = { wave: "감지", branch: "분류", search: "검증", check: "승인", cross: "반려", chart: "결과", alert: "배경", flow: "설계", monitor: "구현", flag: "결론" };
function icon(slide, name, x, y, size, color = "blue") {
  slide.addImage({ path: ICON(name, color), x, y, w: size, h: size, objectName: `아이콘 ${name}`, altText: `${ICON_ALT[name] || name} 아이콘` });
}
// 경희대 공식 시그니처(좌우 조합 · 국문). 파란 띠와 그라데이션 위에서는 작은 흰 바탕 위에 둔다.
function khu(slide, mode) {
  const spec = { band: { x: 0.3, y: 0.155, h: 0.31, pad: 0.11 }, white: { x: X0, y: 0.32, h: 0.34, pad: 0 },
                 dark: { x: X0, y: 0.48, h: 0.36, pad: 0.13 } }[mode];
  const w = spec.h * AR.khu;
  if (spec.pad) round(slide, spec.x - spec.pad, spec.y - spec.pad * 0.75, w + 2 * spec.pad, spec.h + 1.5 * spec.pad,
                      { fill: { color: C.bg }, line: { type: "none" }, objectName: "경희대 로고 바탕" }, R_BADGE);
  slide.addImage({ path: LOGO("khu_signature"), x: spec.x, y: spec.y, w, h: spec.h, objectName: "경희대학교 로고", altText: "경희대학교" });
}
// 과목명: 모든 장 오른쪽 위 (경희대 로고와 같은 높이)
const COURSE = "졸업프로젝트 최종 발표";
function course(slide, mode, label = COURSE, size = mode === "band" ? 13 : 14) {
  const spec = { band: { x: W - 0.3 - 3.0, y: 0.1, h: 0.42, color: C.navOff }, white: { x: XR - 3.0, y: 0.3, h: 0.38, color: C.muted },
                 dark: { x: XR - 3.0, y: 0.45, h: 0.42, color: C.onDarkSoft } }[mode];
  text(slide, label, { x: spec.x, y: spec.y, w: 3.0, h: spec.h, fontFace: F.medium, fontSize: size, color: spec.color, align: "right",
                       valign: "middle", objectName: "과목명" });
}
// 모델 표기: [회사 로고] 모델명. vendor = "claude" | "openai". 너비(인치)를 돌려준다.
const TW14 = { "Haiku 5.5": 0.82, "Sonnet 5.5": 0.95, "GPT-6.1 Sol": 1.03, "Opus 5.5 단독": 1.17 };   // Pretendard 14pt 실측
function textWidth(str, size) {
  if (TW14[str]) return TW14[str] * size / 14;
  return [...str].reduce((a, ch) => a + (/[가-힣]/.test(ch) ? 0.93 : /[A-Z]/.test(ch) ? 0.64 : /[a-z0-9]/.test(ch) ? 0.55 : 0.3), 0) * size / 72;
}
function logoWidth(vendor, h) { return vendor === "claude" && !USE_CLAUDE_LOGO ? textWidth("Claude", h * 72 / 0.17 * 0.85) : h * AR[vendor]; }
function vendorLogo(slide, vendor, x, y, h) {
  if (vendor === "claude" && !USE_CLAUDE_LOGO) {
    text(slide, "Claude", { x, y: y - 0.04, w: logoWidth(vendor, h) + 0.05, h: h + 0.08, fontFace: F.semibold, fontSize: h * 72 / 0.17 * 0.85, valign: "middle" });
    return;
  }
  slide.addImage({ path: LOGO(`${vendor}_wordmark`), x, y, w: h * AR[vendor], h, objectName: vendor === "claude" ? "Claude 로고" : "OpenAI 로고",
                   altText: vendor === "claude" ? "Claude" : "OpenAI" });
}
function modelTag(slide, vendor, model, { x, y, rowH = 0.28, size = 14, color = C.muted, logoH = null, center = null, bold = false }) {
  const lh = logoH || (vendor === "claude" ? 0.16 : 0.145), gap = 0.08;
  const lw = logoWidth(vendor, lh), tw = textWidth(model, size) + 0.06;
  const x0 = center !== null ? center - (lw + gap + tw) / 2 : x;
  vendorLogo(slide, vendor, x0, y + (rowH - lh) / 2 + (vendor === "openai" ? 0.012 : 0), lh);
  text(slide, model, { x: x0 + lw + gap, y, w: tw + 0.1, h: rowH, fontSize: size, color, valign: "middle", fontFace: bold ? F.semibold : F.regular });
  return lw + gap + tw;
}
// 상단 진행 목차: 다섯 파트 묶음 전체를 슬라이드 가운데에. 현재 파트만 흰색 굵게 + 짧은 밑줄
const SLOT = 1.8, PX = (W - SLOT * PARTS.length) / 2;
function progress(slide, current) {
  PARTS.forEach((name, i) => {
    const x = PX + i * SLOT, on = i === current;
    text(slide, name, { x, y: 0.1, w: SLOT, h: 0.36, fontFace: on ? F.regular : F.medium, bold: on, fontSize: 14, align: "center",
                        valign: "middle", color: on ? C.onDark : C.navOff, objectName: `진행 ${name}` });
    if (on) line(slide, x + SLOT / 2 - 0.24, 0.5, 0.48, 0, C.onDark, 2);
    if (i > 0) line(slide, x, 0.19, 0, 0.18, C.navSep, 0.75);
  });
}
let TOTAL = 0;
// 아래쪽: 2~16장은 얇은 파란 띠 안에 흰 글자, 1 · 17장(그라데이션)은 띠 없이
function footer(slide, page, { dark = false, project = true } = {}) {
  const y = dark ? 6.98 : H - BB, h = dark ? 0.3 : BB;
  if (project) text(slide, PROJECT, { x: X0, y, w: 7.5, h, fontFace: F.medium, fontSize: 12, color: dark ? C.onDarkSoft : C.onDark,
                                      valign: "middle", objectName: "프로젝트명" });
  text(slide, `${page}/${TOTAL}`, { x: XR - 1.2, y, w: 1.2, h, fontFace: F.semibold, fontSize: 12, color: C.onDark, align: "right",
                                    valign: "middle", objectName: "페이지" });
}
const SECTIONS = new Set();
function section(name) { if (!SECTIONS.has(name)) { pres.addSection({ title: name }); SECTIONS.add(name); } }
// 강조 구절: 문자열은 보통 굵기, [문자열, 색]은 SemiBold + 색. 위치는 장마다 근거 옆에 둔다.
const runs = (parts, accent = C.blue) => parts.map((p) => (typeof p === "string" ? { text: p }
  : { text: p[0], options: { fontFace: F.semibold, color: p[1] || accent } }));
function contentSlide(part, title, page) {
  section(PARTS[part]);
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: PARTS[part] });
  khu(s, "band");
  course(s, "band");
  progress(s, part);
  s.addText(title, { placeholder: "title" });
  line(s, X0, RULE_Y, CW, 0, "C9D3E3", 1);
  footer(s, page);
  return s;
}
function notes(s, i, msg, src, extra = "") {
  s.addNotes([NOTES[i], msg && `핵심 메시지: ${msg}`, src && `출처: ${src}`, extra].filter(Boolean).join("\n\n"));
}
function panelTitle(slide, str, x, y, w) {
  text(slide, str, { x, y, w, h: 0.4, fontFace: F.semibold, fontSize: 19, color: C.navy });
}
function chips(slide, list, y = CT) {
  let x = X0;
  list.forEach(([str, w, tone = "neutral"]) => { badge(slide, str, x, y, w, 0.4, { size: 14, tone }); x += w + 0.15; });
}
function bars(extra) {
  return Object.assign({
    barDir: "bar", barGrouping: "clustered", catAxisOrientation: "maxMin",
    catAxisLabelFontFace: "+mn-lt", catAxisLabelFontSize: 18, catAxisLabelColor: C.navy, catAxisLineShow: false,
    valAxisHidden: true, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontFace: "+mn-lt", dataLabelFontSize: 18, dataLabelColor: C.navy,
    showLegend: false, barGapWidthPct: 45,
  }, extra);
}
// 흐름도 노드: 제목(+아이콘) 아래에 설명 줄. 줄은 문자열 또는 { vendor, model }
function node(slide, x, y, w, h, title, rows, { strong = false, ic = null, size = 14 } = {}) {
  card(slide, x, y, w, h, { strong: strong ? C.blue : null, fill: strong ? C.light : null });
  const ty = y + 0.2;
  if (ic) {
    const tw = textWidth(title, 17) + 0.05, isz = 0.3, gap = 0.08;
    const start = x + (w - (isz + gap + tw)) / 2;
    icon(slide, ic, start, ty + 0.02, isz);
    text(slide, title, { x: start + isz + gap, y: ty, w: tw + 0.3, h: 0.36, fontFace: F.semibold, fontSize: 17, color: strong ? C.blue : C.navy });
  } else {
    text(slide, title, { x, y: ty, w, h: 0.36, fontFace: F.semibold, fontSize: 17, color: strong ? C.blue : C.navy, align: "center" });
  }
  rows.forEach((r, i) => {
    const ry = ty + 0.46 + i * 0.28;
    if (typeof r === "string") text(slide, r, { x: x + 0.05, y: ry, w: w - 0.1, h: 0.28, fontSize: size, color: C.muted, align: "center", valign: "middle" });
    else modelTag(slide, r.vendor, r.model, { y: ry, center: x + w / 2, size });
  });
}

const SLIDES = [];
const pageOf = (key) => SLIDES.findIndex((f) => f.key === key) + 1;
function def(key, fn) { fn.key = key; SLIDES.push(fn); }

// ---------- 1. 표지 ----------
def("cover", (page) => {
  section("표지");
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: "표지" });
  khu(s, "dark");
  course(s, "dark", COURSE, 16);
  const x = 0.85;
  text(s, "역할 분리형 멀티에이전트 기반\n장애 근본 원인 분석", { x, y: 2.15, w: 11.5, h: 1.95, fontFace: F.regular, bold: true, fontSize: 50,
                                                    color: C.onDark, lineSpacingMultiple: 1.1, objectName: "제목" });
  text(s, "LLM 진단과 학습 기반 결함 유형 판별의 결합", { x, y: 4.15, w: 11.5, h: 0.5, fontFace: F.medium, fontSize: 24, color: "DCE7FF", objectName: "부제" });
  text(s, "손수민 · 컴퓨터공학과 21학번", { x, y: 5.05, w: 8, h: 0.45, fontFace: F.medium, fontSize: 22, color: C.onDark, objectName: "발표자" });
  text(s, "허의남 교수", { x, y: 5.55, w: 8, h: 0.4, fontSize: 19, color: "DCE7FF", objectName: "지도교수" });
  // 발표자 증명사진: 원본 비율(632 × 804) 그대로, 흰 바탕 카드 위. 아래 끝을 지도교수 줄(5.95)에 맞춘다.
  if (!PUBLIC) {
    const ph = 2.75, pw = ph * 632 / 804, pad = 0.07, px = XR - pw - pad, py = 5.95 - ph;
    round(s, px - pad, py - pad, pw + 2 * pad, ph + 2 * pad, { fill: { color: C.bg }, line: { type: "none" }, objectName: "사진 바탕" }, R_BADGE);
    s.addImage({ path: path.join(ASSETS, "presenter_photo.png"), x: px, y: py, w: pw, h: ph, objectName: "발표자 사진", altText: "발표자 손수민 사진" });
  }
  footer(s, page, { dark: true, project: false });
  notes(s, 0, null, null);
});

// ---------- 2. 목차 ----------
def("toc", (page) => {
  section("목차");
  const s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "목차" });
  khu(s, "white");
  course(s, "white");
  text(s, "목차", { x: X0, y: 0.95, w: CW, h: 0.6, bold: true, fontSize: 36, valign: "middle", objectName: "제목" });
  const starts = ["intro", "design", "results", "case", "transfer"].map(pageOf);
  const icons = ["alert", "flow", "chart", "monitor", "flag"];
  const y0 = 1.95, rh = 0.88;
  line(s, X0, y0, CW, 0, C.frame, 0.75);
  PARTS.forEach((name, i) => {
    const y = y0 + i * rh;
    text(s, String(i + 1).padStart(2, "0"), { x: X0 + 0.15, y, w: 0.9, h: rh, fontFace: F.semibold, fontSize: 24, color: C.blue, valign: "middle" });
    icon(s, icons[i], X0 + 1.2, y + rh / 2 - 0.2, 0.4);
    text(s, name, { x: X0 + 1.85, y, w: 7.0, h: rh, fontFace: F.medium, fontSize: 26, valign: "middle" });
    text(s, String(starts[i]).padStart(2, "0"), { x: XR - 1.6, y, w: 1.45, h: rh, fontFace: F.medium, fontSize: 22, color: C.muted,
                                                  align: "right", valign: "middle" });
    line(s, X0, y + rh, CW, 0, C.frame, 0.75);
  });
  footer(s, page);
  s.addNotes("발표는 연구 배경, 시스템 설계, 실험 결과, 사례 및 구현, 논의 및 결론 순서로 진행합니다. 핵심 결과는 14쪽의 단계별 진단 성능입니다.");
});

// ---------- 03. 어느 서비스가 원인인가? (도입 사례, 정답은 20장) ----------
def("intro", (page) => {
  const s = contentSlide(0, "어느 서비스가 원인인가?", page);
  text(s, [{ text: "re1-ss-0051", options: { fontFace: F.semibold } }, { text: "  ·  Sock Shop  ·  실행 기록에 남은 두 단서", options: { color: C.muted } }],
    { x: X0, y: CT, w: CW, h: 0.4, fontSize: 18 });
  const ax = 1.3, aw = 10.9, ay = 3.5, max = 150, px = (t) => ax + aw * t / max;
  line(s, ax, ay, aw, 0, C.muted, 1.5);
  [0, 30, 60, 90, 120, 150].forEach((t) => {
    line(s, px(t), ay - 0.06, 0, 0.12, C.muted, 1);
    if (t) text(s, `${t}초`, { x: px(t) - 0.4, y: ay + 0.12, w: 0.8, h: 0.26, fontSize: 12, color: C.muted, align: "center" });
  });
  text(s, "주입 뒤 경과 시간", { x: XR - 2.3, y: ay + 0.42, w: 2.3, h: 0.26, fontSize: 12, color: C.muted, align: "right" });
  line(s, px(0), ay - 0.75, 0, 0.75, C.navy, 2);
  text(s, "장애 주입", { x: px(0) - 0.6, y: ay - 1.08, w: 1.2, h: 0.3, fontSize: 14, fontFace: F.semibold, align: "center" });
  const cy = 4.35, cw = 5.6, ch = 1.55;
  [{ t: 2, n: "①", svc: "carts", role: "장바구니 서비스", what: "CPU · 메모리가 먼저 변함", when: "주입 +2초, 그 뒤 지연 상승", x: X0 },
   { t: 129, n: "②", svc: "queue-master", role: "주문 메시지 처리 서비스", what: "CPU가 계단처럼 뚜렷하게 상승", when: "주입 +129초", x: XR - cw }].forEach((c) => {
    const mx = px(c.t);
    s.addShape(pres.shapes.OVAL, { x: mx - 0.11, y: ay - 0.11, w: 0.22, h: 0.22, fill: { color: C.blue }, line: { color: C.bg, width: 1.5 } });
    line(s, mx, ay + 0.11, 0, cy - ay - 0.11, C.blue, 1.25, { line: { color: C.blue, width: 1.25, dashType: "dash" } });
    card(s, c.x, cy, cw, ch);
    text(s, [{ text: `단서 ${c.n}  `, options: { color: C.blue } }, { text: c.svc }, { text: `  ·  ${c.role}`, options: { fontFace: F.regular, fontSize: 15, color: C.muted } }], { x: c.x + 0.3, y: cy + 0.22, w: cw - 0.6, h: 0.4, fontFace: F.semibold, fontSize: 20 });
    text(s, c.what, { x: c.x + 0.3, y: cy + 0.7, w: cw - 0.6, h: 0.36, fontSize: 17 });
    text(s, c.when, { x: c.x + 0.3, y: cy + 1.08, w: cw - 0.6, h: 0.32, fontSize: 14, color: C.muted });
  });
  text(s, "CPU가 크게 오른 서비스가 실제 원인일까?", { x: X0, y: 6.2, w: 9.0, h: 0.5, fontFace: F.semibold, fontSize: 24, valign: "middle", objectName: "질문" });
  text(s, "정답은 20장", { x: XR - 2.5, y: 6.2, w: 2.5, h: 0.5, fontSize: 15, color: C.muted, align: "right", valign: "middle" });
  s.addNotes("실제 사례 하나로 시작하겠습니다. Sock Shop의 re1-ss-0051 장애에서 단서가 두 개 있었습니다. queue-master에서는 CPU가 계단처럼 뚜렷하게 올랐고, carts에서는 그보다 훨씬 이른 주입 2초 뒤에 CPU와 메모리가 먼저 변했습니다. 눈에 띄는 CPU 상승을 원인으로 볼지, 먼저 변한 서비스를 원인으로 볼지가 이 발표의 출발점입니다. 정답은 20장에서 공개합니다.\n\n출처: 최종보고서 6.7절 · 표 10 (사례 re1-ss-0051). 시계열 그림이 아니라 보고서에 기록된 시점(+2초, +129초)을 타임라인으로 옮긴 것이다.");
});

// ---------- 04. 장애 대응의 두 질문 ----------
def("background", (page) => {
  const s = contentSlide(0, "장애 대응의 두 질문", page);
  const msg = "조치를 정하려면 원인 서비스와 결함 유형을 함께 알아야 한다";
  text(s, runs([["근본 원인 분석(RCA)", C.navy], "  장애를 일으킨 서비스와 결함의 종류를 찾는 일"]), { x: X0, y: CT, w: CW, h: 0.4, fontSize: 18, color: C.muted });
  const top = CT + 0.6, iw = 5.6, ih = iw * 520 / 888, ix = X0 + 0.12, iy = top + 0.12, fr = X0 + iw + 0.24;
  round(s, X0, top, iw + 0.24, ih + 0.24, { fill: { color: C.navy }, line: { color: C.frame, width: 1 } });
  s.addImage({ path: path.join(ASSETS, "anomaly_order.png"), x: ix, y: iy, w: iw, h: ih, objectName: "이상 발생 순서 화면",
               altText: "서비스별 이상 발생 순서 화면 (Sock Shop re1-ss-0030)" });
  text(s, "운영자 화면 예 · 서비스별 이상 발생 순서 (Sock Shop re1-ss-0030)", { x: X0, y: top + ih + 0.4, w: iw + 0.3, h: 0.3, fontSize: 14, color: C.muted });
  const cx = 7.0, cw = XR - cx, ch = 1.75, gap = 0.25;
  [["어느 서비스에서?", "원인 서비스 식별", "user 서비스"], ["어떤 결함이?", "결함 유형 분류", "디스크 과부하"]].forEach(([q, term, a], i) => {
    const y = top + i * (ch + gap);
    card(s, cx, y, cw, ch);
    text(s, q, { x: cx + 0.35, y: y + 0.26, w: cw - 2.6, h: 0.42, fontFace: F.semibold, fontSize: 22 });
    badge(s, term, cx + cw - 2.15, y + 0.27, 1.85, 0.4, { tone: "blue", size: 14 });
    text(s, [{ text: "예  ", options: { fontSize: 14, color: C.muted } }, { text: a, options: { fontFace: F.semibold, fontSize: 34, color: i ? C.blue : C.navy } }],
      { x: cx + 0.35, y: y + 0.82, w: cw - 0.7, h: 0.7, valign: "middle" });
  });
  arrow(s, fr, iy + ih * 0.377, cx - fr, 0, C.blue, 1.75);   // 화면의 원인 행(user) → 첫 카드
  notes(s, 1, msg, "최종보고서 1장 · 그림 3 (데스크톱 앱 장애 분석 화면)",
    "참고: 이 장에서 '원인 서비스 식별'(어느 서비스에서?)과 '결함 유형 분류'(어떤 결함이?)라는 두 과제를 처음 정의한다. 두 답을 모두 맞힌 비율이 이후의 주 지표인 동시 정답률이다(13장). 화면에서 뺀 설명: 화면 예시(re1-ss-0030)처럼 증상이 먼저 드러난 서비스가 원인이 아닐 수 있어 원인 서비스 식별이 어렵다. 예시는 03장과 다른 사례이며, 03장의 정답은 20장에서 공개한다.");
});

// ---------- 05. 벤치마크 · RCAEval RE1 ----------
def("bench", (page) => {
  const s = contentSlide(0, "벤치마크 · RCAEval RE1", page);
  const lab = (t, y) => text(s, t, { x: X0, y, w: 1.5, h: 0.5, fontFace: F.semibold, fontSize: 16, color: C.muted, valign: "middle" });
  const box = (t, x, y, w, o = {}) => { round(s, x, y, w, 0.5, { fill: { color: o.fill || C.bg }, line: { color: o.line || C.frame, width: 1 } }, R_BADGE);
    text(s, t, { x, y, w, h: 0.5, fontFace: F.medium, fontSize: 16, align: "center", valign: "middle", color: o.color || C.navy }); };
  lab("시스템 3개", CT);
  ["Online Boutique", "Sock Shop", "Train Ticket"].forEach((t, i) => box(t, X0 + 1.5 + i * 2.25, CT, 2.1, { fill: C.light, line: "B9CBF5" }));
  text(s, "시스템마다 서비스 5개에 결함 주입", { x: X0 + 1.5 + 3 * 2.25 + 0.1, y: CT, w: 3.7, h: 0.5, fontSize: 14, color: C.muted, valign: "middle" });
  lab("결함 유형 5종", CT + 0.7);
  ["CPU 과부하", "메모리 과다", "디스크 과부하", "네트워크 지연", "패킷 손실"].forEach((t, i) => box(t, X0 + 1.5 + i * 2.13, CT + 0.7, 2.0));
  // 입력 → 진단 → 채점
  const fy = 3.5, fh = 1.45, fw = 3.45, fg = (CW - 3 * fw) / 2;
  [["chart", "입력", "서비스 시계열 지표만", "로그 · 트레이스 없음"], ["search", "진단", "원인 서비스 · 결함 유형 · 장애 시각", "본 시스템이 예측"],
   ["check", "채점", "벤치마크의 주입 기록", "주입 서비스 · 시각 · 결함 유형 = 정답"]].forEach(([ic, t, a, b], i) => {
    const x = X0 + i * (fw + fg);
    card(s, x, fy, fw, fh, { strong: i === 2 ? C.blue : null, fill: i === 2 ? C.light : null });
    icon(s, ic, x + 0.28, fy + 0.26, 0.36);
    text(s, t, { x: x + 0.75, y: fy + 0.22, w: fw - 0.9, h: 0.42, fontFace: F.semibold, fontSize: 18, color: i === 2 ? C.blue : C.navy });
    text(s, a, { x: x + 0.28, y: fy + 0.72, w: fw - 0.45, h: 0.34, fontSize: 15 });
    text(s, b, { x: x + 0.28, y: fy + 1.04, w: fw - 0.45, h: 0.3, fontSize: 13, color: C.muted });
    if (i < 2) arrow(s, x + fw, fy + fh / 2, fg, 0, C.blue, 1.75);
  });
  // 평가 범위: 375 → 373
  const ry = 5.55;
  text(s, "평가 범위", { x: X0, y: ry, w: 1.5, h: 0.75, fontFace: F.semibold, fontSize: 16, color: C.muted, valign: "middle" });
  text(s, [{ text: "원본 " , options: { fontSize: 16, color: C.muted } }, { text: "375건", options: { fontFace: F.semibold, fontSize: 28 } }],
    { x: X0 + 1.5, y: ry, w: 2.3, h: 0.75, valign: "middle" });
  arrow(s, X0 + 3.75, ry + 0.38, 0.5, 0, C.muted, 1.5);
  text(s, [{ text: "기록 이상 2건 제외", options: { fontFace: F.semibold, color: C.amber } }, { text: "  장애 구간 없음 · 주입 시각 오류", options: { color: C.muted, fontSize: 13 } }],
    { x: X0 + 4.4, y: ry, w: 4.6, h: 0.75, fontSize: 16, valign: "middle" });
  arrow(s, X0 + 8.95, ry + 0.38, 0.5, 0, C.muted, 1.5);
  text(s, [{ text: "평가 ", options: { fontSize: 16, color: C.muted } }, { text: "373건", options: { fontFace: F.semibold, fontSize: 28, color: C.blue } }],
    { x: X0 + 9.6, y: ry, w: 2.5, h: 0.75, valign: "middle" });
  s.addNotes("검증에 쓴 데이터는 공개 벤치마크 RCAEval의 RE1입니다. Online Boutique, Sock Shop, Train Ticket 세 마이크로서비스 시스템에서 시스템마다 서비스 5개에 CPU 과부하, 메모리 과다, 디스크 과부하, 네트워크 지연, 패킷 손실 다섯 종류의 결함을 주입했습니다. 입력은 서비스 시계열 지표뿐이고, 정답은 벤치마크에 기록된 주입 서비스 · 시각 · 결함 유형입니다. 원본 375건 중 기록에 이상이 있는 2건을 빼고 373건으로 평가했습니다.\n\n출처: 최종보고서 3.1 · 3.2절 | RCAEval 1.11.0 RE1. 제외 2건은 re1-ob-0025, re1-ob-0095(장애 구간이 비었거나 주입 시각이 잘못됨). 원본 폴더 이름에 정답이 들어 있어 정답을 분리한 과제 폴더만 에이전트에 제공했다.");
});

// ---------- 06. 선행 연구의 접근 ----------
def("related", (page) => {
  const s = contentSlide(0, "선행 연구의 접근", page);
  const g = 0.3, cw = (CW - 2 * g) / 3, cy = CT, ch = 2.45;
  const sem = (t, c) => ({ text: t, options: { fontFace: F.semibold, color: c } });
  const cols = [
    ["통계 기반 RCA", "BARO · NSigma", [{ text: "지표 변화로 원인 서비스 후보를 순위화", options: { breakLine: true } }, sem("결함 유형은 판별하지 않음", C.amber)]],
    ["단일 LLM RCA", "Luo 등 (같은 RE1)", [{ text: "같은 RE1에서 도구 구성별로 " }, sem("서비스 식별 · 결함 유형 정확도를 비교", C.blue)]],
    ["멀티에이전트 RCA", "mABC · Bi 등", [{ text: "mABC: 역할별 에이전트와 투표로 원인 결정", options: { breakLine: true } },
                                          { text: "Bi 등: " }, sem("단순한 에이전트가 역할 기반 설계를 앞선 사례", C.blue)]],
  ];
  cols.forEach(([name, rep, body], i) => {
    const x = X0 + i * (cw + g);
    card(s, x, cy, cw, ch);
    text(s, name, { x: x + 0.3, y: cy + 0.24, w: cw - 0.6, h: 0.42, fontFace: F.semibold, fontSize: 20 });
    text(s, rep, { x: x + 0.3, y: cy + 0.68, w: cw - 0.6, h: 0.32, fontSize: 15, color: C.muted });
    line(s, x + 0.3, cy + 1.1, cw - 0.6, 0, C.rule, 0.75);
    text(s, body, { x: x + 0.3, y: cy + 1.22, w: cw - 0.6, h: 1.1, fontSize: 16, lineSpacingMultiple: 1.1 });
  });
  // 두 연결점: 단일 LLM(과 통계 기반) → 연결점 1, 멀티에이전트 → 연결점 2
  const ly = cy + ch + 0.5, lh = 1.65;
  const links = [
    [X0, 2 * cw + g, "도구 구성 변경에 따라 서비스 식별은 하락하고 유형 분류는 상승한 사례", "→ 이 연구: 두 과제를 따로 측정하고, 둘 다 맞힌 비율로 평가"],
    [X0 + 2 * (cw + g), cw, "역할을 늘렸을 때 실제 개선을 확인해야 함", "→ 이 연구: 단계별로 효과를 측정"],
  ];
  links.forEach(([x, w, claim, ours], i) => {
    card(s, x, ly, w, lh, { strong: C.blue, fill: C.light });
    text(s, `연결점 ${i + 1}`, { x: x + 0.3, y: ly + 0.18, w: 2, h: 0.3, fontFace: F.semibold, fontSize: 13, color: C.blue });
    text(s, claim, { x: x + 0.3, y: ly + 0.48, w: w - 0.6, h: 0.66, fontFace: F.semibold, fontSize: 18, lineSpacingMultiple: 1.05,
                     valign: "middle" });
    text(s, ours, { x: x + 0.3, y: ly + 1.18, w: w - 0.6, h: 0.32, fontSize: 15, color: C.muted, valign: "middle" });
  });
  [[0, 0], [1, 0], [2, 1]].forEach(([c]) => arrow(s, X0 + c * (cw + g) + cw / 2, cy + ch, 0, ly - cy - ch, C.blue, 1.5));
  s.addNotes("선행 연구는 세 갈래로 나눠 보았습니다. 통계 기반 기법인 BARO와 NSigma는 지표 변화로 원인 서비스 후보를 순위화하지만 결함 유형은 판별하지 않습니다. 단일 LLM 연구인 Luo 등은 같은 RE1에서 도구 구성을 바꾸면 서비스 식별과 결함 유형 정확도가 서로 다르게 움직인다고 보고했습니다. 그래서 이 연구는 두 과제를 따로 측정하고, 둘 다 맞힌 비율을 주 지표로 씁니다. 멀티에이전트 쪽에서는 mABC가 역할별 에이전트와 투표를 제안했지만, Bi 등의 비교에서는 단순한 에이전트가 여러 역할 기반 설계를 앞선 사례가 있었습니다. 그래서 이 연구의 질문은 '역할을 나누는가'가 아니라 '어떤 역할을 나눴을 때 실제로 성능이 오르는가'이고, 단계별로 효과를 측정합니다.\n\n출처: 최종보고서 2장 | BARO [7], ε-Diagnosis [8], NSigma(RCAEval [6]), mABC [4], Bi 등 [13], Luo 등 [14]. Luo 등은 Qwen3.7-Plus의 도구 구성 L0(원인 서비스 0.85 · 결함 유형 0.41)과 L1+L2+L3(0.78 · 0.49)를 보고했다. 연구마다 벤치마크 · 지표가 달라 점수를 한 순위표로 비교하지 않았다.");
});

// ---------- 4. 단일 LLM의 한계 ----------
def("llm", (page) => {
  const s = contentSlide(0, "단일 LLM의 한계", page);
  const msg = "Haiku는 원인 서비스를 85.5% 맞혔지만, 디스크 과부하 · 패킷 손실은 한 건도 맞히지 못했다";
  const cw = 3.75, bottom = 6.45;
  text(s, "Claude Haiku 단독 · 첫 진단", { x: X0, y: CT, w: cw, h: 0.36, fontFace: F.semibold, fontSize: 16, color: C.muted });
  const c1y = CT + 0.5;
  card(s, X0, c1y, cw, 2.35, { strong: C.blue, fill: C.light });
  text(s, "85.5%", { x: X0 + 0.3, y: c1y + 0.32, w: cw - 0.6, h: 1.1, fontFace: F.semibold, fontSize: 60, color: C.blue });
  text(s, "원인 서비스 정확도", { x: X0 + 0.3, y: c1y + 1.55, w: cw - 0.6, h: 0.4, fontFace: F.medium, fontSize: 20 });
  const c2y = c1y + 2.6;
  card(s, X0, c2y, cw, bottom - c2y);
  text(s, "51.7%", { x: X0 + 0.3, y: c2y + 0.2, w: cw - 0.6, h: 0.7, fontFace: F.semibold, fontSize: 36, color: C.amber });
  text(s, "결함 유형 정확도", { x: X0 + 0.3, y: c2y + 0.92, w: cw - 0.6, h: 0.36, fontSize: 17, color: C.muted });
  const px = 4.75, pw = XR - px, py = CT, ph = bottom - CT;
  card(s, px, py, pw, ph);
  panelTitle(s, "결함 유형별 정확도", px + 0.3, py + 0.24, 4);
  const chx = px + 0.15, chy = py + 0.8, chw = pw - 0.3, chh = 3.2;
  s.addChart(pres.charts.BAR, [{
    name: "Haiku 단독", labels: ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"],
    values: [96, 97, 0, 65, 0] }],
    bars({ x: chx, y: chy, w: chw, h: chh, layout: { x: 0, y: 0, w: 1, h: 1 }, chartColors: [C.base], valAxisMinVal: 0, valAxisMaxVal: 110,
           dataLabelFormatCode: '0"%"', objectName: "유형별 정확도 차트" }));
  [2, 4].forEach((i) => badge(s, "정답 0건", px + 3.0, chy + chh * (i + 0.5) / 5 - 0.2, 1.3, 0.4, { tone: "amber", size: 15 }));
  text(s, "RE1 373건 · 주입 시각 비공개 · 괄호는 유형별 사례 수", { x: px + 0.3, y: py + ph - 0.45, w: pw - 0.6, h: 0.3, fontSize: 14, color: C.muted });
  notes(s, 2, msg, "최종보고서 표 6 · 그림 5 | RE1 373건, 주입 시각 비공개 조건, 1회 실행",
    "참고: '정답 0건'은 디스크 과부하 75건 · 패킷 손실 74건 가운데 맞힌 사례가 0건이라는 뜻이다.");
});

// ---------- 08. 역할을 나눈 이유 ----------
def("why", (page) => {
  const s = contentSlide(0, "역할을 나눈 이유", page);
  chips(s, [["예비 실험 30건 · 설계 근거 (이 30건도 전체 373건 평가에 포함)", 5.6]]);
  const ow = 6.15, dw = 4.95, dx = XR - dw, hy = CT + 0.65;
  text(s, "예비 실험에서 관찰한 오류", { x: X0, y: hy, w: ow, h: 0.34, fontFace: F.semibold, fontSize: 15, color: C.muted });
  text(s, "그에 대응한 설계", { x: dx, y: hy, w: dw, h: 0.34, fontFace: F.semibold, fontSize: 15, color: C.blue });
  // 1 · 2번이 중심, 3번(관문)은 보조 행으로 작게
  const rows = [
    [[["Opus · Haiku 모두", null, true], ["디스크 과부하 0/6", C.amber], [" · "], ["패킷 손실 0/6", C.amber]], "유형 판별을 랜덤 포레스트에 맡김", 1.3, true],
    [[["독립 검증이 Haiku 오답 "], ["3건을 고쳤지만,", C.teal, true], ["두 유형의 오답은 "], ["해결하지 못함", C.amber]], "진단 검토와 유형 판별을 분리", 1.3, true],
    [[["최고 분류 확률 0.9 미만 또는 Haiku 의문 표시 → 후속 판단"]], "규칙 관문 → Supervisor가 검증 여부 결정", 0.85, false],
  ];
  let y = hy + 0.45;
  rows.forEach(([obs, des, rh, main], i) => {
    card(s, X0, y, ow, rh);
    text(s, String(i + 1), { x: X0 + 0.25, y, w: 0.4, h: rh, fontFace: F.semibold, fontSize: main ? 22 : 17, color: C.muted, valign: "middle" });
    text(s, obs.map(([t, c, br]) => ({ text: t, options: Object.assign(c ? { fontFace: F.semibold, color: c } : {}, br ? { breakLine: true } : {}) })),
      { x: X0 + 0.75, y, w: ow - 0.95, h: rh, fontSize: main ? 18 : 15, color: main ? C.navy : C.muted, valign: "middle", lineSpacingMultiple: 1.1 });
    arrow(s, X0 + ow + 0.08, y + rh / 2, dx - X0 - ow - 0.16, 0, main ? C.blue : C.base, main ? 1.75 : 1.25);
    if (main) card(s, dx, y, dw, rh, { strong: C.blue, fill: C.light });
    else card(s, dx, y, dw, rh);
    text(s, des, { x: dx + 0.3, y, w: dw - 0.5, h: rh, fontFace: F.semibold, fontSize: main ? 20 : 16, color: main ? C.blue : C.navy, valign: "middle" });
    y += rh + 0.2;
  });
  s.addNotes("역할을 나눈 근거는 예비 실험 30건에서 관찰한 오류입니다. 이 30건은 설계 근거로 먼저 썼고, 전체 373건 평가에도 포함돼 있습니다. 첫째, Opus와 Haiku 모두 디스크 과부하와 패킷 손실을 각각 6건 중 한 건도 맞히지 못했습니다. 그래서 결함 유형 판별은 LLM이 아니라 랜덤 포레스트 분류기에 맡겼습니다. 둘째, 다른 회사 모델이 진단을 재검토하게 하자 Haiku의 오답 3건을 고쳤지만, 두 유형의 오답은 해결하지 못했습니다. 그래서 진단 검토와 유형 판별을 별도 역할로 분리했습니다. 셋째, 분류 확률과 의문 표시로 추가 확인이 필요한 사례를 가려낼 수 있어, 규칙 관문을 두고 필요한 사례에만 추가 검증을 붙였습니다. 멀티에이전트가 필수라는 주장이 아니라, 관찰한 오류에 맞춰 역할을 배치했다는 점을 강조합니다.\n\n출처: 최종보고서 4장 · 표 1 · 3.3절 · 5.4절 | 예비 실험 30건(보고서의 시험 30건). 결함 유형 정확도 Opus 0.60 · Haiku 0.53, 독립 검증은 Haiku 진단 8건을 기각해 3건 정정(기존 정답 변경 없음). 정답 서비스 · 시각을 입력으로 받은 분류기는 교차검증 94%.\n\n화면에서 뺀 산식: 3번의 관문 기준은 설계용 실행 기록 120건(개발용 30건 × Supervisor 3회 + 예비 30건 × 1회)에서 정했다. 예비 30건과 개발용 30건은 eval90과 겹치지 않으며, 전체 373건 실험은 이 사례들을 모두 포함한다.");
});

// ---------- 09. 연구 질문 ----------
def("rq", (page) => {
  const s = contentSlide(0, "연구 질문", page);
  const qs = [["어느 단계에서 성능이 올랐나?", "단계별 비교"],
              ["Opus + 동일 분류기 대비 정확도와 API 비용은?", "같은 90건 구성 비교"],
              ["학습에 없던 시스템에서 결함 유형을 얼마나 맞히나?", "시스템 간 전이 평가"]];
  const y0 = CT + 0.15, rh = 1.3, ex = 8.85, ew = XR - ex;
  line(s, X0, y0, CW, 0, C.frame, 0.75);
  qs.forEach(([q, e], i) => {
    const y = y0 + i * rh;
    text(s, `Q${i + 1}`, { x: X0 + 0.1, y, w: 0.9, h: rh, fontFace: F.semibold, fontSize: 28, color: C.blue, valign: "middle" });
    text(s, q, { x: X0 + 1.15, y, w: ex - X0 - 1.85, h: rh, fontFace: F.semibold, fontSize: 22, valign: "middle" });
    arrow(s, ex - 0.6, y + rh / 2, 0.45, 0, C.blue, 1.75);
    round(s, ex, y + 0.3, ew, rh - 0.6, { fill: { color: C.light }, line: { color: "B9CBF5", width: 1 } }, R_BADGE);
    text(s, e, { x: ex, y: y + 0.3, w: ew, h: rh - 0.6, fontFace: F.semibold, fontSize: 18, color: C.blue, align: "center", valign: "middle" });
    line(s, X0, y + rh, CW, 0, C.frame, 0.75);
  });
  s.addNotes("이 연구는 세 질문에 답합니다. 첫째, 역할을 나눈 구조에서 어느 단계가 성능을 올렸는가. 같은 실행 기록에서 단계별 답을 뽑아 비교합니다(14 · 15 · 18장). 둘째, 강한 모델을 쓰는 구성과 비교하면 비용이 어떻게 달라지는가. 같은 분류기를 붙인 Opus 구성과 같은 90건에서 비교합니다(17장). 셋째, 결함 유형 분류기가 처음 보는 시스템에서도 작동하는가. 한 시스템을 빼고 학습하는 전이 평가로 답합니다(22장).\n\n출처: 최종보고서 1장 · 6.2 · 6.4 · 6.9절");
});

// ---------- 10. 역할 분리형 RCA 구조 (처리 순서, 모델은 11장) ----------
def("design", (page) => {
  const s = contentSlide(1, "역할 분리형 RCA 구조", page);
  const msg = "진단은 LLM이, 결함 유형 판별은 분류기가 맡고, 관문 조건을 통과하지 못한 사례만 Supervisor가 후속 판단한다";
  const DASH = { color: C.navy, width: 1.25, dashType: "dash" };
  const y1 = 2.2, h = 1.3, my = y1 + h / 2, bot = y1 + h;
  node(s, 0.6, y1, 1.7, h, "장애 감지", ["경보 여부"], { ic: "wave" });
  arrow(s, 2.3, my, 1.45, 0);
  text(s, "경보", { x: 2.3, y: my - 0.42, w: 1.45, h: 0.32, fontSize: 15, color: C.blue, align: "center", fontFace: F.medium });
  text(s, "운영자가\n분석 시작", { x: 2.3, y: my + 0.08, w: 1.45, h: 0.5, fontSize: 13, color: C.blue, align: "center", lineSpacingMultiple: 1.0 });
  const dx = 3.75, dw = 1.95, dc = dx + dw / 2;
  node(s, dx, y1, dw, h, "원인 진단", ["원인 서비스 · 시각"]);
  arrow(s, dx + dw, my, 0.3, 0);
  node(s, 6.0, y1, 2.05, h, "결함 유형 분류", ["결함 유형 · 유형별 확률"], { strong: true, ic: "branch" });
  arrow(s, 8.05, my, 0.3, 0);
  const gx = 8.35, gw = 1.95, gc = gx + gw / 2, ox = 11.25;
  node(s, gx, y1, gw, h, "규칙 관문", ["최고 결함 유형 확률 ≥ 0.9", "Haiku 의문 표시 없음"], { size: 12 });
  arrow(s, gx + gw, my, ox - gx - gw, 0);
  text(s, "추가 검증\n생략", { x: gx + gw, y: my - 0.62, w: ox - gx - gw, h: 0.56, fontSize: 13, color: C.blue, align: "center",
                              fontFace: F.medium, lineSpacingMultiple: 1.0 });
  node(s, ox, y1, XR - ox, h, "운영자", ["승인 · 반려"], { ic: "check" });
  const oc = ox + (XR - ox) / 2;
  const ry = 3.95, rh = 2.5, rx = dx, rw = XR - dx;
  round(s, rx, ry, rw, rh, { fill: { color: C.canvas }, line: { color: C.frame, width: 1, dashType: "dash" }, objectName: "추가 검증 영역" });
  text(s, "후속 판단 · 필요시 독립 검증", { x: dc + 0.17, y: ry + 0.16, w: 4.5, h: 0.35, fontFace: F.semibold, fontSize: 16, color: C.navy });
  const ny = ry + 0.65, nh = 1.25, sw = 1.95, sx = gc - sw / 2;
  node(s, 6.0, ny, 2.05, nh, "독립 검증", ["근거 재검토 · 대안"], { ic: "search" });
  node(s, sx, ny, sw, nh, "Supervisor", ["검증 요청 · 재진단", "Opus 승급 판단"], { size: 13 });
  s.addShape(pres.shapes.LINE, { x: 8.05, y: ny + nh / 2, w: sx - 8.05, h: 0, line: Object.assign({ beginArrowType: "triangle", endArrowType: "triangle" }, DASH) });
  arrow(s, gc, bot, 0, ny - bot, C.navy, 1.25, { line: { dashType: "dash" } });
  text(s, "관문 미통과", { x: gc + 0.12, y: bot + 0.08, w: 1.4, h: 0.3, fontSize: 14, color: C.navy, fontFace: F.medium });
  const by = ry + rh - 0.32;
  line(s, gc, ny + nh, 0, by - ny - nh, C.navy, 1.25, { line: DASH });
  line(s, dc, by, gc - dc, 0, C.navy, 1.25, { line: DASH });
  arrow(s, dc, bot, 0, by - bot, C.navy, 1.25, { flipV: true, line: { dashType: "dash" } });
  text(s, "재진단 · 승급", { x: dc + 0.12, y: by - 0.38, w: 2.0, h: 0.32, fontSize: 14, color: C.navy });
  line(s, sx + sw, ny + nh / 2, oc - sx - sw, 0, C.navy, 1.25, { line: DASH });
  arrow(s, oc, bot, 0, ny + nh / 2 - bot, C.navy, 1.25, { flipV: true, line: { dashType: "dash" } });
  line(s, X0, 5.5, 0.55, 0, C.blue, 1.75);
  text(s, "기본 경로", { x: X0 + 0.65, y: 5.36, w: 1.6, h: 0.3, fontSize: 14, color: C.muted });
  line(s, X0, 5.9, 0.55, 0, C.navy, 1.25, { line: DASH });
  text(s, "후속 판단 경로", { x: X0 + 0.65, y: 5.76, w: 1.9, h: 0.3, fontSize: 14, color: C.muted });
  notes(s, 3, msg, "최종보고서 그림 1 · 5장",
    "참고: 이 장은 처리 순서만 보여 주고, 각 역할의 구현 모델은 11장 표에서 다룬다. 규칙 관문은 최고 결함 유형 확률이 0.9 이상이고 Haiku 의문 표시가 없을 때 통과해 Supervisor 단계를 건너뛴다. 이 확률은 결함 유형에 대한 값이며 원인 서비스의 정답 확률이 아니다. 관문을 통과하지 못한 사례는 Supervisor가 후속 판단(검증 요청 · 재진단 · Opus 승급 · 종료 · 사람 확인 표시)을 한다. 재진단은 최대 2회, 사례당 비용 상한은 코드로 강제한다.");
});

// ---------- 11. 역할별 판단과 모델 ----------
def("roles", (page) => {
  const s = contentSlide(1, "역할별 판단과 모델", page);
  const B = { pt: 1, color: C.frame };
  const head = (t) => ({ text: t, options: { fontFace: F.semibold, fontSize: 17, color: C.bg, fill: { color: C.navy }, align: "center",
                                              border: [{ pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }, { pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }] } });
  const hl = (i) => (i === 1 || i === 2 ? { fill: { color: C.light } } : {});
  const cell = (t, i, o = {}) => ({ text: t, options: Object.assign({ fontSize: 16, color: C.navy, border: [B, B, B, B] }, hl(i), o) });
  // 종류: 에이전트는 LLM 구성요소만 (최종보고서 5.1절과 같은 구분)
  const KIND = { llm: ["LLM 에이전트", C.blue], ml: ["학습 모델", C.teal], rule: ["코드 규칙", C.muted], human: ["사람", C.amber] };
  const data = [
    ["장애 감지", "ml", "통계 기준 + 랜덤 포레스트", "경보 여부"],
    ["원인 진단", "llm", null, "원인 서비스 후보 · 장애 시작 시각"],
    ["결함 유형 분류", "ml", "랜덤 포레스트", "결함 유형과 유형별 확률"],
    ["규칙 관문", "rule", "코드 (모델 없음)", [{ text: "최고 결함 유형 확률 ≥ 0.9 · Haiku 의문 표시 없음", options: { breakLine: true } }, { text: "→ 추가 검증 생략" }]],
    ["Supervisor", "llm", null, "검증 요청 · 재진단 · Opus 승급 판단"],
    ["독립 검증", "llm", null, "기존 진단의 근거 재검토 · 대안 제시"],
    ["승인 · 반려", "human", "운영자 (모델 없음)", "결과 확인 후 승인 또는 반려"],
  ];
  const rows = [[head("역할"), head("종류"), head("구현"), head("결정하는 것")]].concat(data.map(([r, k, impl, d], i) =>
    [cell(r, i, { fontFace: F.semibold }), cell(KIND[k][0], i, { fontFace: F.semibold, fontSize: 14, color: KIND[k][1], align: "center" }),
     cell(impl || "", i, i === 2 ? { fontFace: F.semibold, color: C.blue } : {}), cell(d, i, Array.isArray(d) ? { fontSize: 14 } : {})]));
  const ty = CT, colW = [2.15, 1.75, 3.65, 4.58], hh = 0.55, RH = data.map((d) => (Array.isArray(d[3]) ? 0.78 : 0.52));
  const rowTop = (i) => ty + hh + RH.slice(0, i).reduce((a, b) => a + b, 0);
  s.addTable(rows, { x: X0, y: ty, w: CW, colW, rowH: [hh].concat(RH), fontFace: F.regular, valign: "middle", objectName: "역할별 판단 표" });
  const tag = (i, vendor, model, bold = false) => modelTag(s, vendor, model, { x: X0 + colW[0] + colW[1] + 0.15, y: rowTop(i) + (RH[i] - 0.3) / 2, rowH: 0.3, size: 15,
                                                                         color: bold ? C.blue : C.navy, bold });
  tag(1, "claude", "Haiku 5.5 · 승급 시 Opus 5.5", true);
  tag(4, "claude", "Sonnet 5.5");
  tag(5, "openai", "GPT-6.1 Sol");
  const ny = rowTop(data.length) + 0.22;
  text(s, runs([["LLM은 원인 서비스와 시각을 추정", C.blue], "  ·  ", ["최종 결함 유형은 랜덤 포레스트가 결정", C.blue], "   (모순되면 Haiku가 의문 표시)"]),
    { x: X0, y: ny, w: CW, h: 0.4, fontSize: 17, valign: "middle", objectName: "역할 구분" });
  s.addNotes("각 역할이 무엇을 결정하는지 정리한 표입니다. 가장 중요한 구분은 원인 서비스를 찾는 진단은 LLM이 하고, 최종 결함 유형은 랜덤 포레스트가 정한다는 점입니다. 장애 감지는 통계 기준과 랜덤 포레스트로 경보 여부를 정하고, 진단은 Claude Haiku 5.5가 원인 서비스 후보와 장애 시작 시각을 찾습니다. 필요하면 Opus 5.5로 승급합니다. 결함 유형은 랜덤 포레스트가 확률과 함께 정하고, Haiku는 진단과 분류 결과가 모순되면 의문을 표시합니다. 규칙 관문은 모델 없이 코드로 동작하고, 통과하지 못한 사례에서만 Claude Sonnet 5.5 Supervisor가 검증 요청이나 재진단을 정합니다. 독립 검증은 다른 회사 모델인 OpenAI GPT-6.1 Sol이 근거를 재검토합니다. 최종 승인 · 반려는 운영자가 합니다.\n\n출처: 최종보고서 표 3 · 5장 | 독립 검증 모델은 OpenAI API로 호출했다(ChatGPT 서비스가 아님). 같은 계열 모델끼리 오류를 공유하기 쉬워 다른 회사 모델을 썼다.");
});

// ---------- 12. 모델 선정 근거 (역할마다 후보를 같은 사례로 비교해 고름. Supervisor 모델은 비교 실험이 없어 예상 질문으로만) ----------
def("models", (page) => {
  const s = contentSlide(1, "모델 선정 근거", page);
  const msg = "각 역할의 모델은 후보를 같은 사례로 비교해 골랐다 — 감지는 학습 선별 모델, 진단은 Haiku(어려운 사례만 Opus), 결함 유형 판별은 랜덤 포레스트";
  const gap = 0.25, cw = (CW - 2 * gap) / 3, cy = CT, ch = 4.1, SEL = C.blue, OTHER = C.base;
  const xs = [0, 1, 2].map((i) => X0 + i * (cw + gap));
  // 카드 머리: 역할 → 고른 모델(파랑) → 한 줄 설명 → 구분선 → 비교 지표와 조건
  function head(x, role, pick, sub, cap, cond) {
    card(s, x, cy, cw, ch);
    text(s, role, { x: x + 0.25, y: cy + 0.2, w: cw - 0.5, h: 0.3, fontFace: F.semibold, fontSize: 14, color: C.muted });
    if (typeof pick === "string") {
      text(s, pick, { x: x + 0.25, y: cy + 0.5, w: cw - 0.5, h: 0.44, fontFace: F.semibold, fontSize: 22, color: SEL, valign: "middle" });
    } else {
      modelTag(s, pick.vendor, pick.model, { x: x + 0.25, y: cy + 0.5, rowH: 0.44, size: 22, color: SEL, bold: true, logoH: 0.24 });
    }
    text(s, sub, { x: x + 0.25, y: cy + 0.96, w: cw - 0.5, h: 0.3, fontSize: 13, color: C.muted });
    line(s, x + 0.25, cy + 1.38, cw - 0.5, 0, C.rule, 1);
    text(s, cap, { x: x + 0.25, y: cy + 1.5, w: cw - 0.5, h: 0.32, fontFace: F.semibold, fontSize: 15 });
    text(s, cond, { x: x + 0.25, y: cy + 1.82, w: cw - 0.5, h: 0.28, fontSize: 12, color: C.muted });
  }
  // 가로 막대: 이름은 왼쪽 글상자, 값은 막대 끝 글상자 (차트는 축 · 눈금 없이 영역 전체를 쓴다)
  function hbars(x, y, w, h, items, max, fmt, name) {
    const lw = 1.5, vw = 0.7, bx = x + lw + 0.08, bw = w - lw - 0.08 - vw, slot = h / items.length;
    s.addChart(pres.charts.BAR, [{ name, labels: items.map((d) => d[0]), values: items.map((d) => d[1]) }], {
      x: bx, y, w: bw, h, barDir: "bar", catAxisOrientation: "maxMin", layout: { x: 0, y: 0, w: 1, h: 1 },
      chartColors: items.map((d) => (d[2] ? SEL : OTHER)), catAxisHidden: true, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: max,
      valGridLine: { style: "none" }, catGridLine: { style: "none" }, barGapWidthPct: 60, showValue: false, showLegend: false, objectName: name,
    });
    items.forEach(([lab, v, sel], i) => {
      const ry = y + slot * i;
      text(s, lab, { x, y: ry, w: lw, h: slot, fontSize: 13, fontFace: sel ? F.semibold : F.regular, color: sel ? SEL : C.navy,
                     align: "right", valign: "middle", objectName: `${name} 이름 ${i + 1}` });
      text(s, fmt(v), { x: bx + bw * v / max + 0.06, y: ry, w: vw, h: slot, fontSize: 14, fontFace: F.semibold, color: sel ? SEL : C.navy,
                        valign: "middle", objectName: `${name} 값 ${i + 1}` });
    });
  }
  const note = (x, str) => text(s, str, { x: x + 0.25, y: cy + 3.2, w: cw - 0.5, h: 0.28, fontSize: 12, color: C.muted });
  const take = (x, parts) => text(s, runs(parts, C.teal), { x: x + 0.25, y: cy + ch - 0.58, w: cw - 0.5, h: 0.42, fontFace: F.semibold,
                                                          fontSize: 16, valign: "middle", objectName: "해석" });

  // ① 장애 감지: 통계 의심 뒤의 선별 단계를 Haiku와 학습 모델로 비교 (eval90 90개 스트림, 19장의 373개 스트림 평가와 별개)
  head(xs[0], "① 장애 감지", "학습 선별 모델", "랜덤 포레스트", "시간당 오경보", "eval90 90개 스트림");
  hbars(xs[0] + 0.25, cy + 2.17, cw - 0.5, 0.95, [["통계 기준만", 12.3], ["+ Haiku 선별", 11.3], ["+ 학습 선별 모델", 1.4, true]], 14,
        (v) => `${v.toFixed(1)}회`, "감지 방식별 시간당 오경보");
  note(xs[0], "탐지율 (위부터) 96.7% · 96.7% · 90.0%");
  take(xs[0], ["Haiku 선별은 오경보를 ", ["거의 못 줄임", C.amber]]);

  // ② 원인 진단: 예비 30건, 주입 시각 비공개
  head(xs[1], "② 원인 진단", { vendor: "claude", model: "Haiku 5.5" }, "어려운 사례만 Opus 5.5로 승급", "Haiku 대 Opus", "예비 30건 · 주입 시각 비공개");
  const tx = xs[1] + 0.25, ty = cy + 2.17, lw = 1.55, vw = 0.9;
  const vx = [tx + lw, tx + lw + vw + 0.03];
  ["Haiku", "Opus"].forEach((m, j) => text(s, m, { x: vx[j], y: ty, w: vw, h: 0.28, fontFace: F.semibold, fontSize: 13,
                                                   color: j ? C.muted : SEL, align: "center", valign: "middle" }));
  [["원인 서비스 정확도", "83%", "93%"], ["장애당 API 비용", "$0.006", "$0.106"]].forEach(([lab, a, b], i) => {
    const ry = ty + 0.34 + i * 0.46;
    line(s, tx, ry, cw - 0.5, 0, C.rule, 0.75);
    text(s, lab, { x: tx, y: ry, w: lw, h: 0.46, fontSize: 13, valign: "middle" });
    [a, b].forEach((v, j) => text(s, v, { x: vx[j], y: ry, w: vw, h: 0.46, fontFace: F.semibold, fontSize: 17, color: j ? C.navy : SEL, wrap: false,
                                          align: "center", valign: "middle", objectName: `진단 비교 ${i + 1}-${j + 1}` }));
  });
  take(xs[1], ["비용 ", ["약 1/18", C.teal], " → 기본은 Haiku"]);

  // ③ 결함 유형 판별: 후보 4종, 343건 · 학습에 없던 서비스로 시험한 교차검증
  head(xs[2], "③ 결함 유형 판별", "랜덤 포레스트", "결함 유형 5종의 확률을 계산", "결함 유형 정확도", "343건 · 처음 보는 서비스로 시험");
  hbars(xs[2] + 0.25, cy + 2.15, cw - 0.5, 1.0, [["랜덤 포레스트", 84.8, true], ["그래디언트 부스팅", 82.5], ["로지스틱 회귀", 79.6], ["KNN", 79.0]], 100,
        (v) => `${v.toFixed(1)}%`, "판별 모델 후보별 결함 유형 정확도");
  note(xs[2], "패킷 손실에서 차이가 가장 큼 (87% 대 65~81%)");
  take(xs[2], ["후보 4종 중 ", ["가장 높음", C.teal]]);

  // ④ 독립 검증: 진단과 다른 회사 모델
  const sy = cy + ch + 0.18, sh = 0.66;
  card(s, X0, sy, CW, sh);
  text(s, "④ 독립 검증", { x: X0 + 0.3, y: sy, w: 1.45, h: sh, fontFace: F.semibold, fontSize: 14, color: C.muted, valign: "middle" });
  const mw = modelTag(s, "openai", "GPT-6.1 Sol", { x: X0 + 1.8, y: sy, rowH: sh, size: 17, color: SEL, bold: true, logoH: 0.17 });
  text(s, runs(["진단(Claude)과 ", ["다른 회사 모델", C.blue], "   ·   같은 계열 모델끼리는 같은 오류를 공유하기 쉬움"]),
    { x: X0 + 1.8 + mw + 0.4, y: sy, w: XR - (X0 + 1.8 + mw + 0.4) - 0.3, h: sh, fontSize: 15, valign: "middle", objectName: "독립 검증 모델" });

  s.addNotes([
    `핵심 메시지: ${msg}`,
    "출처: 최종보고서 4장 표 1(예비 30건) · 표 2(판별 모델 후보, 343건) · 5.2절 · 5.5절 | 감지 비교는 eval90 90개 스트림(results/detector/eval90/summary.json, 선별 모델은 eval90 스트림을 빼고 학습)",
    "참고: 이 장의 감지 수치(90개 스트림, 학습 선별 모델 1.4회)는 설계 단계의 비교이고, 19장의 1.8회는 373개 스트림 전체 평가 값이다. 같은 90개 스트림에서 엄격 통계(기준 50)는 시간당 3.7회 · 탐지율 91.1%였다.",
    "참고: 예비 30건에서 결함 유형 정확도는 Opus 0.60 · Haiku 0.53(두 모델 모두 디스크 과부하 · 패킷 손실 0/6, 8장), 표준 조건 원인 서비스 AC@1은 Opus 1.00 · Haiku 0.97이었다. 판별 모델 후보의 패킷 손실 정확도는 랜덤 포레스트 0.87 · 그래디언트 부스팅 0.81 · 로지스틱 회귀 0.69 · KNN 0.65.",
    "참고: Supervisor(Sonnet 5.5)는 다른 모델과 비교하는 실험을 하지 않았다(예상 질문 Q13).",
  ].join("\n\n"));
});

// ---------- 13. 평가 설계 ----------
def("eval", (page) => {
  const s = contentSlide(1, "평가 설계", page);
  const msg = "주입 시각을 숨긴 조건에서 원인 서비스와 결함 유형을 모두 맞혔는지 평가했다";
  const lx = X0, lw = 5.9, ly = CT, lh = 4.55;
  card(s, lx, ly, lw, lh);
  const bx = lx + 0.35, bw = lw - 0.7;
  text(s, "주입 시각 공개 (표준 조건)", { x: bx, y: ly + 0.3, w: bw, h: 0.38, fontFace: F.semibold, fontSize: 18 });
  rect(s, bx, ly + 0.8, bw, 0.3, { fill: { color: C.canvas }, line: { color: C.frame, width: 0.75 } });
  line(s, bx + bw * 0.5, ly + 0.72, 0, 0.46, C.navy, 2.5);
  text(s, "→ 원인 서비스 순위", { x: bx, y: ly + 1.2, w: bw, h: 0.34, fontSize: 16, color: C.muted });
  line(s, bx, ly + 1.72, bw, 0, C.rule, 0.75);
  text(s, "주입 시각 비공개 (주 평가)", { x: bx, y: ly + 1.92, w: bw, h: 0.38, fontFace: F.semibold, fontSize: 18, color: C.blue });
  rect(s, bx, ly + 2.42, bw, 0.3, { fill: { color: C.canvas }, line: { color: C.frame, width: 0.75 } });
  rect(s, bx + bw * 0.2, ly + 2.42, bw * 0.6, 0.3, { fill: { color: C.light }, line: { color: C.blue, width: 1, dashType: "dash" } });
  text(s, "→ 원인 서비스 · 결함 유형 · 장애 시각", { x: bx, y: ly + 2.82, w: bw, h: 0.34, fontSize: 16, color: C.muted });
  round(s, bx, ly + 3.4, bw, 0.85, { fill: { color: C.light }, line: { color: C.blue, width: 1 } }, R_BADGE);
  text(s, [{ text: "동시 정답률", options: { fontFace: F.semibold, color: C.blue, breakLine: true } }, { text: "원인 서비스와 결함 유형을 모두 맞힌 비율" }],
    { x: bx + 0.25, y: ly + 3.4, w: bw - 0.4, h: 0.85, fontSize: 16, valign: "middle", lineSpacingMultiple: 1.1, objectName: "동시 정답률 정의" });
  const rx = 6.8, rw = XR - rx, bh = (lh - 0.2) / 2;
  [{ n: "373건", role: "전체 평가", what: "단계별 성능 · 결함 유형별 정확도 · 장애 감지", sub: "05장의 RE1 전체",
     note: "학습 모델(감지 선별 · 결함 유형 분류기)은 5겹 분할로 시험 사례를 학습에서 제외", strong: null, col: C.navy },
   { n: "90건", role: "동일 사례 구성 비교", what: "Opus + 분류기 등 구성별 결과 비교", sub: "eval90 · 전체 373건 안의 같은 사례",
     note: null, strong: C.blue, col: C.blue }].forEach((b, i) => {
    const y = ly + i * (bh + 0.2);
    card(s, rx, y, rw, bh, { strong: b.strong, fill: b.strong ? C.light : null });
    text(s, b.n, { x: rx + 0.3, y, w: 1.6, h: bh, fontFace: F.semibold, fontSize: 32, color: b.col, valign: "middle" });
    line(s, rx + 1.85, y + 0.3, 0, bh - 0.6, b.strong ? "B9CBF5" : C.rule, 1);
    text(s, b.role, { x: rx + 2.05, y: y + 0.28, w: rw - 2.2, h: 0.36, fontFace: F.semibold, fontSize: 18, color: b.col });
    text(s, b.what, { x: rx + 2.05, y: y + 0.7, w: rw - 2.2, h: 0.34, fontSize: 15 });
    text(s, b.sub, { x: rx + 2.05, y: y + 1.08, w: rw - 2.2, h: 0.32, fontSize: 13, color: C.muted });
    if (b.note) text(s, b.note, { x: rx + 2.05, y: y + 1.42, w: rw - 2.3, h: 0.55, fontSize: 13, color: C.navy, lineSpacingMultiple: 1.05 });
  });
  notes(s, 4, msg, "최종보고서 3장 (데이터셋 · 평가 조건 · 평가 데이터의 역할)",
    "참고: RE1은 3개 시스템 × 서비스 5개 × 결함 유형 5종이며 기록 이상 2건을 뺀 373건을 썼다. 비공개 조건에서는 주입 시점이 관측 구간의 20~80% 어딘가에 오도록 잘랐다. 학습하는 모델(감지 선별 모델 · 결함 유형 분류기)은 5겹 분할로 시험 사례를 학습에서 뺐다. 373건은 전체 성능(14 · 15 · 16 · 18 · 19장)에, eval90 90건은 같은 사례의 구성 비교(17장)에 썼다.\n\n화면에서 뺀 반복 횟수: 구성마다 다르다. Haiku 기반 구성은 3~6회 반복했고, Opus + 분류기와 Opus 단독은 비용 때문에 1회 실행했다. 14장의 단계별 값은 373건 1회 실행 기록이다.");
});

// ---------- 14. 단계별 진단 성능 (핵심) ----------
def("results", (page) => {
  const s = contentSlide(2, "단계별 진단 성능", page);
  const msg = "가장 큰 향상은 분류기를 붙였을 때 나왔다 (+33.2%p)";
  const ax = X0, aw = CW, ay = CT, ah = 4.9;
  round(s, ax, ay, aw, ah, { fill: { color: "F5F8FE" }, line: { color: C.frame, width: 1 }, objectName: "핵심 영역" });
  badge(s, "동시 정답률 (원인 서비스 · 결함 유형 모두 정답) · 주입 시각 비공개 373건", ax + 0.25, ay + 0.22, 6.4, 0.4, { size: 14 });
  // 세로 막대: 차트 틀 = 그림 영역(축 · 눈금 없음). 막대 위치를 계산해 증가량 표시를 붙인다.
  const cx = 0.9, cw = 11.5, cy = 2.7, ch = 3.05, n = 3, gap = 2.0, max = 100;
  const vals = [49.1, 82.3, 84.7];
  const names = [["Haiku 단독", "LLM만으로 진단"], ["첫 진단 + 분류기", "결함 유형은 분류기가 결정"], ["최종 구성", "+ 관문 · Supervisor · 독립 검증"]];
  const slot = cw / n, bw = slot / (1 + gap), ctr = (i) => cx + slot * (i + 0.5), top = (v) => cy + ch - ch * v / max;
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels: names.map((x) => x[0]), values: vals }], {
    x: cx, y: cy, w: cw, h: ch, barDir: "col", layout: { x: 0, y: 0, w: 1, h: 1 }, chartColors: [C.base, C.blue, C.blue],
    catAxisHidden: true, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: max, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    barGapWidthPct: gap * 100, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '0.0"%"', dataLabelFontFace: "+mn-lt",
    dataLabelFontSize: 26, dataLabelFontBold: true, dataLabelColor: C.navy, showLegend: false, objectName: "단계별 동시 정답률 차트",
  });
  names.forEach(([nm, sub], i) => {
    text(s, nm, { x: ctr(i) - 1.6, y: cy + ch + 0.08, w: 3.2, h: 0.36, fontFace: i ? F.semibold : F.medium, fontSize: 17,
                  color: i ? C.navy : C.muted, align: "center" });
    text(s, sub, { x: ctr(i) - 1.6, y: cy + ch + 0.44, w: 3.2, h: 0.3, fontSize: 13, color: C.muted, align: "center" });
  });
  line(s, cx, cy + ch, cw, 0, C.frame, 1);
  // 첫 상승: 분류기 추가 +33.2%p (가장 강한 강조)
  const r1 = ctr(0) + bw / 2, l2 = ctr(1) - bw / 2;
  line(s, r1, top(vals[0]), l2 - r1, 0, C.teal, 1.25, { line: { color: C.teal, width: 1.25, dashType: "dash" } });
  arrow(s, l2 - 0.14, top(vals[1]) + 0.03, 0, top(vals[0]) - top(vals[1]) - 0.03, C.teal, 2.25, { flipV: true });
  const bw1 = 1.95, bh1 = 0.98, bx1 = l2 - 0.3 - bw1, by1 = (top(vals[0]) + top(vals[1])) / 2 - bh1 / 2;
  round(s, bx1, by1, bw1, bh1, { fill: { color: C.teal }, line: { color: C.teal, width: 1 }, objectName: "분류기 추가 증가량" }, R_BADGE);
  text(s, [{ text: "분류기 추가", options: { fontSize: 15, fontFace: F.medium, breakLine: true } }, { text: "+33.2%p", options: { fontSize: 28, fontFace: F.semibold } }],
    { x: bx1, y: by1, w: bw1, h: bh1, color: C.bg, align: "center", valign: "middle", lineSpacingMultiple: 0.95 });
  // 후속 절차: 채우지 않은 보조 주석 하나 (+2.4%p와 9건을 한 곳에)
  const r2 = ctr(1) + bw / 2, l3 = ctr(2) - bw / 2;
  line(s, r2, top(vals[1]), l3 - r2, 0, C.teal, 1, { line: { color: C.teal, width: 1, dashType: "dash" } });
  text(s, [{ text: "후속 절차 +2.4%p", options: { fontFace: F.semibold, color: C.teal, breakLine: true } }, { text: "오답 9건 정정" }],
    { x: (r2 + l3) / 2 - 1.1, y: top(vals[1]) + 0.12, w: 2.2, h: 0.62, fontSize: 15, align: "center", lineSpacingMultiple: 1.05, objectName: "후속 절차 주석" });
  notes(s, 5, msg, "최종보고서 표 6 · 그림 4 · 6.2절 | RE1 373건, 주입 시각 비공개 조건, 1회 실행",
    "참고: 49.1% → 82.3%(+33.2%p)는 첫 진단에 분류기를 붙인 효과, 82.3% → 84.7%(+2.4%p)는 후속 절차 전체(규칙 관문 · Supervisor · 독립 검증 · 재진단)의 효과다. Supervisor 하나의 효과로 말하지 않는다. 후속 절차는 오답 9건을 정정했고 정답을 오답으로 바꾼 사례는 없었다(McNemar p=0.004). 세 값은 같은 실행 기록에서 뽑은 단계별 답이다.\n\n예상 질문(성능은 랜덤 포레스트에서 나왔는데 멀티에이전트가 왜 필요한가) 대비: 후속 절차의 +2.4%p는 373건 전체 평균이다. 최고 결함 유형 확률이 0.9 미만이거나 Haiku가 의문을 표시해 후속 판단으로 넘어간 뒤 Supervisor가 독립 검증을 요청한 76건(20%)에서, 같은 76건의 후속 절차 전후 동시 정답률은 32.9% → 44.7%(+11.8%p)였고 추가 정정 9건이 모두 이 경로에서 나왔다(9건 중 7건 Train Ticket, 시스템 전체 +5.6%p). 나머지 297건은 관문 통과(처리 시간 중앙값 21초 · 장애당 $0.005) 또는 Supervisor가 검증 없이 종료(25초 · $0.013)해 동시 정답 결과가 바뀌지 않았다(최종보고서 6.5절 · 7장).");
});

// ---------- 8. 결함 유형별 정확도 ----------
def("types", (page) => {
  const s = contentSlide(2, "결함 유형별 정확도", page);
  const msg = "디스크 과부하 · 패킷 손실은 크게 개선됐고, CPU 과부하 정확도는 낮아졌다";
  const pw = 8.35, py = CT, ph = 4.6;
  card(s, X0, py, pw, ph);
  const labels = ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"];
  s.addChart(pres.charts.BAR, [{ name: "Haiku 단독", labels, values: [96, 97, 0, 65, 0] }, { name: "최종 구성", labels, values: [89, 97, 92, 84, 85] }],
    bars({ x: X0 + 0.15, y: py + 0.1, w: pw - 0.3, h: ph - 0.6, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 112,
           dataLabelFormatCode: '0"%"', dataLabelFontSize: 15, barGapWidthPct: 35, showLegend: true, legendPos: "t",
           legendFontFace: "+mn-lt", legendFontSize: 17, legendColor: C.navy, objectName: "유형별 정확도 비교 차트" }));
  text(s, "RE1 373건 · 주입 시각 비공개 · 괄호는 유형별 사례 수", { x: X0 + 0.3, y: py + ph - 0.42, w: pw - 0.6, h: 0.3, fontSize: 14, color: C.muted });
  const x = X0 + pw + 0.35, w = XR - x, ch = 1.4, g = (ph - 3 * ch) / 2;
  [["디스크 과부하", "0% → 92%", "teal"], ["패킷 손실", "0% → 85%", "teal"], ["CPU 과부하", "96% → 89%", "amber"]].forEach(([k, v, tone], i) => {
    const y = py + i * (ch + g);
    card(s, x, y, w, ch, { strong: C[tone], fill: C[`${tone}Bg`] });
    text(s, k, { x: x + 0.28, y: y + 0.2, w: w - 0.5, h: 0.34, fontFace: F.medium, fontSize: 18 });
    text(s, v, { x: x + 0.28, y: y + 0.58, w: w - 0.5, h: 0.65, fontFace: F.semibold, fontSize: 30, color: C[tone] });
  });
  notes(s, 6, msg, "최종보고서 그림 5 · 6.3절 | RE1 373건, 주입 시각 비공개 조건 (괄호는 유형별 사례 수)");
});

// ---------- 16. 표준 조건의 기존 기법 비교 ----------
def("baselines", (page) => {
  const s = contentSlide(2, "표준 조건의 기존 기법 비교", page);
  chips(s, [["주입 시각 제공 · 같은 373건 · 직접 실행", 4.3, "blue"]]);
  const py = CT + 0.65, ph = 4.15;
  card(s, X0, py, CW, ph);
  text(s, [{ text: "원인 서비스 AC@1", options: { fontFace: F.semibold, fontSize: 20 } }, { text: "   원인 서비스를 1순위로 맞힌 비율", options: { fontSize: 16, color: C.muted } }],
    { x: X0 + 0.35, y: py + 0.25, w: CW - 0.7, h: 0.42, valign: "middle", objectName: "지표 설명" });
  s.addChart(pres.charts.BAR, [{ name: "원인 서비스 AC@1", labels: ["본 연구 (Haiku + 분류기)", "BARO", "NSigma", "ε-Diagnosis"],
    values: [94.4, 71.6, 63.3, 5.9] }],
    bars({ x: X0 + 0.2, y: py + 0.85, w: CW - 0.5, h: ph - 1.5, chartColors: [C.blue, C.base, C.base, C.base], valAxisMinVal: 0, valAxisMaxVal: 108,
           dataLabelFormatCode: '0.0"%"', catAxisLabelFontSize: 19, dataLabelFontSize: 20, barGapWidthPct: 45, objectName: "표준 조건 AC@1 차트" }));
  text(s, "14장의 84.7%는 주입 시각 비공개 조건에서 원인 서비스와 결함 유형을 모두 맞힌 비율 (이 장과 다른 지표)",
    { x: X0 + 0.35, y: py + ph - 0.5, w: CW - 0.7, h: 0.32, fontSize: 14, color: C.muted });
  s.addNotes("주입 시각을 알려 주는 표준 조건에서 기존 RCA 기법과 같은 373건으로 직접 실행해 비교했습니다. 지표는 원인 서비스를 1순위로 맞힌 비율인 AC@1입니다. Haiku 진단에 분류기를 붙인 구성이 94.4%로, BARO 71.6%, NSigma 63.3%보다 높았고, ε-Diagnosis는 5.9%였습니다. 이 94.4%는 표준 조건의 원인 서비스 지표이므로, 14장의 84.7%(비공개 조건에서 서비스와 유형을 모두 맞힌 비율)와는 다른 값입니다.\n\n출처: 최종보고서 6.1절 · 표 5 | 직접 실행 373건, 주입 시각 제공, Haiku 진단 + 분류기만 사용(Supervisor 없음). 결함 유형 정확도도 0.944, API 비용 장애당 $0.003.\n\n화면에서 뺀 문헌 보고치(RE1 375건, 모델과 조건이 달라 직접 비교 아님): Luo 등 [14] Qwen3.7-Plus 도구 구성 L0 0.85 · L1+L2+L3 0.78, Muhammad 등 [15] 0.84(도메인 지식 문서 제공, 시스템별 3회 평균). [14]는 주입 시각 제공 여부를 밝히지 않았다.");
});

// ---------- 17. 고성능 LLM 구성과의 비교 (같은 분류기를 붙인 Opus 구성만) ----------
def("opus", (page) => {
  const s = contentSlide(2, "고성능 LLM 구성과의 비교", page);
  const msg = "같은 분류기를 붙인 Opus 구성과 비교하면 동시 정답률 차이는 통계적으로 유의하지 않았고, 장애당 API 비용은 약 1/3이었다";
  chips(s, [["동일 eval90 90건 · 주입 시각 비공개", 3.9]]);
  text(s, [{ text: "제안 구성  ", options: { color: C.muted } }, { text: "Haiku 진단 + 분류기 + 불확실한 사례만 추가 검증", options: { fontFace: F.medium } }],
    { x: X0 + 4.15, y: CT, w: CW - 4.15, h: 0.4, fontSize: 15, valign: "middle", objectName: "제안 구성 설명" });
  const labels = ["제안 구성", "Opus 5.5 + 같은 분류기"];
  const pw = (CW - 0.3) / 2, py = CT + 0.65, ph = 3.7;
  [["동시 정답률", [82.2, 84.4], 118, '0.0"%"',
    [{ text: "관측 차이 −2.2%p  ·  " }, { text: "통계적으로 유의하지 않음", options: { fontFace: F.semibold, color: C.amber } }]],
   ["장애당 API 비용", [0.033, 0.099], 0.14, '"$"0.000',
    [{ text: "제안 구성의 비용은 Opus 구성의 " }, { text: "약 1/3", options: { fontFace: F.semibold, color: C.teal } }]]].forEach(([t, vals, max, fmt, note], i) => {
    const x = X0 + i * (pw + 0.3);
    card(s, x, py, pw, ph);
    panelTitle(s, t, x + 0.3, py + 0.24, pw - 0.6);
    s.addChart(pres.charts.BAR, [{ name: t, labels, values: vals }],
      bars({ x: x + 0.1, y: py + 0.75, w: pw - 0.3, h: 2.3, chartColors: [C.blue, C.base], valAxisMinVal: 0, valAxisMaxVal: max,
             dataLabelFormatCode: fmt, catAxisLabelFontSize: 17, objectName: `${t} 차트` }));
    line(s, x + 0.3, py + ph - 0.68, pw - 0.6, 0, C.rule, 0.75);
    text(s, note, { x: x + 0.3, y: py + ph - 0.6, w: pw - 0.6, h: 0.42, fontSize: 17, align: "center", valign: "middle", objectName: `${t} 해석` });
  });
  text(s, "제안 구성의 $0.033은 Supervisor 실행 기록에 관문 규칙을 적용한 기록 재현 평균 · Opus + 분류기는 1회 실행",
    { x: X0, y: py + ph + 0.18, w: CW, h: 0.3, fontSize: 13, color: C.muted });
  s.addNotes([NOTES[8], `핵심 메시지: ${msg}`,
    "출처: 최종보고서 표 7 · 6.4절 | eval90 90건, 주입 시각 비공개 조건. Opus + 분류기 · Opus 단독은 1회 실행",
    "참고: 동시 정답률은 82.2% 대 84.4%(관측 차이 −2.2%p, 95% 구간 −7.0~+2.2%p)로 통계적으로 유의한 차이가 아니었다. 두 구성의 정확도가 같다거나 동등성이 입증됐다는 뜻은 아니다. 두 구성 모두 결함 유형은 같은 분류기가 정하므로, 차이는 Opus를 모든 사례에 쓰는가, Haiku를 쓰고 불확실한 사례에만 검증을 더하는가에서만 생긴다. 제안 구성의 $0.033은 Supervisor 실행 기록(3회)에 관문 규칙을 적용한 기록 재현 평균이고, 373건 직접 실행 중 같은 90건을 모은 실제 값은 82.2% · $0.031이다.",
    "참고: 14장의 84.7%는 373건 전체 값이고, 이 장의 82.2%는 eval90 90건의 값이다(같은 구성, 다른 사례 집합).",
    "화면에서 뺀 Opus 단독(분류기 없음): 동시 정답률 54.4% · 장애당 $0.098. 분류기 유무가 섞여 구조 비교의 근거로 쓰지 않는다. 이전 판의 설명: " + NOTES[7],
    "참고: 원인 서비스 정확도만 보면 Opus 계열(90.0%)이 제안 구성(86.7%)보다 3.3%p 높다. 교수님 피드백에 따라 Opus 단독이 아니라 Opus + 분류기를 비교 기준으로 삼았다."].join("\n\n"));
});

// ---------- 18. 독립 검증을 수행한 76건의 정정 결과 ----------
def("opuscls", (page) => {
  const s = contentSlide(2, "독립 검증을 수행한 76건의 정정 결과", page);
  const msg = "독립 검증 경로 76건 · 같은 76건의 후속 절차 전후 동시 정답률 32.9% → 44.7% · 오답 9건 정정";
  // 373건 중 독립 검증까지 간 76건 (약 20%)
  const segW = CW * 76 / 373, by = CT + 0.42, bh = 0.5, SOFT = "B9CBF5";
  text(s, "주입 시각 비공개 373건의 처리 경로", { x: X0, y: CT, w: 6, h: 0.34, fontFace: F.semibold, fontSize: 15, color: C.muted });
  round(s, X0, by, segW, bh, { fill: { color: C.blue }, line: { type: "none" }, objectName: "독립 검증 76건" }, R_BADGE);
  text(s, "독립 검증 경로 76건 (약 20%)", { x: X0, y: by, w: segW, h: bh, fontFace: F.semibold, fontSize: 13, color: C.bg, align: "center", valign: "middle" });
  round(s, X0 + segW + 0.04, by, CW - segW - 0.04, bh, { fill: { color: "E3E9F3" }, line: { type: "none" }, objectName: "나머지 297건" }, R_BADGE);
  text(s, [{ text: "나머지 297건  ", options: { fontFace: F.semibold } }, { text: "관문 통과 또는 Supervisor가 검증 없이 종료 · 동시 정답 변화 없음", options: { color: C.muted } }],
    { x: X0 + segW + 0.3, y: by, w: CW - segW - 0.5, h: bh, fontSize: 14, valign: "middle" });
  // 확대선: 76건 → 아래 결과 카드
  const my = CT + 1.3, mw = 8.4, mh = 3.65, DASH = { color: SOFT, width: 1, dashType: "dash" };
  line(s, X0, by + bh, 0, my - by - bh, SOFT, 1, { line: DASH });
  line(s, X0 + segW, by + bh, mw - segW, my - by - bh, SOFT, 1, { line: DASH });
  card(s, X0, my, mw, mh);
  text(s, "같은 76건의 후속 절차 전후 · 동시 정답률", { x: X0 + 0.3, y: my + 0.22, w: mw - 0.6, h: 0.38, fontFace: F.semibold, fontSize: 18 });
  const cx = X0 + 0.45, cw = 4.4, cy = my + 0.85, ch = 1.95, n = 2, gap = 0.75, max = 60;
  const vals = [32.9, 44.7];
  const slot = cw / n, bw = slot / (1 + gap), ctr = (i) => cx + slot * (i + 0.5), top = (v) => cy + ch - ch * v / max;
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels: ["후속 절차 전", "후속 절차 후"], values: vals }], {
    x: cx, y: cy, w: cw, h: ch, barDir: "col", layout: { x: 0, y: 0, w: 1, h: 1 }, chartColors: [C.base, C.blue],
    catAxisHidden: true, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: max, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    barGapWidthPct: gap * 100, showValue: false, showLegend: false, objectName: "검증 사례 동시 정답률 차트",
  });
  vals.forEach((v, i) => text(s, `${v.toFixed(1)}%`, { x: ctr(i) - 0.9, y: top(v) - 0.5, w: 1.8, h: 0.44, fontFace: F.semibold, fontSize: 24,
                                                     align: "center", valign: "bottom", objectName: `값 ${i + 1}` }));
  [["후속 절차 전", "첫 진단 + 분류기"], ["후속 절차 후", "최종 판정"]].forEach(([nm, sub], i) => {
    text(s, nm, { x: ctr(i) - 1.1, y: cy + ch + 0.08, w: 2.2, h: 0.32, fontFace: F.semibold, fontSize: 15, color: i ? C.navy : C.muted, align: "center" });
    text(s, sub, { x: ctr(i) - 1.1, y: cy + ch + 0.4, w: 2.2, h: 0.28, fontSize: 12, color: C.muted, align: "center" });
  });
  line(s, cx, cy + ch, cw, 0, C.frame, 1);
  const r1 = ctr(0) + bw / 2, l2 = ctr(1) - bw / 2;
  line(s, r1, top(vals[0]), l2 - r1, 0, C.teal, 1.25, { line: { color: C.teal, width: 1.25, dashType: "dash" } });
  arrow(s, l2 - 0.12, top(vals[1]) + 0.03, 0, top(vals[0]) - top(vals[1]) - 0.03, C.teal, 2.25, { flipV: true });
  const ax = cx + cw + 0.25, aw = X0 + mw - ax - 0.2;
  badge(s, "+11.8%p", ax, top(vals[1]) - 0.1, 1.6, 0.56, { tone: "teal", solid: true, size: 22 });
  text(s, "오답 9건 정정", { x: ax, y: top(vals[1]) + 0.6, w: aw, h: 0.45, fontFace: F.semibold, fontSize: 22, valign: "middle", objectName: "정정 건수" });
  text(s, "서비스 · 유형 동시 정답 기준", { x: ax, y: top(vals[1]) + 1.07, w: aw, h: 0.3, fontSize: 13, color: C.muted });
  // 보조 정보 하나: 정정 9건 중 7건은 Train Ticket
  const sx = X0 + mw + 0.3, sw = XR - sx;
  card(s, sx, my, sw, mh);
  text(s, "정정 9건 중", { x: sx + 0.3, y: my + 0.3, w: sw - 0.5, h: 0.36, fontSize: 16, color: C.muted });
  text(s, "7건", { x: sx + 0.3, y: my + 0.75, w: sw - 0.5, h: 1.0, fontFace: F.semibold, fontSize: 60, color: C.blue, valign: "middle" });
  text(s, "Train Ticket", { x: sx + 0.3, y: my + 1.85, w: sw - 0.5, h: 0.45, fontFace: F.semibold, fontSize: 22 });
  text(s, "세 시스템 중 서비스가 가장 많은 시스템", { x: sx + 0.3, y: my + 2.35, w: sw - 0.5, h: 0.6, fontSize: 14, color: C.muted, lineSpacingMultiple: 1.1 });
  s.addNotes(["어려운 사례만 따로 보겠습니다. 후속 절차의 평균 효과는 2.4%p였지만, 성과는 모두 판별이 불확실해 독립 검증까지 간 76건, 전체의 약 20%에 모였습니다. 이 76건은 분류기까지의 동시 정답률이 32.9%인 어려운 사례였고, 후속 절차 뒤 44.7%가 됐습니다. 서비스와 유형을 모두 맞힌 기준으로 오답 9건을 고쳤고, 그중 7건이 세 시스템 중 서비스가 가장 많은 Train Ticket에서 나왔습니다. 나머지 297건은 관문이나 Supervisor 단계에서 끝났고 동시 정답 결과는 바뀌지 않았습니다.",
    `핵심 메시지: ${msg}`,
    "출처: 최종보고서 6.5절 · 그림 6 · 표 8 · 5.4절 표 4 | 비공개 조건 373건, 사례별 결과(results/benchmark/cases.csv)와 첫 판별 확률 재계산",
    "화면에서 뺀 세부: ① 처리 경로별 — 관문 통과 144건 98.6% → 98.6%(처리 시간 중앙값 21초 · 장애당 $0.005), Supervisor 종료 153건 91.5% → 91.5%(25초 · $0.013), 독립 검증 76건 32.9% → 44.7%(95초 · $0.107). 정답 → 오답 0건, McNemar p=0.004. 처리 시간은 경로별 중앙값이며, 검증이 몇 초를 더했다는 인과 효과로 말하지 않는다. ② 시스템별 — OB 90.2% → 91.1%(정정 1건), SS 89.6% → 90.4%(1건), TT 67.2% → 72.8%(7건, +5.6%p, p=0.016). ③ 첫 진단이 원인 서비스를 틀린 54건 — 52건은 최고 결함 유형 확률이 0.9 미만이라 후속 판단으로 넘어갔고, 2건(0.5%)은 확률이 높고 의문 표시도 없어 관문을 통과했다(남은 위험). ④ 원인 서비스 정정 11건(원인 서비스 정확도 85.5% → 88.5%)은 서비스 기준 수치로, 화면의 동시 정답 기준 9건과 다른 값이다. 분류기는 서비스를 바꿀 수 없으므로 서비스 정정은 후속 절차만의 몫이다. ⑤ 비용 — 후속 절차의 추가 비용은 약 $8.6, 동시 정답 정정 1건당 약 $0.95.",
    "참고: 교수님 피드백(2.4%p 향상이 비용 · 복잡도에 비해 작다, 난도 높은 사례에서 효과가 나는 조건을 분석하라)에 답하는 장이다.",
    "참고: 경고 없이 나간 오답 — 분류기까지만 쓰면 오답 66건(373 − 307)이 모두 아무 표시 없이 운영자에게 간다. 최종 구성은 9건을 고쳐 오답이 57건이 되고, 그중 38건에 사람 확인 표시를 붙여 표시 없이 나간 오답이 19건으로 줄었다. 단순한 확률 규칙으로도 표시는 어느 정도 가능하므로(최종보고서 6.6절) Supervisor만의 효과로 말하지 않는다."].join("\n\n"));
});

// ---------- 19. 장애 감지 성능 ----------
def("detect", (page) => {
  const s = contentSlide(2, "장애 감지 성능", page);
  const msg = "탐지율 90%에서 시간당 오경보를 4.0회 → 1.8회로 줄인 대신, 탐지 지연 중앙값은 28초 늘었다";
  chips(s, [["같은 탐지율 90%", 2.3, "blue"], ["RE1 373개 스트림 재생", 2.7], ["30초 확인 후 경보 시점 기준", 3.2]]);
  const labels = ["엄격 통계 (기준 50)", "학습 선별 모델"];
  const pw = (CW - 0.3) / 2, py = CT + 0.65, ph = 4.15;
  [["시간당 오경보", [4.0, 1.8], 5.6, '0.0"회"', "절반 이하", "teal", 1.6],
   ["탐지 지연 (중앙값)", [20, 48], 66, '0"초"', "+28초", "amber", 1.2]].forEach(([t, vals, max, fmt, note, tone, nw], i) => {
    const x = X0 + i * (pw + 0.3);
    card(s, x, py, pw, ph);
    panelTitle(s, t, x + 0.3, py + 0.24, pw - 0.6);
    badge(s, note, x + pw - 0.3 - nw, py + 0.2, nw, 0.46, { tone, size: 18 });
    s.addChart(pres.charts.BAR, [{ name: t, labels, values: vals }],
      bars({ x: x + 0.1, y: py + 0.85, w: pw - 0.3, h: ph - 1.15, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: max,
             dataLabelFormatCode: fmt, catAxisLabelFontSize: 17, dataLabelFontSize: 20, objectName: `${t} 차트` }));
  });
  s.addNotes([NOTES[9].replace("오른쪽 77.2%는", "화면에서 뺀 77.2%는"), `핵심 메시지: ${msg}`,
    "출처: 최종보고서 표 11 · 6.8절 | RE1 373개 스트림 재생, 정상 구간 50.85시간. 오경보 · 지연은 30초 확인 후 경보 시점 기준",
    "화면에서 뺀 감지 → 진단 연결 근사치: 77.2%(288/373). 감지 실험에서 경보가 난 사례(335건)와 진단 실험의 동시 정답 사례를 사례별로 맞대어 본 근사치이며, 감지부터 진단까지를 실시간으로 이어서 측정한 값이 아니다."].join("\n\n"));
});

// ---------- 20. 진단 정정 사례 ----------
def("case", (page) => {
  const s = contentSlide(3, "진단 정정 사례", page);
  const msg = "독립 검증이 원인 서비스를 바꿨고, 분류기가 새 서비스의 결함 유형을 다시 판정했다";
  text(s, [{ text: "03장 사례 re1-ss-0051", options: { fontFace: F.semibold } }, { text: "  ·  정답 공개  ", options: { color: C.muted } }, { text: "carts(장바구니 서비스) · 디스크 과부하", options: { fontFace: F.semibold, color: C.blue } }],
    { x: X0, y: CT, w: CW, h: 0.4, fontSize: 18 });
  const cw = 3.35, ch = 3.75, cy = CT + 0.6, gap = (CW - 3 * cw) / 2, xs = [0, 1, 2].map((i) => X0 + i * (cw + gap));
  const steps = [
    { ic: "wave", role: "첫 진단", model: { vendor: "claude", model: "Haiku 5.5" }, verdict: "queue-master", tag: ["오답", "amber"],
      why: "CPU 상승을 장애 시작으로 판단했으나 실제 주입보다 129초 늦었음", strong: null },
    { ic: "search", role: "독립 검증", model: { vendor: "openai", model: "GPT-6.1 Sol" }, verdict: "기각 → carts", tag: null,
      why: "주입 2초 뒤 carts의\nCPU · 메모리 지표 변화", strong: null },
    { ic: "check", role: "최종 판정", model: "랜덤 포레스트 분류기", verdict: "carts\n디스크 과부하", tag: ["정답", "teal"],
      why: "carts 지표로 유형 재계산\n분류 확률 0.86", strong: C.blue },
  ];
  steps.forEach((st, i) => {
    const x = xs[i];
    card(s, x, cy, cw, ch, { strong: st.strong, fill: st.strong ? C.light : null });
    icon(s, st.ic, x + 0.3, cy + 0.32, 0.4);
    text(s, st.role, { x: x + 0.85, y: cy + 0.24, w: cw - 1.9, h: 0.3, fontFace: F.semibold, fontSize: 16, color: C.navy });
    if (typeof st.model === "string") text(s, st.model, { x: x + 0.85, y: cy + 0.55, w: cw - 1.0, h: 0.28, fontSize: 14, color: C.muted, valign: "middle" });
    else modelTag(s, st.model.vendor, st.model.model, { x: x + 0.85, y: cy + 0.55 });
    text(s, st.verdict, { x: x + 0.3, y: cy + 1.05, w: cw - 0.6, h: 1.05, fontFace: F.semibold, fontSize: 27,
                          color: i === 2 ? C.blue : C.navy, lineSpacingMultiple: 1.05, valign: "middle" });
    if (st.tag) badge(s, st.tag[0], x + cw - 0.98, cy + 0.2, 0.72, 0.36, { tone: st.tag[1], size: 14 });
    line(s, x + 0.3, cy + 2.25, cw - 0.6, 0, C.rule, 0.75);
    text(s, st.why, { x: x + 0.3, y: cy + 2.4, w: cw - 0.6, h: 1.2, fontSize: 16, lineSpacingMultiple: 1.15 });
  });
  // 카드 사이: 무엇이 바뀌었는지 (서비스는 검증 모델, 유형은 분류기)
  [["원인 서비스\n재지목", C.blue, "독립 검증"], ["결함 유형\n재판정", C.blue, "랜덤 포레스트"]].forEach(([t, col, who], i) => {
    const gx = xs[i] + cw, my = cy + ch / 2;
    arrow(s, gx, my, gap, 0, col, 1.75);
    text(s, t, { x: gx, y: my - 0.62, w: gap, h: 0.54, fontFace: F.semibold, fontSize: 13, color: col, align: "center", lineSpacingMultiple: 1.0 });
    text(s, who, { x: gx, y: my + 0.1, w: gap, h: 0.3, fontSize: 12, color: C.muted, align: "center" });
  });
  notes(s, 10, msg, "최종보고서 표 10 · 6.7절 | Sock Shop, 정답 carts · 디스크 과부하. 이 사례의 API 비용 $0.137, 처리 108초",
    "참고: 첫 진단(Haiku 5.5)은 queue-master의 CPU 상승을 장애 시작으로 봤지만 그 시점은 실제 주입보다 129초 늦었다. 첫 판별 확률이 0.78로 관문 기준(0.9)보다 낮았고 Haiku도 의문을 표시해 관문을 통과하지 못했으며, Supervisor(Sonnet 5.5)가 독립 검증을 요청했다. 검증 모델(OpenAI API의 GPT-6.1 Sol) 근거: carts의 CPU · 메모리가 주입 2초 뒤에 먼저 변하고 그 뒤 지연이 올랐다. 원인 서비스가 carts로 바뀐 뒤 분류기가 carts 지표로 결함 유형을 다시 판정했다. 검증이 바꾼 것은 원인 서비스이고, 최종 결함 유형은 분류기가 정했다(검증 모델은 CPU 과부하로 봤다).");
});

// ---------- 14. 데스크톱 앱 ----------
def("app", (page) => {
  const s = contentSlide(3, "데스크톱 앱", page);
  const msg = "운영자는 경보를 확인한 뒤 분석을 시작하고, 결과를 승인 · 반려한다";
  // 캡처 왼쪽(①~③)과 오른쪽(④) 여백에 번호를 두고, 짧은 선으로 화면 속 위치를 가리킨다.
  const fx = X0 + 0.45, iw = 7.6, ix = fx + 0.14, sc = iw / 1536, sv = iw / 1538;
  const ay = CT + 0.2, ah = 232 * sc, vy = ay + ah + 0.45, vh = 358 * sv;
  const frame = (y, h, name) => round(s, fx, y - 0.14, iw + 0.28, h + 0.28, { fill: { color: "0D1117" }, line: { color: C.frame, width: 1 }, objectName: name });
  frame(ay, ah, "경보 화면 프레임");
  s.addImage({ path: path.join(ASSETS, "alert.png"), x: ix, y: ay, w: iw, h: ah, objectName: "경보 화면", altText: "데스크톱 앱 장애 경보 화면" });
  frame(vy, vh, "분석 화면 프레임");
  s.addImage({ path: path.join(ASSETS, "verdict.png"), x: ix, y: vy, w: iw, h: vh, objectName: "장애 분석 화면", altText: "데스크톱 앱 장애 분석 결과 화면" });
  const num = (n, cx, cy, d = 0.34) => {
    s.addShape(pres.shapes.OVAL, { x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: { color: C.blue }, line: { color: C.bg, width: 1.5 }, objectName: `단계 ${n}` });
    text(s, String(n), { x: cx - d / 2, y: cy - d / 2, w: d, h: d, fontFace: F.semibold, fontSize: 14, color: C.bg, align: "center", valign: "middle" });
  };
  const fr = fx + iw + 0.28;
  const mark = (n, x, y, w, h, side) => {
    rect(s, x, y, w, h, { fill: { type: "none" }, line: { color: C.blue, width: 2 }, objectName: `단계 ${n} 위치` });
    const cy = y + h / 2;
    if (side === "left") { num(n, X0 + 0.17, cy); line(s, X0 + 0.34, cy, x - X0 - 0.34, 0, C.blue, 1.25); }
    else { num(n, fr + 0.25, cy); line(s, x + w, cy, fr + 0.08 - x - w, 0, C.blue, 1.25); }
  };
  mark(1, ix + 14 * sc, ay + 24 * sc, 690 * sc, 86 * sc, "left");
  mark(2, ix + 22 * sc, ay + 146 * sc, 178 * sc, 62 * sc, "left");
  mark(3, ix + 2 * sv, vy + 204 * sv, 1534 * sv, 152 * sv, "left");
  mark(4, ix + 1226 * sv, vy + 74 * sv, 310 * sv, 64 * sv, "right");
  const lx = fr + 0.62, lw = XR - lx;
  const steps = [["경보 확인", "장애 시작 추정 · 의심 서비스"], ["분석 시작", "'원인 분석 시작' 버튼"],
                 ["결과 확인", "원인 서비스 · 결함 유형 · 장애 시각"], ["승인 · 반려", "운영자 판단을 기록 (재분석 가능)"]];
  const sy = CT + 0.15, step = 1.05;
  line(s, lx + 0.17, sy + 0.17, 0, step * 3, "B9CBF5", 1.5);
  steps.forEach(([t, d], i) => {
    const y = sy + i * step;
    num(i + 1, lx + 0.17, y + 0.17);
    text(s, t, { x: lx + 0.5, y: y - 0.02, w: lw - 0.5, h: 0.38, fontFace: F.semibold, fontSize: 19, color: C.navy });
    text(s, d, { x: lx + 0.5, y: y + 0.38, w: lw - 0.45, h: 0.32, fontSize: 14, color: C.muted });
  });
  text(s, "Sock Shop 장애 re1-ss-0030 재생 · 구현 기능", { x: X0, y: vy + vh + 0.4, w: CW, h: 0.34, fontSize: 15, color: C.muted });
  notes(s, 11, msg, "최종보고서 그림 2 · 3 · 5.6절 | 데스크톱 앱 화면, Sock Shop 장애 re1-ss-0030 재생",
    "참고: ① 경보 상자에 장애 시작 추정과 의심 서비스가 나오고 ② 운영자가 '원인 분석 시작'을 누른다. ③ 분석 화면에서 원인 서비스 · 결함 유형 · 장애 시각을 보고 ④ 승인 · 반려 · 재분석을 기록한다. 운영자 판단이 얼마나 나아지는지는 평가하지 않았다.");
});

// ---------- 22. 처음 보는 시스템에서의 성능 ----------
def("transfer", (page) => {
  const s = contentSlide(4, "처음 보는 시스템에서의 성능", page);
  chips(s, [["RE1 내 시스템 간 평가 · 한 시스템을 빼고 학습한 뒤 그 시스템에서 시험", 6.3], ["결함 유형 정확도", 2.2, "blue"]]);
  const pw = 8.2, py = CT + 0.65, ph = 4.0;
  card(s, X0, py, pw, ph);
  // 점 그래프: 차트 틀 = 그림 영역, 축 라벨은 직접 그린다
  const cx = X0 + 0.5, cw = pw - 1.0, cy = py + 0.55, ch = 2.55, vmin = 60, vmax = 100;
  const vals = [74, 77, 82, 89], cats = ["0건", "5건", "25건", "50건"];
  const slot = cw / cats.length, xAt = (i) => cx + slot * (i + 0.5), yAt = (v) => cy + ch - ch * (v - vmin) / (vmax - vmin);
  line(s, cx, yAt(92), cw, 0, C.muted, 1, { line: { color: C.muted, width: 1, dashType: "dash" } });
  text(s, "같은 시스템 과거 장애로 학습 92%", { x: cx + 0.05, y: yAt(92) - 0.36, w: 3.4, h: 0.3, fontSize: 13, color: C.muted });
  s.addChart(pres.charts.LINE, [{ name: "처음 보는 시스템", labels: cats, values: vals }], {
    x: cx, y: cy, w: cw, h: ch, layout: { x: 0, y: 0, w: 1, h: 1 }, chartColors: [C.blue], lineSize: 2.5, lineDataSymbol: "circle", lineDataSymbolSize: 12,
    catAxisHidden: true, valAxisHidden: true, valAxisMinVal: vmin, valAxisMaxVal: vmax, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    showValue: true, dataLabelPosition: "t", dataLabelFormatCode: '0"%"', dataLabelFontFace: "+mn-lt", dataLabelFontSize: 18, dataLabelFontBold: true,
    dataLabelColor: C.navy, showLegend: false, objectName: "전이 평가 차트",
  });
  line(s, cx, cy + ch, cw, 0, C.frame, 1);
  cats.forEach((c, i) => text(s, c, { x: xAt(i) - 0.6, y: cy + ch + 0.1, w: 1.2, h: 0.32, fontFace: F.medium, fontSize: 16, align: "center" }));
  text(s, "대상 시스템 장애를 추가로 학습한 건수 (유형별 고르게)", { x: cx, y: cy + ch + 0.48, w: cw, h: 0.3, fontSize: 14, color: C.muted, align: "center" });
  // 결과 한 줄: 그래프 끝(50건) 옆
  const rx = X0 + pw + 0.35, rw = XR - rx, ry = yAt(89) - 0.6;
  line(s, rx, ry, 0, 1.1, C.teal, 2.5);
  text(s, "대상 시스템 장애 50건 추가 시", { x: rx + 0.25, y: ry, w: rw - 0.25, h: 0.42, fontSize: 18, valign: "middle" });
  text(s, "유형 정확도 74% → 89%", { x: rx + 0.25, y: ry + 0.5, w: rw - 0.25, h: 0.55, fontFace: F.semibold, fontSize: 22, color: C.teal, valign: "middle" });
  s.addNotes("세 번째 질문입니다. 결함 유형 분류기는 같은 시스템의 과거 장애로 학습한다는 전제가 있습니다. 그래서 RE1의 세 시스템 중 하나를 빼고 나머지 둘로 학습한 뒤, 뺀 시스템에서 평가했습니다. 추가 학습 없이 처음 보는 시스템에서는 결함 유형 정확도가 74%로 떨어졌습니다. 대상 시스템의 장애를 5건, 25건, 50건 추가하자 77%, 82%, 89%로 회복했습니다. 같은 시스템 과거 장애로 학습했을 때는 92%였습니다. 다른 시스템에 도입할 때 그 시스템의 장애 사례를 일부 확보하면 분류 정확도를 회복할 수 있다는 뜻입니다. 다만 RE1 세 시스템 사이의 전이 결과이므로, 필요한 사례 수가 모든 새 시스템에서 같다고 볼 수는 없습니다.\n\n출처: 최종보고서 6.9절 | 같은 시스템 학습 0.92, 처음 보는 시스템 0.74(디스크 과부하 0.48로 가장 낮음), 유형별 고르게 k건 추가 시 5건 0.77 · 25건 0.82 · 50건 0.89(유형별 10건), 대상 시스템 전부로 학습한 상한 0.94.");
});

// ---------- 23. 평가 범위와 한계 ----------
def("discussion", (page) => {
  const s = contentSlide(4, "평가 범위와 한계", page);
  const msg = "경보 직후까지 확보된 데이터만으로 최종 진단을 평가하는 실험은 하지 않았다";
  const py = CT, ph = 2.95;
  card(s, X0, py, CW, ph, { strong: C.amber });
  text(s, [{ text: "경보 직후까지 확보된 데이터만으로 최종 진단을 평가하는 실험은 " }, { text: "미실시", options: { color: C.amber } }],
    { x: X0 + 0.35, y: py + 0.2, w: CW - 0.7, h: 0.44, fontFace: F.semibold, fontSize: 20, valign: "middle", objectName: "먼저 보일 한계" });
  // 타임라인: 진단 입력(관측 구간)은 주입 전부터 시작해 주입 뒤 2.6~10분 사이에서 끝난다
  const lx = X0 + 0.35, ax = X0 + 2.35, aw = XR - 0.45 - ax, m0 = -2, m1 = 10, xm = (m) => ax + aw * (m - m0) / (m1 - m0);
  const ya = py + 1.12, yb = py + 1.66, rh = 0.36, axy = py + 2.24;
  text(s, "평가한 진단 입력", { x: lx, y: ya, w: 1.95, h: rh, fontFace: F.semibold, fontSize: 14, color: C.blue, valign: "middle" });
  rect(s, xm(m0), ya, xm(2.6) - xm(m0), rh, { fill: { color: C.light }, line: { color: C.blue, width: 1 }, objectName: "관측 구간" });
  text(s, "관측 구간", { x: xm(m0) + 0.1, y: ya, w: 1.2, h: rh, fontSize: 12, color: C.blue, valign: "middle" });
  rect(s, xm(2.6), ya, xm(10) - xm(2.6), rh, { fill: { color: "F7FAFF" }, line: { color: C.blue, width: 1, dashType: "dash" }, objectName: "관측 종료 시점 범위" });
  line(s, xm(3.8), ya - 0.06, 0, rh + 0.12, C.blue, 2);
  text(s, "관측 종료 시점: 주입 뒤 2.6~10분 (중앙값 3.8분)", { x: xm(2.6), y: ya - 0.4, w: xm(10) - xm(2.6), h: 0.32, fontSize: 14, fontFace: F.medium,
                                                          color: C.blue, align: "center" });
  text(s, "미평가", { x: lx, y: yb, w: 1.95, h: rh, fontFace: F.semibold, fontSize: 14, color: C.amber, valign: "middle" });
  rect(s, xm(m0), yb, xm(0.8) - xm(m0), rh, { fill: { color: C.amberBg }, line: { color: C.amber, width: 1.25, dashType: "dash" }, objectName: "미평가 구간" });
  text(s, "경보 직후까지의 데이터만 사용", { x: xm(0.8) + 0.15, y: yb, w: 4, h: rh, fontSize: 14, color: C.amber, valign: "middle" });
  line(s, xm(m0), axy, xm(m1) - xm(m0), 0, C.muted, 1.25);
  line(s, xm(0), ya - 0.12, 0, axy - ya + 0.18, C.navy, 2);      // 주입
  line(s, xm(0.8), yb - 0.08, 0, axy - yb + 0.14, C.amber, 2);   // 경보
  text(s, "주입 전", { x: xm(m0), y: axy + 0.1, w: 0.9, h: 0.3, fontSize: 13, color: C.muted });
  text(s, "주입", { x: xm(0) - 0.4, y: axy + 0.1, w: 0.8, h: 0.3, fontSize: 14, fontFace: F.medium, align: "center" });
  text(s, "경보 (중앙값 48초)", { x: xm(0.8) + 0.05, y: axy + 0.1, w: 2.2, h: 0.3, fontSize: 14, fontFace: F.medium, color: C.amber });
  [[5, "5분"], [10, "10분"]].forEach(([m, t]) => {
    line(s, xm(m), axy - 0.06, 0, 0.12, C.muted, 1);
    text(s, t, { x: xm(m) - 0.4, y: axy + 0.1, w: 0.8, h: 0.3, fontSize: 13, color: C.muted, align: "center" });
  });
  // 짧은 보조 한계
  const cy = py + ph + 0.25, cw = (CW - 0.3) / 2, chh = 1.3;
  [["RE1 단일 벤치마크", "지표만 있는 세 시스템에서 평가"], ["운영자 대상 평가 미실시", "승인 · 반려는 구현했으나 판단 개선은 측정하지 않음"]].forEach(([t, b], i) => {
    const x = X0 + i * (cw + 0.3);
    card(s, x, cy, cw, chh);
    text(s, t, { x: x + 0.35, y: cy + 0.22, w: cw - 0.7, h: 0.38, fontFace: F.semibold, fontSize: 19 });
    text(s, b, { x: x + 0.35, y: cy + 0.7, w: cw - 0.7, h: 0.36, fontSize: 15, color: C.muted });
  });
  notes(s, 12, msg, "최종보고서 3.2절 · 6.8절 · 7장",
    "참고: 타임라인의 2.6~10분은 진단 입력(관측 구간)이 끝나는 시점의 범위다. 관측 구간은 5~20분 길이이고 주입 시점이 구간의 20~80%에 오도록 잘랐으므로, 주입 전 데이터부터 주입 뒤 2.6~10분(중앙값 3.8분)까지가 진단에 쓰였다. 2.6분부터 수집을 시작했다는 뜻이 아니다. 감지 실험의 경보는 주입 뒤 중앙값 48초에 났고, 경보 시점까지 모인 데이터만으로 진단해 최종 정답률을 재는 실험은 하지 않았다. 그림의 주입 전 구간 길이는 개략적으로 그렸다.\n\n화면에서 뺀 세부: 결함 유형 오답 39건 중 21건이 지연 ↔ 패킷 손실 혼동(비공개 조건 373건 기준).");
});

// ---------- 24. 왜 단일 에이전트가 아니라 멀티에이전트인가 (결론 직전, 최종보고서 7장 첫째 항목의 답) ----------
def("whymulti", (page) => {
  const s = contentSlide(4, "왜 단일 에이전트가 아니라 멀티에이전트인가", page);
  const msg = "효과를 낸 것은 에이전트의 수가 아니라, 단일 에이전트가 틀리는 일을 맞는 역할에 맡긴 배치다. 같은 90건에서 단일 Opus 54.4% · $0.098, 역할 분리 82.2% · $0.033";

  // 위: 같은 90건에서 단일 에이전트 대 역할 분리 (막대 = 동시 정답률, 오른쪽 열 = 장애당 API 비용)
  const th = 1.95;
  card(s, X0, CT, CW, th);
  text(s, "같은 90건 · 동시 정답률과 장애당 API 비용", { x: X0 + 0.3, y: CT + 0.16, w: 7.4, h: 0.36, fontFace: F.semibold, fontSize: 18, valign: "middle" });
  text(s, "eval90 · 주입 시각 비공개 · 단일 에이전트 = LLM 하나가 원인 서비스와 결함 유형을 모두 판단",
    { x: X0 + 0.3, y: CT + 0.52, w: 7.4, h: 0.28, fontSize: 12, color: C.muted, valign: "middle" });
  const items = [["단일 에이전트 · Haiku", 49.1, "$0.006"], ["단일 에이전트 · Opus", 54.4, "$0.098"], ["역할 분리 (제안 구성)", 82.2, "$0.033", true]];
  const lx = X0 + 0.3, lw = 2.3, bx = lx + lw + 0.12, bwMax = 4.5, cx = 8.0, cw = 0.85;
  const by = CT + 0.88, bh = 0.96, slot = bh / items.length;
  text(s, "API 비용", { x: cx, y: CT + 0.52, w: cw, h: 0.28, fontSize: 12, color: C.muted, align: "right", valign: "middle" });
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels: items.map((d) => d[0]), values: items.map((d) => d[1]) }], {
    x: bx, y: by, w: bwMax, h: bh, barDir: "bar", catAxisOrientation: "maxMin", layout: { x: 0, y: 0, w: 1, h: 1 },
    chartColors: items.map((d) => (d[3] ? C.blue : C.base)), catAxisHidden: true, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: 100,
    valGridLine: { style: "none" }, catGridLine: { style: "none" }, barGapWidthPct: 60, showValue: false, showLegend: false,
    objectName: "단일 에이전트 대 역할 분리 동시 정답률",
  });
  items.forEach(([lab, v, cost, sel], i) => {
    const ry = by + slot * i, col = sel ? C.blue : C.navy;
    text(s, lab, { x: lx, y: ry, w: lw, h: slot, fontSize: 14, fontFace: sel ? F.semibold : F.regular, color: col, align: "right", valign: "middle" });
    text(s, `${v.toFixed(1)}%`, { x: bx + bwMax * v / 100 + 0.06, y: ry, w: 0.8, h: slot, fontSize: 15, fontFace: F.semibold, color: col, valign: "middle" });
    text(s, cost, { x: cx, y: ry, w: cw, h: slot, fontSize: 15, fontFace: sel ? F.semibold : F.regular, color: sel ? C.teal : C.muted,
                    align: "right", valign: "middle", objectName: `API 비용 ${i + 1}` });
  });
  line(s, 9.2, CT + 0.3, 0, th - 0.6, C.rule, 1);
  text(s, [{ text: "더 큰 단일 모델보다", options: { fontSize: 15, color: C.navy, breakLine: true } },
           { text: "정확도는 높고", options: { fontSize: 20, fontFace: F.semibold, color: C.teal, breakLine: true } },
           { text: "비용은 약 1/3", options: { fontSize: 20, fontFace: F.semibold, color: C.teal } }],
    { x: 9.45, y: CT + 0.3, w: XR - 9.45 - 0.2, h: th - 0.6, valign: "middle", lineSpacingMultiple: 1.1, objectName: "해석" });

  // 가운데: 단일 에이전트의 한계 → 역할을 나눠 한 일 (근거는 모두 373건)
  const my = CT + th + 0.17, mh = 2.1, gap = 0.25, mw = (CW - 2 * gap) / 3;
  const cols = [
    ["모델을 키워도 같은 유형을 놓침", "결함 유형은 분류기가 판별", "373건에서 가장 큰 향상 +33.2%p"],
    ["자기 진단을 스스로 검증하지 못함", "Supervisor · 독립 검증", "원인 서비스 오답 11건 정정 (373건)"],
    ["쉬운 사례에도 같은 비용을 씀", "확실한 사례는 관문에서 종료", "독립 검증은 373건 중 76건(20%)에만"],
  ];
  cols.forEach(([lim, sol, ev], i) => {
    const x = X0 + i * (mw + gap), ix = x + 0.3, iw = mw - 0.55;
    card(s, x, my, mw, mh);
    text(s, "단일 에이전트는", { x: ix, y: my + 0.16, w: iw, h: 0.28, fontSize: 13, color: C.muted, valign: "middle" });
    text(s, lim, { x: ix, y: my + 0.44, w: iw, h: 0.36, fontFace: F.semibold, fontSize: 16, color: C.amber, valign: "middle", objectName: `한계 ${i + 1}` });
    arrow(s, ix + 0.12, my + 0.88, 0, 0.26, C.blue, 1.75);
    text(s, "역할 분리", { x: ix + 0.34, y: my + 0.87, w: 1.5, h: 0.28, fontSize: 12, color: C.blue, valign: "middle" });
    round(s, x + 0.15, my + 1.2, mw - 0.3, 0.76, { fill: { color: C.light }, line: { color: C.light, width: 0 } });
    text(s, sol, { x: ix, y: my + 1.24, w: iw, h: 0.36, fontFace: F.semibold, fontSize: 17, color: C.blue, valign: "middle", objectName: `역할 ${i + 1}` });
    text(s, ev, { x: ix, y: my + 1.58, w: iw, h: 0.32, fontSize: 13.5, color: C.navy, valign: "middle", objectName: `근거 ${i + 1}` });
  });

  // 아래: 답 (최종보고서 7장). 후속 절차의 평균 효과가 작다는 점도 함께 둔다
  const ay = my + mh + 0.17, ah = 0.72;
  round(s, X0, ay, CW, ah, { fill: { color: C.bg }, line: { color: C.blue, width: 1.25 }, objectName: "답" });
  text(s, runs(["핵심은 에이전트의 수가 아니라 ", ["단일 에이전트가 틀리는 일을 맞는 역할에 맡긴 배치"]]),
    { x: X0 + 0.35, y: ay + 0.05, w: CW - 0.7, h: 0.38, fontFace: F.semibold, fontSize: 18, valign: "middle" });
  text(s, "후속 절차의 효과는 373건 평균 +2.4%p로 작지만, 정정 9건은 모두 독립 검증을 수행한 76건에서 나왔다 (18장)",
    { x: X0 + 0.35, y: ay + 0.42, w: CW - 0.7, h: 0.26, fontSize: 13, color: C.muted, valign: "middle" });

  s.addNotes([
    `핵심 메시지: ${msg}`,
    "출처: 최종보고서 7장 첫째 항목 · 6.4절 표 7(eval90 구성 비교) · 5.4절 표 4 · 6.5절 | 단일 에이전트 = 4장의 ReAct 방식 단일 에이전트(Haiku 단독 · Opus 단독). Haiku 단독은 3~6회 평균, Opus 단독은 1회 실행, 제안 구성 $0.033은 Supervisor 실행 기록에 관문 규칙을 적용한 기록 재현 평균(373건 직접 실행에서 같은 90건을 추린 값은 82.2% · $0.031).",
    "참고: 위 그래프의 Opus 단독 비교에는 분류기 유무가 섞여 있다. 이 장의 질문이 바로 'LLM 하나에 모두 맡길 것인가'라서 단일 에이전트 기준으로 보였다. 같은 분류기를 붙인 Opus 구성(84.4% · $0.099)과의 구조 비교는 17장이다. eval90에서 Haiku에 분류기만 붙인 구성은 78.9%였다(표 7).",
    "참고: 원인 서비스 정정 11건은 첫 진단이 서비스를 틀린 54건 중 후속 절차가 바로잡은 수다(원인 서비스 정확도 85.5% → 88.5%, 끝내 틀린 43건 = 54 − 11이라 맞던 서비스를 틀리게 바꾼 사례는 없다). 서비스 · 유형 동시 정답 기준 정정 9건과는 다른 수치다. 분류기는 진단이 지목한 서비스의 유형만 정하므로 원인 서비스를 바꿀 수 없다.",
    "참고: 처리 경로 — 관문 종료 144건(39%), Supervisor 검토 후 종료 153건(41%), 독립 검증 76건(20%). Supervisor는 관문을 통과하지 못한 229건에만 호출된다.",
    "참고: 사람 확인 표시 — 분류기까지만 쓰면 오답 66건이 아무 표시 없이 운영자에게 가지만, 최종 구성은 9건을 고치고 38건에 표시를 붙여 표시 없이 나간 오답이 19건이었다. 단순 확률 규칙으로도 표시는 어느 정도 가능하므로 후속 절차 전체의 이점이다.",
    "참고: Supervisor 자체가 단순 확률 규칙보다 정확한지는 90건에서 통계적으로 확인되지 않았다(표 9, 예상 질문 Q2). 이 결론은 단순한 단일 에이전트가 손으로 설계한 멀티에이전트보다 낫다는 보고[13]와도 모순되지 않는다(최종보고서 7장).",
  ].join("\n\n"));
});

// ---------- 25. 결론 ----------
def("conclusion", (page) => {
  const s = contentSlide(4, "결론", page);
  const big = "가장 큰 성능 향상은 결함 유형 분류에서";
  const ph = 2.6;
  round(s, X0, CT, CW, ph, { fill: { color: C.light }, line: { color: C.blue, width: 1.25 }, objectName: "결론 1" });
  icon(s, "branch", X0 + 0.5, CT + 0.4, 0.62);
  const tx = X0 + 1.45, tw = CW - 1.8;
  text(s, runs(["가장 큰 성능 향상은 ", ["결함 유형 분류"], "에서"]), { x: tx, y: CT + 0.28, w: tw, h: 0.72, bold: true, fontSize: 38, valign: "middle" });
  text(s, [{ text: "동시 정답률  ", options: { fontSize: 20, color: C.muted } },
           { text: "49.1%", options: { fontFace: F.semibold, color: C.muted } }, { text: "  →  ", options: { color: C.muted } },
           { text: "82.3%", options: { fontFace: F.semibold, color: C.teal } }, { text: "  →  최종 ", options: { color: C.muted, fontSize: 24 } },
           { text: "84.7%", options: { fontFace: F.semibold, color: C.blue } }],
    { x: tx, y: CT + 1.08, w: tw, h: 0.8, fontSize: 40, valign: "middle", objectName: "결과 1 수치" });
  text(s, "RE1 373건 · 주입 시각 비공개 · 단일 LLM → + 결함 유형 분류기 → + 후속 절차",
    { x: tx, y: CT + 1.95, w: tw, h: 0.38, fontSize: 15, color: C.muted, valign: "middle" });
  const cy = CT + ph + 0.22, cw = (CW - 0.3) / 2, ch = 1.75;
  [["search", "어려운 사례의 추가 정정", "32.9% → 44.7%", "독립 검증을 수행한 76건 · 오답 9건 정정", C.blue],
   ["chart", "같은 분류기를 쓴 Opus 구성 대비", "API 비용 약 1/3", "동일 90건 · 동시 정답률 차이 유의하지 않음", C.teal]].forEach(([ic, t, v, d, col], i) => {
    const x = X0 + i * (cw + 0.3);
    card(s, x, cy, cw, ch);
    icon(s, ic, x + 0.35, cy + 0.28, 0.4);
    text(s, t, { x: x + 0.9, y: cy + 0.22, w: cw - 1.15, h: 0.42, fontFace: F.semibold, fontSize: 18, color: C.muted, valign: "middle" });
    text(s, v, { x: x + 0.9, y: cy + 0.68, w: cw - 1.15, h: 0.58, fontFace: F.semibold, fontSize: 28, color: col, valign: "middle" });
    text(s, d, { x: x + 0.9, y: cy + 1.28, w: cw - 1.15, h: 0.32, fontSize: 15, valign: "middle" });
  });
  text(s, [{ text: "구현  ", options: { fontFace: F.semibold, color: C.muted } }, { text: "경보 확인부터 원인 분석, 승인 · 반려까지 데스크톱 앱으로 연결" }],
    { x: X0, y: cy + ch + 0.12, w: CW, h: 0.32, fontSize: 15, valign: "middle", objectName: "구현" });
  notes(s, 13, `${big} 나왔다 (동시 정답률 49.1% → 82.3% → 최종 84.7%)`, "최종보고서 8장",
    "참고: 화면의 세 결과 — ① 373건 비공개 조건 동시 정답률 49.1% → 82.3% → 최종 84.7%, ② 독립 검증을 수행한 76건에서 32.9% → 44.7%(오답 9건 정정), ③ 같은 분류기를 붙인 Opus 구성 대비 장애당 API 비용 약 1/3($0.033 대 $0.099, eval90 90건, 동시 정답률 차이 통계적으로 유의하지 않음).\n\n화면에서 뺀 내용: 사람 확인 표시 없이 운영자에게 전달된 오답은 분류기까지만 쓰면 66건(373 − 307)이고, 최종 구성에서는 9건을 고치고 38건에 표시를 붙여 19건이었다. 단순한 확률 규칙으로도 표시는 어느 정도 가능하므로(최종보고서 6.6절) Supervisor만의 효과로 말하지 않는다.");
});

// ---------- 26. 감사합니다 ----------
def("end", (page) => {
  section("마무리");
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: "마무리" });
  khu(s, "dark");
  course(s, "dark");
  text(s, "감사합니다", { x: 0, y: 2.85, w: W, h: 1.3, fontFace: F.regular, bold: true, fontSize: 60, color: C.onDark, align: "center", valign: "middle" });
  const REPORT = "https://github.com/sumin0218/graduate_project/blob/main/" + encodeURI("reports/최종보고서.pdf");
  const RCAEVAL = "https://github.com/phamquiluan/RCAEval";
  const KHU = "https://www.khu.ac.kr/kor/user/contents/view.do?menuNo=200029";
  const soft = { color: C.onDarkSoft };
  const head = (t) => ({ text: t, options: { fontFace: F.semibold, color: C.onDark } });
  const plain = (t, br = false) => ({ text: t, options: Object.assign(br ? { breakLine: true } : {}, soft) });
  const link = (t, url) => ({ text: t, options: { hyperlink: { url }, color: C.onDarkSoft } });
  text(s, [
    head("자료 출처: "), link("최종보고서", REPORT), plain(", "), link("RCAEval 벤치마크(RE1)", RCAEVAL), plain(", 본 프로젝트 데스크톱 앱 화면", true),
    head("선행 연구: "), plain("BARO, NSigma, ε-Diagnosis, mABC, Luo 등, Bi 등 (서지 사항은 최종보고서 참고문헌)", true),
    head("로고: "), link("경희대학교 UI", KHU), plain(", "), link("Claude 워드마크(Anthropic)", "https://claude.com/"), plain(", "),
    link("OpenAI 워드마크(OpenAI)", "https://openai.com/brand/"), plain("    "), head("아이콘: "), plain("직접 제작"),
  ], { x: X0, y: 5.9, w: CW, h: 0.88, fontSize: 11, lineSpacingMultiple: 1.25, objectName: "출처" });
  footer(s, page, { dark: true });
  notes(s, 14, null, null, "참고: 로고는 각 기관 · 회사의 공식 사이트에서 받은 원본을 비율과 색을 바꾸지 않고 썼다. 독립 검증 모델은 OpenAI API로 호출했다. 16장의 문헌 보고치(Luo 등 · Muhammad 등)는 노트로 옮겼고, 화면에 남지 않은 Muhammad 등은 출처 목록에서 뺐다.");
});

// ---------- 발표자 노트: 대본 + 참고 ----------
// 마크다운 대본에서 장 번호별 본문과 예상 질문을 읽는다. 굵게(**) · 코드(`) 표시와 대사 따옴표는 지운다.
function cleanBlock(src, paraSep) {
  return src.split(/\n\s*\n/).map((para) => para.split("\n").map((l) => l.trim()).filter(Boolean)
    .map((l) => l.replace(/\*\*/g, "").replace(/`/g, "").replace(/^"(.*)"$/, "$1").replace(/^\(\s*(.*?)\s*\)$/, "($1)"))
    .join("\n")).filter(Boolean).join(paraSep);
}
function loadScript(file) {
  const md = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const byPage = {};
  let qa = "";
  for (const part of md.split(/\n(?=## )/)) {
    const head = part.split("\n")[0], body = part.split("\n").slice(1).join("\n").split(/\n---\s*(\n|$)/)[0];
    const m = head.match(/^## (\d+)\. .+? `\(([^)]+)\)`/);
    if (m) byPage[Number(m[1])] = { time: m[2], text: cleanBlock(body, "\n") };
    else if (head.startsWith("## 예상 질문")) qa = cleanBlock(body, "\n\n");
  }
  return { byPage, qa };
}
const REF = /^(핵심 메시지|출처|참고|화면에서 뺀|예상 질문)/;
function composeNotes(page, old) {
  const sc = SCRIPT.byPage[page];
  if (!sc) throw new Error(`대본에 ${page}장이 없다`);
  const ref = String(old).split(/\n\n/).map((x) => x.trim()).filter((x) => REF.test(x));
  const out = [`[대본 · 약 ${sc.time}]`, sc.text];
  if (page === TOTAL && SCRIPT.qa) out.push("", "──────────", "[예상 질문과 답]", SCRIPT.qa);
  if (ref.length) out.push("", "──────────", "[참고 · 화면에서 뺀 수치와 출처]", ref.join("\n\n"));
  return out.join("\n");
}

// ---------- 생성 ----------
TOTAL = SLIDES.length;
if (TOTAL !== 26) throw new Error(`26장이어야 한다: ${TOTAL}`);
// 슬라이드별 대본: 모든 장의 addNotes를 가로채 대본을 맨 앞에 붙인다 (장마다 addNotes는 한 번만 부른다).
const SCRIPT = loadScript(path.join(ROOT, "presentation", "대본", "최종발표_심사용_26장_대본.md"));
let CUR = 0;
const addSlideRaw = pres.addSlide.bind(pres);
pres.addSlide = (opts) => {
  const slide = addSlideRaw(opts);
  const addNotesRaw = slide.addNotes.bind(slide);
  slide.addNotes = (t) => addNotesRaw(composeNotes(CUR, t));
  return slide;
};
SLIDES.forEach((fn, i) => { CUR = i + 1; fn(i + 1); });

async function patchDeck(file) {
  const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/theme\/theme\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    for (const tag of ["majorFont", "minorFont"]) {
      xml = xml.replace(new RegExp(`<a:${tag}>[\\s\\S]*?</a:${tag}>`), (block) => block
        .replace(/<a:ea typeface="[^"]*"\/>/, `<a:ea typeface="${F.regular}"/>`)
        .replace(/<a:font script="Hang" typeface="[^"]*"\/>/, `<a:font script="Hang" typeface="${F.regular}"/>`));
    }
    zip.file(name, xml);
  }
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    xml = xml.replace(/ lang="en-US"/g, ' lang="ko-KR" altLang="en-US"')
      .replace(/<a:pPr(?![^>]*eaLnBrk)/g, '<a:pPr eaLnBrk="0"').replace(/<a:p>(?!<a:pPr)/g, '<a:p><a:pPr eaLnBrk="0"/>');
    zip.file(name, xml);
  }
  const clean = new JSZip();
  for (const [name, entry] of Object.entries(zip.files)) {
    if (!entry.dir) clean.file(name, await entry.async("uint8array"), { createFolders: false });
  }
  fs.writeFileSync(file, await clean.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  await patchDeck(OUT);
  console.log("wrote", OUT, `(${TOTAL} slides)`);
})();
