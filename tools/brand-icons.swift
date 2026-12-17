// Makes the round NKL logo files from data/nkl_circular.webp (a square picture of the roundel on white):
//   public/brand/nkl-round.png   256px, cut to the circle on transparent (LOGO_ROUND_SRC: header, footer, sign-in)
//   public/favicon.png           64px, the same
//   public/apple-touch-icon.png  180px, the roundel on the page navy (iOS rounds the corners itself)
// The tall logo (public/brand/nkl-logo.png, from data/nkllogo1.png) stays for the Home hero and link previews.
//
// Usage: swift tools/brand-icons.swift   (macOS; run from the repo root)
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let src = URL(fileURLWithPath: "data/nkl_circular.webp")
guard let isrc = CGImageSourceCreateWithURL(src as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(isrc, 0, nil) else {
  FileHandle.standardError.write("can't read \(src.path)\n".data(using: .utf8)!)
  exit(1)
}

// size: the square file; circle: the roundel's diameter in it; background: nil for transparent.
func write(_ path: String, size: Int, circle: CGFloat, background: CGColor?) {
  let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.interpolationQuality = .high
  if let bg = background { ctx.setFillColor(bg); ctx.fill(CGRect(x: 0, y: 0, width: size, height: size)) }
  let box = CGRect(x: (CGFloat(size) - circle) / 2, y: (CGFloat(size) - circle) / 2, width: circle, height: circle)
  // Clip a hair inside the source's edge so no white from its background shows round the rim.
  let inset = circle * 0.004
  ctx.addEllipse(in: box.insetBy(dx: inset, dy: inset))
  ctx.clip()
  ctx.draw(img, in: box)
  let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, ctx.makeImage()!, nil)
  if !CGImageDestinationFinalize(dest) { exit(1) }
  print(path)
}

let navy = CGColor(red: 0x0D / 255.0, green: 0x12 / 255.0, blue: 0x38 / 255.0, alpha: 1)
write("public/brand/nkl-round.png", size: 256, circle: 256, background: nil)
write("public/favicon.png", size: 64, circle: 64, background: nil)
write("public/apple-touch-icon.png", size: 180, circle: 156, background: navy)
