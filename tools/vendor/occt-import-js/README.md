# occt-import-js (vendored, unmodified)

STEP file reader used by the STL / STEP volume tool (`/tools/stl-volume-calculator/`).

- Project: https://github.com/kovacsv/occt-import-js, npm package `occt-import-js`, version **0.0.23**.
- It is the OpenCascade Technology (OCCT) kernel compiled to WebAssembly. Licence: **GNU LGPL 2.1** for occt-import-js and OCCT
  (`LICENSE-occt-import-js.txt`, `LICENSE-opencascade.txt`; OCCT carries its own exception for linking, see that file).
- The two files here, `occt-import-js.js` and `occt-import-js.wasm`, are the files of the npm package `dist/` folder, byte for byte
  (SHA-256 in `SHA256SUMS`). They are not modified and are loaded by the page only when a STEP file is chosen.
- Source code of the library and of OCCT: the repository above (the package also contains the build files), and https://dev.opencascade.org/.
  To use a different or modified build, replace the two files; the page loads them from this folder.
- The reader runs entirely in the visitor's browser: the STEP file is not uploaded anywhere.
