plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
val keyPath = System.getenv("GP_UPLOAD_KEYSTORE_PATH")
android {
    namespace = "com.wqs.oakpegs"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.wqs.oakpegs"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0"
    }
    signingConfigs {
        create("gpCompany") { // GP-公司
            if (!keyPath.isNullOrBlank()) {
                storeFile = file(requireNotNull(keyPath))
                storeType = "PKCS12"
                storePassword = System.getenv("GP_UPLOAD_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("GP_UPLOAD_KEY_ALIAS")
                keyPassword = System.getenv("GP_UPLOAD_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("release") { signingConfig = signingConfigs.getByName("gpCompany") }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions.unitTests.isIncludeAndroidResources = true
}
kotlin {
    jvmToolchain(17)
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}
dependencies {
    implementation("androidx.activity:activity:1.10.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core:1.15.0")
    implementation("com.android.billingclient:billing-ktx:8.3.0")
    implementation("com.google.android.play:review:2.0.2")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
}
