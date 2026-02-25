export interface District {
  DistrictId: number;
  DistrictName: string;
}

export interface County {
  CountyId: number;
  CountyName: string;
  DistrictName?: string;
}

export interface Highway {
  intId: number;
  strName: number;
  HighwayId: number;
  HighwayName: string;
  CountyName?: string;
}

