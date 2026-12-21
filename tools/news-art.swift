// Draws a League news story's pictures (macOS; run by scripts/news-og.mjs, `npm run news-og`): the 16:9
// picture the site shows (public/assets/news/thumbs/<slug>.jpg) and the 1200x630 link preview
// (public/assets/news/og/<slug>.jpg), from one spec:
//
//   { "track": "<track picture>" | null,  the backdrop: softened, shaded navy towards the bottom and edges
//     "photo": "<photo>" | null,          a photo (the trophy) framed on the left, the cast moves right
//     "cast":  ["<character art>", …],    full-size cut-outs (transparent PNG/WebP), lead first: the lead
//                                         stands in front and biggest, the others behind, either side
//     "out":   [{ "path": "<file.jpg>", "w": 1280, "h": 720 }, …] }
//
// With no track the backdrop is the photo (blurred) or plain navy. The logo's navy|white|red stripe runs along
// the bottom. Usage: swift tools/news-art.swift <spec.json>
import Foundation
import CoreGraphics
import CoreImage
import ImageIO
import UniformTypeIdentifiers

struct Out: Decodable { let path: String; let w: Int; let h: Int }
struct Spec: Decodable { let track: String?; let photo: String?; let cast: [String]; let out: [Out] }

func fail(_ msg: String) -> Never { FileHandle.standardError.write((msg + "\n").data(using: .utf8)!); exit(1) }
guard CommandLine.arguments.count == 2, let data = FileManager.default.contents(atPath: CommandLine.arguments[1]),
      let spec = try? JSONDecoder().decode(Spec.self, from: data) else { fail("usage: swift tools/news-art.swift <spec.json>") }

func load(_ path: String) -> CGImage {
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fail("can't read \(path)") }
  return img
}

// Crop a cut-out to its visible pixels, so every character is placed by its own outline.
func trim(_ img: CGImage) -> CGImage {
  let w = img.width, h = img.height
  let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
  let px = ctx.data!.bindMemory(to: UInt8.self, capacity: w * h * 4)
  var minX = w, minY = h, maxX = -1, maxY = -1
  for y in 0..<h { for x in 0..<w where px[(y * w + x) * 4 + 3] > 16 {
    minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
  } }
  if maxX < 0 { return img }
  // Bitmap rows run top to bottom, as cropping counts them.
  return img.cropping(to: CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)) ?? img
}

let navy = (r: 0x0D / 255.0, g: 0x12 / 255.0, b: 0x38 / 255.0)
func bg(_ a: CGFloat) -> CGColor { CGColor(red: navy.r, green: navy.g, blue: navy.b, alpha: a) }
let ci = CIContext(options: [.useSoftwareRenderer: false])

// The backdrop, cover-fitted and softened (the track pictures are small; soft reads as depth behind the cast).
func backdrop(_ img: CGImage, _ W: CGFloat, _ H: CGFloat, blur: CGFloat) -> CGImage {
  let iw = CGFloat(img.width), ih = CGFloat(img.height), s = max(W / iw, H / ih)
  let scaled = CIImage(cgImage: img).transformed(by: CGAffineTransform(scaleX: s, y: s))
  let x0 = (iw * s - W) / 2, y0 = (ih * s - H) / 2
  let soft = scaled.clampedToExtent().applyingGaussianBlur(sigma: Double(blur))
  return ci.createCGImage(soft, from: CGRect(x: x0, y: y0, width: W, height: H))!
}

let trackImg = spec.track.map(load)
let photoImg = spec.photo.map(load)
let cast = spec.cast.map { trim(load($0)) }

for o in spec.out {
  let W = CGFloat(o.w), H = CGFloat(o.h)
  let ctx = CGContext(data: nil, width: o.w, height: o.h, bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  ctx.interpolationQuality = .high
  ctx.setFillColor(CGColor(red: 0x16 / 255.0, green: 0x1C / 255.0, blue: 0x4A / 255.0, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))

  // Backdrop and shading: a light navy wash, heavier at the bottom (where the cast stands) and at the edges.
  if let t = trackImg ?? photoImg {
    ctx.draw(backdrop(t, W, H, blur: trackImg != nil ? H * 0.011 : H * 0.03), in: CGRect(x: 0, y: 0, width: W, height: H))
    ctx.setFillColor(bg(trackImg != nil ? 0.18 : 0.55)); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
  }
  let space = CGColorSpaceCreateDeviceRGB()
  let floor = CGGradient(colorsSpace: space, colors: [bg(0.92), bg(0.55), bg(0)] as CFArray, locations: [0, 0.28, 0.6])!
  ctx.drawLinearGradient(floor, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: H), options: [])
  let edge = CGGradient(colorsSpace: space, colors: [bg(0), bg(0.55)] as CFArray, locations: [0.45, 1])!
  ctx.drawRadialGradient(edge, startCenter: CGPoint(x: W / 2, y: H * 0.55), startRadius: 0,
                         endCenter: CGPoint(x: W / 2, y: H * 0.55), endRadius: hypot(W, H) * 0.55, options: [.drawsAfterEndLocation])

  // The photo, framed on the left with a thin gold edge (gold: the trophy is the champion's).
  var centre = W / 2
  if let p = photoImg, trackImg != nil || !cast.isEmpty {
    let ph = H * 0.7, pw = min(ph * CGFloat(p.width) / CGFloat(p.height), W * 0.42)
    let r = CGRect(x: W * 0.07, y: (H - ph) / 2 + H * 0.02, width: pw, height: ph)
    let path = CGPath(roundedRect: r, cornerWidth: H * 0.02, cornerHeight: H * 0.02, transform: nil)
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -H * 0.012), blur: H * 0.05, color: CGColor(gray: 0, alpha: 0.6))
    ctx.addPath(path); ctx.setFillColor(bg(1)); ctx.fillPath()
    ctx.restoreGState()
    ctx.saveGState(); ctx.addPath(path); ctx.clip()
    let s = max(r.width / CGFloat(p.width), r.height / CGFloat(p.height))
    ctx.draw(p, in: CGRect(x: r.midX - CGFloat(p.width) * s / 2, y: r.midY - CGFloat(p.height) * s / 2, width: CGFloat(p.width) * s, height: CGFloat(p.height) * s))
    ctx.restoreGState()
    ctx.addPath(path); ctx.setStrokeColor(CGColor(red: 1, green: 0xD2 / 255.0, blue: 0x3F / 255.0, alpha: 1)); ctx.setLineWidth(H * 0.006); ctx.strokePath()
    centre = (r.maxX + W) / 2
  } else if let p = photoImg {
    let s = min(W / CGFloat(p.width), H / CGFloat(p.height))
    ctx.draw(p, in: CGRect(x: (W - CGFloat(p.width) * s) / 2, y: (H - CGFloat(p.height) * s) / 2, width: CGFloat(p.width) * s, height: CGFloat(p.height) * s))
  }

  // The cast: (x as a fraction of the free width around `centre`, height as a fraction of H), back to front.
  let n = cast.count
  let span = photoImg != nil ? (W - centre) * 2 : W
  let places: [(CGFloat, CGFloat)] = {
    switch n {
    case 0: return []
    case 1: return [(0, 0.94)]
    case 2: return [(-0.13, 0.94), (0.15, 0.8)]
    case 3: return [(0, 0.94), (-0.25, 0.78), (0.25, 0.78)]
    case 4: return [(0, 0.92), (-0.2, 0.74), (0.2, 0.74), (-0.36, 0.6)]
    default: return [(0, 0.92), (-0.19, 0.74), (0.19, 0.74), (-0.355, 0.6), (0.355, 0.6)]
    }
  }()
  // Each character's size: its share of H, narrowed to fit its slot. Those behind are sized from the lead as
  // actually drawn, so a wide lead (Baby Peach's crown) never ends up smaller than the racers behind.
  func size(_ i: Int, _ cap: CGFloat) -> CGSize {
    let img = cast[i], iw = CGFloat(img.width), ih = CGFloat(img.height)
    var h = min(H * places[i].1, cap), w = iw * h / ih
    let maxW = (n == 1 ? 0.62 : n <= 3 || i == 0 ? 0.42 : 0.24) * span
    if w > maxW { w = maxW; h = ih * w / iw }
    return CGSize(width: w, height: h)
  }
  let leadH = n > 0 ? size(0, .infinity).height : 0
  for i in stride(from: min(n, places.count) - 1, through: 0, by: -1) {
    let img = cast[i], (fx, fh) = places[i]
    let sz = size(i, i == 0 ? .infinity : leadH * fh / places[0].1)
    let w = sz.width, h = sz.height
    let cx = centre + fx * span
    // Feet just below the bottom edge, so the cast stands in the shaded floor rather than floating.
    let r = CGRect(x: cx - w / 2, y: -H * 0.035, width: w, height: h)
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -H * 0.01), blur: H * 0.045, color: CGColor(gray: 0, alpha: 0.65))
    ctx.draw(img, in: r)
    ctx.restoreGState()
  }

  // The logo's stripe: navy | white | red.
  let sh = max(4, H * 0.014)
  ctx.setFillColor(CGColor(red: 0x1E / 255.0, green: 0x25 / 255.0, blue: 0x71 / 255.0, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: W * 0.496, height: sh))
  ctx.setFillColor(CGColor(gray: 1, alpha: 1)); ctx.fill(CGRect(x: W * 0.496, y: 0, width: W * 0.008, height: sh))
  ctx.setFillColor(CGColor(red: 0xDC / 255.0, green: 0x25 / 255.0, blue: 0x1D / 255.0, alpha: 1)); ctx.fill(CGRect(x: W * 0.504, y: 0, width: W * 0.496, height: sh))

  try? FileManager.default.createDirectory(at: URL(fileURLWithPath: o.path).deletingLastPathComponent(), withIntermediateDirectories: true)
  guard let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: o.path) as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { fail("can't write \(o.path)") }
  CGImageDestinationAddImage(dest, ctx.makeImage()!, [kCGImageDestinationLossyCompressionQuality: 0.8] as CFDictionary)
  if !CGImageDestinationFinalize(dest) { fail("can't write \(o.path)") }
}
