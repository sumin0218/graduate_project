// 12 · 13주차 진행 보고 덱 (교수님께 메일로 전달, 발표 없음). presentation/weekly/week13/의 그림을 쓴다.
//   실행: node presentation/builders/build_week13.js [출력 경로]   기본 → presentation/weekly/week13_meeting.pptx
//   그림 다시 만들기: scripts/draw_rca_overview.py, scripts/draw_week13_figures.py, scripts/screenshot_dashboard.py
// 디자인은 이전 주차 덱(week9 · week11_meeting.pptx)을 따른다:
//   표지 = 남색 배경 + 파랑 · 청록 띠, 본문 = 흰 배경 + 왼쪽 남색 띠 + 영문 머리말 + 26pt 남색 제목 + 파란 밑줄 + 오른쪽 아래 쪽번호,
//   카드 = 연한 회청색 둥근 사각형(F2F5F9, 테두리 D5DDE6), 설명 상자 = 청록 머리말 + 본문, 표 = 남색 머리줄.
// 메일로 읽는 자료라 설명을 슬라이드에 넣되, 짧은 문장과 쉬운 말로 쓴다. 전문 용어는 처음 나올 때 한 줄로 풀어 쓴다.
// 규칙: 글꼴은 나눔바른고딕(라틴 · 한글), 줄표(em dash) 쓰지 않음.
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require("./apply_theme.js");

const ROOT = path.resolve(__dirname, "..", "..");
const IMG = (name) => path.join(ROOT, "presentation", "weekly", "week13", name);
// 출력 경로를 인자로 바꿀 수 있다 (파일이 PowerPoint에 열려 있어 덮어쓸 수 없을 때 등)
const OUT = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "presentation", "weekly", "week13_meeting.pptx");

// 이전 덱에서 뽑은 색
const THEME = {
  name: "RCA Weekly",
  headFontFace: "NanumBarunGothic",
  bodyFontFace: "NanumBarunGothic",
  colors: {
    dk1: "222A35",      // 본문 글자
    lt1: "FFFFFF",
    dk2: "1F3A5F",      // 남색: 표지 배경, 왼쪽 띠, 제목
    lt2: "F2F5F9",      // 카드 바탕
    accent1: "2E6FD6",  // 파랑
    accent2: "16A394",  // 청록
    accent3: "C2552B",  // 주황
    accent4: "5B6672",  // 회색
    accent5: "D5DDE6",  // 카드 테두리
    accent6: "9FC0F0",  // 표지 머리말
    hlink: "2E6FD6", folHlink: "5B6672",
  },
};
// 표처럼 hex만 받는 곳에 쓰는 값
const HEX = { coverSub: "CFDDEF", coverInfo: "B8CBE6", border: "D5DDE6", navy: "1F3A5F", panel: "F2F5F9",
  ink: "222A35", blue: "2E6FD6", white: "FFFFFF", gray: "5B6672" };

const W = 13.333, H = 7.5;
const X0 = 0.6, CW = 12.15;          // 본문 왼쪽 끝과 폭 (이전 덱과 같음)
const TOP = 1.42, BOTTOM = 6.95;      // 본문 위아래
function pngSize(name) {   // PNG 머리말에서 가로 · 세로 픽셀을 읽는다
  const b = fs.readFileSync(IMG(name));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function fit(name, maxW, maxH) {
  const [pw, ph] = pngSize(name);
  const r = pw / ph;
  let w = maxW, h = maxW / r;
  if (h > maxH) { h = maxH; w = maxH * r; }
  return { w, h };
}

// pptxgenjs는 테마의 라틴 글꼴만 바꾼다. 한글은 동아시아(ea) · Hang 글꼴을 따르므로 둘 다 나눔바른고딕으로 바꾼다
async function setKoreanFont(file, face) {
  const JSZip = require(require.resolve("jszip", { paths: [require.resolve("pptxgenjs")] }));
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const part = "ppt/theme/theme1.xml";
  let xml = await zip.file(part).async("string");
  xml = xml.replace(/<a:ea typeface="[^"]*"\/>/g, `<a:ea typeface="${face}"/>`)
    .replace(/(<a:font script="Hang" typeface=")[^"]*(")/g, `$1${face}$2`);
  zip.file(part, xml);
  // 한글 단어가 줄 중간에서 잘리지 않게, 모든 문단에 eaLnBrk="0" (동아시아 단어 중간 줄바꿈 금지)
  for (const name of Object.keys(zip.files).filter((n) => /^ppt\/(slides|slideLayouts)\/[^/]+\.xml$/.test(n))) {
    let sx = await zip.file(name).async("string");
    // 글자 언어를 한국어로 표시해야 PowerPoint가 한국어 어절 단위 줄바꿈을 적용한다
    sx = sx.replace(/lang="en-US"/g, 'lang="ko-KR"')
      .replace(/<a:pPr(?![^>]*eaLnBrk)/g, '<a:pPr eaLnBrk="0"')
      .replace(/<a:p>(?!<a:pPr)/g, '<a:p><a:pPr eaLnBrk="0"/>');
    zip.file(name, sx);
  }
  // 폴더 항목이 있으면 클라우드 공동 편집에서 열리지 않을 수 있어, 파일 항목만 원래 순서대로 새 압축에 옮긴다
  const out = new JSZip();
  for (const name of Object.keys(zip.files)) {
    if (zip.files[name].dir) continue;
    out.file(name, await zip.files[name].async("nodebuffer"), { createFolders: false });
  }
  fs.writeFileSync(file, await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

async function main() {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";
  pres.title = "12 · 13주차 진행 보고";
  pres.author = "손수민";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;

  // ---------- 레이아웃 (이전 덱과 같은 자리 · 크기) ----------
  pres.defineSlideMaster({
    title: "COVER",
    background: { color: C.background1 },
    objects: [
      { rect: { x: 0, y: 0, w: W, h: H, fill: { color: C.text2 } } },
      { rect: { x: 0, y: 5.0, w: W, h: 0.13, fill: { color: C.accent1 } } },
      { rect: { x: 0, y: 5.13, w: W, h: 0.06, fill: { color: C.accent2 } } },
      { placeholder: { options: { name: "eyebrow", type: "body", x: 0.9, y: 1.5, w: 11.5, h: 0.5, fontSize: 18,
        bold: true, color: C.accent6, margin: 0.05 }, text: "" } },
      { placeholder: { options: { name: "title", type: "title", x: 0.86, y: 2.2, w: 11.8, h: 0.95, fontSize: 38,
        bold: true, color: C.background1, margin: 0.05, align: "left", valign: "top" }, text: "" } },
      { placeholder: { options: { name: "subtitle", type: "body", x: 0.86, y: 3.15, w: 11.8, h: 0.9, fontSize: 20,
        color: HEX.coverSub, margin: 0.05, valign: "top" }, text: "" } },
      { placeholder: { options: { name: "info", type: "body", x: 0.9, y: 5.5, w: 11.5, h: 1.2, fontSize: 16,
        color: HEX.coverInfo, margin: 0.05, valign: "top" }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: C.background1 },
    objects: [
      { rect: { x: 0, y: 0, w: 0.28, h: H, fill: { color: C.text2 } } },
      { rect: { x: 0.62, y: 1.16, w: 1.2, h: 0.04, fill: { color: C.accent1 } } },
      { placeholder: { options: { name: "eyebrow", type: "body", x: 0.6, y: 0.26, w: 10.5, h: 0.34, fontSize: 12,
        bold: true, color: C.accent1, margin: 0.05 }, text: "" } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.52, w: 10.6, h: 0.62, fontSize: 26,
        bold: true, color: C.text2, margin: 0.05, align: "left", valign: "middle" }, text: "" } },
    ],
    slideNumber: { x: 12.45, y: 7.08, w: 0.75, h: 0.3, fontSize: 11, color: C.accent4, align: "right" },
  });

  // ---------- 부품 (이전 덱의 카드 · 설명 상자 · 번호 줄 · 표) ----------
  const WEEK_COLOR = { "12주차": C.accent2, "13주차": C.accent1 };
  const content = (section, week, eyebrow, title) => {
    const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
    s.addText(eyebrow, { placeholder: "eyebrow" });
    s.addText(title, { placeholder: "title" });
    // 어느 주차 내용인지 오른쪽 위에 작은 꼬리표로 (이전 덱의 테두리 꼬리표 모양)
    const color = WEEK_COLOR[week];
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 11.35, y: 0.5, w: 1.4, h: 0.44, rectRadius: 0.22,
      fill: { color: C.background1 }, line: { color, width: 1.25 }, objectName: `week-tag-${week}` });
    s.addText(week, { x: 11.35, y: 0.5, w: 1.4, h: 0.44, fontSize: 13, bold: true, color, align: "center",
      valign: "middle", margin: 0, isTextBox: true });
    return s;
  };
  const divider = (section, part, title, subtitle, info) => {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: section });
    s.addText(part, { placeholder: "eyebrow" });
    s.addText(title, { placeholder: "title" });
    s.addText(subtitle, { placeholder: "subtitle" });
    s.addText(info, { placeholder: "info" });
    return s;
  };
  const card = (s, x, y, w, h, name) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.1, fill: { color: C.background2 }, line: { color: HEX.border, width: 0.75 }, objectName: name });
  // 큰 숫자 카드: 숫자(색) · 굵은 설명 · 보조 설명, 가운데 정렬
  const statCard = (s, x, y, w, h, big, color, line1, line2, bigSize = 28, line1Size = 15) => {
    card(s, x, y, w, h, `stat-${line1}`);
    const runs = [
      { text: big, options: { fontSize: bigSize, bold: true, color, breakLine: true } },
      { text: line1, options: { fontSize: line1Size, bold: true, color: C.text1, paraSpaceBefore: 4, breakLine: !!line2 } },
    ];
    if (line2) runs.push({ text: line2, options: { fontSize: 13, color: C.accent4, paraSpaceBefore: 4 } });
    s.addText(runs, { x, y, w, h, align: "center", valign: "middle", margin: [0.08, 0.14, 0.08, 0.14], isTextBox: true });
  };
  // 설명 상자: [머리말, 본문] 줄들. 줄이 많으면 글자를 15pt로
  const explain = (s, x, y, w, h, rows, size) => {
    card(s, x, y, w, h, "explain");
    const fs_ = size || (rows.length >= 3 ? 15 : 16);
    const runs = [];
    rows.forEach(([lead, body], i) => {
      const space = i ? 7 : 0;
      if (lead) runs.push({ text: `${lead}   `, options: { fontSize: fs_, bold: true, color: C.accent2, paraSpaceBefore: space } });
      runs.push({ text: body, options: { fontSize: fs_, color: C.text1, breakLine: i < rows.length - 1, ...(lead ? {} : { paraSpaceBefore: space }) } });
    });
    s.addText(runs, { x: x + 0.1, y, w: w - 0.2, h, valign: "middle", margin: [0.08, 0.12, 0.08, 0.12], isTextBox: true });
  };
  const lines = (desc, opts) => (Array.isArray(desc) ? desc : [desc]).map((t, k, arr) =>
    ({ text: t, options: { ...opts, breakLine: k < arr.length - 1 } }));
  const circle = (s, n, x, y, d, size, name) => {
    s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: C.text2 }, line: { type: "none" }, objectName: name });
    s.addText(String(n), { x, y, w: d, h: d, fontSize: size, bold: true, color: C.background1, align: "center",
      valign: "middle", margin: 0, isTextBox: true });
  };
  // 번호 줄 카드: 머리글 위, 설명 아래
  const numRow = (s, n, x, y, w, h, head, desc, headSize = 17, descSize = 14) => {
    card(s, x, y, w, h, `row-${n}`);
    const d = Math.min(0.5, h - 0.2);
    circle(s, n, x + 0.22, y + (h - d) / 2, d, 15, `row-circle-${n}`);
    s.addText([
      { text: head, options: { fontSize: headSize, bold: true, color: C.text2, breakLine: true } },
      ...lines(desc, { fontSize: descSize, color: C.text1, paraSpaceBefore: 2 }),
    ], { x: x + 0.92, y, w: w - 1.05, h, valign: "middle", margin: 0.05, isTextBox: true });
  };
  // 번호 줄 카드: 머리글 왼쪽, 설명 오른쪽 (이전 덱의 '논의 · 피드백 요청' 모양)
  const labelRow = (s, n, y, h, head, desc, descSize = 14) => {
    card(s, X0, y, CW, h, `label-row-${n}`);
    circle(s, n, X0 + 0.22, y + (h - 0.5) / 2, 0.5, 15, `label-circle-${n}`);
    s.addText(head, { x: X0 + 0.95, y, w: 2.55, h, fontSize: 16, bold: true, color: C.text2, valign: "middle",
      margin: 0.05, isTextBox: true });
    s.addText(lines(desc, {}), { x: X0 + 3.55, y, w: CW - 3.7, h, fontSize: descSize, color: C.text1, valign: "middle",
      margin: 0.05, isTextBox: true });
  };
  // 그림을 카드 안에 넣는다 (가로세로 비율 유지)
  const framedImage = (s, name, x, y, maxW, maxH) => {
    const pad = 0.12;
    const { w, h } = fit(name, maxW - 2 * pad, maxH - 2 * pad);
    card(s, x, y, w + 2 * pad, h + 2 * pad, `${name}-card`);
    s.addImage({ path: IMG(name), x: x + pad, y: y + pad, w, h, altText: name, objectName: name });
    return { x: x + pad, y: y + pad, w, h, outerW: w + 2 * pad, outerH: h + 2 * pad };
  };
  // 머리띠가 있는 카드 (이전 덱의 '향후 계획' 열 모양)
  const headedCard = (s, x, y, w, h, color, head) => {
    card(s, x, y, w, h, `headed-${head}`);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.14, y: y + 0.14, w: w - 0.28, h: 0.58, rectRadius: 0.1,
      fill: { color }, line: { type: "none" }, objectName: `head-${head}` });
    s.addText(head, { x: x + 0.14, y: y + 0.14, w: w - 0.28, h: 0.58, fontSize: 17, bold: true,
      color: C.background1, align: "center", valign: "middle", margin: 0, isTextBox: true });
  };

  // ---------- 1. 표지 ----------
  pres.addSection({ title: "표지" });
  let s = pres.addSlide({ masterName: "COVER", sectionTitle: "표지" });
  s.addText("졸업 프로젝트 · 12 · 13주차 진행 보고", { placeholder: "eyebrow" });
  s.addText("AIOps 멀티에이전트 기반 근본원인 분석(RCA)", { placeholder: "title" });
  s.addText("12주차 구현 및 실험 결과 · 13주차 개선 사항", { placeholder: "subtitle" });
  s.addText([
    { text: "12주차 보고 내용 및 13주차 진행 사항", options: { breakLine: true } },
    { text: "작성: 손수민", options: { fontSize: 15, color: C.accent6, paraSpaceBefore: 6 } },
  ], { placeholder: "info" });
  s.addNotes("12주차 구현과 실험 결과, 13주차 개선 사항을 함께 정리했습니다. 앞부분에서는 12주차에 진행한 구현 및 실험 내용을 설명하고, 뒷부분에서는 피드백 반영과 서비스 구현, 추가 개선 내용을 말씀드리겠습니다.");

  // ================= 12주차 =================
  pres.addSection({ title: "12주차" });
  s = divider("12주차", "PART 1 · 12주차 (11/16~22)", "12주차: 구현 완료 및 본 실험",
    "역할별 구현 · Supervisor 조정 · 미사용 장애 90건 평가",
    "11/21 메일로 보고드린 주요 내용을 정리했습니다.");
  s.addNotes("12주차에는 멀티에이전트 구조 구현을 완료하고, 기존 개발 및 조정 과정에서 사용하지 않은 장애 사례 90건을 대상으로 본 실험을 진행했습니다.");

  // ---------- 3. 구현 완료 ----------
  s = content("12주차", "12주차", "BUILD", "구현 완료: 역할에 따라 분석 과정을 분리했습니다");
  {
    const rows = [
      ["장애 유형 분류", ["Classifier: 과거 장애 데이터로 학습한 모델이 5개 장애 유형 중 하나를 분류합니다.",
        "AI(Haiku)는 이상 징후에 대한 의견과 설명을 제공합니다."]],
      ["관리 AI", ["Supervisor(Sonnet): 재검증 여부, 상위 모델 호출, 분석 종료를 결정하고 추가 검토가 필요한 장애를 표시합니다.",
        "호출 횟수와 비용 제한은 프로그램에서 관리합니다."]],
      ["재검증", "Verifier: 다른 회사의 AI(GPT)가 기존 진단을 독립적으로 검토하고, 진단 결과에 동의하거나 반대 의견을 제시합니다."],
      ["보고서", "Reporter: 분석 결과와 근거를 한국어 보고서로 작성합니다."],
      ["실시간 감지", "Detector: 초기에는 AI가 이상 여부를 판단했으나, 정상 구간 의심 사례 42건 중 40건을 장애로 분류하는 문제가 발생했습니다. 이후 과거 데이터로 학습한 모델로 변경했습니다."],
    ];
    const h = 0.7, gap = 0.07;
    rows.forEach(([head, desc], i) => labelRow(s, i + 1, TOP + i * (h + gap), h, head, desc, 13));
    const y = TOP + rows.length * (h + gap) + 0.06;
    explain(s, X0, y, CW, BOTTOM - y, [
      ["구현 내용", "12주차에는 위 다섯 역할의 구현을 완료했습니다. 각 역할이 분석 결과를 주고받으며 장애 감지부터 진단, 검증, 보고까지 수행하도록 구성했습니다."],
      ["설계 원칙", "장애 유형 분류는 학습 모델이 담당하고, 진단 및 판단 과정은 LLM을 활용하도록 분리했습니다."],
      ["구현 배경", "LLM이 장애 유형을 잘못 분류하거나 정상 상태를 장애로 판단하는 문제가 있어, 해당 부분을 학습 모델로 대체했습니다."],
    ], 14);
  }
  s.addNotes("12주차에는 시스템 구현을 완료했습니다. 장애 유형은 과거 데이터로 학습한 모델이 분류하고, AI는 이상 징후에 대한 의견과 설명을 제공합니다. Supervisor는 재검증이나 상위 모델 호출 여부를 결정하며, 추가 검토가 필요한 장애를 표시합니다. GPT 기반 Verifier가 기존 진단을 검토하고, Reporter가 최종 결과를 한국어로 정리합니다. Detector 역시 기존 AI 기반 판별에서 오탐이 많아 학습 모델로 변경했습니다.");

  // ---------- 4. Supervisor 조정 ----------
  s = content("12주차", "12주차", "TUNING", "Supervisor 조정: 평가 데이터와 조정 데이터를 분리했습니다");
  {
    const n = 4, gap = 0.3, w = (CW - (n - 1) * gap) / n, h = 2.2;
    const steps = [
      ["초기 실행", C.accent3, "비용이 약 8배 증가했지만 정확도는 개선되지 않았습니다."],
      ["문제 원인", C.accent4, "진단 내용과 분류 결과가 일치하지 않는다는 이유만으로 불필요한 재검증이 발생했습니다."],
      ["조정 과정", C.accent1, "개발용 30건에서만 규칙을 조정하고, 시험용 30건은 최종 평가에만 사용했습니다."],
      ["최종 측정", C.accent2, "조정에 사용하지 않은 신규 장애 90건으로 성능을 평가했습니다."],
    ];
    steps.forEach(([head, color, desc], i) => {
      const x = X0 + i * (w + gap);
      headedCard(s, x, TOP, w, h, color, head);
      s.addText(desc, { x: x + 0.15, y: TOP + 0.78, w: w - 0.3, h: h - 0.85, fontSize: 13, color: C.text1,
        align: "center", valign: "middle", margin: 0.05, isTextBox: true });
      if (i < n - 1) {
        s.addText("›", { x: x + w, y: TOP, w: gap, h, fontSize: 22, bold: true, color: C.text2, align: "center",
          valign: "middle", margin: 0, isTextBox: true });
      }
    });
    const y = TOP + h + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      ["실험 내용", "Supervisor가 재검증을 요청하는 기준을 조정하는 과정입니다."],
      ["문제", "초기 설정에서는 재검증 호출이 과도하게 발생해 비용이 약 8배 증가했으나, 정확도 개선은 없었습니다."],
      ["원인", "진단 내용과 분류 모델의 결과가 다르면 실제 오답 여부와 관계없이 재검증을 요청하는 문제가 있었습니다."],
      ["조정 방법", "개발용 데이터 30건을 사용해 재검증 규칙을 조정하고, 시험용 30건은 설정 변경에 사용하지 않았습니다. 시험 데이터 평가 결과 정확도는 0.93, 장애당 비용은 $0.034였습니다."],
      ["평가 기준", "시험 데이터에 맞춰 설정을 반복 조정하면 결과에 편향이 생길 수 있으므로, 최종 평가는 조정에 사용하지 않은 신규 장애 90건으로 진행했습니다."],
    ], 14);
  }
  s.addNotes("초기 실행에서 Supervisor의 재검증 호출이 과도하게 발생해 비용이 약 8배 증가했지만 정확도는 개선되지 않았습니다. 진단 내용과 분류 결과가 다르다는 이유만으로 재검증을 요청하는 것이 원인이었습니다. 이를 개선하기 위해 개발용 30건에서만 규칙을 조정하고, 시험용 30건은 최종 측정에 사용했습니다. 다만 시험용 데이터 역시 규칙 조정 과정에서 확인한 자료이므로, 최종 결과는 별도의 신규 장애 90건으로 평가했습니다.");

  // ---------- 5. 본 실험 (표) ----------
  s = content("12주차", "12주차", "RESULT", "본 실험: 미사용 장애 90건으로 구성별 성능 비교");
  {
    const head = (t, align) => ({ text: t, options: { bold: true, color: HEX.white, fill: { color: HEX.navy }, align } });
    const rowsData = [
      ["Haiku 단독", "경량 LLM 단독 진단", "0.49", "$0.006", false],
      ["Haiku + Classifier", "학습 모델 기반 장애 유형 분류", "0.79", "$0.006", false],
      ["+ 상시 재검증", "매 분석마다 GPT 재검증", "0.81", "$0.057", false],
      ["Supervisor 구성", "필요한 경우에만 재검증", "0.82", "$0.036", true],
      ["Opus 단독", "고성능 LLM 단독 진단", "0.54", "$0.098", false],
      ["Opus + Classifier", "고성능 LLM과 분류 모델 결합", "0.84", "$0.099", false],
    ];
    const rows = [[head("구성", "left"), head("설명", "left"), head("정답률", "center"), head("장애당 비용", "center")]];
    rowsData.forEach(([name, plain, acc, cost, mine], i) => {
      const fill = { color: i % 2 ? HEX.panel : HEX.white };
      const style = { fill, color: mine ? HEX.blue : HEX.ink, bold: mine };
      rows.push([
        { text: name, options: { ...style, align: "left" } },
        { text: plain, options: { ...style, bold: false, color: HEX.ink, align: "left" } },
        { text: acc, options: { ...style, align: "center" } },
        { text: cost, options: { ...style, align: "center" } },
      ]);
    });
    const rowH = 0.44;
    s.addTable(rows, { x: X0, y: TOP, w: CW, colW: [3.1, 4.85, 2.1, 2.1], rowH, fontSize: 14, valign: "middle",
      margin: [0, 0.12, 0, 0.12], border: { type: "solid", pt: 0.75, color: HEX.border } });
    const y = TOP + 7 * rowH + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "장애 발생 시각을 제외한 90건을 대상으로 각 구성의 성능을 비교했습니다. 일반 구성은 3회 반복했고, Opus 구성은 비용 문제로 1회 측정했습니다."],
      [null, "정답은 장애가 발생한 서비스와 장애 유형을 모두 맞힌 경우로 정의했습니다. 정답률 0.82는 두 항목을 모두 맞힌 비율입니다."],
      [null, "Classifier를 적용하면서 정답률이 0.49에서 0.79로 크게 향상됐습니다."],
      [null, "Supervisor 구성은 Opus + Classifier 구성과 유사한 정확도를 보였으며, 분석 비용은 약 3분의 1 수준이었습니다."],
    ], 14);
  }
  s.addNotes("장애 발생 시각을 제외한 신규 장애 90건을 대상으로 각 시스템 구성을 평가했습니다. 일반 구성은 3회 반복했으며, Opus 구성은 비용 문제로 1회 측정했습니다. Haiku 단독은 0.49, Classifier 결합은 0.79, 매번 GPT가 재검증하는 구성은 0.81, Supervisor 구성은 0.82를 기록했습니다. Opus 단독은 0.54, Opus와 Classifier 결합은 0.84였습니다.");

  // ---------- 6. 해석과 한계 ----------
  s = content("12주차", "12주차", "FINDINGS", "분석 비용을 줄이고 추가 검토 대상을 선별했습니다");
  {
    const gap = 0.2, w = (CW - 3 * gap) / 4, h = 1.7;
    const cards = [
      ["36% 절감", C.accent1, "비용 · 상시 재검증 대비"],
      ["정확도 차이 없음", C.accent4, "상시 재검증 구성 대비"],
      ["56% / 11%", C.accent2, "추가 검토 표시 · 오답 / 정답"],
      ["16% / 16%", C.accent3, "추가 검토 표시 · 상시 재검증 구성"],
    ];
    cards.forEach(([big, color, line], i) => statCard(s, X0 + i * (w + gap), TOP, w, h, big, color, line, null, 20, 13));
    const y = TOP + h + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "Supervisor는 모든 사례를 재검증하지 않고 필요한 경우에만 추가 확인을 요청합니다. 이를 통해 상시 재검증 대비 비용을 36% 절감했으며, 정확도는 유사한 수준을 유지했습니다."],
      [null, "3회 반복한 결과 모두 0.82로 동일했습니다. 상시 재검증 구성의 정확도는 0.78~0.83 범위로 나타났습니다."],
      [null, "Supervisor가 추가 검토 대상으로 표시한 사례에는 오답이 상대적으로 많이 포함됐습니다. 오답의 56%, 정답의 11%가 검토 대상으로 분류됐습니다."],
      [null, "반면 상시 재검증 구성은 오답과 정답을 각각 16%씩 표시해, 추가 검토 대상 선별 효과가 나타나지 않았습니다."],
      ["한계 1", "3회 모두 오답이었던 13건 중 7건은 네트워크 지연과 패킷 손실을 혼동한 사례였습니다."],
      ["한계 2", "Train Ticket 데이터에서는 여러 모델이 동일한 오답을 내는 경우가 있었습니다. 서비스 간 호출 추적 정보가 없어 호출 순서를 시간 정보만으로 추정하는 데 한계가 있었습니다."],
    ], 14);
  }
  s.addNotes("Supervisor 구성은 상시 재검증 구성과 유사한 정확도를 유지하면서 분석 비용을 36% 줄였습니다. 추가 검토 대상으로 표시한 사례에는 오답의 56%, 정답의 11%가 포함됐습니다. 반면 상시 재검증 구성은 정답과 오답 모두 16%를 표시해 구분 효과가 없었습니다. 주요 오답 원인은 네트워크 지연과 패킷 손실의 혼동이었으며, Train Ticket 데이터에서는 호출 추적 정보 부족으로 여러 모델이 같은 오답을 내는 문제도 확인했습니다.");

  // ================= 13주차 =================
  pres.addSection({ title: "13주차" });
  s = divider("13주차", "PART 2 · 13주차 (11/23~29)", "13주차: RCA 중심으로 구성 및 시각화 개선",
    "12주차 피드백 반영 · 시스템 구조도 · 실험 결과 · 서비스 화면 · 추가 개선",
    "피드백을 반영해 근본원인 분석(RCA)을 중심으로 자료를 재구성했습니다.");
  s.addNotes("13주차에는 이전 피드백에 따라 핵심 분석 과정을 간결하게 정리하고, 결과 시각화와 실제 운영자 관점의 서비스 화면 구현에 집중했습니다.");

  // ---------- 8. 피드백 반영 ----------
  s = content("13주차", "13주차", "FEEDBACK", "피드백 반영: RCA 중심으로 발표 구성 개선");
  {
    const w = (CW - 2 * 0.25) / 3, h = 2.0;
    statCard(s, X0, TOP, w, h, "01 · 핵심 도식", C.accent1, "장애 분석 과정을 원인 위치, 장애 유형, 교차 검증 세 단계로 정리", null, 22, 13);
    statCard(s, X0 + w + 0.25, TOP, w, h, "02 · 결과 시각화", C.accent2, "전체 정답률과 비용 비교, 장애 유형별 정답률", null, 22, 13);
    statCard(s, X0 + 2 * (w + 0.25), TOP, w, h, "03 · 서비스 화면", C.accent3, "운영자가 분석 결과와 근거를 확인하고 승인 또는 반려", null, 22, 13);
    const y = TOP + h + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      ["피드백", "기존 자료의 설명이 복잡하므로, 핵심인 RCA를 중심으로 도식화하고 결과를 시각적으로 전달할 필요가 있다는 의견을 받았습니다."],
      ["반영 사항", "이전 보고에서는 시스템 구성과 세부 수치 설명에 비중이 커 연구의 핵심이 명확하게 드러나지 않았습니다. 이에 RCA 과정을 중심으로 시스템 구조를 단순화했습니다."],
      [null, "실험 결과는 표 대신 정답률과 비용 비교, 장애 유형별 성능을 그래프로 표현했습니다."],
      [null, "또한 분석 결과를 확인하고 검토할 수 있는 운영자용 인터페이스를 구현했습니다. 연구 성능 지표는 서비스 화면과 분리해 발표 자료에서 설명하도록 구성했습니다."],
    ], 14);
  }
  s.addNotes("이전 보고에서 설명이 복잡하다는 피드백을 받았습니다. RCA 중심으로 구조를 도식화하고 실험 결과를 시각화할 필요가 있었습니다. 이에 시스템 구조도 한 장, 결과 그림 두 장, 실제 서비스 화면을 중심으로 자료를 다시 구성했습니다. 서비스 화면에는 연구 성능 수치 대신 운영자가 실제 장애를 확인하고 검토하는 과정에 집중했습니다.");

  // ---------- 9. 시스템 구조 ----------
  s = content("13주차", "13주차", "ARCHITECTURE", "시스템 구조: 장애 감지부터 원인 분석 및 검증까지");
  {
    const img = framedImage(s, "rca_overview.png", X0, TOP, 7.3, 3.25);
    const rx = X0 + img.outerW + 0.25, rw = X0 + CW - rx, gap = 0.1, rh = (img.outerH - 2 * gap) / 3;
    const qs = [
      ["원인 위치", "지표 변화를 분석해 이상이 발생한 서비스와 시점을 탐지합니다."],
      ["장애 유형", "과거 장애 데이터로 학습한 모델이 5개 장애 유형 중 하나를 분류합니다."],
      ["교차 검증", "추가 확인이 필요한 경우 Supervisor가 외부 LLM에 재검증을 요청합니다."],
    ];
    qs.forEach(([q, d], i) => {
      const y = TOP + i * (rh + gap);
      card(s, rx, y, rw, rh, `q-${q}`);
      s.addText([
        { text: q, options: { fontSize: 15, bold: true, color: C.accent1, breakLine: true } },
        { text: d, options: { fontSize: 13, color: C.text1, paraSpaceBefore: 2 } },
      ], { x: rx + 0.15, y, w: rw - 0.3, h: rh, valign: "middle", margin: 0.05, isTextBox: true });
    });
    const y = TOP + img.outerH + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "시스템 전체 분석 흐름을 하나의 도식으로 정리했습니다. 중앙의 RCA 과정이 핵심 분석 부분입니다."],
      [null, "장애 감지 이후 원인 분석을 진행하고, 분석 결과를 리포트로 전달해 운영자가 검토하도록 구성했습니다."],
      [null, "장애 원인 분석은 세 단계로 나뉩니다. 원인 서비스와 발생 시점은 지표를 기반으로 탐지하고, 장애 유형은 학습 모델이 분류합니다. 진단 결과에 대한 추가 확인이 필요한 경우 Supervisor가 외부 LLM에 검증을 요청합니다."],
      [null, "이러한 역할 분리를 통해 장애 유형 분류 성능을 개선했습니다. 전체 시스템의 정답률은 단일 LLM 구성 0.49에서 0.82로 향상됐습니다."],
    ], 14);
  }
  s.addNotes("장애가 발생하면 먼저 이상을 감지하고, RCA 과정에서 세 가지를 분석합니다. 원인 서비스와 시점은 AI가 지표를 분석해 탐지합니다. 장애 유형은 과거 사례로 학습한 모델이 5개 유형 중 하나로 분류합니다. 진단이 불확실한 경우 Supervisor가 외부 LLM을 통한 재검증을 요청합니다. 최종 결과는 리포트로 전달되고 운영자가 확인합니다.");

  // ---------- 10. 결과 1 ----------
  s = content("13주차", "13주차", "RESULT 1", "정답률 82%: 고성능 모델에 근접한 성능, 1/3 수준의 비용");
  {
    const img = framedImage(s, "fig_result.png", X0, TOP, 7.6, 3.3);
    const sx = X0 + img.outerW + 0.25, sw = X0 + CW - sx, sh = (img.outerH - 2 * 0.12) / 3;
    statCard(s, sx, TOP, sw, sh, "82%", C.accent1, "제안 시스템 정답률", null, 22, 13);
    statCard(s, sx, TOP + sh + 0.12, sw, sh, "49% / 54%", C.accent3, "Haiku 단독 / Opus 단독", null, 22, 13);
    statCard(s, sx, TOP + 2 * (sh + 0.12), sw, sh, "$0.033", C.accent2, "장애당 평균 비용 · Opus 단독 비용 대비 약 1/3", null, 22, 13);
    const y = TOP + img.outerH + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "신규 장애 90건을 대상으로 시스템별 정답률과 분석 비용을 비교했습니다. 왼쪽은 정답률, 오른쪽은 장애 1건당 비용입니다."],
      [null, "Haiku 단독은 49%, Opus 단독은 54%의 정답률을 기록한 반면, 제안 시스템은 82%를 기록했습니다."],
      [null, "Opus와 Classifier를 결합한 구성은 84%로 유사한 성능을 보였지만, 제안 시스템의 분석 비용은 약 3분의 1 수준입니다."],
      [null, "경량 LLM과 학습 모델이 역할을 분담함으로써 고성능 단일 LLM에 의존하지 않고도 높은 진단 정확도를 확보했습니다."],
    ], 14);
  }
  s.addNotes("신규 장애 90건을 대상으로 고장 서비스와 장애 유형을 모두 맞힌 경우를 정답으로 계산했습니다. Haiku 단독은 49%, Opus 단독은 54%, 제안 시스템은 82%를 기록했습니다. Opus와 Classifier를 결합한 구성은 84%로 유사한 정확도를 보였지만, 제안 시스템의 분석 비용은 약 3분의 1 수준이었습니다.");

  // ---------- 11. 결과 2 ----------
  s = content("13주차", "13주차", "RESULT 2", "장애 유형별 성능: 디스크 과부하와 패킷 손실 분류 개선");
  {
    const img = framedImage(s, "fig_by_type.png", X0, TOP, 7.6, 3.3);
    const sx = X0 + img.outerW + 0.25, sw = X0 + CW - sx, sh = (img.outerH - 2 * 0.12) / 3;
    statCard(s, sx, TOP, sw, sh, "0% → 91%", C.accent1, "디스크 과부하", null, 22, 13);
    statCard(s, sx, TOP + sh + 0.12, sw, sh, "0% → 61%", C.accent2, "패킷 손실", null, 22, 13);
    statCard(s, sx, TOP + 2 * (sh + 0.12), sw, sh, "63% → 74%", C.accent3, "네트워크 지연 · 개선 폭이 상대적으로 작음", null, 22, 13);
    const y = TOP + img.outerH + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "장애 유형별 정답률을 비교한 결과입니다. 회색 막대는 단일 LLM 구성, 파란색 막대는 제안 시스템의 결과입니다."],
      [null, "단일 LLM 구성에서는 디스크 과부하와 패킷 손실을 정확히 분류하지 못했지만, 제안 시스템에서는 각각 91%, 61%의 정답률을 기록했습니다."],
      [null, "디스크 관련 지표가 제한적이고 패킷 손실이 응답 지연 형태로 나타나기 때문에, 단일 LLM은 이를 CPU 과부하나 네트워크 지연으로 혼동하는 경향이 있었습니다."],
      [null, "네트워크 지연의 정답률은 63%에서 74%로 개선됐지만, 여전히 패킷 손실과 구분하는 데 어려움이 있습니다."],
    ], 14);
  }
  s.addNotes("장애 유형별 결과를 보면 단일 LLM 구성에서는 디스크 과부하와 패킷 손실을 맞히지 못했습니다. 디스크 관련 지표가 충분하지 않아 CPU 사용량을 기반으로 잘못 판단하고, 패킷 손실은 응답 지연과 유사하게 나타나 구분하기 어려웠습니다. 학습 모델을 적용한 후 디스크 과부하 91%, 패킷 손실 61%까지 개선됐습니다. 다만 지연과 패킷 손실은 여전히 구분하기 어려운 유형입니다.");

  // ---------- 12. 서비스 화면: 장애 상세 ----------
  s = content("13주차", "13주차", "SERVICE 1", "장애 분석 상세 화면: 진단 결과와 근거를 확인하고 검토");
  {
    const img = framedImage(s, "dashboard_detail.png", X0, TOP, 4.2, 4.0);
    // 화면 안의 위치 (그림 높이 대비): 분석 결과 · 서비스별 이상 발생 순서 · 지표 변화 · 분석 과정
    [0.19, 0.29, 0.56, 0.83].forEach((fy, i) => {
      circle(s, i + 1, img.x + 0.2 * img.w - 0.14, img.y + fy * img.h - 0.14, 0.28, 10, `screen-badge-${i + 1}`);
    });
    const rx = X0 + img.outerW + 0.25, rw = X0 + CW - rx, gap = 0.08, rh = (img.outerH - 3 * gap) / 4;
    const rows = [
      ["분석 결과", "고장 서비스, 장애 유형, 발생 시점 및 추가 검토 여부를 상단에 표시합니다."],
      ["이상 발생 시점", "서비스별 주요 지표 변화를 시간 순으로 확인할 수 있습니다."],
      ["지표 변화", "주요 지표의 변화량을 그래프와 설명으로 제공해 이상 발생 원인을 확인할 수 있습니다."],
      ["진단 근거", "초기 진단(travel2)을 재검증하는 과정에서 오류를 확인하고, 최종 원인을 order로 수정한 사례입니다."],
    ];
    rows.forEach(([head, desc], i) => numRow(s, i + 1, rx, TOP + i * (rh + gap), rw, rh, head, desc, 15, 13));
    const y = TOP + img.outerH + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "장애 상세 화면에서는 분석 결과를 먼저 확인하고, 아래에서 진단 근거를 검토할 수 있습니다."],
      [null, "서비스별 지표 변화, 원인 서비스의 주요 변동, 진단 과정과 재검증 결과를 순서대로 확인할 수 있습니다."],
      [null, "주요 근거는 간결하게 제공하고, 상세 분석 리포트는 필요할 때 확인하도록 구성했습니다. 운영자는 분석 내용을 검토한 후 승인 또는 반려할 수 있습니다."],
    ], 14);
  }
  s.addNotes("운영자가 실제로 사용하는 장애 상세 화면입니다. 장애를 선택하면 분석 결과가 먼저 표시되고, 아래에서 관련 지표와 진단 근거를 확인할 수 있습니다. 어느 서비스에서 먼저 이상이 발생했는지, 주요 지표가 어떻게 변했는지, 최종 원인이 어떻게 결정됐는지를 확인한 후 승인 또는 반려할 수 있습니다.");

  // ---------- 13. 서비스 화면: 장애 목록 ----------
  s = content("13주차", "13주차", "SERVICE 2", "장애 목록 화면: 추가 검토 대상부터 확인");
  {
    const img = framedImage(s, "dashboard_list.png", X0, TOP, 6.4, 3.9);
    const rx = X0 + img.outerW + 0.25, rw = X0 + CW - rx, gap = 0.12, rowH = 1.05, statH = img.outerH - 2 * (rowH + gap);
    statCard(s, rx, TOP, rw, statH, "17건", C.accent3, "추가 검토 대상 장애 · 전체 90건 중", null, 34, 14);
    numRow(s, 1, rx, TOP + statH + gap, rw, rowH, "장애 선택", "항목을 선택하면 상세 분석 화면으로 이동합니다.", 15, 13);
    numRow(s, 2, rx, TOP + statH + rowH + 2 * gap, rw, rowH, "승인 · 반려", "검토 결과와 처리 상태를 목록에서 확인할 수 있습니다.", 15, 13);
    const y = TOP + img.outerH + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "장애 목록에서는 각 사례의 원인 서비스, 장애 유형, 확신도, 추가 검토 여부, 처리 상태를 확인할 수 있습니다."],
      [null, "확신도는 분류 모델의 예측 수준을 나타내며, 추가 검토 여부는 Supervisor가 표시한 결과입니다."],
      [null, "추가 검토 대상으로 분류된 17건을 우선 확인하고, 각 분석 결과를 승인하거나 반려할 수 있습니다."],
    ], 14);
  }
  s.addNotes("장애 목록 화면입니다. 각 장애의 원인 서비스와 장애 유형, 확신도, 추가 검토 여부 및 처리 상태를 확인할 수 있습니다. 전체 90건 중 17건이 추가 검토 대상으로 표시되며, 해당 사례부터 상세 분석 화면을 열어 검토할 수 있습니다.");

  // ---------- 14. 데스크톱 프로그램 (EXE) ----------
  s = content("13주차", "13주차", "SERVICE 3", "데스크톱 프로그램(EXE): 실시간 감시와 원인 분석 연동");
  {
    const leftW = 8.0, gap = 0.2;
    const one = (leftW - gap) / 2;
    const a = framedImage(s, "app_monitor.png", X0, TOP, one, 5.0);
    framedImage(s, "app_analysis.png", X0 + a.outerW + gap, TOP, one, 5.0);
    const rx = X0 + leftW + 0.25, rw = X0 + CW - rx, rgap = 0.12, rh = (BOTTOM - TOP - 2 * rgap) / 3;
    const rows = [
      ["실시간 감시", "저장된 지표를 시간 순으로 재생하며 서비스별 변화 정도를 선 그래프로 표시합니다."],
      ["경보 판정", "변화가 기준(20)을 넘으면 30초간 관찰한 뒤 학습 모델이 장애 여부를 판정합니다."],
      ["원인 분석 연동", "경보 화면에서 원인 분석을 실행하면 분석이 끝난 뒤 장애 분석 화면으로 이동합니다."],
    ];
    rows.forEach(([head, desc], i) => numRow(s, i + 1, rx, TOP + i * (rh + rgap), rw, rh, head, desc, 15, 13));
    const y = TOP + a.outerH + 0.2;
    explain(s, X0, y, leftW, BOTTOM - y, [
      [null, "운영자용 화면을 설치 없이 실행되는 Windows 프로그램으로 구현했습니다."],
      [null, "예시(Sock Shop 장애)에서는 의심 신호 4건을 일시적 변동으로 판정해 경보를 내지 않았고, 실제 장애가 시작된 뒤 user 서비스 쪽에서 경보를 냈습니다. 원인 분석 결과 원인 서비스는 user, 장애 유형은 디스크 과부하(확신도 92%)로 판정됐습니다."],
      ["데이터", "RCAEval 벤치마크의 실측 지표를 재생한 시연입니다. 운영 중인 시스템에 직접 연결하지는 않았습니다."],
      ["API 키", "프로그램에 포함하지 않고, 사용자 PC의 Windows 자격 증명 관리자에 저장합니다."],
    ], 13);
  }
  s.addNotes("데스크톱 프로그램 화면입니다. 왼쪽은 실시간 감시 화면으로, 저장된 지표를 재생하며 서비스별 변화를 보여 주고, 학습 모델이 장애로 판정하면 경보를 냅니다. 이 예시에서는 일시적 변동 4건을 걸러 내고 실제 장애에서 경보를 냈습니다. 오른쪽은 같은 장애의 분석 화면으로, 원인 서비스 user, 장애 유형 디스크 과부하로 판정됐습니다. 운영 중인 시스템에 연결한 것은 아니며, 벤치마크의 실측 지표를 재생해 시연했습니다.");

  // ---------- 15. 추가 최적화 ----------
  s = content("13주차", "13주차", "IMPROVEMENT", "추가 최적화: 분석 비용 절감 및 장애 유형 분류 개선");
  {
    const w = (CW - 0.25) / 2, h = 2.2;
    const column = (x, color, head, sub, big, line1) => {
      headedCard(s, x, TOP, w, h, color, head);
      s.addText([
        { text: sub, options: { fontSize: 14, bold: true, color: C.text1, breakLine: true } },
        { text: big, options: { fontSize: 30, bold: true, color, breakLine: true, paraSpaceBefore: 2 } },
        { text: line1, options: { fontSize: 13, color: C.accent4, paraSpaceBefore: 2 } },
      ], { x: x + 0.2, y: TOP + 0.76, w: w - 0.4, h: h - 0.82, align: "center", valign: "middle", margin: 0.03,
        isTextBox: true });
    };
    column(X0, C.accent1, "구조 개선", "고신뢰 사례의 재검증 생략", "8% 절감", "정확도 82% 유지");
    column(X0 + w + 0.25, C.accent3, "분류 모델 보강", "네트워크 지연과 패킷 손실 구분", "+0.6%p", "분류 모델 보강 효과 · 개선 폭 제한적");
    const y = TOP + h + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      [null, "이번 주에는 재검증 호출을 줄이는 구조 개선과 장애 유형 분류 성능 보강을 진행했습니다."],
      ["구조 개선", "분류 모델의 확신도가 높은 사례(34%)는 Supervisor를 호출하지 않고 바로 결과를 확정하도록 변경했습니다. 나머지 66%만 Supervisor가 판단하도록 구성했습니다."],
      [null, "변경 후 정확도는 82%로 유지됐으며, 분석 비용은 8% 감소했습니다. Supervisor 호출 횟수도 약 3분의 1 줄었습니다."],
      ["분류 모델 보강", "응답 시간 변동 등 추가 특성을 활용해 네트워크 지연과 패킷 손실을 구분하려 했으나, 정확도 개선은 0.6%p에 그쳤습니다."],
      ["결론", "지표 기반 분석만으로 두 장애 유형을 구분하는 데 한계가 있었습니다. 향후 로그와 서비스 간 호출 추적 정보(trace)를 포함한 데이터로 추가 검증할 필요가 있습니다."],
    ], 14);
  }
  s.addNotes("이번 주에는 두 가지 개선을 진행했습니다. 먼저 분류 모델의 확신도가 높은 사례는 재검증 없이 처리하고, 애매한 사례만 Supervisor가 판단하도록 변경했습니다. 정확도는 82%로 유지됐고, 비용은 8% 감소했으며 Supervisor 호출도 약 3분의 1 줄었습니다. 다음으로 지연과 패킷 손실을 구분하기 위해 추가 특성을 적용했지만 개선 폭이 0.6%p에 그쳤습니다. 지표만으로는 구분에 한계가 있어 로그와 트레이스가 포함된 데이터가 필요하다고 판단했습니다.");

  // ---------- 16. 향후 계획 ----------
  s = content("13주차", "13주차", "PLAN", "향후 계획: 데스크톱 시연 환경 구축 및 최종보고서 작성");
  {
    const gap = 0.2, w = (CW - 2 * gap) / 3, h = 2.6;
    const cols = [
      ["13주차", C.accent2, "데스크톱 프로그램(EXE)", ["실시간 감시 화면", "경보 발생 시 원인 분석 연동", "분석 결과 확인 및 승인 기능"], "프로토타입 완료"],
      ["14~15주차", C.accent1, "최종보고서 (KCC 6p)", ["시스템 구조 및 핵심 도식", "실험 결과와 성능 비교", "서비스 화면 및 구현 내용"], null],
      ["심사 준비", C.text2, "프로그램 기반 시연", ["새로운 장애 데이터 분석", "분석 결과와 근거 확인", "승인까지 전체 과정 시연"], null],
    ];
    cols.forEach(([when, color, sub, items, tag], i) => {
      const x = X0 + i * (w + gap);
      headedCard(s, x, TOP, w, h, color, when);
      s.addText([
        { text: sub, options: { fontSize: 14, bold: true, color: C.text2, breakLine: true } },
        ...items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < items.length - 1, paraSpaceBefore: 3 } })),
      ], { x: x + 0.22, y: TOP + 0.8, w: w - 0.4, h: tag ? 1.05 : 1.5, fontSize: 13, color: C.text1, valign: "top",
        margin: 0.05, isTextBox: true });
      if (tag) {
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + (w - 2.29) / 2, y: TOP + h - 0.52, w: 2.29, h: 0.4,
          rectRadius: 0.2, fill: { color: C.background1 }, line: { color, width: 1 }, objectName: `plan-tag-${when}` });
        s.addText(tag, { x: x + (w - 2.29) / 2, y: TOP + h - 0.52, w: 2.29, h: 0.4, fontSize: 13, bold: true, color,
          align: "center", valign: "middle", margin: 0, isTextBox: true });
      }
    });
    const y = TOP + h + 0.2;
    explain(s, X0, y, CW, BOTTOM - y, [
      ["진행 상황", "서비스 화면을 데스크톱 프로그램(EXE) 프로토타입으로 구현했습니다. 실시간 감시, 경보 발생 시 원인 분석, 결과 확인 및 승인까지 동작을 확인했습니다."],
      ["실시간 감시", "저장된 지표 데이터를 시간 순으로 재생해 서비스별 변화를 확인하고, 이상 감지 시 RCA 분석과 결과 검토까지 이어지도록 구현했습니다."],
      ["최종보고서", "발표 자료와 동일하게 시스템 구조, 실험 결과, 서비스 화면 순서로 작성하고 세부 실험은 뒤에 추가할 예정입니다."],
      ["최종 목표", "최종 심사에서는 새로운 장애 데이터를 입력해 이상 감지부터 원인 분석, 근거 확인 및 승인까지 이어지는 전체 과정을 프로그램으로 시연할 계획입니다."],
    ], 14);
  }
  s.addNotes("서비스 화면을 설치 없이 실행할 수 있는 데스크톱 프로그램(EXE) 프로토타입으로 구현했습니다. 저장된 지표 데이터를 재생해 서비스별 변화를 확인하고, 이상 감지 시 원인 분석과 승인까지 이어지는 과정을 확인했습니다. 이후 최종보고서를 작성하고, 심사에서는 새로운 장애 데이터를 이용해 전체 분석 과정을 직접 시연하겠습니다.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  await setKoreanFont(OUT, THEME.bodyFontFace);
  console.log(`wrote ${OUT}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
