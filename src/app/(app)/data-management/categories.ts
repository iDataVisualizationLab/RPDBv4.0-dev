export const CATEGORY_CONFIG: Record<
  string,
  {
    title: string;
    description?: string;
    tables: {
      name: string;
      type: "lookup" | "custom";
      lookup?: string;
      component?: string;
    }[];
  }
> = {

  // "location": {
  //   title: "Location",
  //   description: "Administrative and roadway location reference data.",
  //   tables: [
  //     { name: "District", type: "lookup", lookup: "lkDistrict" },
  //     { name: "County", type: "lookup", lookup: "lkCounty" },
  //     // { name: "Highway", type: "lookup", lookup: "lkHighway" },
  //     // { name: "Roadbed", type: "lookup", lookup: "lkRoadbed" },
  //     // { name: "Highway County", type: "lookup", lookup: "lkHighwayCounty" }, // Todo
  //   ],
  // },
"metadata": {
  title: "Metadata",
  description: "Reference data used for pavement analysis and classification.",
  tables: [
    { name: "Pavement Type", type: "lookup", lookup: "lkPavementType" },
    { name: "Surface Texture", type: "lookup", lookup: "lkSurfaceTexture" },
    { name: "Base Type", type: "lookup", lookup: "lkBaseType" },
    { name: "Subbase Type", type: "lookup", lookup: "lkSubbaseType" },
    { name: "Subgrade Treatment", type: "lookup", lookup: "lkSubgradeTreat" },

    { name: "Shoulder Type", type: "lookup", lookup: "lkShoulderType" },
    { name: "Tining Direction", type: "lookup", lookup: "lkTiningDirection" },
    { name: "Aggregate Type", type: "lookup", lookup: "lkAggregateType" },
    { name: "Drainage Type", type: "lookup", lookup: "lkDrainageType" },
    // { name: "Distress Type", type: "lookup", lookup: "lkDistressType" },
    { name: "Investigation Type", type: "lookup", lookup: "lkInvestigationType" },
  ],
},

  // "sections": {
  //   title: "Sections",
  //   description: "Control sections and structural pavement references.",
  //   tables: [
  //     { name: "Control Section Job (CSJ)", type: "lookup", lookup: "lkControlSectionJob" },
  //   ],
  // },

  // "system": {
  //   title: "System",
  //   description: "User and permission management.",
  //   tables: [
  //     { name: "Roles", type: "custom", component: "roles" },
  //     { name: "Users", type: "custom", component: "users" },
  //     { name: "Permissions", type: "custom", component: "permissions" },
  //   ],
  // },

};