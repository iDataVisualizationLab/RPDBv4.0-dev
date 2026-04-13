/**
 * Registry of forensic evaluation PDFs stored in Azure Blob Storage.
 * Blob paths discovered via /list-blobs?prefix=forensic — hash-named files.
 * Update this list as new reports are added — no code changes elsewhere needed.
 */

// Falls back to Azure production URL if API_BASE_URL is not set
export const AZURE_PROXY =
  `${process.env.API_BASE_URL ?? 'https://txrpdb-backend.azurewebsites.net'}/download-proxy?path=`;

export interface ForensicPdf {
  sectionId: string;
  pdfName: string;
  /** Blob path as stored in Azure (used after the proxy ?path= parameter) */
  azurePath: string;
}

export const FORENSIC_PDFS: ForensicPdf[] = [
  {
    sectionId: 'forensic-pdf-1',
    pdfName: 'BW8/IH45 Pavement Evaluation',
    azurePath: 'forensic_evaluations/files/05fe48698d7d8befc67ed330d8a77ca3849acce85c2da356298053dab485188a.pdf',
  },
  {
    sectionId: 'forensic-pdf-2',
    pdfName: 'Pavement Evaluation of SH 183 Bryant Irvin Road',
    azurePath: 'forensic_evaluations/files/090fa173fda5fe998e77ab3a53963bedd93509c8d1648eb17a8c151a53c8826a.pdf',
  },
  {
    sectionId: 'forensic-pdf-3',
    pdfName: 'FM 2094 Pavement Evaluation',
    azurePath: 'forensic_evaluations/files/19296391baceb14fd6b0f5ba1987c832fbc3919f1d587a4298748469e131c1dc.pdf',
  },
  {
    sectionId: 'forensic-pdf-4',
    pdfName: 'SS 261 Pavement Evaluation',
    azurePath: 'forensic_evaluations/files/9bf800ddb018c05d4a2d74a84f553299283569eb400e3650a2400748c9f968f3.pdf',
  },
  {
    sectionId: 'forensic-pdf-5',
    pdfName: 'RCC Pavement Evaluation (Leakey)',
    azurePath: 'forensic_evaluations/files/aa5086f70422ba91c85fdf2257ef7cab395882a087360cb0daa525421feabd45.pdf',
  },
  {
    sectionId: 'forensic-pdf-6',
    pdfName: 'RCC Pavement Evaluation (Leakey) — Appendix',
    azurePath: 'forensic_evaluations/files/c04a87f4917d3e975d233f8b2809992a7c044e2bed16044ae1b56fade47c3cc3.pdf',
  },
  {
    sectionId: 'forensic-pdf-7',
    pdfName: 'SS5 Pavement Evaluation',
    azurePath: 'forensic_evaluations/files/cfa7d0780e94c8267c79d3b54b98f768b2e5187a691e2d29dd1d9dbe703cf2a9.pdf',
  },
  {
    sectionId: 'forensic-pdf-8',
    pdfName: 'Pavement Evaluation of IH 20',
    azurePath: 'forensic_evaluations/files/faa397a19d67b5e81c8e44cad329b3a3504e046f703563e0f54add2093af0658.pdf',
  },
];
