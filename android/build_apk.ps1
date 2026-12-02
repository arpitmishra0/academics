# Builds StudentPortal-demo.apk from ..\student_portal.html without Gradle.
# Needs: D:\AndroidTools\jdk17 and D:\AndroidTools\sdk (build-tools 34.0.0, platforms android-34).
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File build_apk.ps1
$ErrorActionPreference = 'Stop'
$here  = $PSScriptRoot
$jdk   = 'D:\AndroidTools\jdk17\bin'
$bt    = 'D:\AndroidTools\sdk\build-tools\34.0.0'
$jar   = 'D:\AndroidTools\sdk\platforms\android-34\android.jar'
$env:JAVA_HOME = 'D:\AndroidTools\jdk17'
$b     = Join-Path $here 'build'
$ver   = 7; $verName = '1.6-demo'

if (Test-Path $b) { Remove-Item $b -Recurse -Force }
New-Item -ItemType Directory -Force "$b\gen","$b\obj","$b\dex","$b\assets\www" | Out-Null

# 1. Page -> assets
python (Join-Path $here 'wrap_html.py') (Join-Path $here '..\student_portal.html') "$b\assets\www\index.html"

# 2. Resources
& "$bt\aapt2.exe" compile --dir "$here\res" -o "$b\res.zip"
# Assets are NOT passed to aapt2 (-A): on Windows it stores them as "assets/www\index.html" (backslash),
# which Android cannot find ("Webpage not available"). They are added with jar below, which writes "/".
& "$bt\aapt2.exe" link -o "$b\base.apk" -I $jar --manifest "$here\AndroidManifest.xml" `
    --java "$b\gen" --min-sdk-version 26 --target-sdk-version 34 --version-code $ver --version-name $verName "$b\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 link failed' }

# 3. Java -> dex
$srcs = Get-ChildItem "$here\src","$b\gen" -Recurse -Filter *.java | ForEach-Object FullName
& "$jdk\javac.exe" -nowarn -source 8 -target 8 -bootclasspath $jar -d "$b\obj" $srcs
if ($LASTEXITCODE) { throw 'javac failed' }
$classes = Get-ChildItem "$b\obj" -Recurse -Filter *.class | ForEach-Object FullName
& "$bt\d8.bat" --release --lib $jar --min-api 26 --output "$b\dex" $classes
if ($LASTEXITCODE) { throw 'd8 failed' }
& "$jdk\jar.exe" uf "$b\base.apk" -C "$b\dex" classes.dex
& "$jdk\jar.exe" uf "$b\base.apk" -C "$b" assets/www/index.html
$entries = & "$jdk\jar.exe" tf "$b\base.apk"
if ($entries -notcontains 'assets/www/index.html' -or ($entries | Where-Object { $_ -like '*\*' })) {
    throw "APK entry names are wrong (need assets/www/index.html with forward slashes): $($entries -join ', ')"
}
# 4. Align + sign (demo key, kept next to this script)
& "$bt\zipalign.exe" -f -p 4 "$b\base.apk" "$b\aligned.apk"
$ks = Join-Path $here 'demo-release.jks'
if (-not (Test-Path $ks)) {
    & "$jdk\keytool.exe" -genkeypair -keystore $ks -alias demo -keyalg RSA -keysize 2048 -validity 10000 `
        -storepass studentdemo -keypass studentdemo -dname 'CN=Student Portal Demo, O=Demo, C=IN'
}
$out = Join-Path $here 'StudentPortal-demo.apk'
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:studentdemo --key-pass pass:studentdemo --out $out "$b\aligned.apk"
& "$bt\apksigner.bat" verify --print-certs $out | Select-Object -First 1
Get-Item $out | Select-Object Name, Length
