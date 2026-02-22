export interface Report {
  intId?: number;

  strName: string;
  strResearchProject: string;
  strAuthors: string;
  strOrganization: string;

  datAssetDate: string;
  chrAssetDatePrecision: "Y" | "M" | "D";
  AssetDateDisplay?: string;

  strUrlPath: string;
  strFilePath: string;
  strImgPath?: string;
  strContentHash?: string;

  strDescription?: string | null;
  strRemark?: string | null;
}
