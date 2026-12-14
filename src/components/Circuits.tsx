import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Circuit, Race, fetchCircuits, fetchRaces, fetchCircuitsBestTimes } from '../types';
import { MapPin, ChevronRight, Flag, Timer, Hash } from 'lucide-react';

const Circuits = () => {
  const [circuits, setCircuits] = useState<Circuit[]>([]);
  const [raceCounts, setRaceCounts] = useState<Record<number, number>>({});
  const [bestTimes, setBestTimes] = useState<Record<number, { time: string; driver: string; year: string }>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchCircuits(), fetchRaces(), fetchCircuitsBestTimes()]).then(
      ([circuitsData, racesData, bestTimesData]) => {
        const counts: Record<number, number> = {};
        (racesData as Race[]).forEach((r) => {
          if (r.circuit_id) {
            counts[r.circuit_id] = (counts[r.circuit_id] || 0) + 1;
          }
        });

        const sortedCircuits = [...circuitsData].sort((a, b) => {
          const countDiff = (counts[b.id] || 0) - (counts[a.id] || 0);
          if (countDiff !== 0) return countDiff;
          return a.name.localeCompare(b.name);
        });

        setCircuits(sortedCircuits);
        setRaceCounts(counts);
        setBestTimes(bestTimesData);
        setLoading(false);
      }
    );
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div>
          <h2 className="text-4xl md:text-6xl italic leading-none mb-4 uppercase text-f1-black">
            CIRCUITOS <br /><span className="text-f1-red">OFICIALES</span>
          </h2>
          <p className="text-f1-black/60 font-medium max-w-md">
            Explora todos los trazados del campeonato Pentekarts, sus especificaciones técnicas y su historial de carreras.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-24 text-center text-f1-black/40 font-bold uppercase tracking-widest">
          Cargando circuitos...
        </div>
      ) : circuits.length === 0 ? (
        <div className="py-24 text-center text-f1-black/40 font-bold uppercase tracking-widest border border-dashed border-f1-black/10 rounded-sm">
          No hay circuitos registrados
        </div>
      ) : (
        <div className="space-y-4">
          {circuits.map((circuit, index) => {
            const lengthDisplay = circuit.length_m
              ? `${circuit.length_m} m`
              : circuit.length_km
                ? `${Math.round(circuit.length_km * 1000)} m`
                : null;
            const bestTimeDisplay = bestTimes[circuit.id]?.time;
            const racesCount = raceCounts[circuit.id] || 0;

            return (
              <motion.div
                key={circuit.id}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.08 }}
                viewport={{ once: true }}
                className="flex flex-col md:flex-row items-center gap-6 p-6 rounded-sm border-l-4 border-f1-red bg-white hover:bg-f1-black/5 shadow-md transition-all"
              >
                {circuit.logo_url && (
                  <Link
                    to={`/circuito/${circuit.id}`}
                    className="flex-shrink-0 w-28 h-20 bg-white rounded-sm p-2 flex items-center justify-center border border-f1-black/10 hover:border-f1-red/40 transition-colors"
                  >
                    <img
                      src={circuit.logo_url}
                      alt={circuit.name}
                      className="max-w-full max-h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </Link>
                )}

                <div className="flex-grow text-center md:text-left">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-1.5">
                    <Link
                      to={`/circuito/${circuit.id}`}
                      className="text-xl font-display font-bold italic text-f1-black hover:text-f1-red transition-colors"
                    >
                      {circuit.name}
                    </Link>
                    {circuit.circuit_type && (
                      <span className="bg-f1-red text-white text-[9px] font-black px-2 py-0.5 rounded-sm uppercase tracking-widest">
                        {circuit.circuit_type}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-f1-black/60 font-medium">
                    {circuit.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin size={14} className="text-f1-red" />
                        {circuit.location}
                      </div>
                    )}
                    {lengthDisplay && (
                      <div className="flex items-center gap-1.5">
                        <Flag size={14} className="text-f1-red" />
                        {lengthDisplay}
                      </div>
                    )}
                    {circuit.turns && (
                      <div className="flex items-center gap-1.5">
                        <Hash size={14} className="text-f1-red" />
                        {circuit.turns} curvas
                      </div>
                    )}
                    {bestTimeDisplay && (
                      <div className="flex items-center gap-1.5">
                        <Timer size={14} className="text-f1-red" />
                        Mejor tiempo: {bestTimeDisplay}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-f1-black/40 font-bold text-xs uppercase tracking-wider">
                      {racesCount} {racesCount === 1 ? 'carrera' : 'carreras'}
                    </div>
                  </div>
                </div>

                <div className="flex-shrink-0">
                  <Link
                    to={`/circuito/${circuit.id}`}
                    className="px-6 py-2 text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 bg-f1-black text-white hover:bg-f1-red"
                  >
                    DETALLES
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Circuits;
