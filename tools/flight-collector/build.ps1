param(
    [string]$Sdk = 'C:\MSFS SDK',
    [string]$OutDirectory = (Join-Path ([System.IO.Path]::GetTempPath()) 'denis-aviation-simconnect')
)

$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$library = Join-Path $Sdk 'SimConnect SDK\lib\managed\Microsoft.FlightSimulator.SimConnect.dll'
$native = Join-Path $Sdk 'SimConnect SDK\lib\SimConnect.dll'
$source = Join-Path $PSScriptRoot 'SimReader.cs'
foreach ($file in @($compiler, $library, $native)) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Required MSFS SDK or Windows compiler file is missing: $file" }
}

$target = [System.IO.Directory]::CreateDirectory($OutDirectory).FullName
$output = Join-Path $target 'DenisAviation.SimReader.exe'
& $compiler /nologo /target:exe /platform:x64 "/out:$output" "/r:$library" /r:System.Windows.Forms.dll $source
if ($LASTEXITCODE -ne 0) { throw 'SimConnect reader compilation failed.' }
Copy-Item -LiteralPath $library,$native -Destination $target
Write-Output $output
