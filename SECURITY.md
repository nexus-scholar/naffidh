# Reporting security issues

Please use [GitHub's private vulnerability reporting form](https://github.com/nexus-scholar/naffidh/security/advisories/new) for issues involving unsafe project imports, unintended file access, or exposure of saved work. Include the Naffidh version, operating system, browser or desktop edition, and the smallest example that demonstrates the issue. Replace student data with fictional values before sharing a file or screenshot.

Use [public issues](https://github.com/nexus-scholar/naffidh/issues) for ordinary bugs and feature requests.

## Using the preview

- Obtain packages from [nexus-scholar/naffidh releases](https://github.com/nexus-scholar/naffidh/releases). On Windows, use `Get-FileHash -Algorithm SHA256 .\filename` and compare the result with the release's `SHA256SUMS`. On Linux, download the files and the corresponding manifest into one folder and run `sha256sum -c SHA256SUMS`.
- The Windows preview is unsigned. A checksum can detect a changed download; it does not establish a verified Windows publisher. Use the portable browser edition if your device requires signed applications.
- Naffidh stores projects in the local browser or app profile. Shared computer mode disables new local saves and hides the list. Anyone using that profile can switch it off. Use separate operating system accounts or browser profiles to keep students' work private.
- A `.flow` file contains the project, including literal text. Check its contents before publishing or sharing it.

## Android release signing

The Android package ID is `io.github.nexusscholar.naffidh`. Official GitHub APKs are signed outside CI. The SHA-256 fingerprint of the signing certificate is:

```text
2E:F1:C6:40:1E:21:BB:F2:1F:B4:81:CF:EB:2B:69:31:19:9A:E3:3C:BE:89:C0:B5:6B:92:C9:7E:C5:0C:0C:42
```

With Android Build Tools, run `apksigner verify --verbose --print-certs naffidh-0.1.0-android-arm64.apk` and compare the signer certificate SHA-256 digest with the fingerprint above (ignore case and colons). The file checksum in `SHA256SUMS` changes between releases. Keep Play Protect on and allow any recommended scan. Stop if the signature fails, the signer differs or the device reports a threat.
