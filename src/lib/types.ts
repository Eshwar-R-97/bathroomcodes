export type CodeEntry = {
  code: string;
  note?: string;
  /** ISO timestamp of when someone submitted it. Nobody checked it. */
  at: string;
};

export type Place = {
  /** OpenStreetMap id, e.g. "way/123456" or "node/987" */
  id: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  /** Newest first. Every submission is kept. */
  codes: CodeEntry[];
};

export type CodesFile = {
  version: 1;
  updatedAt: string;
  places: Record<string, Place>;
};

export type Submission = {
  placeId: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  code: string;
  note?: string;
};

/** Roughly Minneapolis, with a little slack around the edges. */
export const MPLS_BOUNDS = {
  south: 44.86,
  west: -93.35,
  north: 45.07,
  east: -93.17,
};

export const MPLS_CENTER: [number, number] = [44.9778, -93.265];
