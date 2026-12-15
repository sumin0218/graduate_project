# 공개 저장소용 발표 PDF를 만든다 (표지에 발표자 사진 없음, 발표자 노트 없음).
# 먼저: DECK_PUBLIC=1 node presentation/builders/build_scriptfix.js → presentation/final/build/final_public_raw.pptx
# 실행: powershell -NoProfile -ExecutionPolicy Bypass -File presentation/builders/finish_public.ps1
# 결과: presentation/final/최종발표.pdf (내용은 최종발표_심사용_문구대본수정과 같고 사진만 없다)
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$raw = Join-Path $root "presentation\final\build\final_public_raw.pptx"
$pdf = Join-Path $root "presentation\final\최종발표.pdf"

$app = New-Object -ComObject PowerPoint.Application
try {
    $deck = $app.Presentations.Open($raw, $true, $false, $false)   # 읽기 전용, 창 없이
    $deck.SaveAs($pdf, 32)           # ppSaveAsPDF
    Write-Output ("slides " + $deck.Slides.Count)
    $deck.Close()
} finally {
    $app.Quit()
}
Write-Output "done"
