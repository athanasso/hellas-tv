const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

function withAndroidAuto(config) {
  // 1. AndroidManifest.xml
  config = withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const mainApplication = manifest.application[0];

    // Ensure automotive features
    if (!manifest['uses-feature']) {
      manifest['uses-feature'] = [];
    }
    const hasAutoFeature = manifest['uses-feature'].some(
      (f) => f.$['android:name'] === 'android.hardware.type.automotive'
    );
    if (!hasAutoFeature) {
      manifest['uses-feature'].push({
        $: {
          'android:name': 'android.hardware.type.automotive',
          'android:required': 'false',
        },
      });
    }

    // Ensure audio & foreground service permissions
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }
    const permissions = [
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
      'android.permission.WAKE_LOCK',
      'androidx.car.app.NAVIGATION_TEMPLATES',
      'androidx.car.app.ACCESS_SURFACE',
    ];
    for (const perm of permissions) {
      const hasPerm = manifest['uses-permission'].some(
        (p) => p.$['android:name'] === perm
      );
      if (!hasPerm) {
        manifest['uses-permission'].push({
          $: { 'android:name': perm },
        });
      }
    }

    // Ensure automotive meta-data
    if (!mainApplication['meta-data']) {
      mainApplication['meta-data'] = [];
    }

    const hasCarApp = mainApplication['meta-data'].some(
      (m) => m.$['android:name'] === 'com.google.android.gms.car.application'
    );
    if (!hasCarApp) {
      mainApplication['meta-data'].push({
        $: {
          'android:name': 'com.google.android.gms.car.application',
          'android:resource': '@xml/automotive_app_desc',
        },
      });
    }

    const hasMinApi = mainApplication['meta-data'].some(
      (m) => m.$['android:name'] === 'androidx.car.app.minCarApiLevel'
    );
    if (!hasMinApi) {
      mainApplication['meta-data'].push({
        $: {
          'android:name': 'androidx.car.app.minCarApiLevel',
          'android:value': '1',
        },
      });
    }

    // Ensure Google Mobile Ads meta-data fallback
    const hasAdMob = mainApplication['meta-data'].some(
      (m) => m.$['android:name'] === 'com.google.android.gms.ads.APPLICATION_ID'
    );
    if (!hasAdMob) {
      mainApplication['meta-data'].push({
        $: {
          'android:name': 'com.google.android.gms.ads.APPLICATION_ID',
          'android:value': 'ca-app-pub-7276304756319433~9974665079',
          'tools:replace': 'android:value',
        },
      });
    }

    // Ensure usesCleartextTraffic for audio streams & redirects
    mainApplication.$['android:usesCleartextTraffic'] = 'true';

    // Ensure MediaBrowserService (native Android Auto audio service)
    const mediaServiceName = 'com.athanasso.hellascyprustvradio.car.GreekTvMediaBrowserService';
    let mediaService = mainApplication.service ? mainApplication.service.find(
      (s) => s.$['android:name'] === mediaServiceName
    ) : null;
    if (!mediaService) {
      if (!mainApplication.service) mainApplication.service = [];
      mediaService = {
        $: {
          'android:name': mediaServiceName,
          'android:exported': 'true',
          'android:foregroundServiceType': 'mediaPlayback',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.media.browse.MediaBrowserService',
                },
              },
            ],
          },
        ],
      };
      mainApplication.service.push(mediaService);
    } else {
      mediaService.$['android:foregroundServiceType'] = 'mediaPlayback';
    }

    // Ensure CarAppService
    if (!mainApplication.service) {
      mainApplication.service = [];
    }
    const serviceName = 'com.athanasso.hellascyprustvradio.car.GreekTvCarAppService';
    const hasService = mainApplication.service.some(
      (s) => s.$['android:name'] === serviceName
    );
    if (!hasService) {
      mainApplication.service.push({
        $: {
          'android:name': serviceName,
          'android:exported': 'true',
          'android:foregroundServiceType': 'mediaPlayback',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'androidx.car.app.CarAppService',
                },
              },
            ],
            category: [
              {
                $: {
                  'android:name': 'androidx.car.app.category.POI',
                },
              },
              {
                $: {
                  'android:name': 'androidx.car.app.category.NAVIGATION',
                },
              },
            ],
          },
        ],
      });
    }

    return config;
  });

  // 2. build.gradle
  config = withAppBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes('androidx.car.app:app')) {
      config.modResults.contents = config.modResults.contents.replace(
        /dependencies\s*\{/,
        `dependencies {\n    // Android Auto - Android for Cars App Library\n    implementation("androidx.car.app:app:1.4.0")\n    implementation("androidx.media:media:1.7.0")\n    implementation("androidx.media3:media3-exoplayer:1.9.0")\n    implementation("androidx.media3:media3-exoplayer-hls:1.9.0")\n`
      );
    } else if (!config.modResults.contents.includes('androidx.media3:media3-exoplayer')) {
      config.modResults.contents = config.modResults.contents.replace(
        /implementation\("androidx\.media:media:1\.7\.0"\)/,
        `implementation("androidx.media:media:1.7.0")\n    implementation("androidx.media3:media3-exoplayer:1.9.0")\n    implementation("androidx.media3:media3-exoplayer-hls:1.9.0")`
      );
    }
    return config;
  });

  // 3. Dangerous mod to ensure native assets, XML descriptor, and Kotlin files survive clean prebuild
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const platformRoot = config.modRequest.platformProjectRoot;
      const projectRoot = config.modRequest.projectRoot;

      // Ensure res/xml/automotive_app_desc.xml
      const resDir = path.join(platformRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(resDir, { recursive: true });
      const xmlPath = path.join(resDir, 'automotive_app_desc.xml');
      fs.writeFileSync(
        xmlPath,
        `<?xml version="1.0" encoding="utf-8"?>\n<automotiveApp>\n    <uses name="media" />\n</automotiveApp>\n`,
        'utf8'
      );

      // Ensure bundled stations & TV audio in assets
      const assetsDir = path.join(platformRoot, 'app', 'src', 'main', 'assets');
      fs.mkdirSync(assetsDir, { recursive: true });

      const assetFiles = ['car_radio_stations.json', 'car_tv_channels.json'];
      for (const f of assetFiles) {
        const srcAsset = path.join(projectRoot, 'assets', 'data', f);
        const targetAsset = path.join(assetsDir, f);
        if (fs.existsSync(srcAsset)) {
          fs.copyFileSync(srcAsset, targetAsset);
        }
      }

      // Copy Kotlin source files into car package directory
      const carPkgDir = path.join(
        platformRoot,
        'app',
        'src',
        'main',
        'java',
        'com',
        'athanasso',
        'hellascyprustvradio',
        'car'
      );
      fs.mkdirSync(carPkgDir, { recursive: true });

      const srcKotlinDir = path.join(projectRoot, 'plugins', 'android-auto-src');
      if (fs.existsSync(srcKotlinDir)) {
        const files = fs.readdirSync(srcKotlinDir);
        for (const file of files) {
          if (file.endsWith('.kt')) {
            fs.copyFileSync(path.join(srcKotlinDir, file), path.join(carPkgDir, file));
          }
        }
      }

      return config;
    },
  ]);

  return config;
}

module.exports = withAndroidAuto;
