// 최종 발표 디자인 수정판 (16:9, 16장). 내용 · 수치 · 비교 조건 · 앱 캡처는 리디자인판과 같다.
// 발표자 노트는 build_final.js의 노트를 그대로 쓰고, 화면에서 뺀 출처와 세부 설명만 노트 끝에 덧붙인다.
// 실행: node presentation/builders/build_designfix.js → presentation/final/build/designfix_raw.pptx
//       이어서 presentation/builders/finish_designfix.ps1 (글꼴 포함 저장 + PDF)
// 자산: presentation/builders/designfix_assets.py (그라데이션 · 선형 아이콘, 직접 제작)
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..", "..");
const ASSETS = path.join(ROOT, "presentation", "final", "assets");
const ICON = (name, color = "blue") => path.join(ASSETS, "icons", `${name}_${color}.png`);
const OUT = path.join(ROOT, "presentation", "final", "build", "designfix_raw.pptx");
const { applyTheme } = require("./apply_theme.js");

const NOTES = [...fs.readFileSync(path.join(__dirname, "build_final.js"), "utf8").matchAll(/addNotes\("((?:[^"\\]|\\.)*)"\)/g)]
  .map((m) => JSON.parse(`"${m[1]}"`));
if (NOTES.length !== 15) throw new Error(`expected 15 notes, got ${NOTES.length}`);

const F = { regular: "Pretendard", medium: "Pretendard Medium", semibold: "Pretendard SemiBold" };
const C = {
  blue: "2459DF", navy: "10213D", light: "EEF4FF", bg: "FFFFFF", canvas: "F6F8FC",
  frame: "C3CEDF", rule: "D7DFEA",           // 프레임 · 일반 구분선 (청회색)
  teal: "00796B", tealBg: "E7F4F1",          // 주요 개선
  amber: "9A5800", amberBg: "FBF2E4",        // 손실 · 주의
  muted: "5B6B85", inactive: "8D9BB3", base: "9AA9C2",
  onDark: "FFFFFF", onDarkSoft: "C7D6F5",
};
const R_CARD = 0.14, R_BADGE = 0.07;        // 큰 카드 · 캡처 프레임 약 10pt, 작은 배지 약 5pt
const PROJECT = "역할 분리형 멀티에이전트 기반 장애 근본 원인 분석";
const THEME = {
  name: "RCA Design Fix", headFontFace: F.semibold, bodyFontFace: F.regular,
  colors: { dk1: C.navy, lt1: C.bg, dk2: "1B2F55", lt2: C.canvas, accent1: C.blue, accent2: C.teal, accent3: C.amber,
            accent4: C.base, accent5: C.frame, accent6: "1B3F9E", hlink: C.blue, folHlink: "5B4BA8" },
};
const W = 13.333, H = 7.5, X0 = 0.6, CW = W - 2 * X0;
const PARTS = ["연구 배경", "시스템 설계", "실험 결과", "사례 및 구현", "논의 및 결론"];

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.title = PROJECT;
pres.author = "손수민";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.defineSlideMaster({ title: "PLAIN", background: { color: C.bg }, objects: [] });
pres.defineSlideMaster({ title: "DARK", background: { path: path.join(ASSETS, "grad_cover.png") }, objects: [] });
pres.defineSlideMaster({
  title: "CONTENT", background: { color: C.bg },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: X0, y: 0.7, w: CW, h: 0.62, fontFace: F.semibold,
                                        fontSize: 30, color: C.navy, align: "left", valign: "middle", margin: 0 }, text: "" } }],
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
// 큰 카드: 라운드 + 청회색 1pt. strong이면 색 테두리 1.75pt
function card(slide, x, y, w, h, { strong = null, fill = null } = {}) {
  round(slide, x, y, w, h, { fill: { color: fill || C.bg }, line: strong ? { color: strong, width: 1.75 } : { color: C.frame, width: 1 } });
}
// 작은 배지: tone = teal(개선) · amber(손실 · 주의) · blue(시스템) · neutral, solid면 채운 배지
function badge(slide, str, x, y, w, h, { tone = "neutral", solid = false, size = 16, bold = true } = {}) {
  const col = { teal: C.teal, amber: C.amber, blue: C.blue, neutral: C.muted }[tone];
  const bg = { teal: C.tealBg, amber: C.amberBg, blue: C.light, neutral: C.bg }[tone];
  round(slide, x, y, w, h, { fill: { color: solid ? col : bg }, line: { color: tone === "neutral" ? C.frame : col, width: 1 } }, R_BADGE);
  text(slide, str, { x, y, w, h, fontFace: bold ? F.semibold : F.medium, fontSize: size, color: solid ? C.bg : (tone === "neutral" ? C.navy : col),
                     align: "center", valign: "middle", wrap: false });
}
// 상단 진행 표시: 다섯 파트 한 줄을 슬라이드 가운데에 고정 간격으로. 현재 파트만 파랑 + 짧은 밑줄
const SLOT = 1.78, PX = (W - SLOT * PARTS.length) / 2;
function progress(slide, current, dark = false) {
  const draw = (name, x, on) => {
    text(slide, name, { x, y: 0.2, w: SLOT, h: 0.3, fontFace: on ? F.semibold : F.medium, fontSize: 13, align: "center",
                        color: on ? (dark ? C.onDark : C.blue) : (dark ? C.onDarkSoft : C.inactive), objectName: `진행 ${name}` });
    if (on) line(slide, x + SLOT / 2 - 0.22, 0.53, 0.44, 0, dark ? C.onDark : C.blue, 2);
  };
  if (typeof current === "number") PARTS.forEach((name, i) => draw(name, PX + i * SLOT, i === current));
  else draw(current, W / 2 - SLOT / 2, true);          // 표지 · 목차 · 마무리: 역할 라벨
}
let TOTAL = 0;
function footer(slide, page, dark = false) {
  text(slide, PROJECT, { x: X0, y: 6.98, w: 7.5, h: 0.3, fontFace: F.medium, fontSize: 12, color: dark ? C.onDarkSoft : C.muted, objectName: "프로젝트명" });
  text(slide, `${page}/${TOTAL}`, { x: W - X0 - 1.2, y: 6.98, w: 1.2, h: 0.3, fontFace: F.semibold, fontSize: 12,
                                    color: dark ? C.onDark : C.navy, align: "right", objectName: "페이지" });
}
const SECTIONS = new Set();
function section(name) { if (!SECTIONS.has(name)) { pres.addSection({ title: name }); SECTIONS.add(name); } }
function contentSlide(part, title, page) {
  section(PARTS[part]);
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: PARTS[part] });
  progress(s, part);
  s.addText(title, { placeholder: "title" });
  line(s, X0, 1.45, CW, 0, C.frame, 1);
  footer(s, page);
  return s;
}
function notes(s, i, src, extra = "") {
  s.addNotes([NOTES[i], src && `출처: ${src}`, extra].filter(Boolean).join("\n\n"));
}
function panelTitle(slide, str, x, y, w) {
  text(slide, str, { x, y, w, h: 0.4, fontFace: F.semibold, fontSize: 19, color: C.navy });
}
function icon(slide, name, x, y, size, color = "blue") {
  slide.addImage({ path: ICON(name, color), x, y, w: size, h: size, objectName: `아이콘 ${name}` });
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
// 흐름도 노드: 제목(필요하면 왼쪽에 아이콘) + 모델 라벨
function node(slide, x, y, w, h, title, sub, { strong = false, ic = null } = {}) {
  card(slide, x, y, w, h, { strong: strong ? C.blue : null, fill: strong ? C.light : null });
  const ty = y + 0.2;
  if (ic) {
    const tw = 0.15 * title.length + 0.2, isz = 0.3, gap = 0.08;
    const start = x + (w - (isz + gap + tw)) / 2;
    icon(slide, ic, start, ty + 0.02, isz);
    text(slide, title, { x: start + isz + gap, y: ty, w: tw + 0.3, h: 0.36, fontFace: F.semibold, fontSize: 17, color: strong ? C.blue : C.navy });
  } else {
    text(slide, title, { x, y: ty, w, h: 0.36, fontFace: F.semibold, fontSize: 17, color: strong ? C.blue : C.navy, align: "center" });
  }
  text(slide, sub, { x: x + 0.05, y: ty + 0.45, w: w - 0.1, h: h - 0.7, fontSize: 14, color: C.muted, align: "center", lineSpacingMultiple: 1.05 });
}

const SLIDES = [];
const pageOf = (key) => SLIDES.findIndex((f) => f.key === key) + 1;
function def(key, fn) { fn.key = key; SLIDES.push(fn); }

// ---------- 1. 표지 ----------
def("cover", (page) => {
  section("표지");
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: "표지" });
  progress(s, "표지", true);
  const x = 0.85, w = 8.0;
  text(s, "졸업 프로젝트 최종 발표", { x, y: 1.35, w, h: 0.35, fontFace: F.semibold, fontSize: 15, color: C.onDarkSoft, charSpacing: 1 });
  text(s, "역할 분리형 멀티에이전트 기반\n장애 근본 원인 분석", { x, y: 1.85, w, h: 1.75, fontFace: F.regular, bold: true, fontSize: 42,
                                                    color: C.onDark, lineSpacingMultiple: 1.08, objectName: "제목" });
  text(s, "장애 감지부터 결함 유형 판별, 사람 승인까지", { x, y: 3.75, w, h: 0.45, fontFace: F.medium, fontSize: 21, color: "DCE7FF" });
  text(s, "A Role-Separated Multi-Agent System for Microservice Root Cause Analysis:\nFrom Failure Detection to Fault-Type Classification and Human Approval",
    { x, y: 4.35, w, h: 0.62, fontSize: 13, color: C.onDarkSoft, lineSpacingMultiple: 1.1 });
  text(s, [{ text: "손수민" }, { text: "O", options: { superscript: true } }, { text: " · 허의남" }],
    { x, y: 5.35, w, h: 0.42, fontFace: F.medium, fontSize: 20, color: C.onDark });
  text(s, "경희대학교 컴퓨터공학과", { x, y: 5.8, w, h: 0.35, fontSize: 16, color: "DCE7FF" });
  text(s, "sumin0218@khu.ac.kr · johnhuh@khu.ac.kr", { x, y: 6.18, w, h: 0.3, fontSize: 13, color: C.onDarkSoft });
  // 오른쪽 작은 도식: 감지 → 진단 · 분류 → 승인
  const cx = 10.15, d = 0.72;
  [["wave", "감지"], ["branch", "진단 · 분류"], ["check", "승인"]].forEach(([ic, label], i) => {
    const y = 2.05 + i * 1.35;
    s.addShape(pres.shapes.OVAL, { x: cx, y, w: d, h: d, fill: { color: C.onDark, transparency: 88 }, line: { color: C.onDark, width: 1.25, transparency: 30 } });
    icon(s, ic, cx + 0.18, y + 0.18, d - 0.36, "white");
    text(s, label, { x: cx + d + 0.2, y: y + 0.17, w: 2.0, h: 0.4, fontFace: F.medium, fontSize: 16, color: "DCE7FF" });
    if (i < 2) arrow(s, cx + d / 2, y + d + 0.06, 0, 1.35 - d - 0.12, C.onDark, 1.25, { line: { transparency: 35 } });
  });
  footer(s, page, true);
  notes(s, 0, null);
});

// ---------- 2. 목차 ----------
def("toc", (page) => {
  section("목차");
  const s = pres.addSlide({ masterName: "PLAIN", sectionTitle: "목차" });
  progress(s, "목차");
  text(s, "목차", { x: X0, y: 0.7, w: CW, h: 0.62, fontFace: F.semibold, fontSize: 30, valign: "middle" });
  line(s, X0, 1.45, CW, 0, C.frame, 1);
  const starts = ["background", "design", "results", "case", "discussion"].map(pageOf);
  const icons = ["alert", "flow", "chart", "monitor", "flag"];
  const y0 = 1.75, rh = 0.92;
  PARTS.forEach((name, i) => {
    const y = y0 + i * rh;
    text(s, String(i + 1).padStart(2, "0"), { x: X0 + 0.15, y, w: 0.9, h: rh, fontFace: F.semibold, fontSize: 24, color: C.blue, valign: "middle" });
    icon(s, icons[i], X0 + 1.2, y + rh / 2 - 0.2, 0.4);
    text(s, name, { x: X0 + 1.85, y, w: 7.0, h: rh, fontFace: F.medium, fontSize: 26, valign: "middle" });
    text(s, String(starts[i]).padStart(2, "0"), { x: W - X0 - 1.6, y, w: 1.45, h: rh, fontFace: F.medium, fontSize: 22, color: C.muted,
                                                  align: "right", valign: "middle" });
    line(s, X0, y + rh, CW, 0, C.frame, 0.75);
  });
  footer(s, page);
  s.addNotes("발표는 연구 배경, 시스템 설계, 실험 결과, 사례 및 구현, 논의 및 결론 순서로 진행합니다. 핵심 결과는 7쪽의 단계별 진단 성능입니다.");
});

// ---------- 3. 장애 대응의 두 질문 ----------
def("background", (page) => {
  const s = contentSlide(0, "장애 대응의 두 질문", page);
  const iw = 6.05, ih = iw * 520 / 888, ix = X0 + 0.12, iy = 1.95;
  round(s, X0, iy - 0.12, iw + 0.24, ih + 0.24, { fill: { color: C.navy }, line: { color: C.frame, width: 1 } });
  s.addImage({ path: path.join(ASSETS, "anomaly_order.png"), x: ix, y: iy, w: iw, h: ih, objectName: "이상 발생 순서 화면" });
  text(s, "관측: 여러 서비스 지표가 차례로 변함", { x: X0, y: iy + ih + 0.3, w: iw, h: 0.4, fontFace: F.medium, fontSize: 18 });
  text(s, "Sock Shop 장애 re1-ss-0030", { x: X0, y: iy + ih + 0.7, w: iw, h: 0.35, fontSize: 15, color: C.muted });
  const cx = 7.35, cw = W - X0 - cx, ch = 1.9;
  [["어느 서비스에서", "user 서비스", C.navy], ["어떤 결함이", "디스크 과부하", C.blue]].forEach(([q, a, col], i) => {
    const y = 1.85 + i * (ch + 0.25);
    card(s, cx, y, cw, ch);
    text(s, q, { x: cx + 0.35, y: y + 0.28, w: cw - 0.7, h: 0.4, fontFace: F.medium, fontSize: 20, color: C.muted });
    text(s, a, { x: cx + 0.35, y: y + 0.82, w: cw - 0.7, h: 0.8, fontFace: F.semibold, fontSize: 40, color: col });
  });
  text(s, "조치를 정하려면 두 질문 모두 필요", { x: cx, y: 6.15, w: cw, h: 0.4, fontSize: 17, color: C.muted });
  notes(s, 1, "최종보고서 1장 · 그림 3 (데스크톱 앱 장애 분석 화면)");
});

// ---------- 4. 단일 LLM의 한계 ----------
def("llm", (page) => {
  const s = contentSlide(0, "단일 LLM의 한계", page);
  const cw = 3.75;
  [["85.5%", "원인 서비스 정확도", C.navy], ["51.7%", "결함 유형 정확도", C.muted]].forEach(([v, l, col], i) => {
    const y = 1.85 + i * 2.1;
    card(s, X0, y, cw, 1.85);
    text(s, v, { x: X0 + 0.3, y: y + 0.28, w: cw - 0.6, h: 0.95, fontFace: F.semibold, fontSize: 54, color: col });
    text(s, l, { x: X0 + 0.3, y: y + 1.28, w: cw - 0.6, h: 0.4, fontSize: 19, color: C.muted });
  });
  text(s, "Claude Haiku 단독 · 첫 진단이 직접 말한 결함 유형", { x: X0, y: 6.1, w: cw, h: 0.6, fontSize: 15, color: C.muted, lineSpacingMultiple: 1.1 });
  const px = 4.75, pw = W - X0 - px, py = 1.85, ph = 4.85;
  card(s, px, py, pw, ph);
  panelTitle(s, "결함 유형별 정확도", px + 0.3, py + 0.22, 3.5);
  badge(s, "디스크 과부하 · 패킷 손실 0건", px + pw - 3.75, py + 0.2, 3.45, 0.44, { tone: "amber" });
  s.addChart(pres.charts.BAR, [{
    name: "Haiku 단독", labels: ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"],
    values: [96, 97, 0, 65, 0] }],
    bars({ x: px + 0.15, y: py + 0.75, w: pw - 0.3, h: 3.55, chartColors: [C.base], valAxisMinVal: 0, valAxisMaxVal: 110,
           dataLabelFormatCode: '0"%"', objectName: "유형별 정확도 차트" }));
  text(s, "RE1 373건 · 주입 시각 비공개 · 괄호는 유형별 사례 수", { x: px + 0.3, y: py + ph - 0.48, w: pw - 0.6, h: 0.32, fontSize: 14, color: C.muted });
  notes(s, 2, "최종보고서 표 4 · 그림 5 | RE1 373건, 주입 시각 비공개 조건, 1회 실행");
});

// ---------- 5. 역할 분리형 RCA 구조 ----------
def("design", (page) => {
  const s = contentSlide(1, "역할 분리형 RCA 구조", page);
  const y1 = 2.0, h = 1.25, my = y1 + h / 2;
  node(s, 0.6, y1, 1.75, h, "장애 감지", "선별 모델", { ic: "wave" });
  arrow(s, 2.35, my, 1.65, 0);
  text(s, "경보", { x: 2.35, y: my - 0.42, w: 1.65, h: 0.32, fontSize: 15, color: C.blue, align: "center", fontFace: F.medium });
  text(s, "운영자 시작", { x: 2.35, y: my + 0.1, w: 1.65, h: 0.32, fontSize: 14, color: C.muted, align: "center" });
  node(s, 4.0, y1, 1.85, h, "진단", "Claude Haiku\n필요 시 Opus");
  arrow(s, 5.85, my, 0.35, 0);
  node(s, 6.2, y1, 2.05, h, "결함 유형 분류", "학습 분류기", { strong: true, ic: "branch" });
  arrow(s, 8.25, my, 0.35, 0);
  node(s, 8.6, y1, 1.75, h, "규칙 관문", "확률 ≥ 0.9");
  arrow(s, 10.35, my, 0.6, 0);
  text(s, "확실한 사례", { x: 9.95, y: 1.58, w: 1.4, h: 0.32, fontSize: 14, color: C.blue, align: "center", fontFace: F.medium });
  node(s, 10.95, y1, 1.78, h, "운영자", "승인 · 반려", { ic: "check" });
  // 추가 검증 영역
  const ry = 3.8, rh = 2.5, rx = 4.0, rw = 8.73;
  round(s, rx, ry, rw, rh, { fill: { color: C.canvas }, line: { color: C.frame, width: 1, dashType: "dash" }, objectName: "추가 검증 영역" });
  text(s, "추가 검증 · 불확실한 사례", { x: 5.15, y: ry + 0.16, w: 4.5, h: 0.35, fontFace: F.semibold, fontSize: 16, color: C.navy });
  const ny = ry + 0.62, nh = 1.1;
  node(s, 6.2, ny, 2.05, nh, "독립 검증", "OpenAI GPT", { ic: "search" });
  node(s, 8.6, ny, 1.75, nh, "Supervisor", "Claude Sonnet");
  s.addShape(pres.shapes.LINE, { x: 8.25, y: ny + nh / 2, w: 0.35, h: 0, line: { color: C.navy, width: 1.25, beginArrowType: "triangle", endArrowType: "triangle" } });
  arrow(s, 9.475, y1 + h, 0, ny - y1 - h, C.navy, 1.25);
  text(s, "그 외", { x: 9.6, y: 3.38, w: 1.0, h: 0.32, fontSize: 14, color: C.navy, fontFace: F.medium });
  const by = ry + rh - 0.32;
  line(s, 9.475, ny + nh, 0, by - ny - nh, C.navy, 1.25);
  line(s, 4.925, by, 9.475 - 4.925, 0, C.navy, 1.25);
  arrow(s, 4.925, y1 + h, 0, by - (y1 + h), C.navy, 1.25, { flipV: true });
  text(s, "재진단 · 승급", { x: 5.05, y: by - 0.38, w: 2.0, h: 0.32, fontSize: 14, color: C.navy });
  line(s, 10.35, ny + nh / 2, 1.49, 0, C.navy, 1.25);
  arrow(s, 11.84, y1 + h, 0, ny + nh / 2 - (y1 + h), C.navy, 1.25, { flipV: true });
  line(s, X0, 6.62, 0.5, 0, C.blue, 1.75);
  text(s, "기본 경로", { x: X0 + 0.6, y: 6.5, w: 1.3, h: 0.3, fontSize: 14, color: C.muted });
  line(s, X0 + 2.0, 6.62, 0.5, 0, C.navy, 1.25);
  text(s, "추가 검증 경로", { x: X0 + 2.6, y: 6.5, w: 2.0, h: 0.3, fontSize: 14, color: C.muted });
  notes(s, 3, "최종보고서 그림 1 · 표 2 · 5장",
    "참고: Claude 계열은 진단(Haiku, 필요 시 Opus)과 Supervisor(Sonnet), OpenAI 계열은 독립 검증(GPT)이다. 규칙 관문은 분류 확률 0.9 이상이고 의문이 없을 때 통과한다. 재진단은 최대 2회, 사례당 비용 상한은 코드로 강제한다.");
});

// ---------- 6. 평가 설계 ----------
def("eval", (page) => {
  const s = contentSlide(1, "평가 설계", page);
  const lx = X0, lw = 6.0, ly = 1.85, lh = 3.85;
  card(s, lx, ly, lw, lh);
  const bx = lx + 0.35, bw = lw - 0.7;
  text(s, "주입 시각 공개 (표준 조건)", { x: bx, y: ly + 0.3, w: bw, h: 0.38, fontFace: F.semibold, fontSize: 18 });
  rect(s, bx, ly + 0.8, bw, 0.32, { fill: { color: C.canvas }, line: { color: C.frame, width: 0.75 } });
  line(s, bx + bw * 0.5, ly + 0.72, 0, 0.48, C.navy, 2.5);
  text(s, "→ 원인 서비스 순위", { x: bx, y: ly + 1.25, w: bw, h: 0.35, fontSize: 16, color: C.muted });
  line(s, bx, ly + 1.85, bw, 0, C.rule, 0.75);
  text(s, "주입 시각 비공개 (주 평가)", { x: bx, y: ly + 2.05, w: bw, h: 0.38, fontFace: F.semibold, fontSize: 18, color: C.blue });
  rect(s, bx, ly + 2.55, bw, 0.32, { fill: { color: C.canvas }, line: { color: C.frame, width: 0.75 } });
  rect(s, bx + bw * 0.2, ly + 2.55, bw * 0.6, 0.32, { fill: { color: C.light }, line: { color: C.blue, width: 1, dashType: "dash" } });
  text(s, "→ 원인 서비스 · 결함 유형 · 장애 시각", { x: bx, y: ly + 3.0, w: bw, h: 0.35, fontSize: 16, color: C.muted });
  const rx = 6.95, rw = W - X0 - rx;
  card(s, rx, ly, rw, lh);
  text(s, "RE1 373건", { x: rx + 0.35, y: ly + 0.28, w: rw - 0.7, h: 0.5, fontFace: F.semibold, fontSize: 24 });
  text(s, "3개 시스템 · 결함 유형 5종 · 5겹 분할", { x: rx + 0.35, y: ly + 0.85, w: rw - 0.7, h: 0.4, fontSize: 17 });
  card(s, rx + 0.35, ly + 1.75, rw - 0.7, 1.6, { strong: C.blue, fill: C.light });
  text(s, "eval90 90건", { x: rx + 0.65, y: ly + 1.95, w: rw - 1.3, h: 0.45, fontFace: F.semibold, fontSize: 20, color: C.blue });
  text(s, "구성 비교 · Opus 비교", { x: rx + 0.65, y: ly + 2.5, w: rw - 1.3, h: 0.4, fontSize: 17 });
  round(s, X0, 5.95, CW, 0.65, { fill: { color: C.light }, line: { color: C.blue, width: 1.25 } }, R_BADGE);
  text(s, [{ text: "동시 정답률", options: { fontFace: F.semibold, color: C.blue } }, { text: "  원인 서비스와 결함 유형을 모두 맞힌 비율" }],
    { x: X0 + 0.35, y: 5.95, w: CW - 0.7, h: 0.65, fontSize: 20, valign: "middle" });
  notes(s, 4, "최종보고서 3장 (데이터셋 · 평가 조건 · 평가 데이터의 역할)",
    "참고: RE1은 3개 시스템 × 서비스 5개 × 결함 유형 5종이며 데이터 결함 2건을 뺀 373건을 썼다. 비공개 조건에서는 주입 시점이 관측 구간의 20~80% 어딘가에 오도록 잘랐다. 학습하는 모델은 5겹 분할로 시험 사례를 학습에서 뺐고, eval90 90건은 구성 비교 · 3회 반복 · Opus 단독 비교에 썼다.");
});

// ---------- 7. 단계별 진단 성능 (핵심) ----------
def("results", (page) => {
  const s = contentSlide(2, "단계별 진단 성능", page);
  text(s, [{ text: "원인 서비스와 결함 유형을 모두 맞힌 비율", options: { fontFace: F.semibold } },
           { text: "  ·  주입 시각 비공개 373건", options: { color: C.muted } }],
    { x: X0, y: 1.7, w: CW, h: 0.5, fontSize: 22 });
  const py = 2.35, ph = 3.35;
  s.addImage({ path: path.join(ASSETS, "grad_soft.png"), x: X0, y: py, w: CW, h: ph, objectName: "핵심 영역 그라데이션" });
  round(s, X0, py, CW, ph, { fill: { type: "none" }, line: { color: C.frame, width: 1 } });
  const cw = 3.0, ch = 2.75, cy = py + 0.3, xs = [X0 + 0.3, X0 + 0.3 + 3.0 + 1.55, X0 + 0.3 + 3.0 + 1.55 + 3.0 + 0.98];
  const items = [
    { v: 49.1, label: "Claude Haiku 단독", col: C.muted, bar: C.base, strong: null },
    { v: 82.3, label: "첫 진단 + 분류기", col: C.blue, bar: C.blue, strong: C.blue },
    { v: 84.7, label: "최종 구성", col: C.blue, bar: C.blue, strong: null },
  ];
  items.forEach((it, i) => {
    const x = xs[i];
    card(s, x, cy, cw, ch, { strong: it.strong });
    text(s, it.label, { x: x + 0.28, y: cy + 0.28, w: cw - 0.5, h: 0.4, fontFace: F.medium, fontSize: 19 });
    text(s, `${it.v.toFixed(1)}%`, { x: x + 0.28, y: cy + 0.82, w: cw - 0.5, h: 1.0, fontFace: F.semibold, fontSize: 54, color: it.col, objectName: it.label });
    rect(s, x + 0.28, cy + 2.1, cw - 0.56, 0.15, { fill: { color: "E3E9F3" }, line: { type: "none" } });
    rect(s, x + 0.28, cy + 2.1, (cw - 0.56) * it.v / 100, 0.15, { fill: { color: it.bar }, line: { type: "none" } });
  });
  const my = cy + ch / 2 + 0.25;
  const g1 = xs[0] + cw, g2 = xs[1] + cw;
  arrow(s, g1, my, xs[1] - g1, 0, C.teal, 2.25);
  badge(s, "+33.2%p", g1 + 0.06, my - 0.82, xs[1] - g1 - 0.12, 0.58, { tone: "teal", solid: true, size: 22 });
  arrow(s, g2, my, xs[2] - g2, 0, C.teal, 1.25);
  badge(s, "+2.4%p", g2 + 0.05, my - 0.66, xs[2] - g2 - 0.1, 0.42, { tone: "teal", size: 15 });
  text(s, [{ text: "후속 단계", options: { fontFace: F.semibold } },
           { text: "  오답 9건 정정 · 정답 → 오답 0건 · McNemar p=0.004" }],
    { x: X0, y: 5.95, w: CW, h: 0.4, fontSize: 19 });
  notes(s, 5, "최종보고서 표 4 · 그림 4 · 6.2절 | RE1 373건, 주입 시각 비공개 조건, 1회 실행",
    "참고: 후속 단계는 규칙 관문 · Supervisor · 독립 검증 · 재진단 전체를 뜻한다. 세 값은 같은 실행 기록에서 뽑은 단계별 답이다.");
});

// ---------- 8. 결함 유형별 정확도 ----------
def("types", (page) => {
  const s = contentSlide(2, "결함 유형별 정확도", page);
  const pw = 8.35, py = 1.8, ph = 4.95;
  card(s, X0, py, pw, ph);
  const labels = ["CPU 과부하 (74)", "메모리 과다 (75)", "디스크 과부하 (75)", "네트워크 지연 (75)", "패킷 손실 (74)"];
  s.addChart(pres.charts.BAR, [{ name: "Claude Haiku 단독", labels, values: [96, 97, 0, 65, 0] }, { name: "최종 구성", labels, values: [89, 97, 92, 84, 85] }],
    bars({ x: X0 + 0.15, y: py + 0.12, w: pw - 0.3, h: ph - 0.65, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 112,
           dataLabelFormatCode: '0"%"', dataLabelFontSize: 16, barGapWidthPct: 35, showLegend: true, legendPos: "t",
           legendFontFace: "+mn-lt", legendFontSize: 18, legendColor: C.navy, objectName: "유형별 정확도 비교 차트" }));
  text(s, "RE1 373건 · 주입 시각 비공개 · 괄호는 유형별 사례 수", { x: X0 + 0.3, y: py + ph - 0.45, w: pw - 0.6, h: 0.3, fontSize: 14, color: C.muted });
  const x = X0 + pw + 0.35, w = W - X0 - x;
  [["디스크 과부하", "0% → 92%"], ["패킷 손실", "0% → 85%"]].forEach(([k, v], i) => {
    const y = py + i * 1.72;
    card(s, x, y, w, 1.52, { strong: C.teal, fill: C.tealBg });
    text(s, k, { x: x + 0.28, y: y + 0.2, w: w - 0.5, h: 0.35, fontFace: F.medium, fontSize: 18 });
    text(s, v, { x: x + 0.28, y: y + 0.6, w: w - 0.5, h: 0.75, fontFace: F.semibold, fontSize: 32, color: C.teal });
  });
  card(s, x, py + 3.44, w, 1.51, { strong: C.amber, fill: C.amberBg });
  text(s, "CPU 과부하", { x: x + 0.28, y: py + 3.64, w: w - 0.5, h: 0.35, fontFace: F.medium, fontSize: 18 });
  text(s, "96% → 89%", { x: x + 0.28, y: py + 4.04, w: w - 0.5, h: 0.7, fontFace: F.semibold, fontSize: 28, color: C.amber });
  notes(s, 6, "최종보고서 그림 5 · 6.3절 | RE1 373건, 주입 시각 비공개 조건 (괄호는 유형별 사례 수)");
});

// ---------- 9. Opus 단독 비교 ----------
def("opus", (page) => {
  const s = contentSlide(2, "Opus 단독 비교", page);
  badge(s, "같은 90건", X0, 1.75, 1.6, 0.42, { size: 15 });
  badge(s, "주입 시각 비공개", X0 + 1.75, 1.75, 2.3, 0.42, { size: 15 });
  const B = { pt: 1, color: C.frame };
  const head = (t) => ({ text: t, options: { fontFace: F.semibold, fontSize: 19, color: C.bg, fill: { color: C.navy }, align: "center",
                                              border: [{ pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }, { pt: 1, color: C.navy }, { pt: 1, color: "3A4C6E" }] } });
  const cell = (t, o = {}) => ({ text: t, options: Object.assign({ fontSize: 22, align: "center", color: C.navy, border: [B, B, B, B] }, o) });
  const hl = { fill: { color: C.light } };
  const rows = [
    [head("구성"), head("원인 서비스"), head("동시 정답률"), head("장애당 API 비용"), head("실행 조건")],
    [cell("Claude Opus 단독"), cell("90.0%"), cell("54.4%", { color: C.muted }), cell("$0.098", { color: C.muted }),
     cell("Opus 1회 실행", { align: "left", fontSize: 16, color: C.muted })],
    [cell("최종 구성", Object.assign({ fontFace: F.semibold }, hl)), cell("86.7%", hl),
     cell("82.2%", Object.assign({ fontFace: F.semibold, color: C.blue }, hl)), cell("$0.031", Object.assign({ fontFace: F.semibold, color: C.blue }, hl)),
     cell("373건 실행 중 같은 90건", Object.assign({ align: "left", fontSize: 16, color: C.muted }, hl))],
  ];
  const ty = 2.5, rh = [0.7, 1.05, 1.05];
  s.addTable(rows, { x: X0, y: ty, w: CW, colW: [3.0, 1.95, 1.95, 2.3, 2.93], rowH: rh, fontFace: F.regular,
                     valign: "middle", objectName: "Opus 비교 표" });
  rect(s, X0, ty + rh[0] + rh[1], CW, rh[2], { fill: { type: "none" }, line: { color: C.blue, width: 2 }, objectName: "최종 구성 행 강조" });
  const by = ty + rh[0] + rh[1] + rh[2] + 0.4;
  badge(s, "동시 정답률 +27.8%p · API 비용 약 1/3", X0, by, 5.4, 0.52, { tone: "teal", size: 17 });
  badge(s, "원인 서비스는 Opus 단독이 3.3%p 높음", X0 + 5.6, by, 5.0, 0.52, { tone: "amber", size: 17 });
  notes(s, 7, "최종보고서 표 4 · 6.2절 | eval90 90건, 주입 시각 비공개 조건. Opus 단독 1회 실행, 최종 구성은 373건 실행 중 같은 90건");
});

// ---------- 10. Opus + 분류기 비교 ----------
def("opuscls", (page) => {
  const s = contentSlide(2, "Opus + 분류기 비교", page);
  badge(s, "eval90 90건 · 주입 시각 비공개", X0, 1.75, 3.9, 0.42, { size: 15 });
  const labels = ["Opus + 분류기", "최종 구성*"];
  const half = CW / 2, lx = X0, rx = X0 + half, py = 2.4, ph = 3.65;
  card(s, X0, py, CW, ph);
  line(s, rx, py + 0.2, 0, ph - 0.4, C.frame, 1);
  panelTitle(s, "동시 정답률", lx + 0.35, py + 0.22, half - 0.7);
  s.addChart(pres.charts.BAR, [{ name: "동시 정답률", labels, values: [84.4, 82.2] }],
    bars({ x: lx + 0.1, y: py + 0.7, w: half - 0.3, h: 2.1, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 118,
           dataLabelFormatCode: '0.0"%"', objectName: "동시 정답률 차트" }));
  badge(s, "−2.2%p · 통계적으로 유의하지 않음", lx + 0.35, py + ph - 0.72, half - 0.7, 0.46, { tone: "amber", size: 16 });
  panelTitle(s, "장애당 API 비용", rx + 0.35, py + 0.22, half - 0.7);
  s.addChart(pres.charts.BAR, [{ name: "API 비용", labels, values: [0.099, 0.033] }],
    bars({ x: rx + 0.1, y: py + 0.7, w: half - 0.3, h: 2.1, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: 0.14,
           dataLabelFormatCode: '"$"0.000', objectName: "API 비용 차트" }));
  badge(s, "약 1/3", rx + 0.35, py + ph - 0.72, half - 0.7, 0.46, { tone: "teal", size: 16 });
  text(s, "* 최종 구성 값(82.2%, $0.033): Supervisor 실행 3회 기록에 관문 규칙을 적용한 재현 평균 · Opus + 분류기는 1회 실행",
    { x: X0, y: 6.2, w: CW, h: 0.4, fontSize: 15, color: C.muted });
  notes(s, 8, "최종보고서 표 5 · 6.4절 | eval90 90건, 주입 시각 비공개 조건. Opus + 분류기는 1회 실행");
});

// ---------- 11. 장애 감지 성능 ----------
def("detect", (page) => {
  const s = contentSlide(2, "장애 감지 성능", page);
  badge(s, "탐지율: 두 방식 모두 90%", X0, 1.75, 3.4, 0.42, { size: 15 });
  badge(s, "RE1 373개 스트림 재생", X0 + 3.55, 1.75, 3.0, 0.42, { size: 15 });
  const labels = ["엄격 통계 (기준 50)", "학습 선별 모델"];
  const pw = 4.6, py = 2.4, ph = 3.7;
  [["시간당 오경보", [4.0, 1.8], 5.6, '0.0"회"', "4.0 → 1.8회 감소", "teal"],
   ["탐지 지연 (중앙값)", [20, 48], 66, '0"초"', "20 → 48초 (+28초)", "amber"]].forEach(([t, vals, max, fmt, note, tone], i) => {
    const x = X0 + i * (pw + 0.25);
    card(s, x, py, pw, ph);
    panelTitle(s, t, x + 0.3, py + 0.22, pw - 0.6);
    s.addChart(pres.charts.BAR, [{ name: t, labels, values: vals }],
      bars({ x: x + 0.05, y: py + 0.7, w: pw - 0.15, h: 2.2, chartColors: [C.base, C.blue], valAxisMinVal: 0, valAxisMaxVal: max,
             dataLabelFormatCode: fmt, catAxisLabelFontSize: 16, objectName: `${t} 차트` }));
    badge(s, note, x + 0.3, py + ph - 0.7, pw - 0.6, 0.46, { tone, size: 16 });
  });
  const cx = X0 + 2 * (pw + 0.25), cw = W - X0 - cx;
  card(s, cx, py, cw, ph);
  text(s, "감지 → 진단 연결", { x: cx + 0.28, y: py + 0.25, w: cw - 0.5, h: 0.38, fontFace: F.medium, fontSize: 16, color: C.muted });
  text(s, "77.2%", { x: cx + 0.28, y: py + 0.7, w: cw - 0.5, h: 0.75, fontFace: F.semibold, fontSize: 36, color: C.navy });
  text(s, "288 / 373", { x: cx + 0.28, y: py + 1.45, w: cw - 0.5, h: 0.35, fontSize: 16, color: C.muted });
  text(s, "두 실험을 대응시킨 근사치\n(실시간 측정 아님)", { x: cx + 0.28, y: py + 2.0, w: cw - 0.5, h: 0.9, fontSize: 15, color: C.muted, lineSpacingMultiple: 1.15 });
  text(s, "오경보 · 지연은 30초 확인 후 경보 시점 기준", { x: X0, y: 6.25, w: CW, h: 0.35, fontSize: 15, color: C.muted });
  notes(s, 9, "최종보고서 표 7 · 6.6절 | RE1 373개 스트림 재생, 정상 구간 50.85시간. 오경보 · 지연은 30초 확인 후 경보 시점 기준");
});

// ---------- 12. 진단 정정 사례 ----------
def("case", (page) => {
  const s = contentSlide(3, "진단 정정 사례", page);
  text(s, [{ text: "re1-ss-0051", options: { fontFace: F.semibold } }, { text: "  ·  Sock Shop  ·  정답 carts · 디스크 과부하", options: { color: C.muted } }],
    { x: X0, y: 1.7, w: CW, h: 0.45, fontSize: 20 });
  const cw = 3.55, ch = 3.4, cy = 2.4, xs = [X0, 4.89, 9.18];
  const steps = [
    { ic: "wave", role: "첫 진단", model: "Claude Haiku", verdict: "queue-master", tag: ["오답", "amber"], why: "CPU 상승 시점 = 주입 +129초", strong: null },
    { ic: "search", role: "독립 검증", model: "OpenAI GPT", verdict: "기각 → carts", tag: null, why: "carts가 주입 +2초에 먼저 변함", strong: null },
    { ic: "check", role: "최종 판정", model: "학습 분류기", verdict: "carts\n디스크 과부하", tag: ["정답", "teal"], why: "carts 지표로 재계산 · 확률 0.86", strong: C.blue },
  ];
  steps.forEach((st, i) => {
    const x = xs[i];
    card(s, x, cy, cw, ch, { strong: st.strong, fill: st.strong ? C.light : null });
    icon(s, st.ic, x + 0.3, cy + 0.32, 0.4);
    text(s, st.role, { x: x + 0.85, y: cy + 0.26, w: cw - 2.0, h: 0.3, fontFace: F.semibold, fontSize: 16, color: C.navy });
    text(s, st.model, { x: x + 0.85, y: cy + 0.56, w: cw - 2.0, h: 0.28, fontSize: 14, color: C.muted });
    text(s, st.verdict, { x: x + 0.3, y: cy + 1.0, w: cw - 0.6, h: 1.05, fontFace: F.semibold, fontSize: 27,
                          color: i === 2 ? C.blue : C.navy, lineSpacingMultiple: 1.05, valign: "middle" });
    if (st.tag) badge(s, st.tag[0], x + cw - 1.05, cy + 0.33, 0.75, 0.4, { tone: st.tag[1], size: 14 });
    line(s, x + 0.3, cy + 2.2, cw - 0.6, 0, C.rule, 0.75);
    text(s, st.why, { x: x + 0.3, y: cy + 2.38, w: cw - 0.6, h: 0.8, fontSize: 17, lineSpacingMultiple: 1.15 });
  });
  arrow(s, xs[0] + cw, cy + ch / 2, xs[1] - xs[0] - cw, 0, C.blue, 1.75);
  arrow(s, xs[1] + cw, cy + ch / 2, xs[2] - xs[1] - cw, 0, C.blue, 1.75);
  text(s, "결함 유형은 분류기가 결정 (검증 모델은 CPU 과부하로 봄)", { x: X0, y: 6.1, w: CW, h: 0.4, fontSize: 17, color: C.muted });
  notes(s, 10, "최종보고서 표 8 · 6.8절 | Sock Shop, 정답 carts · 디스크 과부하. 이 사례의 API 비용 $0.137, 처리 108초",
    "참고: 첫 진단 뒤 분류기 쪽에서 의문이 표시돼 관문을 통과하지 못했고, Supervisor가 검증을 요청했다. 검증 모델 근거: carts의 CPU · 메모리가 주입 2초 뒤에 먼저 변하고 그 뒤 지연이 올랐다.");
});

// ---------- 13. 데스크톱 앱 ----------
def("app", (page) => {
  const s = contentSlide(3, "데스크톱 앱", page);
  const iw = 8.7, ix = X0 + 0.14, sc = iw / 1536, sv = iw / 1538;
  const ay = 1.95, ah = 232 * sc, vy = 4.0, vh = 358 * sv;
  const frame = (y, h, name) => round(s, X0, y - 0.14, iw + 0.28, h + 0.28, { fill: { color: "0D1117" }, line: { color: C.frame, width: 1 }, objectName: name });
  frame(ay, ah, "경보 화면 프레임");
  s.addImage({ path: path.join(ASSETS, "alert.png"), x: ix, y: ay, w: iw, h: ah, objectName: "경보 화면" });
  frame(vy, vh, "분석 화면 프레임");
  s.addImage({ path: path.join(ASSETS, "verdict.png"), x: ix, y: vy, w: iw, h: vh, objectName: "장애 분석 화면" });
  const lx = 10.25, lw = W - X0 - lx, fx = X0 + iw + 0.28;
  const mark = (x, y, w, h, label, ic, ly, name) => {
    rect(s, x, y, w, h, { fill: { type: "none" }, line: { color: C.blue, width: 2 }, objectName: name });
    line(s, fx, ly, lx - 0.12 - fx, 0, C.blue, 1.25);
    s.addShape(pres.shapes.OVAL, { x: lx - 0.17, y: ly - 0.05, w: 0.1, h: 0.1, fill: { color: C.blue }, line: { type: "none" } });
    if (ic) icon(s, ic, lx, ly - 0.17, 0.34);
    text(s, label, { x: lx + (ic ? 0.44 : 0), y: ly - 0.2, w: lw, h: 0.4, fontFace: F.semibold, fontSize: 19, color: C.blue });
  };
  mark(ix + 22 * sc, ay + 146 * sc, 178 * sc, 62 * sc, "경보", "wave", ay + 177 * sc, "경보 위치");
  mark(ix + 1228 * sv, vy + 74 * sv, 308 * sv, 66 * sv, "승인 · 반려", "check", vy + 107 * sv, "승인 반려 위치");
  mark(ix + 2 * sv, vy + 200 * sv, 1534 * sv, 156 * sv, "최종 판정", null, vy + 278 * sv, "최종 판정 위치");
  text(s, "Sock Shop 장애 re1-ss-0030 재생 · 구현 기능", { x: X0, y: 6.3, w: CW, h: 0.35, fontSize: 15, color: C.muted });
  notes(s, 11, "최종보고서 그림 2 · 3 · 5.6절 | 데스크톱 앱 화면, Sock Shop 장애 re1-ss-0030 재생",
    "참고: 경보 상자에는 장애 시작 추정과 의심 서비스가 나오고 운영자가 '원인 분석 시작'을 누른다. 분석 화면에서 원인 서비스 · 결함 유형 · 장애 시각을 보고 승인 · 반려 · 재분석을 기록한다. 운영자 판단이 얼마나 나아지는지는 평가하지 않았다.");
});

// ---------- 14. 평가 범위와 한계 ----------
def("discussion", (page) => {
  const s = contentSlide(4, "평가 범위와 한계", page);
  const py = 1.8, ph = 2.35;
  card(s, X0, py, CW, ph);
  panelTitle(s, "경보 직후 데이터만으로 진단까지 재생한 평가는 하지 않음", X0 + 0.35, py + 0.22, CW - 0.7);
  const ax = 1.15, aw = 11.0, ay = py + 1.5, per = aw / 10;
  line(s, ax, ay, aw, 0, C.muted, 1.25);
  rect(s, ax + 2.6 * per, ay - 0.3, 7.4 * per, 0.3, { fill: { color: C.light }, line: { color: C.blue, width: 1 } });
  [[0, C.navy], [0.8, C.navy], [3.8, C.blue]].forEach(([m, col]) => line(s, ax + m * per, ay - 0.42, 0, 0.56, col, 2));
  text(s, "진단에 쓴 데이터: 주입 뒤 2.6~10분 (중앙값 3.8분)", { x: ax + 2.6 * per, y: ay - 0.72, w: 7.4 * per, h: 0.35, fontSize: 16, color: C.blue, fontFace: F.medium });
  text(s, "주입", { x: ax - 0.4, y: ay + 0.18, w: 0.8, h: 0.3, fontSize: 15, align: "center" });
  text(s, "경보 (중앙값 48초)", { x: ax + 0.8 * per - 0.15, y: ay + 0.18, w: 2.2, h: 0.3, fontSize: 15 });
  ["0분", "5분", "10분"].forEach((t, i) => text(s, t, { x: ax + i * 5 * per - 0.4, y: ay + 0.5, w: 0.8, h: 0.28, fontSize: 13, color: C.muted, align: "center" }));
  const cy = 4.4, cw = (CW - 0.3) / 2, chh = 2.25;
  [["RE1 단일 벤치마크", "지표만 있고 시스템마다 장애 대상 서비스 5개\n결함 유형 오답 39건 중 21건이 지연 ↔ 패킷 손실 혼동 (비공개 조건)"],
   ["운영자 사용자 평가 없음", "승인 · 반려는 구현 기능\n판단 시간 · 정확도 개선은 측정하지 않음"]].forEach(([t, b], i) => {
    const x = X0 + i * (cw + 0.3);
    card(s, x, cy, cw, chh);
    text(s, t, { x: x + 0.35, y: cy + 0.28, w: cw - 0.7, h: 0.4, fontFace: F.semibold, fontSize: 20 });
    text(s, b, { x: x + 0.35, y: cy + 0.82, w: cw - 0.7, h: 1.3, fontSize: 16, color: C.muted, lineSpacingMultiple: 1.25 });
  });
  notes(s, 12, "최종보고서 3.2절 · 6.6절 · 7장");
});

// ---------- 15. 결론 ----------
def("conclusion", (page) => {
  const s = contentSlide(4, "결론", page);
  const rows = [
    ["결함 유형", "단일 LLM이 놓친 디스크 과부하 · 패킷 손실을\n과거 장애로 학습한 분류기가 보완했다."],
    ["추가 검증", "분류가 불확실한 사례에만 Supervisor와 독립 검증을 적용해,\n추가 비용을 그 사례에 한정했다."],
    ["구현", "감지부터 운영자의 승인 · 반려 기록까지를 데스크톱 앱 하나로 연결했다."],
  ];
  const y0 = 1.75, rh = 1.5;
  rows.forEach(([k, v], i) => {
    const y = y0 + i * rh;
    text(s, k, { x: X0, y, w: 2.3, h: rh, fontFace: F.semibold, fontSize: 22, color: C.blue, valign: "middle" });
    text(s, v, { x: X0 + 2.5, y, w: CW - 2.5, h: rh, fontFace: i === 0 ? F.semibold : F.regular, fontSize: 23, valign: "middle", lineSpacingMultiple: 1.15 });
    line(s, X0, y + rh, CW, 0, C.frame, 0.75);
  });
  notes(s, 13, "최종보고서 8장");
});

// ---------- 16. 감사합니다 ----------
def("end", (page) => {
  section("마무리");
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: "마무리" });
  progress(s, "마무리", true);
  text(s, "감사합니다", { x: 0, y: 2.85, w: W, h: 1.3, fontFace: F.semibold, fontSize: 60, color: C.onDark, align: "center", valign: "middle" });
  const REPORT = "https://github.com/sumin0218/graduate_project/blob/main/" + encodeURI("reports/최종보고서.pdf");
  const RCAEVAL = "https://github.com/phamquiluan/RCAEval";
  text(s, [
    { text: "자료 출처  ", options: { fontFace: F.semibold, color: C.onDark } },
    { text: "최종보고서", options: { hyperlink: { url: REPORT }, color: C.onDarkSoft } },
    { text: " · ", options: { color: C.onDarkSoft } },
    { text: "RCAEval 벤치마크", options: { hyperlink: { url: RCAEVAL }, color: C.onDarkSoft } },
    { text: " · 데스크톱 앱 화면 · 아이콘 직접 제작 · 모델명은 Anthropic Claude, OpenAI GPT", options: { color: C.onDarkSoft } },
  ], { x: X0, y: 6.58, w: CW, h: 0.3, fontSize: 12 });
  footer(s, page, true);
  notes(s, 14, null);
});

// ---------- 생성 ----------
TOTAL = SLIDES.length;
if (TOTAL > 20) throw new Error("20장 이내여야 한다");
SLIDES.forEach((fn, i) => fn(i + 1));

async function patchDeck(file) {
  const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/theme\/theme\d+\.xml$/.test(n))) {
    let xml = await zip.file(name).async("string");
    for (const [tag, face] of [["majorFont", F.semibold], ["minorFont", F.regular]]) {
      xml = xml.replace(new RegExp(`<a:${tag}>[\\s\\S]*?</a:${tag}>`), (block) => block
        .replace(/<a:ea typeface="[^"]*"\/>/, `<a:ea typeface="${face}"/>`)
        .replace(/<a:font script="Hang" typeface="[^"]*"\/>/, `<a:font script="Hang" typeface="${face}"/>`));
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
