import { supabase } from './supabaseClient';

export interface Season {
  id: number;
  year: string;
  name?: string;
}

export interface Driver {
  id: number;
  name: string;
  firstName?: string;
  alias?: string;
  teamId: number;
  points: number;
  rank: number;
  image?: string;
  seasonId?: number;
  seasonYear?: string;
  racePoints?: Record<number, number>;
  team?: {
    id: number;
    name: string;
    color: string;
    logo?: string;
  };
}

export interface Team {
  id: number;
  name: string;
  points: number;
  rank: number;
  color: string;
  logo?: string;
  seasonId?: number;
  seasonYear?: string;
  racePoints?: Record<number, number>;
}

export interface Race {
  id: number;
  name: string;
  short_name?: string;
  location: string;
  date: string;
  status: 'upcoming' | 'completed';
  trackMap?: string;
  description?: string;
  officialWeb?: string;
  seasonId?: number;
  seasonYear?: string;
  rawDate?: string;
  race_date?: string;
  circuit_id?: number;
  circuit_details?: {
    length_m?: number;
    turns?: number;
    circuit_type?: string;
    ubication?: string | null;
    logo_url?: string | null;
  };
}

export interface Circuit {
  id: number;
  name: string;
  location?: string | null;
  country?: string | null;
  length_km?: number | null;
  length_m?: number | null;
  turns?: number | null;
  map_image_url?: string | null;
  logo_url?: string | null;
  description?: string | null;
  circuit_type?: string | null;
  ubication?: string | null;
}

export interface RaceSession {
  id: number;
  race_id: number;
  name: string;
  order: number;
  session_pdf?: { url_pdf: string }[];
}

export interface Video {
  id: number;
  title: string;
  thumbnail: string;
  url: string;
  date: string;
  category?: string;
  season_id?: number;
  session_id?: number;
  youtube_id?: string;
  thumbnail_url?: string;
}

export interface Reglamento {
  id: number;
  title: string;
  icon: string;
  content: string[];
}

export interface Game {
  id: string;
  title: string;
  description: string;
  image: string;
  category: string;
  players: string;
  difficulty: string;
  button_text?: string;
  game_url?: string;
}

export const fetchSeasons = async (): Promise<Season[]> => {
  const { data, error } = await supabase.from('seasons').select('*').order('year', { ascending: true });
  if (error) {
    console.error('Error fetching seasons:', error);
    return [];
  }
  return data || [];
};

export const getLatestSeason = (seasons: Season[]): Season | null => {
  if (!seasons || seasons.length === 0) return null;
  return [...seasons].sort((a, b) => parseInt(b.year, 10) - parseInt(a.year, 10))[0];
};

const calculateDriverStandingsBySeason = async (
  driverId: number,
  seasonIds: Array<string | number>
): Promise<Record<string, { points: number; rank: number }>> => {
  const uniqueSeasonIds = Array.from(
    new Set(
      seasonIds
        .filter((s) => s !== null && s !== undefined && String(s).trim() !== '')
        .map((s) => String(s))
    )
  );
  if (uniqueSeasonIds.length === 0) return {};

  const [seasonDriversRes, seasonRacesRes] = await Promise.all([
    supabase
      .from('season_drivers')
      .select('season_id, driver_id')
      .in('season_id', uniqueSeasonIds),
    supabase
      .from('season_races')
      .select('season_id, race_id')
      .in('season_id', uniqueSeasonIds)
  ]);

  if (seasonDriversRes.error) {
    console.error('Error fetching season drivers for standings:', seasonDriversRes.error);
  }
  if (seasonRacesRes.error) {
    console.error('Error fetching season races for standings:', seasonRacesRes.error);
    return {};
  }

  const seasonToDrivers: Record<string, Set<number>> = {};
  (seasonDriversRes.data || []).forEach((sd: any) => {
    const sId = String(sd.season_id);
    if (!seasonToDrivers[sId]) seasonToDrivers[sId] = new Set();
    seasonToDrivers[sId].add(Number(sd.driver_id));
  });

  const seasonToRaceIds: Record<string, Set<number>> = {};
  const allRaceIdsSet = new Set<number>();
  (seasonRacesRes.data || []).forEach((sr: any) => {
    const sId = String(sr.season_id);
    const rId = Number(sr.race_id);
    if (!seasonToRaceIds[sId]) seasonToRaceIds[sId] = new Set();
    seasonToRaceIds[sId].add(rId);
    allRaceIdsSet.add(rId);
  });

  const allRaceIds = Array.from(allRaceIdsSet);
  let resultsData: any[] = [];
  if (allRaceIds.length > 0) {
    const { data, error: resultsError } = await supabase
      .from('race_results')
      .select('driver_id, race_id, points_earned')
      .in('race_id', allRaceIds);

    if (resultsError) {
      console.error('Error fetching race results for standings:', resultsError);
      return {};
    }
    resultsData = data || [];
  }

  const standingsBySeason: Record<string, { points: number; rank: number }> = {};

  uniqueSeasonIds.forEach((sId) => {
    const raceSet = seasonToRaceIds[sId] || new Set<number>();
    const driverPointsMap: Record<number, number> = {};

    resultsData.forEach((r: any) => {
      if (!raceSet.has(Number(r.race_id))) return;
      const dId = Number(r.driver_id);
      const pts = Number(r.points_earned || 0);
      driverPointsMap[dId] = (driverPointsMap[dId] || 0) + pts;
    });

    const driverSet = seasonToDrivers[sId] || new Set<number>();
    driverSet.add(Number(driverId));

    const sortedBoard = Array.from(driverSet)
      .map((dId) => ({
        driverId: dId,
        points: driverPointsMap[dId] || 0
      }))
      .sort((a, b) => b.points - a.points);

    const driverIndex = sortedBoard.findIndex((entry) => entry.driverId === Number(driverId));
    standingsBySeason[sId] = {
      points: driverPointsMap[Number(driverId)] || 0,
      rank: driverIndex >= 0 ? driverIndex + 1 : 0
    };
  });

  return standingsBySeason;
};

export const fetchDriverById = async (id: number): Promise<Driver | null> => {
  // 1. Fetch base driver info
  const { data: driverBase, error: baseError } = await supabase
    .from('drivers')
    .select('*')
    .eq('id', id)
    .single();

  if (baseError || !driverBase) {
    console.error('Error fetching base driver:', baseError);
    return null;
  }

  // 2. Fetch all season-specific entries for this driver
  const { data: seasonEntries, error: seasonError } = await supabase
    .from('season_drivers')
    .select(`
      *,
      seasons (
        year
      ),
      teams (
        id,
        name,
        color_hex,
        logo_url
      )
    `)
    .eq('driver_id', id)
    .order('season_id', { ascending: false });

  if (seasonError) {
    console.error('Error fetching season entries:', seasonError);
    return null;
  }

  // Use the most recent season entry for the main driver object
  const sortedEntries = (seasonEntries || []).sort((a, b) => {
    const yearA = parseInt(a.seasons?.year || '0');
    const yearB = parseInt(b.seasons?.year || '0');
    return yearB - yearA;
  });
  const latestEntry = sortedEntries[0];

  let latestSeasonPoints = 0;
  let latestSeasonRank = 0;
  if (latestEntry?.season_id) {
    const seasonKey = String(latestEntry.season_id);
    const standingsBySeason = await calculateDriverStandingsBySeason(id, [seasonKey]);
    latestSeasonPoints = standingsBySeason[seasonKey]?.points || 0;
    latestSeasonRank = standingsBySeason[seasonKey]?.rank || 0;
  }

  return {
    id: driverBase.id,
    name: `${driverBase.first_name} ${driverBase.last_name || ''}`.trim(),
    alias: driverBase.alias_name?.trim() || undefined,
    teamId: latestEntry ? Number(latestEntry.team_id) : 0,
    points: latestSeasonPoints,
    rank: latestSeasonRank,
    image: driverBase.image_url || latestEntry?.image_url,
    seasonId: latestEntry ? latestEntry.season_id : undefined,
    seasonYear: latestEntry?.seasons?.year,
    team: latestEntry?.teams ? {
      id: Number(latestEntry.team_id),
      name: latestEntry.teams.name,
      color: latestEntry.teams.color_hex || '#FF1801',
      logo: latestEntry.teams.logo_url
    } : undefined,
    // We could add a history field here if needed, but for now we'll just return the latest
  };
};

export const fetchDriverHistory = async (id: number) => {
  const { data, error } = await supabase
    .from('season_drivers')
    .select(`
      *,
      seasons (
        year
      ),
      teams (
        id,
        name,
        color_hex,
        logo_url
      )
    `)
    .eq('driver_id', id)
    .order('season_id', { ascending: false });

  if (error) {
    console.error('Error fetching driver history:', error);
    return [];
  }

  const sortedData = (data || []).sort((a, b) => {
    const yearA = parseInt(a.seasons?.year || '0');
    const yearB = parseInt(b.seasons?.year || '0');
    return yearB - yearA;
  });

  const seasonIds = sortedData.map(entry => String(entry.season_id));
  const standingsBySeason = await calculateDriverStandingsBySeason(id, seasonIds);

  return sortedData.map(entry => {
    const seasonKey = String(entry.season_id);
    const standing = standingsBySeason[seasonKey];
    return {
      seasonId: entry.season_id,
      seasonYear: entry.seasons?.year,
      teamName: entry.teams?.name,
      teamColor: entry.teams?.color_hex,
      teamLogo: entry.teams?.logo_url,
      points: standing?.points || 0,
      rank: standing?.rank || 0
    };
  });
};

export const fetchTeams = async (seasonYear?: string): Promise<Team[]> => {
  console.log('Fetching teams for season year:', seasonYear);
  
  // 1. Get the season ID for the given year
  let seasonId: number | undefined;
  if (seasonYear && seasonYear !== 'all') {
    const { data: seasonData } = await supabase.from('seasons').select('id').eq('year', seasonYear).single();
    seasonId = seasonData?.id;
  }

  // 2. Fetch season-specific team data
  let query = supabase.from('season_teams').select(`
    *,
    teams (
      name,
      logo_url,
      color_hex
    ),
    seasons (
      year
    )
  `);
  
  if (seasonId) {
    query = query.eq('season_id', seasonId);
  }

  const { data: seasonTeamsData, error: teamsError } = await query;
  
  if (teamsError) {
    console.error('Error fetching teams:', teamsError);
    return [];
  }

  // 3. Fetch drivers mapping for this season to relate race_results to their respective teams
  let driversQuery = supabase.from('season_drivers').select('driver_id, team_id');
  if (seasonId) {
    driversQuery = driversQuery.eq('season_id', seasonId);
  }
  const { data: seasonDriversData } = await driversQuery;
  const driverToTeamMap: Record<number, number> = {};
  (seasonDriversData || []).forEach((sd: any) => {
    driverToTeamMap[Number(sd.driver_id)] = Number(sd.team_id);
  });

  // 4. Fetch dynamic race results to calculate actual earned points
  let raceResults: any[] = [];
  if (seasonId) {
    const { data: seasonRacesData } = await supabase
      .from('season_races')
      .select('race_id')
      .eq('season_id', seasonId);
    
    const raceIds = (seasonRacesData || []).map((sr: any) => sr.race_id);
    
    if (raceIds.length > 0) {
      const { data: resultsData } = await supabase
        .from('race_results')
        .select('driver_id, points_earned, race_id')
        .in('race_id', raceIds);
      raceResults = resultsData || [];
    }
  } else {
    const { data: resultsData } = await supabase
      .from('race_results')
      .select('driver_id, points_earned, race_id');
    raceResults = resultsData || [];
  }

  // 5. Aggregate points per race per team: only the top 2 scoring drivers per team in each race count
  const raceDriverPoints: Record<number, Record<number, number>> = {};
  raceResults.forEach((r: any) => {
    const rId = Number(r.race_id);
    const dId = Number(r.driver_id);
    const pts = Number(r.points_earned || 0);
    if (!raceDriverPoints[rId]) raceDriverPoints[rId] = {};
    raceDriverPoints[rId][dId] = (raceDriverPoints[rId][dId] || 0) + pts;
  });

  const raceTeamDriverPoints: Record<number, Record<number, number[]>> = {};
  Object.entries(raceDriverPoints).forEach(([rIdStr, driverMap]) => {
    const rId = Number(rIdStr);
    raceTeamDriverPoints[rId] = {};
    Object.entries(driverMap).forEach(([dIdStr, pts]) => {
      const dId = Number(dIdStr);
      const teamId = driverToTeamMap[dId];
      if (teamId) {
        if (!raceTeamDriverPoints[rId][teamId]) {
          raceTeamDriverPoints[rId][teamId] = [];
        }
        raceTeamDriverPoints[rId][teamId].push(pts);
      }
    });
  });

  const teamRacePointsMap: Record<number, Record<number, number>> = {};
  const teamPointsMap: Record<number, number> = {};

  Object.entries(raceTeamDriverPoints).forEach(([rIdStr, teamsMap]) => {
    const rId = Number(rIdStr);
    Object.entries(teamsMap).forEach(([tIdStr, driverPtsArr]) => {
      const tId = Number(tIdStr);
      // Sort driver points descending and sum the top 2
      driverPtsArr.sort((a, b) => b - a);
      const top2Sum = driverPtsArr.slice(0, 2).reduce((sum, p) => sum + p, 0);

      if (!teamRacePointsMap[tId]) teamRacePointsMap[tId] = {};
      teamRacePointsMap[tId][rId] = top2Sum;

      teamPointsMap[tId] = (teamPointsMap[tId] || 0) + top2Sum;
    });
  });

  // 6. Map and return teams with dynamic points and race breakdown
  const teams = (seasonTeamsData || []).map((st: any) => {
    const tId = Number(st.team_id || 0);
    const calculatedPoints = teamPointsMap[tId] || 0;
    return {
      id: tId,
      name: st.teams?.name || 'Equipo Desconocido',
      points: calculatedPoints,
      rank: 0, // Assigned after sorting
      color: st.teams?.color_hex || st.color_hex || '#FF1801',
      logo: st.logo_url || st.teams?.logo_url,
      seasonId: st.season_id || 0,
      seasonYear: st.seasons?.year,
      racePoints: teamRacePointsMap[tId] || {}
    };
  });

  return teams.sort((a, b) => b.points - a.points).map((t, index) => ({
    ...t,
    rank: index + 1
  }));
};

export const fetchDrivers = async (seasonYear?: string): Promise<Driver[]> => {
  // 1. Get the season ID for the given year
  let seasonId: number | undefined;
  if (seasonYear && seasonYear !== 'all') {
    const { data: seasonData } = await supabase.from('seasons').select('id').eq('year', seasonYear).single();
    seasonId = seasonData?.id;
  }

  // 2. Fetch season-specific driver data
  let query = supabase.from('season_drivers').select(`
    *,
    drivers (
      first_name,
      last_name,
      alias_name,
      image_url
    ),
    seasons (
      year
    ),
    teams (
      name,
      color_hex,
      logo_url
    )
  `);
  
  if (seasonId) {
    query = query.eq('season_id', seasonId);
  }

  const { data, error } = await query;
  
  if (error) {
    console.error('Error fetching drivers:', error);
    return [];
  }

  // 3. Fetch dynamic race results to calculate actual earned points
  let raceResults: any[] = [];
  if (seasonId) {
    const { data: seasonRacesData } = await supabase
      .from('season_races')
      .select('race_id')
      .eq('season_id', seasonId);
    
    const raceIds = (seasonRacesData || []).map((sr: any) => sr.race_id);
    
    if (raceIds.length > 0) {
      const { data: resultsData } = await supabase
        .from('race_results')
        .select('driver_id, points_earned, race_id')
        .in('race_id', raceIds);
      raceResults = resultsData || [];
    }
  } else {
    const { data: resultsData } = await supabase
      .from('race_results')
      .select('driver_id, points_earned, race_id');
    raceResults = resultsData || [];
  }

  // 4. Aggregate points per driver overall and per race_id
  const driverPointsMap: Record<number, number> = {};
  const driverRacePointsMap: Record<number, Record<number, number>> = {};

  raceResults.forEach((r: any) => {
    const dId = Number(r.driver_id);
    const rId = Number(r.race_id);
    const pts = Number(r.points_earned || 0);

    driverPointsMap[dId] = (driverPointsMap[dId] || 0) + pts;

    if (!driverRacePointsMap[dId]) driverRacePointsMap[dId] = {};
    driverRacePointsMap[dId][rId] = (driverRacePointsMap[dId][rId] || 0) + pts;
  });
  
  // 5. Map and return drivers with dynamic points and race breakdown
  const mappedDrivers = (data || []).map((sd: any) => {
    const dId = Number(sd.driver_id || 0);
    const calculatedPoints = driverPointsMap[dId] || 0;
    return {
      id: dId,
      name: `${sd.drivers?.first_name || ''} ${sd.drivers?.last_name || ''}`.trim() || 'Piloto Desconocido',
      firstName: sd.drivers?.first_name?.trim() || undefined,
      alias: sd.drivers?.alias_name?.trim() || undefined,
      teamId: Number(sd.team_id || 0),
      points: calculatedPoints,
      rank: 0, // Assigned after sorting
      image: sd.drivers?.image_url || sd.image_url,
      seasonId: sd.season_id || 0,
      seasonYear: sd.seasons?.year,
      racePoints: driverRacePointsMap[dId] || {},
      team: sd.teams ? {
        id: Number(sd.team_id),
        name: sd.teams.name,
        color: sd.teams.color_hex || '#FF1801',
        logo: sd.teams.logo_url
      } : undefined
    };
  });

  // Deduplicate drivers by driver_id, preserving the one from the most recent season
  const uniqueDriversMap = new Map<number, typeof mappedDrivers[0]>();
  for (const driver of mappedDrivers) {
    const existing = uniqueDriversMap.get(driver.id);
    if (!existing) {
      uniqueDriversMap.set(driver.id, driver);
    } else {
      const existingYear = parseInt(existing.seasonYear || '0', 10);
      const newYear = parseInt(driver.seasonYear || '0', 10);
      if (newYear > existingYear || (newYear === existingYear && (driver.seasonId || 0) > (existing.seasonId || 0))) {
        uniqueDriversMap.set(driver.id, driver);
      }
    }
  }

  const finalDrivers = Array.from(uniqueDriversMap.values());

  return finalDrivers.sort((a, b) => b.points - a.points).map((d, index) => ({
    ...d,
    rank: index + 1
  }));
};

export const fetchRaces = async (seasonYear?: string): Promise<Race[]> => {
  // 1. Get the season ID for the given year
  let seasonId: number | undefined;
  if (seasonYear && seasonYear !== 'all') {
    const { data: seasonData } = await supabase.from('seasons').select('id').eq('year', seasonYear).single();
    seasonId = seasonData?.id;
  }

  // 2. Fetch season-specific race data
  let query = supabase.from('season_races').select(`
    *,
    races (
      name,
      location,
      description,
      official_web,
      race_date,
      status,
      circuits (
        id,
        map_image_url
      )
    ),
    seasons (
      year
    )
  `);
  
  if (seasonId) {
    query = query.eq('season_id', seasonId);
  }

  const { data, error } = await query.order('race_date', { ascending: true });
  
  if (error) {
    console.error('Error fetching races:', error);
    return [];
  }
  
  return (data || []).map((sr: any) => {
    const raceTableDate = sr.races?.race_date;
    const effectiveDate = raceTableDate || sr.race_date;

    return {
      id: Number(sr.race_id || 0),
      name: sr.races?.name || 'Carrera Desconocida',
      location: sr.races?.location || 'TBD',
      date: effectiveDate ? new Date(effectiveDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'TBD',
      status: (sr.races?.status === 'completed' || sr.status === 'completed') ? 'completed' : 'upcoming',
      trackMap: sr.races?.circuits?.map_image_url || sr.track_map_url,
      description: sr.races?.description,
      officialWeb: sr.races?.official_web,
      seasonId: sr.season_id || 0,
      seasonYear: sr.seasons?.year,
      rawDate: effectiveDate,
      race_date: raceTableDate || sr.race_date,
      circuit_id: sr.races?.circuits?.id
    };
  });
};

export const fetchCircuitDetails = async (circuitId: number) => {
  const { data, error } = await supabase
    .from('circuits')
    .select('length_m, turns, circuit_type, ubication, logo_url')
    .eq('id', circuitId)
    .single();

  if (error) {
    console.error('Error fetching circuit details:', error);
    return null;
  }
  return data;
};

export const parseLapTimeToMs = (timeStr?: string | null): number | null => {
  if (!timeStr) return null;
  const s = String(timeStr).trim().replace(',', '.');
  let m = s.match(/^(\d+)[:.](\d{2})[.:](\d{1,3})$/);
  if (m) {
    const mins = parseInt(m[1], 10);
    const secs = parseInt(m[2], 10);
    const ms = parseInt(m[3].padEnd(3, '0'), 10);
    const total = mins * 60000 + secs * 1000 + ms;
    return total > 0 ? total : null;
  }
  m = s.match(/^(\d+)[.:](\d{1,3})$/);
  if (m) {
    const secs = parseInt(m[1], 10);
    const ms = parseInt(m[2].padEnd(3, '0'), 10);
    const total = secs * 1000 + ms;
    return total > 0 ? total : null;
  }
  return null;
};

export const getFastestCircuitLap = (bestLaps: { raceBestLaps: any[]; qualyBestLaps: any[] }) => {
  const candidates = [...(bestLaps.raceBestLaps || []), ...(bestLaps.qualyBestLaps || [])];
  let best: { time: string; driver: string; year: string; kart?: string; ms: number } | null = null;
  for (const item of candidates) {
    const ms = parseLapTimeToMs(item.time);
    if (ms !== null && (!best || ms < best.ms)) {
      best = {
        time: item.time,
        driver: item.driver,
        year: item.year,
        kart: item.kart,
        ms
      };
    }
  }
  return best;
};

export const fetchCircuitsBestTimes = async (): Promise<
  Record<number, { time: string; driver: string; year: string }>
> => {
  try {
    const { data, error } = await supabase
      .from('race_results')
      .select(`
        best_lap,
        position,
        fastest_lap,
        drivers (first_name, last_name, alias_name),
        race_sessions!inner (
          name,
          races!inner (
            circuit_id,
            season_races (
              seasons (year)
            )
          )
        )
      `)
      .not('best_lap', 'is', null);

    if (error || !data) {
      console.warn('Error fetching circuits best times:', error);
      return {};
    }

    const bestByCircuit: Record<number, { time: string; driver: string; year: string; ms: number }> = {};
    for (const r of data as any[]) {
      const cid = r.race_sessions?.races?.circuit_id;
      const ms = parseLapTimeToMs(r.best_lap);
      if (!cid || ms === null) continue;

      const sessionName = r.race_sessions?.name || '';
      const isRaceFastest = sessionName.toLowerCase().startsWith('carrera') && r.fastest_lap === true;
      const isPole = sessionName === 'Clasificación' && r.position === 1;
      if (!isRaceFastest && !isPole) continue;

      if (!bestByCircuit[cid] || ms < bestByCircuit[cid].ms) {
        bestByCircuit[cid] = {
          time: r.best_lap,
          driver: formatDriverDisplayName(r.drivers),
          year: r.race_sessions?.races?.season_races?.[0]?.seasons?.year || 'TBD',
          ms
        };
      }
    }

    const result: Record<number, { time: string; driver: string; year: string }> = {};
    Object.entries(bestByCircuit).forEach(([cidStr, val]) => {
      result[Number(cidStr)] = { time: val.time, driver: val.driver, year: val.year };
    });
    return result;
  } catch (err) {
    console.warn('Exception in fetchCircuitsBestTimes:', err);
    return {};
  }
};

export const fetchCircuits = async (): Promise<Circuit[]> => {
  const { data, error } = await supabase
    .from('circuits')
    .select('id, name, location, country, length_km, length_m, turns, map_image_url, logo_url, description, circuit_type, ubication')
    .order('name', { ascending: true });

  if (error) {
    console.error('Error fetching circuits:', error);
    return [];
  }
  return data || [];
};

export const fetchCircuitById = async (circuitId: number): Promise<Circuit | null> => {
  const { data, error } = await supabase
    .from('circuits')
    .select('id, name, location, country, length_km, length_m, turns, map_image_url, logo_url, description, circuit_type, ubication')
    .eq('id', circuitId)
    .single();

  if (error) {
    console.error('Error fetching circuit by id:', error);
    return null;
  }
  return data;
};

export const fetchVideos = async (seasonId?: number): Promise<Video[]> => {
  let query = supabase
    .from('videos')
    .select('*');
  
  if (seasonId) {
    query = query.eq('season_id', seasonId);
  }

  const { data, error } = await query.order('id', { ascending: false });
  
  if (error) {
    console.error('Error fetching videos:', error);
    return [];
  }
  return data || [];
};

export const fetchCircuitBestLaps = async (circuitId: number) => {
  try {
    const { data, error } = await supabase
      .from('race_results')
      .select(`
        best_lap,
        kart_number,
        position,
        fastest_lap,
        drivers (first_name, last_name, alias_name),
        race_sessions!inner (
          name,
          races!inner (
            circuit_id,
            season_races!inner (
              seasons (year)
            )
          )
        )
      `)
      .eq('race_sessions.races.circuit_id', circuitId)
      .not('best_lap', 'is', null);

    if (error) {
      console.warn('Error fetching circuit best laps:', error);
      return { raceBestLaps: [], qualyBestLaps: [] };
    }

    const process = (item: any) => ({
      driver: formatDriverDisplayName(item.drivers),
      time: item.best_lap,
      year: item.race_sessions?.races?.season_races?.[0]?.seasons?.year || 'TBD',
      kart: item.kart_number
    });

    // Fastest lap in Carrera (ilike 'Carrera%')
    const raceBestLaps = (data || [])
      .filter((r: any) => r.race_sessions?.name?.toLowerCase().startsWith('carrera') && r.fastest_lap === true)
      .map(process)
      .sort((a, b) => (b.year || '').localeCompare(a.year || ''));

    // Pole position in Clasificación (position = 1)
    const qualyBestLaps = (data || [])
      .filter((r: any) => r.race_sessions?.name === 'Clasificación' && r.position === 1)
      .map(process)
      .sort((a, b) => (b.year || '').localeCompare(a.year || ''));

    return { raceBestLaps, qualyBestLaps };
  } catch (err) {
    console.warn('Exception in fetchCircuitBestLaps:', err);
    return { raceBestLaps: [], qualyBestLaps: [] };
  }
};

export const fetchVideosBySession = async (sessionId: number): Promise<Video[]> => {
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .eq('session_id', sessionId);
  
  if (error) {
    console.error('Error fetching videos by session:', error);
    return [];
  }
  return data || [];
};

export const updateDriver = async (id: number, data: Partial<Driver>) => {
  // 1. Update base driver info
  const { error: baseError } = await supabase
    .from('drivers')
    .update({
      first_name: data.name?.split(' ')[0],
      last_name: data.name?.split(' ').slice(1).join(' '),
      image_url: data.image
    })
    .eq('id', id);
  
  if (baseError) throw baseError;

  // 2. Update season-specific info if seasonId is provided
  if (data.seasonId) {
    const { error: seasonError } = await supabase
      .from('season_drivers')
      .update({
        points: data.points,
        rank: data.rank,
        team_id: data.teamId,
        image_url: data.image
      })
      .eq('driver_id', id)
      .eq('season_id', data.seasonId);
    
    if (seasonError) throw seasonError;
  }
};

export const updateTeam = async (id: number, data: Partial<Team>) => {
  // 1. Update base team info
  const { error: baseError } = await supabase
    .from('teams')
    .update({
      name: data.name
    })
    .eq('id', id);
  
  if (baseError) throw baseError;

  // 2. Update season-specific info if seasonId is provided
  if (data.seasonId) {
    const { error: seasonError } = await supabase
      .from('season_teams')
      .update({
        points: data.points,
        rank: data.rank,
        color_hex: data.color,
        logo_url: data.logo
      })
      .eq('team_id', id)
      .eq('season_id', data.seasonId);
    
    if (seasonError) throw seasonError;
  }
};

export const updateRace = async (id: number, data: Partial<Race>) => {
  // 1. Update base race info
  const { error: baseError } = await supabase
    .from('races')
    .update({
      name: data.name,
      location: data.location,
      description: data.description,
      official_web: data.officialWeb
    })
    .eq('id', id);
  
  if (baseError) throw baseError;

  // 2. Update season-specific info if seasonId is provided
  if (data.seasonId) {
    const { error: seasonError } = await supabase
      .from('season_races')
      .update({
        status: data.status,
        track_map_url: data.trackMap
      })
      .eq('race_id', id)
      .eq('season_id', data.seasonId);
    
    if (seasonError) throw seasonError;
  }
};

export const createDriver = async (data: Omit<Driver, 'id'>) => {
  // 1. Create base driver (let DB generate ID if not provided, but here we expect it to be auto-increment)
  const { data: driverData, error: baseError } = await supabase
    .from('drivers')
    .insert([{
      first_name: data.name.split(' ')[0],
      last_name: data.name.split(' ').slice(1).join(' '),
      image_url: data.image
    }])
    .select()
    .single();
  
  if (baseError) throw baseError;

  const driverId = driverData.id;

  // 2. Create season-specific entry
  if (data.seasonId) {
    const { error: seasonError } = await supabase
      .from('season_drivers')
      .insert([{
        driver_id: driverId,
        season_id: data.seasonId,
        team_id: data.teamId,
        points: data.points,
        rank: data.rank,
        image_url: data.image
      }]);
    
    if (seasonError) throw seasonError;
  }
};

export const createTeam = async (data: Omit<Team, 'id'>) => {
  // 1. Create base team
  const { data: teamData, error: baseError } = await supabase
    .from('teams')
    .insert([{
      name: data.name
    }])
    .select()
    .single();
  
  if (baseError) throw baseError;

  const teamId = teamData.id;

  // 2. Create season-specific entry
  if (data.seasonId) {
    const { error: seasonError } = await supabase
      .from('season_teams')
      .insert([{
        team_id: teamId,
        season_id: data.seasonId,
        points: data.points,
        rank: data.rank,
        color_hex: data.color,
        logo_url: data.logo
      }]);
    
    if (seasonError) throw seasonError;
  }
};

export const createRace = async (data: Omit<Race, 'id'>) => {
  // 1. Create base race
  const { data: raceData, error: baseError } = await supabase
    .from('races')
    .insert([{
      name: data.name,
      location: data.location,
      description: data.description,
      official_web: data.officialWeb
    }])
    .select()
    .single();
  
  if (baseError) throw baseError;

  const raceId = raceData.id;

  // 2. Create season-specific entry
  if (data.seasonId) {
    const { error: seasonError } = await supabase
      .from('season_races')
      .insert([{
        race_id: raceId,
        season_id: data.seasonId,
        status: data.status,
        track_map_url: data.trackMap,
        race_date: new Date().toISOString()
      }]);
    
    if (seasonError) throw seasonError;
  }
};

export const updateVideo = async (id: number, data: Partial<Video>) => {
  const { error } = await supabase
    .from('videos')
    .update(data)
    .eq('id', id);
  
  if (error) throw error;
};

export const createVideo = async (data: Omit<Video, 'id'>) => {
  const { error } = await supabase
    .from('videos')
    .insert([data]);
  
  if (error) throw error;
};

export const fetchReglamento = async (): Promise<Reglamento[]> => {
  const { data, error } = await supabase
    .from('reglamento')
    .select('*')
    .order('id', { ascending: true });
  
  if (error) {
    console.error('Error fetching reglamento:', error);
    return [];
  }
  return data || [];
};

export const updateReglamento = async (id: number, data: Partial<Reglamento>) => {
  const { error } = await supabase
    .from('reglamento')
    .update(data)
    .eq('id', id);
  
  if (error) throw error;
};

export const createReglamento = async (data: Omit<Reglamento, 'id'>) => {
  const { error } = await supabase
    .from('reglamento')
    .insert([data]);
  
  if (error) throw error;
};

export const deleteReglamento = async (id: number) => {
  const { error } = await supabase
    .from('reglamento')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};

export const fetchGames = async (): Promise<Game[]> => {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .order('id', { ascending: true });
  
  if (error) {
    console.error('Error fetching games:', error);
    return [];
  }
  return data || [];
};

export const formatDriverDisplayName = (driver?: {
  first_name?: string | null;
  last_name?: string | null;
  alias_name?: string | null;
} | null): string => {
  if (!driver) return 'Piloto Desconocido';
  const firstName = driver.first_name?.trim() || '';
  const alias = driver.alias_name?.trim() || '';
  const lastName = driver.last_name?.trim() || '';
  if (alias) {
    return `${firstName} "${alias}"`.trim();
  }
  return `${firstName} ${lastName}`.trim() || 'Piloto Desconocido';
};

export const fetchGlobalStatistics = async () => {
  // 1. Laps Led
  const { data: lapsLedData, error: lapsError } = await supabase
    .from('session_laps')
    .select('driver_id, lap_number, drivers(first_name, last_name, alias_name)')
    .eq('lap_position', 1);

  // 2. Session Positions & Fastest Laps & Races Disputed & Overtakes & Points
  const { data: resultsData, error: resultsError } = await supabase
    .from('race_results')
    .select(`
      driver_id,
      position,
      grid_position,
      points_earned,
      fastest_lap,
      drivers(first_name, last_name, alias_name),
      race_sessions(name),
      races(id, name, circuits(id, name))
    `);

  if (lapsError || resultsError) {
    console.error('Error fetching global stats:', lapsError || resultsError);
  }

  return {
    lapsLed: lapsLedData || [],
    results: resultsData || []
  };
};

export const fetchLatestRace = async (seasonYear: string): Promise<Race | null> => {
  const races = await fetchRaces(seasonYear);
  // The user wants the first race that is NOT 'completed'
  const upcoming = races.filter(r => r.status !== 'completed');
  const selectedRace = upcoming.length > 0 ? upcoming[0] : (races.length > 0 ? races[races.length - 1] : null);

  if (selectedRace) {
    try {
      const { data: raceData } = await supabase
        .from('races')
        .select('race_date, status, name, location')
        .eq('id', selectedRace.id)
        .single();

      if (raceData?.race_date) {
        return {
          ...selectedRace,
          race_date: raceData.race_date,
          rawDate: raceData.race_date,
          status: (raceData.status === 'completed' || selectedRace.status === 'completed') ? 'completed' : 'upcoming'
        };
      }
    } catch (e) {
      console.warn('Error fetching race_date from races table:', e);
    }
  }

  return selectedRace;
};

export const getMadridTimestamp = (dateStr?: string | null): number => {
  if (!dateStr) return 0;
  
  // Extract date components: YYYY-MM-DD and optionally HH:mm:ss
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) {
    return new Date(dateStr).getTime();
  }
  
  const [, year, month, day, hour = '00', min = '00', sec = '00'] = match;
  const tentativeUtc = Date.UTC(+year, +month - 1, +day, +hour, +min, +sec);
  
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false
    });
    
    const parts = dtf.formatToParts(new Date(tentativeUtc));
    const partMap: Record<string, string> = {};
    parts.forEach(p => { partMap[p.type] = p.value; });
    
    const madridHour = parseInt(partMap.hour, 10) % 24;
    const madridDay = parseInt(partMap.day, 10);
    const madridMonth = parseInt(partMap.month, 10);
    const madridYear = parseInt(partMap.year, 10);
    const madridMin = parseInt(partMap.minute, 10);
    const madridSec = parseInt(partMap.second, 10);
    
    const madridTimeAsUtc = Date.UTC(madridYear, madridMonth - 1, madridDay, madridHour, madridMin, madridSec);
    const offset = tentativeUtc - madridTimeAsUtc;
    
    return tentativeUtc + offset;
  } catch (err) {
    console.error('Error calculating Madrid timestamp:', err);
    return new Date(dateStr).getTime();
  }
};

export interface SiteSettings {
  id: number;
  hero_title: string;
  hero_subtitle: string;
  hero_image_url?: string;
}

export const fetchSiteSettings = async (): Promise<SiteSettings> => {
  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .maybeSingle();
  
  if (error || !data) {
    return { 
      id: 1, 
      hero_title: 'EL FUTURO DEL KARTING', 
      hero_subtitle: 'EL CAMPEONATO OFICIAL DE KARTING INSPIRADO EN LA FÓRMULA 1',
      hero_image_url: 'https://pentekarts.web.app/images/circuits/fondo-Dakart.png'
    };
  }
  return data;
};

export const updateSiteSettings = async (settings: Partial<SiteSettings>) => {
  const { data, error } = await supabase
    .from('site_settings')
    .upsert({ id: 1, ...settings })
    .select()
    .single();
  
  if (error) {
    console.error('Error updating site settings:', error);
    throw error;
  }
  return data;
};

export const calculateMedian = (values: (number | string | undefined | null)[]): string => {
  if (!values || values.length === 0) return '--';
  const valid = values
    .map(v => (v !== undefined && v !== null && v !== '' ? Number(v) : NaN))
    .filter(v => typeof v === 'number' && !isNaN(v) && v > 0);
  if (valid.length === 0) return '--';
  const sorted = [...valid].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const val = sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number.isInteger(val) ? val.toString() : val.toFixed(1);
};

export const fetchDriverStats = async (driverId: number) => {
  // 1. Fetch all results for "Carrera" sessions
  const { data: results, error: resultsError } = await supabase
    .from('race_results')
    .select(`
      position,
      fastest_lap,
      race_sessions!inner (
        name
      )
    `)
    .eq('driver_id', driverId)
    .ilike('race_sessions.name', 'Carrera%');

  if (resultsError) {
    console.error('Error fetching driver stats:', resultsError);
  }

  const carreraResults = results || [];

  // 2. Count poles (position 1 in "Clasificación" sessions)
  const { data: polesResults, error: polesError } = await supabase
    .from('race_results')
    .select(`
      position,
      race_sessions!inner (
        name
      )
    `)
    .eq('driver_id', driverId)
    .eq('position', 1)
    .eq('race_sessions.name', 'Clasificación');

  if (polesError) {
    console.error('Error fetching poles:', polesError);
  }

  const poles = polesResults?.length || 0;

  // 3. Count laps led
  const { count: lapsLed, error: lapsError } = await supabase
    .from('session_laps')
    .select('*', { count: 'exact', head: true })
    .eq('driver_id', driverId)
    .eq('lap_position', 1);

  if (lapsError) {
    console.error('Error fetching laps led:', lapsError);
  }

  // 4. Count first laps led (lap_position = 1 and lap_number = 1)
  const { count: firstLapsLed, error: firstLapsError } = await supabase
    .from('session_laps')
    .select('*', { count: 'exact', head: true })
    .eq('driver_id', driverId)
    .eq('lap_position', 1)
    .eq('lap_number', 1);

  if (firstLapsError) {
    console.error('Error fetching first laps led:', firstLapsError);
  }

  // 5. Total points earned across all sessions
  const { data: pointsResults, error: pointsError } = await supabase
    .from('race_results')
    .select('points_earned')
    .eq('driver_id', driverId);

  if (pointsError) {
    console.error('Error fetching total points:', pointsError);
  }

  const totalPointsEarned = (pointsResults || []).reduce((sum, r) => sum + Number(r.points_earned || 0), 0);
  const pointsPerRace = carreraResults.length > 0
    ? (totalPointsEarned / carreraResults.length).toFixed(1)
    : '--';

  const positions = carreraResults.map(r => r.position).filter(p => p > 0);
  const bestPosition = positions.length > 0 ? Math.min(...positions) : 0;
  const fastestLaps = carreraResults.filter(r => r.fastest_lap === true).length;
  const sumPositions = carreraResults.reduce((sum, r) => sum + (r.position || 0), 0);
  const averagePosition = carreraResults.length > 0
    ? (sumPositions / carreraResults.length).toFixed(2)
    : '--';
  const medianPosition = calculateMedian(positions);

  return {
    racesDisputed: carreraResults.length,
    wins: carreraResults.filter(r => r.position === 1).length,
    podiums: carreraResults.filter(r => r.position >= 1 && r.position <= 3).length,
    poles,
    lapsLed: lapsLed || 0,
    firstLapsLed: firstLapsLed || 0,
    fastestLaps,
    bestPosition,
    averagePosition,
    medianPosition,
    totalPoints: totalPointsEarned,
    pointsPerRace
  };
};

export interface RaceResult {
  id?: number;
  race_id: number;
  session_id?: number;
  driver_id: number;
  position: number;
  grid_position?: number;
  points_earned: number;
  time_gap?: string;
  fastest_lap?: boolean;
  status?: string;
  best_lap?: string;
  kart_number?: string;
}

export interface SessionLap {
  id: number;
  session_id: number;
  driver_id: number;
  lap_number: number;
  lap_time: string;
  lap_position: number;
}

export const saveRaceResults = async (results: RaceResult[]) => {
  const { error } = await supabase
    .from('race_results')
    .insert(results);
  
  if (error) throw error;
};

export const fetchRaceResults = async (raceId: number, sessionId?: number): Promise<RaceResult[]> => {
  let query = supabase
    .from('race_results')
    .select(`
      *,
      drivers (
        id,
        first_name,
        last_name,
        alias_name,
        image_url
      )
    `)
    .eq('race_id', raceId);
  
  if (sessionId) {
    query = query.eq('session_id', sessionId);
  }

  const { data, error } = await query.order('position', { ascending: true });
  
  if (error) {
    console.error('Error fetching race results:', error);
    return [];
  }
  return data || [];
};

export const fetchSessions = async (raceId: number): Promise<RaceSession[]> => {
  const { data, error } = await supabase
    .from('race_sessions')
    .select(`
      *,
      session_pdf (
        url_pdf
      )
    `)
    .eq('race_id', raceId)
    .order('order', { ascending: true });
  
  if (error) {
    console.error('Error fetching sessions:', error);
    return [];
  }
  return data || [];
};

export const createSession = async (session: Omit<RaceSession, 'id'>) => {
  const { data, error } = await supabase
    .from('race_sessions')
    .insert([session])
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const deleteSession = async (id: number) => {
  const { error } = await supabase
    .from('race_sessions')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};

export const fetchSessionLaps = async (sessionId: number, driverId?: number): Promise<SessionLap[]> => {
  let query = supabase
    .from('session_laps')
    .select('*')
    .eq('session_id', sessionId);
  
  if (driverId) {
    query = query.eq('driver_id', driverId);
  }

  const { data, error } = await query.order('lap_number', { ascending: true });
  
  if (error) {
    console.error('Error fetching session laps:', error);
    return [];
  }
  return data || [];
};
