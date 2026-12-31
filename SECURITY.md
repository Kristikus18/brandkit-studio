# Security

Report vulnerabilities privately through **Security > Report a vulnerability** on GitHub. Please do not open a public issue.

BrandKit Studio has no server and makes no network requests. Its content security policy blocks them. Projects stay in the browser's local storage and in the files you save.

Project files are treated as untrusted: every value is checked against an allowlist or a range, colours must be hex values, and names are escaped in SVG and CSS.
