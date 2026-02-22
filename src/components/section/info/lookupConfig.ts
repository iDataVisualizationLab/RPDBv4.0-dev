export type LookupConfig = {
  table: string;
  multi?: boolean;
};

export const LOOKUP_FIELDS: Record<string, LookupConfig> = {
  District: { table: 'lkDistrict' },
  County: { table: 'lkCounty' },
  Direction: { table: 'lkDirection' },

  ShoulderType: { table: 'lkShoulderType' },
  TiningDirection: { table: 'lkTiningDirection' },

  AggregateTypes: { table: 'lkAggregateType', multi: true },
  DistressTypes: { table: 'lkDistressType', multi: true },

  SurfaceTextures: { table: 'lkSurfaceTexture', multi: true },
  BaseTypes: { table: 'lkBaseType', multi: true },
  SubbaseTypes: { table: 'lkSubbaseType', multi: true },
  SubgradeTreat: { table: 'lkSubgradeTreat', multi: true }
};
