export type FlyboardAirport = {
  ident: string;
  name: string;
  latitude: number;
  longitude: number;
  elevation_ft: number | null;
  state: string | null;
  public_use: boolean;
  runway_surface: string | null;
  passport_region: string | null;
  is_passport: boolean;
  is_washington: boolean;
  member_count?: number;
};

export type FlyboardRoute = {
  id: string;
  from: FlyboardAirport | null;
  to: FlyboardAirport | null;
  count: number;
  own: boolean;
  example: boolean;
  date: string;
  positions: [number, number][];
  recorded: boolean;
};
