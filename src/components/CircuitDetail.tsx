import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Circuit,
  Race,
  fetchCircuitById,
  fetchRaces,
  fetchCircuitBestLaps,
  getFastestCircuitLap
} from '../types';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Calendar,
  ExternalLink,
  Info,
  Timer,
  Award,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2
} from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

const CircuitDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [circuit, setCircuit] = useState<Circuit | null>(null);
  const [circuitRaces, setCircuitRaces] = useState<Race[]>([]);
  const [bestLaps, setBestLaps] = useState<{ raceBestLaps: any[]; qualyBestLaps: any[] }>({
    raceBestLaps: [],
    qualyBestLaps: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      window.scrollTo(0, 0);
      const numericId = Number(id);

      const [circuitData, allRaces, laps] = await Promise.all([
        fetchCircuitById(numericId),
        fetchRaces(),
        fetchCircuitBestLaps(numericId)
      ]);

      setCircuit(circuitData);
      setBestLaps(laps);

      if (circuitData) {
        const filtered = allRaces
          .filter((r) => r.circuit_id === numericId)
          .sort(
            (a, b) =>
              new Date(b.rawDate || b.race_date || 0).getTime() -
              new Date(a.rawDate || a.race_date || 0).getTime()
          );
        setCircuitRaces(filtered);
      }

      setLoading(false);
    };

    if (id) {
      loadData();
    }
  }, [id]);

  if (loading) return <div className="py-24 text-center">Cargando circuito...</div>;
  if (!circuit) return <div className="py-24 text-center">Circuito no encontrado</div>;

  const lengthMeters =
    circuit.length_m || (circuit.length_km ? Math.round(circuit.length_km * 1000) : null);
  const bestCircuitLap = getFastestCircuitLap(bestLaps);
  const officialWeb = circuitRaces.find((r) => r.officialWeb)?.officialWeb;

  return (
    <div className="max-w-7xl mx-auto px-4 py-24">
      <Link
        to="/circuitos"
        className="inline-flex items-center gap-2 text-f1-black/60 hover:text-f1-red transition-colors mb-12 font-bold uppercase text-xs tracking-widest"
      >
        <ChevronLeft size={16} /> VOLVER A CIRCUITOS
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-24">
        <div>
          <div className="flex items-center gap-4 mb-4">
            <span className="bg-f1-red text-white text-[10px] font-black px-2 py-1 rounded-sm uppercase tracking-widest">
              {circuit.circuit_type || 'CIRCUITO OFICIAL'}
            </span>
            <span className="text-f1-black/40 font-black uppercase text-xs tracking-widest">
              {circuitRaces.length} {circuitRaces.length === 1 ? 'CARRERA' : 'CARRERAS'}
            </span>
          </div>

          <h1 className="text-5xl font-f1-wide italic font-black uppercase tracking-tighter mb-4">
            {circuit.name}
          </h1>

          {circuit.location && (
            <div className="flex items-center gap-2 text-f1-black/60 font-bold uppercase text-sm mb-8">
              <MapPin size={18} className="text-f1-red" /> {circuit.location}
            </div>
          )}

          <div className="prose prose-f1 max-w-none mb-12">
            <h3 className="text-xl italic font-black uppercase mb-4 flex items-center gap-2">
              <Info size={20} className="text-f1-red" /> INFORMACIÓN DEL CIRCUITO
            </h3>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              {circuit.logo_url && (
                <div className="w-24 h-24 shrink-0 bg-white rounded-sm p-2.5 flex items-center justify-center border border-f1-black/10 shadow-sm">
                  <img
                    src={circuit.logo_url}
                    alt={`Logo de ${circuit.name}`}
                    className="max-w-full max-h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
              <p className="text-f1-black/60 leading-relaxed m-0">
                {circuit.description ||
                  'Información detallada sobre el trazado y las características de este circuito oficial de Pentekarts.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            {officialWeb && (
              <a
                href={officialWeb}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-f1-black text-white px-6 py-3 rounded-sm font-black uppercase tracking-widest hover:bg-f1-red transition-colors"
              >
                WEB OFICIAL <ExternalLink size={16} />
              </a>
            )}
            {circuit.ubication ? (
              <a
                href={circuit.ubication}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border-2 border-f1-black px-6 py-3 rounded-sm font-black uppercase tracking-widest hover:bg-f1-black hover:text-white transition-colors"
              >
                MAPA <MapPin size={16} />
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="Ubicación no disponible"
                className="inline-flex items-center gap-2 border-2 border-f1-black/20 text-f1-black/30 px-6 py-3 rounded-sm font-black uppercase tracking-widest cursor-not-allowed"
              >
                MAPA <MapPin size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="relative bg-f1-black/5 rounded-sm overflow-hidden flex flex-col items-center justify-center border-2 border-f1-black/10 min-h-[500px]">
          {circuit.map_image_url ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
              <TransformWrapper
                initialScale={1}
                minScale={0.5}
                maxScale={4}
                centerOnInit={true}
              >
                {({ zoomIn, zoomOut, resetTransform }) => (
                  <>
                    <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
                      <button
                        onClick={() => zoomIn()}
                        className="p-2 bg-white/80 backdrop-blur-sm hover:bg-f1-red hover:text-white rounded-sm border border-f1-black/10 transition-all shadow-sm"
                        title="Acercar"
                      >
                        <ZoomIn size={18} />
                      </button>
                      <button
                        onClick={() => zoomOut()}
                        className="p-2 bg-white/80 backdrop-blur-sm hover:bg-f1-red hover:text-white rounded-sm border border-f1-black/10 transition-all shadow-sm"
                        title="Alejar"
                      >
                        <ZoomOut size={18} />
                      </button>
                      <button
                        onClick={() => resetTransform()}
                        className="p-2 bg-white/80 backdrop-blur-sm hover:bg-f1-red hover:text-white rounded-sm border border-f1-black/10 transition-all shadow-sm"
                        title="Restablecer"
                      >
                        <RotateCcw size={18} />
                      </button>
                    </div>
                    <TransformComponent
                      wrapperClass="!w-full !h-full"
                      contentClass="!w-full !h-full flex items-center justify-center"
                    >
                      <img
                        src={circuit.map_image_url}
                        alt={`Mapa de ${circuit.name}`}
                        className="max-w-full max-h-[450px] object-contain drop-shadow-2xl cursor-grab active:cursor-grabbing"
                        referrerPolicy="no-referrer"
                      />
                    </TransformComponent>
                  </>
                )}
              </TransformWrapper>
              <div className="absolute bottom-4 left-4 text-[8px] font-black uppercase opacity-30 pointer-events-none">
                Usa el ratón para hacer zoom y arrastrar
              </div>
            </div>
          ) : (
            <div className="text-center text-f1-black/20 p-12">
              <MapPin size={64} className="mx-auto mb-4" />
              <p className="font-black uppercase tracking-widest">Mapa no disponible</p>
            </div>
          )}
          <div className="absolute top-4 right-4 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-sm border border-f1-black/10 z-10">
            <p className="text-[10px] font-black uppercase opacity-40">Tipo de Circuito</p>
            <p className="font-bold uppercase text-xs">
              {circuit.circuit_type || 'Outdoor / Técnico'}
            </p>
          </div>
        </div>
      </div>

      {/* Circuit Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-24">
        <div className="bg-white p-8 border-t-4 border-f1-red shadow-sm">
          <h4 className="text-xs font-black opacity-40 uppercase tracking-widest mb-2">Longitud</h4>
          <p className="text-2xl font-black italic">{lengthMeters ? `${lengthMeters} m` : '-- m'}</p>
        </div>
        <div className="bg-white p-8 border-t-4 border-f1-red shadow-sm">
          <h4 className="text-xs font-black opacity-40 uppercase tracking-widest mb-2">Curvas</h4>
          <p className="text-2xl font-black italic">{circuit.turns || '--'}</p>
        </div>
        <div className="bg-white p-8 border-t-4 border-f1-red shadow-sm">
          <h4 className="text-xs font-black opacity-40 uppercase tracking-widest mb-2">
            Mejor Tiempo
          </h4>
          <p className="text-2xl font-black italic">{bestCircuitLap?.time || '--:--.---'}</p>
          {bestCircuitLap?.driver && (
            <p className="text-[10px] font-bold opacity-40 uppercase tracking-widest mt-1">
              {bestCircuitLap.driver} ({bestCircuitLap.year})
            </p>
          )}
        </div>
      </div>

      {/* Historical Best Laps Section */}
      {(bestLaps.raceBestLaps.length > 0 || bestLaps.qualyBestLaps.length > 0) && (
        <div className="mb-24">
          <h3 className="text-2xl font-f1-wide italic font-black uppercase tracking-tighter mb-8 border-b-2 border-f1-red pb-4">
            MEJORES VUELTAS HISTÓRICAS
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div>
              <h4 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
                <Timer size={16} className="text-f1-red" /> EN CARRERA (FASTEST LAP)
              </h4>
              <div className="space-y-4">
                {bestLaps.raceBestLaps.map((lap, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-4 bg-f1-black/5 rounded-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-f1-bold uppercase">{lap.driver}</p>
                        {lap.kart && (
                          <span className="bg-f1-red text-white text-[8px] font-black px-1.5 py-0.5 rounded-sm">
                            #{lap.kart}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-black opacity-40 uppercase tracking-widest">
                        Temporada {lap.year}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-f1-bold italic text-f1-red">{lap.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
                <Award size={16} className="text-f1-red" /> EN CLASIFICACIÓN (POLE)
              </h4>
              <div className="space-y-4">
                {bestLaps.qualyBestLaps.map((lap, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-4 bg-f1-black/5 rounded-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-f1-bold uppercase">{lap.driver}</p>
                        {lap.kart && (
                          <span className="bg-f1-red text-white text-[8px] font-black px-1.5 py-0.5 rounded-sm">
                            #{lap.kart}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-black opacity-40 uppercase tracking-widest">
                        Temporada {lap.year}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-f1-bold italic text-f1-red">{lap.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Races at this Circuit */}
      <div>
        <h3 className="text-2xl font-f1-wide italic font-black uppercase tracking-tighter mb-8 border-b-2 border-f1-red pb-4">
          CARRERAS EN ESTE CIRCUITO
        </h3>

        {circuitRaces.length === 0 ? (
          <div className="py-16 text-center text-f1-black/40 font-bold uppercase tracking-widest border border-dashed border-f1-black/10 rounded-sm">
            No hay carreras registradas en este circuito
          </div>
        ) : (
          <div className="space-y-4">
            {circuitRaces.map((race, index) => (
              <motion.div
                key={`${race.id}-${index}`}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.08 }}
                viewport={{ once: true }}
                className={`flex flex-col md:flex-row items-center gap-6 p-6 rounded-sm border-l-4 transition-all ${
                  race.status === 'completed'
                    ? 'bg-f1-black/5 border-f1-black/20'
                    : 'bg-white border-f1-red shadow-md'
                }`}
              >
                <div className="flex-shrink-0 w-24 text-center">
                  <span className="block text-2xl font-display font-black italic text-f1-red">
                    {race.seasonYear || '--'}
                  </span>
                  <span className="text-[10px] font-black opacity-40 uppercase tracking-widest text-f1-black">
                    TEMPORADA
                  </span>
                </div>

                <div className="flex-grow text-center md:text-left">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-1">
                    <Link
                      to={`/carrera/${race.id}`}
                      className="text-xl font-display font-bold italic text-f1-black hover:text-f1-red transition-colors"
                    >
                      {race.name}
                    </Link>
                    {race.status === 'completed' ? (
                      <CheckCircle2 size={16} className="text-green-600" />
                    ) : (
                      <span className="bg-f1-red text-white text-[9px] font-black px-2 py-0.5 rounded-sm uppercase tracking-widest">
                        PRÓXIMO
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-f1-black/60 font-medium">
                    <div className="flex items-center gap-1.5">
                      <MapPin size={14} className="text-f1-red" />
                      {race.location}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar size={14} className="text-f1-red" />
                      {race.date}
                    </div>
                  </div>
                </div>

                <div className="flex-shrink-0">
                  <Link
                    to={`/carrera/${race.id}`}
                    className={`px-6 py-2 text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                      race.status === 'upcoming'
                        ? 'bg-f1-black text-white hover:bg-f1-red'
                        : 'border border-f1-black/20 text-f1-black/70 hover:bg-f1-black hover:text-white'
                    }`}
                  >
                    {race.status === 'upcoming' ? 'DETALLES' : 'RESULTADOS'}
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CircuitDetail;
