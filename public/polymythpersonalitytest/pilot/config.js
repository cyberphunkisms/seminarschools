/* Where "Send my responses" delivers a taker's answers. Fill in one line and upload the site again.

   collectUrl    An address that accepts a JSON POST, for example a form service endpoint. The site sends the same file
                 a taker downloads with "Download JSON", so verification/calibrate.py reads both.
   collectEmail  An inbox. The site downloads the taker's file and opens an email draft addressed here, ready for the
                 file to be attached.

   With both left empty the send button stays hidden and takers can still download their file. */
globalThis.SITE_CONFIG = {
  collectUrl: "",
  collectEmail: "",
};
