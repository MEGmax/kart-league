// Cuts a League news quote clip from an interview recording (see CLAUDE.md › League news):
//   swift tools/quote-clip.swift <interview.m4a> <out.m4a> <start-end>[,<start-end>...]   (seconds)
// joins the segments (a short pause between) into one AAC .m4a with quick fades at each cut, keeping no
// metadata from the source. Then shrink it: afconvert -f m4af -d aac -b 64000 <out.m4a> public/assets/news/audio/<slug>-<n>.m4a
import AVFoundation
let a = CommandLine.arguments
let src = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let out = URL(fileURLWithPath: a[2])
let segs = a[3].split(separator: ",").map { $0.split(separator: "-").map { Double($0)! } }
let sem = DispatchSemaphore(value: 0)
Task {
  let track = try await src.loadTracks(withMediaType: .audio).first!
  let comp = AVMutableComposition()
  let ct = comp.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid)!
  let ts: (Double) -> CMTime = { CMTime(seconds: $0, preferredTimescale: 48000) }
  let params = AVMutableAudioMixInputParameters(track: ct)
  var at = 0.0
  let fade = 0.04, gap = 0.35
  for (i, s) in segs.enumerated() {
    if i > 0 { ct.insertEmptyTimeRange(CMTimeRange(start: ts(at), duration: ts(gap))); at += gap }
    let d = s[1] - s[0]
    try ct.insertTimeRange(CMTimeRange(start: ts(s[0]), duration: ts(d)), of: track, at: ts(at))
    params.setVolumeRamp(fromStartVolume: 0, toEndVolume: 1, timeRange: CMTimeRange(start: ts(at), duration: ts(fade)))
    params.setVolumeRamp(fromStartVolume: 1, toEndVolume: 0, timeRange: CMTimeRange(start: ts(at + d - fade), duration: ts(fade)))
    at += d
  }
  let mix = AVMutableAudioMix(); mix.inputParameters = [params]
  try? FileManager.default.removeItem(at: out)
  let ex = AVAssetExportSession(asset: comp, presetName: AVAssetExportPresetAppleM4A)!
  ex.audioMix = mix
  try await ex.export(to: out, as: .m4a)
  print(String(format: "%@ %.2fs", out.lastPathComponent, at))
  sem.signal()
}
sem.wait()
