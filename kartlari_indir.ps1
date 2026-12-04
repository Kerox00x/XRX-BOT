
$ErrorActionPreference = "Stop"

$klasor = Join-Path $PSScriptRoot "cards"
New-Item -ItemType Directory -Force -Path $klasor | Out-Null

$semboller = @("S", "H", "D", "C")
$degerler = @("A", "2", "3", "4", "5", "6", "7", "8", "9", "0", "J", "Q", "K")

foreach ($sembol in $semboller) {
    foreach ($deger in $degerler) {
        $ad = "$deger$sembol.png"
        $url = "https://deckofcardsapi.com/static/img/$ad"
        $hedef = Join-Path $klasor $ad

        Invoke-WebRequest -Uri $url -OutFile $hedef
        Write-Host "İndirildi: $ad"
    }
}

Invoke-WebRequest `
    -Uri "https://deckofcardsapi.com/static/img/back.png" `
    -OutFile (Join-Path $klasor "back.png")

Write-Host "52 kart ve arka yüz indirildi!"
