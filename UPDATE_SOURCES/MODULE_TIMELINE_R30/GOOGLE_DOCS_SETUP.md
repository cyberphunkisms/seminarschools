# Save lesson notes to Google Docs

PDF, Word and copy remain available. The direct export option appears on the approved origin after the owner configures Google authorization. A learner chooses the export, reads the consent notice, then chooses the account and grants file permission. The browser submits the current export content directly to Google Drive and links to the new Google Doc. The access token stays in the request flow and is never written to lesson storage. No sharing permission is created.

## Enable on the existing protected site

1. In the site's Google Cloud project, enable Google Drive API. Configure the web OAuth application and its consent screen for the intended audience. Register the exact published site origin in Authorized JavaScript origins and use `https://www.googleapis.com/auth/drive.file` as the app's file scope.
2. Set `MODULES_GOOGLE_DOCS_CLIENT_ID` and `MODULES_GOOGLE_DOCS_ORIGIN` in the existing Netlify project's Functions scope. The origin must be the exact HTTPS origin, without a trailing slash or a pathname. The browser client ID is public configuration. Keep the client secret out of the release and out of the browser.
3. Install or reseal the protected module bundle through its existing installer before deploying. The optional configuration endpoint uses the existing module session. Anonymous visitors still see the gate. The export control stays hidden if the settings are missing or if the origin differs.
4. Test with a site-authorized Google account and invented notes. Confirm the consent screen, successful Doc opening and unchanged copy, Word and PDF exports. Close the consent prompt without allowing access and confirm no document is created.

Apply the source changes with `node scripts/apply-google-docs.mjs /path/to/module-work`. Regenerate the module package's existing CONTENT_SHA256.json after installing. Treat both the handler and encrypted module bundle as one release. The feature has been tested with simulated Google responses. A production Google client ID and an authorized account were unavailable for live end-to-end verification.

[Google authorization setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) · [Google token flow](https://developers.google.com/identity/oauth2/web/guides/use-token-model) · [Drive uploads and native format conversion](https://developers.google.com/workspace/drive/api/guides/manage-uploads) · [Drive file creation](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/create)
