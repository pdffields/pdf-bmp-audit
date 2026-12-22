# pdf-bmp-audit

Zero-dependency Node.js (`>=18`) CLI to audit PDF `/MediaBox` geometry, predict exact uncompressed 24-bit (`BITMAPINFOHEADER`) and 32-bit (`BITMAPV4HEADER`) DIB `.bmp` byte sizes per DPI preset, and verify 4-byte row-stride padding before batch conversion.

Browser-local converter (0 KB uploaded): [https://www.pdffields.com/pdf-to-bmp](https://www.pdffields.com/pdf-to-bmp)

## Usage

```bash
node pdf-bmp-audit/cli.mjs document.pdf 150 24
node pdf-bmp-audit/cli.mjs document.pdf 300 32
```

## Run Tests

```bash
npm test
```

## License

MIT
