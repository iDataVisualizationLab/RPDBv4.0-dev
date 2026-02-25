export interface Resource {
  intId: number;
  strName: string;
  strIcon?: string;     // Iconify icon
  strPath: string;      // Path to the page like "/general/pmis/"
  intLevel: number;
  intParentId?: number;
  strRemark?: string;
  blnIsDeleted?: boolean;
  dtmCreatedAt: string;
  dtmUpdatedAt?: string;
  strUpdatedBy?: string;
}

export interface SectionDataSummary {
  intId: number;
  features: any;
  strName: string;
  HighwayName?: string;
  GeoWKT?: string;
  GeoType?: string;
}

export interface SectionData {
  SectionId: number;
  SectionName: string;

  ResourceId?: number;
  ResourceName?: string;

  HighwayId?: number;
  HighwayName?: string;

  CountyId?: number;
  CountyName?: string;

  DirectionId?: number;
  DirectionName?: string;

  ShoulderTypeId?: number;
  ShoulderTypeName?: string;

  TiningDirectionId?: number;
  TiningDirectionName?: string;

  SurfaceTextureId?: number;
  SurfaceTextureName?: string;

  DrainageTypeId?: number;
  DrainageTypeName?: string;

  PavementTypeId?: number;
  PavementTypeName?: string;

  BaseTypeId?: number;
  BaseTypeName?: string;

  SubgradeTreatId?: number;
  SubgradeTreatName?: string;

  intReferenceMarkerStart?: number;
  fltDisplacementStart?: number;
  intReferenceMarkerEnd?: number;
  fltDisplacementEnd?: number;

  fltMilePointStart?: number;
  fltMilePointEnd?: number;

  geoShape?: any;
  intConstructionYear?: number;

  strVerticalAlignment?: string;
  strHorizontalAlignment?: string;

  strConductedAgency?: string;
  datStart?: string;
  datEnd?: string;
  datConductedDate?: string;
  chrConductedDatePrecision?: "Y" | "M" | "D";
  strSummary?: string;
  strStudyNumber?: string;

  intNoOfLanes?: number;
  strSurveyedLane?: string;

  fltThicknessOfPavement?: number;
  fltThicknessOfBaseType?: number;
  fltThicknessOfSubgradeTreat?: number;

  strRemark?: string;

  blnIsDeleted?: boolean;
  dtmCreatedAt?: string;
  dtmUpdatedAt?: string;
  strUpdatedBy?: string;
}

export interface SectionDataDetail {
  intId: number;
  strName: string;

  ResourceId: number;
  ResourceName: string;

  HighwayId?: number;
  HighwayName?: string;

  CountyId?: number;
  CountyName?: string;

  DirectionId?: number;
  DirectionName?: string;

  intReferenceMarkerStart?: number;
  fltDisplacementStart?: number;
  intReferenceMarkerEnd?: number;
  fltDisplacementEnd?: number;

  fltMilePointStart?: number;
  fltMilePointEnd?: number;

  GeoWKT?: string;
  GeoType?: string;

  datConstructionDate?: string;
  chrConstructionDatePrecision?: "Y" | "M" | "D";

  strVerticalAlignment?: string;
  strHorizontalAlignment?: string;

  strConductedAgency?: string;
  datStart?: string;
  datEnd?: string;
  datConductedDate?: string;
  chrConductedDatePrecision?: "Y" | "M" | "D";
  strSummary?: string;
  strStudyNumber?: string;

  intNoOfLanes?: number;
  strSurveyedLane?: string;

  ShoulderTypeId?: number;
  ShoulderTypeName?: string;

  TiningDirectionId?: number;
  TiningDirectionName?: string;

  PavementTypes: {
    intId: number;
    strName: string;
    Order: number;
    Thickness?: number;
  }[];

  SurfaceTextures: {
    intId: number;
    strName: string;
    Order: number;
    Thickness?: number;
  }[];

  BaseTypes: {
    intId: number;
    strName: string;
    Order: number;
    Thickness?: number;
  }[];

  SubbaseTypes: {
    intId: number;
    strName: string;
    Order: number;
    Thickness?: number;
  }[];

  SubgradeTreat: {
    intId: number;
    strName: string;
    Order: number;
    Thickness?: number;
  }[];

  AggregateTypes: {
    intId: number;
    strName: string;
  }[];

  DistressTypes: {
    intId: number;
    strName: string;
  }[];
}



export interface SectionSavePayload {
  strName: string;
  intResourceId: number;

  intHighwayId?: number;
  intCountyId?: number;
  intDirectionId?: number;

  intReferenceMarkerStart?: number;
  fltDisplacementStart?: number;
  intReferenceMarkerEnd?: number;
  fltDisplacementEnd?: number;

  fltMilePointStart?: number;
  fltMilePointEnd?: number;

  GeoWKT?: string;

  datConstructionDate?: string;
  chrConstructionDatePrecision?: "Y" | "M" | "D";

  strVerticalAlignment?: string;
  strHorizontalAlignment?: string;

  strConductedAgency?: string;
  datStart?: string;
  datEnd?: string;
  datConductedDate?: string;
  chrConductedDatePrecision?: "Y" | "M" | "D";
  strSummary?: string;
  strStudyNumber?: string;

  intNoOfLanes?: number;
  strSurveyedLane?: string;

  intShoulderTypeId?: number;
  intTiningDirectionId?: number;

  PavementTypes: {
    intPavementTypeId: number;
    intOrder: number;
    fltThickness?: number;
  }[];

  SurfaceTextures: {
    intSurfaceTextureId: number;
    intOrder: number;
    fltThickness?: number;
  }[];

  BaseTypes: {
    intBaseTypeId: number;
    intOrder: number;
    fltThickness?: number;
  }[];

  SubbaseTypes: {
    intSubbaseTypeId: number;
    intOrder: number;
    fltThickness?: number;
  }[];

  SubgradeTreat: {
    intSubgradeTreatId: number;
    intOrder: number;
    fltThickness?: number;
  }[];

  AggregateTypes: {
    intAggregateTypeId: number;
  }[];

  DistressTypes: {
    intDistressTypeId: number;
  }[];
}


export type SectionSaveError = {
  action: 'create' | 'update';
  message: string;
};