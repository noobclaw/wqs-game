plugins {
    id("com.android.application") version "8.9.2"
    id("org.jetbrains.kotlin.android") version "2.1.20"
}
android {
    namespace = "com.wqs.sanddrift"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.wqs.sanddrift"
        minSdk = 26
        targetSdk = 35
        versionCode = 3
        versionName = "2.0"
    }
    signingConfigs {
        val keystorePath = System.getenv("GP_UPLOAD_KEYSTORE_PATH")
        if (!keystorePath.isNullOrBlank()) {
            create("release") {
                storeFile = file(keystorePath)
                storeType = "PKCS12"
                storePassword = System.getenv("GP_UPLOAD_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("GP_UPLOAD_KEY_ALIAS")
                keyPassword = System.getenv("GP_UPLOAD_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions { unitTests.isIncludeAndroidResources = true }
}
kotlin { jvmToolchain(17) }
dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("com.android.billingclient:billing:7.1.1")
    implementation("com.google.android.play:review:2.0.2")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}
