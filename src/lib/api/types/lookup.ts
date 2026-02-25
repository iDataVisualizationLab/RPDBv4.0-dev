export interface LookupItem {
  intId: number;
  strName: string;
  strRemark?: string;
  blnIsActive: boolean;
  dtmCreatedAt: string;
  dtmUpdatedAt?: string;
  strUpdatedBy?: string;
}
