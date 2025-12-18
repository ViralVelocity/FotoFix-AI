
import React, { useState, useCallback, useRef, useEffect } from 'react';
import Header from './components/Header';
import ImageCanvas from './components/ImageCanvas';
import BatchPanel from './components/BatchPanel';
import { editImage, eraseWithMask } from './services/geminiService';
import { ImageState, ProcessingStatus, BatchItem } from './types';
import applyFilters from './utils/applyFilters';
import scaleImage from './utils/scaleImage';
import applyReflection from './utils/applyReflection';
import sharpenImage from './utils/sharpenImage';
import applyVignette from './utils/applyVignette';
import applyColorBalance from './utils/applyColorBalance';
import applyPredefinedFilter, { FilterType } from './utils/applyPredefinedFilter';
import { createImage } from './utils/cropImage';

const SUGGESTED_PROMPTS = [
  "Remove background",
  "Add a clean white studio background",
  "Remove all reflections and dust",
  "Make the lighting more professional",
  "Enhance colors for e-commerce",
  "Add a subtle ground shadow"
];

const PREDEFINED_FILTERS: FilterType[] = ['None', 'Vintage', 'Grayscale', 'Sepia', 'Warm', 'Cool'];

const BACKGROUND_PRESETS = [
  { name: 'Pure White', value: '#ffffff', type: 'solid' },
  { name: 'Off-White', value: '#fcfcfc', type: 'solid' },
  { name: 'Soft Grey', value: '#f0f0f0', type: 'solid' },
  { name: 'Warm Beige', value: '#f5f5dc', type: 'solid' },
  { name: 'Cool Blue', value: '#e0f2fe', type: 'solid' },
  { name: 'Dark Studio', value: '#1a1a1a', type: 'solid' },
  { name: 'Grey Gradient', value: 'linear-gradient(to bottom, #ffffff, #d1d5db)', type: 'gradient' },
  { name: 'Warm Gradient', value: 'linear-gradient(to bottom, #fff7ed, #ffedd5)', type: 'gradient' },
  { name: 'Blue Sky', value: 'linear-gradient(to bottom, #f0f9ff, #bae6fd)', type: 'gradient' },
  { name: 'Luxury Gold', value: 'linear-gradient(to bottom, #fefce8, #fef08a)', type: 'gradient' },
];

const QUICK_REMOVE_OPTIONS = [
  "Dust and specs",
  "Price tags",
  "Charging cables",
  "Packaging wrinkles",
  "Watermarks",
  "Unwanted shadows"
];

const App: React.FC = () => {
  const [images, setImages] = useState<ImageState>({
    original: null,
    history: [],
    currentIndex: -1
  });
  
  const currentImage = images.currentIndex >= 0 ? images.history[images.currentIndex] : null;

  const [status, setStatus] = useState<ProcessingStatus>({
    isProcessing: false,
    message: ''
  });
  const [isCropping, setIsCropping] = useState(false);
  const [isBrushMode, setIsBrushMode] = useState(false);
  const [brushSize, setBrushSize] = useState(30);
  const [prompt, setPrompt] = useState('');
  
  // Batch processing state
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);

  // Adjustment States
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [isAdjusting, setIsAdjusting] = useState(false);

  // Color Balance States
  const [temperature, setTemperature] = useState(0);
  const [tint, setTint] = useState(0);
  const [isColorAdjusting, setIsColorAdjusting] = useState(false);

  // Background States
  const [isBackgroundMode, setIsBackgroundMode] = useState(false);
  const [customBgColor, setCustomBgColor] = useState('#ffffff');

  // Object Removal States
  const [isRemoveMode, setIsRemoveMode] = useState(false);
  const [removeObjectText, setRemoveObjectText] = useState('');

  // Scaling States
  const [isScaling, setIsScaling] = useState(false);
  const [scaleFactor, setScaleFactor] = useState(100); // percentage
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });

  // Sharpening States
  const [isSharpening, setIsSharpening] = useState(false);
  const [sharpenAmount, setSharpenAmount] = useState(30); // percentage

  // Vignette States
  const [isVignette, setIsVignette] = useState(false);
  const [vignetteAmount, setVignetteAmount] = useState(40); // percentage

  // Filter States
  const [isFiltering, setIsFiltering] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('None');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentImage) {
      createImage(currentImage).then(img => {
        setDimensions({ w: img.width, h: img.height });
      });
    }
  }, [currentImage]);

  const addToHistory = (newImageData: string) => {
    setImages(prev => {
      const newHistory = prev.history.slice(0, prev.currentIndex + 1);
      newHistory.push(newImageData);
      return {
        ...prev,
        history: newHistory,
        currentIndex: newHistory.length - 1
      };
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files) as File[];
    
    if (fileList.length > 1 || batchItems.length > 0) {
      fileList.forEach((file: File) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target?.result as string;
          setBatchItems(prev => [...prev, {
            id: Math.random().toString(36).substr(2, 9),
            original: base64,
            current: base64,
            status: 'pending'
          }]);
        };
        reader.readAsDataURL(file as Blob);
      });
      if (!currentImage && fileList.length > 0) {
         const reader = new FileReader();
         reader.onload = (event) => {
           const base64 = event.target?.result as string;
           setImages({ original: base64, history: [base64], currentIndex: 0 });
         };
         reader.readAsDataURL(fileList[0] as Blob);
      }
    } else if (fileList.length > 0) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setImages({
          original: base64,
          history: [base64],
          currentIndex: 0
        });
        resetTools();
      };
      reader.readAsDataURL(fileList[0] as Blob);
    }
    if (e.target) e.target.value = '';
  };

  const resetTools = () => {
    setBrightness(100);
    setContrast(100);
    setTemperature(0);
    setTint(0);
    setIsAdjusting(false);
    setIsColorAdjusting(false);
    setIsScaling(false);
    setIsSharpening(false);
    setIsVignette(false);
    setIsFiltering(false);
    setIsBackgroundMode(false);
    setIsRemoveMode(false);
    setIsBrushMode(false);
    setRemoveObjectText('');
    setSelectedFilter('None');
    setScaleFactor(100);
    setSharpenAmount(30);
    setVignetteAmount(0);
    setIsCropping(false);
  };

  const handleEdit = async (customPrompt?: string, customMessage?: string) => {
    const activePrompt = customPrompt || prompt;
    if (!activePrompt || !currentImage) return;

    if (batchItems.length > 0 && confirm(`Apply this change to all ${batchItems.length} images in the queue?`)) {
      await startBatchProcessing(activePrompt, customMessage);
      return;
    }

    setStatus({ isProcessing: true, message: customMessage || 'Gemini is processing...' });
    try {
      let imageToEdit = currentImage;
      if (isAdjusting && (brightness !== 100 || contrast !== 100)) imageToEdit = await applyFilters(currentImage, brightness, contrast);
      if (isColorAdjusting && (temperature !== 0 || tint !== 0)) imageToEdit = await applyColorBalance(imageToEdit, temperature, tint);

      const result = await editImage(imageToEdit, activePrompt);
      addToHistory(result);
      setPrompt('');
      resetTools();
    } catch (err: any) {
      alert(err.message || "An error occurred during editing.");
    } finally {
      setStatus({ isProcessing: false, message: '' });
    }
  };

  const startBatchProcessing = async (activePrompt: string, customMessage?: string) => {
    setIsBatchProcessing(true);
    setStatus({ isProcessing: true, message: customMessage || 'Starting batch process...' });
    const updatedItems = [...batchItems];
    for (let i = 0; i < updatedItems.length; i++) {
      const item = updatedItems[i];
      if (item.status === 'completed') continue;
      setBatchItems(prev => prev.map(p => p.id === item.id ? { ...p, status: 'processing' } : p));
      setStatus({ isProcessing: true, message: `${customMessage || 'Processing'} image ${i + 1} of ${updatedItems.length}...` });
      try {
        const result = await editImage(item.current, activePrompt);
        setBatchItems(prev => prev.map(p => p.id === item.id ? { ...p, current: result, status: 'completed' } : p));
        if (item.original === images.original) {
          addToHistory(result);
        }
      } catch (err: any) {
        setBatchItems(prev => prev.map(p => p.id === item.id ? { ...p, status: 'error', error: err.message } : p));
      }
    }
    setIsBatchProcessing(false);
    setStatus({ isProcessing: false, message: '' });
    setPrompt('');
    resetTools();
  };

  const handleAutoEnhance = async () => {
    if (!currentImage) return;
    const p = "Professionally enhance this product photo for a high-end e-commerce store. Automatically adjust the white balance, normalize exposure, increase micro-contrast to show texture, subtly sharpen the edges of the product, and reduce any digital noise. Ensure the product colors look vibrant yet accurate. The output should look like it was shot in a professional lighting studio.";
    handleEdit(p, "AI is enhancing your product photo...");
  };

  const handleRemoveBackground = async () => {
    if (!currentImage) return;
    const p = "Remove the background of this product image completely. Isolate the product precisely. Return the product on a pure, clean white background.";
    handleEdit(p, "Removing background...");
  };

  const handleRemoveObject = async (objectDescription?: string) => {
    const target = objectDescription || removeObjectText;
    if (!currentImage || !target) return;
    const p = `Carefully remove "${target}" from this image. Use high-quality inpainting to fill the resulting gap.`;
    handleEdit(p, `Erasing ${target}...`);
  };

  const handleBrushErase = async (maskBase64: string) => {
    if (!currentImage) return;
    setStatus({ isProcessing: true, message: "AI is erasing selected area..." });
    try {
      const result = await eraseWithMask(currentImage, maskBase64);
      addToHistory(result);
      resetTools();
    } catch (err: any) {
      alert(err.message || "Failed to erase object.");
    } finally {
      setStatus({ isProcessing: false, message: "" });
    }
  };

  const handleApplyBackground = async (bgValue: string, isGradient: boolean = false) => {
    if (!currentImage) return;
    const p = isGradient 
      ? `Isolate product and place on background with style: ${bgValue}. Match lighting and shadows.`
      : `Isolate product and fill background with solid color ${bgValue}. Ensure realistic contact shadows.`;
    handleEdit(p, "Applying new background...");
  };

  const saveCroppedImage = (croppedImage: string) => {
    addToHistory(croppedImage);
    resetTools();
  };

  const handleApplyAdjustments = async () => {
    if (!currentImage) return;
    setStatus({ isProcessing: true, message: 'Applying adjustments...' });
    try {
      const filteredImage = await applyFilters(currentImage, brightness, contrast);
      addToHistory(filteredImage);
      resetTools();
    } catch (err: any) { alert("Failed to apply adjustments."); } 
    finally { setStatus({ isProcessing: false, message: '' }); }
  };

  const handleApplyColorBalance = async () => {
    if (!currentImage) return;
    setStatus({ isProcessing: true, message: 'Applying color balance...' });
    try {
      const coloredImage = await applyColorBalance(currentImage, temperature, tint);
      addToHistory(coloredImage);
      resetTools();
    } catch (err: any) { alert("Failed to apply color balance."); }
    finally { setStatus({ isProcessing: false, message: '' }); }
  };

  const handleApplySharpen = async () => {
    if (!currentImage) return;
    setStatus({ isProcessing: true, message: 'Enhancing details...' });
    try {
      const sharpened = await sharpenImage(currentImage, sharpenAmount / 100);
      addToHistory(sharpened);
      resetTools();
    } catch (err: any) { alert("Failed to sharpen image."); }
    finally { setStatus({ isProcessing: false, message: '' }); }
  };

  const handleApplyPredefinedFilter = async (filter: FilterType) => {
    if (!currentImage || filter === 'None') return;
    setStatus({ isProcessing: true, message: `Applying ${filter} filter...` });
    try {
      const filtered = await applyPredefinedFilter(currentImage, filter);
      addToHistory(filtered);
      resetTools();
    } catch (err: any) { alert(`Failed to apply ${filter} filter.`); }
    finally { setStatus({ isProcessing: false, message: '' }); }
  };

  const undo = () => {
    if (images.currentIndex <= 0) return;
    setImages(prev => ({ ...prev, currentIndex: prev.currentIndex - 1 }));
    resetTools();
  };

  const redo = () => {
    if (images.currentIndex >= images.history.length - 1) return;
    setImages(prev => ({ ...prev, currentIndex: prev.currentIndex + 1 }));
    resetTools();
  };

  const reset = () => {
    if (confirm("Reset to original image? All edits will be lost.")) {
      setImages(prev => ({ ...prev, history: [prev.original!], currentIndex: 0 }));
      resetTools();
    }
  };

  const downloadImage = () => {
    if (!currentImage) return;
    const link = document.createElement('a');
    link.href = currentImage;
    link.download = `edited-product-${Date.now()}.png`;
    link.click();
  };

  const downloadAllBatch = () => {
    batchItems.filter(i => i.status === 'completed').forEach((item, index) => {
      setTimeout(() => {
        const link = document.createElement('a');
        link.href = item.current;
        link.download = `batch-product-${index + 1}-${Date.now()}.png`;
        link.click();
      }, index * 300);
    });
  };

  const toggleTool = (tool: 'adjust' | 'sharpen' | 'vignette' | 'scale' | 'filter' | 'color' | 'background' | 'remove' | 'brush') => {
    setIsAdjusting(tool === 'adjust' ? !isAdjusting : false);
    setIsSharpening(tool === 'sharpen' ? !isSharpening : false);
    setIsVignette(tool === 'vignette' ? !isVignette : false);
    setIsScaling(tool === 'scale' ? !isScaling : false);
    setIsFiltering(tool === 'filter' ? !isFiltering : false);
    setIsColorAdjusting(tool === 'color' ? !isColorAdjusting : false);
    setIsBackgroundMode(tool === 'background' ? !isBackgroundMode : false);
    setIsRemoveMode(tool === 'remove' ? !isRemoveMode : false);
    setIsBrushMode(tool === 'brush' ? !isBrushMode : false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800">Editor Workspace</h2>
            <div className="flex gap-1 overflow-x-auto pb-2 sm:pb-0 scrollbar-hide max-w-full">
              {currentImage && !isCropping && !isBrushMode && (
                <>
                   <button onClick={() => toggleTool('adjust')} disabled={status.isProcessing} className={`p-2 rounded-lg transition-colors flex items-center gap-1 px-2.5 flex-shrink-0 ${isAdjusting ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-200'}`} title="Brightness & Contrast">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                    <span className="text-xs font-semibold hidden sm:inline">Adjust</span>
                  </button>
                  <button onClick={() => toggleTool('color')} disabled={status.isProcessing} className={`p-2 rounded-lg transition-colors flex items-center gap-1 px-2.5 flex-shrink-0 ${isColorAdjusting ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-200'}`} title="Color Balance">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>
                    <span className="text-xs font-semibold hidden sm:inline">Color</span>
                  </button>
                  <button onClick={() => toggleTool('sharpen')} disabled={status.isProcessing} className={`p-2 rounded-lg transition-colors flex items-center gap-1 px-2.5 flex-shrink-0 ${isSharpening ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-200'}`} title="Sharpen Image">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    <span className="text-xs font-semibold hidden sm:inline">Sharpen</span>
                  </button>
                  <button onClick={() => toggleTool('brush')} disabled={status.isProcessing} className={`p-2 rounded-lg transition-colors flex items-center gap-1 px-2.5 flex-shrink-0 ${isBrushMode ? 'bg-rose-100 text-rose-700' : 'text-slate-600 hover:bg-slate-200'}`} title="Brush Erase">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                    <span className="text-xs font-semibold hidden sm:inline">Brush Erase</span>
                  </button>
                  <button onClick={() => toggleTool('remove')} disabled={status.isProcessing} className={`p-2 rounded-lg transition-colors flex items-center gap-1 px-2.5 flex-shrink-0 ${isRemoveMode ? 'bg-rose-100 text-rose-700' : 'text-slate-600 hover:bg-slate-200'}`} title="Remove Object">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    <span className="text-xs font-semibold hidden sm:inline">Quick Erase</span>
                  </button>
                  <button onClick={() => toggleTool('background')} disabled={status.isProcessing} className={`p-2 rounded-lg transition-colors flex items-center gap-1 px-2.5 flex-shrink-0 ${isBackgroundMode ? 'bg-indigo-100 text-indigo-700' : 'text-slate-600 hover:bg-slate-200'}`} title="Change Background">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" /></svg>
                    <span className="text-xs font-semibold hidden sm:inline">Background</span>
                  </button>
                </>
              )}
              <div className="w-px h-8 bg-slate-200 mx-1 hidden sm:block self-center flex-shrink-0"></div>
              <button onClick={undo} disabled={images.currentIndex <= 0 || status.isProcessing || isCropping || isBrushMode} className="p-2 text-slate-600 hover:bg-slate-200 rounded-lg disabled:opacity-30 transition-colors flex-shrink-0" title="Undo"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg></button>
              <button onClick={redo} disabled={images.currentIndex >= images.history.length - 1 || status.isProcessing || isCropping || isBrushMode} className="p-2 text-slate-600 hover:bg-slate-200 rounded-lg disabled:opacity-30 transition-colors flex-shrink-0" title="Redo"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10H11a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" /></svg></button>
              <button onClick={reset} disabled={!images.original || status.isProcessing || isCropping || isBrushMode} className="p-2 text-slate-600 hover:bg-slate-200 rounded-lg disabled:opacity-30 transition-colors flex-shrink-0" title="Reset"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg></button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="md:col-span-3">
              <ImageCanvas 
                original={images.original} 
                current={currentImage} 
                isProcessing={status.isProcessing}
                isCropping={isCropping}
                isBrushMode={isBrushMode}
                brushSize={brushSize}
                onCancelCrop={() => setIsCropping(false)}
                onSaveCrop={saveCroppedImage}
                onApplyMask={handleBrushErase}
                onCancelBrush={() => setIsBrushMode(false)}
                brightness={brightness}
                contrast={contrast}
                vignette={isVignette ? vignetteAmount : 0}
                temperature={isColorAdjusting ? temperature : 0}
                tint={isColorAdjusting ? tint : 0}
                selectedFilter={isFiltering ? selectedFilter : 'None'}
                sharpen={isSharpening ? sharpenAmount : 0}
              />
            </div>
            <div className="md:col-span-1">
              <BatchPanel 
                items={batchItems} 
                isProcessing={isBatchProcessing}
                onRemove={(id) => setBatchItems(prev => prev.filter(p => p.id !== id))}
                onClear={() => setBatchItems([])}
                onDownloadAll={downloadAllBatch}
              />
            </div>
          </div>

          {!currentImage && batchItems.length === 0 && (
            <div className="text-center p-12 border-2 border-dashed border-slate-200 rounded-3xl bg-white shadow-sm">
              <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">Upload your product photos</h3>
              <p className="text-slate-500 mb-8 max-w-sm mx-auto text-sm">Upload single or multiple images to remove backgrounds, enhance colors, and more with AI.</p>
              <button onClick={() => fileInputRef.current?.click()} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-10 rounded-2xl shadow-xl transition-all active:scale-95">Select Files</button>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*" multiple />
            </div>
          )}
        </div>

        <div className="space-y-6">
          {currentImage && !isCropping && !isBrushMode && (
             <div className="grid grid-cols-1 gap-3">
               <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-1 rounded-2xl shadow-lg">
                  <button onClick={handleAutoEnhance} disabled={status.isProcessing} className={`w-full bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-3 group backdrop-blur-sm ${status.isProcessing && status.message.includes('enhancing') ? 'animate-pulse' : ''}`}>
                    {status.isProcessing && status.message.includes('enhancing') ? (
                      <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>Enhancing...</>
                    ) : (
                      <><span className="text-xl group-hover:scale-125 transition-transform">✨</span>Magic Auto-Enhance</>
                    )}
                  </button>
               </div>
               <div className="bg-gradient-to-br from-teal-500 to-emerald-600 p-1 rounded-2xl shadow-md">
                  <button onClick={handleRemoveBackground} disabled={status.isProcessing} className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-3 group backdrop-blur-sm">
                    {status.isProcessing && status.message.includes('Removing') ? (
                      <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>Removing...</>
                    ) : (
                      <><span className="text-xl group-hover:scale-125 transition-transform">✂️</span>Remove Background</>
                    )}
                  </button>
               </div>
             </div>
          )}

          {isBrushMode && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-indigo-200 animate-in fade-in slide-in-from-top-4">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                Brush Size
              </h3>
              <div className="space-y-4">
                <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                  <span>Size</span>
                  <span>{brushSize}px</span>
                </div>
                <input type="range" min="5" max="100" value={brushSize} onChange={(e) => setBrushSize(parseInt(e.target.value))} className="w-full accent-rose-500" />
                <p className="text-[10px] text-slate-400 italic">Brush over the objects you want the AI to remove or inpaint.</p>
              </div>
            </div>
          )}

          {isSharpening && currentImage && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-indigo-200 animate-in fade-in slide-in-from-top-4">
              <h3 className="text-lg font-bold text-slate-800 mb-4">Sharpen Details</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-500 mb-2"><span>Intensity</span><span>{sharpenAmount}%</span></div>
                  <input type="range" min="0" max="100" value={sharpenAmount} onChange={(e) => setSharpenAmount(parseInt(e.target.value))} className="w-full accent-indigo-600" />
                </div>
              </div>
              <div className="mt-6 flex gap-2">
                <button onClick={() => { setSharpenAmount(30); setIsSharpening(false); }} className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button onClick={handleApplySharpen} disabled={status.isProcessing} className="flex-[2] bg-indigo-600 text-white text-xs font-bold py-2 rounded-lg shadow-md transition-all active:scale-95 disabled:opacity-50">Apply</button>
              </div>
            </div>
          )}

          {isAdjusting && currentImage && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-indigo-200 animate-in fade-in slide-in-from-top-4">
              <h3 className="text-lg font-bold text-slate-800 mb-4">Basic Adjustments</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-500 mb-2"><span>Brightness</span><span>{brightness}%</span></div>
                  <input type="range" min="0" max="200" value={brightness} onChange={(e) => setBrightness(parseInt(e.target.value))} className="w-full accent-indigo-600" />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold text-slate-500 mb-2"><span>Contrast</span><span>{contrast}%</span></div>
                  <input type="range" min="0" max="200" value={contrast} onChange={(e) => setContrast(parseInt(e.target.value))} className="w-full accent-indigo-600" />
                </div>
              </div>
              <div className="mt-6 flex gap-2">
                <button onClick={() => { setBrightness(100); setContrast(100); setIsAdjusting(false); }} className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button onClick={handleApplyAdjustments} disabled={status.isProcessing} className="flex-[2] bg-indigo-600 text-white text-xs font-bold py-2 rounded-lg shadow-md transition-all active:scale-95 disabled:opacity-50">Apply</button>
              </div>
            </div>
          )}

          {isRemoveMode && currentImage && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-rose-200 animate-in fade-in slide-in-from-top-4">
              <h3 className="text-lg font-bold text-slate-800 mb-4">Quick Erase</h3>
              <input type="text" value={removeObjectText} onChange={(e) => setRemoveObjectText(e.target.value)} placeholder="e.g., price tag, cable..." className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 outline-none text-sm mb-4" />
              <button onClick={() => handleRemoveObject()} disabled={!removeObjectText || status.isProcessing} className="w-full bg-rose-600 text-white font-bold py-3 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50">Erase Object</button>
            </div>
          )}

          {!isBrushMode && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                Smart Instructions
              </h3>
              <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g., Remove the background and add a soft reflection..." className="w-full h-32 p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm mb-4" disabled={!currentImage || status.isProcessing || isCropping} />
              <button onClick={() => handleEdit()} disabled={!prompt || !currentImage || status.isProcessing || isCropping} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2">
                {status.isProcessing && !status.message.includes('enhancing') && !status.message.includes('Removing') ? (
                  <><div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>Processing...</>
                ) : (
                  <>Apply Changes</>
                )}
              </button>
            </div>
          )}

          {currentImage && !isBrushMode && (
            <button onClick={downloadImage} className="w-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold py-3 rounded-xl shadow-sm transition-all flex items-center justify-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              Download Active Result
            </button>
          )}

          <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
            <p className="text-xs text-indigo-700 leading-relaxed font-medium">
              <span className="font-bold">Pro Tip:</span> Use <span className="underline font-bold">Brush Erase</span> to precisely highlight objects for removal.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
