# PDF Editor
Open this folder in Android Studio with SDK 35, Gradle 8.9 and JDK 17. Sync and run the app module. Use a current Android System WebView. All runtime assets and license files are in app/src/main/assets. No server or npm install is needed.

Open a PDF or try a sample. Swipe the bottom tool strip for more tools. Tap the page counter for page management. The download button exports a copy. Save important drafts outside the app before clearing app data or uninstalling.

Annotations are flattened on export. The eraser removes PDF Editor additions only. Existing text is searchable but cannot be reflowed or replaced. Do not use drawing tools for secure redaction. Export may discard forms, bookmarks and digital signatures. Encrypted files are unsupported. Documents and exports are processed in memory, so large files can exceed device limits.

The included APK is a debug-signed test build. Run device tests before distribution.

## Scanning in 1.1
Choose Scan under Quick tools. Use the Android camera or select a photo. Drag the corners to crop and tap Color to cycle through grayscale and high contrast. Rotate before cropping. Scan more keeps the current image in memory. Create PDF saves the batch as a local draft and opens it for editing and export. Scans are images without OCR.

## Adding pages in 1.3
Tap Add page next to the page counter or in Pages. Insert a scan batch, images, all pages from selected PDFs, a blank page or a duplicate immediately after the current page. Undo removes the batch. The Image tool still places an image on the current page. Scan review fills the window in portrait and landscape.
