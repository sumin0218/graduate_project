# build_26fix.js가 만든 final_26fix_raw.pptx를 PowerPoint로 열어
#   1) 글꼴(Pretendard)을 포함해 presentation/final/최종발표_심사용_26장_수정.pptx 로 저장하고
#   2) 같은 내용을 presentation/final/최종발표_심사용_26장_수정.pdf 로 내보낸다.
# 실행: powershell -NoProfile -ExecutionPolicy Bypass -File presentation/builders/finish_26fix.ps1
# 결과 파일은 표지에 발표자 사진이 있어 저장소에 올리지 않는다(.gitignore). 공개판은 finish_public.ps1.
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$raw = Join-Path $root "presentation\final\build\final_26fix_raw.pptx"
$pptx = Join-Path $root "presentation\final\최종발표_심사용_26장_수정.pptx"
$pdf = Join-Path $root "presentation\final\최종발표_심사용_26장_수정.pdf"

$app = New-Object -ComObject PowerPoint.Application
try {
    $deck = $app.Presentations.Open($raw, $true, $false, $false)   # 읽기 전용, 창 없이
    $deck.SaveAs($pptx, 24, -1)      # ppSaveAsOpenXMLPresentation, 글꼴 포함(EmbedTrueTypeFonts)
    $deck.SaveAs($pdf, 32)           # ppSaveAsPDF
    Write-Output ("slides " + $deck.Slides.Count)
    $deck.Close()
} finally {
    $app.Quit()
}
Write-Output "done"
