plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.google.gms.google-services")
}

android {
    namespace = "com.projectedith.alert"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.projectedith.alert"
        minSdk = 26
        targetSdk = 35
        // The release workflow passes both, so every published build is newer than the last.
        versionCode = (project.findProperty("edith.versionCode") as String?)?.toInt() ?: 2
        versionName = (project.findProperty("edith.versionName") as String?) ?: "dev"
        // The sender website, for the direct link (set in gradle.properties).
        buildConfigField("String", "SERVER_URL", "\"${project.findProperty("edith.serverUrl") ?: ""}\"")
        // Where the app looks for updates (version.json published next to the APK).
        buildConfigField("String", "UPDATE_URL", "\"${project.findProperty("edith.updateUrl") ?: ""}\"")
    }

    buildFeatures {
        buildConfig = true
    }

    // The permanent key lives in GitHub Secrets and only the release workflow has it.
    // Without it a release build comes out unsigned, which no phone will install.
    val signingFile = System.getenv("EDITH_SIGNING_KEYSTORE")?.let { file(it) }?.takeIf { it.exists() }
    signingConfigs {
        if (signingFile != null) {
            create("permanent") {
                storeFile = signingFile
                storeType = "PKCS12"
                storePassword = System.getenv("EDITH_SIGNING_PASSWORD")
                keyAlias = "edith"
                keyPassword = System.getenv("EDITH_SIGNING_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (signingFile != null) signingConfig = signingConfigs.getByName("permanent")
        }
    }
    testOptions {
        unitTests.isIncludeAndroidResources = true // Robolectric runs the real services and screens
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
    testImplementation("com.squareup.okhttp3:mockwebserver:4.12.0")
}
