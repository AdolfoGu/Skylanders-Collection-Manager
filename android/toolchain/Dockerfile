FROM rust:1-bookworm
ENV ANDROID_HOME=/opt/android-sdk ANDROID_SDK_ROOT=/opt/android-sdk ANDROID_NDK_HOME=/opt/android-sdk/ndk/28.2.13676358
ENV JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
ENV PATH=/opt/gradle/gradle-8.11.1/bin:/opt/android-sdk/cmdline-tools/latest/bin:/opt/android-sdk/build-tools/35.0.0:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends openjdk-17-jdk-headless curl unzip zip python3 nodejs ca-certificates && rm -rf /var/lib/apt/lists/*
ARG ACEPTAR_LICENCIAS=no
RUN test "$ACEPTAR_LICENCIAS" = si
RUN mkdir -p "$ANDROID_HOME/cmdline-tools" /opt/gradle && \
    curl --fail --location --retry 3 https://dl.google.com/android/repository/commandlinetools-linux-15859902_latest.zip -o /tmp/sdk.zip && \
    echo '4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583  /tmp/sdk.zip' | sha256sum -c - && \
    unzip -q /tmp/sdk.zip -d "$ANDROID_HOME/cmdline-tools" && \
    mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest" && rm /tmp/sdk.zip && \
    curl --fail --location --retry 3 https://services.gradle.org/distributions/gradle-8.11.1-bin.zip -o /tmp/gradle.zip && \
    echo 'f397b287023acdba1e9f6fc5ea72d22dd63669d59ed4a289a29b1a76eee151c6  /tmp/gradle.zip' | sha256sum -c - && \
    unzip -q /tmp/gradle.zip -d /opt/gradle && rm /tmp/gradle.zip
RUN yes | sdkmanager --sdk_root="$ANDROID_HOME" --licenses && \
    sdkmanager --sdk_root="$ANDROID_HOME" "platforms;android-35" "build-tools;35.0.0" "ndk;28.2.13676358" && \
    test -x "$ANDROID_HOME/build-tools/35.0.0/apksigner"
RUN rustup target add aarch64-linux-android x86_64-linux-android && \
    cargo install cargo-ndk --version 4.1.2 --locked
WORKDIR /work
