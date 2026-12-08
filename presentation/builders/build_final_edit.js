// 최종 발표 최종 편집판 (16:9, 16장). 수치 · 표본 수 · 실험 조건 · 앱 캡처 · 노트는 메시지 수정판과 같다.
// 본문(3~15장): 위 파란 띠(경희대 로고 + 진행 목차 + 과목명) → 제목 + 구분선(고정) → 장마다 다른 근거 배치.
// 핵심 문구는 제목 아래 고정 행이 아니라 해당 막대 · 표 · 카드 · 화면 옆에 둔다. 2~15장 아래에는 얇은 파란 띠(프로젝트명 · 쪽).
// 발표자 노트는 build_final.js의 노트를 그대로 앞에 두고, 화면에서 뺀 설명과 출처를 뒤에 덧붙인다.
// 실행: node presentation/builders/build_final_edit.js → presentation/final/build/final_edit_raw.pptx
//       이어서 presentation/builders/finish_final_edit.ps1 (글꼴 포함 저장 + PDF)
// 자산: designfix_assets.py (그라데이션 · 선형 아이콘), message_assets.py (경희대 · Claude · OpenAI 공식 로고)
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..", "..");
const ASSETS = path.join(ROOT, "presentation", "final", "assets");
const LOGO = (name) => path.join(ASSETS, "logos", `${name}.png`);
const ICON = (name, color = "blue") => path.join(ASSETS, "icons", `${name}_${color}.png`);
const OUT = path.join(ROOT, "presentation", "final", "build", "final_edit_raw.pptx");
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
  name: "RCA Final Edit", headFontFace: F.regular, bodyFontFace: F.regular,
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
// 아래쪽: 2~15장은 얇은 파란 띠 안에 흰 글자, 1 · 16장(그라데이션)은 띠 없이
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
  text(s, "역할 분리형 멀티에이전트 기반\n장애 근본 원인 분석", { x, y: 2.55, w: 11.5, h: 1.95, fontFace: F.regular, bold: true, fontSize: 50,
                                                    color: C.onDark, lineSpacingMultiple: 1.1, objectName: "제목" });
  text(s, "손수민 · 컴퓨터공학과 21학번", { x, y: 4.95, w: 8, h: 0.45, fontFace: F.medium, fontSize: 22, color: C.onDark, objectName: "발표자" });
  text(s, "허의남 교수", { x, y: 5.45, w: 8, h: 0.4, fontSize: 19, color: "DCE7FF", objectName: "지도교수" });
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
  const starts = ["background", "design", "results", "case", "discussion"].map(pageOf);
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
  s.addNotes("발표는 연구 배경, 시스템 설계, 실험 결과, 사례 및 구현, 논의 및 결론 순서로 진행합니다. 핵심 결과는 7쪽의 단계별 진단 성능입니다.");
});

// ---------- 3. 장애 대응의 두 질문 ----------
def("background", (page) => {
  const s = contentSlide(0, "장애 대응의 두 질문", page);
  const msg = "조치를 정하려면 원인 서비스와 결함 유형을 함께 알아야 한다";
  const iw = 5.85, ih = iw * 520 / 888, ix = X0 + 0.12, iy = CT + 0.12, fr = X0 + iw + 0.24;
  round(s, X0, CT, iw + 0.24, ih + 0.24, { fill: { color: C.navy }, line: { color: C.frame, width: 1 } });
  s.addImage({ path: path.join(ASSETS, "anomaly_order.png"), x: ix, y: iy, w: iw, h: ih, objectName: "이상 발생 순서 화면",
               altText: "서비스별 이상 발생 순서 화면 (Sock Shop re1-ss-0030)" });
  text(s, "관측: 여러 서비스 지표가 차례로 변함", { x: X0, y: CT + ih + 0.42, w: iw, h: 0.38, fontFace: F.medium, fontSize: 18 });
  text(s, "Sock Shop 장애 re1-ss-0030", { x: X0, y: CT + ih + 0.8, w: iw, h: 0.32, fontSize: 15, color: C.muted });
  const cx = 7.2, cw = XR - cx, ch = 1.95, gap = 0.3;
  [["어느 서비스에서", "user 서비스", "원인 서비스", C.navy], ["어떤 결함이", "디스크 과부하", "결함 유형", C.blue]].forEach(([q, a, tag, col], i) => {
    const y = CT + i * (ch + gap);
    card(s, cx, y, cw, ch);
    text(s, q, { x: cx + 0.35, y: y + 0.3, w: cw - 2.3, h: 0.4, fontFace: F.semibold, fontSize: 21 });
    badge(s, tag, cx + cw - 1.75, y + 0.3, 1.45, 0.4, { tone: "blue", size: 14 });
    text(s, a, { x: cx + 0.35, y: y + 0.9, w: cw - 0.7, h: 0.8, fontFace: F.semibold, fontSize: 40, color: col });
  });
  arrow(s, fr, iy + ih * 0.377, cx - fr, 0, C.blue, 1.75);   // 화면의 원인 행(user) → 첫 카드
  notes(s, 1, msg, "최종보고서 1장 · 그림 3 (데스크톱 앱 장애 분석 화면)");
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
  notes(s, 2, msg, "최종보고서 표 4 · 그림 5 | RE1 373건, 주입 시각 비공개 조건, 1회 실행",
    "참고: '정답 0건'은 디스크 과부하 75건 · 패킷 손실 74건 가운데 맞힌 사례가 0건이라는 뜻이다.");
});

// ---------- 5. 역할 분리형 RCA 구조 ----------
def("design", (page) => {
  const s = contentSlide(1, "역할 분리형 RCA 구조", page);
  const msg = "진단은 LLM이, 결함 유형 판별은 분류기가 맡고, 불확실한 결과만 추가로 검증한다";
  const DASH = { color: C.navy, width: 1.25, dashType: "dash" };
  const y1 = 2.2, h = 1.3, my = y1 + h / 2, bot = y1 + h;
  node(s, 0.6, y1, 1.7, h, "장애 감지", ["선별 모델"], { ic: "wave" });
  arrow(s, 2.3, my, 1.45, 0);
  text(s, "경보", { x: 2.3, y: my - 0.42, w: 1.45, h: 0.32, fontSize: 15, color: C.blue, align: "center", fontFace: F.medium });
  text(s, "운영자가\n분석 시작", { x: 2.3, y: my + 0.08, w: 1.45, h: 0.5, fontSize: 13, color: C.blue, align: "center", lineSpacingMultiple: 1.0 });
  const dx = 3.75, dw = 1.95, dc = dx + dw / 2;
  node(s, dx, y1, dw, h, "진단", [{ vendor: "claude", model: "Haiku 5.5" }, "필요 시 Opus 5.5"]);
  arrow(s, dx + dw, my, 0.3, 0);
  node(s, 6.0, y1, 2.05, h, "결함 유형 분류", ["학습 분류기"], { strong: true, ic: "branch" });
  arrow(s, 8.05, my, 0.3, 0);
  const gx = 8.35, gw = 1.95, gc = gx + gw / 2, ox = 11.25;
  node(s, gx, y1, gw, h, "규칙 관문", ["최고 분류 확률 ≥ 0.9", "의문 표시 없음"], { size: 13 });
  arrow(s, gx + gw, my, ox - gx - gw, 0);
  text(s, "추가 검증\n생략", { x: gx + gw, y: my - 0.62, w: ox - gx - gw, h: 0.56, fontSize: 13, color: C.blue, align: "center",
                              fontFace: F.medium, lineSpacingMultiple: 1.0 });
  node(s, ox, y1, XR - ox, h, "운영자", ["승인 · 반려"], { ic: "check" });
  const oc = ox + (XR - ox) / 2;
  // 추가 검증 영역 (점선 경로)
  const ry = 4.0, rh = 2.45, rx = dx, rw = XR - dx;
  round(s, rx, ry, rw, rh, { fill: { color: C.canvas }, line: { color: C.frame, width: 1, dashType: "dash" }, objectName: "추가 검증 영역" });
  text(s, "추가 검증 · 불확실한 사례", { x: dc + 0.17, y: ry + 0.16, w: 4.5, h: 0.35, fontFace: F.semibold, fontSize: 16, color: C.navy });
  const ny = ry + 0.62, nh = 1.15, sw = 1.95, sx = gc - sw / 2;
  node(s, 6.0, ny, 2.05, nh, "독립 검증", [{ vendor: "openai", model: "GPT-6.1 Sol" }], { ic: "search" });
  node(s, sx, ny, sw, nh, "Supervisor", [{ vendor: "claude", model: "Sonnet 5.5" }]);
  s.addShape(pres.shapes.LINE, { x: 8.05, y: ny + nh / 2, w: sx - 8.05, h: 0, line: Object.assign({ beginArrowType: "triangle", endArrowType: "triangle" }, DASH) });
  arrow(s, gc, bot, 0, ny - bot, C.navy, 1.25, { line: { dashType: "dash" } });
  text(s, "그 외", { x: gc + 0.12, y: bot + 0.06, w: 1.0, h: 0.3, fontSize: 14, color: C.navy, fontFace: F.medium });
  const by = ry + rh - 0.32;
  line(s, gc, ny + nh, 0, by - ny - nh, C.navy, 1.25, { line: DASH });
  line(s, dc, by, gc - dc, 0, C.navy, 1.25, { line: DASH });
  arrow(s, dc, bot, 0, by - bot, C.navy, 1.25, { flipV: true, line: { dashType: "dash" } });
  text(s, "재진단 · 승급", { x: dc + 0.12, y: by - 0.38, w: 2.0, h: 0.32, fontSize: 14, color: C.navy });
  line(s, sx + sw, ny + nh / 2, oc - sx - sw, 0, C.navy, 1.25, { line: DASH });
  arrow(s, oc, bot, 0, ny + nh / 2 - bot, C.navy, 1.25, { flipV: true, line: { dashType: "dash" } });
  // 범례: 감지 노드 아래 빈 곳
  line(s, X0, 5.5, 0.55, 0, C.blue, 1.75);
  text(s, "기본 경로", { x: X0 + 0.65, y: 5.36, w: 1.6, h: 0.3, fontSize: 14, color: C.muted });
  line(s, X0, 5.9, 0.55, 0, C.navy, 1.25, { line: DASH });
  text(s, "추가 검증 경로", { x: X0 + 0.65, y: 5.76, w: 1.9, h: 0.3, fontSize: 14, color: C.muted });
  notes(s, 3, msg, "최종보고서 그림 1 · 표 2 · 5장",
    "참고: Claude 계열은 진단(Haiku 5.5, 필요 시 Opus 5.5)과 Supervisor(Sonnet 5.5), 독립 검증은 OpenAI API로 호출한 GPT-6.1 Sol이다(ChatGPT 서비스가 아님). 규칙 관문은 최고 분류 확률이 0.9 이상이고 의문 표시가 없을 때 통과해 추가 검증을 생략한다. 재진단은 최대 2회, 사례당 비용 상한은 코드로 강제한다.");
});

// ---------- 6. 평가 설계 ----------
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
  [{ n: "373건", role: "전체 평가", what: "단계별 성능 · 결함 유형별 정확도 · 장애 감지", sub: "RE1 · 3개 시스템 · 결함 유형 5종",
     note: "5겹 분할: 학습하는 모델(감지 선별 · 결함 유형 분류기)의 시험 사례를 학습에서 제외", strong: null, col: C.navy },
   { n: "90건", role: "구성 비교 (eval90)", what: "구성 간 비교 · Opus 단독 비교 · 3회 반복", sub: "373건 중 같은 90건으로 고정",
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
    "참고: RE1은 3개 시스템 × 서비스 5개 × 결함 유형 5종이며 데이터 결함 2건을 뺀 373건을 썼다. 비공개 조건에서는 주입 시점이 관측 구간의 20~80% 어딘가에 오도록 잘랐다. 학습하는 모델(감지 선별 모델 · 결함 유형 분류기)은 5겹 분할로 시험 사례를 학습에서 뺐다. 373건은 전체 성능(7 · 8 · 11장), eval90 90건은 구성 비교 · 3회 반복 · Opus 단독 비교(9 · 10장)에 썼다.");
});

// ---------- 7. 단계별 진단 성능 (핵심) ----------
def("results", (page) => {
  const s = contentSlide(2, "단계별 진단 성능", page);
  const msg = "가장 큰 향상은 분류기를 붙였을 때 나왔다 (+33.2%p)";
  const ax = X0, aw = CW, ay = CT, ah = 4.7;
  round(s, ax, ay, aw, ah, { fill: { color: "F5F8FE" }, line: { color: C.frame, width: 1 }, objectName: "핵심 영역" });
  badge(s, "동시 정답률 · 주입 시각 비공개 373건", ax + 0.25, ay + 0.22, 4.1, 0.4, { size: 14 });
  // 세로 막대: 차트 틀 = 그림 영역(축 · 눈금 없음). 막대 위치를 계산해 증가량 표시를 붙인다.
  const cx = 0.9, cw = 11.5, cy = 2.75, ch = 3.2, n = 3, gap = 2.0, max = 100;
  const vals = [49.1, 82.3, 84.7], names = ["Claude Haiku 단독", "첫 진단 + 분류기", "최종 구성"];
  const slot = cw / n, bw = slot / (1 + gap), ctr = (i) => cx + slot * (i + 0.5), top = (v) => cy + ch - ch * v / max;
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels: names, values: vals }], {
    x: cx, y: cy, w: cw, h: ch, barDir: "col", layout: { x: 0, y: 0, w: 1, h: 1 }, chartColors: [C.base, C.blue, C.blue],
    catAxisHidden: true, valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: max, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    barGapWidthPct: gap * 100, showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: '0.0"%"', dataLabelFontFace: "+mn-lt",
    dataLabelFontSize: 26, dataLabelFontBold: true, dataLabelColor: C.navy, showLegend: false, objectName: "단계별 동시 정답률 차트",
  });
  names.forEach((nm, i) => text(s, nm, { x: ctr(i) - 1.4, y: cy + ch + 0.1, w: 2.8, h: 0.36, fontFace: i ? F.semibold : F.medium, fontSize: 17,
                                         color: i ? C.navy : C.muted, align: "center" }));
  line(s, cx, cy + ch, cw, 0, C.frame, 1);
  // 첫 상승: 분류기 추가 +33.2%p (가장 강한 강조)
  const r1 = ctr(0) + bw / 2, l2 = ctr(1) - bw / 2;
  line(s, r1, top(vals[0]), l2 - r1, 0, C.teal, 1.25, { line: { color: C.teal, width: 1.25, dashType: "dash" } });
  arrow(s, l2 - 0.14, top(vals[1]) + 0.03, 0, top(vals[0]) - top(vals[1]) - 0.03, C.teal, 2.25, { flipV: true });
  const bw1 = 1.95, bh1 = 0.98, bx1 = l2 - 0.3 - bw1, by1 = (top(vals[0]) + top(vals[1])) / 2 - bh1 / 2;
  round(s, bx1, by1, bw1, bh1, { fill: { color: C.teal }, line: { color: C.teal, width: 1 }, objectName: "분류기 추가 증가량" }, R_BADGE);
  text(s, [{ text: "분류기 추가", options: { fontSize: 15, fontFace: F.medium, breakLine: true } }, { text: "+33.2%p", options: { fontSize: 28, fontFace: F.semibold } }],
    { x: bx1, y: by1, w: bw1, h: bh1, color: C.bg, align: "center", valign: "middle", lineSpacingMultiple: 0.95 });
  // 후속 단계: +2.4%p와 9건 추가 정정을 한 곳에
  const r2 = ctr(1) + bw / 2, l3 = ctr(2) - bw / 2, bw2 = 2.1, bx2 = (r2 + l3) / 2 - bw2 / 2, by2 = top(vals[1]) + 0.25;
  line(s, r2, top(vals[1]), l3 - r2, 0, C.teal, 1, { line: { color: C.teal, width: 1, dashType: "dash" } });
  round(s, bx2, by2, bw2, 0.8, { fill: { color: C.tealBg }, line: { color: C.teal, width: 1 }, objectName: "후속 단계 증가량" }, R_BADGE);
  text(s, [{ text: "후속 검증 +2.4%p", options: { fontFace: F.semibold, color: C.teal, fontSize: 15, breakLine: true } },
           { text: "오답 9건 추가 정정", options: { fontSize: 14 } }],
    { x: bx2, y: by2, w: bw2, h: 0.8, align: "center", valign: "middle", lineSpacingMultiple: 1.05 });
  notes(s, 5, msg, "최종보고서 표 4 · 그림 4 · 6.2절 | RE1 373건, 주입 시각 비공개 조건, 1회 실행",
    "참고: 49.1% → 82.3%(+33.2%p)는 첫 진단에 분류기를 붙인 효과, 82.3% → 84.7%(+2.4%p)는 후속 단계(규칙 관문 · Supervisor · 독립 검증 · 재진단)의 효과다. 후속 단계는 오답 9건을 정정했고 정답을 오답으로 바꾼 사례는 없었다(McNemar p=0.004). 세 값은 같은 실행 기록에서 뽑은 단계별 답이다.");
});

// ---------- 8. 결함 유형별 정확도 ----------
def("types", (page) => {
  const s = contentSlide(2, "결함 유형별 정확도", page);
  const msg = "디스크 과부하 · 패킷 손실은 크게 개선됐고, CPU 과부하 정확도는 낮아졌다";
  const pw = 8.35, py = CT, ph = 4.6;
  card(s, X0, py, pw, ph);
  const labels = ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"];
  s.addChart(pres.charts.BAR, [{ name: "Claude Haiku 단독", labels, values: [96, 97, 0, 65, 0] }, { name: "최종 구성", labels, values: [89, 97, 92, 84, 85] }],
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

// ---------- 9. Opus 단독 비교 ----------
def("opus", (page) => {
  const s = contentSlide(2, "Opus 단독 비교", page);
  const msg = "같은 90건에서 최종 구성은 두 항목을 더 자주 함께 맞혔고, API 비용은 약 1/3이었다";
  chips(s, [["같은 90건 · 주입 시각 비공개", 3.4]]);
  const B = { pt: 1, color: C.frame };
  const head = (t) => ({ text: t, options: { fontFace: F.semibold, fontSize: 19, color: C.bg, fill: { color: C.navy }, align: "center",
                                              border: [{ pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }, { pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }] } });
  const cell = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 22, align: "center", color: C.navy, border: [B, B, B, B] }, o) });
  const hl = { fill: { color: C.light } };
  const rows = [
    [head("구성"), head("원인 서비스"), head("동시 정답률"), head("장애당 API 비용"), head("실행 조건")],
    [cell(""), cell("90.0%", { fontFace: F.semibold }), cell("54.4%", { color: C.muted }), cell("$0.098", { color: C.muted }),
     cell("Opus 1회 실행", { align: "left", fontSize: 16, color: C.muted })],
    [cell("최종 구성", Object.assign({ fontFace: F.semibold }, hl)), cell("86.7%", hl),
     cell("82.2%", Object.assign({ fontFace: F.semibold, color: C.teal }, hl)), cell("$0.031", Object.assign({ fontFace: F.semibold, color: C.teal }, hl)),
     cell("373건 실행 중 같은 90건", Object.assign({ align: "left", fontSize: 16, color: C.muted }, hl))],
  ];
  const ty = CT + 0.65, rh = [0.75, 1.3, 1.3], colW = [3.0, 1.95, 1.95, 2.3, 2.93];
  s.addTable(rows, { x: X0, y: ty, w: CW, colW, rowH: rh, fontFace: F.regular, valign: "middle", objectName: "Opus 비교 표" });
  modelTag(s, "claude", "Opus 5.5 단독", { y: ty + rh[0] + (rh[1] - 0.4) / 2, rowH: 0.4, center: X0 + colW[0] / 2, size: 20, color: C.navy, logoH: 0.19 });
  rect(s, X0, ty + rh[0] + rh[1], CW, rh[2], { fill: { type: "none" }, line: { color: C.blue, width: 2 }, objectName: "최종 구성 행 강조" });
  // 표 바로 아래: 열에 맞춘 결과
  const ny = ty + rh[0] + rh[1] + rh[2] + 0.18, c1 = X0 + colW[0], c2 = c1 + colW[1];
  text(s, "↑ Opus 단독 +3.3%p", { x: c1 - 0.3, y: ny, w: colW[1] + 0.6, h: 0.36, fontFace: F.semibold, fontSize: 15, wrap: false, color: C.amber, align: "center" });
  text(s, "↑ 동시 정답률 +27.8%p · API 비용 약 1/3", { x: c2, y: ny, w: colW[2] + colW[3], h: 0.36, fontFace: F.semibold, fontSize: 17, color: C.teal, align: "center" });
  notes(s, 7, msg, "최종보고서 표 4 · 6.2절 | eval90 90건, 주입 시각 비공개 조건. Opus 단독 1회 실행, 최종 구성은 373건 실행 중 같은 90건",
    "참고: '두 항목'은 원인 서비스와 결함 유형이다. 원인 서비스 정확도만 보면 Opus 단독(90.0%)이 최종 구성(86.7%)보다 3.3%p 높다. 이 장의 $0.031은 전체 373건을 직접 실행한 기록에서 같은 90건을 추린 값(표 4)이다.");
});

// ---------- 10. Opus + 분류기 비교 ----------
def("opuscls", (page) => {
  const s = contentSlide(2, "Opus + 분류기 비교", page);
  const msg = "동시 정답률 차이는 통계적으로 유의하지 않았고, 관문 재현 구성의 API 비용은 약 1/3이었다";
  chips(s, [["eval90 90건 · 주입 시각 비공개", 3.6]]);
  const labels = ["Opus + 분류기", "최종 구성*"];
  const half = CW / 2, lx = X0, rx = X0 + half, py = CT + 0.65, ph = 3.1;
  card(s, X0, py, CW, ph);
  line(s, rx, py + 0.2, 0, ph - 0.4, C.frame, 1);
  panelTitle(s, "동시 정답률", lx + 0.35, py + 0.2, half - 0.7);
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels, values: [84.4, 82.2] }],
    bars({ x: lx + 0.1, y: py + 0.7, w: half - 0.3, h: 2.2, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 118,
           dataLabelFormatCode: '0.0"%"', objectName: "동시 정답률 차트" }));
  panelTitle(s, "장애당 API 비용", rx + 0.35, py + 0.2, half - 0.7);
  s.addChart(pres.charts.BAR, [{ name: "API 비용", labels, values: [0.099, 0.033] }],
    bars({ x: rx + 0.1, y: py + 0.7, w: half - 0.3, h: 2.2, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 0.14,
           dataLabelFormatCode: '"$"0.000', objectName: "API 비용 차트" }));
  text(s, runs([["동시 정답률 차이 통계적으로 유의하지 않음", C.amber], "   ·   ", ["API 비용 약 1/3", C.teal]]),
    { x: X0, y: py + ph + 0.2, w: CW, h: 0.42, fontSize: 19, align: "center", valign: "middle", objectName: "비교 결과" });
  text(s, [{ text: "* 최종 구성: Supervisor 실행 3회 기록에 관문 규칙을 적용한 재현 평균 ($0.033) · Opus + 분류기는 1회 실행", options: { breakLine: true } },
           { text: "   9장의 $0.031은 전체 373건 직접 실행에서 같은 90건을 추린 값" }],
    { x: X0, y: 6.3, w: CW, h: 0.55, fontSize: 13, color: C.muted, lineSpacingMultiple: 1.1 });
  notes(s, 8, msg, "최종보고서 표 5 · 6.4절 | eval90 90건, 주입 시각 비공개 조건. Opus + 분류기는 1회 실행",
    "참고: 동시 정답률은 84.4% 대 82.2%(−2.2%p)이며 차이가 통계적으로 유의하지 않았다. 이는 두 구성의 성능이 같다는 증거가 아니다(90건 · 1회 실행으로는 차이를 판정하지 못했다는 뜻). 비용은 표 5의 기록 재현값($0.033)이고, 9장 표 4의 $0.031은 전체 373건 직접 실행에서 같은 90건을 추린 값이다.");
});

// ---------- 11. 장애 감지 성능 ----------
def("detect", (page) => {
  const s = contentSlide(2, "장애 감지 성능", page);
  const msg = "탐지율 90%에서 시간당 오경보를 4.0회 → 1.8회로 줄인 대신, 탐지 지연 중앙값은 28초 늘었다";
  chips(s, [["같은 탐지율 90%", 2.3, "blue"], ["RE1 373개 스트림 재생", 2.7], ["30초 확인 후 경보 시점 기준", 3.2]]);
  const labels = ["엄격 통계 (기준 50)", "학습 선별 모델"];
  const pw = (CW - 0.3) / 2, py = CT + 0.65, ph = 3.35;
  [["시간당 오경보", [4.0, 1.8], 5.6, '0.0"회"', "4.0회 → 1.8회", "teal", 2.0],
   ["탐지 지연 (중앙값)", [20, 48], 66, '0"초"', "+28초", "amber", 1.2]].forEach(([t, vals, max, fmt, note, tone, nw], i) => {
    const x = X0 + i * (pw + 0.3);
    card(s, x, py, pw, ph);
    panelTitle(s, t, x + 0.3, py + 0.24, pw - 0.6);
    badge(s, note, x + pw - 0.3 - nw, py + 0.2, nw, 0.46, { tone, size: 18 });
    s.addChart(pres.charts.BAR, [{ name: t, labels, values: vals }],
      bars({ x: x + 0.1, y: py + 0.8, w: pw - 0.3, h: 2.3, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: max,
             dataLabelFormatCode: fmt, catAxisLabelFontSize: 17, objectName: `${t} 차트` }));
  });
  text(s, [{ text: "감지 → 진단 연결  ", options: { color: C.muted } }, { text: "77.2%", options: { fontFace: F.semibold } },
           { text: " (288/373)", options: { color: C.muted } }, { text: "  ·  두 실험을 사례별로 연결한 근사치 (실시간 측정 아님)", options: { color: C.muted } }],
    { x: X0, y: py + ph + 0.25, w: CW, h: 0.4, fontSize: 16, valign: "middle", objectName: "감지 진단 연결 근사치" });
  notes(s, 9, msg, "최종보고서 표 7 · 6.6절 | RE1 373개 스트림 재생, 정상 구간 50.85시간. 오경보 · 지연은 30초 확인 후 경보 시점 기준",
    "참고: 77.2%(288/373)는 감지 실험에서 경보가 난 사례와 진단 실험의 동시 정답 사례를 사례별로 맞대어 본 근사치이며, 감지부터 진단까지를 실시간으로 이어서 측정한 값이 아니다.");
});

// ---------- 12. 진단 정정 사례 ----------
def("case", (page) => {
  const s = contentSlide(3, "진단 정정 사례", page);
  const msg = "독립 검증이 원인 서비스를 바꿨고, 분류기가 새 서비스의 결함 유형을 다시 판정했다";
  text(s, [{ text: "re1-ss-0051", options: { fontFace: F.semibold } }, { text: "  ·  Sock Shop  ·  정답 carts · 디스크 과부하", options: { color: C.muted } }],
    { x: X0, y: CT, w: CW, h: 0.4, fontSize: 18 });
  const cw = 3.35, ch = 3.75, cy = CT + 0.6, gap = (CW - 3 * cw) / 2, xs = [0, 1, 2].map((i) => X0 + i * (cw + gap));
  const steps = [
    { ic: "wave", role: "첫 진단", model: { vendor: "claude", model: "Haiku 5.5" }, verdict: "queue-master", tag: ["오답", "amber"],
      why: "CPU 상승을 장애 시작으로 판단했으나 실제 주입보다 129초 늦었음", strong: null },
    { ic: "search", role: "독립 검증", model: { vendor: "openai", model: "GPT-6.1 Sol" }, verdict: "기각 → carts", tag: null,
      why: "carts가 주입 +2초에 먼저 변함", strong: null },
    { ic: "check", role: "최종 판정", model: "학습 분류기", verdict: "carts\n디스크 과부하", tag: ["정답", "teal"],
      why: "carts 지표로 결함 유형 재계산\n분류 확률 0.86", strong: C.blue },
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
  // 카드 사이: 무엇이 바뀌었는지
  [["원인 서비스\n변경", C.blue], ["결함 유형\n재판정", C.blue]].forEach(([t, col], i) => {
    const gx = xs[i] + cw, my = cy + ch / 2;
    arrow(s, gx, my, gap, 0, col, 1.75);
    text(s, t, { x: gx, y: my - 0.62, w: gap, h: 0.54, fontFace: F.semibold, fontSize: 13, color: col, align: "center", lineSpacingMultiple: 1.0 });
  });
  notes(s, 10, msg, "최종보고서 표 8 · 6.8절 | Sock Shop, 정답 carts · 디스크 과부하. 이 사례의 API 비용 $0.137, 처리 108초",
    "참고: 첫 진단(Haiku 5.5)은 queue-master의 CPU 상승을 장애 시작으로 봤지만 그 시점은 실제 주입보다 129초 늦었다. 분류기 쪽에서 의문이 표시돼 관문을 통과하지 못했고, Supervisor(Sonnet 5.5)가 독립 검증을 요청했다. 검증 모델(OpenAI API의 GPT-6.1 Sol) 근거: carts의 CPU · 메모리가 주입 2초 뒤에 먼저 변하고 그 뒤 지연이 올랐다. 원인 서비스가 carts로 바뀐 뒤 분류기가 carts 지표로 결함 유형을 다시 판정했다. 결함 유형은 분류기가 결정했으며, 검증 모델은 CPU 과부하로 봤다.");
});

// ---------- 13. 데스크톱 앱 ----------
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

// ---------- 14. 평가 범위와 한계 ----------
def("discussion", (page) => {
  const s = contentSlide(4, "평가 범위와 한계", page);
  const msg = "경보 직후까지 수집된 데이터만으로 최종 진단을 평가하는 실험은 남아 있다";
  const py = CT, ph = 2.8;
  card(s, X0, py, CW, ph);
  panelTitle(s, "평가에 쓴 데이터 구간", X0 + 0.35, py + 0.22, 5);
  const ax = 1.15, aw = 11.0, ay = py + 1.62, per = aw / 10;
  text(s, "진단에 쓴 데이터: 주입 뒤 2.6~10분 (중앙값 3.8분)", { x: ax + 2.6 * per, y: ay - 0.72, w: 7.4 * per, h: 0.34, fontSize: 16, color: C.blue, fontFace: F.medium, align: "center" });
  rect(s, ax + 2.6 * per, ay - 0.3, 7.4 * per, 0.3, { fill: { color: C.light }, line: { color: C.blue, width: 1 } });
  rect(s, ax, ay - 0.3, 0.8 * per, 0.3, { fill: { color: C.amberBg }, line: { color: C.amber, width: 1.25, dashType: "dash" }, objectName: "미평가 구간" });
  line(s, ax, ay, aw, 0, C.muted, 1.25);
  [[0, C.navy], [0.8, C.amber], [3.8, C.blue]].forEach(([m, col]) => line(s, ax + m * per, ay - 0.42, 0, 0.56, col, 2));
  text(s, "주입", { x: ax - 0.4, y: ay + 0.16, w: 0.8, h: 0.3, fontSize: 15, align: "center", fontFace: F.medium });
  text(s, "실제 경보 (중앙값 48초)", { x: ax + 0.8 * per - 0.15, y: ay + 0.16, w: 2.6, h: 0.3, fontSize: 15, fontFace: F.medium, color: C.amber });
  ["0분", "5분", "10분"].forEach((t, i) => text(s, t, { x: ax + i * 5 * per - 0.4, y: ay + 0.5, w: 0.8, h: 0.26, fontSize: 13, color: C.muted, align: "center" }));
  text(s, [{ text: "↑ 경보 직후 데이터만으로 한 최종 진단 평가: ", options: { fontFace: F.semibold } }, { text: "미실시", options: { fontFace: F.semibold } }],
    { x: ax - 0.1, y: ay + 0.82, w: 9.0, h: 0.34, fontSize: 16, color: C.amber, objectName: "남은 평가" });
  const cy = py + ph + 0.25, cw = (CW - 0.3) / 2, chh = 6.45 - cy;
  [["RE1 단일 벤치마크", "지표만 있고 시스템마다 장애 대상 서비스 5개\n결함 유형 오답 39건 중 21건이 지연 ↔ 패킷 손실 혼동"],
   ["운영자 사용자 평가 없음", "승인 · 반려는 구현 기능\n판단 시간 · 정확도 개선은 측정하지 않음"]].forEach(([t, b], i) => {
    const x = X0 + i * (cw + 0.3);
    card(s, x, cy, cw, chh);
    text(s, t, { x: x + 0.35, y: cy + 0.22, w: cw - 0.7, h: 0.38, fontFace: F.semibold, fontSize: 19 });
    text(s, b, { x: x + 0.35, y: cy + 0.7, w: cw - 0.7, h: 0.75, fontSize: 15, color: C.muted, lineSpacingMultiple: 1.2 });
  });
  notes(s, 12, msg, "최종보고서 3.2절 · 6.6절 · 7장",
    "참고: 진단 실험은 주입 뒤 2.6~10분(중앙값 3.8분)의 관측 구간을 썼고, 감지 실험의 경보는 주입 뒤 중앙값 48초에 났다. 경보 시점까지 모인 데이터만으로 진단해 최종 정답률을 재는 실험은 하지 않았다. 지연 ↔ 패킷 손실 혼동 21건은 비공개 조건의 결함 유형 오답 39건 기준이다.");
});

// ---------- 15. 결론 ----------
def("conclusion", (page) => {
  const s = contentSlide(4, "결론", page);
  const big = "가장 큰 성능 향상은 결함 유형 분류에서";
  const ph = 2.75;
  round(s, X0, CT, CW, ph, { fill: { color: C.light }, line: { color: C.blue, width: 1.25 }, objectName: "결론 핵심" });
  icon(s, "branch", X0 + 0.5, CT + 0.52, 0.62);
  const tx = X0 + 1.45, tw = CW - 1.8;
  text(s, runs(["가장 큰 성능 향상은 ", ["결함 유형 분류"], "에서"]), { x: tx, y: CT + 0.35, w: tw, h: 0.85, bold: true, fontSize: 42, valign: "middle" });
  text(s, [{ text: "동시 정답률 " }, { text: "49.1% → 82.3%", options: { fontFace: F.semibold } }, { text: "  (+33.2%p)", options: { fontFace: F.semibold, color: C.teal } }],
    { x: tx, y: CT + 1.3, w: tw, h: 0.5, fontSize: 24, valign: "middle" });
  text(s, "단일 LLM이 놓친 디스크 과부하 · 패킷 손실을 과거 장애로 학습한 분류기가 보완 · 주입 시각 비공개 373건",
    { x: tx, y: CT + 1.92, w: tw, h: 0.4, fontSize: 16, color: C.muted, valign: "middle" });
  const items = [
    ["search", "필요할 때만 추가 검증", "불확실한 사례에만 적용해 오답 9건 추가 정정"],
    ["monitor", "데스크톱 앱", "감지부터 운영자 승인 · 반려 기록까지 하나로 연결"],
  ];
  const cy = CT + ph + 0.3, ch = 6.45 - cy, cw = (CW - 0.3) / 2;
  items.forEach(([ic, t, d], i) => {
    const x = X0 + i * (cw + 0.3);
    card(s, x, cy, cw, ch);
    icon(s, ic, x + 0.35, cy + 0.32, 0.42);
    text(s, t, { x: x + 0.95, y: cy + 0.3, w: cw - 1.2, h: 0.46, fontFace: F.semibold, fontSize: 20, valign: "middle" });
    text(s, d, { x: x + 0.95, y: cy + 0.85, w: cw - 1.2, h: 0.4, fontSize: 17, color: C.navy });
  });
  notes(s, 13, `${big} 나왔다 (동시 정답률 49.1% → 82.3%)`, "최종보고서 8장");
});

// ---------- 16. 감사합니다 ----------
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
  const link = (t, url) => ({ text: t, options: { hyperlink: { url }, color: C.onDarkSoft } });
  text(s, [
    { text: "자료 출처  ", options: { fontFace: F.semibold, color: C.onDark } },
    link("최종보고서", REPORT), { text: " · ", options: soft }, link("RCAEval 벤치마크", RCAEVAL),
    { text: " · 앱 화면은 본 프로젝트 데스크톱 앱", options: Object.assign({ breakLine: true }, soft) },
    { text: "로고  ", options: { fontFace: F.semibold, color: C.onDark } },
    link("경희대학교 UI", KHU), { text: " · ", options: soft }, link("Claude 워드마크 (claude.com, Anthropic 상표)", "https://claude.com/"),
    { text: " · ", options: soft }, link("OpenAI 워드마크 (openai.com/brand, OpenAI 상표)", "https://openai.com/brand/"),
    { text: " · 아이콘 직접 제작", options: soft },
  ], { x: X0, y: 6.2, w: CW, h: 0.6, fontSize: 11, lineSpacingMultiple: 1.25 });
  footer(s, page, { dark: true });
  notes(s, 14, null, null, "참고: 로고는 각 기관 · 회사의 공식 사이트에서 받은 원본을 비율과 색을 바꾸지 않고 썼다. 독립 검증 모델은 OpenAI API로 호출했다.");
});

// ---------- 생성 ----------
TOTAL = SLIDES.length;
if (TOTAL !== 16) throw new Error(`16장이어야 한다: ${TOTAL}`);
SLIDES.forEach((fn, i) => fn(i + 1));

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
