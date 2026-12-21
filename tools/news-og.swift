// Draws a League news story's link-preview picture (1200x630 JPEG, public/assets/news/og/<slug>.jpg): a track
// picture fills the frame (cropped from the centre); a character stands centred on the raised navy (#161C4A),
// 90% of the height. Give it the full portrait (public/assets/characters/<name>.webp, 320px, transparent
// background): the -face crop the site shows is too small to blow up. Run by scripts/news-og.mjs
// (npm run news-og), macOS only. A photo is shown whole at full height over a dimmed copy of itself.
//
// Usage: swift tools/news-og.swift <track|character|photo> <input image> <output.jpg>
import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 4, ["track", "character", "photo"].contains(args[1]) else {
  FileHandle.standardError.write("usage: swift tools/news-og.swift <track|character|photo> <input> <output.jpg>\n".data(using: .utf8)!)
  exit(2)
}
let kind = args[1], input = URL(fileURLWithPath: args[2]), output = URL(fileURLWithPath: args[3])

guard let src = CGImageSourceCreateWithURL(input as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
  FileHandle.standardError.write("can't read \(input.path)\n".data(using: .utf8)!)
  exit(1)
}

let W = 1200, H = 630
let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
ctx.interpolationQuality = .high
ctx.setFillColor(CGColor(red: 0x16 / 255.0, green: 0x1C / 255.0, blue: 0x4A / 255.0, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))

let iw = CGFloat(img.width), ih = CGFloat(img.height)
if kind == "photo" {
  let cover = max(CGFloat(W) / iw, CGFloat(H) / ih)
  ctx.draw(img, in: CGRect(x: (CGFloat(W) - iw * cover) / 2, y: (CGFloat(H) - ih * cover) / 2, width: iw * cover, height: ih * cover))
  ctx.setFillColor(CGColor(red: 0x16 / 255.0, green: 0x1C / 255.0, blue: 0x4A / 255.0, alpha: 0.7))
  ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
  let fit = min(CGFloat(W) / iw, CGFloat(H) / ih)
  ctx.draw(img, in: CGRect(x: (CGFloat(W) - iw * fit) / 2, y: (CGFloat(H) - ih * fit) / 2, width: iw * fit, height: ih * fit))
} else if kind == "track" {
  let scale = max(CGFloat(W) / iw, CGFloat(H) / ih)
  let w = iw * scale, h = ih * scale
  ctx.draw(img, in: CGRect(x: (CGFloat(W) - w) / 2, y: (CGFloat(H) - h) / 2, width: w, height: h))
} else {
  let d = CGFloat(H) * 0.9
  let scale = min(d / iw, d / ih)
  let w = iw * scale, h = ih * scale
  ctx.draw(img, in: CGRect(x: (CGFloat(W) - w) / 2, y: (CGFloat(H) - h) / 2, width: w, height: h))
}

let out = ctx.makeImage()!
guard let dest = CGImageDestinationCreateWithURL(output as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { exit(1) }
CGImageDestinationAddImage(dest, out, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
exit(CGImageDestinationFinalize(dest) ? 0 : 1)
