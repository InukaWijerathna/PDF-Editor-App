# PDF Editor

Open this folder in Android Studio with SDK 35, Gradle 8.9 and JDK 17. Sync and run the app module. Use a current Android System WebView. All runtime assets and license files are in app/src/main/assets. No server or npm install is needed.

Open a PDF or try a sample. Swipe the bottom tool strip for more tools. Tap the page counter for page management. The download button exports a copy. Save important drafts outside the app before clearing app data or uninstalling.

Annotations are flattened on export. The eraser removes PDF Editor additions only. Existing text is searchable but cannot be reflowed or replaced. Do not use drawing tools for secure redaction. Export may discard forms, bookmarks and digital signatures. Encrypted files are unsupported. Documents and exports are processed in memory, so large files can exceed device limits.

Release v1.7.1 lists `PDFEditor-v1.7.1.apk` and `SHA256SUMS.txt`. Earlier APK testing used a debug-signed build; further physical-device validation is welcome. See [release history](https://github.com/InukaWijerathna/PDF-Editor-App/releases).

## Scanning in 1.1
Choose Scan under Quick tools. Use the Android camera or select a photo. Drag the corners to crop and select a filter. Rotate before cropping. Scan more keeps the current image in memory. Create PDF saves the batch as a local draft and opens it for editing and export.

## Adding pages in 1.3
Tap Add page next to the page counter or in Pages. Insert a scan batch, images, all pages from selected PDFs, a blank page or a duplicate immediately after the current page. Undo removes the batch. The Image tool still places an image on the current page. Scan review fills the window in portrait and landscape.

## Automatic paper corners in 1.5
Camera and gallery scans start with a four-corner selection. Use a contrasting surface and keep the edges visible. Check the outline before saving. Drag individual corners to adjust, tap Auto to restore the detected outline or Full photo to keep everything. If no sheet is found the selection starts at the photo edges. Perspective correction runs before PDF creation.

## Page zoom in 1.7
In Move mode, pinch to zoom, drag to pan, or double-tap to alternate between 2.5× and fit page. The plus and minus buttons adjust zoom from 1× to 6×. Zoom affects only the view. Scans are image-only. Find searches text already present in PDF files.

Scan filters include Original, Clean, Bold, B&W, Gray and Color+. Select a filter to preview before saving.

## Copyright and source availability

Copyright © 2027 Inuka Wijerathna. All rights reserved to the original work.

Source code is provided for reference. No open-source license is granted. Third-party components remain subject to their respective licenses.
