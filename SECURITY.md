# Reporting security issues

Please use [GitHub's private vulnerability reporting form](https://github.com/nexus-scholar/naffidh/security/advisories/new) for issues involving unsafe project imports, unintended file access, or exposure of saved work. Include the Naffidh version, operating system, browser or desktop edition, and the smallest example that demonstrates the issue. Replace student data with fictional values before sharing a file or screenshot.

Use [public issues](https://github.com/nexus-scholar/naffidh/issues) for ordinary bugs and feature requests.

## Using the preview

- Obtain packages from [nexus-scholar/naffidh releases](https://github.com/nexus-scholar/naffidh/releases). On Windows, use `Get-FileHash -Algorithm SHA256 .\filename` and compare the result with the release's `SHA256SUMS`. On Linux, download all three files and the manifest into one folder and run `sha256sum -c SHA256SUMS`.
- The Windows preview is unsigned. A checksum can detect a changed download; it does not establish a verified Windows publisher. Use the portable browser edition if your device requires signed applications.
- Naffidh stores projects in the local browser or WebView2 profile. Shared computer mode disables new local saves and hides the list. Anyone using that profile can switch it off. Use separate operating system accounts or browser profiles to keep students' work private.
- A `.flow` file contains the project, including literal text. Check its contents before publishing or sharing it.
