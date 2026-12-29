import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.kotlin.android)
}

// The upload key is handed over by the environment, as in android-native/RELEASING.md: all four or none.
val signing = listOf(
  "MERRYMEN_ANDROID_KEYSTORE",
  "MERRYMEN_ANDROID_STORE_PASSWORD",
  "MERRYMEN_ANDROID_KEY_ALIAS",
  "MERRYMEN_ANDROID_KEY_PASSWORD",
).map { providers.environmentVariable(it).orNull }
val hasSigning = signing.any { it != null }
require(!hasSigning || signing.all { !it.isNullOrBlank() }) {
  "Android signing is incomplete. Supply all four MERRYMEN_ANDROID signing environment variables, or unset all four."
}

// -Pmerrymen.tryout=/a/folder: the finished pages a try-out carries inside.
val pages = providers.gradleProperty("merrymen.tryout").orNull?.let { file(it) }

android {
  namespace = "dev.merrymen.app"
  compileSdk = 36

  defaultConfig {
    applicationId = "dev.merrymen.app"
    minSdk = 26
    targetSdk = 36
    versionCode = 100
    versionName = "1.0.0"
    buildConfigField("String", "ORIGIN", "\"https://app.merrymen.dev\"")
    buildConfigField("boolean", "TRYOUT", "false")
  }

  signingConfigs {
    if (hasSigning) create("upload") {
      storeFile = file(signing[0]!!)
      storePassword = signing[1]
      keyAlias = signing[2]
      keyPassword = signing[3]
    }
  }

  buildTypes {
    debug { applicationIdSuffix = ".debug" }
    release {
      if (hasSigning) signingConfig = signingConfigs.getByName("upload")
      isMinifyEnabled = true
      isShrinkResources = true
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
    }
    create("tryout") {
      applicationIdSuffix = ".tryout"
      signingConfig = signingConfigs.getByName("debug")
      // A name that Android keeps for pages out of an app: nothing answers there on the internet.
      buildConfigField("String", "ORIGIN", "\"https://appassets.androidplatform.net\"")
      buildConfigField("boolean", "TRYOUT", "true")
    }
  }
  pages?.let { sourceSets.getByName("tryout").assets.srcDir(it) }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  buildFeatures { buildConfig = true }
}

kotlin { compilerOptions { jvmTarget.set(JvmTarget.JVM_17) } }

val checkRelease by tasks.registering {
  description = "A release is signed with the upload key or not made at all."
  doLast {
    check(hasSigning) { "Release packaging requires all four MERRYMEN_ANDROID signing environment variables. See android-native/RELEASING.md." }
    check(file(signing[0]!!).canRead()) { "MERRYMEN_ANDROID_KEYSTORE must point to a readable upload keystore file." }
  }
}
tasks.matching { it.name in setOf("packageRelease", "packageReleaseBundle", "signReleaseBundle", "bundleRelease", "assembleRelease", "installRelease") }
  .configureEach { dependsOn(checkRelease) }

val checkPages by tasks.registering {
  description = "A try-out without pages would be an empty screen."
  doLast { check(pages?.resolve("index.html")?.isFile == true) { "Name the folder of finished pages: -Pmerrymen.tryout=/path/to/folder" } }
}
tasks.matching { it.name == "preTryoutBuild" }.configureEach { dependsOn(checkPages) }

dependencies {
  implementation(libs.core)
  implementation(libs.activity)
  implementation(libs.fragment)
  implementation(libs.webkit)
  implementation(libs.splashscreen)
  implementation(libs.biometric)
  implementation(libs.browser)
  testImplementation(libs.junit)
  testImplementation(libs.json)
}
