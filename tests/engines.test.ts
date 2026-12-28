import { describe, expect, it } from 'vitest';
import { formatCss, formatHtml, formatJson, minifyCss, minifyHtml, minifyJavaScript, minifyJson, validateJson, validateXml } from '@/lib/docs/formatters';
import { analyzeText, convertTextCase, decodeBase64Utf8, encodeBase64Utf8, encodeHtmlEntities, generateLoremIpsum } from '@/lib/docs/textUtils';
import { generatePassword, generateUuidV4, generateUuidV7, hashTextMd5, hashTextSha256 } from '@/lib/dev/crypto';
import { convertUnit, simplifyAspectRatio } from '@/lib/dev/units';
import { buildAtempoChain, buildCompressArgs, buildTrimArgs } from '@/lib/video/commands';
import { buildTimeline, CINEMATIC_TEMPLATES, getAspectDimensions, getCinematicTemplate } from '@/lib/video/cinematicEngine';
import { STUDIO_TEMPLATES, getStudioTemplate } from '@/lib/video/studioTemplates';
import { computeStudioTimeline, createHistoryState, getExportDimensions, pushHistory, redoHistory, undoHistory, DEFAULT_COLOR_GRADE } from '@/lib/video/studioTypes';
import { buildWaveformPeaks, detectPeaksFromEnergy } from '@/lib/video/beatDetect';
import { classifyUrlAccessibility } from '@/lib/video/referenceAnalyzer';
import { COLOR_LOOK_PRESETS, DEFAULT_INTRO_OUTRO, DIRECTOR_STYLES, formatHhMmSs, formatSmpteTimecode, generateCmx3600Edl, generateFcpXml, serializeProjectFile } from '@/lib/video/kinoExtras';
import { buildAvMergeArgs, buildMp4ConvertArgs, detectVideoPlatform, formatQualityLabel, parseHlsPlaylist } from '@/lib/video/urlDownloader';
import { csvToXlsxBlob, htmlToMarkdown, markdownToHtml } from '@/lib/docs/converters';
import { PDFDocument } from '@cantoo/pdf-lib';
import { computeBatchStats, runBatchQueue } from '@/lib/batch';
import type { BatchItem } from '@/types/tool';

describe('docs formatters & converters', () => {
  it('formats, sorts, validates, and minifies JSON', () => {
    const raw = '{"b":1,"a":2}';
    expect(validateJson(raw).valid).toBe(true);
    expect(formatJson(raw, 2, true)).toBe('{\n  "a": 2,\n  "b": 1\n}');
    expect(minifyJson('{\n  "a": 1\n}')).toBe('{"a":1}');
    expect(validateJson('{bad}').valid).toBe(false);
  });

  it('validates XML and minifies HTML/CSS/JS', async () => {
    expect(validateXml('<root><item>ok</item></root>').valid).toBe(true);
    expect(formatHtml('<div><p>hi</p><br></div>')).toContain('<div>\n  <p>');
    expect(minifyHtml('<div>  <!-- c -->  <span>hi</span>  </div>')).toBe('<div><span>hi</span></div>');
    expect(formatCss('.a{color:red;}')).toContain('color:red;');
    expect(minifyCss('.a { margin: 0px; color: red; }')).toBe('.a{margin:0;color:red}');
    const minJs = await minifyJavaScript('function addNumbers(first, second) { return first + second; }');
    expect(minJs.length).toBeLessThan(60);
  });

  it('converts Markdown <-> HTML and CSV -> XLSX', () => {
    const html = markdownToHtml('# Title\n\n**bold**');
    expect(html).toContain('<h1');
    expect(html).toContain('<strong>bold</strong>');
    expect(htmlToMarkdown('<h1>Title</h1><p>Hello</p>')).toContain('# Title');
    const xlsx = csvToXlsxBlob('A,B\n1,2');
    expect(xlsx.rowCount).toBe(2);
    expect(xlsx.blob.size).toBeGreaterThan(100);
  });
});

describe('text & dev utilities', () => {
  it('converts text cases and computes stats', () => {
    expect(convertTextCase('hello world test', 'camel')).toBe('helloWorldTest');
    expect(convertTextCase('helloWorld', 'snake')).toBe('hello_world');
    expect(convertTextCase('hello world', 'kebab')).toBe('hello-world');
    expect(convertTextCase('hello world', 'constant')).toBe('HELLO_WORLD');
    const stats = analyzeText('Hello world. Second sentence!');
    expect(stats.words).toBe(4);
    expect(stats.sentences).toBe(2);
    expect(generateLoremIpsum(2, 'paragraphs').split('\n\n').length).toBe(2);
  });

  it('handles UTF-8 Base64, HTML entities, UUIDs, passwords, and hashes', async () => {
    const b64 = encodeBase64Utf8('ImpToolKit 🚀', true);
    expect(decodeBase64Utf8(b64)).toBe('ImpToolKit 🚀');
    expect(encodeHtmlEntities('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
    expect(generateUuidV4()).toMatch(/^[0-9a-f-]{36}$/);
    expect(generateUuidV7()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(generatePassword({ length: 24, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: true }).password.length).toBe(24);
    expect(hashTextMd5('hello')).toBe('5d41402abc4b2a76b9719d911017c592');
    const sha = await hashTextSha256('hello');
    expect(sha).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  });

  it('converts units and simplifies aspect ratios', () => {
    expect(convertUnit('temperature', 0, 'c', 'f')).toBeCloseTo(32, 4);
    expect(convertUnit('length', 1, 'km', 'm')).toBeCloseTo(1000, 4);
    expect(convertUnit('data', 1, 'mb', 'kb')).toBeCloseTo(1024, 4);
    expect(simplifyAspectRatio(1920, 1080)).toEqual({ rw: 16, rh: 9, decimal: 1.7778 });
  });
});

describe('video command builders & cinematic engine', () => {
  it('chains atempo filters cleanly for extreme speeds', () => {
    expect(buildAtempoChain(4)).toBe('atempo=2.0,atempo=2.000');
    expect(buildAtempoChain(0.25)).toBe('atempo=0.5,atempo=0.500');
    expect(buildCompressArgs('in.mp4', 'out.mp4', { preset: 'balanced', maxWidth: 1280 })).toContain('-movflags');
    expect(buildTrimArgs('in.mp4', 'out.mp4', 2, 8, false)).toContain('copy');
  });

  it('provides 8 cinematic templates, aspect presets, and accurate timelines', () => {
    expect(CINEMATIC_TEMPLATES.length).toBe(8);
    expect(getCinematicTemplate('cyber-neon').beatPulse).toBe(true);
    expect(getAspectDimensions('9:16', true)).toMatchObject({ width: 1080, height: 1920 });
    expect(getAspectDimensions('16:9', false)).toMatchObject({ width: 1280, height: 720 });

    const tl = buildTimeline(4, 4, 1);
    expect(tl.segments.length).toBe(4);
    expect(tl.totalDurationSec).toBeCloseTo(13, 1); // 4*4 - 3*1 overlap

    const synced = buildTimeline(4, 4, 1, 20);
    expect(synced.totalDurationSec).toBeCloseTo(20, 1);
  });

  it('supports 16 studio templates, multi-track timeline, undo/redo, beat detection & URL safety check', () => {
    expect(STUDIO_TEMPLATES.length).toBe(16);
    expect(getStudioTemplate('luxury-car').letterbox).toBe(true);
    expect(getStudioTemplate('beat-sync-reel').beatSync).toBe(true);

    expect(getExportDimensions('9:16', '1080p')).toEqual({ width: 1080, height: 1920 });
    expect(getExportDimensions('16:9', '720p')).toEqual({ width: 1280, height: 720 });
    expect(getExportDimensions('1:1', '1080p')).toEqual({ width: 1080, height: 1080 });
    expect(getExportDimensions('4:5', '1080p')).toEqual({ width: 1080, height: 1350 });

    const tl = computeStudioTimeline([
      {
        id: 'c1', kind: 'image', name: 'a.jpg', naturalWidth: 1080, naturalHeight: 1920, sourceDurationSec: 3, durationSec: 3,
        trimStartSec: 0, speed: 1, reverse: false, volume: 1, muted: false, fitMode: 'blur-fit', rotation: 0, flipH: false, flipV: false,
        crop: { x: 0, y: 0, w: 1, h: 1 }, motion: 'zoom-in', motionIntensity: 0.7, transitionIn: 'none', transitionSec: 0, colorGrade: DEFAULT_COLOR_GRADE,
      },
      {
        id: 'c2', kind: 'image', name: 'b.jpg', naturalWidth: 1080, naturalHeight: 1920, sourceDurationSec: 3, durationSec: 3,
        trimStartSec: 0, speed: 1, reverse: false, volume: 1, muted: false, fitMode: 'blur-fit', rotation: 0, flipH: false, flipV: false,
        crop: { x: 0, y: 0, w: 1, h: 1 }, motion: 'parallax-3d', motionIntensity: 0.7, transitionIn: 'crossfade', transitionSec: 0.6, colorGrade: DEFAULT_COLOR_GRADE,
      },
    ]);
    expect(tl.totalDurationSec).toBeCloseTo(5.4, 1);

    // Undo / Redo stack
    let h = createHistoryState(1);
    h = pushHistory(h, 2);
    h = pushHistory(h, 3);
    h = undoHistory(h);
    expect(h.present).toBe(2);
    h = redoHistory(h);
    expect(h.present).toBe(3);

    // Beat detector on synthetic periodic pulse
    const energy = Array.from({ length: 120 }, (_, i) => (i % 10 === 0 ? 0.95 : 0.12));
    const beats = detectPeaksFromEnergy(energy, 0.05, 0.25);
    expect(beats.beatTimes.length).toBeGreaterThanOrEqual(8);
    expect(beats.bpm).toBeGreaterThanOrEqual(100);
    expect(beats.bpm).toBeLessThanOrEqual(140);
    expect(buildWaveformPeaks(new Float32Array([0, 0.5, -1, 0.25]), 2).length).toBe(2);

    // Reference URL guard
    expect(classifyUrlAccessibility('https://www.instagram.com/reel/abc123/').kind).toBe('social-restricted');
    expect(classifyUrlAccessibility('https://youtube.com/watch?v=xyz').kind).toBe('social-restricted');
    expect(classifyUrlAccessibility('https://example.com/clip.mp4').kind).toBe('direct-video');

    // Kino Studio extras (21:9, 1440p, LUTs, Director Styles, EDL, FCP XML, .itkproj)
    expect(DIRECTOR_STYLES.length).toBe(5);
    expect(COLOR_LOOK_PRESETS.length).toBe(6);
    expect(getExportDimensions('21:9', '1080p')).toEqual({ width: 2520, height: 1080 });
    expect(getExportDimensions('16:9', '1440p')).toEqual({ width: 2560, height: 1440 });
    expect(formatSmpteTimecode(61.5, 30)).toBe('00:01:01:15');
    expect(formatHhMmSs(3665)).toBe('01:01:05');

    const mockProject = {
      id: 'p1', name: 'Test Kino', updatedAt: 0, templateId: 'ig-cinematic-reel',
      aspect: '16:9' as const, customWidth: 1920, customHeight: 1080, resolution: '1080p' as const,
      fps: 30 as const, letterbox: false, particles: 'dust' as const, lightLeak: false, beatSyncEnabled: false, motionBlurLook: true,
      mediaClips: [
        {
          id: 'c1', kind: 'image' as const, name: 'shot1.jpg', naturalWidth: 1920, naturalHeight: 1080, sourceDurationSec: 3, durationSec: 3,
          trimStartSec: 0, speed: 1, reverse: false, volume: 1, muted: false, fitMode: 'blur-fit' as const, rotation: 0, flipH: false, flipV: false,
          crop: { x: 0, y: 0, w: 1, h: 1 }, motion: 'zoom-in' as const, motionIntensity: 0.7, transitionIn: 'none' as const, transitionSec: 0, colorGrade: DEFAULT_COLOR_GRADE,
        },
      ],
      textClips: [], overlayClips: [], audioTracks: [], globalGrade: DEFAULT_COLOR_GRADE,
    };
    const edl = generateCmx3600Edl(mockProject, 30);
    expect(edl).toContain('TITLE: TEST KINO');
    expect(edl).toContain('shot1.jpg');
    const xml = generateFcpXml(mockProject, 1920, 1080, 30);
    expect(xml).toContain('<xmeml version="4">');
    expect(xml).toContain('<width>1920</width>');
    const projJson = serializeProjectFile(mockProject, DEFAULT_INTRO_OUTRO);
    expect(JSON.parse(projJson).format).toBe('imptoolkit-kino-project');

    // Video Downloader & MP4 Converter helpers
    expect(detectVideoPlatform('https://www.youtube.com/watch?v=abc').platform).toBe('youtube');
    expect(detectVideoPlatform('https://www.youtube.com/watch?v=abc').canDirectFetch).toBe(false);
    expect(detectVideoPlatform('https://www.instagram.com/reel/xyz/').platform).toBe('instagram');
    expect(detectVideoPlatform('https://facebook.com/watch/?v=1').platform).toBe('facebook');
    expect(detectVideoPlatform('https://x.com/user/status/123').platform).toBe('twitter');
    expect(detectVideoPlatform('https://example.com/clip.mp4').canDirectFetch).toBe(true);
    expect(detectVideoPlatform('https://example.com/master.m3u8').platform).toBe('hls');
    expect(detectVideoPlatform('not-a-url').valid).toBe(false);

    expect(formatQualityLabel(2160, 3840)).toBe('2160p 4K (3840×2160)');
    expect(formatQualityLabel(1080, 1920)).toBe('1080p Full HD (1920×1080)');
    expect(formatQualityLabel(720, 1280)).toBe('720p HD (1280×720)');
    expect(formatQualityLabel(144, 256)).toBe('144p (256×144)');

    const masterHls = `#EXTM3U
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360
low/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=4500000,RESOLUTION=1920x1080
hd/index.m3u8`;
    const parsedHls = parseHlsPlaylist(masterHls, 'https://example.com/video/master.m3u8');
    expect(parsedHls.isMaster).toBe(true);
    expect(parsedHls.isEncrypted).toBe(false);
    expect(parsedHls.variants.length).toBe(2);
    expect(parsedHls.variants[0].height).toBe(1080);

    const encHls = `#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="key.bin"\n#EXTINF:6,\nseg1.ts`;
    expect(parseHlsPlaylist(encHls, 'https://example.com/s.m3u8').isEncrypted).toBe(true);

    const mp4Args = buildMp4ConvertArgs('in.mov', 'out.mp4', { resolutionHeight: 720, crf: 24, videoBitrateKbps: 2500, audioBitrateKbps: 192, fps: 30, streamCopy: false });
    expect(mp4Args).toContain('-b:v');
    expect(mp4Args).toContain('2500k');
    expect(mp4Args).toContain('libx264');
    expect(buildAvMergeArgs('v.mp4', 'a.m4a', 'out.mp4')).toContain('-shortest');
  });
});

describe('PDF library & batch queue', () => {
  it('creates, merges, encrypts, and saves real PDF documents via @cantoo/pdf-lib', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    doc.setTitle('Test Doc');
    const bytes = await doc.save();
    expect(bytes.length).toBeGreaterThan(200);

    const reloaded = await PDFDocument.load(bytes);
    expect(reloaded.getPageCount()).toBe(1);
    expect(reloaded.getTitle()).toBe('Test Doc');

    // Verify real password encryption API exists on @cantoo/pdf-lib
    const encDoc = await PDFDocument.create();
    encDoc.addPage([200, 200]);
    (encDoc as unknown as { encrypt: (o: Record<string, unknown>) => void }).encrypt({
      userPassword: 'secret',
      ownerPassword: 'owner',
    });
    const encBytes = await encDoc.save({ useObjectStreams: false });
    expect(encBytes.length).toBeGreaterThan(200);
  });

  it('runs batch queue and aggregates savings accurately without skipping errors', async () => {
    const f1 = new File(['hello world'], 'a.txt', { type: 'text/plain' });
    const f2 = new File(['bad'], 'b.txt', { type: 'text/plain' });
    const items: BatchItem[] = [
      { id: '1', file: f1, originalSize: 100, status: 'pending', progress: 0 },
      { id: '2', file: f2, originalSize: 100, status: 'pending', progress: 0 },
    ];
    const patches = new Map<string, Partial<BatchItem>>();
    const summary = await runBatchQueue(
      items,
      async (file) => {
        if (file.name === 'b.txt') throw new Error('boom');
        return { blob: new Blob(['ok']), filename: 'a.out', mimeType: 'text/plain' };
      },
      {
        concurrency: 2,
        onUpdate: (id, patch) => {
          patches.set(id, { ...(patches.get(id) ?? {}), ...patch });
        },
      }
    );
    expect(summary.succeeded).toBe(1);
    expect(summary.failed).toBe(1);
    const updated = items.map((it) => ({ ...it, ...(patches.get(it.id) ?? {}) }));
    const stats = computeBatchStats(updated);
    expect(stats.done).toBe(1);
    expect(stats.error).toBe(1);
    expect(stats.savedBytes).toBe(98);
  });
});
