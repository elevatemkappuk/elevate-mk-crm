import { InjectionToken } from '@angular/core';
import {
  GlobalWorkerOptions,
  TextLayer,
  getDocument,
  type PDFDocumentLoadingTask,
} from 'pdfjs-dist';

export interface DocumentPreviewPdfEngine {
  setWorkerSource(source: string): void;
  getDocument(source: NonNullable<Parameters<typeof getDocument>[0]>): PDFDocumentLoadingTask;
  createTextLayer(options: ConstructorParameters<typeof TextLayer>[0]): TextLayer;
}

export const DOCUMENT_PREVIEW_PDF_ENGINE = new InjectionToken<DocumentPreviewPdfEngine>(
  'DOCUMENT_PREVIEW_PDF_ENGINE',
  {
    providedIn: 'root',
    factory: () => ({
      setWorkerSource: source => { GlobalWorkerOptions.workerSrc = source; },
      getDocument,
      createTextLayer: options => new TextLayer(options),
    }),
  },
);
