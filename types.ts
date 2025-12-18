
export interface ImageState {
  original: string | null;
  history: string[];
  currentIndex: number;
}

export interface EditRequest {
  image: string;
  prompt: string;
}

export interface ProcessingStatus {
  isProcessing: boolean;
  message: string;
}

export interface BatchItem {
  id: string;
  original: string;
  current: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
}
