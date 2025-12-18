
import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../utils/cropImage';
import { FilterType, FILTER_MAP } from '../utils/applyPredefinedFilter';

interface ImageCanvasProps {
  original: string | null;
  current: string | null;
  isProcessing: boolean;
  isCropping: boolean;
  isBrushMode?: boolean;
  brushSize?: number;
  onCancelCrop: () => void;
  onSaveCrop: (croppedImage: string) => void;
  onApplyMask?: (maskBase64: string) => void;
  onCancelBrush?: () => void;
  brightness?: number;
  contrast?: number;
  vignette?: number;
  temperature?: number;
  tint?: number;
  selectedFilter?: FilterType;
  sharpen?: number;
}

const ImageCanvas: React.FC<ImageCanvasProps> = ({ 
  original, 
  current, 
  isProcessing, 
  isCropping,
  isBrushMode = false,
  brushSize = 25,
  onCancelCrop,
  onSaveCrop,
  onApplyMask,
  onCancelBrush,
  brightness = 100,
  contrast = 100,
  vignette = 0,
  temperature = 0,
  tint = 0,
  selectedFilter = 'None',
  sharpen = 0
}) => {
  const [showOriginal, setShowOriginal] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState<number | undefined>(1);
  const [customRatio, setCustomRatio] = useState({ w: 4, h: 3 });
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);

  // Drawing state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const onCropComplete = useCallback((_croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleApplyCrop = async () => {
    if (current && croppedAreaPixels) {
      try {
        const croppedImage = await getCroppedImg(current, croppedAreaPixels);
        onSaveCrop(croppedImage);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawn(false);
      }
    }
  };

  const getMaskBase64 = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return null;

    tempCtx.fillStyle = 'black';
    tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

    tempCtx.drawImage(canvas, 0, 0);
    const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = 255;
      }
    }
    tempCtx.putImageData(imageData, 0, 0);

    return tempCanvas.toDataURL('image/png');
  };

  const handleEraseAction = () => {
    const mask = getMaskBase64();
    if (mask && onApplyMask) {
      onApplyMask(mask);
    }
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isBrushMode) return;
    setIsDrawing(true);
    draw(e);
  };

  const endDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.beginPath();
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !isBrushMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let x, y;

    if ('touches' in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 0, 255, 0.6)';

    ctx.lineTo(x * scaleX, y * scaleY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x * scaleX, y * scaleY);
    setHasDrawn(true);
  };

  useEffect(() => {
    if (isBrushMode && current) {
      const img = new Image();
      img.src = current;
      img.onload = () => {
        if (canvasRef.current) {
          canvasRef.current.width = img.width;
          canvasRef.current.height = img.height;
        }
      };
    }
  }, [isBrushMode, current]);

  const colorFilterId = useMemo(() => `color-balance-${Math.random().toString(36).substr(2, 9)}`, []);
  const sharpenFilterId = useMemo(() => `sharpen-${Math.random().toString(36).substr(2, 9)}`, []);

  const matrixValues = useMemo(() => {
    const t = (temperature / 2) / 255; 
    const p = (tint / 2) / 255;
    const rOffset = t + p;
    const gOffset = t - p;
    const bOffset = -t + p;
    return [1, 0, 0, 0, rOffset, 0, 1, 0, 0, gOffset, 0, 0, 1, 0, bOffset, 0, 0, 0, 1, 0].join(' ');
  }, [temperature, tint]);

  const sharpenMatrix = useMemo(() => {
    const a = sharpen / 100;
    return `0 -${a} 0 -${a} ${1 + 4 * a} -${a} 0 -${a} 0`;
  }, [sharpen]);

  const handleCustomRatioChange = (field: 'w' | 'h', value: string) => {
    const num = parseFloat(value) || 1;
    const next = { ...customRatio, [field]: num };
    setCustomRatio(next);
    setAspect(next.w / next.h);
  };

  if (!current && !isProcessing) {
    return (
      <div className="w-full aspect-square md:aspect-video bg-slate-100 rounded-2xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 shadow-sm transition-all duration-300">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-2 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <p>No image uploaded yet</p>
      </div>
    );
  }

  if (isCropping && current) {
    const isCustomActive = aspect !== undefined && ![1, 4/3, 16/9, 2/3].includes(aspect);

    return (
      <div className="relative w-full aspect-square md:aspect-video bg-slate-900 rounded-2xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.12)] group border border-slate-200/10">
        <div className="absolute inset-0 z-10">
          <Cropper
            image={current}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onCropComplete={onCropComplete}
            onZoomChange={setZoom}
          />
        </div>
        
        <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-col gap-3 bg-slate-900/80 backdrop-blur-md p-4 rounded-xl border border-white/10 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Free', value: undefined },
                { label: '1:1', value: 1 },
                { label: '4:3', value: 4/3 },
                { label: '16:9', value: 16/9 },
                { label: '2:3', value: 2/3 }
              ].map((ratio) => (
                <button
                  key={ratio.label}
                  onClick={() => setAspect(ratio.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    aspect === ratio.value && !isCustomActive
                      ? 'bg-indigo-600 text-white' 
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {ratio.label}
                </button>
              ))}
              
              <div className="flex items-center gap-1 bg-white/5 px-2 rounded-lg border border-white/10">
                <span className="text-[10px] text-white/50 font-bold uppercase mr-1">Custom</span>
                <input 
                  type="number" 
                  value={customRatio.w} 
                  onChange={(e) => handleCustomRatioChange('w', e.target.value)}
                  className="w-10 bg-transparent text-white text-xs font-bold focus:outline-none"
                  placeholder="W"
                />
                <span className="text-white/50 text-xs">:</span>
                <input 
                  type="number" 
                  value={customRatio.h} 
                  onChange={(e) => handleCustomRatioChange('h', e.target.value)}
                  className="w-10 bg-transparent text-white text-xs font-bold focus:outline-none"
                  placeholder="H"
                />
              </div>
            </div>
            
            <div className="flex gap-2 ml-auto">
              <button
                onClick={onCancelCrop}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-semibold transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyCrop}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold shadow-lg transition-all active:scale-95"
              >
                Apply Crop
              </button>
            </div>
          </div>
        </div>

        <div className="absolute top-4 left-4 z-20 bg-indigo-600 text-white px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider shadow-lg">
          Crop Mode
        </div>
      </div>
    );
  }

  const baseFilters = `brightness(${brightness}%) contrast(${contrast}%)`;
  const predefinedFilter = selectedFilter !== 'None' ? ` ${FILTER_MAP[selectedFilter]}` : '';
  let svgFilters = "";
  if (!showOriginal) {
    if (temperature !== 0 || tint !== 0) svgFilters += ` url(#${colorFilterId})`;
    if (sharpen > 0) svgFilters += ` url(#${sharpenFilterId})`;
  }

  const filterStyle = {
    filter: `${baseFilters}${predefinedFilter}${svgFilters}`
  };

  const vignetteStyle: React.CSSProperties = {
    background: `radial-gradient(circle, transparent 40%, rgba(0, 0, 0, ${(vignette / 100) * 0.8}) 100%)`,
    pointerEvents: 'none'
  };

  return (
    <div className="relative w-full aspect-square md:aspect-video bg-slate-900 rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.1)] border border-slate-200/5 transition-shadow duration-500">
      <svg width="0" height="0" className="absolute">
        <defs>
          <filter id={colorFilterId} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={matrixValues} />
          </filter>
          <filter id={sharpenFilterId}>
            <feConvolveMatrix order="3" kernelMatrix={sharpenMatrix} preserveAlpha="true" />
          </filter>
        </defs>
      </svg>

      {isProcessing && (
        <div className="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm flex flex-col items-center justify-center text-white">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="font-medium">Magically editing your photo...</p>
        </div>
      )}

      {current && (
        <>
          <div className="relative w-full h-full flex items-center justify-center">
            <img 
              src={showOriginal ? original! : current} 
              alt="Product Workspace" 
              className="max-w-full max-h-full object-contain"
              style={showOriginal ? {} : filterStyle}
            />
            {isBrushMode && (
              <canvas
                ref={canvasRef}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={endDrawing}
                onMouseLeave={endDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={endDrawing}
                className="absolute inset-0 z-40 cursor-crosshair w-full h-full object-contain"
              />
            )}
          </div>
          {!showOriginal && !isCropping && !isBrushMode && (
            <div className="absolute inset-0 transition-opacity duration-200" style={vignetteStyle} />
          )}
        </>
      )}

      {isBrushMode && (
        <div className="absolute bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 bg-slate-900/90 backdrop-blur-md p-3 rounded-xl border border-white/10 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="text-white text-xs font-bold uppercase tracking-wider hidden sm:block">Brush Erase</div>
            <button onClick={clearCanvas} className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold">Clear</button>
          </div>
          <div className="flex gap-2">
            <button onClick={onCancelBrush} className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-sm font-semibold">Cancel</button>
            <button 
              onClick={handleEraseAction} 
              disabled={!hasDrawn || isProcessing}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-bold shadow-lg transition-all active:scale-95 disabled:opacity-50"
            >
              Erase Selected
            </button>
          </div>
        </div>
      )}

      {current && original && !isProcessing && !isCropping && !isBrushMode && (
        <div className="absolute bottom-4 right-4 z-10 flex gap-2">
          <button
            onMouseDown={() => setShowOriginal(true)}
            onMouseUp={() => setShowOriginal(false)}
            onMouseLeave={() => setShowOriginal(false)}
            className="bg-white/90 hover:bg-white text-slate-900 px-4 py-2 rounded-lg text-sm font-semibold shadow-xl border border-slate-100 transition-all active:scale-95 select-none"
          >
            Hold for Original
          </button>
        </div>
      )}

      {showOriginal && (
        <div className="absolute top-4 left-4 bg-indigo-600 text-white px-2 py-1 rounded text-xs font-bold uppercase tracking-wider animate-pulse shadow-lg">Original View</div>
      )}
    </div>
  );
};

export default ImageCanvas;
