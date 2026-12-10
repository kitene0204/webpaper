import React, { useState, useEffect } from 'react';
import { toPng } from 'html-to-image';
import { 
  X, 
  Download, 
  Copy, 
  Check, 
  Sparkles, 
  Printer, 
  Camera, 
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import { Student, RollingTheme, RollingSettings } from '../types';

interface ImageExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStudent: Student | null;
  currentTheme: RollingTheme;
  settings: RollingSettings;
}

export const ImageExportModal: React.FC<ImageExportModalProps> = ({
  isOpen,
  onClose,
  currentStudent,
  currentTheme,
  settings,
}) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const studentName = settings.targetStudentName || currentStudent?.name || '친구';
  const defaultFilename = `${settings.schoolClass || '우리반'}_${studentName}_롤링페이퍼.png`;
  const [filename, setFilename] = useState(defaultFilename);

  useEffect(() => {
    if (isOpen) {
      setFilename(`${settings.schoolClass || '우리반'}_${studentName}_롤링페이퍼.png`);
      generateImage();
    } else {
      setDataUrl(null);
      setError(null);
    }
  }, [isOpen, currentStudent, settings.targetStudentName, settings.schoolClass]);

  const generateImage = async () => {
    setLoading(true);
    setError(null);
    const hiddenElements: Array<{
      el: HTMLElement;
      prevDisplay: string;
      prevPriority: string;
    }> = [];

    try {
      const element = document.getElementById('rolling-paper-capture-target');
      if (!element) {
        throw new Error('롤링페이퍼 보드 요소를 찾을 수 없습니다.');
      }

      if (document.fonts?.ready) {
        await document.fonts.ready;
      }

      // Small delay to allow fonts and decorative stickers to settle
      await new Promise((r) => setTimeout(r, 250));

      // Collapse ignored UI before measuring dimensions so no trailing gap remains
      const ignoredNodes = element.querySelectorAll<HTMLElement>(
        '[data-html2canvas-ignore="true"], [data-ignore-export="true"]'
      );
      ignoredNodes.forEach((el) => {
        hiddenElements.push({
          el,
          prevDisplay: el.style.getPropertyValue('display'),
          prevPriority: el.style.getPropertyPriority('display'),
        });
        el.style.setProperty('display', 'none', 'important');
      });

      // Wait two animation frames so layout reflows cleanly to the post-filter height
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const rect = element.getBoundingClientRect();
      const captureWidth = Math.ceil(Math.max(element.offsetWidth, rect.width));
      const captureHeight = Math.ceil(Math.max(element.offsetHeight, rect.height));

      const filterIgnored = (node: Node) => {
        if (node instanceof Element) {
          const ignore = node.getAttribute('data-html2canvas-ignore') || node.getAttribute('data-ignore-export');
          if (ignore === 'true') {
            return false;
          }
        }
        return true;
      };

      const baseOptions = {
        cacheBust: true,
        width: captureWidth,
        height: captureHeight,
        filter: filterIgnored,
        style: {
          margin: '0',
          marginTop: '0',
          marginRight: '0',
          marginBottom: '0',
          marginLeft: '0',
          transform: 'none',
          boxShadow: 'none',
          boxSizing: 'border-box',
        },
      };

      let url = '';
      try {
        url = await toPng(element, {
          ...baseOptions,
          pixelRatio: 2, // 2x high resolution for crisp print and text
        });
      } catch (firstErr) {
        console.warn('toPng default failed, trying fallback with skipFonts: true', firstErr);
        try {
          url = await toPng(element, {
            ...baseOptions,
            pixelRatio: 1.5,
            skipFonts: true,
          });
        } catch (secondErr) {
          console.warn('toPng 1.5x failed, trying 1x standard resolution', secondErr);
          url = await toPng(element, {
            ...baseOptions,
            pixelRatio: 1,
            skipFonts: true,
          });
        }
      }

      if (!url || !url.startsWith('data:image/')) {
        throw new Error('이미지 데이터를 생성하지 못했습니다. 다시 시도해주세요.');
      }

      setDataUrl(url);
    } catch (err: any) {
      console.error('Image capture error', err);
      setError(err?.message || '이미지 생성 중 오류가 발생했습니다.');
    } finally {
      hiddenElements.forEach(({ el, prevDisplay, prevPriority }) => {
        if (prevDisplay) {
          el.style.setProperty('display', prevDisplay, prevPriority);
        } else {
          el.style.removeProperty('display');
        }
      });
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyToClipboard = async () => {
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      alert('클립보드 복사를 지원하지 않는 브라우저입니다. 다운로드 버튼을 이용해주세요.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-[#DE7272] via-[#FFCA88] to-[#FFF6A9] text-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white text-[#DE7272] flex items-center justify-center shadow-xs">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-jua">
                롤링페이퍼 이미지 다운로드
              </h2>
              <p className="text-xs text-slate-800/80 font-medium">
                {studentName}의 롤링페이퍼가 고화질 PNG 이미지로 완성되었습니다
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-black/10 hover:bg-black/20 flex items-center justify-center text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          
          {loading && (
            <div className="py-24 text-center">
              <div className="w-12 h-12 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-sm font-bold text-slate-800 font-jua">
                롤링페이퍼를 고화질 이미지로 변환 중입니다...
              </p>
              <p className="text-xs text-slate-500 mt-1">
                폰트와 스티커를 정성껏 렌더링하고 있어요!
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={generateImage}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>다시 시도하기</span>
              </button>
            </div>
          )}

          {!loading && dataUrl && (
            <div className="space-y-4">
              {/* File name input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  저장할 파일명
                </label>
                <input
                  type="text"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-rose-400 font-mono"
                />
              </div>

              {/* Image Preview Box */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 shadow-inner max-h-[380px] overflow-y-auto p-2">
                <img
                  src={dataUrl}
                  alt="롤링페이퍼 완성 이미지"
                  className="w-full h-auto rounded-xl shadow-xs"
                />
              </div>

              {/* Helpful tips */}
              <div className="p-3 bg-[#FFFDE8] rounded-xl border border-[#FFCA88] text-[#6d4411] text-xs flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-[#DE7272] shrink-0 mt-0.5" />
                <div>
                  <strong>인쇄 팁:</strong> A3 크기(또는 A4)로 인쇄하시면 짧은 편지와 긴 편지가 한 장에 시원하게 꽉 차서 멋진 선물이 됩니다! 인쇄 대화상자에서 용지 크기를 <strong>A3</strong>로 지정해주세요.
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-200 text-xs font-bold cursor-pointer"
          >
            취소
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
              title="A3 또는 A4 인쇄 / PDF 파일로 저장하기"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-600" />
              <span>A3 / A4 인쇄 (PDF)</span>
            </button>

            <button
              type="button"
              disabled={loading || !dataUrl}
              onClick={handleCopyToClipboard}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 disabled:opacity-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '복사됨!' : '클립보드 복사'}</span>
            </button>

            <button
              type="button"
              disabled={loading || !dataUrl}
              onClick={handleDownload}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#DE7272] to-[#FFCA88] hover:from-[#c95d5d] hover:to-[#f0b56e] disabled:opacity-50 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FFF6A9]" />
              <span>PNG 파일 다운로드</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
