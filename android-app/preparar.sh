#!/usr/bin/env bash
# Prepara el proyecto de Android (lo usa .github/workflows/android.yml): crea la carpeta android con Capacitor y
# le añade permisos, icono de la notificación, textos, iconos de la app y el número de versión.
set -euo pipefail
cd "$(dirname "$0")"
VER="${1:-1}"
npx cap add android
npx cap sync android
M=android/app/src/main/AndroidManifest.xml
PERM='    <uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <uses-permission android:name="android.permission.WAKE_LOCK" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />'
grep -q ACCESS_FINE_LOCATION "$M" || sed -i "s#</manifest>#$PERM\n</manifest>#" "$M"
cp res/drawable/ic_tracking.xml android/app/src/main/res/drawable/
S=android/app/src/main/res/values/strings.xml
sed -i 's#</resources>#    <string name="capacitor_background_geolocation_notification_channel_name">Grabación de actividades</string>\n    <string name="capacitor_background_geolocation_notification_icon">drawable/ic_tracking</string>\n    <string name="capacitor_background_geolocation_notification_color">\#2f9bff</string>\n</resources>#' "$S"
# Iconos de la app: los del panel (icons/icon-512.png), en cada tamaño; sin el icono adaptable de Capacitor.
rm -rf android/app/src/main/res/mipmap-anydpi-v26
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  n=${d%%:*}; px=${d##*:}
  for f in ic_launcher ic_launcher_round ic_launcher_foreground; do
    convert ../icons/icon-512.png -resize ${px}x${px} "android/app/src/main/res/mipmap-$n/$f.png"
  done
done
G=android/app/build.gradle
sed -i -E "s/versionCode [0-9]+/versionCode $VER/; s/versionName \"[^\"]*\"/versionName \"1.$VER\"/" "$G"
