# Builds AcademicsApp-demo.apk from ..\app\academics_app.html (the combined app) without Gradle.
# Same package and demo key as the old Student Portal APK, so it installs as an update over it.
# Needs: D:\AndroidTools\jdk17 and D:\AndroidTools\sdk (build-tools 34.0.0, platforms android-34).
# Run:  powershell -ExecutionPolicy Bypass -File build_app_apk.ps1
$ErrorActionPreference = 'Stop'
$here  = $PSScriptRoot
$root  = Split-Path $here -Parent
$jdk   = 'D:\AndroidTools\jdk17\bin'
$bt    = 'D:\AndroidTools\sdk\build-tools\34.0.0'
$jar   = 'D:\AndroidTools\sdk\platforms\android-34\android.jar'
$env:JAVA_HOME = 'D:\AndroidTools\jdk17'
$b     = Join-Path $here 'build_app'
$ver   = 9; $verName = '2.1-demo'

if (Test-Path $b) { Remove-Item $b -Recurse -Force }
New-Item -ItemType Directory -Force "$b\gen","$b\obj","$b\dex","$b\assets\www","$b\res" | Out-Null

# 1. Page -> assets (OMR checking was removed from the app on 2026-11-24)
Copy-Item "$root\app\academics_app.html" "$b\assets\www\index.html"

# 2. Resources (copy, with the new app name)
Copy-Item "$here\res\*" "$b\res" -Recurse
$sx = "$b\res\values\strings.xml"
(Get-Content $sx -Raw).Replace('>Student Portal<', '>Academics<') | Set-Content $sx -Encoding UTF8
& "$bt\aapt2.exe" compile --dir "$b\res" -o "$b\res.zip"
& "$bt\aapt2.exe" link -o "$b\base.apk" -I $jar --manifest "$here\AndroidManifest.xml" `
    --java "$b\gen" --min-sdk-version 26 --target-sdk-version 34 --version-code $ver --version-name $verName "$b\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 link failed' }

# 3. Java -> dex (same WebView shell as before)
$srcs = Get-ChildItem "$here\src","$b\gen" -Recurse -Filter *.java | ForEach-Object FullName
& "$jdk\javac.exe" -nowarn -source 8 -target 8 -bootclasspath $jar -d "$b\obj" $srcs
if ($LASTEXITCODE) { throw 'javac failed' }
$classes = Get-ChildItem "$b\obj" -Recurse -Filter *.class | ForEach-Object FullName
& "$bt\d8.bat" --release --lib $jar --min-api 26 --output "$b\dex" $classes
if ($LASTEXITCODE) { throw 'd8 failed' }
& "$jdk\jar.exe" uf "$b\base.apk" -C "$b\dex" classes.dex
# assets added with jar (forward slashes), not aapt2
& "$jdk\jar.exe" uf "$b\base.apk" -C "$b" assets/www/index.html
$entries = & "$jdk\jar.exe" tf "$b\base.apk"
foreach ($n in 'assets/www/index.html') {
    if ($entries -notcontains $n) { throw "missing $n in the APK" }
}
if ($entries | Where-Object { $_ -like '*\*' }) { throw 'APK entry names contain backslashes' }

# 4. Align + sign with the same demo key
& "$bt\zipalign.exe" -f -p 4 "$b\base.apk" "$b\aligned.apk"
$ks = Join-Path $here 'demo-release.jks'
$out = Join-Path $here 'AcademicsApp-demo.apk'
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:studentdemo --key-pass pass:studentdemo --out $out "$b\aligned.apk"
& "$bt\apksigner.bat" verify $out
if ($LASTEXITCODE) { throw 'apksigner verify failed' }
Get-Item $out | Select-Object Name, Length

