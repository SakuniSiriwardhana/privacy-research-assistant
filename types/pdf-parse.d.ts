
declare module "pdf-parse/lib/pdf-parse.js" {
  export interface PDFTextItem {
    str?: string;
    transform?: number[];
  }

  export interface PDFPageData {
    pageNumber?: number;

    getTextContent(options?: {
      normalizeWhitespace?: boolean;
      disableCombineTextItems?: boolean;
    }): Promise<{
      items: PDFTextItem[];
    }>;
  }

  interface PDFOptions {
    pagerender?: (pageData: PDFPageData) => Promise<string>;
  }

  interface PDFResult {
    numpages: number;
    text: string;
  }

  export default function pdfParse(
    buffer: Buffer,
    options?: PDFOptions
  ): Promise<PDFResult>;
}
