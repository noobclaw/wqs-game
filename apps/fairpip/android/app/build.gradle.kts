import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.wqs.fairpip"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.wqs.fairpip"
        minSdk = 26
        targetSdk = 35
        versionCode = System.getenv("BUILD_NUMBER")?.toInt() ?: 1
        versionName = "1.0.0"
    }
    signingConfigs {
        create("GP-公司") {
            System.getenv("UPLOAD_FILE")?.let { storeFile = file(it) }
            storePassword = System.getenv("GP_UPLOAD_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("GP_UPLOAD_KEY_ALIAS")
            keyPassword = System.getenv("GP_UPLOAD_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("GP-公司")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions { unitTests.isIncludeAndroidResources = true }
}
kotlin {
    jvmToolchain(17)
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}
dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.android.billingclient:billing-ktx:8.3.0")
    implementation("com.google.android.play:review:2.0.2")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}
