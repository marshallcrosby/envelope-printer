# Envelope Printer

A browser-based tool for printing addresses on envelopes. Load a CSV of addresses, position the text on a preview, and download a print-ready PDF.

**Live site:** https://marshallcrosby.github.io/envelope-printer/

## Usage

Open `index.html` in a browser. No build step or server is required.

1. Upload a CSV (or add envelopes by hand).
2. Choose an envelope size, font, and alignment, and optionally add a return address.
3. Drag the address text to position it, then click **Download PDF**.

Projects and settings are saved in the browser's localStorage. Use the backup buttons to export or restore them as JSON.

### CSV format

The first row must be a header. Recognized columns (case-insensitive) include:

- Name: `name`, or `first name` + `last name`
- Street: `address`, `street`, `line1`, `address line 1`
- Line 2: `line2`, `address line 2`
- City/state/ZIP: `city, state zip` in one column, or separate `city`, `state`, `zip` columns
