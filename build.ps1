$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$net = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$meta = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\UnionMetadata\10.*\Windows.winmd' | Sort-Object FullName | Select-Object -Last 1
if (!$meta) {throw "Install Windows 10 or 11 SDK first."}
$encoding = New-Object System.Text.UTF8Encoding($false)
$html = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot 'src\index.html'))
$files = @{CSS='style.css';ART='scene.js';SAMPLE='sample.js';JS='ui.js'}
foreach($tag in $files.Keys) {
    $code = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot ('src\'+$files[$tag])))
    $html = $html.Replace("/*$tag*/",$code)
}
New-Item -Type Directory -Path 'build' -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot 'build\page.html'),$html,$encoding)
Expand-Archive -LiteralPath 'native.zip' -DestinationPath 'build\libs' -Force
$options = @('/nologo','/r:System.Net.Http.dll','/r:System.Security.dll','/target:winexe','/platform:x64','/codepage:65001','/optimize+','/win32icon:logo.ico','/resource:native.zip,native.zip','/resource:build\page.html,page.html','/out:build\Shiwen.exe','/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll','/r:System.Xml.Linq.dll','/r:System.Web.Extensions.dll','/r:System.Runtime.dll','/r:System.Runtime.WindowsRuntime.dll','/r:System.Runtime.InteropServices.WindowsRuntime.dll','/r:build\libs\Microsoft.Web.WebView2.Core.dll','/r:build\libs\Microsoft.Web.WebView2.WinForms.dll',('/r:'+$meta.FullName))
& $net @options 'src\Main.cs' 'src\Api.cs' 'src\Reading.cs' 'src\Translator.cs'
if($LASTEXITCODE -ne 0){throw 'Build failed.'}
Get-Item 'build\Shiwen.exe' | Select-Object FullName,Length

