import React, { useState, useEffect, useRef } from 'react';
import { DnaHelixCanvas } from './DnaHelixCanvas';

/**
 * ProcessingModal - In-Environment DNA Synthesis Screen
 * 
 * 1. Animação 3D do Genoma & Prismas de Fundo:
 *    - Wireframe de prismas arquiteturais (L1, L2, L3, Git) flutuando no background.
 *    - Hélice de DNA 3D em paleta sóbria (ice-cyan e architectural slate), sem excesso de cores.
 * 
 * 2. Descrição Arquitetural Rica da Síntese:
 *    - Passos sincronizados com a ontologia determinística do DNA Graph:
 *      1. Mapeamento AST & Símbolos
 *      2. Andares Verticais do Prisma (Y)
 *      3. Evolução Git & Hotspots de Churn
 *      4. Resolução de Arestas e Confiança de Conexões
 */
export const ProcessingModal = ({ isOpen }) => {
  const [step, setStep] = useState(1);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isUnfolding, setIsUnfolding] = useState(false);

  const startTimeRef = useRef(0);
  const finishTimeoutRef = useRef(null);
  const intervalRef = useRef(null);

  const synthesisPhases = [
    {
      badge: '1. MAPEAMENTO DE SÍMBOLOS & AST',
      title: 'Descoberta e Extração Sintática',
      description: 'Extraindo classes de serviço, métodos, rotas HTTP, modelos de dados e componentes de interface.'
    },
    {
      badge: '2. ESTRATOS VERTICAIS DO PRISMA (Y)',
      title: 'Organização de Camadas Espaciais',
      description: 'Distribuindo entidades em andares: L1 Entrada & Telas (+110), L2 Domínio & Regras (0) e L3 Dados & Persistência (-110).'
    },
    {
      badge: '3. EVOLUÇÃO TEMPORAL & GIT',
      title: 'Mapeamento de Churn & Hotspots',
      description: 'Calculando rotatividade de linhas (+adicionadas / -removidas), hotspots críticos e acoplamentos temporais.'
    },
    {
      badge: '4. RESOLUÇÃO DE ARESTAS & PONTES',
      title: 'Cálculo de Relações e Evidências',
      description: 'Resolvendo conexões: N1 Confirmada (AST direta), N2 Inferida (Rotas/Framework) e N3 Potencial (Git co-commits).'
    }
  ];

  useEffect(() => {
    if (finishTimeoutRef.current) {
      clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (isOpen) {
      startTimeRef.current = Date.now();
      setShouldRender(true);
      setIsFinishing(false);
      setIsUnfolding(false);
      setStep(1);

      // Transiciona a cada 2.4s para leitura confortável
      intervalRef.current = setInterval(() => {
        setStep((prev) => prev + 1);
      }, 2400);
    } else if (startTimeRef.current > 0) {
      const elapsed = Date.now() - startTimeRef.current;
      const minBuildDuration = 2200;
      const delayBeforeFinishing = Math.max(0, minBuildDuration - elapsed);

      finishTimeoutRef.current = setTimeout(() => {
        setIsFinishing(true);

        finishTimeoutRef.current = setTimeout(() => {
          setIsUnfolding(true);

          finishTimeoutRef.current = setTimeout(() => {
            setShouldRender(false);
            setIsFinishing(false);
            setIsUnfolding(false);
            startTimeRef.current = 0;
          }, 650);
        }, 1100);
      }, delayBeforeFinishing);
    } else {
      setShouldRender(false);
    }

    return () => {
      if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isOpen]);

  if (!shouldRender) return null;

  const currentPhaseIndex = (step - 1) % synthesisPhases.length;
  let activePhase = synthesisPhases[currentPhaseIndex];

  if (isUnfolding) {
    activePhase = {
      badge: 'DESDOBRAMENTO ESPACIAL',
      title: 'Expandindo Universo Tridimensional',
      description: 'Renderizando prismas territoriais, pisos de vidro e grafos de código no WebGL...'
    };
  } else if (isFinishing) {
    activePhase = {
      badge: 'GENOMA ARQUITETURAL CONCLUÍDO',
      title: 'Topologia Estruturada com Sucesso',
      description: 'Conectando territórios e preparando desdobramento de prismas no espaço 3D...'
    };
  }

  return (
    <div
      className={`fixed inset-0 z-40 bg-[#030712] flex flex-col items-center justify-center transition-all duration-700 pointer-events-none select-none ${
        isUnfolding ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
    >
      {/* 3D DNA Canvas com Prismas Flutuantes no Background */}
      <div className="relative flex items-center justify-center">
        <DnaHelixCanvas isFinishing={isFinishing} isUnfolding={isUnfolding} />
      </div>

      {/* Descrição Arquitetural Sincronizada com as Legendas */}
      <div className="absolute bottom-10 left-0 right-0 z-50 flex flex-col items-center text-center pointer-events-none px-4 space-y-1.5 animate-fade-in">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/80 border border-slate-800 text-[10px] font-mono uppercase tracking-wider text-slate-400">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
          <span>{activePhase.badge}</span>
        </div>

        <h3 className="font-mono text-sm sm:text-base font-semibold text-slate-100 tracking-wide">
          {activePhase.title}
        </h3>

        <p className="font-sans text-xs text-slate-400 max-w-lg leading-relaxed opacity-85">
          {activePhase.description}
        </p>

        {/* Indicador de Fases Discreto */}
        {!isFinishing && !isUnfolding && (
          <div className="flex items-center gap-1.5 pt-2">
            {synthesisPhases.map((_, idx) => (
              <span
                key={idx}
                className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentPhaseIndex
                    ? 'w-4 bg-sky-400'
                    : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
